export type Session = {
  groupCode: string;
  memberId: string;
  memberName: string;
  groupName: string;
};

const KEY = "flatsplit_session";

export function getSession(): Session | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = window.localStorage.getItem(KEY);
    if (!raw) return null;
    return JSON.parse(raw) as Session;
  } catch {
    return null;
  }
}

export function setSession(session: Session) {
  window.localStorage.setItem(KEY, JSON.stringify(session));
}

export function clearSession() {
  window.localStorage.removeItem(KEY);
}

// Tracks when this member last opened the Expense Manager tab, so newly
// added expenses can show a "NEW" badge until they've been seen once.
function lastSeenKey(groupCode: string, memberId: string) {
  return `flatsplit_lastseen_${groupCode}_${memberId}`;
}

export function getLastSeenExpensesAt(groupCode: string, memberId: string): string | null {
  if (typeof window === "undefined") return null;
  return window.localStorage.getItem(lastSeenKey(groupCode, memberId));
}

export function setLastSeenExpensesAt(groupCode: string, memberId: string, iso: string) {
  window.localStorage.setItem(lastSeenKey(groupCode, memberId), iso);
}
