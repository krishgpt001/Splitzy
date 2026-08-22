"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import CreateGroupForm from "@/components/CreateGroupForm";
import JoinGroupForm from "@/components/JoinGroupForm";
import { getSession } from "@/lib/session";

export default function Home() {
  const router = useRouter();
  const [tab, setTab] = useState<"create" | "join">("join");
  const [checkingSession, setCheckingSession] = useState(true);

  useEffect(() => {
    const existing = getSession();
    if (existing) {
      router.replace(`/group/${existing.groupCode}`);
      return;
    }
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setCheckingSession(false);
  }, [router]);

  if (checkingSession) {
    return (
      <main className="min-h-screen flex items-center justify-center text-slate-400 text-sm">
        Loading…
      </main>
    );
  }

  return (
    <main className="min-h-screen bg-slate-50 flex items-center justify-center px-4 py-12">
      <div className="w-full max-w-md">
        <div className="text-center mb-8">
          <h1 className="text-2xl font-bold text-slate-900">FlatSplit</h1>
          <p className="text-sm text-slate-500 mt-1">
            Split expenses with your flatmates &mdash; no confusion, no glitches.
          </p>
        </div>

        <div className="bg-white rounded-2xl shadow-sm border border-slate-200 p-6">
          <div className="flex rounded-lg bg-slate-100 p-1 mb-6">
            <button
              onClick={() => setTab("join")}
              className={`flex-1 rounded-md py-1.5 text-sm font-medium transition ${
                tab === "join" ? "bg-white shadow text-slate-900" : "text-slate-500"
              }`}
            >
              Join a group
            </button>
            <button
              onClick={() => setTab("create")}
              className={`flex-1 rounded-md py-1.5 text-sm font-medium transition ${
                tab === "create" ? "bg-white shadow text-slate-900" : "text-slate-500"
              }`}
            >
              Create a group
            </button>
          </div>

          {tab === "join" ? <JoinGroupForm /> : <CreateGroupForm />}
        </div>

        <p className="text-center text-xs text-slate-400 mt-6">
          Your group&apos;s code is permanent — save it somewhere your flatmates can find it.
        </p>
      </div>
    </main>
  );
}
