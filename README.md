# JebMeKitna

**J**ust **E**xact **B**ill, **M**inus **E**verything — **K**eep **I**t **T**rue, **N**et & **A**ccurate.

> *Stop celebrating gross profit. Ask JebMeKitna first.*

An Indian equity **Intraday & Delivery** real net P&L calculator built from scratch in vanilla HTML/CSS/JS. It deducts Brokerage, STT, Exchange transaction charges, SEBI turnover fee, Stamp Duty, DP charges, 18% GST, and optional STCG tax so you know what actually lands in your bank account.

## Features
- **Beginner & Expert Modes:** Simple 1-Buy / 1-Sell guided mode for beginners; Split/Average multi-tranche orders, STCG tax toggle, What-If Target Ladder, and rate overrides for power users.
- **Multi-Broker Support (`brokers.json`):** INDmoney, Zerodha, Groww, Dhan, Angel One, and Upstox presets (with separate Intraday & Delivery rules and automatic weekly pricing-page checks via GitHub Actions).
- **Auto-FIFO Mixed-Day Calculation:** Automatically splits same-day Intraday vs. overnight Delivery quantities inside a single Delivery trade.
- **Live NSE/BSE Quotes + Offline Mode:** Built-in stock search and live quote fetching via `/api/proxy`, or one-click **Offline** mode for manual entry.
- **Import & Export:** Export to Excel (`.xls`), CSV, or JSON backup, and import/append both broker tradebook CSVs and JebMeKitna’s own exported CSVs.
- **100% Private:** No logins or databases—all trades stay in your browser's `localStorage`.

## Deploy for Free (20+ Users with Live NSE/BSE Prices)

### Option A: Cloudflare Pages (Recommended)
1. Push this repo to GitHub.
2. Go to **Cloudflare Dashboard → Workers & Pages → Create → Pages → Connect to Git**.
3. Select this repository with **Build command:** *(leave empty)* and **Build output directory:** `/`.
4. Deploy — Cloudflare automatically serves `index.html` and runs `functions/api/proxy.js` at `/api/proxy` (100,000 free requests/day).

### Option B: Vercel
1. Go to **vercel.com → Add New Project → Import Git Repository**.
2. Leave framework preset as **Other** and deploy.
3. Vercel automatically serves `index.html` and runs `api/proxy.js` at `/api/proxy`.

### Option C: Local PC (Offline or Live)
- Double-click `Start Live P&L.bat` (runs `live_proxy.py` on `http://127.0.0.1:8765/`), or open `index.html` directly in any browser.
