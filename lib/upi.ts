/**
 * Builds a UPI payment deep link. Tapping this on a phone opens the user's
 * UPI app (GPay, PhonePe, Paytm, etc.) with the payee, amount, and a note
 * already filled in.
 */
export function buildUpiLink({
  payeeVpa,
  payeeName,
  amount,
  note,
}: {
  payeeVpa: string;
  payeeName: string;
  amount: number;
  note: string;
}): string {
  const params = new URLSearchParams({
    pa: payeeVpa,
    pn: payeeName,
    am: amount.toFixed(2),
    cu: "INR",
    tn: note,
  });
  return `upi://pay?${params.toString()}`;
}

const UPI_ID_PATTERN = /^[\w.\-]{2,256}@[a-zA-Z]{2,64}$/;

export function isValidUpiId(value: string): boolean {
  return UPI_ID_PATTERN.test(value.trim());
}
