# JebMeKitna — Focused Enhancement & UX Plan

> **Core Mission:** *Stop celebrating gross profit.* Give Indian retail traders their exact **Net In-Hand P&L**, **Exit Breakeven**, and **Broker Comparison** across split/averaged orders — fast, clean, and mobile-friendly.

---

## Phase 1 — Instant "Aha!" & Daily Usability (Highest Value, Zero Clutter)
1. [x] **1-Click "Refresh All Live Prices"**
   - Add a **↻ Refresh Prices** button in the Portfolio summary bar to update live NSE/BSE CMP across all open holdings in one tap.
2. [x] **"Fee Trap" Plain-English Alert**
   - When a trade is green in gross profit (`gross > 0`) but charges eat `> 25%` or turn it net red (`net <= 0`), show a clear callout: e.g. *"Fee Trap: +₹120 gross turns −₹22 net after ₹142 charges. Clear ₹204.60 to break even."*
3. [x] **1-Tap Target Chips (`Breakeven`, `+1%`, `+2%`, `+5%`)**
   - Clean quick-test chips under **Test Exit / Target Price (₹)** in both Beginner & Expert modes so mobile users can check *"What if I sell at +2%?"* in one tap without typing.

---

## Phase 2 — Real Indian Tax & Position Management
4. [x] **Smart STCG (20%) vs LTCG (12.5%) Auto-Detection**
   - Automatically use Buy Date & Sell Date (`heldDays > 365`) on Delivery trades to apply **12.5% LTCG** (with ₹1.25L annual exemption note) vs **20% STCG**.
5. [x] **1-Tap Partial / Full Exit Helper**
   - Add quick **Sell 50%** / **Sell All @ CMP** helpers on open positions so users don't have to manually compute half-quantities when booking partial profits.

---

## Phase 3 — Organic Sharing & Native Mobile Feel
6. **Shareable "Truth Receipt" PNG Card**
   - Download a crisp WhatsApp/X-ready dark-mode image showing *Gross Profit vs. Real Net In-Hand + Charges Paid*.
7. **PWA ("Add to Home Screen")**
   - Add `manifest.webmanifest` + app icons so Android/iOS users can install JebMeKitna as a home-screen app.

---

## Completed Foundation
- [x] Split / Average multi-tranche buys & sells as default
- [x] Cleaner Beginner mode + step-by-step labels & placeholders
- [x] Inline `✕` tab close + `(Draft)` label + Cloud Sync deletion fix
- [x] Signed-in-only Feedback + sanitized Worker errors
- [x] Sticky thumb-friendly mobile dock for Trading Game
- [x] Updated User Guide & About copy
