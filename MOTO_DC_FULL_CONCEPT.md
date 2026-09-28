# Moto DC — Full System Concept & Architecture Specification

> **Comprehensive Master Document**: Covers business domain, system architecture, UX/UI concepts, frontend state, backend API design, database schemas, admin control portal, fitment engine, security model, and setup instructions.

---

## 1. Executive Summary & Vision

**Moto DC** is a high-performance motorcycle e-commerce and workshop ecosystem engineered specifically for motorcycle enthusiasts, daily commuters, and performance riders. 

Traditional generic e-commerce stores fail motorcycle owners because of **part fitment uncertainty**: a brake pad, chain sprocket, or oil filter designed for a KTM Duke 390 will not fit a Yamaha R15 or Royal Enfield Classic 350. Moto DC solves this friction with:
1. **Intelligent Bike Fitment Engine**: Guarantees mechanical compatibility before purchase.
2. **Cinematic Storefront**: Visual, performance-centric shopping experience tailored for riders.
3. **Integrated "Garage" Concept**: Replaces traditional generic carts with a rider's personal garage.
4. **Complete Admin Backoffice**: Real-time business intelligence, live user tracking, inventory threshold alerts, and multi-stage order dispatch pipelines.

---

## 2. Core Business Entities & Domain Model

```mermaid
erDiagram
    BIKE_BRAND ||--o{ BIKE_MODEL : manufactures
    BIKE_MODEL ||--o{ COMPATIBLE_PART : fits
    PRODUCT ||--o{ COMPATIBLE_PART : has
    CATEGORY ||--o{ PRODUCT : classifies
    USER ||--o{ CART : owns
    USER ||--o{ WISHLIST : owns
    USER ||--o{ ORDER : places
    CART ||--o{ CART_ITEM : contains
    PRODUCT ||--o{ CART_ITEM : referenced_by
    WISHLIST ||--o{ WISHLIST_ITEM : contains
    ORDER ||--o{ ORDER_ITEM : includes
    ORDER ||--|| PAYMENT : settles
```

### Key Domain Principles:
- **Vehicle-First Compatibility**: Products can be universal (e.g., tubeless puncture kit, tire inflator) or vehicle-specific (e.g., brake pads, sprockets, clutch cables).
- **Stock Integrity**: Real-time stock counting with automated `low_stock` tagging (threshold <= 5 units) preventing over-selling.
- **Rider Persona (Customer)**: Frictionless authentication via 6-digit OTP sent to email/phone, bypassing forgotten password hurdles.
- **Store Operator Persona (Admin)**: Strict two-factor barrier (admin credentials + dynamic session OTP) granting control over catalog, inventory levels, order workflows, and real-time storefront visits.

---

## 3. System Architecture & Tech Stack

```text
+-------------------------------------------------------------------------------+
|                                CLIENT LAYER                                   |
|   React 19 + Vite 6  |  React Router DOM v7  |  Lucide Icons  |  Vanilla CSS   |
|   - Storefront UI (`/`)                      - Admin Backoffice (`/admin/*`)  |
|     • Cinematic Hero Banner                    • Dashboard KPI Overview       |
|     • Bike Fitment Finder                      • Inventory & Stock Manager    |
|     • Catalog & Specs Modal                    • Order Dispatch Pipeline      |
|     • Garage Drawer & Wishlist                 • Live Visitor Tracker         |
|     • OTP Customer Modal                       • Financial Analytics          |
+---------------------------------------+---------------------------------------+
                                        |  REST API / JSON (Axios & Fetch)
                                        v
+-------------------------------------------------------------------------------+
|                             BACKEND API LAYER                                 |
|   Node.js & Express  |  Helmet  |  CORS  |  Express-Rate-Limit  |  JWT Auth   |
|   - Public APIs (`/api/v1/*`)                - Protected Admin (`/api/admin/*`|
|     • Products, Categories, Brands             • Admin Login & Session OTP    |
|     • OTP Generation & Verification            • Metrics & Live Visitors      |
|     • Cart & Checkout Workflows                • Full CRUD Inventory Control  |
+---------------------------------------+---------------------------------------+
                                        |
                 +----------------------+----------------------+
                 | (USE_DATABASE=false)                        | (USE_DATABASE=true)
                 v                                             v
+----------------------------------+        +-----------------------------------+
|      IN-MEMORY DATA STORE        |        |       POSTGRESQL + PRISMA         |
|  - Instant local dev testing     |        |  - Persistent relational schema   |
|  - Pre-seeded products & brands  |        |  - Full ACID transaction integrity|
|  - Transient cart & active OTPs  |        |  - Production migrations          |
+----------------------------------+        +-----------------------------------+
```

---

## 4. End-to-End User Experience & Workflows

### 4.1 The Rider's Journey (Customer Storefront)

#### A. Cinematic Header & Hero Discovery
- **Hero Slider**: Highlights new performance exhausts, premium synthetic oils, and track gear with visual micro-interactions.
- **Trending Floating Panel**: Gives single-click "Add to Garage" shortcuts for high-velocity items.
- **Quick Links**: Direct anchor navigation to `#find-parts`, `#bikes`, `#categories`, and `#store`.

#### B. The Fitment Finder Engine ("Find Parts For Your Bike")
1. **Select Manufacturer**: Dropdown of top brands (e.g., Yamaha, KTM, Royal Enfield, Kawasaki, Honda, Bajaj).
2. **Select Model**: Dynamically filters models (e.g., R15 V4, MT-15, Duke 390, Classic 350).
3. **Select Year & Variant**: Refines exact production year.
4. **Choose Category**: Brake pads, filters, cables, chains, electricals.
5. **Instant Result Engine**: Returns only 100% verified compatible parts, eliminating fitment anxiety.

#### C. Catalog Browsing & Inspection
- **Interactive Cards**: High-res product photography, brand badge, tag indicator (`Trending`, `Best Seller`, `Essential`), price in INR (`₹`), and real-time stock indicator (`In Stock` vs `Only X left`).
- **Product Inspection Overlay**: Deep-dive modal revealing technical specifications, compatibility lists, user reviews, and instant garage checkout.
- **Wishlist**: Instant toggle stored in browser `localStorage` and synchronized with the backend.

#### D. The Garage Drawer (Shopping Cart & Checkout)
- Sliding right-hand drawer opened anytime via top navigation bar.
- Shows itemized components, quantity increment/decrement, and total calculation.
- **Checkout Action**:
  - Unauthenticated users receive an OTP login modal.
  - Authenticated users place the order, creating an order record in `PAYMENT_PENDING` status.

#### E. Physical Store Integration ("Visit Us")
- Embedded showroom address, opening hours (10:00 AM – 8:30 PM), customer support helplines, and direct Google Maps navigation button for walk-in workshop visits.

---

### 4.2 Customer Authentication Flow

```mermaid
sequenceDiagram
    autonumber
    actor Customer as Rider / Customer
    participant UI as Frontend Auth Modal
    participant API as Backend Auth Controller
    participant Store as Memory Store / DB

    Customer->>UI: Enters Email / Phone
    UI->>API: POST /api/v1/auth/email-otp/request
    API->>Store: Generate 6-digit OTP & Set 10-min TTL
    API-->>UI: 200 OK (devOtp returned in dev mode)
    Customer->>UI: Submits 6-digit code
    UI->>API: POST /api/v1/auth/email-otp/verify
    API->>Store: Validate code & expiration
    API-->>UI: Returns JWT Access Token + User Profile
    UI->>UI: Stores tokens in localStorage, syncs Cart
```

---

## 5. Admin Backoffice Management Concept

The admin portal is located under `/admin` and protected by `AdminProtectedRoute.jsx`.

### 5.1 Two-Factor Admin Login Architecture
1. **Credentials Stage (`/admin/login`)**:
   - Administrator enters email (`admin@motodc.com`) and secure master password (`Admin@MotoDC2026!`).
   - Server verifies credentials, initializes an admin challenge, generates a single-use 6-digit OTP, and saves it with a 10-minute expiry window.
2. **Two-Factor OTP Stage (`/admin/otp`)**:
   - Admin enters the verification code (visible in server dev logs or response payload).
   - Upon verification, a signed JWT with `role: "ADMIN"` is issued.
   - Only accounts with `role: "ADMIN"` can reach dashboard views.

---

### 5.2 Admin Modules Breakdown

```text
Admin Portal
├── 📊 Overview       -> Live sales metric cards, recent transaction list, quick actions
├── 📈 Analytics      -> Revenue trends, order breakdown by status, top products
├── 📦 Inventory      -> Master product table, stock counter, low stock alert, Add/Edit modal
├── 📑 Orders         -> Step-by-step pipeline manager (Pending -> Confirmed -> Shipped -> Delivered)
├── 🏷 Categories     -> Taxonomy manager (Maintenance, Rider Gear, Chains, Lubricants)
├── 👥 Customers      -> Registered user directory, order counts, lifetime spending
├── 🟢 Live Users     -> Real-time online visitor monitor (URL, referrer, active duration)
└── ⚙️ Settings       -> Store profile, currency, tax rates, delivery fees, operational switches
```

#### Detailed Section Capabilities:
- **Live Users Monitor (`AdminLiveUsers.jsx`)**: Displays real-time pulse of who is currently browsing the storefront, what page they are on, and session idle times.
- **Inventory & Stock Alert (`AdminProducts.jsx`)**: Products with 5 or fewer items are highlighted in amber. Administrators can edit prices, adjust stock levels on the fly, or delete deprecated SKUs.
- **Order Pipeline Manager (`AdminOrders.jsx`)**: Enables moving an order along the fulfillment timeline:
  `PAYMENT_PENDING` ➔ `CONFIRMED` ➔ `PROCESSING` ➔ `SHIPPED` ➔ `DELIVERED` (or `CANCELLED`).
- **Analytics Engine (`AdminAnalytics.jsx`)**: Visual breakdown of payment success rates, average order values (AOV), and customer retention figures.

---

## 6. Comprehensive REST API Reference

Base API URL: `http://localhost:5000`

### 6.1 Public & Storefront Endpoints
| Method | Endpoint | Description | Auth Required |
|:---|:---|:---|:---|
| `GET` | `/health` | Server heartbeat & status | None |
| `GET` | `/api/v1/products` | Retrieve catalog with optional search & category filter | None |
| `GET` | `/api/v1/products/:id` | Detailed product specifications | None |
| `POST` | `/api/v1/auth/login` | Email/password login | None |
| `POST` | `/api/v1/auth/email-otp/request` | Request 6-digit customer OTP | None |
| `POST` | `/api/v1/auth/email-otp/verify` | Verify customer OTP & return token | None |
| `POST` | `/api/v1/auth/refresh` | Exchange refresh token for new access token | Refresh Token |
| `POST` | `/api/v1/auth/logout` | Revoke session | Token |
| `GET` | `/api/v1/cart` | Get current user / demo cart | Token / Demo |
| `POST` | `/api/v1/cart/items` | Add or update quantity of product in cart | Token / Demo |
| `DELETE`| `/api/v1/cart/items/:id` | Remove item from cart | Token / Demo |
| `POST` | `/api/v1/orders` | Place order from current cart | Token / Demo |
| `GET` | `/api/v1/orders/my-orders` | Fetch customer purchase history | Token |
| `GET` | `/api/v1/wishlist` | Get saved wishlist items | Token |
| `POST` | `/api/v1/wishlist/:id` | Toggle product in/out of wishlist | Token |

### 6.2 Admin Backoffice Endpoints
| Method | Endpoint | Description | Auth Required |
|:---|:---|:---|:---|
| `POST` | `/api/admin/auth/login` | Admin password verification & OTP initiation | None |
| `POST` | `/api/admin/auth/verify-otp` | Verify admin OTP & receive Admin JWT | Admin Challenge |
| `GET` | `/api/admin/auth/me` | Fetch authenticated admin identity | Admin JWT |
| `GET` | `/api/v1/admin/dashboard` | KPI totals (Sales, Users, Low Stock, Orders) | Admin JWT |
| `GET` | `/api/v1/admin/analytics` | Financial & fulfillment metrics | Admin JWT |
| `GET` | `/api/v1/admin/products` | Full inventory list with stock details | Admin JWT |
| `POST` | `/api/v1/admin/products` | Add new catalog item with images | Admin JWT |
| `PUT` | `/api/v1/admin/products/:id` | Modify price, stock, description | Admin JWT |
| `DELETE`| `/api/v1/admin/products/:id` | Delete product from catalog | Admin JWT |
| `GET` | `/api/v1/admin/orders` | List all system orders across users | Admin JWT |
| `PUT` | `/api/v1/admin/orders/:id/status`| Transition order state | Admin JWT |
| `GET` | `/api/v1/admin/customers` | Customer directory and transaction totals | Admin JWT |
| `GET` | `/api/v1/admin/payment-methods` | List supported gateway/payment options | Admin JWT |
| `POST` | `/api/v1/admin/payment-methods` | Toggle or configure payment method | Admin JWT |

---

## 7. Database Architecture (Prisma Relational Schema)

When configured with PostgreSQL (`USE_DATABASE=true`), Moto DC uses Prisma ORM.

### Entity Definitions:
- **`User`**: Core user entity storing email, phone, role (`CUSTOMER` | `ADMIN`), hashed password, and status.
- **`Product`**: Product entity storing title, slug, SKU, price, discount price, stock quantity, category relation, and compatibility tags.
- **`Category`**: Hierarchical classification (Maintenance, Consumables, Bodywork, Accessories).
- **`Cart` & `CartItem`**: Transient cart tracking connected to user ID or demo session.
- **`Order` & `OrderItem`**: Immutable audit record of completed checkout, shipping address snapshot, and tracking status.
- **`Payment`**: Payment record linking order ID with provider (UPI, Razorpay, Cash on Delivery) and status (`PENDING`, `COMPLETED`, `FAILED`).
- **`BikeBrand` & `BikeModel`**: Motorcycle taxonomy powering the fitment finder engine.

---

## 8. Development Credentials & Quick-Start

### 8.1 Admin Credentials
| Key | Value |
|---|---|
| **Portal URL** | `http://localhost:5173/admin/login` |
| **Email** | `admin@motodc.com` |
| **Password** | `Admin@MotoDC2026!` |
| **2FA OTP** | Returned in login API response (`devOtp`) and printed to backend terminal console |

### 8.2 Execution Commands

#### Start Backend (Express API on port 5000):
```powershell
cd backend
npm install
node src/server.js
```

#### Start Frontend (Vite Dev Server on port 5173):
```powershell
npm install
npm run dev
```

---

## 9. Future Roadmap & Growth Concepts

1. **Number Plate Fitment Lookup**: Integrate government VAHAN API / vehicle registry to let riders enter their bike registration number (e.g. `DL 01 AB 1234`) and auto-detect model, version, and compatible parts.
2. **Razorpay & Cashfree Payment Gateways**: Webhook-verified payment auto-transitioning `PAYMENT_PENDING` to `CONFIRMED`.
3. **Automated WhatsApp Order Updates**: Real-time dispatch alerts, courier tracking numbers, and service reminders sent to customer mobile numbers.
4. **Workshop Booking Add-on**: Enable riders to order parts and simultaneously book installation slots at the Moto DC physical workshop.
