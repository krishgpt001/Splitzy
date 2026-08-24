import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getGroupOrNull, validateExpensePayload } from "@/lib/expense-helpers";
import { notifyGroup } from "@/lib/push-server";
import { logAudit } from "@/lib/audit";

export async function GET(
  _req: NextRequest,
  { params }: { params: Promise<{ code: string }> }
) {
  const { code } = await params;
  const group = await getGroupOrNull(code);
  if (!group) return NextResponse.json({ error: "Group not found." }, { status: 404 });

  const expenses = await prisma.expense.findMany({
    where: { groupId: group.id },
    orderBy: { createdAt: "desc" },
    include: { paidBy: true, splits: { include: { member: true } } },
  });

  return NextResponse.json(
    expenses.map((e) => ({
      id: e.id,
      description: e.description,
      amount: e.amount,
      paidById: e.paidById,
      paidByName: e.paidBy.name,
      date: e.date.toISOString(),
      splits: e.splits.map((s) => ({
        memberId: s.memberId,
        memberName: s.member.name,
        shareAmount: s.shareAmount,
      })),
    }))
  );
}

export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ code: string }> }
) {
  const { code } = await params;
  const group = await getGroupOrNull(code);
  if (!group) return NextResponse.json({ error: "Group not found." }, { status: 404 });

  const memberIds = new Set(group.members.map((m) => m.id));
  const body = await req.json().catch(() => null);
  const result = validateExpensePayload(body, memberIds);
  if ("error" in result) {
    return NextResponse.json({ error: result.error }, { status: 400 });
  }

  const expense = await prisma.expense.create({
    data: {
      groupId: group.id,
      description: result.description,
      amount: result.amount,
      paidById: result.paidById,
      date: result.date,
      splits: { create: result.splits },
    },
    include: { paidBy: true, splits: { include: { member: true } } },
  });

  // Fire-and-forget: don't block the response on push delivery.
  notifyGroup({
    groupId: group.id,
    excludeMemberId: typeof body?.actorId === "string" ? body.actorId : undefined,
    title: group.name,
    body: `${expense.paidBy.name} added "${expense.description}" — ₹${expense.amount.toFixed(2)}`,
    url: `/group/${group.code}`,
  }).catch(() => {});

  const actorId = typeof body?.actorId === "string" ? body.actorId : null;
  logAudit({
    groupId: group.id,
    actorId,
    action: "CREATE_EXPENSE",
    summary: `added "${expense.description}" — ₹${expense.amount.toFixed(2)} (paid by ${expense.paidBy.name})`,
  });

  return NextResponse.json({
    id: expense.id,
    description: expense.description,
    amount: expense.amount,
    paidById: expense.paidById,
    paidByName: expense.paidBy.name,
    date: expense.date.toISOString(),
    splits: expense.splits.map((s) => ({
      memberId: s.memberId,
      memberName: s.member.name,
      shareAmount: s.shareAmount,
    })),
  });
}
