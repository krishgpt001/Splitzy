import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { normalizeCode } from "@/lib/code";
import { isValidUpiId } from "@/lib/upi";

export async function PUT(
  req: NextRequest,
  { params }: { params: Promise<{ code: string; memberId: string }> }
) {
  const { code, memberId } = await params;
  const group = await prisma.group.findUnique({ where: { code: normalizeCode(code) } });
  if (!group) return NextResponse.json({ error: "Group not found." }, { status: 404 });

  const member = await prisma.member.findFirst({ where: { id: memberId, groupId: group.id } });
  if (!member) return NextResponse.json({ error: "Member not found." }, { status: 404 });

  const body = await req.json().catch(() => null);
  const upiId: string = (body?.upiId ?? "").trim();

  if (upiId && !isValidUpiId(upiId)) {
    return NextResponse.json(
      { error: "That doesn't look like a valid UPI ID (e.g. yourname@okhdfcbank)." },
      { status: 400 }
    );
  }

  await prisma.member.update({
    where: { id: memberId },
    data: { upiId: upiId || null },
  });

  return NextResponse.json({ ok: true, upiId: upiId || null });
}
