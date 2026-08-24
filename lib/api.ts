export class ApiError extends Error {}

async function handle(res: Response) {
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new ApiError(data?.error || "Something went wrong.");
  }
  return data;
}

export const api = {
  createGroup: (name: string, members: string[]) =>
    fetch("/api/groups", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name, members }),
    }).then(handle),

  getGroup: (code: string) => fetch(`/api/groups/${code}`).then(handle),

  addMember: (code: string, name: string) =>
    fetch(`/api/groups/${code}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name }),
    }).then(handle),

  createExpense: (code: string, payload: unknown) =>
    fetch(`/api/groups/${code}/expenses`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    }).then(handle),

  subscribePush: (code: string, memberId: string, subscription: PushSubscriptionJSON) =>
    fetch(`/api/groups/${code}/subscribe`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ memberId, subscription }),
    }).then(handle),

  updateExpense: (code: string, id: string, payload: unknown) =>
    fetch(`/api/groups/${code}/expenses/${id}`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    }).then(handle),

  deleteExpense: (code: string, id: string, actorId: string) =>
    fetch(`/api/groups/${code}/expenses/${id}`, {
      method: "DELETE",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ actorId }),
    }).then(handle),

  getDuties: (code: string) => fetch(`/api/groups/${code}/duties`).then(handle),

  createDuty: (
    code: string,
    payload: { name: string; frequency: "DAILY" | "WEEKLY"; peopleCount: number; penaltyAmount: number; actorId: string }
  ) =>
    fetch(`/api/groups/${code}/duties`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    }).then(handle),

  assignDuty: (code: string, dutyId: string, mode: "self" | "random", memberId: string) =>
    fetch(`/api/groups/${code}/duties/${dutyId}/assign`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ mode, memberId }),
    }).then(handle),

  toggleDutyAssignment: (
    code: string,
    dutyId: string,
    assignmentId: string,
    done: boolean,
    actorId: string
  ) =>
    fetch(`/api/groups/${code}/duties/${dutyId}/assignments/${assignmentId}`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ done, actorId }),
    }).then(handle),

  setUpiId: (code: string, memberId: string, upiId: string) =>
    fetch(`/api/groups/${code}/members/${memberId}/upi`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ upiId }),
    }).then(handle),

  getAuditLog: (code: string) => fetch(`/api/groups/${code}/audit`).then(handle),
};
