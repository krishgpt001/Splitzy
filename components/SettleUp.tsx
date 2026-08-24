"use client";

import { useState } from "react";
import QRCode from "qrcode";
import { GroupDTO, computeBalances } from "@/lib/types";
import { simplifyDebts, SettlementTransaction } from "@/lib/settle";
import { buildUpiLink, isValidUpiId } from "@/lib/upi";
import { api, ApiError } from "@/lib/api";

export default function SettleUp({
  group,
  currentMemberId,
  onUpiUpdated,
}: {
  group: GroupDTO;
  currentMemberId: string;
  onUpiUpdated: () => Promise<void>;
}) {
  const balances = computeBalances(group);
  const transactions = simplifyDebts(balances);
  const me = group.members.find((m) => m.id === currentMemberId);

  if (transactions.length === 0) {
    return (
      <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-700">
        Everyone&apos;s settled up — no payments needed right now.
      </div>
    );
  }

  return (
    <div className="space-y-3">
      <h3 className="text-sm font-semibold text-slate-700">Settle up</h3>
      <p className="text-xs text-slate-400 -mt-2">
        The smallest set of payments that clears everyone&apos;s balance.
      </p>

      {me && <UpiIdSetup groupCode={group.code} memberId={currentMemberId} currentUpiId={me.upiId} onSaved={onUpiUpdated} />}

      {transactions.map((t, i) => (
        <SettlementRow key={i} txn={t} group={group} currentMemberId={currentMemberId} />
      ))}
    </div>
  );
}

function SettlementRow({
  txn,
  group,
  currentMemberId,
}: {
  txn: SettlementTransaction;
  group: GroupDTO;
  currentMemberId: string;
}) {
  const [qrDataUrl, setQrDataUrl] = useState<string | null>(null);
  const [showQr, setShowQr] = useState(false);
  const payee = group.members.find((m) => m.id === txn.toId);
  const iAmPayer = txn.fromId === currentMemberId;
  const iAmPayee = txn.toId === currentMemberId;

  const upiLink = payee?.upiId
    ? buildUpiLink({
        payeeVpa: payee.upiId,
        payeeName: payee.name,
        amount: txn.amount,
        note: `${group.name} settlement`,
      })
    : null;

  async function toggleQr() {
    if (!upiLink) return;
    if (!qrDataUrl) {
      const url = await QRCode.toDataURL(upiLink, { margin: 1, width: 220 });
      setQrDataUrl(url);
    }
    setShowQr((v) => !v);
  }

  return (
    <div className="rounded-xl border border-slate-200 bg-white p-4">
      <div className="flex items-center justify-between gap-3">
        <p className="text-sm text-slate-800">
          <span className="font-medium">{iAmPayer ? "You" : txn.fromName}</span>
          {" owe "}
          <span className="font-medium">{iAmPayee ? "you" : txn.toName}</span>
        </p>
        <p className="text-sm font-semibold text-slate-900">₹{txn.amount.toFixed(2)}</p>
      </div>

      {!payee?.upiId && (
        <p className="text-xs text-slate-400 mt-2">
          {iAmPayee ? "Add your UPI ID above to get a pay link." : `${txn.toName} hasn't added a UPI ID yet.`}
        </p>
      )}

      {upiLink && (
        <div className="mt-3 flex items-center gap-3">
          {iAmPayer && (
            <a
              href={upiLink}
              className="rounded-lg bg-indigo-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-indigo-700"
            >
              Pay via UPI
            </a>
          )}
          <button
            onClick={toggleQr}
            className="text-xs font-medium text-slate-500 hover:text-slate-700"
          >
            {showQr ? "Hide QR" : "Show QR code"}
          </button>
        </div>
      )}

      {showQr && qrDataUrl && (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={qrDataUrl} alt={`UPI QR code to pay ${txn.toName}`} className="mt-3 rounded-lg border border-slate-100" width={180} height={180} />
      )}
    </div>
  );
}

function UpiIdSetup({
  groupCode,
  memberId,
  currentUpiId,
  onSaved,
}: {
  groupCode: string;
  memberId: string;
  currentUpiId: string | null;
  onSaved: () => Promise<void>;
}) {
  const [editing, setEditing] = useState(!currentUpiId);
  const [value, setValue] = useState(currentUpiId ?? "");
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    if (!isValidUpiId(value)) {
      setError("That doesn't look like a valid UPI ID (e.g. yourname@okhdfcbank).");
      return;
    }
    setSaving(true);
    setError(null);
    try {
      await api.setUpiId(groupCode, memberId, value.trim());
      setEditing(false);
      await onSaved();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Couldn't save that.");
    } finally {
      setSaving(false);
    }
  }

  if (!editing && currentUpiId) {
    return (
      <div className="flex items-center justify-between rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-xs">
        <span className="text-slate-500">
          Your UPI ID: <span className="font-medium text-slate-800">{currentUpiId}</span>
        </span>
        <button onClick={() => setEditing(true)} className="font-medium text-indigo-600 hover:text-indigo-700">
          Change
        </button>
      </div>
    );
  }

  return (
    <form onSubmit={handleSave} className="rounded-xl border border-indigo-200 bg-indigo-50/50 p-4">
      <p className="text-xs font-medium text-slate-700 mb-2">
        Add your UPI ID so others can pay you with one tap.
      </p>
      <div className="flex gap-2">
        <input
          value={value}
          onChange={(e) => setValue(e.target.value)}
          placeholder="yourname@okhdfcbank"
          className="flex-1 rounded-lg border border-slate-300 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
        />
        <button
          type="submit"
          disabled={saving}
          className="rounded-lg bg-indigo-600 px-3 text-sm font-semibold text-white hover:bg-indigo-700 disabled:opacity-60"
        >
          {saving ? "…" : "Save"}
        </button>
      </div>
      {error && <p className="text-xs text-red-600 mt-1.5">{error}</p>}
    </form>
  );
}
