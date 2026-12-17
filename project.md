# ShelfLife AI — Project Documentation & Pitch Reference

> **Purpose of this document:** Complete architectural, product, and feature reference for **ShelfLife AI**, structured so it can directly power a concise presentation (PPT) or technical walkthrough.

---

## 1. Executive Summary (One-Liner & Elevator Pitch)

**ShelfLife AI** is a browser-based grocery waste-prevention and food-rescue operations platform that helps stores cut shrink through **predicted-waste FEFO shelf management, demand-aware markdowns, food-safety quarantine locks, and scored NGO rescue routing**.

- **Primary Persona:** Store Manager (`GreenCart Fresh Mart` demo store)
- **Secondary Persona:** NGO Coordinator (in-app demo role toggle for two-sided pickup confirmation)
- **Deployment Model:** 100% client-side web application with pre-seeded, date-rebased demo data persisted in `localStorage` (`shelflife:v2`, schema `v3`)—zero backend required, interactive on first load.

---

## 2. The Problem & Why Existing Tools Fall Short

1. **Dates alone don't predict waste:** A batch expiring in 6 days with 90 units on hand and sales of 9 units/day already has **36 units of predicted waste** today, even though it looks "fresh" by date.
2. **Shelf-rotation blind spots (FEFO violations):** Newer stock is often placed in front of older batches on shelves, silently stranding earlier-expiring inventory.
3. **Static or unprofitable markdowns:** Blanket discounts either erode margin below cost or fail to clear perishable stock in time.
4. **Slow, manual NGO coordination:** Calling charities one by one wastes hours, misses cold-chain constraints (`dairy`, `meat_frozen`), and leaves food expiring before pickup.
5. **Food-safety & audit gaps:** Expired items risk accidental sale/donation without hard locks, and impact numbers are often guesswork rather than event-sourced.

---

## 3. Core Product Principles

1. **Decide by predicted waste, not just dates** — Combine expiry countdowns with SKU sales velocity across batches.
2. **Never allow unsafe actions near or past expiry** — Batches within 1–2 days of expiry (`daysLeft <= 2`) are quarantined for disposal to account for real-world NGO transit time and cannot be sold or donated.
3. **Full traceability** — Every KPI, chart, and impact metric traces back to the `InventoryEvent` log or visible, editable assumptions (`AssumptionsPopover`).
4. **Always demo-ready** — Relative date seeding (`buildSeed(today)`) and automatic date re-basing (`rebaseSeedState`) ensure zero empty charts, zero broken images, and zero dead buttons.

---

## 4. Key Features & Innovations (Slide-Ready Highlights)

### A. Category-Aware Expiry & Quarantine Engine (`src/domain/status.ts`)
Each product category has tailored **Push to Front** (`pushMax`) and **Donate Now** (`donateMax`) day thresholds:

| Category | Push to Front (`pushMax`) | Donate Now (`donateMax`) | Cold Chain Required | Default Zone |
| :--- | :---: | :---: | :---: | :--- |
| Dairy | 8 days | 5 days | Yes | Chiller |
| Bakery | 6 days | 4 days | No | Bakery Aisle |
| Produce | 5 days | 4 days | No | Produce Bay |
| Packaged | 30 days | 14 days | No | Dry Goods |
| Beverages | 21 days | 10 days | No | Beverage Aisle |
| Meat & Frozen | 8 days | 5 days | Yes | Freezer |

- **Real-world NGO transit runway:** Items within 1–2 days of expiry (`daysLeft <= 2`) are quarantined for **disposal** (`Expired - Quarantined`); only **Log Disposal / Compost** (`compost`, `biogas`, `general_waste`) is allowed.
- **4–5+ day rescue & markdown window:** Items 3–5 days out enter **Donate Now** (donate to NGOs or apply flash markdowns), while items 5–8+ days out (and 15–30 days for shelf-stable goods) enter **Push to Front** for FEFO rotation and markdowns.

### B. Batch-Level FEFO Risk & Shelf Conflict Detection (`src/domain/risk.ts`)
- Operates at the **Batch** level (one SKU → many batches).
- Walks each SKU's batches sorted by soonest expiry (`consumed = 0`):
  - `capacity = max(0, avgDailySales * daysLeft - consumed)`
  - `sellable = min(quantity, capacity)`, then `consumed += sellable`
  - `atRiskQty = quantity - sellable`, `ratio = atRiskQty / quantity`
  - Risk levels: `< 15%` Low · `15%–49%` Medium · `>= 50%` High.
- **Shelf Conflict Detection:** Flags SKUs where a later-expiring batch is on the front shelf while an earlier batch sits at the back (e.g., Greek Yogurt `A12` expiring in 6 days vs. `B04` in 14 days), with one-click **Pull forward** flag swapping.

### C. Demand-Aware Discount Simulator & Sell-vs-Donate Heuristic (`src/domain/pricing.ts`)
- **Cost Floor Protection:** `allowedMax = min(maxDiscount, 1 - cost / price)` prevents selling below cost; slider steps in 5% increments from `10%` to `allowedMax`.
- **Elasticity Velocity Model:** `velocity_d = avgDailySales * (1 + elasticity[category] * d)` projects units cleared, revenue recovered, margin, and residual at-risk units vs. the `0%` baseline.
- **Sell vs. Donate Recommendation:** Compares projected revenue at the optimal discount against heuristic donation credit (`quantity * cost * donationValueFactor` + estimated meals). Forces a **Donate** recommendation when `daysLeft <= 4` and over `50%` of units remain unsold.

### D. Smart NGO Matching, Split Routing & Two-Sided Lifecycle (`src/domain/matching.ts`, `donations.ts`)
- **0–100 NGO Match Score:**
  - **Coverage (50 pts):** Share of basket units accepted (enforcing category rules and **cold-chain refrigeration** for `dairy`/`meat_frozen`).
  - **Distance (20 pts):** `max(0, 20 * (1 - distanceKm / 15))`.
  - **Hours Fit (15 pts):** `15` if open now or within 4 hours, `7` if opening later today, `0` if closed.
  - **Capacity (15 pts):** `15` if basket kg fits daily capacity, else scaled proportionally.
- **Split Basket Suggestion:** Automatically proposes a greedy multi-NGO split when no single NGO covers 100% of the basket.
- **Dispatch Validation:** Blocks past pickup times, pickup windows on or after earliest item expiry, or windows outside the NGO's hours. Generates a copyable / `wa.me/?text=` WhatsApp dispatch manifest.
- **Two-Sided Lifecycle:**
  `basket → dispatch (pending_pickup) → collected | rejected | missed | cancelled`
  - **Collected** (confirmed by NGO role) logs `donation_collected` and increments verified impact metrics.
  - **Rejected / Missed / Cancelled** logs `donation_returned` and restores batch quantities—or auto-logs `disposed (compost)` if an item expired while pending.

### E. AI Scanner, Demo OCR & Open Food Facts Lookup (`src/data/offClient.ts`, `ocrPresets.ts`)
- Barcode lookup via Open Food Facts API v2 (6 s timeout, Zod validation, `localStorage` cache under `shelflife:off:{barcode}`, ordered keyword category mapping in `offCategoryMap.ts`).
- Optional camera scanning (`BarcodeDetector` + `@zxing/browser` fallback) plus 4 one-click presets (`Organic Milk +4d`, `Sourdough Bread +5d`, `Greek Yogurt +10d`, `Pasta Sauce +45d`), a 1.8 s **AI Expiry OCR (Demo)** simulation (with optional `VITE_ENABLE_REAL_OCR` serverless hook), and seamless fallback to Manual Entry.

### F. Event-Sourced Analytics & Configurable Settings (`src/domain/impact.ts`, `analytics.ts`)
- **Pending donations are never counted as saved** until confirmed `collected`.
- **5 Analytics Views:** Impact Summary Cards, Current Stock Health (donut), 28-Day Outcomes (`Units` / currency toggle), Rescue & Waste-Rate Trend (`Weekly 28d` / `Last 7 days`), and Predicted Waste by Category.
- **Settings Drawer:** Live store name, currency/locale switcher (`INR`, `USD`, `EUR`, `GBP` via `Intl.NumberFormat`), editable calculation assumptions (`kgPerMeal`, `donationValueFactor`, `10%–50%` discount bounds, per-category `co2ePerKg` & `elasticity`), sales/NGO simulations (with automatic donation-basket clamping), CSV event log export, and Reset Demo Data.

---

## 5. Technical Stack & Architecture

| Layer | Technologies & Responsibility |
| :--- | :--- |
| **UI & Routing** | React 18, TypeScript (strict), Vite, Tailwind CSS, React Router (`BrowserRouter`), Radix UI (`Dialog`, `Tooltip`, `Tabs`, `Slider`, `Popover`), `lucide-react`, `sonner` |
| **Charts** | Recharts (Stock Health Donut, Discount Revenue Curve, 28-Day Outcomes, Weekly Rescue Trend `ComposedChart`, Category Risk Bar Chart) |
| **State & Validation** | Zustand + `persist` middleware (`shelflife:v2`, `STORE_VERSION = 3`), 5-step Undo snapshot stack, `zod` schema validation, `date-fns`, `nanoid` |
| **Pure Domain Layer** | `src/domain/` (`clock.ts`, `status.ts`, `risk.ts`, `pricing.ts`, `impact.ts`, `matching.ts`, `donations.ts`, `analytics.ts`) — zero React/store dependencies |
| **Testing** | Vitest + React Testing Library (`13` test files, `54` passing tests covering domain rules, Open Food Facts mocking, Dashboard, Scanner, FEFO, Rescue/NGO Inbox, and Analytics/Settings) |

### Application Screens
1. **`/` — Store Inventory Dashboard (`Dashboard.tsx`):** 3–5 day disposal-cutoff alert banner, 4 KPI cards, search/category/status filters, FEFO/waste/value-at-risk sorting, responsive inventory table/cards, and status-locked actions.
2. **`/fefo` — FEFO Priority & Dynamic Pricing (`Fefo.tsx`):** Priority queue, multi-batch conflict resolver, fresh-batch early warnings, interactive discount simulator chart, and sell-vs-donate comparison.
3. **`/rescue` — NGO Rescue & Donation Hub (`Rescue.tsx`):** Active donation basket with cold-chain & cutoff alerts, `Donate Now` queue, scored NGO directory with split suggestions, pickup scheduling modal, and tracking table.
4. **`/ngo-inbox` — NGO Coordinator Inbox (`NgoInbox.tsx`):** Role-gated incoming pickup queue for the active NGO with `Mark Collected`, `Reject`, `Missed`, and manifest preview.
5. **`/analytics` — Waste & Rescue Analytics (`Analytics.tsx`):** Event-sourced KPIs and 4 interactive Recharts visualizations with transparent assumption popovers.

---

## 6. Suggested PPT Slide Outline (8 Slides)

| Slide | Title | Core Talking Points from This Doc |
| :---: | :--- | :--- |
| **1** | **Title & Vision** | **ShelfLife AI** — Turning grocery expiry dates into rescued revenue, meals, and zero-waste operations. |
| **2** | **The Problem** | Why date-only checks fail: hidden overstock waste, FEFO shelf conflicts, unprofitable markdowns, slow manual NGO calls, and food-safety risks. |
| **3** | **Solution Overview** | Unified browser console combining **Predicted Waste (FEFO)** + **Elasticity Pricing** + **Scored NGO Matching** + **Event-Sourced Impact**. |
| **4** | **Smart Triage & Food Safety** | Category-aware `Fresh → Push to Front → Donate Now → Disposal` pipeline; hard safety lock on `daysLeft <= 2` (NGO transit buffer); 4–5+ day rescue runway. |
| **5** | **FEFO Risk & Dynamic Pricing** | Batch velocity allocation (`Bananas: 36 at risk`), shelf conflict resolution (`A12` vs `B04`), cost-floored markdown curves, and Sell-vs-Donate heuristic. |
| **6** | **NGO Rescue & Two-Sided Loop** | 0–100 NGO scoring (Coverage, Cold Chain, Distance, Hours, Capacity), Split Basket routing, validated pickup slots, and NGO Inbox confirmation. |
| **7** | **Live Demo Flow & Analytics** | 3-step demo: Scan/Quarantine (`/`) → Pull-Forward & Markdown (`/fefo`) → Dispatch & Collect (`/rescue` → `/ngo-inbox` → `/analytics`). |
| **8** | **Architecture, Verification & Roadmap** | Clean React/TS + pure `domain/` engine (`54/54` tests passing); v1 browser-ready MVP; future v2: POS sync, multi-store routing, live NGO feed, consumer pantry mode. |

---

## 7. Verification & Commands

```bash
npm install      # Install dependencies
npm run dev      # Start Vite dev server (http://localhost:5173)
npm test         # Run Vitest + React Testing Library suite (13 files, 54 tests)
npm run build    # Run tsc --noEmit + production Vite bundle
```

### Non-Goals for v1 (Scope Boundaries)
- No backend database, user auth, live POS integration, or real payment processing.
- No live external NGO integrations (directory and phone numbers are clearly labeled `Demo data`).
- Household pantry mode, multi-store routing, and regulatory compliance claims are out of scope for v1.
