// Quote-outcome pricing engine: past quotes -> win rate by price band (per job type) -> recommended price.
import { parseCsv } from "./csv.mjs";
const num = v => Number(String(v ?? "").replace(/[$,]/g, ""));
const WON = /^(won|signed|paid|accepted|yes|1|true|paid late)$/i;
// CSV: date,client,job_type,size,price,outcome[,lead_source,cost]
// size = any unit you price by (sq ft, acres, visits). Prices are normalized to price per unit.
export function loadQuotes(text) {
  return parseCsv(text).map(r => ({ ...r, price: num(r.price), size: num(r.size) || 1, cost: num(r.cost) || 0, won: WON.test(String(r.outcome).trim()), late: /late/i.test(r.outcome || "") }))
    .filter(q => q.price > 0);
}
export function bands(quotes, nBands = 5) {
  const ppu = quotes.map(q => q.price / q.size).sort((a, b) => a - b);
  if (!ppu.length) return [];
  const edges = []; for (let i = 0; i <= nBands; i++) edges.push(ppu[Math.min(ppu.length - 1, Math.floor(i * (ppu.length - 1) / nBands))]);
  const out = [];
  for (let i = 0; i < nBands; i++) {
    const lo = edges[i], hi = edges[i + 1];
    const qs = quotes.filter(q => { const p = q.price / q.size; return p >= lo && (i === nBands - 1 ? p <= hi : p < hi); });
    if (!qs.length) continue;
    const won = qs.filter(q => q.won).length;
    // Laplace-smoothed win rate so a 1-for-1 band doesn't look like 100%
    const rate = (won + 1) / (qs.length + 2);
    const mid = (lo + hi) / 2;
    out.push({ lo: +lo.toFixed(4), hi: +hi.toFixed(4), mid: +mid.toFixed(4), n: qs.length, won, winRate: +rate.toFixed(3), rawWinRate: +(won / qs.length).toFixed(3) });
  }
  return out;
}
// Recommend: maximize expected profit = winRate(band) * (price - cost) using price-per-unit bands for the job type.
export function recommend(quotes, req) {
  const jt = String(req.job_type || "").toLowerCase();
  let pool = quotes.filter(q => String(q.job_type).toLowerCase() === jt);
  let scope = "job type '" + req.job_type + "'";
  if (pool.length < 8) { pool = quotes; scope = "all jobs (fewer than 8 '" + req.job_type + "' quotes)"; }
  const size = num(req.size) || 1;
  const costPerUnit = req.cost != null && req.cost !== "" ? num(req.cost) / size : (pool.reduce((a, q) => a + q.cost / q.size, 0) / pool.length) || 0;
  const bs = bands(pool, pool.length >= 40 ? 6 : 4);
  let best = null;
  for (const b of bs) {
    const price = b.mid * size, ev = b.winRate * (price - costPerUnit * size);
    const row = { ...b, price: Math.round(price), expectedProfit: Math.round(ev) };
    b.price = row.price; b.expectedProfit = row.expectedProfit;
    if (!best || ev > best.expectedProfit) best = row;
  }
  const overall = pool.filter(q => q.won).length / pool.length;
  return { scope, size, quotesUsed: pool.length, overallWinRate: +overall.toFixed(3), bands: bs, recommended: best,
    floor: Math.round(costPerUnit * size * 1.25), note: best ? "Quote about $" + best.price + ". Jobs priced in this band closed " + Math.round(best.rawWinRate * 100) + "% of the time (" + best.won + "/" + best.n + "), which gives the best expected profit." : "Not enough data" };
}
