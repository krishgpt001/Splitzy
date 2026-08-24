import { prisma } from "@/lib/prisma";

export async function logAudit({
  groupId,
  actorId,
  action,
  summary,
}: {
  groupId: string;
  actorId?: string | null;
  action: string;
  summary: string;
}) {
  try {
    await prisma.auditLog.create({
      data: { groupId, actorId: actorId ?? null, action, summary },
    });
  } catch {
    // Logging should never break the actual operation it's describing.
  }
}
