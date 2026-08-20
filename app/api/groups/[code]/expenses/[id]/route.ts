import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getGroupOrNull, validateExpensePayload } from "@/lib/expense-helpers";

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
  _req: NextRequest,
  { params }: { params: Promise<{ code: string; id: string }> }
) {
  const { code, id } = await params;
  const group = await getGroupOrNull(code);
  if (!group) return NextResponse.json({ error: "Group not found." }, { status: 404 });

  const existing = await prisma.expense.findFirst({ where: { id, groupId: group.id } });
  if (!existing) return NextResponse.json({ error: "Expense not found." }, { status: 404 });

  await prisma.expense.delete({ where: { id } });
  return NextResponse.json({ ok: true });
}
