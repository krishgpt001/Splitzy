"use client";

import { useEffect, useState } from "react";
import { api } from "@/lib/api";

type LogEntry = {
  id: string;
  action: string;
  summary: string;
  createdAt: string;
};

const ACTION_ICONS: Record<string, string> = {
  CREATE_EXPENSE: "➕",
  UPDATE_EXPENSE: "✏️",
  DELETE_EXPENSE: "🗑️",
  CREATE_DUTY: "🧹",
  SELF_ASSIGN_DUTY: "🙋",
  RANDOM_ASSIGN_DUTY: "🎲",
  TOGGLE_DUTY: "☑️",
  AUTO_PENALTY: "⚠️",
};

function formatWhen(iso: string) {
  const date = new Date(iso);
  const diffMs = Date.now() - date.getTime();
  const diffMins = Math.round(diffMs / 60000);
  if (diffMins < 1) return "just now";
  if (diffMins < 60) return `${diffMins}m ago`;
  const diffHours = Math.round(diffMins / 60);
  if (diffHours < 24) return `${diffHours}h ago`;
  return date.toLocaleDateString("en-IN", { day: "2-digit", month: "short" }) +
    " " +
    date.toLocaleTimeString("en-IN", { hour: "2-digit", minute: "2-digit" });
}

export default function AuditLogPanel({ groupCode }: { groupCode: string }) {
  const [logs, setLogs] = useState<LogEntry[] | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    api
      .getAuditLog(groupCode)
      .then(setLogs)
      .catch(() => setError("Couldn't load activity."));
  }, [groupCode]);

  if (error) return <p className="text-sm text-red-600">{error}</p>;
  if (!logs) return <div className="text-center py-16 text-slate-400 text-sm">Loading activity…</div>;
  if (logs.length === 0) {
    return <div className="text-center py-16 text-slate-400 text-sm">No activity yet.</div>;
  }

  return (
    <div className="space-y-2">
      <p className="text-xs text-slate-400">
        A record of who added, edited, or deleted things — helps settle disputes.
      </p>
      {logs.map((log) => (
        <div
          key={log.id}
          className="flex items-start gap-3 rounded-lg border border-slate-100 bg-white px-3 py-2.5"
        >
          <span className="text-base leading-none mt-0.5">{ACTION_ICONS[log.action] ?? "•"}</span>
          <div className="flex-1">
            <p className="text-sm text-slate-800">{log.summary}</p>
            <p className="text-xs text-slate-400 mt-0.5">{formatWhen(log.createdAt)}</p>
          </div>
        </div>
      ))}
    </div>
  );
}
