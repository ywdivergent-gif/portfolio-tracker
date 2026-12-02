// Fetches delayed quotes for the five tickers and writes out/prices.json.
// Source: Yahoo Finance chart endpoint (free, no key, unofficial).
import { mkdirSync, writeFileSync } from "node:fs";

const SYMS = ["QQQ", "ANT", "NVDA", "META", "GOOGL"];
const PREV_URL = "https://raw.githubusercontent.com/ywdivergent-gif/portfolio-tracker/data/prices.json";
const UA = "Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0 Safari/537.36";

async function quote(sym) {
  for (const host of ["query1", "query2"]) {
    try {
      const res = await fetch(`https://${host}.finance.yahoo.com/v8/finance/chart/${sym}?interval=1d&range=1d`, { headers: { "User-Agent": UA } });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const meta = (await res.json()).chart.result[0].meta;
      const last = Number(meta.regularMarketPrice);
      const prev = Number(meta.chartPreviousClose ?? meta.previousClose);
      if (!(last > 0) || !(prev > 0)) throw new Error("missing price fields");
      return { last, prev, asOf: new Date(meta.regularMarketTime * 1000).toISOString() };
    } catch (e) {
      console.error(`${sym} via ${host}: ${e.message}`);
    }
  }
  return null;
}

let previous = {};
try {
  const res = await fetch(PREV_URL + "?t=" + Date.now());
  if (res.ok) previous = await res.json();
} catch {}

const out = { updatedAt: new Date().toISOString(), source: "Yahoo Finance (delayed)" };
let fresh = 0;
for (const s of SYMS) {
  const q = await quote(s);
  if (q) { out[s] = q; fresh++; }
  else if (previous[s]) out[s] = previous[s];
}
if (fresh === 0) {
  console.error("No quotes fetched; leaving existing prices in place.");
  process.exit(1);
}
mkdirSync("out", { recursive: true });
writeFileSync("out/prices.json", JSON.stringify(out, null, 1));
console.log(JSON.stringify(out));
