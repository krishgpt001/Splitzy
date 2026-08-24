import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { normalizeCode } from "@/lib/code";
import { getCurrentPeriod, getPreviousPeriodStart, pickRotatedAssignees, Frequency } from "@/lib/duty-helpers";
import { logAudit } from "@/lib/audit";

export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ code: string; dutyId: string }> }
) {
  const { code, dutyId } = await params;
  const group = await prisma.group.findUnique({
    where: { code: normalizeCode(code) },
    include: { members: true },
  });
  if (!group) return NextResponse.json({ error: "Group not found." }, { status: 404 });

  const duty = await prisma.duty.findFirst({ where: { id: dutyId, groupId: group.id } });
  if (!duty) return NextResponse.json({ error: "Duty not found." }, { status: 404 });

  const body = await req.json().catch(() => null);
  const mode: "self" | "random" = body?.mode;
  const actorId: string = body?.memberId;

  if (!actorId || !group.members.some((m) => m.id === actorId)) {
    return NextResponse.json({ error: "Invalid member." }, { status: 400 });
  }

  const frequency = duty.frequency as Frequency;
  const { periodStart, periodEnd } = getCurrentPeriod(frequency);

  const existing = await prisma.dutyAssignment.findMany({
    where: { dutyId: duty.id, periodStart },
  });

  const remainingSlots = duty.peopleCount - existing.length;
  if (remainingSlots <= 0) {
    return NextResponse.json({ error: "This period is already fully assigned." }, { status: 400 });
  }

  if (mode === "self") {
    if (existing.some((a) => a.memberId === actorId)) {
      return NextResponse.json({ error: "You're already assigned this period." }, { status: 400 });
    }
    await prisma.dutyAssignment.create({
      data: { dutyId: duty.id, memberId: actorId, periodStart, periodEnd },
    });
    const actor = group.members.find((m) => m.id === actorId);
    logAudit({
      groupId: group.id,
      actorId,
      action: "SELF_ASSIGN_DUTY",
      summary: `${actor?.name ?? "Someone"} assigned themselves to "${duty.name}"`,
    });
    return NextResponse.json({ ok: true });
  }

  if (mode === "random") {
    const prevPeriodStart = getPreviousPeriodStart(frequency, periodStart);
    const prevAssignments = await prisma.dutyAssignment.findMany({
      where: { dutyId: duty.id, periodStart: prevPeriodStart },
    });
    const alreadyAssignedIds = new Set(existing.map((a) => a.memberId));
    const candidatePool = group.members
      .map((m) => m.id)
      .filter((id) => !alreadyAssignedIds.has(id));

    const chosen = pickRotatedAssignees(
      candidatePool,
      prevAssignments.map((a) => a.memberId),
      remainingSlots
    );

    if (chosen.length === 0) {
      return NextResponse.json({ error: "No one left to assign." }, { status: 400 });
    }

    await prisma.dutyAssignment.createMany({
      data: chosen.map((memberId) => ({ dutyId: duty.id, memberId, periodStart, periodEnd })),
      skipDuplicates: true,
    });

    const actor = group.members.find((m) => m.id === actorId);
    const chosenNames = chosen
      .map((id) => group.members.find((m) => m.id === id)?.name)
      .filter(Boolean)
      .join(", ");
    logAudit({
      groupId: group.id,
      actorId,
      action: "RANDOM_ASSIGN_DUTY",
      summary: `${actor?.name ?? "Someone"} randomly assigned "${duty.name}" to ${chosenNames}`,
    });

    return NextResponse.json({ ok: true });
  }

  return NextResponse.json({ error: "Invalid mode." }, { status: 400 });
}
