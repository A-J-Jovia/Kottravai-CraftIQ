# Kottravai CraftIQ
### Constraint-Verified Sustainable Corporate Gifting Platform

> **Built for ISAII INNOVEX '26 — Track CS-04 (Sponsored by Kottravai)**  
> *Core Architecture Rule: **AI reads the brief; deterministic code guarantees every rupee, GST slab, and working day.***

---

## 1. Executive Summary

B2B corporate gifting in India is not a simple shopping cart—it is a multi-constraint optimization problem complicated by artisan production bottlenecks, non-recoverable GST traps, and multi-stakeholder approvals. Manual email quoting takes days and routinely fails on hidden freight, setup fees, or tight delivery deadlines.

**Kottravai CraftIQ** compresses quotation turnaround from **days to under 2 minutes** by combining **Google Gemini 2.5 Flash** natural-language understanding with a **100% deterministic integer-paise constraint engine** and a human-in-the-loop admin release workflow.

---

## 2. Key Differentiators & Features

* **AI Brief Parser with Deterministic Fallback (`POST /api/briefs/parse`)**
  * Extracts structured requirements (`occasion`, `quantity`, `max_budget_rupees`, `deadline_days`, `categories`, `branding_method`, `destination_state`, `recipient_type`) from plain English using **Gemini 2.5 Flash** (`application/json`).
  * Validates every field in code, flags missing fields with targeted clarifying questions, and falls back seamlessly to deterministic parsing if offline.
* **Three Strategic Hamper Recommendations (`POST /api/hampers/recommend`)**
  * Evaluates valid 2–4 product combinations against box capacity, branding compatibility, budget caps, and artisan production speed to surface three distinct options:
    1. **Lowest Cost** (*Best Budget Fit*)
    2. **Max Artisan & ESG Impact** (*Highest Social & Environmental Impact*)
    3. **Premium Executive** (*Leadership Choice*)
* **Smart Artisan Bottleneck & Linked Batch 2 Split Orders**
  * Aggregates working days across shared Tamil Nadu artisan clusters (`ceil(max(0, qty - stock) / daily_capacity)` + proof + branding + QC/packing + transit) with weight & carton-aware freight scaling.
  * When an order misses the requested deadline (e.g., 500 hampers requiring 23 working days for an 18-day deadline), the engine computes the **exact maximum on-time batch** (e.g., 375 units in 18 working days + 125 units in Batch 2) and automatically generates a **Linked Batch 2 Child Order** (`-B2`) upon client approval.
* **Indian B2B Tax-Smart & Compliance Advisor**
  * Compares **Bundled GST** (taxed at the highest item rate in the hamper) vs. **Itemised HSN Billing**, alerting buyers to Mixed-GST savings.
  * Automatically splits **CGST + SGST** (intra-state Tamil Nadu) vs. **IGST** (inter-state) and flags Indian tax thresholds (**₹5,000 Employee Perquisite** and **₹20,000 Client Section 194R TDS**).
* **Live Customizer & HTML5 Canvas Co-Branding Studio (`POST /api/hampers/check` & `/nl-edit`)**
  * Supports instant item swapping via UI or natural-language edits (e.g., *"swap the journal for something under ₹300"*).
  * Interactive HTML5 `<canvas>` previewer lets buyers upload a company logo and inspect **Laser Engraved Etch** vs. **Full-Color Sleeve Print** finishes across brass flasks, kraft boxes, and cork journals.
* **Human-in-the-Loop Admin Gatekeeper & Unicode `₹` PDF Generator**
  * Buyers save a **Draft Quote**; Kottravai admins log in, inspect/adjust pricing or stock, and click **Re-Check & Release**—which re-validates all constraints before generating a formal **Proforma PDF** with native Unicode `₹` glyphs and an embedded **QR Code**.
* **Artisan Hub (Real-Time Cluster Telemetry) & Impact Passport**
  * Dedicated **Artisan Hub** lets Tamil Nadu cluster leaders log daily crafted inventory, adjust workshop output capacity live (immediately updating delivery timelines), and publish live workshop notes synced straight to buyer **QR Impact Passports**.
  * Scanning the quote's QR code opens a shareable **Artisan Impact Certificate** highlighting the Tamil Nadu artisan collectives supported, estimated plastic avoided (`kg`), artisan work-hours funded, atomic client approval, and live order milestone tracking (`Approved -> PO Received -> Logo Proof Approved -> In Production -> Dispatched`).

---

## 3. Tech Stack & Architecture

| Layer | Technology |
| :--- | :--- |
| **Frontend** | React 18, Vite, Tailwind CSS, Framer Motion, HTML5 `<canvas>`, Lucide Icons |
| **Backend** | Node.js, Express.js, Mongoose, PDFKit (with DejaVu Unicode TTF), `qrcode` |
| **Database** | MongoDB (all monetary fields stored as integer **paise** to eliminate rounding drift) |
| **AI Layer** | Google Gemini 2.5 Flash (`responseMimeType: "application/json"`) + Regex Fallback |
| **Cloud Storage** | AWS S3 (`@aws-sdk/client-s3` with **on-demand pre-signed URL signing** via stored object keys) + automatic local `/uploads` fallback |

---

## 4. Local Setup & Run Instructions

### Prerequisites
* **Node.js** v18+
* **MongoDB** running locally (`mongodb://127.0.0.1:27017`) or a MongoDB Atlas URI

### Step 1: Install Dependencies
```bash
npm --prefix backend install
npm --prefix frontend install
```

### Step 2: Configure Environment Variables
Copy `backend/.env.example` to `backend/.env` and update keys as needed:
```env
PORT=5000
MONGO_URI=mongodb://127.0.0.1:27017/kottravai_gifting
GEMINI_API_KEY=your_gemini_api_key_here
ADMIN_PASSWORD=kottravai2026
FRONTEND_URL=http://localhost:5173

# Optional AWS S3 Credentials (automatically falls back to local /uploads if omitted)
AWS_REGION=ap-south-1
AWS_S3_BUCKET=
AWS_ACCESS_KEY_ID=
AWS_SECRET_ACCESS_KEY=
```

### Step 3: Seed the Simulated Kottravai Catalog
Loads 25 handcrafted sustainable products, 75 volume price slabs, branding options, and tax/lead-time rules:
```bash
npm --prefix backend run seed
```

### Step 4: Start Backend & Frontend
Run in two separate terminals:
```bash
# Terminal 1: Start Express API (http://localhost:5000)
npm --prefix backend run dev

# Terminal 2: Start React + Vite Frontend (http://localhost:5173)
npm --prefix frontend run dev
```

### Step 5: Run Automated Calculation & Parser Tests
```bash
npm --prefix backend test
```

---

## 5. 3-Minute Live Demo Walkthrough

1. **Brief Intake (Split-Delivery Scenario):** Select Preset 1 (*"500 New Year hampers, max ₹1,450 each including GST and engraving, delivery in 18 days to Maharashtra"*) and click **Analyze Brief with AI**.
2. **Confirm & Detect Bottleneck:** Confirm extracted fields and generate options—observe the **23 working days** bottleneck alert and click **Accept Smart Split (375 on time + 125 later)**.
3. **Compare & Customize:** Select one of the 3 hamper options, run a natural-language swap (*"swap the journal for something under ₹300"*), inspect the **Mixed-GST alert**, and preview a logo on the **Canvas Mockup Studio**.
4. **Admin Gatekeeper & PDF Release:** Save the Draft Quote, open **Admin Portal** (password: `kottravai2026`), click **Re-Check & Release Quote**, and download the generated `₹` PDF quotation.
5. **Impact Passport & Order Tracking:** Open the **Impact Passport** link, click **Approve Quote** as the client, and advance the order milestone to **In Production** in the Admin Queue.

---

## 6. Production Cloud Deployment (AWS EC2 + S3 + MongoDB Atlas)

Ready-to-use deployment templates live in [`deploy/`](deploy/):

1. **Build the Frontend Bundle & Install Prod Dependencies:**
   ```bash
   npm --prefix backend install --omit=dev
   npm --prefix frontend install
   npm --prefix frontend run build
   ```
2. **Configure Production Secrets (`backend/.env`):**
   - Set `MONGO_URI` to your MongoDB Atlas SRV connection string.
   - Set a strong random `JWT_SECRET`, bcrypt-hashed `ADMIN_PASSWORD_HASH` (or `ADMIN_PASSWORD`), `FRONTEND_URL=https://your-domain.com`, and `CORS_ORIGIN=https://your-domain.com,https://www.your-domain.com`.
   - Set `AWS_REGION`, `AWS_S3_BUCKET`, `AWS_ACCESS_KEY_ID`, and `AWS_SECRET_ACCESS_KEY` (or attach an EC2 IAM role). Apply `deploy/s3-cors.json` to your S3 bucket CORS policy so browser canvas exports and PDF downloads work across origins.
3. **Start the Express API with PM2:**
   ```bash
   pm2 start deploy/ecosystem.config.cjs --env production
   pm2 save
   ```
4. **Configure Nginx Reverse Proxy + TLS:**
   - Copy `deploy/nginx.conf` into `/etc/nginx/sites-available/kottravai-craftiq`, set `server_name` and `root` to your `frontend/dist` path (`try_files $uri /index.html;` handles SPA deep links like `/impact/:token`, `/api` & `/uploads` proxy to `127.0.0.1:5000`, `client_max_body_size 5M` aligns with Multer).
   - Enable the site, test (`sudo nginx -t`), reload Nginx, and provision HTTPS via Certbot (`sudo certbot --nginx -d your-domain.com`).

---

## 7. Transparency & Data Disclaimer

* **Simulated Catalog Data:** Product prices, stock levels, daily artisan capacities, and HSN mappings in `data/products.json` are simulated benchmark values created for hackathon demonstration and can be edited live in the Admin Portal.
* **Sustainability Metrics:** Plastic avoided (`g`/`kg`) and artisan work-hours are clearly labeled as **estimates** calculated from product-level impact factors.
* **Tax Disclaimer:** Bundled vs. Itemised GST modes and Section 194R / perquisite alerts are decision-support tools subject to verification by a qualified GST/tax professional.
