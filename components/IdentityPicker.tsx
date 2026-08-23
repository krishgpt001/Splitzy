"use client";

import { useState } from "react";
import { api, ApiError } from "@/lib/api";
import { setSession, setLastSeenExpensesAt } from "@/lib/session";
import { MemberDTO } from "@/lib/types";

export default function IdentityPicker({
  code,
  groupName,
  members,
  onDone,
}: {
  code: string;
  groupName: string;
  members: MemberDTO[];
  onDone: () => void;
}) {
  const [adding, setAdding] = useState(false);
  const [newName, setNewName] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  function choose(member: MemberDTO) {
    setSession({ groupCode: code, memberId: member.id, memberName: member.name, groupName });
    // Don't flag every pre-existing expense as "NEW" the first time someone joins.
    setLastSeenExpensesAt(code, member.id, new Date().toISOString());
    onDone();
  }

  async function handleAdd(e: React.FormEvent) {
    e.preventDefault();
    if (!newName.trim()) return;
    setLoading(true);
    setError(null);
    try {
      const member = await api.addMember(code, newName.trim());
      choose(member);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Couldn't add you.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <main className="min-h-screen bg-slate-50 flex items-center justify-center px-4 py-12">
      <div className="w-full max-w-md">
        <div className="text-center mb-6">
          <h1 className="text-xl font-bold text-slate-900">{groupName}</h1>
          <p className="text-sm text-slate-500 mt-1">Who are you?</p>
        </div>

        <div className="bg-white rounded-2xl shadow-sm border border-slate-200 p-6 space-y-2">
          {members.map((m) => (
            <button
              key={m.id}
              onClick={() => choose(m)}
              className="w-full text-left rounded-lg border border-slate-200 px-4 py-2.5 text-sm font-medium text-slate-800 hover:border-indigo-400 hover:bg-indigo-50 transition"
            >
              {m.name}
            </button>
          ))}

          {!adding ? (
            <button
              onClick={() => setAdding(true)}
              className="w-full text-left text-sm font-medium text-indigo-600 hover:text-indigo-700 pt-2"
            >
              + I&apos;m not on this list
            </button>
          ) : (
            <form onSubmit={handleAdd} className="pt-2 flex gap-2">
              <input
                autoFocus
                value={newName}
                onChange={(e) => setNewName(e.target.value)}
                placeholder="Your name"
                className="flex-1 rounded-lg border border-slate-300 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
              />
              <button
                type="submit"
                disabled={loading}
                className="rounded-lg bg-indigo-600 px-3 text-sm font-semibold text-white hover:bg-indigo-700 disabled:opacity-60"
              >
                {loading ? "…" : "Join"}
              </button>
            </form>
          )}
          {error && <p className="text-sm text-red-600">{error}</p>}
        </div>
      </div>
    </main>
  );
}
