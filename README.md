# CakeMagic website

A simple online cake shop in the style of a food-delivery app: menu by product type, offers row,
filters, a size / eggless / message sheet, a cart bar, checkout, order tracking and customer
accounts (mobile number + OTP login, saved addresses, order history).
React + Vite only. No 3D, no animation libraries.

Once connected, everything on it (products, sizes, prices, product types, offers, delivery fee,
open/closed) comes from the **Cake Magic CRM**, under **Website** in the CRM sidebar. Orders placed
here land in the CRM's **Orders** board as `website` orders. What customers pick for a cake (flavour, type,
category, weight, shape) and its price come from `src/lib/cakeOptions.js`, which must stay the same
as the copies in the CRM's `server/src/lib` and `client/src/lib`.

## Demo mode (the default until the CRM is connected)

Out of the box the site runs on its own, so it can be shown without the CRM:

- The menu is the Cake Magic price list in `src/lib/demoData.js`, with placeholder photos, example
  coupons (BDAYMAGIC, DUO300, BERRY20, FESTIVE) and an example delivery fee (₹49, free above ₹999).
- Login works with any mobile number. No SMS is sent: the code is shown on screen (tap it to fill it in).
- Logins, saved addresses and orders are kept in the visitor's browser only. Nothing reaches the
  bakery, and checkout says so.
- A demo order moves from Order placed to Delivered by itself in about 2½ minutes, so the tracking
  page can be shown. With the CRM, the bakery moves orders along from its Orders board.

### Connecting the CRM

Copy `.env.example` to `.env.local`, set `VITE_USE_CRM=true` and restart `npm run dev`. From then on
the menu, offers, logins and orders come from the CRM and the demo notes disappear.

## How ordering works

1. Anyone can browse and add cakes to the cart.
2. Checkout step 1: log in with the mobile number. A 6-digit code (OTP) is sent by SMS; first-time
   numbers also give their name. (The CRM can switch login off, then checkout asks for name and phone.)
3. Step 2: delivery address (saved addresses are offered; a new one can be saved) or pickup.
4. Step 3: date and a 2-hour time slot. Then **Place order**: pay on delivery or at pickup.
5. The order lands in the CRM as **New**. The customer's tracking page and My account show each
   step the bakery sets: Order placed → Accepted → Preparing → Ready → Delivered.

The shop's address, phone, WhatsApp and map link are in the footer (from CRM › Settings and
Website › Storefront). The logo files are in `public/` (`logo-badge.png`, `logo-wordmark.png`).

## Run it

```bash
npm install
npm run dev       # http://localhost:5173 (or the next free port)
npm run build     # production build in dist/
```

In demo mode nothing else is needed. With `VITE_USE_CRM=true`, start the CRM first (`npm run dev`
in `Sales-CRM`); in development `/api` is forwarded to the CRM API on port 5010 (see `vite.config.js`).

## Deploying

**Demo:** deploy as it is (`npm run build`, or Vercel / Netlify as before). No settings needed.

**With the CRM:**

1. Deploy the CRM somewhere public with HTTPS.
2. Build this site with the CRM's address (on Vercel / Netlify, add both as environment variables):
   `VITE_USE_CRM=true VITE_API_BASE=https://crm.yourdomain.in npm run build`
3. On the CRM server, set `WEBSITE_ORIGINS=https://yourdomain.in,https://www.yourdomain.in` so the
   browser is allowed to call it.

It is a single-page app, so the host must serve `index.html` for unknown paths.
`public/_redirects` (Netlify) and `vercel.json` (Vercel) are included.

## Files

```
src/
  context/StoreContext.jsx   menu from the CRM, cart, coupon, toasts (cart kept in localStorage)
  context/AuthContext.jsx    logged-in customer (login token kept in localStorage)
  components/OtpLogin.jsx    mobile number -> OTP -> name steps, used by the login drawer and checkout
  lib/api.js                 calls to the CRM's /api/public endpoints (or to the demo, below)
  lib/demo.js                demo mode: answers those calls in the browser, same rules as the CRM
  lib/demoData.js            demo menu, coupons and shop details
  lib/pricing.js             same price rules as the CRM, for instant totals (the CRM re-prices every order)
  components/                Header, DishCard, ItemSheet (size, eggless, message), CartBar, Footer
  pages/                     Home (menu), Cart (checkout), OrderStatus (tracking), MyOrders, Account
  styles/app.css             all styles
```

Customers pay on delivery or at pickup. No card details are collected.
