"use client";

import * as XLSX from "xlsx";
import { GroupDTO, computeBalances, round2 } from "@/lib/types";

function buildRowsForMember(group: GroupDTO, memberId: string) {
  const rows: { date: string; sortKey: number; row: Record<string, string | number> }[] = [];
  let runningNet = 0;

  const relevantExpenses = group.expenses.filter(
    (e) => e.paidById === memberId || e.splits.some((s) => s.memberId === memberId)
  );

  for (const exp of relevantExpenses) {
    const yourShare = exp.splits.find((s) => s.memberId === memberId)?.shareAmount ?? 0;
    const youPaid = exp.paidById === memberId;
    const net = round2((youPaid ? exp.amount : 0) - yourShare);

    rows.push({
      date: exp.date,
      sortKey: new Date(exp.date).getTime(),
      row: {
        Date: new Date(exp.date).toLocaleDateString("en-IN"),
        Description: exp.description,
        "Paid By": youPaid ? "You" : exp.paidByName,
        "Total Amount (₹)": exp.amount,
        "Your Share (₹)": yourShare,
        "Net (₹)": net,
      },
    });
  }

  const otherMemberCount = Math.max(group.members.length - 1, 1);
  for (const penalty of group.penalties) {
    const isDefaulter = penalty.defaulterId === memberId;
    const net = isDefaulter ? round2(-penalty.amount) : round2(penalty.amount / otherMemberCount);
    rows.push({
      date: penalty.createdAt,
      sortKey: new Date(penalty.createdAt).getTime(),
      row: {
        Date: new Date(penalty.createdAt).toLocaleDateString("en-IN"),
        Description: isDefaulter ? penalty.reason : `${penalty.reason} (${penalty.defaulterName})`,
        "Paid By": isDefaulter ? "Penalty" : "Penalty credit",
        "Total Amount (₹)": penalty.amount,
        "Your Share (₹)": isDefaulter ? penalty.amount : 0,
        "Net (₹)": net,
      },
    });
  }

  rows.sort((a, b) => a.sortKey - b.sortKey);
  for (const r of rows) {
    runningNet = round2(runningNet + Number(r.row["Net (₹)"]));
  }

  return { rows: rows.map((r) => r.row), finalBalance: runningNet };
}

export default function ExportPanel({ group }: { group: GroupDTO }) {
  const balances = computeBalances(group);

  function downloadFor(memberId: string, memberName: string) {
    const { rows, finalBalance } = buildRowsForMember(group, memberId);
    const sheetData = [
      ...rows,
      {},
      {
        Date: "",
        Description: "",
        "Paid By": "",
        "Total Amount (₹)": "",
        "Your Share (₹)": "Net balance:",
        "Net (₹)": finalBalance,
      },
    ];

    const ws = XLSX.utils.json_to_sheet(sheetData);
    ws["!cols"] = [
      { wch: 12 },
      { wch: 28 },
      { wch: 14 },
      { wch: 16 },
      { wch: 16 },
      { wch: 12 },
    ];
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, "Expenses");

    const safeName = memberName.replace(/[^a-z0-9]/gi, "_");
    XLSX.writeFile(wb, `${group.name.replace(/[^a-z0-9]/gi, "_")}_${safeName}_expenses.xlsx`);
  }

  return (
    <div className="space-y-3">
      <p className="text-sm text-slate-500">
        Download a clean spreadsheet for any flatmate — just their own expenses,
        their share, and their running balance.
      </p>
      {group.members.map((m) => {
        const bal = balances.find((b) => b.memberId === m.id);
        return (
          <div
            key={m.id}
            className="flex items-center justify-between rounded-xl border border-slate-200 bg-white px-4 py-3"
          >
            <div>
              <p className="text-sm font-medium text-slate-800">{m.name}</p>
              {bal && (
                <p
                  className={`text-xs mt-0.5 ${
                    bal.balance > 0
                      ? "text-emerald-600"
                      : bal.balance < 0
                      ? "text-rose-600"
                      : "text-slate-400"
                  }`}
                >
                  {bal.balance === 0
                    ? "Settled"
                    : `${bal.balance > 0 ? "Owed" : "Owes"} ₹${Math.abs(bal.balance).toFixed(2)}`}
                </p>
              )}
            </div>
            <button
              onClick={() => downloadFor(m.id, m.name)}
              className="rounded-lg bg-slate-900 px-3 py-1.5 text-xs font-semibold text-white hover:bg-slate-800"
            >
              Download .xlsx
            </button>
          </div>
        );
      })}
    </div>
  );
}
