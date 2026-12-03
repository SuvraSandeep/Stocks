# JebMeKitna — Bug & Logic Audit Report

Audit of [index.html](file:///c:/Users/suvra/OneDrive/Desktop/Languages/Stocks/index.html), [worker.js](file:///c:/Users/suvra/OneDrive/Desktop/Languages/Stocks/worker.js), and live deployment at `https://jebmekitna.suvra-stg.workers.dev/`.

---

## Critical & High-Severity Bugs

### 1. Open Delivery Positions Bought Today Are Misclassified as Intraday in Projected Exit Fees
- **Where:** `calcMetrics` & `computeFees` ([index.html](file:///c:/Users/suvra/OneDrive/Desktop/Languages/Stocks/index.html#L1237-L1345))
- **Why it happens:**
  - When a user buys a **Delivery** stock **today** (`openQty > 0`, no sell yet) and leaves the planned exit date blank, `exitDateOf(s)` defaults to `localDate()` (**today's date**).
  - `exitFeesAt(cmp)` appends a simulated sell leg with `date = exitDate` (today) and calls `computeFees(..., 'DELIVERY', R)`.
  - The Auto-FIFO logic sees `buy.date === sell.date` and treats the simulated exit as **same-day Intraday** (`0` DP charge, `0.025%` sell-only STT) instead of a **Delivery** exit (`₹18.50` DP + `0.1%` Delivery STT).
- **Impact:** Underestimates exit fees and breakeven sell price on any Delivery trade entered today.
- **Fix:** Mark simulated exit legs from `exitLegs(...)` with `isProjectedExit: true` (or force Delivery treatment for projected exits when `s.type === 'DELIVERY'`) so Auto-FIFO never treats a projected Delivery exit as same-day Intraday.

### 2. Beginner Mode Silently Deletes Split/Average (`PRO`) Orders on Any Edit
- **Where:** `renderForm` & `syncFromSimple` ([index.html](file:///c:/Users/suvra/OneDrive/Desktop/Languages/Stocks/index.html#L1545-L1665))
- **Why it happens:**
  - `renderForm` sets `isSimple = skillMode === 'BEGINNER' ? true : s.mode === 'SIMPLE'`.
  - If a trade has multiple buy/sell tranches (`s.mode === 'PRO'`, e.g., from Expert mode or CSV import) and the user is in **Beginner** mode, editing Price, Qty, or clicking `+10` triggers `syncFromSimple()`, which overwrites `s.buys = [single leg]` and `s.sells = [single leg]`.
- **Impact:** Silently destroys extra buy/sell tranches without warning or Undo.
- **Fix:** When `s.mode === 'PRO'` in Beginner mode, either lock the Simple inputs with a one-click **"Switch to Expert to edit split orders"** button, or automatically switch `skillMode` to `EXPERT` when viewing a `PRO` trade.

### 3. Oversold Shares (`totSellQty > totBuyQty`) Distort Fees & Average Sell Price
- **Where:** `computeFees` & `calcMetrics` ([index.html](file:///c:/Users/suvra/OneDrive/Desktop/Languages/Stocks/index.html#L1275-L1336))
- **Why it happens:**
  - `calcMetrics` caps realised P&L to `matchedQty = Math.min(totBuyQty, totSellQty)`, ignoring extra oversold shares.
  - However, `computeFees` still charges brokerage, STT, SEBI, exchange, and GST on the unmatched oversold sell shares (`sRem > 0`), and `avgSell` averages across all sell legs including the invalid excess.
- **Impact:** Net P&L and fees are inaccurate whenever a user accidentally enters `Sell Qty > Buy Qty`.
- **Fix:** Either clearly flag and zero-out `net` / `fees` during validation errors when `totSellQty > totBuyQty`, or cap `actS` in `calcMetrics` to `totBuyQty` (matching `matchedQty`).

---

## Medium-Severity Bugs & Logic Issues

### 4. What-If Target Ladder (`netAt`) Ignores STCG Tax
- **Where:** `calcMetrics` (`netAt`) ([index.html](file:///c:/Users/suvra/OneDrive/Desktop/Languages/Stocks/index.html#L1362))
- **Why it happens:** `netAt(p)` computes `grossRealised + (p - avgBuy) * openQty - paid.total - exitFeesAt(p)` without deducting STCG tax when `m.taxable` is true.
- **Impact:** In Expert mode with Delivery STCG enabled, the What-If Target Ladder shows pre-tax net while the main Truth Receipt shows post-tax net.
- **Fix:** Apply the same STCG + cess deduction inside `netAt(p)` when `taxable && netBT > 0` (or label the ladder `"Net P&L (before tax)"`).

### 5. Simple Mode Exchange (`#sExch`) Does Not Sync Live Quote Exchange (`#liveExchSel`)
- **Where:** `syncFromSimple` ([index.html](file:///c:/Users/suvra/OneDrive/Desktop/Languages/Stocks/index.html#L1545-L1556))
- **Why it happens:** Changing `#sExch` between `NSE` and `BSE` calls `renderLite()`, which does not update `#liveExchSel` or re-render `#liveQuoteBox`.
- **Impact:** The Live Quote strip can keep showing an `NSE` quote even after the user switched the trade to `BSE`.
- **Fix:** Sync `$('liveExchSel').value = ex;` and call `renderLiveQuoteBox()` inside `syncFromSimple()`.

### 6. Broker CSV Column Detection Can Misread `type` Column
- **Where:** `importTradeCsv` ([index.html](file:///c:/Users/suvra/OneDrive/Desktop/Languages/Stocks/index.html#L2022-L2025))
- **Why it happens:** `col('tradetype', 'transaction', 'buysell', 'side', 'type')` searches for `'type'` anywhere in header names. If a broker CSV has a column like `Order Type` (`LIMIT`/`MARKET`) or `Segment Type` (`EQ`) *before* `Trade Type` (`BUY`/`SELL`), it matches the wrong column and treats all rows as `BUY`.
- **Impact:** Broker CSV imports with `Order Type` columns before `Trade Type` can import sells as buys.
- **Fix:** Search exact/specific trade-side keywords first across all columns (`tradetype`, `buysell`, `transactiontype`, `side`) before falling back to generic `type`.

### 7. JebMeKitna Self-CSV Re-Import Drops `Exchange` (`BSE`) & `STCG` Flag
- **Where:** `REPORT_HEAD` / `exportCsv` & `importTradeCsv` ([index.html](file:///c:/Users/suvra/OneDrive/Desktop/Languages/Stocks/index.html#L1895-L2015))
- **Why it happens:** `exportCsv()` does not include an `Exchange` column, so re-importing JebMeKitna's own CSV hardcodes `exch: 'NSE'`.
- **Impact:** Any `BSE` trade exported to CSV and re-imported silently switches to `NSE`.
- **Fix:** Add an `Exchange` column (e.g. `NSE`/`BSE`) to `REPORT_HEAD` and read it in `importTradeCsv` (while keeping backward compatibility with older CSVs).

---

## Low-Severity & UX Edge Cases

### 8. `copySummary()` Has No `.catch()` Fallback
- **Where:** `copySummary` ([index.html](file:///c:/Users/suvra/OneDrive/Desktop/Languages/Stocks/index.html#L1878-L1885))
- **Why it happens:** `navigator.clipboard.writeText(txt).then(...)` lacks a `.catch()` handler if clipboard permission is denied on mobile browsers.
- **Fix:** Add `.catch(() => toast('Could not copy — please copy manually.'))`.

### 9. Live Search Error Message Mentions `Start Live P&L.bat` on the Public Website
- **Where:** `runStockSearch` ([index.html](file:///c:/Users/suvra/OneDrive/Desktop/Languages/Stocks/index.html#L2134))
- **Why it happens:** When `/api/proxy` fails on the live website (e.g., user has no internet), the dropdown tells public visitors to *"run Start Live P&L.bat on PC"*.
- **Fix:** Show a web-friendly message when `location.protocol` is `http:`/`https:` (`"Unable to reach live market feed — check your connection or switch to Offline."`), and only mention `.bat` on `file://`.

### 10. Mobile Browser `theme-color` Meta Tag Doesn't Update on Light Theme Toggle
- **Where:** `applyTheme` ([index.html](file:///c:/Users/suvra/OneDrive/Desktop/Languages/Stocks/index.html#L1458))
- **Why it happens:** `<meta name="theme-color" content="#000000" />` is static, so Android Chrome's address bar stays black when switching to Light mode.
- **Fix:** Update `document.querySelector('meta[name="theme-color"]').content = theme === 'dark' ? '#000000' : '#f8fafc';` inside `applyTheme()`.

### 11. `worker.js` Missing `OPTIONS` Preflight Handling
- **Where:** [worker.js](file:///c:/Users/suvra/OneDrive/Desktop/Languages/Stocks/worker.js#L1-L44)
- **Why it happens:** If an external client sends a CORS preflight `OPTIONS` request to `/api/proxy`, it falls through to `env.ASSETS.fetch(request)`.
- **Fix:** Return `204` with CORS headers for `request.method === 'OPTIONS'` on `/api/proxy`.

---

## Additional Logical Gaps & Edge Cases (Deep Audit)

### 12. Partial Multi-Price Sells Use Blended `avgBuy` Instead of FIFO Cost
- **Where:** `calcMetrics` ([index.html](file:///c:/Users/suvra/OneDrive/Desktop/Languages/Stocks/index.html#L1336-L1338))
- **Why it happens:** `grossRealised` is calculated as `(avgSell - avgBuy) * matchedQty` using the blended average across *all* buys (including unsold shares).
- **Impact:** If you bought 100 @ ₹100 yesterday and 100 @ ₹120 today, then sold 100 @ ₹115 today, FIFO says your realised profit is `+₹1,500` (from the ₹100 lot), whereas blended `avgBuy` (₹110) reports `"Booked so far"` as `+₹500`. *(Total gross P&L when fully closed is unaffected, only partial-sell realised vs. open MTM split.)*
- **Fix:** Compute FIFO realised cost for `matchedQty` (matching `computeFees`'s FIFO order) and remaining FIFO cost basis for `openQty`.

### 13. Closed-Trade Breakeven (`openQty === 0`) Overstates/Understates on Large Gains/Losses
- **Where:** `calcMetrics` ([index.html](file:///c:/Users/suvra/OneDrive/Desktop/Languages/Stocks/index.html#L1358-L1360))
- **Why it happens:** `breakeven = avgBuy + paid.total / totBuyQty` uses `paid.total` from the *actual* sell price. On a big winning trade, STT & brokerage were higher at the high sell price than they would be at breakeven.
- **Fix:** Solve `breakeven` at the zero-profit sell price using the same iterative/binary-search solver as open trades.

### 14. Portfolio `summarize()` Offsets Closed Delivery STCG Using Unrealized Open Losses
- **Where:** `summarize` ([index.html](file:///c:/Users/suvra/OneDrive/Desktop/Languages/Stocks/index.html#L1381-L1393))
- **Why it happens:** `if (m.taxable) t.pool += m.netBeforeTax;` includes `OPEN` trades' unrealized MTM in the STCG tax pool. Under Indian tax rules, unrealized losses cannot offset realized STCG.
- **Fix:** Only include `CLOSED` trades (or realized portions) in the realized STCG tax pool, or clearly label portfolio tax as `"Projected STCG (if open trades exit at CMP)"`.

### 15. Excel/CSV `TOTAL` Row Net P&L Can Differ From Sum of Individual Rows
- **Where:** `reportData` ([index.html](file:///c:/Users/suvra/OneDrive/Desktop/Languages/Stocks/index.html#L1899-L1918))
- **Why it happens:** Individual rows subtract per-trade `m.tax` (which floors at `0` per losing trade), whereas the `TOTAL` row uses `summarize(list)` (which nets Delivery losses against gains before computing `t.tax`).
- **Impact:** Summing the `Net P&L` column in Excel may not match the `TOTAL` row when both winning and losing `STCG`-enabled Delivery trades exist.
- **Fix:** Either add a note in the report footer explaining loss-offsetting, or compute `total` `Net P&L` consistently with row sums.

### 16. `exportJson()` Does Not Save `activeBroker`, Causing Broker Pill Mismatch on Import
- **Where:** `exportJson` & `importJson` ([index.html](file:///c:/Users/suvra/OneDrive/Desktop/Languages/Stocks/index.html#L1943-L1964))
- **Why it happens:** `exportJson` only exports `{ v: 2, exportedAt, stocks, rates }`, omitting `activeBroker`.
- **Impact:** Importing a backup from Zerodha on another device loads Zerodha's `rates`, but the UI highlights **INDmoney** as the active Trading App pill.
- **Fix:** Include `activeBroker` (and `skillMode`) in `exportJson` and restore/sync them in `importJson`.

### 17. `selectSearchResult` in `PRO` Mode Only Updates `buys[0].exch`
- **Where:** `selectSearchResult` ([index.html](file:///c:/Users/suvra/OneDrive/Desktop/Languages/Stocks/index.html#L2143-L2150))
- **Why it happens:** When a trade is in `PRO` mode and the user picks a `BSE` stock from search, only `s.buys[0].exch` is set to `'BSE'`, leaving other buy/sell tranches on `'NSE'` and triggering a split-exchange warning.
- **Fix:** Prompt or update all legs' `exch` if they were untouched, or sync `#liveExchSel` cleanly.

### 18. `Auto 30s` Refresh Keeps Polling When Browser Tab Is Hidden / Minimized
- **Where:** `toggleAutoRefresh` ([index.html](file:///c:/Users/suvra/OneDrive/Desktop/Languages/Stocks/index.html#L2200-L2208))
- **Why it happens:** `setInterval` runs every 30s even when `document.hidden === true`.
- **Impact:** Wastes mobile battery and Cloudflare Worker daily quota if left open in a background tab.
- **Fix:** Skip polling when `document.hidden` is `true` (`if (!document.hidden && liveMode && cur()?.symbol)`).

### 19. Installed Android PWA (`manifest.webmanifest`) Has No Service Worker for True Offline Launch
- **Where:** [manifest.webmanifest](file:///c:/Users/suvra/OneDrive/Desktop/Languages/Stocks/manifest.webmanifest) & [index.html](file:///c:/Users/suvra/OneDrive/Desktop/Languages/Stocks/index.html)
- **Why it happens:** Without a minimal Service Worker caching `index.html`, `brokers.json`, and `assets/jebmekitna-logo.jpg`, launching the installed PWA from Android's home screen with no internet fails to load the page.
- **Fix:** Add a lightweight `sw.js` (network-first for `index.html` & `brokers.json`, cache fallback when offline).

### 20. `worker.js` Upstream `fetch()` Has No Timeout & Should Parse `URL` Explicitly
- **Where:** [worker.js](file:///c:/Users/suvra/OneDrive/Desktop/Languages/Stocks/worker.js#L16-L20)
- **Why it happens:** Using `startsWith(...)` without `new URL(target)` and `AbortSignal.timeout(8000)` relies on default platform timeouts if Yahoo Finance stalls.
- **Fix:** Validate `parsed.protocol === 'https:' && parsed.hostname === 'query1.finance.yahoo.com'` and pass `signal: AbortSignal.timeout(8000)`.

---

## Third-Pass Findings (Mobile UX, CSV & Security Edge Cases)

### 21. Mobile Sticky Footer Stays Visible on `User Guide`, `Brokers & Taxes`, and `About` Pages
- **Where:** `.sticky-footer` & `switchPane` ([index.html](file:///c:/Users/suvra/OneDrive/Desktop/Languages/Stocks/index.html#L283-L288))
- **Why it happens:** `.sticky-footer` is fixed at the bottom on screens `< 900px` regardless of which tab is active.
- **Impact:** Covers the bottom of the About, User Guide, and Brokers & Taxes pages on phones.
- **Fix:** Hide `.sticky-footer` whenever the active pane is not `calc`.

### 22. Broker CSV Import Merges All Trades of the Same Stock Across Different Months Into One Trade
- **Where:** `importTradeCsv` ([index.html](file:///c:/Users/suvra/OneDrive/Desktop/Languages/Stocks/index.html#L2030-L2045))
- **Why it happens:** Orders are grouped solely by `symbol` (`map[sym]`), not by trade cycle or date.
- **Impact:** Importing a 30-day broker tradebook merges 10 separate Intraday trades of `RELIANCE` into one giant 20-leg `PRO` trade.
- **Fix:** Group same-day closed cycles separately (or group by `symbol + date` when buys == sells on that day, and keep multi-day positions grouped).

### 23. Self-CSV Re-Import Uses `(planned)` Exit Date as Actual Sell Date on Partial Sells
- **Where:** `importTradeCsv` Format 1 ([index.html](file:///c:/Users/suvra/OneDrive/Desktop/Languages/Stocks/index.html#L2003-L2012))
- **Why it happens:** `exportCsv()` writes `lastSell + " (planned)"` into `Sell Date` whenever `openQty > 0`, overwriting the earlier actual sell date on partial sells.
- **Fix:** When `sDtRaw` ends with `(planned)` and `sq > 0`, fall back to `bDt` (or export an explicit `Open Exit Date` column).

### 24. `exportExcel()` Lacks Spreadsheet Formula-Injection Sanitization
- **Where:** `exportExcel` (`td`) ([index.html](file:///c:/Users/suvra/OneDrive/Desktop/Languages/Stocks/index.html#L1925-L1928))
- **Why it happens:** `exportCsv()` prefixes `'` before leading `=`, `+`, `-`, `@` strings, but `exportExcel()` only HTML-escapes strings.
- **Fix:** Apply the same leading-`' ` sanitization to string cells in `exportExcel()`.

### 25. `.brand` Logo Header Missing Keyboard `Enter`/`Space` Handler
- **Where:** `<div class="brand" ...>` ([index.html](file:///c:/Users/suvra/OneDrive/Desktop/Languages/Stocks/index.html#L302))
- **Why it happens:** Has `role="button" tabindex="0"` and `onclick`, but no `onkeydown`.
- **Fix:** Add `onkeydown="if(event.key==='Enter'||event.key===' '){event.preventDefault();switchPane('calc');}"`.

### 26. `.assetsignore` Should Exclude `BUG_AUDIT.md` From Public Static Assets
- **Where:** [.assetsignore](file:///c:/Users/suvra/OneDrive/Desktop/Languages/Stocks/.assetsignore)
- **Fix:** Add `BUG_AUDIT.md` (and `*.md`) to `.assetsignore` so internal audit/roadmap markdown files aren't served publicly by Cloudflare Workers.

### 27. `heldDays` Can Be Negative If `exitDate < firstBuy`
- **Where:** `calcMetrics` ([index.html](file:///c:/Users/suvra/OneDrive/Desktop/Languages/Stocks/index.html#L1370))
- **Fix:** Clamp `Math.max(0, daysBetween(firstBuy, lastSell))`.

---

## Design & Responsive UX Flaws

### D1. Sticky Navbar Becomes Too Tall (~150px) on Mobile Screens (`< 520px`)
- **Where:** `.nav-wrap` & `.nav` ([index.html](file:///c:/Users/suvra/OneDrive/Desktop/Languages/Stocks/index.html#L71-L97))
- **Why:** `.brand` + 4 `.nav-tabs` + `.hdr-actions` (`Beginner/Expert`, `Live`, `☀`) wrap into 3 rows inside a `position: sticky` header, eating ~22% of a phone screen.
- **Fix:** Keep the sticky header to 1 compact row on mobile (or unstick `.nav-tabs` into a scrollable tab strip below the header).

### D2. Inline `grid-template-columns: 1.35fr 1fr` Breaks Mobile Stacking
- **Where:** Stock & Segment row ([index.html](file:///c:/Users/suvra/OneDrive/Desktop/Languages/Stocks/index.html#L391))
- **Why:** Inline `style="grid-template-columns: 1.35fr 1fr;"` overrides `@media (max-width: 500px) { .grid-2 { grid-template-columns: 1fr; } }`, squeezing Stock and Segment on narrow phones.
- **Fix:** Move `1.35fr 1fr` into a CSS class (e.g. `.grid-stock`) so the `@media (max-width: 500px)` rule stacks it to `1fr`.

### D3. `color-mix()` Without Fallback Makes Navbar Transparent on Older Browsers
- **Where:** `.nav-wrap` ([index.html](file:///c:/Users/suvra/OneDrive/Desktop/Languages/Stocks/index.html#L74))
- **Why:** Older Android WebViews / browsers (< Chrome 111) ignore `color-mix()`, leaving the sticky navbar transparent so page text bleeds through.
- **Fix:** Add `background: var(--bg);` directly before `background: color-mix(...)`.

### D4. Sticky `.receipt` (`top: 74px`) Clips Under Wrapped Navbar on Tablets (`900px–1050px`)
- **Where:** `.receipt` ([index.html](file:///c:/Users/suvra/OneDrive/Desktop/Languages/Stocks/index.html#L223))
- **Why:** At ~950px width, `.nav` wraps onto 2 rows (~105px tall), causing the sticky right-hand Truth Receipt (`top: 74px`) to slide under the navbar.
- **Fix:** Use `top: 112px` at `900px–1080px` (or prevent `.nav` wrapping on desktop/tablet).

### D5. `<input>` / `<select>` `font-size: 14px` Triggers Auto-Zoom on iOS Safari
- **Where:** `input, select` ([index.html](file:///c:/Users/suvra/OneDrive/Desktop/Languages/Stocks/index.html#L59-L63))
- **Fix:** Set `font-size: 16px` inside `@media (max-width: 600px)` so mobile Safari never auto-zooms when tapping an input.

### D6. Micro-Text (`10px–11px`) Reduces Readability on Mobile
- **Where:** `.broker-pill small`, `.exch-badge`, `.sticky-pnl-label`, `.sum-label`
- **Fix:** Bump minimum UI font sizes to `11.5px–12px` for comfortable mobile reading.

### D7. `.nav-tabs` Lacks Horizontal Scroll Overflow on Very Narrow Phones (`< 360px`)
- **Where:** `.nav-tabs` ([index.html](file:///c:/Users/suvra/OneDrive/Desktop/Languages/Stocks/index.html#L86))
- **Fix:** Add `overflow-x: auto; max-width: 100%;` and `white-space: nowrap;` on `.nav-tab`.
