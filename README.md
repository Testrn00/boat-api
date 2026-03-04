# Boat API

This is a small backend to connect a Squarespace site to BoatWizard API.

## Setup

1. Copy `.env.example` to `.env` and set BOAT_API_KEY
2. Install dependencies:
   npm install
3. Run locally:
   npm run dev
4. Deploy to Render using GitHub integration.

# Two Georges Marina – Boats Listings (Boats.com API Integration)

This project powers the boat **Listings** page and **Detail** pages using the Boats.com inventory API, while keeping filters and pagination fast on the front-end.

It was built specifically to:
- Match the **exact boat counts** expected on the live site
- Prevent “missing” boats when filtering by **New / Used**
- Support brand pages like `...?make=Key%20West` that auto-load correctly
- Display the little “Sales Tag” ribbon using `ListingTitle` (with fallbacks)

---

## What’s in here

### Key URLs (local)
- Listings UI:  
  `http://localhost:3000/listings`
- Detail UI:  
  `http://localhost:3000/yacht-detail/?boat_id=10084879`
- API (search):  
  `http://localhost:3000/api/boats`
- API (detail by id):  
  `http://localhost:3000/api/boats/10084879`

### Key URLs (live examples)
- Listings:  
  `https://twogeorgesmarina.com/tgm-boats`
- Detail example:  
  `https://twogeorgesmarina.com/yacht-detail/?boat_id=10084879`

---


---

## Requirements

- Node.js 18+ (recommended)
- A valid Boats.com API Key

---

## Setup

### 1) Install dependencies

```bash
npm install

```md
# Two Georges Marina – Boats Listings (Boats.com API Integration)

This project powers the boat **Listings** page and **Detail** pages using the Boats.com inventory API, while keeping filters and pagination fast on the front-end.

It was built specifically to:
- Match the **exact boat counts** expected on the live site
- Prevent “missing” boats when filtering by **New / Used**
- Support brand pages like `...?make=Key%20West` that auto-load correctly
- Display the little “Sales Tag” ribbon using `ListingTitle` (with fallbacks)

---

## What’s in here

### Key URLs (local)
- Listings UI:  
  `http://localhost:3000/listings`
- Detail UI:  
  `http://localhost:3000/yacht-detail/?boat_id=10084879`
- API (search):  
  `http://localhost:3000/api/boats`
- API (detail by id):  
  `http://localhost:3000/api/boats/10084879`

### Key URLs (live examples)
- Listings:  
  `https://twogeorgesmarina.com/tgm-boats`
- Detail example:  
  `https://twogeorgesmarina.com/yacht-detail/?boat_id=10084879`

---

## Folder structure (typical)

```

project/
server.js
.env
public/
listings.html
listings.js
detail.html
detail.js
utils.js
styles.css

````

---

## Requirements

- Node.js 18+ (recommended)
- A valid Boats.com API Key

---

## Setup

### 1) Install dependencies

```bash
npm install
````

### 2) Add environment variables

Create a `.env` file in the root and add:

```env
BOATS_API_KEY=YOUR_KEY_HERE
PORT=3000
```

> The server will not work without `BOATS_API_KEY`.

### 3) Run the server

```bash
node server.js
```

You should see:

```
Server running on port 3000
```

---

## How the system works (high level)

### A) Server (`server.js`)

The server provides two API routes:

1. **Search**

   * `GET /api/boats`
   * Calls Boats.com search endpoint using the fixed status set
   * Optional: accepts `?make=BrandName` and forwards it upstream

2. **Detail**

   * `GET /api/boats/:id`
   * Fetches a single boat by ID from the upstream inventory endpoint
   * Used by shareable direct links like:
     `/yacht-detail/?boat_id=10084879`

### B) Listings UI (`public/listings.js`)

* Fetches data from `/api/boats`
* Builds a Make dropdown dynamically from the results
* Applies **ALL filtering locally** (length, year, price, condition)
* Uses **local pagination** (9 per page) so it matches the 3-column layout

---

## IMPORTANT: Why “New/Used” boats were missing

Boats.com sometimes returns listings where the condition field (`SaleClassCode`, `Condition`, etc.) is:

* missing
* blank
* non-standard (not literally “New” or “Used”)

If your code filters strictly, those boats disappear even though they should still be shown.

✅ This implementation solves that by doing:

### Condition logic (non-destructive)

If the user selects:

* **New** → show all boats that are clearly New, **plus any boats with unknown condition**
* **Used** → show all boats that are clearly Used, **plus any boats with unknown condition**
* **Any** → show everything

This prevents “random missing boats” day-to-day.

---

## Listings.js behavior (the important parts)

### 1) Auto-load make pages by URL

If the URL contains:

```
/listings?make=Key%20West
```

Then on page load we:

* auto-select “Key West” in the dropdown
* auto-run the search
* still allow the user to change filters after

This is handled mainly by:

* `getMakeFromUrl()`
* `syncMakeFromUrlToDropdown()`
* `didAutoSearchFromUrl` (prevents infinite reload loop)

---

### 2) Pagination is 9 per page

This is controlled here:

```js
viewPageSize: 9
```

If you want 12 per page (4x3), change it:

```js
viewPageSize: 12
```

---

### 3) Sales ribbon uses ListingTitle

The ribbon text is determined in:

```js
function getRibbon(boat) { ... }
```

It checks fields in this order:

1. `ListingTitle` ✅ (preferred)
2. `SalesTag`
3. `SalesTagText`

To change ribbon behavior:

* edit `getRibbon(boat)`
* update the CSS classes:

  * `.ribbon`
  * `.ribbon.warn`
  * `.ribbon.alt`

---

## How to make visual changes in the UI

### A) Layout (grid columns)

The grid layout is controlled in `public/styles.css`:

```css
.grid{
  display:grid;
  grid-template-columns: repeat(3, 1fr);
}
```

To make it 4 columns on desktop:

```css
.grid{
  grid-template-columns: repeat(4, 1fr);
}
```

### B) Cards per page (pagination count)

Change this in `listings.js`:

```js
viewPageSize: 9
```

If you change columns, update this too so it “feels right”.

Examples:

* 3 columns → 9 per page (3 rows)
* 4 columns → 12 per page (3 rows)
* 3 columns → 6 per page (2 rows)

---

## How to change filters behavior

### Condition (New/Used/Any)

Condition handling is in:

```js
function classifyCondition(boat) { ... }
```

You can tweak how boats classify by adding keywords.

Examples:

* Treat “demo” as New:

```js
if (s.includes("demo")) return "New";
```

* Treat “trade” as Used:

```js
if (s.includes("trade")) return "Used";
```

### Make filter matching

Make filtering happens in:

```js
applyClientFilters(...)
```

Currently it supports:

* exact match
* contains match

If you want strict exact-only, replace:

```js
if (!(boatMake === makeFilter || boatMake.includes(makeFilter))) return false;
```

With:

```js
if (boatMake !== makeFilter) return false;
```

---

## How to verify we are matching counts (debug checklist)

### 1) Confirm server returns expected number

Open:

`http://localhost:3000/api/boats`

Check:

* `results.length`

### 2) Confirm listings page shows same count when “Any”

Go to:

`http://localhost:3000/listings`

Set:

* Condition = Any
* No other filters

You should see:

* `Found X Listings!`

That X should match `/api/boats`.

### 3) Confirm New/Used don’t exclude unknowns

Switch to:

* New
* Used

Counts may shift, but boats with unknown condition should still remain visible.

---

## Common questions

### “Why does filtering by Make show a boat, but filtering by Used/New doesn’t?”

Because the boat’s `SaleClassCode` / `Condition` value in the feed may be:

* blank
* missing
* or non-standard

Even if BoatWizard displays it correctly, the underlying feed field used for filters can be inconsistent.

This code avoids hiding those by always including “unknown condition” boats.

---

## Where to edit what (quick map)

| Goal                            | File                               | What to edit                      |
| ------------------------------- | ---------------------------------- | --------------------------------- |
| Change pagination amount        | `public/listings.js`               | `viewPageSize`                    |
| Change grid columns             | `public/styles.css`                | `.grid grid-template-columns`     |
| Change ribbon text or rules     | `public/listings.js`               | `getRibbon()`                     |
| Change what counts as New/Used  | `public/listings.js`               | `classifyCondition()`             |
| Change card layout/content      | `public/listings.js`               | `renderGrid()`                    |
| Change detail page layout       | `public/detail.html` + `detail.js` | markup + render functions         |
| Update server upstream behavior | `server.js`                        | `/api/boats` and `/api/boats/:id` |

---

## Support / Notes

If something looks “missing”, the first two things to check are:

1. `/api/boats` results length
2. whether a boat has a missing/odd condition field


