"use client";

import { useEffect, useState } from "react";
import { useParams } from "next/navigation";
import Link from "next/link";
import { api, ApiError } from "@/lib/api";
import { getSession, Session } from "@/lib/session";
import IdentityPicker from "@/components/IdentityPicker";
import GroupApp from "@/components/GroupApp";
import { MemberDTO } from "@/lib/types";

export default function GroupPage() {
  const params = useParams<{ code: string }>();
  const code = (params.code as string).toUpperCase();

  const [session, setSession] = useState<Session | null | undefined>(undefined);
  const [groupMeta, setGroupMeta] = useState<{ name: string; members: MemberDTO[] } | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const existing = getSession();
    if (existing && existing.groupCode === code) {
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setSession(existing);
      return;
    }
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setSession(null);
    api
      .getGroup(code)
      .then((data) => setGroupMeta({ name: data.name, members: data.members }))
      .catch((err) => setError(err instanceof ApiError ? err.message : "Group not found."));
  }, [code]);

  if (error) {
    return (
      <div className="min-h-screen flex items-center justify-center px-4">
        <div className="text-center">
          <p className="text-red-500 text-sm mb-2">{error}</p>
          <Link href="/" className="text-sm font-medium text-indigo-600 hover:text-indigo-700">
            Back to home
          </Link>
        </div>
      </div>
    );
  }

  if (session === undefined) return null; // reading localStorage

  if (session) return <GroupApp session={session} />;

  if (!groupMeta) {
    return (
      <div className="min-h-screen flex items-center justify-center text-slate-400 text-sm">
        Loading…
      </div>
    );
  }

  return (
    <IdentityPicker
      code={code}
      groupName={groupMeta.name}
      members={groupMeta.members}
      onDone={() => setSession(getSession())}
    />
  );
}
