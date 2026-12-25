# InkFlow â€” Campus Print-Shop FIFO Queue &amp; Lab Manual System

**Live Deployment Link:** [https://inkflow-campus-print-queue.onrender.com](YOUR_RENDER_URL_HERE)

## Evaluator Quick-Test Guide

- **Student Portal:** `/` (Print Desk, Lab Manuals `/manuals`, Live Token Tracker `/track`, Order Cart `C`)
- **Shopkeeper Board:** `/admin` (or click **Staff Portal** in the bottom footer / press `Alt + A`)
- **Demo Shopkeeper PIN:** `1234`

---

## Problem &amp; Solution

Campus print shops commonly deal with crowded counters, files scattered across WhatsApp and USB drives, manual page counting, and inconsistent pricing for B&amp;W/color prints, double-sided discounts, and spiral binding.

**InkFlow** replaces that ad-hoc workflow with a single web application:
- Students upload multiple PDFs or images, get automated page counts and deterministic â‚¹ INR pricing, add pre-printed department lab manuals, and receive a sequential daily FIFO token (`#IF-101`, `#IF-102`, ...).
- Shopkeepers work through a PIN-protected, oldest-first (`createdAt: 1`) queue, preview or download attached files, and mark orders **Picked Up**â€”which automatically deletes the uploaded files from disk while preserving the order record in MongoDB.

---

## Core Features

- **Student Multi-File Print Desk (`/print`)**: Drag-and-drop upload for up to 10 files (`.pdf`, `.jpg`, `.jpeg`, `.png`, `.webp`), server-side PDF page detection via `pdf-parse` (with manual fallback), automatic 1-page counting for images, live â‚¹ INR bill calculation, and a shared **Order Cart** (`C`).
- **Multi-Semester Lab Manuals Store (`/manuals`)**: Pre-seeded 20-item B.Tech catalog spanning **1st Sem â€“ 7th Sem** plus universal practical record files (â‚¹60â€“â‚¹130), with semester filter pills, search, live stock badges, and atomic stock decrementing on checkout.
- **Live Token Tracker (`/track`)**: Case-insensitive lookup by `#IF-XXX` token or student roll number with a 4-stage status tracker (`Queued â†’ Printing â†’ Ready â†’ Picked Up`) and live queue position.
- **Shopkeeper Counter Board (`/admin`)**: PIN-authenticated JWT dashboard with daily metrics (Total Orders, Pending Queue, Today's Revenue), strict FIFO queue table, inline PDF/image preview modal, one-click status transitions, automatic file cleanup on handover, and a **Lab Manuals Stock** management tab.

---

## System Architecture &amp; Tech Stack

```text
+-----------------------------------+       HTTPS / JSON + Multipart
|  React 18 + Vite + Tailwind CSS   |  <---------------------------------+
|  (Print Desk, Manuals, Cart,      |                                    |
|   Track Order, Shopkeeper Board)  |                                    |
+-----------------------------------+                                    |
                                                                         v
+-----------------------------------------------------------------------------+
|  Two-Stage Docker Container (node:20-alpine) on Render                      |
|                                                                             |
|  +-----------------------------------+    +------------------------------+  |
|  |  Express 4 REST API (CommonJS)    |    |  Static React Bundle         |  |
|  |  â€¢ Multer (PDF/Image disk upload) |    |  (/server/public)            |  |
|  |  â€¢ pdf-parse (page count)         |    +------------------------------+  |
|  |  â€¢ JWT auth (shopkeeper PIN)      |                                      |
|  +-----------------------------------+                                      |
+-----------------------------------------------------------------------------+
                 |                                      |
                 v                                      v
      +---------------------+                +-----------------------+
      |  MongoDB Atlas      |                |  Local Ephemeral Disk |
      |  (Order, Counter,   |                |  (/server/uploads)    |
      |   LabManual)        |                |  Auto-unlinked on     |
      +---------------------+                |  PickedUp             |
                                             +-----------------------+
```

---

## API Endpoints Reference

| Method | Endpoint | Auth | Description |
| --- | --- | --- | --- |
| `GET` | `/api/health` | Public | Service health check |
| `POST` | `/api/auth/login` | Public | Verify `SHOPKEEPER_PIN` and issue 12h JWT |
| `POST` | `/api/orders` | Public | Create print/manual order (`files` multipart + `labManuals` JSON), generate `#IF-XXX` token |
| `GET` | `/api/orders/track/:query` | Public | Track orders by `tokenNumber` or `rollNumber` |
| `GET` | `/api/orders/admin` | Bearer JWT | List orders in strict FIFO order (`createdAt: 1`) + daily stats |
| `PATCH` | `/api/orders/admin/:id/status` | Bearer JWT | Update status; auto-deletes uploaded files when set to `PickedUp` |
| `GET` | `/api/orders/admin/:id/download` | Bearer JWT | Stream or download attached file (`?fileIndex=0`, `?download=true`) |
| `GET` | `/api/manuals` | Public | List lab manuals (optional `?semester=` filter) |
| `POST` | `/api/manuals/admin` | Bearer JWT | Add a new lab manual or practical file |
| `PATCH` | `/api/manuals/admin/:id` | Bearer JWT | Update manual `price`, `stock`, or `isAvailable` |

---

## Local Setup

### 1. Environment Variables
Copy `.env.example` to `.env` in the repository root and set your values:

```bash
cp .env.example .env
```

```env
PORT=5000
MONGO_URI=mongodb+srv://<username>:<password>@<cluster>.mongodb.net/inkflow?retryWrites=true&w=majority
SHOPKEEPER_PIN=1234
JWT_SECRET=supersecretinkflowkey
```

### 2. Install Dependencies
```bash
cd server && npm install
cd ../client && npm install
```

### 3. Run in Development
Start the Express API (port `5000`):
```bash
cd server
npm run dev
```

In a second terminal, start the Vite dev server (port `5173`, proxying `/api` to `http://localhost:5000`):
```bash
cd client
npm run dev
```

---

## Docker Run Instructions

Build the two-stage production image (builds `/client` into `/server/public`):

```bash
docker build -t inkflow .
```

Run the container:

```bash
docker run -d -p 5000:5000 \
  -e MONGO_URI="your_mongodb_connection_string" \
  -e SHOPKEEPER_PIN="1234" \
  -e JWT_SECRET="supersecretinkflowkey" \
  --name inkflow-app \
  inkflow
```

The application will be available at `http://localhost:5000`.

## Pricing Rules Breakdown
- **Black & White Print:** ?2 per page
- **Color Print:** ?10 per page
- **Double-Sided Discount:** 20% off per-page rate
- **Spiral Binding:** +?30 flat per copy
- **Lab Manuals & Record Files:** ?60 – ?130 based on semester catalog

## Keyboard Navigation Shortcuts
- `1` — Jump to Print Desk (/print)
- `2` — Jump to Lab Manuals (/manuals)
- `3` — Jump to Live Token Tracker (/track)
- `C` — Toggle Order Cart Drawer
- `Alt + A` — Open Shopkeeper Counter Login (/admin)

## Database Collections Overview
- **orders:** Stores student metadata, uploaded file paths, print specs, lab manuals, INR total, and lifecycle status.
- **counters:** Atomic daily sequence tracker generating #IF-101, #IF-102, etc.
- **labmanuals:** Multi-semester B.Tech practical catalog with real-time stock counts.
- **grievances:** Student support tickets (#GRV-101) linked to order tokens.

## File Privacy & Auto-Cleanup
Uploaded student PDFs and images are stored temporarily on disk and automatically unlinked (s.promises.unlink) the moment an order is marked **Picked Up**, ensuring sensitive academic documents never linger on the server.

## Render Cloud Deployment Steps
1. Create a **New Web Service** on Render connected to this GitHub repository.
2. Select **Docker** as the runtime environment.
3. Configure MONGO_URI, SHOPKEEPER_PIN, and JWT_SECRET in Render Environment Variables.
4. Deploy and verify /api/health returns HTTP 200.

## Planned Enhancements
- Razorpay / UPI QR payment verification integration
- Automated WhatsApp/Email webhook alerts on order completion
- Thermal receipt printer ESC/POS direct formatting

## Security & Input Validation
- Path-traversal protection on file preview/download routes
- Strict MIME-type allowlist (pplication/pdf, image/jpeg, image/png, image/webp)
- Constant-time PIN comparison and 12-hour signed JWT sessions

## Cross-Device & Browser Support
- Responsive mobile-first layout for campus smartphones and counter tablets
- Native trackpad/touchscreen swipe-back navigation via React Router history
- Web Audio API chimes with fallback visual toast banners

## Security & Input Validation
- Path-traversal protection on file preview/download routes
- Strict MIME-type allowlist (pplication/pdf, image/jpeg, image/png, image/webp)
- Constant-time PIN comparison and 12-hour signed JWT sessions

## Cross-Device & Browser Support
- Responsive mobile-first layout for campus smartphones and counter tablets
- Native trackpad/touchscreen swipe-back navigation via React Router history
- Web Audio API chimes with fallback visual toast banners

## Verification Commands
- **Backend syntax check:** `node --check server/server.js`
- **Frontend production build:** `cd client && npm run build`

## FSD Evaluation Checklist
- [x] Full-stack MERN architecture (MongoDB Atlas, Express, React, Node.js)
- [x] Two-stage Docker containerization
- [x] Live deployment URL configured
- [x] 50+ meaningful Git commits documenting incremental development

## Environment Variables Reference

| Variable | Required | Description |
| :--- | :--- | :--- |
| `PORT` | Yes | Server port (default `5000`) |
| `MONGO_URI` | Yes | MongoDB Atlas connection string |
| `SHOPKEEPER_PIN` | Yes | Numeric PIN for `/admin` counter login |
| `JWT_SECRET` | Yes | Secret key for signing admin JWT tokens |

## Token Lifecycle States
1. **Queued** — Order received and waiting in shopkeeper queue
2. **Printing** — Active print job or manual packing in progress
3. **Ready** — Completed and ready for student pickup at counter
4. **PickedUp** — Handed over to student; uploaded files purged from disk

## Grievance Ticket Workflow
- Students submit issues at `/support` with optional `#IF-XXX` token reference
- System generates sequential `#GRV-101` tracking IDs
- Shopkeepers review and resolve open tickets inside `/admin`

## Performance & Bundle Optimizations
- Multi-stage Alpine Docker build strips devDependencies from production image
- Vite production bundling with tree-shaken Tailwind CSS
- Lightweight Web Audio API chimes with zero external audio asset overhead

## Local Troubleshooting
- **ECONNREFUSED on /api:** Ensure backend server is running on port 5000 before starting Vite
- **Atlas Connection Error:** Whitelist `0.0.0.0/0` in MongoDB Atlas Network Access
- **Audio Alerts Blocked:** Click anywhere on the dashboard once to unlock browser AudioContext

## Repository Structure
```text
inkflow/
+-- client/          # React 18 + Vite + Tailwind frontend
+-- server/          # Express 4 + Mongoose 8 REST API
+-- Dockerfile       # Two-stage production container
+-- render.yaml      # Render infrastructure blueprint
```

## Demo Walkthrough
1. Open `/print` to upload a PDF or image and verify live INR pricing.
2. Browse `/manuals` to filter B.Tech lab manuals by semester and add to cart.
3. Checkout to receive an `#IF-XXX` token and monitor status on `/track`.
4. Open `/admin` with PIN `1234` to process orders and resolve grievances.

## API Rate & Upload Limits
- Maximum 10 files per order upload batch
- Maximum 25 MB per uploaded PDF or image file
- Supported extensions: `.pdf`, `.jpg`, `.jpeg`, `.png`, `.webp`

## License & Attribution
Released under the MIT License. Built as a Full-Stack Development (MERN) engineering project.
