import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { normalizeCode } from "@/lib/code";

export async function GET(
  _req: NextRequest,
  { params }: { params: Promise<{ code: string }> }
) {
  const { code } = await params;
  const group = await prisma.group.findUnique({ where: { code: normalizeCode(code) } });
  if (!group) return NextResponse.json({ error: "Group not found." }, { status: 404 });

  const logs = await prisma.auditLog.findMany({
    where: { groupId: group.id },
    orderBy: { createdAt: "desc" },
    take: 100,
  });

  return NextResponse.json(
    logs.map((l) => ({
      id: l.id,
      action: l.action,
      summary: l.summary,
      createdAt: l.createdAt.toISOString(),
    }))
  );
}
