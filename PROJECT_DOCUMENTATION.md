# Moto DC — Complete System Master Specification & Technical Documentation

> **Definitive Single-File Reference**: Contains total end-to-end details for the Moto DC platform — including business domain, tech stack, complete directory tree, database schemas, full REST API documentation, frontend routing and views, authentication & security architecture, bike fitment engine, setup guide, testing, and operations.

---

## 1. Executive Summary & Platform Overview

**Moto DC** is a high-performance motorcycle e-commerce, garage management, and pitshop ecosystem built for performance riders, tourers, commuters, and workshop mechanics.

### 1.1 The Core Problem & Value Proposition
Generic e-commerce platforms struggle with motorcycle spares because of **fitment uncertainty**:
- A brake pad, chain sprocket, or oil filter designed for a KTM Duke 390 will not mount onto a Yamaha R15 V4 or a Royal Enfield Classic 350.
- Riders hesitate to order spares online due to return hassles, mechanical incompatibilities, and safety risks.

**Moto DC solves this through four pillars:**
1. **Intelligent Bike Fitment Engine**: Guaranteed direct bolt-on compatibility matching 19 major motorcycle marques and 190+ models.
2. **Cinematic Storefront & Garage Concept**: Replaces traditional carts with an interactive rider "Garage", offering quick fitment checks, high-resolution imagery, and specs breakdowns.
3. **Dual-Factor Admin Control Backoffice**: Comprehensive administration portal (`/admin`) for inventory management, multi-stage order dispatch pipelines, customer access control, stock alerts, and live visitor tracking.
4. **Resilient Hybrid Architecture**: Transparent database abstraction layer supporting immediate zero-config in-memory operation for rapid development and testing, alongside full PostgreSQL persistence via Prisma ORM for production.

---

## 2. Complete Technology Stack

| Layer | Technology | Version / Specification | Role & Highlights |
|---|---|---|---|
| **Frontend Framework** | **React** | `^19.0.0` | Modern component architecture, functional hooks (`useState`, `useEffect`, `useMemo`, `useCallback`) |
| **Frontend Tooling** | **Vite** | `^6.2.0` | Ultra-fast HMR, ES module bundling, asset optimization |
| **Frontend Routing** | **React Router DOM** | `^7.2.0` | `BrowserRouter` client-side navigation with guarded admin routes and dynamic model/category pages |
| **Icons & Visuals** | **Lucide React** | `^0.475.0` | Feather-style clean vector icons for automotive and UI controls |
| **Styling & Design** | **Vanilla CSS & Tokens** | CSS3 Custom Properties | Rich cinematic dark/gold theme, glassmorphism, responsive grids, zero heavy utility CSS overhead |
| **Backend Runtime** | **Node.js** | `18+` (ES Modules) | High-throughput asynchronous event loop |
| **Web Framework** | **Express** | `^4.21.2` | RESTful routing, custom middleware pipelines, structured error handling |
| **Validation** | **Zod** | `^3.24.2` | Runtime schema validation and sanitization for all API requests |
| **Security & Headers** | **Helmet** | `^8.0.0` | Secure HTTP headers (CSP, HSTS, frameguard, etc.) |
| **Rate Limiting** | **express-rate-limit** | `^7.5.0` | Tiered per-route rate limiting (auth, OTP, checkout, product reads) |
| **Authentication** | **JWT & Scrypt** | `jsonwebtoken ^9.0.2` | Stateless 15-minute access tokens, 30-day refresh tokens, cryptographically salted scrypt password hashing |
| **Database & ORM** | **Prisma & PostgreSQL** | `^6.4.1` | Relational schema, ACID transactions for stock management, foreign key cascades, migrations |
| **In-Memory Fallback** | **JavaScript Maps** | Built-in | Zero-dependency local data store mirroring the database schema when `USE_DATABASE=false` |
| **Email Delivery** | **Nodemailer / Resend** | Configurable | Admin OTP dispatch with console fallback for local development |
| **Testing** | **Node Test Runner** | Node `node:test` + `assert` | Comprehensive integration tests (`api.test.js`) and standalone security audits |

---

## 3. Complete Project Directory Structure

```text
c:\Users\kknni\OneDrive\Desktop\vscode/
├── index.html                           # Vite single-page application entry point
├── package.json                         # Frontend dependencies & npm run scripts (Vite, React 19, Lucide)
├── package-lock.json                    # Locked frontend dependency tree
├── vite.config.js                       # Vite dev server and proxy configuration
├── PROJECT_DOCUMENTATION.md             # This comprehensive master specification file
├── MOTO_DC_FULL_CONCEPT.md             # High-level architecture and business domain concept
├── README.md                            # Quickstart repository guide
├── .env.example                         # Root environment sample
├── .oxlintrc.json                       # Linter configuration
├── Commuter_Front_Brake_Pad_Set.jpg     # Product asset: front brake pads
├── LED_Headlamp_Bulb.jpg                # Product asset: LED headlamp conversion
├── Tubeless_Puncture_Repair_Kit.jpg     # Product asset: puncture repair kit
├── Universal_Rear_View_Mirrors.jpg      # Product asset: bar-end mirrors
├── commuter_air_filter.jpg              # Product asset: air filter
├── engine_oil_filter.jpg                # Product asset: Motul 7100 synthetic oil
├── standard_chain_&_sprocket_kit.jpg    # Product asset: DID chain & sprocket kit
├── universal_clutch_cable.jpg           # Product asset: Kevlar clutch cable/plates
│
├── public/                              # Static public assets
│   ├── assets/                          # Bike, category, and banner imagery
│   └── brands/                          # 19 Marque logo badges (Hero, Honda, TVS, KTM, etc.)
│
├── scratch/                             # Automation, security, and verification test scripts
│   └── test_admin_security.cjs          # Standalone HTTP test script for admin authentication & route protection
│
├── src/                                 # React Frontend Application Root
│   ├── main.jsx                         # React 19 bootstrap (BrowserRouter, ErrorBoundary, StrictMode)
│   ├── App.jsx                          # Core application shell, routing, storefront state & modals
│   ├── CinematicHeader.jsx              # Premium responsive navigation, search bar, garage & auth triggers
│   ├── CinematicHero.jsx                # Multi-slide editorial hero banner with dynamic CTAs
│   ├── AdminDashboard.jsx               # Legacy standalone admin dashboard component
│   │
│   ├── components/                      # Reusable UI Components
│   │   ├── ErrorBoundary.jsx            # React error boundary preventing white-screen crashes
│   │   ├── NotificationToast.jsx        # Floating feedback alerts for cart and actions
│   │   ├── ProductModal.jsx             # Detailed product specifications & compatibility overlay
│   │   └── AuthModal.jsx                # Customer phone / email OTP login modal
│   │
│   ├── pages/                           # Application Pages & Route Views
│   │   ├── Collection.jsx               # Dedicated category collection catalog view
│   │   ├── BikeCompany.jsx              # Marque selection view (models catalog for chosen brand)
│   │   ├── BikeModel.jsx                # Compatible spare parts grid for specific motorcycle model
│   │   ├── OrderTracking.jsx            # Customer order lookup and status tracking portal
│   │   └── admin/                       # Dedicated Admin Backoffice Portal
│   │       ├── AdminLayout.jsx          # Protected admin navigation shell and sidebar
│   │       ├── AdminProtectedRoute.jsx  # Client-side 2FA/JWT route guard
│   │       ├── AdminLoginPage.jsx       # Step 1: Admin email + password verification
│   │       ├── AdminOtpPage.jsx         # Step 2: Admin 6-digit OTP verification
│   │       ├── AdminOverview.jsx        # Live KPI metrics, sales totals, recent transactions
│   │       ├── AdminProducts.jsx        # Product catalog list, filter, edit & delete actions
│   │       ├── AdminProductForm.jsx     # Add / Edit product modal dialog
│   │       ├── AdminInventory.jsx       # Stock level auditor, low-stock alerts, manual adjustments
│   │       ├── AdminOrders.jsx          # Multi-stage order fulfillment pipeline manager
│   │       ├── AdminUsers.jsx           # Customer registry, role & status manager
│   │       ├── AdminCategories.jsx      # Spare parts categories taxonomy manager
│   │       ├── AdminFitment.jsx         # Motorcycle marque and model compatibility editor
│   │       ├── AdminReports.jsx         # Financial summaries, sales volume, AOV reporting
│   │       ├── AdminAnalytics.jsx       # Visual order breakdown & payment distribution
│   │       ├── AdminLiveUsers.jsx       # Real-time storefront visitor activity monitor
│   │       ├── AdminSettings.jsx        # Store profile, maintenance toggle, operational configuration
│   │       ├── admin-auth.css           # Styling for Admin Login & 2FA portal
│   │       └── admin-dashboard.css      # Styling for Admin dashboard tables, cards, and sidebars
│   │
│   ├── data/                            # Static Frontend Data & Lookups
│   │   └── bikeData.js                  # Master dataset of 19 brands, 190+ models, search parser
│   │
│   ├── lib/                             # API Client Library
│   │   └── api.js                       # Frontend HTTP fetch wrapper with auth header injection
│   │
│   ├── services/                        # Client-side Business Logic
│   │   └── api.js                       # Supplementary API helpers
│   │
│   └── assets/                          # Bundled images and media
│
└── backend/                             # Express REST API Server
    ├── package.json                     # Backend dependencies (express, prisma, zod, helmet, jwt)
    ├── .env.example                     # Environment template for backend runtime configuration
    ├── README.md                        # Backend setup notes
    │
    ├── prisma/                          # Database Schema & Migrations
    │   ├── schema.prisma                # PostgreSQL relational database schema (14 models)
    │   └── seed.js                      # Database seeder with initial products and bike marques
    │
    ├── tests/                           # Backend Test Suite
    │   └── api.test.js                  # End-to-end integration tests for all API endpoints
    │
    └── src/                             # Backend Application Code
        ├── server.js                    # HTTP server bootstrap listening on PORT
        ├── app.js                       # Express app setup, rate-limiting tiers, route mounts, health check
        │
        ├── config/                      # Configuration
        │   └── environment.js           # Environment validation, defaults, and secrets parsing
        │
        ├── data/                        # Persistence & In-Memory Stores
        │   ├── store.js                 # Memory maps for products, users, carts, orders, OTPs
        │   └── prisma.js                # Lazy loader and connection tester for Prisma client
        │
        ├── middleware/                  # Express Middleware
        │   ├── auth.js                  # JWT verification, requireCustomer, requireAdmin guards
        │   └── error.js                 # 404 handler and central JSON error responder
        │
        ├── routes/                      # Route Handlers
        │   ├── products.routes.js       # Customer product listings, search & reviews
        │   ├── auth.routes.js           # Customer phone/email OTP, password register/login
        │   ├── cart.routes.js           # Customer shopping cart operations
        │   ├── orders.routes.js         # Customer checkout, payments & order history
        │   ├── wishlist.routes.js       # Customer wishlist toggle and retrieval
        │   ├── addresses.routes.js      # Customer delivery address CRUD
        │   ├── profile.routes.js        # Customer account profile read/update
        │   ├── reviews.routes.js        # Verified customer product ratings & reviews
        │   ├── admin-auth.routes.js     # Two-factor admin login, OTP challenge, session validation
        │   └── admin.routes.js          # Complete protected admin backoffice management routes
        │
        └── services/                    # Business Logic Layer
            ├── auth.service.js          # Password hashing, OTP generation/validation, token issuance
            ├── cart.service.js          # Cart item calculation, subtotal, tax & stock availability
            ├── db.service.js            # Transparent abstraction layer routing between PostgreSQL & memory
            └── email.service.js         # Email dispatcher for admin 2FA verification codes
```

---

## 4. Database Schema & Data Models (Prisma Relational Architecture)

The schema is defined in `backend/prisma/schema.prisma` targeting PostgreSQL. It features 14 models, strict foreign key constraints, cascading deletions, and database indexes for high-throughput queries.

### 4.1 Enums

```prisma
enum UserRole {
  CUSTOMER
  ADMIN
}

enum IdentityProvider {
  PHONE
  GOOGLE
}

enum OrderStatus {
  PAYMENT_PENDING
  PAID
  CONFIRMED
  PROCESSING
  SHIPPED
  DELIVERED
  CANCELLED
  REFUNDED
}
```

### 4.2 Entity Relationship Breakdown

```mermaid
erDiagram
    User ||--o{ UserIdentity : has
    User ||--o{ RefreshToken : issues
    User ||--o{ Address : maintains
    User ||--o| Cart : owns
    User ||--o| Wishlist : owns
    User ||--o{ Order : places
    User ||--o{ Review : writes

    Category ||--o{ Product : categorizes
    Product ||--o{ ProductImage : displays
    Product ||--o{ CartItem : contains
    Product ||--o{ OrderItem : sold_as
    Product ||--o{ WishlistItem : saved_as
    Product ||--o{ Review : reviewed_in

    Cart ||--o{ CartItem : holds
    Wishlist ||--o{ WishlistItem : stores

    Order ||--o{ OrderItem : includes
    Order ||--o| Address : delivers_to
    Order ||--o| Payment : settled_by

    BikeBrand ||--o{ BikeModel : manufactures
```

### 4.3 Detailed Model Specifications

#### 1. `User`
- `id` (String, PK, `@default(cuid())`): Unique user identifier.
- `email` (String?, Unique): Customer or administrator email address.
- `phone` (String?, Unique): Verified phone number.
- `name` (String?): User's full name.
- `passwordHash` (String?): Scrypt-salted password hash for password-authenticated accounts.
- `role` (UserRole, Default: `CUSTOMER`): Access level (`CUSTOMER` or `ADMIN`).
- `createdAt`, `updatedAt` (DateTime): Timestamps.
- Indexes: `[role]`, `[createdAt]`.

#### 2. `UserIdentity`
- `id` (String, PK, `@default(cuid())`)
- `provider` (IdentityProvider: `PHONE` | `GOOGLE`)
- `providerAccountId` (String)
- `userId` (String, FK to `User.id`, `onDelete: Cascade`)
- Unique constraint: `@@unique([provider, providerAccountId])`.

#### 3. `RefreshToken`
- `id` (String, PK, `@default(cuid())`)
- `tokenHash` (String, Unique): SHA-256 hash of the 48-byte URL-safe base64 token.
- `expiresAt` (DateTime): 30-day token lifetime.
- `revokedAt` (DateTime?): Revocation timestamp for session termination.
- `userId` (String, FK to `User.id`, `onDelete: Cascade`)
- Indexes: `[userId]`, `[expiresAt]`.

#### 4. `OtpChallenge`
- `id` (String, PK, `@default(cuid())`)
- `identity` (String, Unique): Target phone number or email address (e.g. `admin:admin@motodc.co`).
- `codeHash` (String): SHA-256 hash of the 6-digit OTP code.
- `attempts` (Int, Default: `0`): Failed attempt counter (max 3 before invalidation).
- `expiresAt` (DateTime): Expiration timestamp (5–10 minutes).
- Indexes: `[identity]`, `[expiresAt]`.

#### 5. `Address`
- `id` (String, PK, `@default(cuid())`)
- `label` (String?): e.g. "Home", "Workshop", "Office".
- `line1` (String): Street address.
- `line2` (String?): Apartment, suite, unit.
- `city` (String): Delivery city.
- `state` (String): Delivery state.
- `postalCode` (String): 5 or 6-digit postal PIN code.
- `country` (String, Default: `"IN"`): ISO country code.
- `userId` (String, FK to `User.id`, `onDelete: Cascade`)
- Index: `[userId]`.

#### 6. `Product`
- `id` (String, PK, `@default(cuid())`)
- `slug` (String, Unique): URL-friendly unique identifier.
- `name` (String): Commercial product title.
- `brand` (String): Manufacturer brand (e.g., "Brembo Racing", "Motul", "K&N").
- `description` (String?): Detailed specifications, fitment notes, technical specs.
- `price` (Int): Price in lowest currency unit (INR ₹).
- `currency` (String, Default: `"INR"`)
- `stock` (Int, Default: `0`): Quantity on hand. Triggers `low_stock` alert when `<= 5`.
- `image` (String?): Primary product image filename or URL.
- `tag` (String?): Badges such as "Best seller", "Race Spec", "Emergency essential".
- `isDeleted` (Boolean, Default: `false`): Soft-delete flag preserving order integrity.
- `deletedAt` (DateTime?)
- `categoryId` (String?, FK to `Category.id`)
- Indexes: `[isDeleted]`, `[categoryId, isDeleted]`, `[createdAt]`, `[price]`.

#### 7. `ProductImage`
- `id` (String, PK, `@default(cuid())`)
- `url` (String): Image asset location.
- `alt` (String?): Accessibility description.
- `productId` (String, FK to `Product.id`, `onDelete: Cascade`)
- Index: `[productId]`.

#### 8. `Category`
- `id` (String, PK, `@default(cuid())`)
- `name` (String, Unique): Display name (e.g. "Brake Pads", "Air Filters", "Exhaust").
- `slug` (String, Unique): URL category key.

#### 9. `BikeBrand` & `BikeModel`
- `BikeBrand`: `id`, `name` (Unique), `createdAt`.
- `BikeModel`: `id`, `name`, `brandId` (FK to `BikeBrand.id`, `onDelete: Cascade`).
- Unique constraint: `@@unique([brandId, name])`.

#### 10. `Cart` & `CartItem`
- `Cart`: `id`, `userId` (Unique, FK to `User.id`, `onDelete: Cascade`), `updatedAt`.
- `CartItem`: `id`, `quantity` (Int), `cartId` (FK to `Cart.id`, `onDelete: Cascade`), `productId` (FK to `Product.id`).
- Unique constraint: `@@unique([cartId, productId])`.

#### 11. `Order` & `OrderItem`
- `Order`:
  - `id` (String, PK, `@default(cuid())`)
  - `number` (String, Unique): Customer tracking reference (e.g. `MDC9E2F80B1`).
  - `status` (OrderStatus, Default: `PAYMENT_PENDING`): Lifecycle stage.
  - `subtotal` (Int), `tax` (Int), `shipping` (Int), `total` (Int).
  - `currency` (String, Default: `"INR"`).
  - `userId` (String, FK to `User.id`).
  - `addressId` (String?, FK to `Address.id`).
  - Denormalized shipping snapshot: `shippingName`, `shippingAddressLine1`, `shippingAddressLine2`, `shippingCity`, `shippingState`, `shippingPostalCode`, `shippingCountry`, `shippingPhone`.
  - Indexes: `[userId]`, `[userId, status]`, `[status]`, `[createdAt]`.
- `OrderItem`:
  - `id` (String, PK)
  - `quantity` (Int)
  - `unitPrice` (Int): Historical price locked at time of checkout.
  - `orderId` (String, FK to `Order.id`, `onDelete: Cascade`)
  - `productId` (String, FK to `Product.id`)
  - Indexes: `[orderId]`, `[productId]`, `[productId, orderId]`.

#### 12. `Payment`
- `id` (String, PK, `@default(cuid())`)
- `provider` (String): e.g. "COD", "UPI", "RAZORPAY", "CARD".
- `providerOrderId` (String?, Unique)
- `providerPaymentId` (String?, Unique)
- `amount` (Int), `currency` (String), `status` (String: `COMPLETED`, `PENDING`, `FAILED`).
- `orderId` (String, Unique, FK to `Order.id`, `onDelete: Cascade`).
- Index: `[status]`.

#### 13. `Review`
- `id` (String, PK, `@default(cuid())`)
- `rating` (Int, 1 to 5 stars).
- `body` (String?, max 1000 chars).
- `approved` (Boolean, Default: `false`): Moderation flag.
- `userId` (String, FK to `User.id`, `onDelete: Cascade`).
- `productId` (String, FK to `Product.id`, `onDelete: Cascade`).
- Constraints: Only verified buyers who ordered the product can review; unique review per user-product pair `@@unique([userId, productId])`.
- Indexes: `[productId]`, `[userId]`, `[approved, productId]`.

#### 14. `Coupon`
- `id` (String, PK, `@default(cuid())`)
- `code` (String, Unique): e.g. "MOTOFIRST", "TRACKDAY15".
- `discountType` (String: `PERCENT` | `FIXED`).
- `discountValue` (Int).
- `active` (Boolean, Default: `true`).
- `expiresAt` (DateTime?).
- Index: `[active, expiresAt]`.

---

## 5. Comprehensive REST API Reference

Base Server URL: `http://localhost:5000`  
Standard Response Format:
```json
{
  "success": true,
  "data": { ... }
}
```
Error Response Format:
```json
{
  "success": false,
  "error": {
    "code": "ERROR_CODE",
    "message": "Human readable error message"
  }
}
```

### 5.1 System & Health Check

| Method | Endpoint | Description | Auth Required | Rate Limit |
|---|---|---|---|---|
| `GET` | `/health` | Deep health inspection. Pings PostgreSQL via `SELECT 1` and returns latency, memory uptime, and environment. | None | 120 / min |

Sample Response:
```json
{
  "success": true,
  "data": {
    "service": "moto-dc-api",
    "status": "ok",
    "environment": "development",
    "uptime": 1420,
    "db": { "status": "not_configured", "latencyMs": null },
    "timestamp": "2026-10-20T09:49:28.000Z"
  }
}
```

---

### 5.2 Customer Authentication Endpoints (`/api/v1/auth`)

| Method | Endpoint | Request Body | Description |
|---|---|---|---|
| `POST` | `/api/v1/auth/otp/request` | `{ "phone": "+919876543210" }` | Initiates 6-digit phone OTP challenge. Returns `debugCode` in dev. |
| `POST` | `/api/v1/auth/otp/verify` | `{ "phone": "+919876543210", "code": "123456" }` | Verifies code and issues JWT access token + refresh token. |
| `POST` | `/api/v1/auth/email-otp/request` | `{ "email": "rider@motodc.co" }` | Initiates 6-digit email OTP challenge. |
| `POST` | `/api/v1/auth/email-otp/verify` | `{ "email": "rider@motodc.co", "code": "123456" }` | Verifies code and issues tokens. |
| `POST` | `/api/v1/auth/register` | `{ "name": "Alex", "email": "alex@moto.co", "password": "Password123" }` | Password registration with strict complexity check. |
| `POST` | `/api/v1/auth/login` | `{ "email": "alex@moto.co", "password": "Password123" }` | Password login returning JWT tokens. |
| `POST` | `/api/v1/auth/refresh` | `{ "refreshToken": "..." }` | Rotates and issues a new access token. |
| `POST` | `/api/v1/auth/logout` | `{ "refreshToken": "..." }` | Revokes the current refresh token. |

---

### 5.3 Customer Products & Fitment Catalog (`/api/v1/products`)

| Method | Endpoint | Query Parameters | Description |
|---|---|---|---|
| `GET` | `/api/v1/products` | `category`, `company`, `model`, `search`, `page`, `limit` | Paginated product search with fitment matching. |
| `GET` | `/api/v1/products/:id` | None | Returns single product details, specs, and stock. |
| `GET` | `/api/v1/products/:id/reviews`| `page`, `limit` | Returns approved public reviews for the product. |

---

### 5.4 Customer Garage (Cart) Operations (`/api/v1/cart`)

*Protected by `requireCustomer` (or demo session).*

| Method | Endpoint | Request Body | Description |
|---|---|---|---|
| `GET` | `/api/v1/cart` | None | Calculates cart items, quantities, subtotal, tax, and stock status. |
| `POST` | `/api/v1/cart/items` | `{ "productId": "prod_apex-carbon", "quantity": 1 }` | Adds an item with atomic stock availability check. |
| `PATCH`| `/api/v1/cart/items/:productId` | `{ "quantity": 2 }` | Updates item quantity (min 1, max 20). |
| `DELETE`| `/api/v1/cart/items/:productId` | None | Removes a specific item from the garage. |
| `DELETE`| `/api/v1/cart` | None | Clears the customer's entire garage. |

---

### 5.5 Customer Wishlist (`/api/v1/wishlist`)

*Protected by `requireCustomer`.*

| Method | Endpoint | Description |
|---|---|---|
| `GET` | `/api/v1/wishlist` | Returns all products currently saved in customer's wishlist. |
| `POST` | `/api/v1/wishlist/:productId` | Toggles item in/out of the user's wishlist. |
| `DELETE` | `/api/v1/wishlist/:productId` | Explicitly removes product from wishlist. |

---

### 5.6 Customer Orders & Checkout (`/api/v1/orders`)

*Protected by `requireCustomer`.*

| Method | Endpoint | Request Body | Description |
|---|---|---|---|
| `POST` | `/api/v1/orders` | `{ "addressId": "address_123", ... }` | Creates order from cart. Executes atomic stock validation and deduction. |
| `POST` | `/api/v1/orders/:id/pay` | `{ "method": "UPI" }` (`COD`, `UPI`, `CARD`, `NET_BANKING`) | Simulates payment settlement; transitions status to `PAID` or `CONFIRMED`. |
| `GET` | `/api/v1/orders/my-orders` | `page`, `limit` | Returns logged-in user's purchase history. |
| `GET` | `/api/v1/orders/:id` | None | Returns specific order details, tracking items, and delivery address. |

---

### 5.7 Customer Addresses (`/api/v1/addresses`)

*Protected by `requireCustomer`.*

| Method | Endpoint | Request Body | Description |
|---|---|---|---|
| `GET` | `/api/v1/addresses` | None | Lists all saved addresses for the authenticated customer. |
| `POST` | `/api/v1/addresses` | `{ "label": "Home", "line1": "42 Race Track Rd", "city": "Bengaluru", "state": "KA", "postalCode": "560001", "country": "IN" }` | Adds a new delivery address. |
| `GET` | `/api/v1/addresses/:id` | None | Returns a single address owned by the user. |
| `DELETE`| `/api/v1/addresses/:id` | None | Deletes a user's address. |

---

### 5.8 Customer Profile (`/api/v1/profile`)

*Protected by `requireCustomer`.*

| Method | Endpoint | Request Body | Description |
|---|---|---|---|
| `GET` | `/api/v1/profile` | None | Returns customer profile (name, email, phone, role, createdAt). |
| `PUT` | `/api/v1/profile` | `{ "name": "Rider Name" }` | Updates profile metadata. |

---

### 5.9 Customer Verified Reviews (`/api/v1/reviews`)

*Protected by `requireCustomer`.*

| Method | Endpoint | Request Body | Description |
|---|---|---|---|
| `GET` | `/api/v1/reviews/mine` | None | Lists all reviews submitted by the authenticated customer. |
| `GET` | `/api/v1/reviews/product/:productId` | None | Fetches all approved reviews for the target product. |
| `POST` | `/api/v1/reviews` | `{ "productId": "prod_1", "rating": 5, "body": "Fits Duke 390 perfectly." }` | Submits a review. Requires verified purchase history for that SKU. |
| `PUT` | `/api/v1/reviews/:id` | `{ "rating": 4, "body": "Updated comment" }` | Updates customer's own review. |
| `DELETE`| `/api/v1/reviews/:id` | None | Deletes customer's review. |

---

### 5.10 Dedicated Admin Authentication (2FA) (`/api/admin/auth`)

Mounted at both `/api/admin/auth` and `/api/v1/admin/auth`. Subject to strict rate limits (5 failed logins per 15 min; 10 OTP attempts per 5 min).

| Method | Endpoint | Request Body | Description |
|---|---|---|---|
| `POST` | `/api/admin/auth/login` | `{ "email": "admin@motodc.co", "password": "Admin@MotoDC2026!" }` | Step 1: Validates credentials, creates OTP challenge, and sends email. OTP is never exposed in response. |
| `POST` | `/api/admin/auth/verify-otp` | `{ "email": "admin@motodc.co", "otp": "123456" }` | Step 2: Validates single-use 6-digit OTP and issues signed Admin JWT token (`role: "ADMIN"`). |
| `POST` | `/api/admin/auth/resend-otp` | `{ "email": "admin@motodc.co" }` | Resends a fresh OTP challenge (limited to 3 per 10 min). |
| `POST` | `/api/admin/auth/logout` | `{ "refreshToken": "..." }` | Terminates administrative session. |
| `GET` | `/api/admin/auth/me` | None (Requires `Bearer <Admin-Token>`) | Verifies admin JWT and returns administrator metadata. |

---

### 5.11 Admin Backoffice Operations (`/api/v1/admin`)

*Strictly requires `Authorization: Bearer <Admin-JWT>` with `role: "ADMIN"` or `"SUPER_ADMIN"`.*  
*All responses include security headers: `X-Robots-Tag: noindex, nofollow`, `Cache-Control: no-store, private`.*

| Method | Endpoint | Request Payload / Params | Description |
|---|---|---|---|
| `GET` | `/api/v1/admin/dashboard` | None | Master KPI overview: total customers, inventory valuation, today's sales, pending orders, low-stock count. |
| `GET` | `/api/v1/admin/products` | `page`, `limit`, `search`, `category` | Complete product catalog including stock counts and status. |
| `POST` | `/api/v1/admin/products` | `{ "name": "...", "brand": "...", "price": 1999, "stock": 25, "category": "brake-pads", "compatibleBikes": [...] }` | Creates a new catalog item. |
| `PUT` | `/api/v1/admin/products/:id` | Product fields | Updates product specifications, price, or description. |
| `PATCH`| `/api/v1/admin/products/:id/stock` | `{ "stock": 45 }` | Quick-adjust stock level. |
| `PATCH`| `/api/v1/admin/products/:id/status`| `{ "status": "ACTIVE" }` (`ACTIVE`, `INACTIVE`, `DRAFT`) | Sets product operational state. |
| `DELETE`| `/api/v1/admin/products/:id` | None | Soft-deletes product (`isDeleted: true`), preserving historical orders. |
| `GET` | `/api/v1/admin/inventory` | None | Full stock inventory breakdown: healthy vs low stock (<= 5) vs out of stock, and total valuation. |
| `POST` | `/api/v1/admin/inventory/adjust` | `{ "productId": "...", "newStock": 10, "reason": "Restocked" }` | Audited inventory adjustment log. |
| `GET` | `/api/v1/admin/customers` | `page`, `limit` | Registered customer directory, registration date, and order history count. |
| `PATCH`| `/api/v1/admin/customers/:id/status` | `{ "status": "SUSPENDED" }` (`ACTIVE`, `SUSPENDED`, `INACTIVE`) | Admin account suspension. |
| `PATCH`| `/api/v1/admin/customers/:id/role` | `{ "role": "ADMIN" }` (`CUSTOMER`, `ADMIN`, `SUPER_ADMIN`) | Elevates or demotes user privileges. |
| `GET` | `/api/v1/admin/orders` | `page`, `limit` | Lists all customer orders across the platform. |
| `PUT` | `/api/v1/admin/orders/:id/status` | `{ "status": "SHIPPED" }` | Transitions fulfillment stage (`CONFIRMED`, `PROCESSING`, `SHIPPED`, `DELIVERED`, `CANCELLED`). |
| `POST` | `/api/v1/admin/orders/:id/refund` | `{ "reason": "Customer cancellation" }` | Marks order as `REFUNDED`. |
| `GET` | `/api/v1/admin/fitment` | None | Returns complete motorcycle marque and model fitment hierarchy. |
| `GET` | `/api/v1/admin/brands` | None | Lists all supported motorcycle brands. |
| `GET` | `/api/v1/admin/analytics` | None | Financial overview: total sales volume, order counts by status. |
| `GET` | `/api/v1/admin/reports` | None | Financial reporting: sales volume, total orders, Average Order Value (AOV). |
| `GET` | `/api/v1/admin/payments` | None | Lists recorded transactions. |
| `GET` | `/api/v1/admin/payment-methods` | None | Lists payment gateways (COD, UPI, Card, Net Banking). |
| `POST` | `/api/v1/admin/payment-methods` | `{ "name": "Razorpay UPI", "type": "UPI", "enabled": true }` | Configures new payment gateway. |
| `PATCH`| `/api/v1/admin/payment-methods/:id/toggle` | None | Enables/disables a payment method. |
| `GET` | `/api/v1/admin/reviews` | None | Fetches all customer reviews for administrative moderation. |
| `GET` | `/api/v1/admin/coupons` | None | Lists promotional discount codes. |
| `POST` | `/api/v1/admin/coupons` | `{ "code": "SUPERBIKE20", "discountType": "PERCENT", "discountValue": 20 }` | Issues a new promotional coupon. |
| `GET` | `/api/v1/admin/settings` | None | Returns store profile, operational mode, and security posture. |
| `PUT` | `/api/v1/admin/settings` | Store configuration object | Updates store settings. |

---

## 6. Frontend Architecture, Routing & Views

The frontend is bootstrapped in `src/main.jsx` with `BrowserRouter` and `ErrorBoundary`. Route switching is orchestrated in `src/App.jsx`.

### 6.1 Route Map

```text
/                                   -> Home (Cinematic Storefront)
├── #find-parts                     -> Fitment Configurator (19 Marques)
├── #shop-parts                     -> Performance Catalog & Filter Grid
├── #collections                    -> Discipline Collections (Air Filters, Brakes, Exhaust)
└── #store                          -> Physical Workshop & Showroom
/collections/:category              -> Dedicated Category Collection View (Collection.jsx)
/bikes/:company                     -> Marque Model Directory (BikeCompany.jsx)
/bikes/:company/:model              -> Model-Specific Compatible Spares (BikeModel.jsx)
/admin/login                        -> Admin Password Authentication (AdminLoginPage.jsx)
/admin/verify-otp                   -> Admin 2FA Verification (AdminOtpPage.jsx)
/admin/dashboard                    -> Master Backoffice Overview (AdminOverview.jsx)
/admin/products                     -> Product Management Catalog (AdminProducts.jsx)
/admin/products/new                 -> Product Creator Modal
/admin/orders                       -> Order Fulfillment Pipeline (AdminOrders.jsx)
/admin/customers                    -> Customer Registry & Permissions (AdminUsers.jsx)
/admin/inventory                    -> Stock Auditor & Low Stock Alerter (AdminInventory.jsx)
/admin/categories                   -> Taxonomy Manager (AdminCategories.jsx)
/admin/fitment                      -> Marque & Model Fitment Matrix (AdminFitment.jsx)
/admin/reports                      -> Financial & AOV Reports (AdminReports.jsx)
/admin/analytics                    -> Visual Sales Trends (AdminReports.jsx)
/admin/live-users                   -> Real-Time Visitor Activity Monitor (AdminLiveUsers.jsx)
/admin/settings                     -> Operational Settings (AdminSettings.jsx)
```

### 6.2 Key Frontend Components & Features

1. **`CinematicHeader.jsx`**:
   - Fixed top navbar with brand wordmark, quick anchor links, and predictive search input with debounce.
   - Interactive badge counters for Wishlist and Garage.
   - Account trigger opening the OTP login modal or displaying the authenticated rider's name.
   - Sub-navigation ribbon for 1-click filtering by category: All Spares, Air Filters, Brake Pads, Chain & Sprocket, Engine Parts, Lighting, Suspension, Accessories.

2. **`CinematicHero.jsx`**:
   - High-impact editorial carousel highlighting race-proven exhausts, forged pistons, and touring fog lamps.
   - Micro-animations, slide indicators, and instant shortcuts to `#find-parts` and `#collections`.

3. **Fitment Configurator ("Find Parts For Your Bike")**:
   - Quick visual selector featuring 19 motorcycle marque cards with live search filtering.
   - Secondary 4-tier dropdown form: (1) Marque -> (2) Model -> (3) Year/Variant -> (4) Component category.
   - Submitting the form automatically scrolls to and filters the product collection with 100% verified compatible parts.

4. **Garage Drawer (Cart)**:
   - Slide-out right sidebar accessible from any page.
   - Displays real-time item counts, unit prices, quantity controls, and total cost calculation.
   - One-click checkout: unauthenticated riders are prompted with the OTP modal; authenticated riders open the Encrypted Checkout Payment Protocol.

5. **Encrypted Checkout Modal**:
   - Select payment protocol: UPI / QR Code, Credit/Debit Card, Net Banking, or Cash on Delivery.
   - Confirms order with atomic stock reservation and redirects customer to order confirmation.

6. **Customer Verified Review System**:
   - 5-star interactive rating and text review form.
   - Server-enforced verification: prevents spam reviews by requiring the customer to have an active or delivered order containing that SKU.

7. **Floating Master Mechanic WhatsApp Action**:
   - Direct link to `+91 86673 30747` pre-filled with part and fitment inquiries for real-time workshop assistance.

---

## 7. Bike Fitment Engine & Marque Catalog

The bike compatibility engine is maintained across `src/data/bikeData.js`, `backend/src/data/store.js`, and `schema.prisma`.

### 7.1 The 19 Supported Motorcycle Marques
1. **Hero**: Splendor Plus, Xpulse 200 4V, Xtreme 125R, Glamour, HF Deluxe, Karizma XMR, Super Splendor, Passion Pro, Xtreme 160R, Mavrick 440.
2. **Honda**: Shine, CB350, CB200X, Unicorn, Hornet 2.0, Activa 6G, CBR650R, SP 125, Transalp 750, Africa Twin.
3. **TVS**: Apache RTR 160 4V, Apache RTR 200 4V, Apache RR 310, Raider 125, Ronin 225, NTORQ 125, Jupiter 125, Star City Plus, Sport, Radeon.
4. **Bajaj**: Pulsar NS200, Pulsar N250, Dominar 400, Dominar 250, Pulsar 150, Platina 110, Avenger 220, Pulsar RS200, Pulsar 125, Chetak Electric.
5. **Royal Enfield**: Classic 350, Hunter 350, Meteor 350, Himalayan 450, Interceptor 650, Continental GT 650, Bullet 350, Super Meteor 650, Shotgun 650, Guerrilla 450.
6. **Yamaha**: R15 V4, MT-15 V2, FZ-S FI, FZ-X, Aerox 155, RayZR 125, R3, MT-03, Fascino 125, Tenere 700.
7. **KTM**: Duke 390, Duke 250, Duke 200, RC 390, RC 200, Adventure 390, Adventure 250, Duke 125, RC 125, 890 Adventure R.
8. **Suzuki**: Gixxer SF 250, Gixxer 150, V-Strom SX 250, Access 125, Burgman Street 125, Hayabusa, Katana, Avenis 125, V-Strom 800DE, GSX-8S.
9. **Kawasaki**: Ninja 300, Ninja 400, Ninja 650, Z650, Z900, ZX-10R, Versys 650, Vulcan S, Eliminator, Ninja 500.
10. **BMW Motorrad**: G 310 R, G 310 GS, G 310 RR, S 1000 RR, R 1250 GS, F 900 XR, R 1300 GS, M 1000 RR, F 850 GS, CE 04.
11. **Triumph**: Speed 400, Scrambler 400 X, Street Triple 765, Tiger 900, Bonneville T100, Bonneville T120, Trident 660, Tiger 1200, Rocket 3, Speed Twin 900.
12. **Ducati**: Panigale V4, Monster, Scrambler 800, Multistrada V4, Streetfighter V2, Diavel V4, Hypermotard 698, DesertX, Panigale V2, SuperSport 950.
13. **Harley-Davidson**: X440, Iron 883, Fat Boy, Pan America 1250, Nightster, Sportster S, Road Glide, Street Glide, Breakout 117, Low Rider ST.
14. **Jawa**: 42, Classic, Perak, 42 Bobber, 350, 42 FJ.
15. **Yezdi**: Roadster, Scrambler, Adventure.
16. **Aprilia**: RS 457, Tuono 660, RS 660, RSV4 Factory, SR 160, Tuareg 660, Storm 125, SXR 160.
17. **Benelli**: TRK 502, Leoncino 500, Imperiale 400, 502C Cruiser, TRK 251, TNT 300, 752S.
18. **Husqvarna**: Svartpilen 401, Vitpilen 250, Svartpilen 250, Norden 901.
19. **Ather**: 450X, 450S, 450 Apex, Rizta.

### 7.2 Compatibility Matching Logic
Each product in `backend/src/data/store.js` or the database stores an array of compatible vehicles:
```javascript
{
  id: 'prod_apex-carbon',
  name: 'Sintered Front Brake Pad Set',
  compatibleBikes: [
    { company: 'Yamaha', model: 'R15 V4' },
    { company: 'KTM', model: 'Duke 390' },
    { company: 'Honda', model: 'Shine' }
  ]
}
```
When a rider selects a brand and model, the fitment filter checks:
```javascript
const matchesFitment = product.compatibleBikes.some(
  (b) => b.company.toLowerCase() === selectedCompany.toLowerCase() &&
         b.model.toLowerCase() === selectedModel.toLowerCase()
)
```
Universal products without specific vehicle locks (e.g. tubeless puncture kits, bar-end mirrors) match all bikes automatically.

---

## 8. Security, Rate Limiting & Access Control Architecture

### 8.1 Password Security
- Passwords are encrypted using Node.js native `crypto.scryptSync` with an individual 16-byte cryptographically secure random salt.
- The stored hash format is `<salt>:<hex-digest>`.
- Verification uses `crypto.timingSafeEqual` to eliminate timing-attack vulnerabilities.

### 8.2 Tiered Rate Limiting Configuration

Configured in `backend/src/app.js` using `express-rate-limit` (automatically bypassed during automated test suites):

| Target Route | Window Duration | Max Requests / IP | Security Objective |
|---|---|---|---|
| `/api/v1/auth/otp` & `/email-otp` | 10 minutes | 5 requests | Prevents SMS / Email toll fraud and spam |
| `/api/v1/auth/verify` & `/login` | 5 minutes | 10 requests | Mitigates brute-force authentication attacks |
| `/api/admin/auth/login` | 15 minutes | 5 requests | Strict defense against admin credential stuffing |
| `/api/admin/auth/verify-otp` | 5 minutes | 10 requests | Guards admin 2FA OTP code against enumeration |
| `/api/admin/auth/resend-otp` | 10 minutes | 3 requests | Throttles admin email OTP resends |
| `/api/v1/orders` (Checkout) | 1 minute | 20 requests | Stops cart-spam bots and inventory denial-of-service |
| `/api/v1/products` (Catalog reads) | 1 minute | 300 requests | Generous limit for smooth browsing and SEO caching |
| All other API routes | 1 minute | 120 requests | General server protection |

### 8.3 Route Protection & Header Defense
- **Admin Isolation**: All `/api/v1/admin/*` and `/api/admin/*` endpoints strictly enforce `requireAdmin`. Unauthenticated requests yield `401 Unauthorized`; non-admin accounts yield `403 Forbidden`.
- **Search Engine Blocking**: Admin routes automatically append `X-Robots-Tag: noindex, nofollow` to prevent search crawlers from indexing management surfaces.
- **Client Caching Guard**: Admin responses include `Cache-Control: no-store, no-cache, must-revalidate, private` to prevent shared browser caches from storing administrative data.
- **Payload Clamping**: JSON body parser is restricted to `100kb` (`express.json({ limit: '100kb' })`) to prevent heap exhaustion attacks.
- **CORS Protection**: In production, requests originating from domains other than `CLIENT_ORIGIN` are rejected.

---

## 9. Environment Variables & Configuration

### 9.1 Backend Environment (`backend/.env`)

```env
# Server execution environment
NODE_ENV=development
PORT=5000

# Client origin for CORS
CLIENT_ORIGIN=http://localhost:5173

# Database configuration
# Set USE_DATABASE=true to enable PostgreSQL via Prisma
USE_DATABASE=false
DATABASE_URL=postgresql://postgres:postgres@localhost:5432/moto_dc?schema=public

# Admin master credentials (for 2FA login)
ADMIN_EMAIL=admin@motodc.co
ADMIN_PASSWORD=Admin@MotoDC2026!

# JWT Token Secrets (use long, cryptographically random strings in production)
JWT_ACCESS_SECRET=moto-dc-dev-access-secret-minimum-32-chars-long-abc123
JWT_REFRESH_SECRET=moto-dc-dev-refresh-secret-minimum-32-chars-long-xyz789

# OTP Lifetime in minutes
OTP_EXPIRE_MINUTES=5

# Optional SMTP Email Configuration for Admin 2FA (console fallback in dev)
# SMTP_HOST=smtp.gmail.com
# SMTP_PORT=587
# SMTP_USER=notifications@motodc.co
# SMTP_PASS=app-specific-password
# SMTP_FROM="Moto DC Security" <security@motodc.co>
```

### 9.2 Frontend Environment (`.env`)

```env
# URL of the backend API
VITE_API_URL=http://localhost:5000
```

---

## 10. Installation, Execution & Development Guide

### 10.1 Prerequisites
- **Node.js**: `v18.0.0` or higher
- **npm**: `v9.0.0` or higher
- *(Optional)* **PostgreSQL**: `v14+` if running with database mode enabled (`USE_DATABASE=true`)

### 10.2 Starting the Backend Server

```powershell
# Navigate to the backend directory
cd backend

# Install dependencies
npm install

# Start Express server with auto-reload (development mode)
npm run dev

# Or start directly with node
npm start
```
The backend starts at `http://localhost:5000`. Test the health endpoint:
```powershell
curl http://localhost:5000/health
```

### 10.3 Starting the Frontend Dev Server

Open a second terminal at the project root:
```powershell
# Install frontend dependencies
npm install

# Launch Vite development server
npm run dev
```
The storefront is available at `http://localhost:5173`.

### 10.4 Administrative Login Walkthrough
1. Navigate to `http://localhost:5173/admin/login` (or click **Account** in the header and select Admin Portal).
2. Enter email: `admin@motodc.co` and password: `Admin@MotoDC2026!`.
3. Click **Proceed to 2FA**.
4. The backend generates a 6-digit OTP and prints it directly in the backend terminal console (e.g. `[ADMIN 2FA] Verification code for admin@motodc.co: 482915`).
5. Enter the 6-digit OTP on `http://localhost:5173/admin/verify-otp`.
6. Upon verification, the app stores the Admin JWT in `localStorage` and redirects to the Admin Dashboard (`http://localhost:5173/admin/dashboard`).

---

## 11. Testing & Automated Verification

### 11.1 Running the Backend API Test Suite
The backend contains an automated integration test suite in `backend/tests/api.test.js` validating authentication, cart operations, stock checking, order placement, and product endpoints:

```powershell
cd backend
npm test
```

### 11.2 Running the Admin Security Audit Script
The repository includes a standalone automated security auditor in `scratch/test_admin_security.cjs` that tests route isolation, authentication enforcement, and header defenses:

```powershell
# With backend running on port 5000:
node scratch/test_admin_security.cjs
```

**Audit assertions tested:**
1. `GET /api/v1/admin/dashboard` without token returns `401 Unauthorized` with `X-Robots-Tag: noindex`.
2. `POST /api/v1/admin/products` without token returns `401 Unauthorized`.
3. Requesting admin endpoints with a customer token returns `403 Forbidden`.
4. Admin login with invalid password returns `401 Unauthorized`.
5. Admin login with correct password returns `200 OK` and does NOT leak the OTP in the JSON response.
6. Verifying admin OTP with correct code returns `200 OK` and a valid JWT token.
7. Authenticated requests with Admin JWT to `/api/v1/admin/dashboard` succeed (`200 OK`).

---

## 12. Future Architectural Roadmap

1. **Govt VAHAN Vehicle Registry Integration**: Enable riders to enter their motorcycle license plate number (e.g. `MH 02 EQ 5555`) to auto-detect the exact make, model, displacement, and year for instant 1-click fitment matching.
2. **Production Payment Gateway**: Transition from payment simulation to live Razorpay / Cashfree webhooks with automated status progression from `PAYMENT_PENDING` to `CONFIRMED`.
3. **Automated WhatsApp Notifications**: Integrate WhatsApp Business API to dispatch instant shipping tracking links, order receipts, and workshop service reminders.
4. **Physical Pitshop Appointment Booking**: Add a workshop service module allowing customers to purchase parts and schedule installation slots at the physical Moto DC workshop in one checkout flow.

---
*Document Version: 2.4.0 — Moto DC Engineering Team*
