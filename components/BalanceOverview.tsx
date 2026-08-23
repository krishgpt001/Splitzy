"use client";

import { GroupDTO, computeBalances } from "@/lib/types";

function money(n: number) {
  const sign = n < 0 ? "-" : "";
  return `${sign}₹${Math.abs(n).toFixed(2)}`;
}

export default function BalanceOverview({
  group,
  currentMemberId,
}: {
  group: GroupDTO;
  currentMemberId: string;
}) {
  const balances = computeBalances(group);
  const me = balances.find((b) => b.memberId === currentMemberId);
  const others = balances.filter((b) => b.memberId !== currentMemberId);

  return (
    <div className="space-y-6">
      {me && (
        <div
          className={`rounded-2xl p-6 border ${
            me.balance >= 0
              ? "bg-emerald-50 border-emerald-200"
              : "bg-rose-50 border-rose-200"
          }`}
        >
          <p className="text-sm text-slate-500">Your balance</p>
          <p
            className={`text-3xl font-bold mt-1 ${
              me.balance >= 0 ? "text-emerald-700" : "text-rose-700"
            }`}
          >
            {money(me.balance)}
          </p>
          <p className="text-sm text-slate-500 mt-1">
            {me.balance > 0
              ? "You're owed this much overall."
              : me.balance < 0
              ? "You owe this much overall."
              : "You're all settled up."}
          </p>
          <div className="flex gap-6 mt-4 text-sm text-slate-600">
            <span>You paid: <span className="font-medium text-slate-900">₹{me.paidTotal.toFixed(2)}</span></span>
            <span>Your share: <span className="font-medium text-slate-900">₹{me.owedTotal.toFixed(2)}</span></span>
          </div>
          {me.penaltyNet !== 0 && (
            <p className={`text-xs mt-2 ${me.penaltyNet < 0 ? "text-rose-600" : "text-emerald-600"}`}>
              Includes {money(me.penaltyNet)} from duty penalties
            </p>
          )}
        </div>
      )}

      <div>
        <h3 className="text-sm font-semibold text-slate-700 mb-3">Everyone&apos;s balance</h3>
        <div className="space-y-2">
          {others.map((b) => (
            <div
              key={b.memberId}
              className="flex items-center justify-between rounded-xl border border-slate-200 bg-white px-4 py-3"
            >
              <span className="text-sm font-medium text-slate-800">{b.memberName}</span>
              <span
                className={`text-sm font-semibold ${
                  b.balance > 0
                    ? "text-emerald-600"
                    : b.balance < 0
                    ? "text-rose-600"
                    : "text-slate-400"
                }`}
              >
                {b.balance === 0 ? "Settled" : money(b.balance)}
              </span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
