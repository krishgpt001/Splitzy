import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { normalizeCode } from "@/lib/code";
import { GroupDTO } from "@/lib/types";
import { checkOverdueDuties } from "@/lib/duty-penalty-check";

async function loadGroup(code: string) {
  return prisma.group.findUnique({
    where: { code: normalizeCode(code) },
    include: {
      members: { orderBy: { createdAt: "asc" } },
      expenses: {
        orderBy: { createdAt: "desc" },
        include: {
          paidBy: true,
          splits: { include: { member: true } },
        },
      },
      penalties: {
        orderBy: { createdAt: "desc" },
        include: { defaulter: true },
      },
    },
  });
}

export async function GET(
  _req: NextRequest,
  { params }: { params: Promise<{ code: string }> }
) {
  const { code } = await params;
  const initial = await prisma.group.findUnique({ where: { code: normalizeCode(code) } });
  if (!initial) {
    return NextResponse.json({ error: "Group not found." }, { status: 404 });
  }

  // Every time the group is loaded, sweep for duty periods that ended
  // without being checked off and fine them — this is what makes penalties
  // "automatic" without needing a background cron job.
  await checkOverdueDuties(initial.id).catch(() => {});

  const group = await loadGroup(code);
  if (!group) {
    return NextResponse.json({ error: "Group not found." }, { status: 404 });
  }

  const dto: GroupDTO = {
    id: group.id,
    name: group.name,
    code: group.code,
    members: group.members.map((m) => ({ id: m.id, name: m.name, upiId: m.upiId })),
    expenses: group.expenses.map((e) => ({
      id: e.id,
      description: e.description,
      amount: e.amount,
      paidById: e.paidById,
      paidByName: e.paidBy.name,
      date: e.date.toISOString(),
      createdAt: e.createdAt.toISOString(),
      updatedAt: e.updatedAt.toISOString(),
      splits: e.splits.map((s) => ({
        memberId: s.memberId,
        memberName: s.member.name,
        shareAmount: s.shareAmount,
      })),
    })),
    penalties: group.penalties.map((p) => ({
      id: p.id,
      defaulterId: p.defaulterId,
      defaulterName: p.defaulter.name,
      amount: p.amount,
      reason: p.reason,
      createdAt: p.createdAt.toISOString(),
    })),
  };

  return NextResponse.json(dto);
}

// Add a new member to an existing (permanent) group later on.
export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ code: string }> }
) {
  const { code } = await params;
  const body = await req.json().catch(() => null);
  const name: string = body?.name?.trim();
  if (!name) {
    return NextResponse.json({ error: "Name is required." }, { status: 400 });
  }

  const group = await prisma.group.findUnique({ where: { code: normalizeCode(code) } });
  if (!group) {
    return NextResponse.json({ error: "Group not found." }, { status: 404 });
  }

  const existing = await prisma.member.findFirst({
    where: { groupId: group.id, name: { equals: name, mode: "insensitive" } },
  });
  if (existing) {
    return NextResponse.json({ error: "That name is already taken in this group." }, { status: 409 });
  }

  const member = await prisma.member.create({
    data: { name, groupId: group.id },
  });

  return NextResponse.json({ id: member.id, name: member.name, upiId: null });
}
