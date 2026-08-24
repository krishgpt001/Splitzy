"use client";

import { useEffect, useState } from "react";
import { api, ApiError } from "@/lib/api";
import { DutyDTO } from "@/lib/types";

const PENALTY_OPTIONS = [20, 30, 40, 50, 60, 70, 80, 90, 100];
const PEOPLE_OPTIONS = [1, 2, 3, 4];

function formatDeadline(iso: string) {
  return new Date(iso).toLocaleDateString("en-IN", { day: "2-digit", month: "short" }) +
    " " +
    new Date(iso).toLocaleTimeString("en-IN", { hour: "2-digit", minute: "2-digit" });
}

export default function DutyManager({
  groupCode,
  currentMemberId,
}: {
  groupCode: string;
  currentMemberId: string;
}) {
  const [duties, setDuties] = useState<DutyDTO[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [showAddForm, setShowAddForm] = useState(false);

  async function refresh() {
    try {
      const data = await api.getDuties(groupCode);
      setDuties(data);
      setError(null);
    } catch {
      setError("Couldn't load duties.");
    }
  }

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    refresh();
  }, []);

  async function handleAssign(dutyId: string, mode: "self" | "random") {
    setError(null);
    try {
      await api.assignDuty(groupCode, dutyId, mode, currentMemberId);
      await refresh();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Couldn't assign.");
    }
  }

  async function handleToggle(dutyId: string, assignmentId: string, done: boolean) {
    setError(null);
    try {
      await api.toggleDutyAssignment(groupCode, dutyId, assignmentId, done, currentMemberId);
      await refresh();
    } catch {
      setError("Couldn't update that.");
    }
  }

  if (!duties) {
    return <div className="text-center py-16 text-slate-400 text-sm">Loading duties…</div>;
  }

  return (
    <div className="space-y-4">
      {error && <p className="text-sm text-red-600">{error}</p>}

      {duties.length === 0 && !showAddForm && (
        <div className="text-center py-10 text-slate-400 text-sm">
          No duties set up yet — like a weekly cleaning roster.
        </div>
      )}

      {duties.map((duty) => {
        const filledSlots = duty.currentAssignments.length;
        const remainingSlots = duty.peopleCount - filledSlots;
        const iAmAssigned = duty.currentAssignments.some((a) => a.memberId === currentMemberId);

        return (
          <div key={duty.id} className="rounded-xl border border-slate-200 bg-white p-4">
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="font-medium text-slate-900">{duty.name}</p>
                <p className="text-xs text-slate-400 mt-0.5">
                  {duty.frequency === "DAILY" ? "Daily" : "Weekly"} · {duty.peopleCount}{" "}
                  {duty.peopleCount === 1 ? "person" : "people"} · ₹{duty.penaltyAmount} penalty ·{" "}
                  this period: {duty.currentPeriodLabel}
                </p>
              </div>
            </div>

            <div className="mt-3 space-y-1.5">
              {duty.currentAssignments.map((a) => (
                <label
                  key={a.id}
                  className="flex items-center gap-2 rounded-lg border border-slate-100 bg-slate-50 px-3 py-2 text-sm"
                >
                  <input
                    type="checkbox"
                    checked={a.done}
                    onChange={(e) => handleToggle(duty.id, a.id, e.target.checked)}
                    className="h-4 w-4 rounded border-slate-300 text-indigo-600 focus:ring-indigo-500"
                  />
                  <span className="flex-1 text-slate-800">
                    {a.memberId === currentMemberId ? "You" : a.memberName}
                  </span>
                  {!a.done && (
                    <span className="text-xs text-slate-400">due {formatDeadline(a.periodEnd)}</span>
                  )}
                  {a.done && <span className="text-xs text-emerald-600">Done</span>}
                </label>
              ))}
            </div>

            {remainingSlots > 0 && (
              <div className="mt-3 flex gap-3">
                {!iAmAssigned && (
                  <button
                    onClick={() => handleAssign(duty.id, "self")}
                    className="text-xs font-medium text-indigo-600 hover:text-indigo-700"
                  >
                    + Assign myself
                  </button>
                )}
                <button
                  onClick={() => handleAssign(duty.id, "random")}
                  className="text-xs font-medium text-slate-600 hover:text-slate-800"
                >
                  🎲 Randomly assign {remainingSlots > 1 ? `${remainingSlots} more` : "someone"}
                </button>
              </div>
            )}

            {duty.recentAssignments.length > 0 && (
              <details className="mt-3">
                <summary className="text-xs text-slate-400 cursor-pointer hover:text-slate-600">
                  Past periods
                </summary>
                <div className="mt-2 space-y-1">
                  {duty.recentAssignments.map((a) => (
                    <div key={a.id} className="flex items-center justify-between text-xs text-slate-500">
                      <span>{a.memberId === currentMemberId ? "You" : a.memberName}</span>
                      <span className={a.done ? "text-emerald-600" : a.penalized ? "text-rose-600" : "text-slate-400"}>
                        {a.done ? "Done" : a.penalized ? "Missed — penalized" : "Pending"}
                      </span>
                    </div>
                  ))}
                </div>
              </details>
            )}
          </div>
        );
      })}

      {showAddForm ? (
        <AddDutyForm
          groupCode={groupCode}
          actorId={currentMemberId}
          onCreated={async () => {
            setShowAddForm(false);
            await refresh();
          }}
          onCancel={() => setShowAddForm(false)}
        />
      ) : (
        <button
          onClick={() => setShowAddForm(true)}
          className="w-full rounded-lg border border-dashed border-slate-300 py-2.5 text-sm font-medium text-slate-500 hover:border-indigo-400 hover:text-indigo-600"
        >
          + Add a duty
        </button>
      )}
    </div>
  );
}

function AddDutyForm({
  groupCode,
  actorId,
  onCreated,
  onCancel,
}: {
  groupCode: string;
  actorId: string;
  onCreated: () => Promise<void>;
  onCancel: () => void;
}) {
  const [name, setName] = useState("");
  const [frequency, setFrequency] = useState<"DAILY" | "WEEKLY">("WEEKLY");
  const [peopleCount, setPeopleCount] = useState(2);
  const [penaltyAmount, setPenaltyAmount] = useState(50);
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!name.trim()) return setError("Give the duty a name.");
    setSubmitting(true);
    setError(null);
    try {
      await api.createDuty(groupCode, { name: name.trim(), frequency, peopleCount, penaltyAmount, actorId });
      await onCreated();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Couldn't create duty.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} className="rounded-xl border border-slate-200 bg-white p-4 space-y-4">
      <div>
        <label className="block text-sm font-medium text-slate-700 mb-1">Duty name</label>
        <input
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder="e.g. Clean kitchen"
          className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
        />
      </div>

      <div className="grid grid-cols-3 gap-3">
        <div>
          <label className="block text-xs font-medium text-slate-600 mb-1">Frequency</label>
          <select
            value={frequency}
            onChange={(e) => setFrequency(e.target.value as "DAILY" | "WEEKLY")}
            className="w-full rounded-lg border border-slate-300 px-2 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
          >
            <option value="DAILY">Daily</option>
            <option value="WEEKLY">Weekly</option>
          </select>
        </div>
        <div>
          <label className="block text-xs font-medium text-slate-600 mb-1">People needed</label>
          <select
            value={peopleCount}
            onChange={(e) => setPeopleCount(Number(e.target.value))}
            className="w-full rounded-lg border border-slate-300 px-2 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
          >
            {PEOPLE_OPTIONS.map((n) => (
              <option key={n} value={n}>
                {n}
              </option>
            ))}
          </select>
        </div>
        <div>
          <label className="block text-xs font-medium text-slate-600 mb-1">Penalty (₹)</label>
          <select
            value={penaltyAmount}
            onChange={(e) => setPenaltyAmount(Number(e.target.value))}
            className="w-full rounded-lg border border-slate-300 px-2 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
          >
            {PENALTY_OPTIONS.map((n) => (
              <option key={n} value={n}>
                ₹{n}
              </option>
            ))}
          </select>
        </div>
      </div>

      {error && <p className="text-sm text-red-600">{error}</p>}

      <div className="flex gap-3">
        <button
          type="button"
          onClick={onCancel}
          className="flex-1 rounded-lg border border-slate-300 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50"
        >
          Cancel
        </button>
        <button
          type="submit"
          disabled={submitting}
          className="flex-1 rounded-lg bg-indigo-600 py-2 text-sm font-semibold text-white hover:bg-indigo-700 disabled:opacity-60"
        >
          {submitting ? "Adding…" : "Add duty"}
        </button>
      </div>
    </form>
  );
}
