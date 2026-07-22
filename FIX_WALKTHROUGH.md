# Snitch Fix Walkthrough

This document explains how to fix the production issues in the current codebase without changing the architecture.


## 2. Google OAuth redirects

### Files
- `Backend/src/controllers/auth.controller.js`
- `Backend/src/routes/auth.routes.js`
- `Backend/src/config/config.js`
- `Backend/src/app.js`

### What to change
1. Replace any hardcoded localhost redirect with `config.FRONTEND_URL`.
2. In the Google callback success path, redirect to `config.FRONTEND_URL`.
3. In the Google callback failure path, redirect to `${config.FRONTEND_URL}/login`.
4. Remove any `http://localhost:5173` references.
5. Read the backend callback URL from config instead of hardcoding it.

### Example behavior
- Success: redirect to `https://snitch-sepia.vercel.app`
- Failure: redirect to `https://snitch-sepia.vercel.app/login`

## 3. Config cleanup

### File
- `Backend/src/config/config.js`

### What to expose
- `MONGO_URI`
- `JWT_SECRET`
- `NODE_ENV`
- `FRONTEND_URL`
- `GOOGLE_CLIENT_ID`
- `GOOGLE_CLIENT_SECRET`
- `IMAGEKIT_PUBLIC_KEY`
- `IMAGEKIT_PRIVATE_KEY`
- `IMAGEKIT_URL_ENDPOINT`
- `RAZORPAY_KEY_ID`
- `RAZORPAY_KEY_SECRET`

### What to avoid
- Do not call `dotenv.config()` in more than one place.
- Do not omit `IMAGEKIT_PUBLIC_KEY` and `IMAGEKIT_URL_ENDPOINT`.

### Suggested shape

```js
export const config = {
    MONGO_URI: process.env.MONGO_URI,
    JWT_SECRET: process.env.JWT_SECRET,
    NODE_ENV: process.env.NODE_ENV || "development",
    FRONTEND_URL: process.env.FRONTEND_URL || "https://snitch-sepia.vercel.app",
    GOOGLE_CLIENT_ID: process.env.GOOGLE_CLIENT_ID,
    GOOGLE_CLIENT_SECRET: process.env.GOOGLE_CLIENT_SECRET,
    IMAGEKIT_PUBLIC_KEY: process.env.IMAGEKIT_PUBLIC_KEY,
    IMAGEKIT_PRIVATE_KEY: process.env.IMAGEKIT_PRIVATE_KEY,
    IMAGEKIT_URL_ENDPOINT: process.env.IMAGEKIT_URL_ENDPOINT,
    RAZORPAY_KEY_ID: process.env.RAZORPAY_KEY_ID,
    RAZORPAY_KEY_SECRET: process.env.RAZORPAY_KEY_SECRET,
}
```

## 4. CORS

### File
- `Backend/src/app.js`

### What to change
1. Allow only `config.FRONTEND_URL`.
2. Set `credentials: true`.
3. Allow methods:
- `GET`
- `POST`
- `PUT`
- `PATCH`
- `DELETE`
- `OPTIONS`

### Why
The frontend sends authenticated requests with cookies. Without credentials enabled, the browser will drop them.

## 5. ImageKit

### File
- `Backend/src/services/storage.service.js`

### What to change
Use all three environment values:
- `publicKey`
- `privateKey`
- `urlEndpoint`

### Why
The ImageKit client is incomplete without the URL endpoint. That can break uploads or generate unusable asset URLs.

## 6. Razorpay

### Backend files
- `Backend/src/services/payment.service.js`
- `Backend/src/controllers/cart.controller.js`

### Frontend files
- `Frontend/src/features/cart/pages/Cart.jsx`

### What to keep
- Frontend should use `import.meta.env.VITE_RAZORPAY_KEY`
- Backend should use `config.RAZORPAY_KEY_ID` and `config.RAZORPAY_KEY_SECRET`

### What to change
1. Never expose the secret key to the frontend.
2. When creating the payment order, persist the payment record before returning the Razorpay order.
3. When verifying payment, do all of the following after signature validation:
   - decrement variant stock
   - clear the cart
   - mark the payment as paid
   - keep the order/payment record persisted

### Recommended order verification flow
1. Find the pending payment by `razorpay.orderId`.
2. Validate signature with `validatePaymentVerification`.
3. If valid, update each purchased variant stock.
4. Delete the user cart.
5. Mark payment as `paid` and store `paymentId` and `signature`.
6. Return success.

## 7. Cart price and variant lookup

### Files
- `Backend/src/controllers/cart.controller.js`
- `Frontend/src/features/cart/pages/Cart.jsx`
- `Frontend/src/features/cart/hook/useCart.js`

### Backend fix
When adding an item to the cart, store the variant price, not the base product price.

Current buggy idea:

```js
price: product.price
```

Correct idea:

```js
price: variant.price || product.price
```

### Variant lookup fix
The frontend helper should return the matching variant only, not the whole array.

Correct behavior:

```js
return product.variants.find(variant => variant?._id?.toString() === variantId?.toString()) || null
```

### Why
The cart total should match the variant actually purchased.

## 8. Product variant creation

### Files
- `Backend/src/controllers/product.controller.js`
- `Backend/src/routes/product.routes.js`
- `Backend/src/validator/product.validator.js`

### What to change
1. Fix the empty-file check.
2. Replace `if (files || files.length != 0)` with a proper length check.
3. Validate:
   - positive price
   - stock is `0` or greater
   - images exist
   - attributes are valid JSON
   - duplicate variant attributes are rejected

### Correct file check

```js
if (files && files.length !== 0) {
```

### Better validation rule
If `attributes` is used to identify a variant, reject duplicates by comparing normalized attribute objects.

## 9. Cart API and selector fix

### Files
- `Frontend/src/features/cart/pages/Cart.jsx`
- `Frontend/src/features/auth/state/auth.slice.js`

### What to change
Use:

```js
const user = useSelector(state => state.auth.user)
```

Do not use `state.user`.

### Why
The Redux store shape stores auth under `auth`, not at the root.

## 10. Auth middleware

### File
- `Backend/src/middlewares/auth.middleware.js`

### What to change
1. Extract the JWT verification into a shared helper.
2. Reuse that helper in both `authenticateUser` and `authenticateSeller`.
3. Return `403` for sellers-only endpoints when the user role is not `seller`.

### Why
This removes duplicated verification logic and keeps auth behavior consistent.

## 11. Error handling and debug logs

### Files
- `Backend/src/controllers/auth.controller.js`
- `Backend/src/controllers/product.controller.js`
- `Backend/src/controllers/cart.controller.js`
- `Frontend/src/features/auth/hook/useAuth.js`
- `Frontend/src/features/cart/hook/useCart.js`
- `Frontend/src/app/App.jsx`
- `Frontend/src/features/products/service/product.api.js`
- `Frontend/src/features/cart/pages/Cart.jsx`
- `Frontend/src/features/products/pages/ProductDetail.jsx`

### What to change
1. Wrap controller logic in `try/catch`.
2. Remove all `console.log` statements.
3. Return meaningful HTTP status codes and messages.
4. Add loading and disabled states in the cart checkout button.

## 12. Files to verify before shipping

- `Backend/package.json`
- `Backend/src/config/config.js`
- `Backend/src/app.js`
- `Backend/src/controllers/auth.controller.js`
- `Backend/src/controllers/cart.controller.js`
- `Backend/src/controllers/product.controller.js`
- `Backend/src/middlewares/auth.middleware.js`
- `Backend/src/services/storage.service.js`
- `Frontend/src/features/cart/pages/Cart.jsx`
- `Frontend/src/features/cart/hook/useCart.js`
- `Frontend/src/features/auth/hook/useAuth.js`
- `Frontend/src/app/App.jsx`

## 13. Quick validation checklist

1. Register and login set the cookie.
2. `getMe` works after refresh.
3. Google login returns to the deployed frontend.
4. Cart price matches the selected variant.
5. Checkout creates a Razorpay order.
6. Payment verification marks the payment paid.
7. Purchased stock decreases.
8. Paid cart is cleared.
9. No localhost redirect remains.
10. No `console.log` remains in app code.
