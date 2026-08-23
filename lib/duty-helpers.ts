export type Frequency = "DAILY" | "WEEKLY";

/**
 * Returns the start/end of the current period for a duty's frequency,
 * based on server (UTC) time. Daily = midnight to midnight. Weekly = Monday
 * to Sunday (ISO week).
 */
export function getCurrentPeriod(frequency: Frequency, now: Date = new Date()) {
  if (frequency === "DAILY") {
    const start = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()));
    const end = new Date(start);
    end.setUTCDate(end.getUTCDate() + 1);
    return { periodStart: start, periodEnd: end, label: start.toLocaleDateString("en-IN", { day: "2-digit", month: "short" }) };
  }

  // WEEKLY — find this week's Monday.
  const day = now.getUTCDay(); // 0 = Sunday
  const diffToMonday = day === 0 ? 6 : day - 1;
  const start = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate() - diffToMonday));
  const end = new Date(start);
  end.setUTCDate(end.getUTCDate() + 7);
  const endLabel = new Date(end);
  endLabel.setUTCDate(endLabel.getUTCDate() - 1);
  const label = `${start.toLocaleDateString("en-IN", { day: "2-digit", month: "short" })} – ${endLabel.toLocaleDateString("en-IN", { day: "2-digit", month: "short" })}`;
  return { periodStart: start, periodEnd: end, label };
}

export function getPreviousPeriodStart(frequency: Frequency, periodStart: Date) {
  const prev = new Date(periodStart);
  if (frequency === "DAILY") prev.setUTCDate(prev.getUTCDate() - 1);
  else prev.setUTCDate(prev.getUTCDate() - 7);
  return prev;
}

/**
 * Picks `count` members for the current period, avoiding anyone who was
 * assigned to the immediately previous period when there are enough other
 * candidates to do so.
 */
export function pickRotatedAssignees(
  allMemberIds: string[],
  previousAssigneeIds: string[],
  count: number
): string[] {
  const prevSet = new Set(previousAssigneeIds);
  const fresh = allMemberIds.filter((id) => !prevSet.has(id));
  const repeatCandidates = allMemberIds.filter((id) => prevSet.has(id));

  const pool = fresh.length >= count ? fresh : [...fresh, ...shuffle(repeatCandidates)];
  return shuffle(pool).slice(0, Math.min(count, allMemberIds.length));
}

function shuffle<T>(arr: T[]): T[] {
  const copy = [...arr];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}
