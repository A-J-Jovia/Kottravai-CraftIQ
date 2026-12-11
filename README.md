# Kottravai CraftIQ
### Constraint-Verified Sustainable Corporate Gifting Platform

> **Built for ISAII INNOVEX '26 — Track CS-04 (Sponsored by Kottravai)**  
> **Core Rule — *"AI Reads, Code Calculates"*:** Google Gemini 2.5 Flash extracts structured intent from plain-English briefs, while 100% deterministic integer-paise JavaScript algorithms guarantee every rupee, GST rule, box constraint, stock reservation, and working day.

---

## Live Deployment & Current Status

| Component | Live Endpoint / Artifact | Verified Status |
| :--- | :--- | :--- |
| **Live Web App (Frontend)** | [https://kottravai-craft-iq.vercel.app](https://kottravai-craft-iq.vercel.app) | **Live (HTTP `200`)** — React 18 + Vite (`441.5 kB` main chunk, code-split via `React.lazy`) |
| **Live API Server (Backend)** | [https://kottravai-craftiq-api.onrender.com/api/health](https://kottravai-craftiq-api.onrender.com/api/health) | **Live (HTTP `200`)** — Node.js + Express + `helmet` + CORS + rate limiting |
| **Cloud Database** | MongoDB Atlas (`kottravai_gifting`) | **Connected** — `25` SKUs, `75` price slabs, `17` TN artisan clusters, `3` branding options |
| **Object Storage** | AWS S3 (`storage: "s3"`, on-demand pre-signed URLs) | **Active** — Logos, product photography & Proforma PDFs (with local `/uploads` fallback) |
| **AI Extraction Layer** | Google Gemini 2.5 Flash (`responseMimeType: "application/json"`) | **Active** — Fence stripping, `429`/`503` retry & deterministic regex fallback |
| **Automated Test Suite** | `npm --prefix backend test` | **14 / 14 Passing** across 6 test suites (`engine`, `briefParser`, `security`, `sprint2`, `sprintA`, `sprintB`) |
| **Source Repository** | [https://github.com/A-J-Jovia/Kottravai-CraftIQ](https://github.com/A-J-Jovia/Kottravai-CraftIQ) | **Up to date** on `main` |

---

## 1. Executive Summary

B2B corporate gifting in India is a multi-constraint optimization problem complicated by artisan production bottlenecks, mixed-supply GST traps, freight thresholds, and multi-stakeholder procurement approvals. Manual quoting takes days and frequently breaks on hidden setup fees, weight surcharges, or impossible deadlines.

**Kottravai CraftIQ** compresses quotation turnaround from **days to under 2 minutes** by pairing **Gemini 2.5 Flash** requirement extraction with a **deterministic integer-paise calculation engine**, atomic MongoDB stock locking, an **Artisan Collective Hub**, and an **Admin Gatekeeper** that issues formal Unicode `₹` Proforma PDFs with scannable **QR Impact Passports**.

---

## 2. Complete Feature Breakdown

### A. AI Brief Intake & Natural-Language Customizer
- **Plain-English Requirement Extraction (`POST /api/briefs/parse`):** Parses quantity, budget cap, GST inclusivity, deadline working days, categories, branding method, destination state, and recipient type into schema-validated JSON without ever generating prices in the LLM.
- **Missing-Field Guard & Editable Confirmation:** Flags missing critical fields (`quantity`, `max_budget_rupees`, `destination_state`) with targeted clarifying questions before entering the constraint solver.
- **Natural-Language Item Swapping (`POST /api/hampers/nl-edit`):** Supports commands such as *"swap the journal for something under ₹300"* with instant price, GST, and lead-time recalculation.
- **3-Layer Parser Resilience:** Strips Markdown code fences, retries transient `429`/`503` responses, and falls back seamlessly to deterministic regex parsing (`fallbackParseBrief`) if offline.

### B. Deterministic Pricing, Tax & Multi-Tier Constraint Engine
- **3 Strategic Options (`POST /api/hampers/recommend`):** Evaluates 2–4 item combinations respecting box item/size caps (`4 items / 8 size_units`) and branding compatibility to return **Lowest Cost**, **Max Artisan & ESG Impact**, and **Premium Executive** hampers (enforcing SKU diversity across options).
- **Exact Paise, Slab & Freight Math:** Stores all money in integer **paise** (`Number.isInteger`), applies `PriceSlab` quantity discounts, adds eco-packaging (`₹80/box`), branding unit/setup fees, and weight/carton-scaled freight (`₹15,000` intra-state or `₹25,000` inter-state base up to `250 kg` / `15 cartons`, plus `₹450` per extra master carton when total weight exceeds `250 kg`).
- **Indian B2B GST & Compliance Advisor:** Compares **Bundled GST** (highest item rate) vs. **Itemised HSN Billing** to flag Mixed-GST savings, splits **CGST + SGST** (Tamil Nadu) vs. **IGST** (inter-state), and triggers **₹5,000 Employee Perquisite** and **₹20,000 Client Section 194R TDS** alerts.
- **Multi-Recipient Tier Orders (`POST /api/hampers/check-multi`):** Combines distinct tiers (e.g., Staff hampers + Leadership/Client hampers) in one order while sharing 1× setup + freight across total units and aggregating shared artisan-cluster production days.

### C. Artisan Bottleneck Solver & Linked Batch 2 Split Orders
- **Cluster-Aware Lead-Time Engine:** Aggregates production days across SKUs sharing the same Tamil Nadu `artisan_group` (`ceil(max(0, qty - stock) / daily_capacity)`), combined with proof, branding, QC/packing, and transit working days.
- **Smart Split-Delivery & Auto-Linked Batch 2 (`-B2`):** When an order misses the deadline (e.g., `500` units taking `23` working days for an `18`-day deadline), binary search finds the exact maximum on-time Batch 1 (`375` units in `18` days). Approving the quote reserves Batch 1 stock atomically and auto-creates a linked **Batch 2 Child Order** (`${quote_number}-B2`) for the remaining `125` units.

### D. HTML5 Canvas Co-Branding Studio & Real Product Photography
- **Interactive `<canvas>` Mockup (`LogoMockupCanvas.jsx`):** Upload corporate logos (PNG/JPG/SVG up to 2 MB) or test with a sample logo across **Brass Flask**, **Kraft Box**, and **Cork Journal** surfaces in **Laser Engraved Etch** or **Full-Color Sleeve Print** finishes with scale & position sliders.
- **Real SKU Photos + Bespoke SVG Fallbacks (`ProductArtwork.jsx`):** Supports admin-uploaded product photos (`POST /api/uploads/product-image`, up to 3 MB PNG/JPG/WebP) with automatic fallback to layered vector studio artwork.

### E. Security, Atomic Stock Locking, Admin Gatekeeper & `₹` PDF Generator
- **Production Auth & Tenant Isolation:** Signed **JWT** (`8h`) + **bcrypt** admin authentication, `helmet`, explicit `CORS_ORIGIN` allowlists, per-route rate limiting (`express-rate-limit`), and 32-char cryptographic `share_token` isolation for client approval links (`GET /api/quotes` requires admin JWT).
- **Mandatory Gatekeeper & Unicode `₹` PDF (`pdfService.js`):** Admins can override unit prices, sync updated catalog/slab prices, inspect **Branding & Logistics Settings**, edit volume slabs, and click **Re-Check & Release Quote** to re-validate constraints and generate a **Proforma PDF** with native **DejaVuSans `₹` glyphs**, embedded logo proof, compliance notes, and QR code.
- **Atomic Stock Reservation & Automatic Rollback:** Client approval executes conditional MongoDB stock decrements (`stock: { $gte: neededQty }`), rolling back the loop with HTTP `409` on shortfall and restoring reserved inventory automatically if an order is cancelled or reverted.

### F. Real-Time Artisan Hub (`/artisans`) & Public QR Impact Passport (`/impact/:token`)
- **Artisan Collective Telemetry (`/api/artisans/clusters`):** Cluster leaders log completed units (`+10` / `+25`), adjust daily workshop capacity live (immediately updating Buyer Studio lead times), inspect active production orders, and publish workshop notes directly to client Impact Passports.
- **Client Approval & Fulfillment Stepper:** Buyers verify artisan collective stories, estimated ESG metrics (`kg` plastic avoided, artisan work-hours funded), download the official PDF, and submit **Approve Quote** / **Request Revision**, while admins advance fulfillment milestones (`Approved → PO Received → Logo Proof Approved → In Production → Dispatched`).

---

## 3. Architecture & Tech Stack

```mermaid
flowchart LR
  Buyer["Buyer / Client (Vercel React 18 SPA)"] -->|Brief, Swaps, Approvals| API["Express API (Render / Node.js)"]
  Artisan["Artisan Cluster Hub"] -->|Live Stock & Capacity| API
  Admin["Kottravai Admin Portal (JWT)"] -->|Price Slabs & Gatekeeper Release| API
  API -->|JSON Intent Extraction| Gemini["Google Gemini 2.5 Flash"]
  API -->|5 Mongoose Collections| Atlas["MongoDB Atlas (kottravai_gifting)"]
  API -->|On-Demand Signed URLs| S3["AWS S3 (Logos, Photos, PDFs)"]
```

| Layer | Technology |
| :--- | :--- |
| **Frontend** | React `18.3.1`, Vite `6`, Tailwind CSS, Framer Motion, HTML5 `<canvas>`, Lucide Icons, `ErrorBoundary`, `React.lazy` |
| **Backend** | Node.js, Express `4`, Mongoose `8`, JWT (`jsonwebtoken`), `bcryptjs`, `helmet`, `express-rate-limit`, `multer`, PDFKit + DejaVu TTF, `qrcode` |
| **Database (5 Collections)** | MongoDB (`Product`, `PriceSlab`, `BrandingOption`, `Settings`, `Quote` with embedded item & audit snapshots) |
| **AI Layer** | Google Gemini 2.5 Flash (`application/json`) + `429`/`503` retry + regex fallback |
| **Cloud Storage** | AWS S3 (`@aws-sdk/client-s3` + `getSignedUrl` on-demand via `logo_key`, `pdf_key`, `image_key`) + automatic local `/backend/uploads` fallback |

---

## 4. Repository Structure

```text
├── backend/
│   ├── assets/fonts/          # DejaVuSans Unicode TTF fonts for crisp ₹ rendering in PDFs
│   ├── middleware/            # JWT + bcrypt adminAuth middleware
│   ├── models/                # 5 Mongoose models: Product, PriceSlab, BrandingOption, Settings, Quote
│   ├── routes/                # admin, artisans, branding, briefs, hampers, products, quotes, settings, uploads
│   ├── services/              # briefParser, calculationEngine, hamperSelector, pdfService, storageService
│   ├── tests/                 # engine, briefParser, security, sprint2, sprintA, sprintB tests
│   ├── seed.js                # Seeds Settings, 3 BrandingOptions, 25 Products, 75 PriceSlabs
│   └── server.js              # Express entrypoint with Helmet, CORS allowlist & rate limiters
├── frontend/
│   ├── src/
│   │   ├── components/        # BuyerFlow, CatalogExplorer, ArtisanPortal, ImpactPassport, AdminPanel, LogoMockupCanvas, ProductArtwork, ErrorBoundary
│   │   ├── utils/api.js       # Split-origin API_BASE & apiUrl helper
│   │   ├── App.jsx            # Glassmorphic navbar & lazy-loaded views
│   │   └── main.jsx           # Root mount wrapped in ErrorBoundary
│   └── vercel.json            # SPA rewrite rules for /impact/:token, /artisans, /catalog, /admin
├── deploy/                    # nginx.conf, ecosystem.config.cjs (PM2), s3-cors.json
└── data/                      # Simulated 25-SKU benchmark catalog (products.json & products.csv)
```

---

## 5. Local Setup, Seeding & Verification

### Prerequisites
- **Node.js** v18+
- **MongoDB** (`mongodb://127.0.0.1:27017` locally or a MongoDB Atlas URI)

### 1. Install Dependencies
```bash
npm --prefix backend install
npm --prefix frontend install
```

### 2. Configure Environment (`backend/.env`)
Copy [`backend/.env.example`](backend/.env.example) to `backend/.env`:
```env
MONGO_URI=mongodb://127.0.0.1:27017/kottravai_gifting
PORT=5000
GEMINI_API_KEY=your_gemini_api_key_here
ADMIN_PASSWORD=kottravai2026
ADMIN_PASSWORD_HASH=
JWT_SECRET=replace-with-strong-random-secret
CORS_ORIGIN=http://localhost:5173,http://127.0.0.1:5173
FRONTEND_URL=http://localhost:5173

# Optional AWS S3 Credentials (automatically falls back to local /backend/uploads if omitted)
AWS_REGION=ap-south-1
AWS_S3_BUCKET=
AWS_ACCESS_KEY_ID=
AWS_SECRET_ACCESS_KEY=
```
*(For local development, keep `VITE_API_URL` unset in `/frontend` so Vite's dev proxy forwards `/api` and `/uploads` to `http://localhost:5000`.)*

### 3. Seed Simulated Catalog & Run Tests
```bash
npm --prefix backend run seed
npm --prefix backend test
```

### 4. Start Development Servers & Production Build Check
```bash
# Terminal 1: Express API (http://localhost:5000)
npm --prefix backend run dev

# Terminal 2: React + Vite App (http://localhost:5173)
npm --prefix frontend run dev

# Production bundle check (outputs main chunk < 450 kB)
npm --prefix frontend run build
```

---

## 6. 3-Minute Demo Walkthrough

1. **Brief Intake (Split-Delivery Scenario):** Select Preset 1 (*"500 New Year hampers, max ₹1,450 each including GST and engraving, mix of Drinkware and Desk items, delivery in 18 days to Maharashtra"*) and click **Analyze Brief with Gemini AI**.
2. **Confirm & Smart Split:** Confirm extracted fields and click **Generate Hamper Options** — observe the `23 working days` bottleneck alert and click **Accept Smart Split (375 On-Time)** to reveal 3 valid hamper options for the on-time batch.
3. **Customize, Multi-Tier & Logo Mockup:** Pick an option, test a natural-language swap (*"swap the journal for something under ₹300"*), toggle **Multi-Tier Corporate Order**, inspect **Mixed-GST** / compliance alerts, and apply a logo on the **HTML5 Canvas Studio**.
4. **Admin Gatekeeper & PDF Release:** Save the Draft Quote, sign in to **Admin Portal**, inspect/adjust slabs or pricing, and click **Re-Check & Release Quote** to upload the `₹` Proforma PDF to AWS S3.
5. **Artisan Hub, Client Approval & Linked Batch 2:** Open **Impact Passport**, click **Approve Quote** (reserving Batch 1 stock atomically and auto-creating linked Batch 2 `-B2`), log workshop output in **Artisan Hub**, and advance order milestones to **In Production**.

---

## 7. Production Deployment

- **Split-Origin Cloud Stack (Live):**
  - **Frontend on Vercel:** Deploy `/frontend` with `VITE_API_URL=https://kottravai-craftiq-api.onrender.com`; [`frontend/vercel.json`](frontend/vercel.json) handles SPA rewrites.
  - **Backend on Render:** Deploy `/backend` with Atlas `MONGO_URI`, `JWT_SECRET`, `ADMIN_PASSWORD_HASH`, `GEMINI_API_KEY`, `FRONTEND_URL=https://kottravai-craft-iq.vercel.app`, `CORS_ORIGIN=https://kottravai-craft-iq.vercel.app`, and AWS S3 credentials (`deploy/s3-cors.json` applied to the S3 bucket).
- **Self-Hosted VPS Option ([`deploy/`](deploy/)):** Includes production templates [`deploy/nginx.conf`](deploy/nginx.conf), [`deploy/ecosystem.config.cjs`](deploy/ecosystem.config.cjs), and [`deploy/s3-cors.json`](deploy/s3-cors.json).

---

## 8. Transparency & Data Disclaimer

- **Simulated Catalog Data:** Baseline SKU prices, stock counts, daily artisan capacities, and HSN mappings in [`data/products.json`](data/products.json) carry `is_simulated: true` for demonstration and switch automatically to verified records when edited or photographed in the Admin Portal.
- **Sustainability Metrics:** Plastic avoided (`g`/`kg`) and artisan work-hours are clearly labeled as **estimates** derived from product-level impact factors.
- **Tax Disclaimer:** Bundled vs. Itemised GST comparisons, employee perquisite alerts (`₹5,000`), and Section 194R TDS flags (`₹20,000`) are decision-support tools subject to confirmation by a qualified GST/tax professional.
