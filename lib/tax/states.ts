export interface UsState {
  code: string;
  name: string;
  /** Simplified 2026 rate used only for a rough set-aside. Not a state return. */
  rate: number;
  note: string;
}

const NO_WAGE_TAX = 'No state tax on wage or self-employment income in this estimate.';

/** Simplified state income-tax rates for a set-aside estimate. Confirm the current state form. */
export const US_STATES: UsState[] = [
  { code: 'AL', name: 'Alabama', rate: 0.05, note: 'Simplified 5% estimate.' },
  { code: 'AK', name: 'Alaska', rate: 0, note: NO_WAGE_TAX },
  { code: 'AZ', name: 'Arizona', rate: 0.025, note: 'Simplified 2.5% flat estimate.' },
  { code: 'AR', name: 'Arkansas', rate: 0.039, note: 'Simplified 3.9% estimate.' },
  { code: 'CA', name: 'California', rate: 0.06, note: 'Simplified 6% estimate. California brackets are progressive.' },
  { code: 'CO', name: 'Colorado', rate: 0.044, note: 'Simplified 4.4% flat estimate.' },
  { code: 'CT', name: 'Connecticut', rate: 0.05, note: 'Simplified 5% estimate.' },
  { code: 'DE', name: 'Delaware', rate: 0.055, note: 'Simplified 5.5% estimate.' },
  { code: 'DC', name: 'District of Columbia', rate: 0.065, note: 'Simplified 6.5% estimate.' },
  { code: 'FL', name: 'Florida', rate: 0, note: NO_WAGE_TAX },
  { code: 'GA', name: 'Georgia', rate: 0.0519, note: 'Simplified 5.19% flat estimate.' },
  { code: 'HI', name: 'Hawaii', rate: 0.07, note: 'Simplified 7% estimate.' },
  { code: 'ID', name: 'Idaho', rate: 0.053, note: 'Simplified 5.3% estimate.' },
  { code: 'IL', name: 'Illinois', rate: 0.0495, note: 'Simplified 4.95% flat estimate.' },
  { code: 'IN', name: 'Indiana', rate: 0.0295, note: 'Simplified 2.95% flat estimate.' },
  { code: 'IA', name: 'Iowa', rate: 0.038, note: 'Simplified 3.8% flat estimate.' },
  { code: 'KS', name: 'Kansas', rate: 0.0558, note: 'Simplified 5.58% estimate.' },
  { code: 'KY', name: 'Kentucky', rate: 0.035, note: 'Simplified 3.5% flat estimate.' },
  { code: 'LA', name: 'Louisiana', rate: 0.03, note: 'Simplified 3% flat estimate.' },
  { code: 'ME', name: 'Maine', rate: 0.0715, note: 'Simplified 7.15% estimate.' },
  { code: 'MD', name: 'Maryland', rate: 0.0575, note: 'Simplified 5.75% estimate, before local tax.' },
  { code: 'MA', name: 'Massachusetts', rate: 0.05, note: 'Simplified 5% flat estimate.' },
  { code: 'MI', name: 'Michigan', rate: 0.0425, note: 'Simplified 4.25% flat estimate.' },
  { code: 'MN', name: 'Minnesota', rate: 0.068, note: 'Simplified 6.8% estimate.' },
  { code: 'MS', name: 'Mississippi', rate: 0.044, note: 'Simplified 4.4% estimate.' },
  { code: 'MO', name: 'Missouri', rate: 0.047, note: 'Simplified 4.7% estimate.' },
  { code: 'MT', name: 'Montana', rate: 0.059, note: 'Simplified 5.9% estimate.' },
  { code: 'NE', name: 'Nebraska', rate: 0.052, note: 'Simplified 5.2% estimate.' },
  { code: 'NV', name: 'Nevada', rate: 0, note: NO_WAGE_TAX },
  { code: 'NH', name: 'New Hampshire', rate: 0, note: NO_WAGE_TAX },
  { code: 'NJ', name: 'New Jersey', rate: 0.055, note: 'Simplified 5.5% estimate.' },
  { code: 'NM', name: 'New Mexico', rate: 0.049, note: 'Simplified 4.9% estimate.' },
  { code: 'NY', name: 'New York', rate: 0.06, note: 'Simplified 6% estimate, before local tax.' },
  { code: 'NC', name: 'North Carolina', rate: 0.0399, note: 'Simplified 3.99% flat estimate.' },
  { code: 'ND', name: 'North Dakota', rate: 0.0195, note: 'Simplified 1.95% estimate.' },
  { code: 'OH', name: 'Ohio', rate: 0.0275, note: 'Simplified 2.75% estimate, before local tax.' },
  { code: 'OK', name: 'Oklahoma', rate: 0.0475, note: 'Simplified 4.75% estimate.' },
  { code: 'OR', name: 'Oregon', rate: 0.08, note: 'Simplified 8% estimate.' },
  { code: 'PA', name: 'Pennsylvania', rate: 0.0307, note: 'Simplified 3.07% flat estimate, before local tax.' },
  { code: 'RI', name: 'Rhode Island', rate: 0.0475, note: 'Simplified 4.75% estimate.' },
  { code: 'SC', name: 'South Carolina', rate: 0.062, note: 'Simplified 6.2% estimate.' },
  { code: 'SD', name: 'South Dakota', rate: 0, note: NO_WAGE_TAX },
  { code: 'TN', name: 'Tennessee', rate: 0, note: NO_WAGE_TAX },
  { code: 'TX', name: 'Texas', rate: 0, note: NO_WAGE_TAX },
  { code: 'UT', name: 'Utah', rate: 0.045, note: 'Simplified 4.5% flat estimate.' },
  { code: 'VT', name: 'Vermont', rate: 0.066, note: 'Simplified 6.6% estimate.' },
  { code: 'VA', name: 'Virginia', rate: 0.0575, note: 'Simplified 5.75% estimate.' },
  { code: 'WA', name: 'Washington', rate: 0, note: NO_WAGE_TAX },
  { code: 'WV', name: 'West Virginia', rate: 0.0482, note: 'Simplified 4.82% estimate.' },
  { code: 'WI', name: 'Wisconsin', rate: 0.053, note: 'Simplified 5.3% estimate.' },
  { code: 'WY', name: 'Wyoming', rate: 0, note: NO_WAGE_TAX },
];

export function stateByCode(code: string): UsState | undefined {
  return US_STATES.find((state) => state.code === code);
}
