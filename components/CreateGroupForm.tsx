"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { api, ApiError } from "@/lib/api";

export default function CreateGroupForm() {
  const router = useRouter();
  const [groupName, setGroupName] = useState("");
  const [names, setNames] = useState<string[]>(["", ""]);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  function updateName(i: number, value: string) {
    setNames((prev) => prev.map((n, idx) => (idx === i ? value : n)));
  }

  function addRow() {
    setNames((prev) => [...prev, ""]);
  }

  function removeRow(i: number) {
    setNames((prev) => prev.filter((_, idx) => idx !== i));
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    const cleanNames = names.map((n) => n.trim()).filter(Boolean);
    if (!groupName.trim()) return setError("Give your group a name.");
    if (cleanNames.length < 2) return setError("Add at least 2 flatmates.");

    setLoading(true);
    try {
      const group = await api.createGroup(groupName.trim(), cleanNames);
      // Group created — now the creator picks who they are from the member list
      // by landing on the group page, which will prompt for identity selection.
      router.push(`/group/${group.code}?new=1`);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Failed to create group.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-5">
      <div>
        <label className="block text-sm font-medium text-slate-700 mb-1">
          Group name
        </label>
        <input
          value={groupName}
          onChange={(e) => setGroupName(e.target.value)}
          placeholder="e.g. Flat 3B"
          className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
        />
      </div>

      <div>
        <label className="block text-sm font-medium text-slate-700 mb-1">
          Flatmates
        </label>
        <div className="space-y-2">
          {names.map((n, i) => (
            <div key={i} className="flex gap-2">
              <input
                value={n}
                onChange={(e) => updateName(i, e.target.value)}
                placeholder={`Person ${i + 1}`}
                className="flex-1 rounded-lg border border-slate-300 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
              />
              {names.length > 2 && (
                <button
                  type="button"
                  onClick={() => removeRow(i)}
                  className="px-2 text-slate-400 hover:text-red-500"
                  aria-label="Remove"
                >
                  ✕
                </button>
              )}
            </div>
          ))}
        </div>
        <button
          type="button"
          onClick={addRow}
          className="mt-2 text-sm font-medium text-indigo-600 hover:text-indigo-700"
        >
          + Add another person
        </button>
      </div>

      {error && <p className="text-sm text-red-600">{error}</p>}

      <button
        type="submit"
        disabled={loading}
        className="w-full rounded-lg bg-indigo-600 py-2.5 text-sm font-semibold text-white hover:bg-indigo-700 disabled:opacity-60"
      >
        {loading ? "Creating…" : "Create group"}
      </button>
    </form>
  );
}
