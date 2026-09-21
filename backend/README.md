# Moto DC Backend

Express API for the Moto DC storefront. The API provides versioned health, products, cart, order, authentication, and wishlist endpoints. Local tests can run without PostgreSQL using the in-memory fallback; configured deployments can use the Prisma PostgreSQL models.

## Run locally

```powershell
cd backend
npm install
Copy-Item .env.example .env
npm run dev
```

The API is available at `http://localhost:5000/api/v1`.

## Endpoints

- `GET /health`
- `GET /api/v1/products`
- `GET /api/v1/products/:id`
- `POST /api/v1/auth/otp/request`
- `POST /api/v1/auth/otp/verify`
- `POST /api/v1/auth/email-otp/request`
- `POST /api/v1/auth/email-otp/verify`
- `POST /api/v1/auth/refresh`
- `POST /api/v1/auth/logout`
- `GET /api/v1/cart`
- `POST /api/v1/cart/items`
- `PATCH /api/v1/cart/items/:productId`
- `DELETE /api/v1/cart/items/:productId`
- `DELETE /api/v1/cart`
- `GET /api/v1/wishlist`
- `POST /api/v1/wishlist/:productId` (toggle)
- `DELETE /api/v1/wishlist/:productId`
- `POST /api/v1/orders`

In development, the cart can use the `x-demo-user` header for local testing; production cart and order requests require a Bearer access token. OTP codes are returned as `debugCode` only outside production so the local flow can be tested without an SMS provider. Razorpay credentials belong only in the backend environment and payment confirmation must be webhook-verified before an order is marked paid.

## PostgreSQL setup

After installing backend dependencies, setting `DATABASE_URL`, and setting `USE_DATABASE=true`, regenerate the Prisma client and apply the schema through a migration:

```powershell
npm install
npm run prisma:generate
npx prisma migrate dev --name add_wishlist
npm run prisma:seed
```

The wishlist route automatically uses PostgreSQL when the generated client includes the `Wishlist` model. Until `prisma generate` is run after schema changes, it falls back to the in-memory store so local API tests remain usable.
