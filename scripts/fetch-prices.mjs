// Fetches quotes for the five tickers and writes out/prices.json.
// Source: CNBC quote service (free, no key).
import { mkdirSync, writeFileSync } from "node:fs";

const SYMS = ["QQQ", "ANT", "NVDA", "META", "GOOGL"];
const PREV_URL = "https://raw.githubusercontent.com/ywdivergent-gif/portfolio-tracker/data/prices.json";
const QUOTE_URL = "https://quote.cnbc.com/quote-html-webservice/restQuote/symbolType/symbol?symbols=" +
  SYMS.join("%7C") + "&requestMethod=itv&noform=1&partnerId=2&fund=1&exthrs=0&output=json";
// Closes from Nov 30, 2026, used only until the first regular-hours update replaces them.
const SEED_PREV = { QQQ: 658.15, ANT: 106.45, NVDA: 152.55, META: 633.47, GOOGL: 295.16 };
const num = (v) => Number(String(v ?? "").replace(/[$,]/g, ""));

let stored = {};
try {
  const res = await fetch(PREV_URL + "?t=" + Date.now());
  if (res.ok) stored = await res.json();
} catch {}

const res = await fetch(QUOTE_URL, { headers: { "User-Agent": "Mozilla/5.0", Accept: "application/json" } });
if (!res.ok) { console.error(`Quote request failed: HTTP ${res.status}`); process.exit(1); }
let quotes = (await res.json())?.FormattedQuoteResult?.FormattedQuote ?? [];
if (!Array.isArray(quotes)) quotes = [quotes];

const out = { updatedAt: new Date().toISOString(), source: "CNBC" };
let fresh = 0;
for (const s of SYMS) {
  const q = quotes.find((x) => x.symbol === s);
  const last = num(q?.last), close = num(q?.previous_day_closing);
  const keptPrev = num(stored[s]?.prev) > 0 ? num(stored[s].prev) : SEED_PREV[s];
  if (!q || !(last > 0) || !(close > 0)) {
    if (stored[s]) out[s] = stored[s];
    console.error(`${s}: no usable quote`);
    continue;
  }
  if (q.curmktstatus === "REG_MKT") {
    // Market open: live price against the previous session's close.
    out[s] = { last, prev: close, asOf: q.last_time };
  } else {
    // Market closed: the feed's "previous close" is the latest official close.
    // Keep the close before it so the day's P/L still shows the last session.
    out[s] = { last: close, prev: keptPrev, asOf: q.last_time, closed: true };
  }
  fresh++;
}
if (fresh === 0) { console.error("No quotes fetched; leaving existing prices in place."); process.exit(1); }
mkdirSync("out", { recursive: true });
writeFileSync("out/prices.json", JSON.stringify(out, null, 1));
console.log(JSON.stringify(out));
