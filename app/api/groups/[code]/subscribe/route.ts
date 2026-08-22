import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { normalizeCode } from "@/lib/code";

export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ code: string }> }
) {
  const { code } = await params;
  const body = await req.json().catch(() => null);
  const memberId: string = body?.memberId;
  const subscription = body?.subscription;

  if (!memberId || !subscription?.endpoint || !subscription?.keys?.p256dh || !subscription?.keys?.auth) {
    return NextResponse.json({ error: "Invalid subscription payload." }, { status: 400 });
  }

  const group = await prisma.group.findUnique({ where: { code: normalizeCode(code) } });
  if (!group) return NextResponse.json({ error: "Group not found." }, { status: 404 });

  const member = await prisma.member.findFirst({ where: { id: memberId, groupId: group.id } });
  if (!member) return NextResponse.json({ error: "Member not found in this group." }, { status: 404 });

  await prisma.pushSubscription.upsert({
    where: { endpoint: subscription.endpoint },
    update: {
      memberId,
      p256dh: subscription.keys.p256dh,
      auth: subscription.keys.auth,
    },
    create: {
      memberId,
      endpoint: subscription.endpoint,
      p256dh: subscription.keys.p256dh,
      auth: subscription.keys.auth,
    },
  });

  return NextResponse.json({ ok: true });
}

export async function DELETE(req: NextRequest) {
  const body = await req.json().catch(() => null);
  const endpoint: string = body?.endpoint;
  if (!endpoint) return NextResponse.json({ error: "Missing endpoint." }, { status: 400 });

  await prisma.pushSubscription.deleteMany({ where: { endpoint } });
  return NextResponse.json({ ok: true });
}
