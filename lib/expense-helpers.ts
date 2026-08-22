import { prisma } from "@/lib/prisma";
import { normalizeCode } from "@/lib/code";
import { round2 } from "@/lib/types";

export type SplitInput = { memberId: string; shareAmount: number };

export async function getGroupOrNull(code: string) {
  return prisma.group.findUnique({
    where: { code: normalizeCode(code) },
    include: { members: true },
  });
}

type RawBody = {
  description?: string;
  amount?: number | string;
  paidById?: string;
  splits?: { memberId?: string; shareAmount?: number | string }[];
  date?: string;
};

export function validateExpensePayload(
  body: unknown,
  memberIds: Set<string>
):
  | { error: string }
  | {
      description: string;
      amount: number;
      paidById: string;
      date: Date;
      splits: SplitInput[];
    } {
  const b = (body ?? {}) as RawBody;
  const description = (b.description ?? "").trim();
  const amount = Number(b.amount);
  const paidById = b.paidById ?? "";
  const splitsRaw = b.splits ?? [];
  const dateInput = b.date ? new Date(b.date) : new Date();

  if (!description) return { error: "Description is required." };
  if (!Number.isFinite(amount) || amount <= 0)
    return { error: "Amount must be a positive number." };
  if (!paidById || !memberIds.has(paidById))
    return { error: "Payer must be a member of this group." };
  if (!Array.isArray(splitsRaw) || splitsRaw.length === 0)
    return { error: "Select at least one person to split with." };

  const splits: SplitInput[] = [];
  for (const s of splitsRaw) {
    if (!s.memberId || !memberIds.has(s.memberId)) {
      return { error: "Every split must reference a member of this group." };
    }
    const shareAmount = Number(s.shareAmount);
    if (!Number.isFinite(shareAmount) || shareAmount < 0) {
      return { error: "Split amounts must be zero or positive numbers." };
    }
    if (shareAmount > 0) splits.push({ memberId: s.memberId, shareAmount });
  }
  if (splits.length === 0)
    return { error: "At least one split amount must be greater than 0." };

  const splitSum = round2(splits.reduce((acc, s) => acc + s.shareAmount, 0));
  if (Math.abs(splitSum - round2(amount)) > 0.05) {
    return {
      error: `Split amounts (₹${splitSum}) don't add up to the total (₹${round2(
        amount
      )}). Adjust so they match.`,
    };
  }

  return {
    description,
    amount: round2(amount),
    paidById,
    date: dateInput,
    splits,
  };
}
