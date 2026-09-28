# 🏍️ MotoDC — Motorcycle Parts & Accessories E-Commerce Platform

A production-grade, full-stack motorcycle parts and accessories platform built with **React**, **Vite**, **Node.js**, **Express**, and **PostgreSQL/Prisma**. Features an interactive customer storefront, dynamic motorcycle fitment finder, responsive shopping garage/cart, order tracking, and a comprehensive real-time Admin Management Portal with analytics and live visitor monitoring.

---

## 🚀 Overview

MotoDC provides riders and motorcycle enthusiasts with an e-commerce platform tailored to bike-specific fitment, genuine OEM and performance aftermarket components, rider protective gear, and styling accessories.

- **Frontend**: React 18, Vite, Vanilla CSS with custom glassmorphism design system, responsive navigation, and interactive animations.
- **Backend**: Express REST API, JWT authentication with OTP verification, WebSocket live metrics, Prisma ORM / PostgreSQL data layer with fallback in-memory store.
- **Admin Suite**: Real-time KPI analytics, inventory management, dynamic order pipeline, live active user monitoring, and customer directory.

---

## 📁 Repository Structure

```text
├── index.html                       # Vite HTML entry point
├── package.json                     # Frontend dependencies & scripts
├── vite.config.js                   # Vite configuration
├── README.md                        # Project documentation
├── PROJECT_DOCUMENTATION.md         # Full architectural specification
├── public/                          # Static brand badges, category banners & assets
├── src/                             # React frontend application
│   ├── main.jsx                     # Application bootstrap
│   ├── App.jsx                      # Storefront, hero, catalog & cart state
│   ├── CinematicHeader.jsx          # Header navigation bar
│   ├── CinematicHero.jsx            # Dynamic hero section
│   ├── AdminDashboard.jsx           # Legacy admin dashboard
│   ├── components/                  # Reusable UI components
│   ├── pages/                       # Storefront and bike routes
│   │   ├── BikeCompany.jsx          # Brand showroom
│   │   ├── BikeModel.jsx            # Model-specific part listings
│   │   ├── Collection.jsx           # Catalog filtering & search
│   │   ├── OrderTracking.jsx        # Customer order tracking
│   │   └── admin/                   # Admin Management Portal
│   │       ├── AdminLayout.jsx      # Admin sidebar & header layout
│   │       ├── AdminProtectedRoute.jsx # Protected route guard
│   │       ├── AdminLoginPage.jsx   # Admin credentials login
│   │       ├── AdminOtpPage.jsx     # OTP two-factor verification
│   │       ├── AdminOverview.jsx    # KPI metrics & quick stats
│   │       ├── AdminAnalytics.jsx   # Revenue & order breakdown
│   │       ├── AdminProducts.jsx    # Inventory table & actions
│   │       ├── AdminProductForm.jsx # Add / edit product modal
│   │       ├── AdminOrders.jsx      # Order pipeline & status updates
│   │       ├── AdminCategories.jsx  # Category management
│   │       ├── AdminUsers.jsx       # Customer database & management
│   │       └── AdminLiveUsers.jsx   # Real-time active visitor monitoring
│   ├── data/bikeData.js             # Bike fitment and specs database
│   ├── lib/                         # Shared API wrappers
│   └── services/                    # Frontend service layers
└── backend/                         # Express API source
    ├── package.json                 # Backend dependencies & scripts
    ├── .env.example                 # Environment variable template
    ├── prisma/                      # Database schema & migrations
    │   ├── schema.prisma            # PostgreSQL schema definition
    │   └── seed.js                  # Initial database seeder
    ├── database/                    # SQL schema & seeds
    └── src/
        ├── server.js                # Server entry point
        ├── app.js                   # Express application setup
        ├── config/                  # Configuration loaders
        ├── controllers/             # REST route controllers
        ├── middleware/              # Auth guard, error handling, rate limiting
        ├── routes/                  # Express route definitions
        ├── services/                # Business logic & background services
        └── sockets/                 # WebSocket real-time handlers
```

---

## ✨ Key Features

### 1. Storefront & Fitment Finder
- Dynamic hero carousel highlighting featured gear and trending performance parts.
- Bike Fitment Selector: Filter catalog by brand (Yamaha, KTM, Royal Enfield, Kawasaki, etc.), model, variant, and category.
- Rich product showcase with instant category filters, stock level indicators, and responsive card layouts.
- Quick product inspection modal with technical specifications and compatibility verification.
- Persistent Wishlist and Garage/Cart stored with instant local state updates.

### 2. Customer Order Tracking
- Dedicated `/orders/track` tracking interface.
- Real-time status progression (`PAYMENT_PENDING` → `CONFIRMED` → `PROCESSING` → `SHIPPED` → `DELIVERED`).

### 3. Admin Management Portal
- **Secure 2FA Flow**: Credentials authentication backed by OTP verification code.
- **Analytics & KPIs**: Total revenue, orders processed, live visitors, catalog count, and low stock warnings.
- **Inventory Management**: Create, edit, and delete products with image upload support, pricing, SKU, and stock count.
- **Order Pipeline**: Track and advance customer orders across fulfillment stages.
- **Live User Monitoring**: Real-time view of active visitors, current pages, and session durations via WebSockets.
- **Customer Directory**: View customer profiles, order history, and contact details.

---

## 🏁 Getting Started

### Prerequisites
- [Node.js](https://nodejs.org/) (v18 or higher recommended)
- [npm](https://www.npmjs.com/)

---

### 1. Backend Setup

1. Open a terminal and navigate to the backend folder:
   ```bash
   cd backend
   ```
2. Install dependencies:
   ```bash
   npm install
   ```
3. Set up the environment file:
   ```bash
   copy .env.example .env
   ```
4. Start the backend server:
   ```bash
   npm run dev
   # Or run directly:
   node src/server.js
   ```
   *The backend will run at `http://localhost:5000`.*

---

### 2. Frontend Setup

1. Open a terminal at the project root:
   ```bash
   npm install
   ```
2. Start the Vite development server:
   ```bash
   npm run dev
   ```
3. Open your browser and navigate to:
   ```text
   http://localhost:5173
   ```

---

## 🔐 Default Admin Credentials (Development Mode)

- **Login URL**: `http://localhost:5173/admin/login`
- **Email**: `admin@motodc.com`
- **Password**: `Admin@MotoDC2026!`
- **Two-Factor OTP**: In development mode, the OTP code is logged directly to the backend console and included in the login API response (`devOtp`).

---

## 📜 License

ISC License. Built for MotoDC.
