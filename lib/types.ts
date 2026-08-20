export type MemberDTO = {
  id: string;
  name: string;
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

export type GroupDTO = {
  id: string;
  name: string;
  code: string;
  members: MemberDTO[];
  expenses: ExpenseDTO[];
};

export type BalanceRow = {
  memberId: string;
  memberName: string;
  paidTotal: number;
  owedTotal: number;
  balance: number; // positive = group owes them, negative = they owe group
};

/**
 * For each member: balance = (total they paid for expenses) - (total of their own shares
 * across all expenses they were included in). Positive means others owe them money,
 * negative means they owe money.
 */
export function computeBalances(group: GroupDTO): BalanceRow[] {
  const paidTotals = new Map<string, number>();
  const owedTotals = new Map<string, number>();

  for (const m of group.members) {
    paidTotals.set(m.id, 0);
    owedTotals.set(m.id, 0);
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

  return group.members.map((m) => {
    const paidTotal = round2(paidTotals.get(m.id) ?? 0);
    const owedTotal = round2(owedTotals.get(m.id) ?? 0);
    return {
      memberId: m.id,
      memberName: m.name,
      paidTotal,
      owedTotal,
      balance: round2(paidTotal - owedTotal),
    };
  });
}

export function round2(n: number): number {
  return Math.round((n + Number.EPSILON) * 100) / 100;
}
