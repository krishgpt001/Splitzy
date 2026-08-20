"use client";

import { useMemo, useState } from "react";
import { GroupDTO, ExpenseDTO, round2 } from "@/lib/types";

export type ExpenseFormValues = {
  description: string;
  amount: number;
  paidById: string;
  date: string;
  splits: { memberId: string; shareAmount: number }[];
};

export default function ExpenseForm({
  group,
  currentMemberId,
  initial,
  submitLabel,
  onSubmit,
  onCancel,
}: {
  group: GroupDTO;
  currentMemberId: string;
  initial?: ExpenseDTO;
  submitLabel: string;
  onSubmit: (values: ExpenseFormValues) => Promise<void>;
  onCancel: () => void;
}) {
  const [description, setDescription] = useState(initial?.description ?? "");
  const [amount, setAmount] = useState(initial ? String(initial.amount) : "");
  const [paidById, setPaidById] = useState(initial?.paidById ?? currentMemberId);
  const [date, setDate] = useState(
    initial ? initial.date.slice(0, 10) : new Date().toISOString().slice(0, 10)
  );
  const initialSelected = new Set(initial?.splits.map((s) => s.memberId) ?? [currentMemberId]);
  const [selected, setSelected] = useState<Set<string>>(initialSelected);
  const [shares, setShares] = useState<Record<string, string>>(() => {
    const map: Record<string, string> = {};
    for (const s of initial?.splits ?? []) map[s.memberId] = String(s.shareAmount);
    return map;
  });
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const totalAmount = Number(amount) || 0;
  const splitSum = useMemo(() => {
    let sum = 0;
    for (const id of selected) sum += Number(shares[id]) || 0;
    return round2(sum);
  }, [selected, shares]);
  const remaining = round2(totalAmount - splitSum);

  function toggleMember(id: string) {
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(id)) {
        next.delete(id);
      } else {
        next.add(id);
      }
      return next;
    });
  }

  function splitEqually() {
    if (selected.size === 0 || totalAmount <= 0) return;
    const ids = Array.from(selected);
    const base = Math.floor((totalAmount / ids.length) * 100) / 100;
    const nextShares: Record<string, string> = { ...shares };
    let allocated = 0;
    ids.forEach((id, i) => {
      // give any leftover paise to the last person so it sums exactly
      const value = i === ids.length - 1 ? round2(totalAmount - allocated) : base;
      allocated = round2(allocated + value);
      nextShares[id] = String(value);
    });
    setShares(nextShares);
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);

    if (!description.trim()) return setError("Add a short description.");
    if (!(totalAmount > 0)) return setError("Amount must be greater than 0.");
    if (selected.size === 0) return setError("Select at least one person to split with.");
    if (Math.abs(remaining) > 0.05) {
      return setError(
        `Split amounts total ₹${splitSum}, but the expense is ₹${totalAmount}. They must match.`
      );
    }

    const splits = Array.from(selected)
      .map((memberId) => ({ memberId, shareAmount: Number(shares[memberId]) || 0 }))
      .filter((s) => s.shareAmount > 0);

    setSubmitting(true);
    try {
      await onSubmit({ description: description.trim(), amount: totalAmount, paidById, date, splits });
    } catch (err) {
      setError(err instanceof Error ? err.message : "Something went wrong.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-5">
      <div className="grid grid-cols-2 gap-4">
        <div className="col-span-2">
          <label className="block text-sm font-medium text-slate-700 mb-1">What was it for?</label>
          <input
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="e.g. Milk, Oreo & ice cream"
            className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
          />
        </div>
        <div>
          <label className="block text-sm font-medium text-slate-700 mb-1">Total amount (₹)</label>
          <input
            type="number"
            inputMode="decimal"
            step="0.01"
            value={amount}
            onChange={(e) => setAmount(e.target.value)}
            placeholder="300"
            className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
          />
        </div>
        <div>
          <label className="block text-sm font-medium text-slate-700 mb-1">Date</label>
          <input
            type="date"
            value={date}
            onChange={(e) => setDate(e.target.value)}
            className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
          />
        </div>
      </div>

      <div>
        <label className="block text-sm font-medium text-slate-700 mb-1">Paid by</label>
        <select
          value={paidById}
          onChange={(e) => setPaidById(e.target.value)}
          className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
        >
          {group.members.map((m) => (
            <option key={m.id} value={m.id}>
              {m.name}
            </option>
          ))}
        </select>
      </div>

      <div>
        <div className="flex items-center justify-between mb-2">
          <label className="block text-sm font-medium text-slate-700">Split between</label>
          <button
            type="button"
            onClick={splitEqually}
            className="text-xs font-medium text-indigo-600 hover:text-indigo-700"
          >
            Split equally among selected
          </button>
        </div>
        <div className="space-y-2">
          {group.members.map((m) => {
            const isSelected = selected.has(m.id);
            return (
              <div
                key={m.id}
                className={`flex items-center gap-3 rounded-lg border px-3 py-2 ${
                  isSelected ? "border-indigo-300 bg-indigo-50/50" : "border-slate-200"
                }`}
              >
                <input
                  type="checkbox"
                  checked={isSelected}
                  onChange={() => toggleMember(m.id)}
                  className="h-4 w-4 rounded border-slate-300 text-indigo-600 focus:ring-indigo-500"
                />
                <span className="flex-1 text-sm text-slate-800">{m.name}</span>
                {isSelected && (
                  <input
                    type="number"
                    inputMode="decimal"
                    step="0.01"
                    value={shares[m.id] ?? ""}
                    onChange={(e) =>
                      setShares((prev) => ({ ...prev, [m.id]: e.target.value }))
                    }
                    placeholder="0.00"
                    className="w-24 rounded-md border border-slate-300 px-2 py-1 text-sm text-right focus:outline-none focus:ring-2 focus:ring-indigo-500"
                  />
                )}
              </div>
            );
          })}
        </div>
        <p
          className={`text-xs mt-2 ${
            Math.abs(remaining) > 0.05 ? "text-rose-600" : "text-slate-400"
          }`}
        >
          Split total: ₹{splitSum.toFixed(2)} / ₹{totalAmount ? totalAmount.toFixed(2) : "0.00"}
          {Math.abs(remaining) > 0.05 &&
            ` — ₹${Math.abs(remaining).toFixed(2)} ${remaining > 0 ? "unassigned" : "over"}`}
        </p>
      </div>

      {error && <p className="text-sm text-red-600">{error}</p>}

      <div className="flex gap-3 pt-1">
        <button
          type="button"
          onClick={onCancel}
          className="flex-1 rounded-lg border border-slate-300 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-50"
        >
          Cancel
        </button>
        <button
          type="submit"
          disabled={submitting}
          className="flex-1 rounded-lg bg-indigo-600 py-2.5 text-sm font-semibold text-white hover:bg-indigo-700 disabled:opacity-60"
        >
          {submitting ? "Saving…" : submitLabel}
        </button>
      </div>
    </form>
  );
}
