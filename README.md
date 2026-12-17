# ShelfLife AI

**ShelfLife AI** is a browser-only grocery waste-prevention and NGO food-rescue operations console built with React 18, TypeScript, Tailwind CSS, Zustand, Recharts, and Radix UI. All demo data is seeded relative to today's date and persisted locally in `localStorage` (`shelflife:v2`).

---

## Key Capabilities

1. **Category-Aware Expiry & FEFO Risk Engine (`src/domain/`)**
   - Pure, unit-tested business logic with zero React or store coupling.
   - Category-specific `pushMax` / `donateMax` windows (`dairy`, `bakery`, `produce`, `packaged`, `beverages`, `meat_frozen`).
   - Strict food-safety & transit quarantine: batches within 1–2 days of expiry (`daysLeft <= 2`) are locked against selling, discounting, front-shelf rotation, and donation—only **Log Disposal / Compost** is allowed. Items 4–5+ days out enter **Donate Now** / **Push to Front**.
   - FEFO allocation across multi-batch SKUs to predict at-risk units (`low` / `medium` / `high` risk) and surface shelf conflicts (e.g., Greek Yogurt `A12` vs `B04`).

2. **Demand-Aware Markdown Simulator & Sell-vs-Donate Heuristic**
   - Elasticity-driven discount curve clamped to cost floor (`allowedMax = min(maxDiscount, 1 - cost / price)`), always compared against a `0%` baseline.
   - Heuristic Sell vs. Donate recommendation cards with visible assumptions (`AssumptionsPopover`).

3. **NGO Rescue Hub & Coordinator Inbox**
   - 0–100 NGO matching score (Coverage 50, Distance 20, Hours Fit 15, Capacity 15) with cold-chain enforcement (`dairy` & `meat_frozen` require refrigeration).
   - Automatic **Split Basket Suggestion** when no single NGO covers all basket items.
   - Dispatch window validation (future start, before earliest expiry, within NGO hours), WhatsApp/clipboard message generator, and two-way lifecycle (`pending_pickup` → `collected` | `rejected` | `missed` | `cancelled`).

4. **AI Scanner, Demo OCR & Open Food Facts Lookup**
   - 1.8 s simulated expiry OCR demo, 4 one-click presets, optional camera barcode scanning (`BarcodeDetector` + `@zxing/browser` fallback), and cached Open Food Facts lookup (`shelflife:off:{barcode}`) with automatic fallback to Manual Entry.

5. **Event-Sourced Analytics & Configurable Assumptions**
   - Every KPI and chart derives from the `InventoryEvent` log and current batches.
   - Editable assumptions (`kgPerMeal`, `donationValueFactor`, discount bounds, per-category `co2ePerKg` & `elasticity`), currency/locale switching, sales-day & NGO simulations, and CSV event export in Settings.

---

## Getting Started

```bash
npm install
npm run dev
```

### Verification Commands

```bash
npm test       # Vitest + React Testing Library suite
npm run build  # TypeScript strict check (tsc --noEmit) + production Vite build
```

---

## 3-Minute Demo Script

### Minute 1 — Dashboard, Food Safety & Scanner (`/`)
1. Open the **Dashboard**: point out the **3–5 day disposal-cutoff alert banner** and the 4 KPI cards (**Total Active Stock**, **Expiring Soon**, **Ready for NGO Donation**, **Waste Prevented**). Click the `?` / `i` info icon on **Waste Prevented** to show the transparent calculation assumptions.
2. Filter status to **Expired**: show that `Paneer 200g` (-1d) and `Butter Croissant 4pc` (+2d) have **Sell**, **Donate**, and **Discount** locked with the 2-day disposal/transit safety tooltip. Click **Log Disposal / Compost** on one batch and confirm (note the **Undo** toast).
3. Click **+ Scan / Add Food** in the header → choose the **Organic Milk (+4 days)** preset → run **AI Expiry OCR (Demo)** → confirm add to see the new batch enter the `Donate Now` window.

### Minute 2 — FEFO Conflicts & Dynamic Markdowns (`/fefo`)
1. Navigate to **FEFO Priority**.
2. Point out the **Batch Conflict** card for Greek Yogurt (`A12` expiring in 6 days at the back vs `B04` expiring in 14 days on the front shelf) and click **Pull forward A12** to resolve it.
3. Scroll to **Early Warning** (`Bananas 6pc` — `Fresh` status, `Predicted waste: 36 units`), then use the **Demand-Aware Discount Simulator** on a `Push to Front` batch: drag the slider, compare against the `0% baseline`, inspect **Sell vs. Donate**, and click **Apply Recommended Discount**.

### Minute 3 — NGO Rescue, NGO Inbox & Analytics (`/rescue`, `/ngo-inbox`, `/analytics`)
1. Open **NGO Rescue Hub** (`/rescue`): click **Add all** in the **Donate Now Queue**. Show the **Cold chain needed** warning, **Earliest pickup cutoff**, **Best Match** badge, and **Score Breakdown** popover (`0–100`).
2. Click **Schedule Pickup / Dispatch**, show that selecting an invalid hour disables **Confirm Dispatch** with an inline error, pick a valid 1-hour slot, copy/preview the WhatsApp dispatch message, and click **Confirm Dispatch**. Notice Dashboard `Waste Prevented` marks it as **in progress** until collected.
3. Switch the header toggle to **NGO Coordinator (demo)**, open **NGO Inbox** (`/ngo-inbox`), and click **Mark Collected** on the pending pickup.
4. Open **Analytics** (`/analytics`) to show the updated **Impact Summary**, **Stock Health** donut, **28-Day Outcomes** (`Units` / `INR` toggle), **Weekly Rescue Trend** (declining waste-rate line), and **Predicted Waste by Category**, then open **Settings** (gear icon) to show editable assumptions and **Export Events as CSV**.

---

## Project Structure

```text
src/
  config/       locale.ts, assumptions.ts, categoryProfiles.ts
  domain/       pure TypeScript business rules (types, clock, status, risk, pricing, impact, matching, donations, analytics)
  data/         seed.ts, offClient.ts, offCategoryMap.ts, ocrPresets.ts
  store/        useStore.ts, selectors.ts, persist.ts, undo.ts
  components/   layout/, ui/, inventory/, fefo/, rescue/, analytics/, scanner/
  pages/        Dashboard.tsx, Fefo.tsx, Rescue.tsx, Analytics.tsx, NgoInbox.tsx
  tests/        Vitest unit + React Testing Library integration tests
```
