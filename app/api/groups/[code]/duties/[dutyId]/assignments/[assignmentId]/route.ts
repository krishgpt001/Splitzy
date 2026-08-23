import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { normalizeCode } from "@/lib/code";

export async function PUT(
  req: NextRequest,
  { params }: { params: Promise<{ code: string; dutyId: string; assignmentId: string }> }
) {
  const { code, dutyId, assignmentId } = await params;
  const group = await prisma.group.findUnique({ where: { code: normalizeCode(code) } });
  if (!group) return NextResponse.json({ error: "Group not found." }, { status: 404 });

  const assignment = await prisma.dutyAssignment.findFirst({
    where: { id: assignmentId, dutyId, duty: { groupId: group.id } },
  });
  if (!assignment) return NextResponse.json({ error: "Assignment not found." }, { status: 404 });

  const body = await req.json().catch(() => null);
  const done = Boolean(body?.done);

  await prisma.dutyAssignment.update({
    where: { id: assignmentId },
    data: { done },
  });

  return NextResponse.json({ ok: true });
}
