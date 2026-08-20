import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { generateGroupCode } from "@/lib/code";

export async function POST(req: NextRequest) {
  const body = await req.json().catch(() => null);
  const name: string = body?.name?.trim();
  const memberNames: string[] = (body?.members ?? [])
    .map((m: string) => m?.trim())
    .filter(Boolean);

  if (!name) {
    return NextResponse.json({ error: "Group name is required." }, { status: 400 });
  }
  if (memberNames.length < 2) {
    return NextResponse.json(
      { error: "Add at least 2 members." },
      { status: 400 }
    );
  }
  const uniqueNames = new Set(memberNames.map((n) => n.toLowerCase()));
  if (uniqueNames.size !== memberNames.length) {
    return NextResponse.json(
      { error: "Member names must be unique." },
      { status: 400 }
    );
  }

  // Ensure the generated code is unique (retry on the rare collision).
  let code = generateGroupCode();
  for (let attempt = 0; attempt < 5; attempt++) {
    const existing = await prisma.group.findUnique({ where: { code } });
    if (!existing) break;
    code = generateGroupCode();
  }

  const group = await prisma.group.create({
    data: {
      name,
      code,
      members: {
        create: memberNames.map((n) => ({ name: n })),
      },
    },
    include: { members: true },
  });

  return NextResponse.json({
    code: group.code,
    name: group.name,
    members: group.members.map((m) => ({ id: m.id, name: m.name })),
  });
}
