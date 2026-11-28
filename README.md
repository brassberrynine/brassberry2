# Dugar Portfolio (web)

Track the Dugar family's NSE/BSE stocks (long and short), mutual funds, FDs and other investments, grouped **by person** (Rajiv Dugar, Rajiv Dugar HUF, Priya, Rhythm…) and by folder / account (Angel One, Zerodha, MF, FD…). Live NSE/BSE prices, reports, news, member profiles. Installable as an app on phones (Android / iPhone) and PCs (Chrome / Edge).

- **Data stays on this device.** Portfolio, profiles and documents live in this browser (localStorage + IndexedDB). Nothing is uploaded.
- **Persons & folders:** every folder (account) belongs to one person/entity, matched by the exact holder name. "Rajiv Dugar HUF" is separate from "Rajiv Dugar". Use the scope menu (top) or the drawer to see one person's folders combined.
- **Import = snapshot sync:** importing a statement (Angel One / broker PDF, Zerodha / Groww / other Excel-CSV, CAS, CAMS / KFintech, pasted text) for a folder replaces that folder's holdings *from that same source*: sold holdings are removed, quantities / average prices updated, new ones added. A preview (Added / Updated / Removed) is shown before anything changes. Holdings from other brokers are not touched.
- **Profiles:** personal details, PAN / Aadhaar / bank / demat (masked, tap to reveal), nominee, insurance, documents (images / PDFs kept in IndexedDB). Optional app PIN (Settings → Security).
- **Backup:** Settings → Backup & restore. JSON includes persons, folders, holdings and profiles; documents optional. Backups from the older Family Portfolio app restore and are upgraded automatically. The backup file contains PAN / Aadhaar in readable form: keep it private.
- **Prices:** NSE India quote API for NSE stocks, BSE India for BSE scrips (and second try), automatic fallback to Yahoo Finance (~15 min delayed). Each price shows its source and time, e.g. `NSE live · 3:41 PM` or `Yahoo ~15m · 3:26 PM`. MF NAVs: mfapi.in / AMFI. News: Google News.

## Live prices and your own proxy (optional)

Browsers cannot call NSE/BSE directly (CORS), so the app goes through the free public relay `r.jina.ai`. That relay allows roughly 20 requests a minute, so live exchange quotes are fetched for the 10 biggest holdings per refresh and the rest use Yahoo. NSE may also block public relays at times; the app then uses BSE and Yahoo automatically.

For live quotes on every holding, deploy this free Cloudflare Worker (dash.cloudflare.com → Workers → Create → paste → Deploy) and put `https://YOUR-WORKER.workers.dev/?url=` in Settings → Live prices → Custom proxy:

```js
export default {
  async fetch(req) {
    const cors = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': '*' };
    if (req.method === 'OPTIONS') return new Response(null, { headers: cors });
    const target = new URL(req.url).searchParams.get('url') || '';
    const ok = /^https:\/\/(www\.nseindia\.com|api\.bseindia\.com|query[12]\.finance\.yahoo\.com|api\.mfapi\.in|news\.google\.com|portal\.amfiindia\.com)\//.test(target);
    if (!ok) return new Response('host not allowed', { status: 403, headers: cors });
    const h = { 'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) Chrome/124 Safari/537.36', 'Accept': 'application/json,text/plain,*/*', 'Accept-Language': 'en-IN,en;q=0.9' };
    if (target.includes('nseindia.com')) {            // NSE needs session cookies from its home page
      const home = await fetch('https://www.nseindia.com/', { headers: h });
      h.Cookie = (home.headers.getSetCookie ? home.headers.getSetCookie() : [home.headers.get('set-cookie') || '']).map(c => c.split(';')[0]).join('; ');
      h.Referer = 'https://www.nseindia.com/';
    }
    if (target.includes('bseindia.com')) h.Referer = 'https://www.bseindia.com/';
    const r = await fetch(target, { headers: h });
    return new Response(r.body, { status: r.status, headers: { ...cors, 'Content-Type': r.headers.get('Content-Type') || 'text/plain' } });
  }
};
```

The proxy only forwards public price / NAV / news requests. Your holdings and profiles never leave the device.
