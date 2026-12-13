// Phone helpers adapted from DealPatrol/fpg-local-growth lib/sms.js.
// US/Canada numbers only: this product's texts go out on a US 10DLC or toll-free sender.

export function normalizePhone(p: string | null | undefined): string | null {
  const d = String(p || '').replace(/\D/g, '');
  if (d.length === 10) return `+1${d}`;
  if (d.length === 11 && d.startsWith('1')) return `+${d}`;
  return null;
}

export function prettyPhone(p: string | null | undefined): string {
  const d = String(p || '').replace(/\D/g, '').slice(-10);
  return d.length === 10 ? `(${d.slice(0, 3)}) ${d.slice(3, 6)}-${d.slice(6)}` : p || '';
}

export function segments(body: string): number {
  const gsm = /^[\x20-\x7E\n\r]*$/.test(body);
  const per = gsm ? 160 : 70;
  const multi = gsm ? 153 : 67;
  return body.length <= per ? 1 : Math.ceil(body.length / multi);
}
