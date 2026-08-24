export type MemberDTO = {
  id: string;
  name: string;
  upiId: string | null;
};

export type ExpenseSplitDTO = {
  memberId: string;
  memberName: string;
  shareAmount: number;
};

export type ExpenseDTO = {
  id: string;
  description: string;
  amount: number;
  paidById: string;
  paidByName: string;
  date: string;
  createdAt: string;
  updatedAt: string;
  splits: ExpenseSplitDTO[];
};

export type PenaltyDTO = {
  id: string;
  defaulterId: string;
  defaulterName: string;
  amount: number;
  reason: string;
  createdAt: string;
};

export type DutyAssignmentDTO = {
  id: string;
  memberId: string;
  memberName: string;
  periodStart: string;
  periodEnd: string;
  done: boolean;
  penalized: boolean;
};

export type DutyDTO = {
  id: string;
  name: string;
  frequency: "DAILY" | "WEEKLY";
  peopleCount: number;
  penaltyAmount: number;
  active: boolean;
  currentPeriodLabel: string;
  currentPeriodEnd: string;
  currentAssignments: DutyAssignmentDTO[];
  recentAssignments: DutyAssignmentDTO[];
};

export type GroupDTO = {
  id: string;
  name: string;
  code: string;
  members: MemberDTO[];
  expenses: ExpenseDTO[];
  penalties: PenaltyDTO[];
};

export type BalanceRow = {
  memberId: string;
  memberName: string;
  paidTotal: number;
  owedTotal: number;
  penaltyNet: number; // negative if they've been penalized, positive if credited from others' penalties
  balance: number; // positive = group owes them, negative = they owe group
};

/**
 * For each member: balance = (total they paid for expenses) - (total of their own shares
 * across all expenses they were included in) + (net effect of penalties). Positive means
 * others owe them money, negative means they owe money.
 */
export function computeBalances(group: GroupDTO): BalanceRow[] {
  const paidTotals = new Map<string, number>();
  const owedTotals = new Map<string, number>();
  const penaltyNet = new Map<string, number>();

  for (const m of group.members) {
    paidTotals.set(m.id, 0);
    owedTotals.set(m.id, 0);
    penaltyNet.set(m.id, 0);
  }

  for (const expense of group.expenses) {
    paidTotals.set(
      expense.paidById,
      (paidTotals.get(expense.paidById) ?? 0) + expense.amount
    );
    for (const split of expense.splits) {
      owedTotals.set(
        split.memberId,
        (owedTotals.get(split.memberId) ?? 0) + split.shareAmount
      );
    }
  }

  const otherMemberCount = Math.max(group.members.length - 1, 1);
  for (const penalty of group.penalties) {
    penaltyNet.set(
      penalty.defaulterId,
      (penaltyNet.get(penalty.defaulterId) ?? 0) - penalty.amount
    );
    const share = penalty.amount / otherMemberCount;
    for (const m of group.members) {
      if (m.id === penalty.defaulterId) continue;
      penaltyNet.set(m.id, (penaltyNet.get(m.id) ?? 0) + share);
    }
  }

  return group.members.map((m) => {
    const paidTotal = round2(paidTotals.get(m.id) ?? 0);
    const owedTotal = round2(owedTotals.get(m.id) ?? 0);
    const pNet = round2(penaltyNet.get(m.id) ?? 0);
    return {
      memberId: m.id,
      memberName: m.name,
      paidTotal,
      owedTotal,
      penaltyNet: pNet,
      balance: round2(paidTotal - owedTotal + pNet),
    };
  });
}

export function round2(n: number): number {
  return Math.round((n + Number.EPSILON) * 100) / 100;
}
