/** Same late-fee addition the email reminder uses once an invoice is overdue. */
export function amountDue(total: number, lateFeePercent: number, overdue: boolean): number {
  const fee = overdue ? total * (lateFeePercent / 100) : 0;
  return Math.round((total + fee) * 100) / 100;
}
