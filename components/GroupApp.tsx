"use client";

import { useEffect, useState } from "react";
import { GroupDTO } from "@/lib/types";
import { api } from "@/lib/api";
import { Session } from "@/lib/session";
import BalanceOverview from "@/components/BalanceOverview";
import ExpenseForm, { ExpenseFormValues } from "@/components/ExpenseForm";
import ExpenseManager from "@/components/ExpenseManager";
import ExportPanel from "@/components/ExportPanel";
import NotificationBell from "@/components/NotificationBell";
import DutyManager from "@/components/DutyManager";
import SettleUp from "@/components/SettleUp";
import AuditLogPanel from "@/components/AuditLogPanel";
import InstallPrompt from "@/components/InstallPrompt";
import { getLastSeenExpensesAt } from "@/lib/session";

type Tab = "dashboard" | "add" | "manager" | "duties" | "export" | "activity";

const TABS: { id: Tab; label: string }[] = [
  { id: "dashboard", label: "Dashboard" },
  { id: "add", label: "Add expense" },
  { id: "manager", label: "Expense manager" },
  { id: "duties", label: "Duties" },
  { id: "export", label: "Export sheets" },
  { id: "activity", label: "Activity" },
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
    await api.createExpense(session.groupCode, { ...values, actorId: session.memberId });
    setTab("dashboard");
    await refresh();
  }

  const unreadCount = group
    ? (() => {
        const seen = getLastSeenExpensesAt(session.groupCode, session.memberId);
        if (!seen) return 0;
        return group.expenses.filter((e) => new Date(e.createdAt) > new Date(seen)).length;
      })()
    : 0;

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
        <div className="max-w-2xl mx-auto px-4 py-4 flex items-start justify-between gap-4">
          <div>
            <h1 className="font-bold text-slate-900">{group.name}</h1>
            <p className="text-xs text-slate-400">
              Code: <span className="font-mono">{group.code}</span> · You&apos;re{" "}
              <span className="font-medium text-slate-600">{session.memberName}</span>
            </p>
          </div>
          <NotificationBell groupCode={group.code} memberId={session.memberId} />
        </div>
        <nav className="max-w-2xl mx-auto px-4 flex gap-1 overflow-x-auto">
          {TABS.map((t) => (
            <button
              key={t.id}
              onClick={() => setTab(t.id)}
              className={`relative whitespace-nowrap px-3 py-2.5 text-sm font-medium border-b-2 transition ${
                tab === t.id
                  ? "border-indigo-600 text-indigo-600"
                  : "border-transparent text-slate-500 hover:text-slate-700"
              }`}
            >
              {t.label}
              {t.id === "manager" && unreadCount > 0 && (
                <span className="ml-1.5 inline-flex items-center justify-center min-w-[1.1rem] h-[1.1rem] rounded-full bg-indigo-600 text-white text-[10px] font-bold px-1">
                  {unreadCount}
                </span>
              )}
            </button>
          ))}
        </nav>
      </header>

      <div className="max-w-2xl mx-auto px-4 py-6">
        {tab === "dashboard" && (
          <div className="space-y-8">
            <BalanceOverview group={group} currentMemberId={session.memberId} />
            <SettleUp group={group} currentMemberId={session.memberId} onUpiUpdated={refresh} />
          </div>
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
        {tab === "duties" && (
          <DutyManager groupCode={session.groupCode} currentMemberId={session.memberId} />
        )}
        {tab === "export" && <ExportPanel group={group} />}
        {tab === "activity" && <AuditLogPanel groupCode={session.groupCode} />}
      </div>
      <InstallPrompt />
    </main>
  );
}
