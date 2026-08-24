import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { normalizeCode } from "@/lib/code";
import { getCurrentPeriod, Frequency } from "@/lib/duty-helpers";
import { checkOverdueDuties } from "@/lib/duty-penalty-check";
import { DutyDTO } from "@/lib/types";
import { logAudit } from "@/lib/audit";

async function getGroupOrNull(code: string) {
  return prisma.group.findUnique({ where: { code: normalizeCode(code) } });
}

export async function GET(
  _req: NextRequest,
  { params }: { params: Promise<{ code: string }> }
) {
  const { code } = await params;
  const group = await getGroupOrNull(code);
  if (!group) return NextResponse.json({ error: "Group not found." }, { status: 404 });

  await checkOverdueDuties(group.id).catch(() => {});

  const duties = await prisma.duty.findMany({
    where: { groupId: group.id, active: true },
    orderBy: { createdAt: "asc" },
    include: { assignments: { include: { member: true }, orderBy: { periodStart: "desc" } } },
  });

  const now = new Date();
  const dtos: DutyDTO[] = duties.map((duty) => {
    const { periodStart, periodEnd, label } = getCurrentPeriod(duty.frequency as Frequency, now);
    const currentAssignments = duty.assignments.filter(
      (a) => a.periodStart.getTime() === periodStart.getTime()
    );
    const recentAssignments = duty.assignments
      .filter((a) => a.periodStart.getTime() !== periodStart.getTime())
      .slice(0, 8);

    const toDto = (a: (typeof duty.assignments)[number]) => ({
      id: a.id,
      memberId: a.memberId,
      memberName: a.member.name,
      periodStart: a.periodStart.toISOString(),
      periodEnd: a.periodEnd.toISOString(),
      done: a.done,
      penalized: a.penalized,
    });

    return {
      id: duty.id,
      name: duty.name,
      frequency: duty.frequency as Frequency,
      peopleCount: duty.peopleCount,
      penaltyAmount: duty.penaltyAmount,
      active: duty.active,
      currentPeriodLabel: label,
      currentPeriodEnd: periodEnd.toISOString(),
      currentAssignments: currentAssignments.map(toDto),
      recentAssignments: recentAssignments.map(toDto),
    };
  });

  return NextResponse.json(dtos);
}

export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ code: string }> }
) {
  const { code } = await params;
  const group = await getGroupOrNull(code);
  if (!group) return NextResponse.json({ error: "Group not found." }, { status: 404 });

  const body = await req.json().catch(() => null);
  const name: string = body?.name?.trim();
  const frequency: string = body?.frequency;
  const peopleCount = Number(body?.peopleCount);
  const penaltyAmount = Number(body?.penaltyAmount);

  if (!name) return NextResponse.json({ error: "Give the duty a name." }, { status: 400 });
  if (frequency !== "DAILY" && frequency !== "WEEKLY") {
    return NextResponse.json({ error: "Frequency must be daily or weekly." }, { status: 400 });
  }
  if (!Number.isInteger(peopleCount) || peopleCount < 1 || peopleCount > 10) {
    return NextResponse.json({ error: "People needed must be a whole number, at least 1." }, { status: 400 });
  }
  if (!Number.isFinite(penaltyAmount) || penaltyAmount <= 0) {
    return NextResponse.json({ error: "Choose a penalty amount." }, { status: 400 });
  }

  const duty = await prisma.duty.create({
    data: { groupId: group.id, name, frequency, peopleCount, penaltyAmount },
  });

  const actorId = typeof body?.actorId === "string" ? body.actorId : null;
  const actorName = actorId
    ? (await prisma.member.findFirst({ where: { id: actorId, groupId: group.id } }))?.name ?? "Someone"
    : "Someone";
  logAudit({
    groupId: group.id,
    actorId,
    action: "CREATE_DUTY",
    summary: `${actorName} created ${frequency === "DAILY" ? "daily" : "weekly"} duty "${name}" (₹${penaltyAmount} penalty)`,
  });

  return NextResponse.json({ id: duty.id });
}
