# Real P&L Suite — UX Guide, Multi-Broker Architecture & Git Maintenance Plan

This document outlines how to make **Real P&L Calculator** easier to use, how to expand its fee engine beyond **INDmoney** to support other Indian trading apps (Zerodha, Groww, Upstox, Angel One, Dhan, etc.), and how to maintain this public GitHub repository cleanly from scratch.

---

## 1. Making the Calculator More User-Friendly

Currently, `Real P&L Calculator.html` is a single-file app with Simple/Split modes, period filtering, live/offline NSE-BSE quote fetching, and detailed Indian tax/fee math. Here are high-impact UX improvements you can build next:

### A. Quick-Add & Less Typing
- **One-Tap Broker Selector at the Top:** Place a compact broker dropdown (`INDmoney`, `Zerodha`, `Groww`, `Angel One`, `Upstox`, `Dhan`, `Custom`) right next to **Segment** (`Intraday` / `Delivery`) so users don't have to dig into *Tools → Fee settings* to change rates.
- **Smart Defaults & Remembering Last Used:** Remember the last selected Exchange (`NSE`/`BSE`), Segment (`Intraday`/`Delivery`), and Broker so creating a `+ New Trade` takes fewer taps.
- **Quick Quantity Chips:** Add small tap-chips (`+10`, `+25`, `+50`, `+100`) under Quantity for fast mobile entry.

### B. Clearer Visual Feedback
- **Net P&L vs. Charges Progress Bar:** A thin horizontal bar inside the Result card showing how much of your gross profit goes to **Net Profit** (green) vs. **Brokerage & Taxes** (amber/red). Beginners immediately see if they are over-trading small targets.
- **Breakeven Pill:** Highlight the exact **Breakeven Sell Price** (including exit fees + DP charge) right next to the Sell Price input so users know the minimum exit price before hitting Sell.
- **Readable Trade Chips:** In the top `#chipsBar`, show a tiny dot or badge for **OPEN** positions (amber dot) vs. **CLOSED** trades (green/red), making it effortless to spot active holdings.

### C. Mobile / Android Experience
- **Installable PWA ("Add to Home Screen"):** Add a `<link rel="manifest">` and a basic Service Worker when hosted (e.g., on GitHub Pages). On Android Chrome, users can tap **Add to Home Screen** and use it like a native app—even offline.
- **Shareable Text Summary:** Add a **Copy Summary** button next to **Download Excel** that copies a clean WhatsApp/Telegram-ready snippet:
  ```text
  RELIANCE (NSE · Intraday)
  Buy: 10 @ ₹1,360.00 | Sell: 10 @ ₹1,375.00
  Gross: +₹150.00 | Fees: ₹42.18 | Net: +₹107.82
  ```

---

## 2. Supporting Other Trading Apps (Multi-Broker Fee Engine)

### How Calculation Works Right Now
In `Real P&L Calculator.html`:
- `DEFAULT_RATES` stores a single flat object of percentages and rupee caps (`brokPct`, `brokMin`, `brokMax`, `sttIntra`, `sttDel`, `nse`, `bse`, `sebi`, `stampIntra`, `stampDel`, `dp`, `gst`, `stcg`, `cess`).
- `computeFees(buys, sells, type, R)` calculates:
  1. **Brokerage per order:** `orderBrok(v) = Math.max(R.brokMin, Math.min(R.brokMax, v * R.brokPct / 100))`
  2. **Statutory charges (same across all brokers):**
     - **STT:** `sellVal * sttIntra%` (Intraday) or `(buyVal + sellVal) * sttDel%` (Delivery)
     - **Exchange Txn:** `val * (nse% or bse%)`
     - **SEBI Turnover Fee:** `(buyVal + sellVal) * sebi%`
     - **Stamp Duty (Buy side):** `buyVal * (stampIntra% or stampDel%)`
     - **GST:** `(brok + dp + exch + sebi) * gst%`
  3. **DP Charge:** `R.dp * sellDays.size` (charged once per scrip per Delivery sell day).

### Why `DEFAULT_RATES` Needs One Structural Upgrade
Right now, `computeFees` uses the **same** `brokPct / brokMin / brokMax` for both Intraday and Delivery. That works for INDmoney, **but other brokers charge differently for Intraday vs. Delivery**:
- **Zerodha / Dhan:** ₹0 brokerage on Equity Delivery; `min(₹20, 0.03%)` per executed order on Intraday.
- **Groww / Upstox:** Different percentage/cap or flat fee rules depending on segment and plan.
- **Angel One:** Flat ₹20 or percentage-based depending on segment/plan.

*(Note: Always verify each broker's latest official tariff sheet before finalizing numbers, as brokers update brokerage and DP charges periodically.)*

### Recommended Design: `BROKER_PRESETS` + Split Segment Brokerage

1. **Split brokerage fields in `R` into Intraday and Delivery:**
   ```js
   const STATUTORY_RATES = {
     sttIntra: 0.025, sttDel: 0.1,
     nse: 0.00307, bse: 0.00375, sebi: 0.0001,
     stampIntra: 0.003, stampDel: 0.015,
     gst: 18, stcg: 20, cess: 4
   };

   const BROKER_PRESETS = {
     INDMONEY: {
       label: 'INDmoney',
       brokIntraPct: 0.1, brokIntraMin: 2, brokIntraMax: 20,
       brokDelPct: 0.1,   brokDelMin: 2,   brokDelMax: 20,
       dp: 18.5
     },
     ZERODHA: {
       label: 'Zerodha',
       brokIntraPct: 0.03, brokIntraMin: 0, brokIntraMax: 20,
       brokDelPct: 0,      brokDelMin: 0,   brokDelMax: 0,
       dp: 13.5 // verify latest CDSL + Zerodha DP tariff before GST
     },
     GROWW: {
       label: 'Groww',
       brokIntraPct: 0.05, brokIntraMin: 0, brokIntraMax: 20,
       brokDelPct: 0.05,   brokDelMin: 0, brokDelMax: 20,
       dp: 18.5
     },
     CUSTOM: {
       label: 'Custom',
       // User-editable values saved in localStorage
     }
   };
   ```

2. **Update `orderBrok` inside `computeFees(buys, sells, type, R)`:**
   ```js
   const intra = type === 'INTRADAY';
   const pct = intra ? R.brokIntraPct : R.brokDelPct;
   const minB = intra ? R.brokIntraMin : R.brokDelMin;
   const maxB = intra ? R.brokIntraMax : R.brokDelMax;

   const orderBrok = v => {
     if (v <= 0 || pct <= 0) return 0;
     const raw = (v * pct) / 100;
     return maxB > 0 ? Math.max(minB, Math.min(maxB, raw)) : Math.max(minB, raw);
   };
   ```
   - When `pct === 0` (like Zerodha Delivery), `orderBrok` cleanly returns `0`.
   - When `minB === 0`, small orders aren't forced to a ₹2 minimum.

3. **Keep Backward Compatibility with Saved Data:**
   - In `loadState()`, if an older `localStorage` backup only has `brokPct`, `brokMin`, `brokMax`, migrate them automatically into both `brokIntra*` and `brokDel*` so existing users never lose their settings.

4. **Optional: Per-Trade Broker Tag:**
   - Store `broker: 'INDMONEY'` on each trade (defaulting to the user's global selected broker). That way, someone who trades Delivery on Zerodha and Intraday on INDmoney can track both accurately in the same portfolio!

---

## 3. Git Repository Maintenance Plan (Building & Maintaining From Scratch)

Since this is a public repository and you are building and maintaining it yourself, a clean, disciplined Git workflow makes your project easy to read, trustworthy, and portfolio-ready.

### A. Clean Up the Repository Structure
Keep only source and documentation files in Git—never commit temporary or OS-generated artifacts:
- Add a **`.gitignore`** file at the root:
  ```gitignore
  __pycache__/
  *.pyc
  *.backup.html
  .DS_Store
  Thumbs.db
  ```
- Keep a clear **`README.md`** explaining:
  - What the project does and why you built it (calculating *real* net P&L after every Indian market charge).
  - Features (Intraday/Delivery, Split tranches, STCG tax, Excel/CSV/JSON export, Live/Offline mode).
  - How to run it locally or via GitHub Pages.
  - A disclaimer that fee presets are for estimation and users should verify against their broker's contract note.
- Add a **`CHANGELOG.md`** (following [Keep a Changelog](https://keepachangelog.com/)) to log each release's features and bug fixes.
- Add a **`LICENSE`** file (e.g., `MIT`) so others know how they can use or fork your code.

### B. Branching & Commit Workflow
Avoid committing directly to `main` for larger changes:
1. **Create a feature/fix branch** for each task:
   ```bash
   git checkout -b feat/multi-broker-presets
   git checkout -b fix/intraday-breakeven-rounding
   ```
2. **Make small, focused commits** with clear messages describing *what* and *why*:
   - `feat: split intraday and delivery brokerage rates in fee engine`
   - `ui: add broker selector dropdown next to segment`
   - `fix: handle zero-brokerage delivery orders in orderBrok`
   - `docs: update README with broker fee comparison`
3. **Test before merging** (verify Simple mode, Split/Average mode, Excel/CSV export, and mobile viewport).
4. **Merge to `main` and tag releases:**
   ```bash
   git checkout main
   git merge --no-ff feat/multi-broker-presets
   git tag -a v1.1.0 -m "Add multi-broker fee presets"
   git push origin main --tags
   ```

### C. Keep Your Repo Professional & Easy to Use
- **Host on GitHub Pages:** Enable GitHub Pages from `main` (rename or link `index.html` to `Real P&L Calculator.html`). Then you—and anyone on Android or desktop—can open the app directly from your GitHub Pages URL without transferring `.html` files.
- **Use GitHub Issues for Your Roadmap:** Open issues for planned features (e.g. `#1 Add Zerodha & Groww presets`, `#2 Add PWA manifest for Android`) and reference them in commits (`Closes #1`). This creates a transparent, authentic build history from day one.
- **Protect Your Privacy:** Keep using your GitHub noreply email (`git config user.email "98152494+SuvraSandeep@users.noreply.github.com"`) for all commits so pushes always succeed cleanly.
