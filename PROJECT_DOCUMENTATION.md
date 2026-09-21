# Moto DC Project Documentation

Moto DC is a motorcycle parts and accessories storefront with a React/Vite frontend and an Express backend. The application includes a customer storefront, OTP-based authentication, shopping cart and order flows, wishlist support, and an admin control dashboard.

## 1. Project Structure

```text
/
|-- index.html                    Vite HTML entry point
|-- package.json                  Frontend scripts and dependencies
|-- vite.config.js                Vite configuration
|-- README.md                     Basic Vite README
|-- PROJECT_DOCUMENTATION.md      This document
|-- public/                       Public static assets
|-- src/                          React frontend
|   |-- main.jsx                  React bootstrap
|   |-- App.jsx                   Storefront application and client state
|   |-- AdminDashboard.jsx        Admin dashboard page
|   |-- lib/api.js                Shared frontend API helpers
|   |-- assets/                   Product and hero images
|   |-- index.css                 Global styles
|   |-- styles.css                Shared component styles
|   |-- home.css                  Storefront styles
|   |-- bandidos.css              Storefront theme styles
|   |-- App.css                   App-level styles
|   |-- admin.css                 Admin dashboard styles
|   `-- ...
`-- backend/                      Express API
    |-- package.json              Backend scripts and dependencies
    |-- .env.example              Environment variable template
    |-- README.md                 Backend setup notes
    |-- prisma/
    |   |-- schema.prisma         PostgreSQL database schema
    |   `-- seed.js               Prisma seed data
    |-- src/
    |   |-- server.js             HTTP server entry point
    |   |-- app.js                Express middleware and route mounting
    |   |-- config/environment.js Environment validation and defaults
    |   |-- data/store.js          In-memory products, users, carts, orders, etc.
    |   |-- data/prisma.js         Conditional Prisma client loader
    |   |-- middleware/auth.js     JWT and admin authorization
    |   |-- middleware/error.js    Error and 404 handling
    |   |-- routes/                HTTP route modules
    |   |-- services/              Authentication and cart business logic
    |   `-- ...
    `-- tests/api.test.js         Backend API tests
```

## 2. Frontend Pages and Views

The frontend is a single-page React application. It does not use a separate router. The main view is rendered at `/`, and the admin dashboard is rendered at `/admin` after an administrator signs in.

### 2.1 Storefront page (`/`)

Implemented in `src/App.jsx`.

#### Header and navigation

- Moto DC wordmark
- Home, Bikes, Parts, and Visit us navigation
- Search icon placeholder
- Wishlist count
- Account sign-in or sign-out control
- Garage/cart count
- Responsive mobile menu

#### Hero section

- Motorcycle accessories headline
- Hero image gallery
- Trending product panel
- Add-to-garage action
- Link to the product collection

#### Bike fitment finder

Section ID: `find-parts`

The user selects:

- Bike company
- Bike model
- Bike version
- Model year
- Part needed

The form displays a fitment result using the selected values. Fitment data is currently defined in frontend constants in `App.jsx`.

#### Product collection

Section ID: `bikes`

- Loads products from `GET /api/v1/products`
- Falls back to the local product catalog if the API is unavailable
- Displays product cards, category, brand, price, tag, and stock-backed cart actions
- Supports wishlist toggling
- Opens product details in an overlay
- Shows related parts

#### Categories

Section ID: `categories`

Current categories:

- Maintenance
- Ride essentials
- Roadside

The Maintenance category scrolls to the product collection. Other category actions currently display a coming-soon message.

#### Physical store banner

Section ID: `store`

Displays:

- Store location
- Opening hours
- Google Maps directions link
- Customer-facing store message

#### Footer

Includes:

- Moto DC branding
- Contact email
- Social placeholders
- Customer care phone numbers
- Copyright text

### 2.2 Product details overlay

Opened by selecting a product card.

Features:

- Product image and name
- Brand and price
- Product description
- Add-to-garage action
- Related products
- Close button and backdrop dismissal

### 2.3 Authentication overlay

Opened from the Account button.

Supported methods:

- Email OTP
- Phone OTP

Flow:

1. User enters an email address or phone number.
2. Frontend calls the OTP request endpoint.
3. User enters the six-digit code.
4. Backend returns access and refresh tokens.
5. Frontend stores the session in local storage.
6. Administrator accounts are redirected to `/admin`.

In development, the backend returns `debugCode` in the response so the local flow can be tested without an email or SMS provider.

### 2.4 Garage/cart drawer

Opened by the Garage button.

Features:

- Current cart item list
- Remove item action
- Cart total calculation from backend response
- Checkout action
- Empty cart state

Checkout creates an order with `PAYMENT_PENDING` status.

### 2.5 Admin dashboard (`/admin`)

Implemented in `src/AdminDashboard.jsx`.

The page is accessible only when the signed-in account has the `ADMIN` role.

#### Admin sidebar

- Overview
- Inventory
- Orders
- Customers
- Sign out
- Back to storefront through the Moto DC wordmark

#### Dashboard metrics

The dashboard displays live values from the admin API:

- Catalog items
- Registered customers
- Total sales
- Low-stock products

#### Inventory section

- Lists product name, brand, category, price, stock, and stock status
- Marks products with stock of five or fewer as low stock
- Supports adding a product through a modal form

#### Order pipeline

Displays counts grouped into:

- Payment pending
- Processing, including paid, confirmed, processing, and shipped orders
- Delivered

#### Account section

Shows the signed-in administrator identity and role.

#### Payment methods section

- Lists enabled payment methods
- Supports adding UPI, card, net banking, and cash-on-delivery methods

## 3. Frontend State and Storage

`src/App.jsx` manages the main client state:

- `catalog`
- `cart`
- `wishlist`
- `account`
- Authentication modal state
- Product details modal state
- Admin view state
- Bike fitment form state
- Loading, error, and toast messages

Local storage keys:

- `moto-dc-account`
- `moto-dc-access-token`
- `moto-dc-refresh-token`
- `moto-dc-wishlist`

The shared API origin is configured with `VITE_API_URL`. If it is not set, the frontend uses `http://localhost:5000`.

## 4. Backend Structure

### 4.1 Server bootstrap

`backend/src/server.js` starts the Express server using the configured `PORT`.

`backend/src/app.js` configures:

- Helmet security headers
- CORS
- JSON request parsing
- Rate limiting
- Health endpoint
- Versioned API routes
- Error handling

Health check:

```text
GET http://localhost:5000/health
```

### 4.2 Backend route modules

#### Product routes

Base path: `/api/v1/products`

| Method | Path | Purpose |
|---|---|---|
| GET | `/` | List products with optional `category` and `search` filters |
| GET | `/:id` | Get one product |

#### Authentication routes

Base path: `/api/v1/auth`

| Method | Path | Purpose |
|---|---|---|
| POST | `/register` | Register with email and password |
| POST | `/login` | Login with email and password |
| POST | `/otp/request` | Request phone OTP |
| POST | `/otp/verify` | Verify phone OTP |
| POST | `/email-otp/request` | Request email OTP |
| POST | `/email-otp/verify` | Verify email OTP |
| POST | `/refresh` | Rotate a refresh token |
| POST | `/logout` | Revoke a refresh token |

#### Cart routes

Base path: `/api/v1/cart`

| Method | Path | Purpose |
|---|---|---|
| GET | `/` | Get the current cart and totals |
| POST | `/items` | Add or set a product quantity |
| PATCH | `/items/:productId` | Update a product quantity |
| DELETE | `/items/:productId` | Remove one product |
| DELETE | `/` | Clear the cart |

Cart and order routes use authentication in production. In development, `x-demo-user` can be used for local testing.

#### Order routes

Base path: `/api/v1/orders`

| Method | Path | Purpose |
|---|---|---|
| POST | `/` | Create an order from the current cart |
| GET | `/my-orders` | List orders for the current user |

#### Wishlist routes

Base path: `/api/v1/wishlist`

| Method | Path | Purpose |
|---|---|---|
| GET | `/` | List wishlist products |
| POST | `/:productId` | Toggle a product in the wishlist |
| DELETE | `/:productId` | Remove a product from the wishlist |

Wishlist data can use Prisma when database mode is enabled and falls back to memory otherwise.

#### Admin routes

Base path: `/api/v1/admin`

All admin routes require a valid JWT with role `ADMIN`.

| Method | Path | Purpose |
|---|---|---|
| GET | `/dashboard` | Dashboard metrics and recent order data |
| GET | `/products` | List admin products |
| POST | `/products` | Create a product |
| PUT | `/products/:id` | Update a product |
| DELETE | `/products/:id` | Delete a product |
| GET | `/customers` | List customer accounts |
| GET | `/orders` | List all orders |
| PUT | `/orders/:id/status` | Change an order status |
| GET | `/analytics` | Sales, order totals, and status counts |
| GET | `/payments` | List payments |
| GET | `/payment-methods` | List payment methods |
| POST | `/payment-methods` | Add a payment method |
| GET | `/reviews` | List reviews |
| GET | `/coupons` | List coupons |
| POST | `/coupons` | Create a coupon |
| GET | `/settings` | Return store settings |
| GET | `/brands` | List motorcycle brands and models |

The same admin route module is also mounted under `/api/admin` for compatibility.

## 5. Authentication and Authorization

JWT access tokens are issued after successful login or OTP verification.

The token contains:

- User ID
- Email
- Phone
- Role

Roles:

- `CUSTOMER`
- `ADMIN`

The default development admin email is:

```text
admin@motodc.co
```

An email account receives the `ADMIN` role when its email matches `ADMIN_EMAIL` in the backend environment.

## 6. Database Structure

The Prisma schema is in `backend/prisma/schema.prisma` and targets PostgreSQL.

Core models:

- `User`
- `UserIdentity`
- `RefreshToken`
- `Address`
- `Product`
- `Category`
- `ProductImage`
- `Cart`
- `CartItem`
- `Wishlist`
- `WishlistItem`
- `Order`
- `OrderItem`
- `Payment`
- `Review`
- `Coupon`
- `BikeBrand`
- `BikeModel`

Important relationships:

- A user can have one cart and one wishlist.
- A user can have many addresses and orders.
- An order has many order items and can have one payment.
- A product can belong to one category and have many images, reviews, cart items, wishlist items, and order items.
- A bike brand can have many bike models.

### Current database status

The repository contains a complete Prisma schema and a PostgreSQL connection setting, but local development currently defaults to the in-memory data store:

```env
USE_DATABASE=false
```

The following data is currently stored in `backend/src/data/store.js` during normal local development:

- Products
- Users
- Carts
- Orders
- Payments
- Payment methods
- Reviews
- Coupons
- Bike brands
- OTP challenges
- Refresh tokens

This means most data resets when the backend restarts. Prisma is conditionally loaded by `backend/src/data/prisma.js`; currently the wishlist route is the main route with a Prisma persistence path.

## 7. Environment Configuration

Create `backend/.env` from `backend/.env.example`.

Important variables:

```env
NODE_ENV=development
PORT=5000
CLIENT_ORIGIN=http://localhost:5173
DATABASE_URL=postgresql://postgres:postgres@localhost:5432/moto_dc?schema=public
USE_DATABASE=false
ADMIN_EMAIL=admin@motodc.co
JWT_ACCESS_SECRET=replace-with-a-long-random-secret
JWT_REFRESH_SECRET=replace-with-a-different-random-secret
```

Do not commit real database passwords, JWT secrets, payment keys, or webhook secrets.

## 8. Running the Project

### Start the backend

```powershell
cd backend
npm install
npm run dev
```

Backend URL:

```text
http://localhost:5000
```

### Start the frontend

Open a second terminal from the project root:

```powershell
npm install
npm run dev
```

Frontend URL:

```text
http://localhost:5173
```

### Admin login in development

1. Start the backend and frontend.
2. Open the storefront.
3. Click **Account**.
4. Select email login.
5. Enter `admin@motodc.co`.
6. Request the email code.
7. Copy the displayed development `debugCode`.
8. Enter the code and verify.
9. The application redirects to `/admin`.

## 9. Useful Commands

From the project root:

```powershell
npm run dev
npm run build
npm run lint
```

From `backend/`:

```powershell
npm run dev
npm start
npm test
npm run prisma:generate
npm run prisma:validate
npm run prisma:seed
```

## 10. Known Limitations and Next Steps

- The frontend does not use a client-side router; views are selected through application state and browser history.
- Most product, order, customer, and admin data still uses in-memory collections.
- PostgreSQL persistence requires `USE_DATABASE=true`, a running PostgreSQL server, Prisma generation, and migrations.
- The storefront search icon is currently a visual control; product filtering is available in the API but is not fully exposed through a search UI.
- Some category links display a coming-soon message rather than opening a dedicated category page.
- Payment integration is not complete; created orders remain `PAYMENT_PENDING`.
- The backend includes admin endpoints for updates and deletes, but the current dashboard primarily exposes product creation and payment-method creation.
- Product images and some catalog metadata are maintained in frontend assets/constants and are not fully normalized into the backend product records.
