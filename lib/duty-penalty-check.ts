import { prisma } from "@/lib/prisma";
import { logAudit } from "@/lib/audit";

/**
 * Finds every duty assignment whose period has ended, was never marked done,
 * and hasn't already been penalized — then creates a Penalty for each and
 * flags them so they're never charged twice. Safe to call on every page load.
 */
export async function checkOverdueDuties(groupId: string) {
  const overdue = await prisma.dutyAssignment.findMany({
    where: {
      done: false,
      penalized: false,
      periodEnd: { lt: new Date() },
      duty: { groupId },
    },
    include: { duty: true, member: true },
  });

  if (overdue.length === 0) return;

  await prisma.$transaction(
    overdue.flatMap((a: (typeof overdue)[number]) => [
      prisma.penalty.create({
        data: {
          groupId,
          defaulterId: a.memberId,
          amount: a.duty.penaltyAmount,
          reason: `Missed "${a.duty.name}" duty`,
        },
      }),
      prisma.dutyAssignment.update({
        where: { id: a.id },
        data: { penalized: true },
      }),
    ])
  );

  for (const a of overdue) {
    logAudit({
      groupId,
      actorId: null,
      action: "AUTO_PENALTY",
      summary: `System applied ₹${a.duty.penaltyAmount} penalty to ${a.member.name} for missing "${a.duty.name}"`,
    });
  }
}
