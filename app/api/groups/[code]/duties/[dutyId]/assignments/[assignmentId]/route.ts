import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { normalizeCode } from "@/lib/code";
import { logAudit } from "@/lib/audit";

export async function PUT(
  req: NextRequest,
  { params }: { params: Promise<{ code: string; dutyId: string; assignmentId: string }> }
) {
  const { code, dutyId, assignmentId } = await params;
  const group = await prisma.group.findUnique({ where: { code: normalizeCode(code) } });
  if (!group) return NextResponse.json({ error: "Group not found." }, { status: 404 });

  const assignment = await prisma.dutyAssignment.findFirst({
    where: { id: assignmentId, dutyId, duty: { groupId: group.id } },
    include: { member: true, duty: true },
  });
  if (!assignment) return NextResponse.json({ error: "Assignment not found." }, { status: 404 });

  const body = await req.json().catch(() => null);
  const done = Boolean(body?.done);
  const actorId = typeof body?.actorId === "string" ? body.actorId : null;

  await prisma.dutyAssignment.update({
    where: { id: assignmentId },
    data: { done },
  });

  const actor = actorId
    ? await prisma.member.findFirst({ where: { id: actorId, groupId: group.id } })
    : null;
  logAudit({
    groupId: group.id,
    actorId,
    action: "TOGGLE_DUTY",
    summary: `${actor?.name ?? "Someone"} marked "${assignment.duty.name}" ${done ? "done" : "not done"} for ${assignment.member.name}`,
  });

  return NextResponse.json({ ok: true });
}
