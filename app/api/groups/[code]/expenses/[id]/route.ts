import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getGroupOrNull, validateExpensePayload } from "@/lib/expense-helpers";
import { logAudit } from "@/lib/audit";

async function resolveActorName(groupId: string, actorId: string | null) {
  if (!actorId) return "Someone";
  const member = await prisma.member.findFirst({ where: { id: actorId, groupId } });
  return member?.name ?? "Someone";
}

export async function PUT(
  req: NextRequest,
  { params }: { params: Promise<{ code: string; id: string }> }
) {
  const { code, id } = await params;
  const group = await getGroupOrNull(code);
  if (!group) return NextResponse.json({ error: "Group not found." }, { status: 404 });

  const existing = await prisma.expense.findFirst({ where: { id, groupId: group.id } });
  if (!existing) return NextResponse.json({ error: "Expense not found." }, { status: 404 });

  const memberIds = new Set(group.members.map((m) => m.id));
  const body = await req.json().catch(() => null);
  const result = validateExpensePayload(body, memberIds);
  if ("error" in result) {
    return NextResponse.json({ error: result.error }, { status: 400 });
  }

  const updated = await prisma.$transaction(async (tx) => {
    await tx.expenseSplit.deleteMany({ where: { expenseId: id } });
    return tx.expense.update({
      where: { id },
      data: {
        description: result.description,
        amount: result.amount,
        paidById: result.paidById,
        date: result.date,
        splits: { create: result.splits },
      },
      include: { paidBy: true, splits: { include: { member: true } } },
    });
  });

  const actorId = typeof (body as { actorId?: unknown })?.actorId === "string" ? (body as { actorId: string }).actorId : null;
  const actorName = await resolveActorName(group.id, actorId);
  const changeNotes: string[] = [];
  if (existing.description !== updated.description) {
    changeNotes.push(`title "${existing.description}" → "${updated.description}"`);
  }
  if (existing.amount !== updated.amount) {
    changeNotes.push(`amount ₹${existing.amount.toFixed(2)} → ₹${updated.amount.toFixed(2)}`);
  }
  if (existing.paidById !== updated.paidById) {
    changeNotes.push(`payer changed`);
  }
  logAudit({
    groupId: group.id,
    actorId,
    action: "UPDATE_EXPENSE",
    summary: `${actorName} edited "${updated.description}"${changeNotes.length ? ` (${changeNotes.join(", ")})` : ""}`,
  });

  return NextResponse.json({
    id: updated.id,
    description: updated.description,
    amount: updated.amount,
    paidById: updated.paidById,
    paidByName: updated.paidBy.name,
    date: updated.date.toISOString(),
    splits: updated.splits.map((s) => ({
      memberId: s.memberId,
      memberName: s.member.name,
      shareAmount: s.shareAmount,
    })),
  });
}

export async function DELETE(
  req: NextRequest,
  { params }: { params: Promise<{ code: string; id: string }> }
) {
  const { code, id } = await params;
  const group = await getGroupOrNull(code);
  if (!group) return NextResponse.json({ error: "Group not found." }, { status: 404 });

  const existing = await prisma.expense.findFirst({ where: { id, groupId: group.id } });
  if (!existing) return NextResponse.json({ error: "Expense not found." }, { status: 404 });

  const body = await req.json().catch(() => null);
  const actorId = typeof body?.actorId === "string" ? body.actorId : null;
  const actorName = await resolveActorName(group.id, actorId);

  await prisma.expense.delete({ where: { id } });

  logAudit({
    groupId: group.id,
    actorId,
    action: "DELETE_EXPENSE",
    summary: `${actorName} deleted "${existing.description}" — ₹${existing.amount.toFixed(2)}`,
  });

  return NextResponse.json({ ok: true });
}
