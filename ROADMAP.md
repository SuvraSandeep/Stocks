# JebMeKitna — Roadmap & Future Enhancements

Reference list of remaining polish items and high-impact features for **JebMeKitna**.

---

## 1. Polish & Cleanup (Quick Wins)
- [ ] **Custom Domain:** Point a clean domain (e.g., `jebmekitna.in` / `.com`) to the Cloudflare Worker instead of `jebmekitna.suvra-stg.workers.dev`. *(Skipped for now — keeping free `workers.dev`)*
- [x] **Cleaner Draft Tabs:** Show `(Draft)` instead of `(—)` on empty trade tabs, and add a quick `✕` close button directly on tabs.
- [ ] **End-to-End Mobile QA:** Test Calculator (Beginner/Expert), Holdings CSV Import, and Trading Game sticky mobile dock on real Android/iOS screens.
- [x] **Update Guide & About Copy:** Align **User Guide** and **About** text with Split/Average default, Any-Broker Holdings CSV import, and optional Cloud Sync.

---

## 2. High-Impact Enhancements (Ranked by Value)
1. **1-Click "Refresh All Live Prices" (Portfolio MTM)**
   - Fetch live NSE/BSE prices for all open holdings at once so total Net P&L updates in one tap.
2. **Smart STCG (20%) vs LTCG (12.5%) Tax Auto-Detection**
   - Use Buy Date & Sell Date (`heldDays > 365`) to automatically distinguish Long-Term vs Short-Term Capital Gains on Delivery trades.
3. **Equity F&O (Options & Futures) Calculator**
   - Support Nifty / BankNifty Options & Futures (flat ₹20/order brokerage, STT on sell premium, exchange transaction charges, SEBI, stamp duty, 18% GST).
4. **Shareable P&L Card (PNG Export)**
   - Generate a clean WhatsApp/X-ready P&L summary image (*Gross vs Net In-Hand + Broker Charges*) for organic sharing.
5. **PWA ("Add to Home Screen")**
   - Add `manifest.webmanifest` + Service Worker so mobile users can install JebMeKitna like a native app.

---

## 3. Custom Domain Notes
- Standard domains (`.in`, `.com`, `.co.in`, `.app`) are **annual renewals** (ICANN/NIXI registry rule — no true one-time lifetime `.in`/`.com` exists).
- **Free options:** Cloudflare `*.workers.dev` (current), `*.pages.dev`, `*.github.io`, or free community subdomains (e.g., `is-a.dev`, `js.org`).
- **Low-cost options:** Cloudflare Registrar (at-cost wholesale pricing, no markup), Porkbun, or Namecheap (often ~₹400–₹900/year for `.in` or `.com` promos, ~₹900–₹1,000/yr renewal).
