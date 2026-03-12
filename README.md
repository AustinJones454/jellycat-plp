# Jellycat PLP — Technical Assessment

A product listing page for a headless commerce storefront, built with **Next.js 16 (App Router)**, **TypeScript**, and **Tailwind CSS v4**. Data is fetched from [mock.shop](https://mock.shop).

## Setup & Run

```bash
npm install
npm run dev     # → http://localhost:3000
npm run build   # production build
npm start       # serve production build
```

No environment variables or access tokens required.

---

## Part 2 — Written Explanation

### Variant Expansion Model

**Decision: One card per product, with interactive color swatches.**

I considered three models:

| Model | Cards for a 4-size × 5-color product | Pros | Cons |
|---|---|---|---|
| **One card per product** | 1 | Compact grid, simple | Hides variant info entirely |
| **One card per color** (chosen) | 1 card, 5 swatches | Compact + visually browsable by color | Requires client interactivity for swatch switching |
| **One card per variant** | 20 | Maximum visibility | Overwhelming grid, redundant images per size |

I chose the "one card, color swatches" model because:

1. **Color is the visually distinguishing axis.** Each color has its own product image. Size does not change the image — showing separate cards for sizes would repeat identical imagery.
2. **Size selection is a PDP concern.** Customers browse by visual appearance (color) and select fit (size) once they've committed to a product. The PLP's job is to help them *find*, not *configure*.
3. **Availability is communicated at the right granularity.** Each color swatch shows which sizes are in stock vs. sold out. A fully sold-out color gets a strike-through on its swatch. A fully sold-out product gets an overlay.
4. **The grid stays manageable.** 10 products × 5 colors = 50 cards in the "one per variant" model, but just 10 cards with swatches in this model.

### Query Design

**What I fetch:**
- `variants(first: 50)` with `selectedOptions`, `availableForSale`, `price`, and `image` — this is the core data needed to build color groups with per-size availability.
- `options` — to know the full set of sizes/colors the product supports (including sold-out ones that might have no available variants).
- `priceRange` — for displaying price ranges without client-side calculation.
- `images(first: 1)` — a single fallback image in case variant images are missing.

**What I deliberately excluded:**
- `description`, `descriptionHtml` — PLP doesn't need body copy; that's PDP territory.
- `metafields` — no use case at list level.
- `compareAtPrice` — fetched but not displayed in the current UI. Would be used for sale badges.
- Full image galleries (`images(first: N > 1)`) — hover galleries are a nice-to-have but out of scope.
- Pagination (`pageInfo`, cursors) — the collection has <24 products; pagination would be needed at scale.

**View model shaping:** The raw Storefront response is transformed server-side into a `ProductCard` type that groups variants by color. Each `ColorGroup` contains the color name, representative image, available sizes, sold-out sizes, and a "from" price. The client never sees raw GraphQL edges/nodes.

### Server/Client Boundary

| Layer | Runs on | Rationale |
|---|---|---|
| Data fetch (`storefront.ts`) | Server | API call, no token exposed, response cached via `next: { revalidate: 60 }` |
| View model transform (`toProductCard`) | Server | Reduces payload — client receives ~1/3 the data vs. raw variants |
| Page component (`page.tsx`) | Server | Static shell, SEO-friendly, zero client JS for layout |
| Product card (`ProductCard.tsx`) | Client (`"use client"`) | Color swatch interaction requires `useState` for active color |
| Product grid (`ProductGrid.tsx`) | Server | Stateless layout, rendered on server |

The line is drawn at **interactivity**: anything that responds to user input (swatch click) is a client component. Everything else stays on the server to minimize bundle size and maximize cache-ability.

### One Trade-off I Would Revisit

**Fetching all variants at list level.** The current query pulls up to 50 variants per product to build color groups with per-size availability. For products with many options (e.g., 6 colors × 8 sizes = 48 variants), this is a heavy query at list level.

In production, I would consider:
- **A two-tier fetch**: fetch only distinct colors + first variant per color at list level (for images and swatches), then lazy-load size availability on hover or swatch click.
- **Server-side aggregation via metafields or a BFF**: pre-compute color groups and availability summaries, stored as metafields or served from a backend-for-frontend, so the PLP query stays light.

---

## Part 3 — Drop Scenario

### What breaks under 100× traffic

1. **Origin overload.** Every uncached page load triggers a GraphQL request to the Storefront API. At 100× traffic, this hammers both our server and the upstream API.
2. **Stale availability.** The 60-second `revalidate` window means users see stock that was claimed up to a minute ago. During a drop, a minute is an eternity — products sell out in seconds.
3. **Thundering herd on revalidation.** When the ISR cache expires, multiple concurrent requests trigger simultaneous revalidations. Next.js deduplicates some of these, but under extreme concurrency it can still spike.

### Caching strategy

| Layer | What to cache | TTL | Staleness handling |
|---|---|---|---|
| **CDN (Vercel/CloudFront)** | Full HTML response | 10–30s during drop | `stale-while-revalidate`: serve stale immediately, refresh in background |
| **Server (ISR)** | Rendered page | 10s during drop, 60s normal | On-demand revalidation webhook from Shopify inventory events |
| **API response** | GraphQL JSON | 5–10s | Short TTL, deduplicated at the fetch layer |
| **Client** | Availability only | 0 (no cache) | Separate lightweight polling endpoint for stock status |

**Key insight:** Cache the *presentation* (images, titles, prices — these don't change during a drop) aggressively. Only invalidate *availability* data frequently. Split these concerns:
- The HTML shell + images can be cached for minutes.
- A lightweight `/api/availability?ids=...` endpoint returns only `{ variantId: boolean }` pairs, polled every 3–5 seconds on the client.

### Pre-launch → live transition

1. **Pre-launch:** The PLP shows the product with a "Coming Soon" state (derived from a metafield or scheduled publish date). No add-to-cart. Page is fully cached at the CDN.
2. **T-minus 5 min:** Warm the CDN cache with the "live" version of the page behind a feature flag or edge middleware check.
3. **Go live:** Flip the flag at the edge (e.g., Vercel Edge Config, CloudFront function). No origin hit needed — the pre-warmed cache is served immediately.
4. **Post-launch:** Switch to short-TTL revalidation (10s) and enable client-side availability polling.

### The explicit trade-off

**I would sacrifice availability accuracy for performance.** During a drop:
- Show "Available" even if stock was claimed 5–10 seconds ago. The cart/checkout flow is the source of truth — if a variant sells out between PLP render and add-to-cart, the cart API rejects it with a clear error.
- This is better than the alternative (real-time accuracy), which would require per-request origin hits and collapse under load.
- Communicate staleness honestly: show a subtle "Stock updates every few seconds" message during drops, and handle the "sorry, just sold out" case gracefully in the cart UX.

---

## Architecture Overview

```
mock.shop/api (Storefront API)
       │
       ▼
 ┌─────────────────────────────┐
 │  src/lib/storefront.ts      │  Server-side data layer
 │  - GraphQL fetch            │  - Cached with revalidate: 60s
 │  - toProductCard() transform│  - Raw → view model
 └─────────────┬───────────────┘
               │ ProductCard[]
               ▼
 ┌─────────────────────────────┐
 │  src/app/page.tsx           │  Server Component (RSC)
 │  - Renders layout + grid    │  - Zero client JS
 └─────────────┬───────────────┘
               │ props
               ▼
 ┌─────────────────────────────┐
 │  src/components/            │
 │  - ProductGrid.tsx (server) │  - Stateless grid layout
 │  - ProductCard.tsx (client) │  - Color swatch interaction
 └─────────────────────────────┘
```
"# jellycat-plp" 
