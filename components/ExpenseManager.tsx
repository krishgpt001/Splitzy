"use client";

import { useEffect, useState } from "react";
import { GroupDTO, ExpenseDTO } from "@/lib/types";
import Modal from "@/components/Modal";
import ExpenseForm, { ExpenseFormValues } from "@/components/ExpenseForm";
import { api, ApiError } from "@/lib/api";
import { getLastSeenExpensesAt, setLastSeenExpensesAt } from "@/lib/session";

function formatDate(iso: string) {
  return new Date(iso).toLocaleDateString("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
}

export default function ExpenseManager({
  group,
  currentMemberId,
  onChanged,
}: {
  group: GroupDTO;
  currentMemberId: string;
  onChanged: () => Promise<void>;
}) {
  const [editing, setEditing] = useState<ExpenseDTO | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  // Captured once, at mount, before we mark everything as seen — so badges
  // are visible during this visit and gone by the next one.
  const [seenThreshold] = useState(() => getLastSeenExpensesAt(group.code, currentMemberId));

  useEffect(() => {
    setLastSeenExpensesAt(group.code, currentMemberId, new Date().toISOString());
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function handleUpdate(values: ExpenseFormValues) {
    if (!editing) return;
    await api.updateExpense(group.code, editing.id, { ...values, actorId: currentMemberId });
    setEditing(null);
    await onChanged();
  }

  async function handleDelete(id: string) {
    setError(null);
    try {
      await api.deleteExpense(group.code, id, currentMemberId);
      setDeletingId(null);
      await onChanged();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Couldn't delete this expense.");
    }
  }

  if (group.expenses.length === 0) {
    return (
      <div className="text-center py-16 text-slate-400 text-sm">
        No expenses yet. Add your first one from the &ldquo;Add expense&rdquo; tab.
      </div>
    );
  }

  return (
    <div className="space-y-3">
      {error && <p className="text-sm text-red-600">{error}</p>}
      {group.expenses.map((exp) => {
        const isNew = seenThreshold ? new Date(exp.createdAt) > new Date(seenThreshold) : false;
        return (
        <div
          key={exp.id}
          className="rounded-xl border border-slate-200 bg-white p-4"
        >
          <div className="flex items-start justify-between gap-3">
            <div>
              <p className="font-medium text-slate-900 flex items-center gap-2">
                {exp.description}
                {isNew && (
                  <span className="text-[10px] font-bold uppercase tracking-wide bg-indigo-600 text-white px-1.5 py-0.5 rounded">
                    New
                  </span>
                )}
              </p>
              <p className="text-xs text-slate-400 mt-0.5">
                {formatDate(exp.date)} · paid by{" "}
                <span className="font-medium text-slate-600">
                  {exp.paidById === currentMemberId ? "you" : exp.paidByName}
                </span>
              </p>
            </div>
            <p className="text-sm font-semibold text-slate-900 whitespace-nowrap">
              ₹{exp.amount.toFixed(2)}
            </p>
          </div>

          <div className="mt-3 flex flex-wrap gap-2">
            {exp.splits.map((s) => (
              <span
                key={s.memberId}
                className="text-xs rounded-full bg-slate-100 text-slate-600 px-2.5 py-1"
              >
                {s.memberId === currentMemberId ? "you" : s.memberName}: ₹{s.shareAmount.toFixed(2)}
              </span>
            ))}
          </div>

          <div className="mt-3 flex gap-4">
            <button
              onClick={() => setEditing(exp)}
              className="text-xs font-medium text-indigo-600 hover:text-indigo-700"
            >
              Edit
            </button>
            {deletingId === exp.id ? (
              <span className="text-xs flex items-center gap-2">
                <span className="text-slate-500">Delete this?</span>
                <button
                  onClick={() => handleDelete(exp.id)}
                  className="font-medium text-red-600 hover:text-red-700"
                >
                  Yes, delete
                </button>
                <button
                  onClick={() => setDeletingId(null)}
                  className="font-medium text-slate-500 hover:text-slate-700"
                >
                  Cancel
                </button>
              </span>
            ) : (
              <button
                onClick={() => setDeletingId(exp.id)}
                className="text-xs font-medium text-red-500 hover:text-red-600"
              >
                Delete
              </button>
            )}
          </div>
        </div>
        );
      })}

      {editing && (
        <Modal title="Edit expense" onClose={() => setEditing(null)}>
          <ExpenseForm
            group={group}
            currentMemberId={currentMemberId}
            initial={editing}
            submitLabel="Save changes"
            onSubmit={handleUpdate}
            onCancel={() => setEditing(null)}
          />
        </Modal>
      )}
    </div>
  );
}
