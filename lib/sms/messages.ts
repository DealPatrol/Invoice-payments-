// Pay-link and overdue nudge copy. The link is the existing Invoice Jot pay page, not a public shortener.

export function formatMoney(currency: string, amount: number): string {
  try {
    return new Intl.NumberFormat('en-US', { style: 'currency', currency }).format(amount);
  } catch {
    return `${currency} ${amount.toFixed(2)}`;
  }
}

export function payLinkText(input: { shopName: string; invoiceNumber: string; amount: string; payUrl: string }): string {
  return `${input.shopName}: Invoice ${input.invoiceNumber} for ${input.amount} is ready. Pay securely: ${input.payUrl}\nReply STOP to opt out. Msg & data rates may apply.`;
}

export function overdueReminderText(input: {
  shopName: string;
  invoiceNumber: string;
  amount: string;
  payUrl: string;
  daysOverdue: number;
}): string {
  const when = input.daysOverdue === 1 ? '1 day overdue' : `${input.daysOverdue} days overdue`;
  return `${input.shopName}: Invoice ${input.invoiceNumber} is ${when}. Amount due ${input.amount}. Pay securely: ${input.payUrl}\nReply STOP to opt out.`;
}
