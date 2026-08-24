import { BalanceRow, round2 } from "@/lib/types";

export type SettlementTransaction = {
  fromId: string;
  fromName: string;
  toId: string;
  toName: string;
  amount: number;
};

/**
 * Given each member's net balance, computes the minimum number of payments
 * needed to settle everyone up — instead of everyone paying everyone a
 * little, a handful of people pay a handful of others the full amount.
 */
export function simplifyDebts(balances: BalanceRow[]): SettlementTransaction[] {
  const creditors = balances
    .filter((b) => b.balance > 0.01)
    .map((b) => ({ id: b.memberId, name: b.memberName, amount: b.balance }))
    .sort((a, b) => b.amount - a.amount);

  const debtors = balances
    .filter((b) => b.balance < -0.01)
    .map((b) => ({ id: b.memberId, name: b.memberName, amount: -b.balance }))
    .sort((a, b) => b.amount - a.amount);

  const transactions: SettlementTransaction[] = [];
  let i = 0;
  let j = 0;

  while (i < debtors.length && j < creditors.length) {
    const debtor = debtors[i];
    const creditor = creditors[j];
    const amount = round2(Math.min(debtor.amount, creditor.amount));

    if (amount > 0.01) {
      transactions.push({
        fromId: debtor.id,
        fromName: debtor.name,
        toId: creditor.id,
        toName: creditor.name,
        amount,
      });
    }

    debtor.amount = round2(debtor.amount - amount);
    creditor.amount = round2(creditor.amount - amount);

    if (debtor.amount <= 0.01) i++;
    if (creditor.amount <= 0.01) j++;
  }

  return transactions;
}
