"use client";

import { useEffect, useState } from "react";
import { api, ApiError } from "@/lib/api";
import { enablePushNotifications, getExistingSubscription, pushSupported } from "@/lib/push-client";

type Status = "unsupported" | "checking" | "off" | "on" | "denied";

export default function NotificationBell({
  groupCode,
  memberId,
}: {
  groupCode: string;
  memberId: string;
}) {
  const [status, setStatus] = useState<Status>("checking");
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!pushSupported()) {
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setStatus("unsupported");
      return;
    }
    if (Notification.permission === "denied") {
      setStatus("denied");
      return;
    }
    getExistingSubscription().then((sub) => setStatus(sub ? "on" : "off"));
  }, []);

  async function handleEnable() {
    setError(null);
    try {
      const sub = await enablePushNotifications();
      if (!sub) {
        setStatus(Notification.permission === "denied" ? "denied" : "off");
        return;
      }
      await api.subscribePush(groupCode, memberId, sub.toJSON());
      setStatus("on");
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Couldn't enable notifications.");
    }
  }

  if (status === "unsupported" || status === "checking") return null;

  if (status === "on") {
    return <span className="text-xs font-medium text-emerald-600">🔔 Notifications on</span>;
  }

  if (status === "denied") {
    return (
      <span className="text-xs text-slate-400" title="Enable notifications in your browser's site settings">
        🔕 Blocked in browser
      </span>
    );
  }

  return (
    <div className="text-right">
      <button
        onClick={handleEnable}
        className="text-xs font-medium text-indigo-600 hover:text-indigo-700"
      >
        🔔 Turn on notifications
      </button>
      {error && <p className="text-xs text-red-500 mt-0.5">{error}</p>}
    </div>
  );
}
