"use client";

import { useEffect, useState } from "react";
import { GroupDTO } from "@/lib/types";
import { api } from "@/lib/api";
import { clearSession, Session } from "@/lib/session";
import BalanceOverview from "@/components/BalanceOverview";
import ExpenseForm, { ExpenseFormValues } from "@/components/ExpenseForm";
import ExpenseManager from "@/components/ExpenseManager";
import ExportPanel from "@/components/ExportPanel";

type Tab = "dashboard" | "add" | "manager" | "export";

const TABS: { id: Tab; label: string }[] = [
  { id: "dashboard", label: "Dashboard" },
  { id: "add", label: "Add expense" },
  { id: "manager", label: "Expense manager" },
  { id: "export", label: "Export sheets" },
];

export default function GroupApp({ session }: { session: Session }) {
  const [group, setGroup] = useState<GroupDTO | null>(null);
  const [tab, setTab] = useState<Tab>("dashboard");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  async function refresh() {
    try {
      const data = await api.getGroup(session.groupCode);
      setGroup(data);
      setError(null);
    } catch {
      setError("Couldn't load this group's data.");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    refresh();
  }, []);

  async function handleAddExpense(values: ExpenseFormValues) {
    await api.createExpense(session.groupCode, values);
    setTab("dashboard");
    await refresh();
  }

  function switchUser() {
    clearSession();
    window.location.href = `/group/${session.groupCode}`;
  }

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center text-slate-400 text-sm">
        Loading your group…
      </div>
    );
  }

  if (error || !group) {
    return (
      <div className="min-h-screen flex items-center justify-center text-red-500 text-sm">
        {error ?? "Something went wrong."}
      </div>
    );
  }

  return (
    <main className="min-h-screen bg-slate-50 pb-16">
      <header className="bg-white border-b border-slate-200">
        <div className="max-w-2xl mx-auto px-4 py-4 flex items-center justify-between">
          <div>
            <h1 className="font-bold text-slate-900">{group.name}</h1>
            <p className="text-xs text-slate-400">
              Code: <span className="font-mono">{group.code}</span> · You&apos;re{" "}
              <span className="font-medium text-slate-600">{session.memberName}</span>
            </p>
          </div>
          <button
            onClick={switchUser}
            className="text-xs font-medium text-slate-500 hover:text-slate-700"
          >
            Switch person
          </button>
        </div>
        <nav className="max-w-2xl mx-auto px-4 flex gap-1 overflow-x-auto">
          {TABS.map((t) => (
            <button
              key={t.id}
              onClick={() => setTab(t.id)}
              className={`whitespace-nowrap px-3 py-2.5 text-sm font-medium border-b-2 transition ${
                tab === t.id
                  ? "border-indigo-600 text-indigo-600"
                  : "border-transparent text-slate-500 hover:text-slate-700"
              }`}
            >
              {t.label}
            </button>
          ))}
        </nav>
      </header>

      <div className="max-w-2xl mx-auto px-4 py-6">
        {tab === "dashboard" && (
          <BalanceOverview group={group} currentMemberId={session.memberId} />
        )}
        {tab === "add" && (
          <div className="bg-white rounded-2xl border border-slate-200 p-6">
            <ExpenseForm
              group={group}
              currentMemberId={session.memberId}
              submitLabel="Add expense"
              onSubmit={handleAddExpense}
              onCancel={() => setTab("dashboard")}
            />
          </div>
        )}
        {tab === "manager" && (
          <ExpenseManager group={group} currentMemberId={session.memberId} onChanged={refresh} />
        )}
        {tab === "export" && <ExportPanel group={group} />}
      </div>
    </main>
  );
}
