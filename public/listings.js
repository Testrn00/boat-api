// public/listings.js (FULL REWRITE — MATCH SITE COUNTS)
//
// ✅ Fetches ALL boats from /api/boats (server already returns all pages)
// ✅ Local pagination is 9 per page (matches 3-column grid)
// ✅ Condition filter is LOCAL (does NOT rely on upstream "condition" fields)
// ✅ Includes "unknown condition" boats even when filtering New/Used (prevents missing)
// ✅ Ribbon uses ListingTitle first (fallbacks included)
//
// ✅ CHANGE REQUESTED:
//    On every page load, if URL has ?make=BrandName then:
//    - select that make in the dropdown
//    - automatically load results for that make
//    - filters UI still shows, user can change after

import { qs, qsa, fmtPrice, firstImage, safeText } from "./utils.js";

const API = "/api/boats";

let state = {
  page: 1,
  viewPageSize: 9, // ✅ 3x3 grid
  raw: [],
  filtered: [],
  makes: [],
};
let didAutoSearchFromUrl = false;
// -------------------- URL helpers --------------------
function urlParams() {
  return new URL(window.location.href).searchParams;
}

function getMakeFromUrl() {
  const p = urlParams();
  return (p.get("make") || "").trim();
}

function toNumOrNull(v) {
  const s = (v ?? "").toString().trim();
  if (!s) return null;
  const n = Number(s);
  return Number.isFinite(n) ? n : null;
}

// ✅ For make pages: only make is taken from URL (other params ignored)
function readFiltersFromUrl() {
  const p = urlParams();
  const make = getMakeFromUrl();

  if (make) {
    return {
      make,
      minLength: null,
      maxLength: null,
      minPrice: null,
      maxPrice: null,
      minYear: null,
      maxYear: null,
      condition: "",
    };
  }

  // normal behavior
  const minLength = toNumOrNull(p.get("minLength") || p.get("minLenght") || "");
  const maxLength = toNumOrNull(p.get("maxLength") || p.get("maxLenght") || "");

  const minPrice = toNumOrNull(p.get("minPrice") || p.get("inputPrice") || "");
  const maxPrice = toNumOrNull(p.get("maxPrice") || p.get("inputPriceMax") || "");

  const minYear = toNumOrNull(p.get("minYear") || p.get("inputYear") || "");
  const maxYear = toNumOrNull(p.get("maxYear") || p.get("inputYearMax") || "");

  let condition = (p.get("condition") || "").trim();
  const condArr = (p.get("condition[]") || p.get("condition%5B%5D") || "").trim();
  if (!condition && condArr) {
    if (condArr === "2") condition = "Used";
    else if (condArr === "1") condition = "New";
  }

  return { make: "", minLength, maxLength, minPrice, maxPrice, minYear, maxYear, condition: condition || "" };
}

function applyFiltersToUI(f) {
  qs("#minLength").value = f.minLength ?? "";
  qs("#maxLength").value = f.maxLength ?? "";
  qs("#minPrice").value = f.minPrice ?? "";
  qs("#maxPrice").value = f.maxPrice ?? "";
  qs("#minYear").value = f.minYear ?? "";
  qs("#maxYear").value = f.maxYear ?? "";

  // set make (may not exist in dropdown yet until options are rebuilt)
  qs("#make").value = f.make || "";

  // default Any
  const v = (f.condition || "").trim();
  const radios = qsa('input[name="condition"]');
  const match = radios.find((r) => r.value === v);
  (match || radios.find((r) => r.value === ""))?.click?.();

  qs("#make").disabled = false;
}

function getFiltersFromUI() {
  return {
    minLength: qs("#minLength").value ? Number(qs("#minLength").value) : null,
    maxLength: qs("#maxLength").value ? Number(qs("#maxLength").value) : null,
    minPrice: qs("#minPrice").value ? Number(qs("#minPrice").value) : null,
    maxPrice: qs("#maxPrice").value ? Number(qs("#maxPrice").value) : null,
    minYear: qs("#minYear").value ? Number(qs("#minYear").value) : null,
    maxYear: qs("#maxYear").value ? Number(qs("#maxYear").value) : null,
    make: qs("#make").value || "",
    condition: (qs('input[name="condition"]:checked')?.value ?? "") || "",
  };
}

function showStatus(isLoading, errMsg = "") {
  qs("#status").style.display = isLoading ? "block" : "none";
  qs("#error").style.display = errMsg ? "block" : "none";
  qs("#error").textContent = errMsg || "";
}

// ✅ NEW: ensure URL make is applied AFTER make options exist
function syncMakeFromUrlToDropdown() {
  const urlMake = getMakeFromUrl();
  if (!urlMake) return;

  const sel = qs("#make");
  if (!sel) return;

  // if dropdown already has this make option, select it
  const exists = Array.from(sel.options || []).some((o) => (o.value || "").toLowerCase() === urlMake.toLowerCase());
  if (exists) sel.value = urlMake;
}

// ---------- helpers ----------
function parseNumber(val) {
  if (val === null || val === undefined) return null;
  const m = String(val).match(/([0-9.]+)/);
  if (!m) return null;
  const n = Number(m[1]);
  return Number.isFinite(n) ? n : null;
}

function boatLengthFt(boat) {
  return parseNumber(boat?.NominalLength) ?? parseNumber(boat?.LengthOverall) ?? null;
}

function boatYear(boat) {
  const y = Number(boat?.ModelYear);
  return Number.isFinite(y) ? y : null;
}

function boatLocation(boat) {
  const city = boat?.BoatLocation?.BoatCityName || boat?.BoatCityName || "";
  const st = boat?.BoatLocation?.BoatStateCode || "";
  return [city, st].filter(Boolean).join(", ");
}

function classifyCondition(boat) {
  const raw =
    boat?.SaleClassCode ??
    boat?.SaleClass ??
    boat?.SaleClassName ??
    boat?.Condition ??
    boat?.condition ??
    "";

  const s = String(raw || "").trim().toLowerCase();
  if (!s) return "";

  if (s === "new" || s.includes("new")) return "New";

  if (s === "used" || s.includes("used")) return "Used";
  if (s.includes("pre-owned") || s.includes("preowned") || s.includes("pre owned")) return "Used";
  if (s.includes("brokerage") || s.includes("consignment")) return "Used";

  return "";
}

function getRibbon(boat) {
  const txt =
    (boat?.ListingTitle && String(boat.ListingTitle).trim()) ||
    (boat?.SalesTag && String(boat.SalesTag).trim()) ||
    (boat?.SalesTagText && String(boat.SalesTagText).trim()) ||
    "";

  if (!txt) return null;

  const t = txt.toLowerCase();
  if (t.includes("pending")) return { text: txt, cls: "warn" };
  if (t.includes("stock")) return { text: txt, cls: "" };
  if (t.includes("arrival")) return { text: txt, cls: "alt" };
  if (t.includes("soon")) return { text: txt, cls: "alt" };
  return { text: txt, cls: "" };
}

function rebuildMakeOptions(boats) {
  const makes = new Set();
  for (const b of boats) if (b?.MakeString) makes.add(b.MakeString);
  state.makes = [...makes].sort((a, b) => a.localeCompare(b));

  const sel = qs("#make");
  const current = sel.value;

  sel.innerHTML = `<option value="">- Select -</option>`;
  for (const m of state.makes) {
    const opt = document.createElement("option");
    opt.value = m;
    opt.textContent = m;
    sel.appendChild(opt);
  }

  // restore prior selection if possible
  if (current && Array.from(sel.options).some((o) => o.value === current)) sel.value = current;

  // ✅ ALSO enforce URL make selection if present
  syncMakeFromUrlToDropdown();
}

function applyClientFilters(boats, f) {
  const makeFilter = (f.make || "").trim().toLowerCase();

  return boats.filter((boat) => {
    const y = boatYear(boat);
    const len = boatLengthFt(boat);
    const priceNum = parseNumber(boat?.Price);

    // make filter
    if (makeFilter) {
      const boatMake = String(boat?.MakeString || "").trim().toLowerCase();
      if (!boatMake) return false;
      if (!(boatMake === makeFilter || boatMake.includes(makeFilter))) return false;
    }

    // range filters
    if (f.minYear !== null && y !== null && y < f.minYear) return false;
    if (f.maxYear !== null && y !== null && y > f.maxYear) return false;

    if (f.minLength !== null && len !== null && len < f.minLength) return false;
    if (f.maxLength !== null && len !== null && len > f.maxLength) return false;

    if (f.minPrice !== null && priceNum !== null && priceNum < f.minPrice) return false;
    if (f.maxPrice !== null && priceNum !== null && priceNum > f.maxPrice) return false;

    // condition filter: include unknowns
    if (f.condition) {
      const c = classifyCondition(boat);
      if (c) return c.toLowerCase() === f.condition.toLowerCase();
      return true;
    }

    return true;
  });
}

function sliceForPage(arr, page, pageSize) {
  const start = (page - 1) * pageSize;
  return arr.slice(start, start + pageSize);
}

function renderGrid(results) {
  const grid = qs("#grid");
  grid.innerHTML = "";

  if (!results.length) {
    grid.innerHTML = `<div class="card" style="grid-column:1/-1;padding:18px;text-align:center;color:var(--muted)">
      No boats matched your filters.
    </div>`;
    return;
  }

  for (const boat of results) {
    const img =
      firstImage(boat) ||
      'data:image/svg+xml,%3Csvg xmlns=%22http://www.w3.org/2000/svg%22 width=%22400%22 height=%22300%22%3E%3Crect width=%22400%22 height=%22300%22 fill=%22%23e5e7eb%22/%3E%3C/svg%3E';

    const title = `${safeText(boat.ModelYear)} ${safeText(boat.MakeString)} ${safeText(boat.Model)}`
      .replace(/\s+/g, " ")
      .trim();

    const loc = boatLocation(boat) || "—";
    const len = boatLengthFt(boat);
    const price = fmtPrice(boat.Price, boat.PriceHideInd);

    const ribbon = getRibbon(boat);

    const id = boat.DocumentID || boat.BcnaID || boat?.BoatID || "";
    const href = `/yacht-detail/?boat_id=${encodeURIComponent(id)}`;

    const el = document.createElement("div");
    el.className = "boat-card";
    el.innerHTML = `
      <img class="boat-img" src="${img}" alt="${title}" loading="lazy" />
      <div class="overlay"></div>
      ${ribbon ? `<div class="ribbon ${ribbon.cls}">${ribbon.text}</div>` : ""}
      <div class="boat-meta">
        <p class="boat-title">${title}</p>
        <div class="boat-sub">
          <span>📍 ${loc}</span>
          <span>📏 ${len !== null ? `${Math.round(len)}'` : "—"}</span>
          <span>💲 ${price}</span>
        </div>
      </div>
      <div class="hover-actions">
        <a class="btn" href="${href}">View Details</a>
      </div>
    `;
    grid.appendChild(el);
  }
}

function renderPagination(totalItems) {
  const pag = qs("#pagination");
  pag.innerHTML = "";

  const totalPages = Math.max(1, Math.ceil(totalItems / state.viewPageSize));
  if (totalPages <= 1) return;

  const mkBtn = (label, p, disabled = false, active = false) => {
    const b = document.createElement("button");
    b.className = "page-btn" + (active ? " active" : "");
    b.textContent = label;
    b.disabled = disabled;
    b.addEventListener("click", () => load(p));
    return b;
  };

  const page = state.page;
  pag.appendChild(mkBtn("Previous", Math.max(1, page - 1), page === 1));

  const windowSize = 5;
  let start = Math.max(1, page - Math.floor(windowSize / 2));
  let end = Math.min(totalPages, start + windowSize - 1);
  start = Math.max(1, end - windowSize + 1);

  for (let p = start; p <= end; p++) pag.appendChild(mkBtn(String(p), p, false, p === page));
  pag.appendChild(mkBtn("Next", Math.min(totalPages, page + 1), page === totalPages));
}

async function load(page = 1) {
  state.page = page;

  // ensure dropdown reflects URL make BEFORE reading UI filters
  syncMakeFromUrlToDropdown();

  const f = getFiltersFromUI();
  showStatus(true);

  try {
    const q = new URLSearchParams();
    if (f.make) q.set("make", f.make);

    const res = await fetch(`${API}?${q.toString()}`);
    if (!res.ok) throw new Error(`API error (${res.status})`);
    const data = await res.json();

    const raw = Array.isArray(data?.results) ? data.results : [];
    state.raw = raw;

    // build dropdown options from results
    rebuildMakeOptions(raw);

    // ✅ IMPORTANT: after options exist, apply URL make again
    syncMakeFromUrlToDropdown();

    // ✅ If URL has make, and we haven't auto-triggered once yet,
    //    re-run load(1) so the server call uses that make.
    const urlMake = getMakeFromUrl();
    const selectedMake = (qs("#make")?.value || "").trim();

    if (urlMake && !didAutoSearchFromUrl) {
      didAutoSearchFromUrl = true;

      // if the dropdown now correctly has the URL make, re-load using it
      if (selectedMake && selectedMake.toLowerCase() === urlMake.toLowerCase()) {
        showStatus(false);
        return load(1);
      }
    }

    const filtered = applyClientFilters(raw, getFiltersFromUI());
    state.filtered = filtered;

    const total = filtered.length;
    const totalPages = Math.max(1, Math.ceil(total / state.viewPageSize));
    if (state.page > totalPages) state.page = totalPages;

    const pageResults = sliceForPage(filtered, state.page, state.viewPageSize);

    qs("#foundText").textContent = `Found ${total} Listings!`;
    qs("#pageText").textContent = totalPages > 1 ? `Page ${state.page} of ${totalPages}` : "";

    renderGrid(pageResults);
    renderPagination(total);

    showStatus(false);
  } catch (err) {
    console.error(err);
    showStatus(false, "Failed to load listings. Check your API key / server logs.");
  }
}

function wire() {
  qs("#searchBtn")?.addEventListener("click", () => load(1));
  qsa("#make, input[name='condition']").forEach((el) => el.addEventListener("change", () => load(1)));
}

// filters ALWAYS show
function initEmbedMode() {
  // no-op
}

async function init() {
  initEmbedMode();
  wire();

  // ✅ preload from URL on page load
  const bootstrap = readFiltersFromUrl();
  applyFiltersToUI(bootstrap);

  // ✅ ensures dropdown actually selects URL make after options exist
  syncMakeFromUrlToDropdown();

  // ✅ auto-search on load (so make pages render immediately)
  await load(1);
}

init();