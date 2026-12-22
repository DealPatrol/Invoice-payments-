import { stateByCode } from './states';

export const TAX_YEAR = 2026;
export const SE_NET_EARNINGS_FACTOR = 0.9235;
export const SE_TAX_FLOOR = 400;
export const SS_WAGE_BASE_2026 = 184_500;
export const SS_RATE = 0.124;
export const MEDICARE_RATE = 0.029;
export const ADDITIONAL_MEDICARE_RATE = 0.009;

export type FilingStatus = 'single' | 'mfj' | 'mfs' | 'hoh';

export const FILING_STATUSES: { id: FilingStatus; label: string }[] = [
  { id: 'single', label: 'Single' },
  { id: 'mfj', label: 'Married filing jointly' },
  { id: 'mfs', label: 'Married filing separately' },
  { id: 'hoh', label: 'Head of household' },
];

/** 2026 standard deduction (IRS Rev. Proc. 2025-32 / OBBB). */
export const STANDARD_DEDUCTION_2026: Record<FilingStatus, number> = {
  single: 16_100,
  mfj: 32_200,
  mfs: 16_100,
  hoh: 24_150,
};

const ADDITIONAL_MEDICARE_THRESHOLD: Record<FilingStatus, number> = {
  single: 200_000,
  mfj: 250_000,
  mfs: 125_000,
  hoh: 200_000,
};

/** Upper bound of each 2026 ordinary bracket, then the rate that applies above the previous bound. */
const BRACKETS_2026: Record<FilingStatus, { upTo: number; rate: number }[]> = {
  single: [
    { upTo: 12_400, rate: 0.10 },
    { upTo: 50_400, rate: 0.12 },
    { upTo: 105_700, rate: 0.22 },
    { upTo: 201_775, rate: 0.24 },
    { upTo: 256_225, rate: 0.32 },
    { upTo: 640_600, rate: 0.35 },
    { upTo: Infinity, rate: 0.37 },
  ],
  mfj: [
    { upTo: 24_800, rate: 0.10 },
    { upTo: 100_800, rate: 0.12 },
    { upTo: 211_400, rate: 0.22 },
    { upTo: 403_550, rate: 0.24 },
    { upTo: 512_450, rate: 0.32 },
    { upTo: 768_700, rate: 0.35 },
    { upTo: Infinity, rate: 0.37 },
  ],
  mfs: [
    { upTo: 12_400, rate: 0.10 },
    { upTo: 50_400, rate: 0.12 },
    { upTo: 105_700, rate: 0.22 },
    { upTo: 201_775, rate: 0.24 },
    { upTo: 256_225, rate: 0.32 },
    { upTo: 384_350, rate: 0.35 },
    { upTo: Infinity, rate: 0.37 },
  ],
  hoh: [
    { upTo: 17_700, rate: 0.10 },
    { upTo: 67_450, rate: 0.12 },
    { upTo: 105_700, rate: 0.22 },
    { upTo: 201_775, rate: 0.24 },
    { upTo: 256_200, rate: 0.32 },
    { upTo: 640_600, rate: 0.35 },
    { upTo: Infinity, rate: 0.37 },
  ],
};

export interface EstimatedTaxInput {
  netSelfEmploymentIncome: number;
  filingStatus: FilingStatus;
  state: string;
}

export interface EstimatedTaxResult {
  netSelfEmploymentIncome: number;
  filingStatus: FilingStatus;
  state: string;
  seEarnings: number;
  selfEmploymentTax: number;
  deductibleHalfSeTax: number;
  agi: number;
  standardDeduction: number;
  taxableIncome: number;
  federalIncomeTax: number;
  stateIncomeTax: number;
  annualTax: number;
  quarterlyPayment: number;
  setAsidePercent: number;
  stateNote: string;
}

function money(value: number): number {
  return Math.round(value * 100) / 100;
}

export function isFilingStatus(value: string): value is FilingStatus {
  return value === 'single' || value === 'mfj' || value === 'mfs' || value === 'hoh';
}

export function federalIncomeTax(taxableIncome: number, filingStatus: FilingStatus): number {
  let remaining = Math.max(0, taxableIncome);
  let previous = 0;
  let tax = 0;
  for (const bracket of BRACKETS_2026[filingStatus]) {
    const slice = Math.min(remaining, bracket.upTo - previous);
    if (slice <= 0) break;
    tax += slice * bracket.rate;
    remaining -= slice;
    previous = bracket.upTo;
  }
  return money(tax);
}

export function selfEmploymentTax(netIncome: number, filingStatus: FilingStatus): { seEarnings: number; tax: number; deductibleHalf: number } {
  const seEarnings = money(Math.max(0, netIncome) * SE_NET_EARNINGS_FACTOR);
  if (seEarnings < SE_TAX_FLOOR) return { seEarnings, tax: 0, deductibleHalf: 0 };
  const socialSecurity = Math.min(seEarnings, SS_WAGE_BASE_2026) * SS_RATE;
  const medicare = seEarnings * MEDICARE_RATE;
  const additional = Math.max(0, seEarnings - ADDITIONAL_MEDICARE_THRESHOLD[filingStatus]) * ADDITIONAL_MEDICARE_RATE;
  const tax = money(socialSecurity + medicare + additional);
  const deductibleHalf = money((socialSecurity + medicare) / 2);
  return { seEarnings, tax, deductibleHalf };
}

export function estimateQuarterlyTax(input: EstimatedTaxInput): EstimatedTaxResult {
  const net = Math.max(0, Number.isFinite(input.netSelfEmploymentIncome) ? input.netSelfEmploymentIncome : 0);
  const filingStatus = isFilingStatus(input.filingStatus) ? input.filingStatus : 'single';
  const state = stateByCode(input.state) ?? stateByCode('TX')!;
  const se = selfEmploymentTax(net, filingStatus);
  const agi = money(Math.max(0, net - se.deductibleHalf));
  const standardDeduction = STANDARD_DEDUCTION_2026[filingStatus];
  const taxableIncome = money(Math.max(0, agi - standardDeduction));
  const federal = federalIncomeTax(taxableIncome, filingStatus);
  const stateIncomeTax = money(taxableIncome * state.rate);
  const annualTax = money(se.tax + federal + stateIncomeTax);
  const quarterlyPayment = money(annualTax / 4);
  const setAsidePercent = net > 0 ? Math.min(100, Math.ceil((annualTax / net) * 1000) / 10) : 0;
  return {
    netSelfEmploymentIncome: money(net),
    filingStatus,
    state: state.code,
    seEarnings: se.seEarnings,
    selfEmploymentTax: se.tax,
    deductibleHalfSeTax: se.deductibleHalf,
    agi,
    standardDeduction,
    taxableIncome,
    federalIncomeTax: federal,
    stateIncomeTax,
    annualTax,
    quarterlyPayment,
    setAsidePercent,
    stateNote: state.note,
  };
}
