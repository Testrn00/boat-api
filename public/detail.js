// public/detail.js (FULL REWRITE — robust + supports multiple API shapes)
// ✅ Uses the EXISTING HTML lightbox (#lightbox / #lbImg / #lbClose / #lbPrev / #lbNext)
// ✅ Fullscreen icon (#fullscreenBtn) opens the current image
// ✅ Keeps your API + tabs + slideshow logic intact

import { qs, qsa, fmtPrice, firstImage, safeText, decodeApiHtml } from "./utils.js";

function getBoatId() {
  const u = new URL(window.location.href);
  return (u.searchParams.get("boat_id") || "").trim();
}

function showError(msg, extra = "") {
  const status = qs("#status");
  const err = qs("#error");
  const detail = qs("#detail");

  if (status) status.style.display = "none";
  if (detail) detail.style.display = "none";

  if (err) {
    err.style.display = "block";
    err.textContent = extra ? `${msg} — ${extra}` : msg;
  }

  console.error("[detail] ERROR:", msg, extra);
}

function showLoading() {
  const status = qs("#status");
  const err = qs("#error");
  const detail = qs("#detail");
  if (err) err.style.display = "none";
  if (detail) detail.style.display = "none";
  if (status) status.style.display = "block";
}

function showDetail() {
  const status = qs("#status");
  const detail = qs("#detail");
  if (status) status.style.display = "none";
  if (detail) detail.style.display = "grid";
}

function boatLocation(boat) {
  const city = boat?.BoatLocation?.BoatCityName || boat?.BoatCityName || "";
  const st = boat?.BoatLocation?.BoatStateCode || "";
  return [city, st].filter(Boolean).join(", ");
}

function pickImages(boat) {
  const imgs = Array.isArray(boat?.Images) ? boat.Images : [];
  return [...imgs].sort((a, b) => Number(a?.Priority || 0) - Number(b?.Priority || 0));
}

// --------- Lightbox (fullscreen) ----------
// IMPORTANT: We do NOT create any new lightbox elements here.
// We use your HTML lightbox to avoid duplicate IDs (lbImg) which causes blank images.
let lightboxOpen = false;

function openLightbox(src) {
  const lb = qs("#lightbox");
  const img = qs("#lbImg");
  if (!lb || !img) return;

  img.src = src;
  lb.style.display = "flex";
  lb.setAttribute("aria-hidden", "false");
  lightboxOpen = true;
}

function closeLightbox() {
  const lb = qs("#lightbox");
  if (!lb) return;

  lb.style.display = "none";
  lb.setAttribute("aria-hidden", "true");
  lightboxOpen = false;
}

function currentSlideSrc() {
  const mainImg = qs("#mainImg");
  return slides[slideIndex]?.Uri || mainImg?.src || "";
}

function wireLightboxControls() {
  const lb = qs("#lightbox");
  const closeBtn = qs("#lbClose");
  const prevBtn = qs("#lbPrev");
  const nextBtn = qs("#lbNext");

  if (closeBtn) closeBtn.onclick = closeLightbox;

  // click outside image closes
  if (lb) {
    lb.addEventListener("click", (e) => {
      if (e.target === lb) closeLightbox();
    });
  }

  // navigate within lightbox using existing slideshow state
  if (prevBtn) {
    prevBtn.type = "button";
    prevBtn.onclick = (e) => {
      e.preventDefault();
      e.stopPropagation();
      prev();
      const src = currentSlideSrc();
      if (src) openLightbox(src);
    };
  }

  if (nextBtn) {
    nextBtn.type = "button";
    nextBtn.onclick = (e) => {
      e.preventDefault();
      e.stopPropagation();
      next();
      const src = currentSlideSrc();
      if (src) openLightbox(src);
    };
  }

  document.addEventListener("keydown", (e) => {
    if (!lightboxOpen) return;
    if (e.key === "Escape") closeLightbox();
    if (e.key === "ArrowLeft") {
      prev();
      const src = currentSlideSrc();
      if (src) openLightbox(src);
    }
    if (e.key === "ArrowRight") {
      next();
      const src = currentSlideSrc();
      if (src) openLightbox(src);
    }
  });
}

// ---------- Slideshow ----------
let slides = [];
let slideIndex = 0;

function renderDots() {
  const dots = qs("#dots");
  if (!dots) return;

  dots.innerHTML = "";
  if (slides.length <= 1) return;

  slides.forEach((_, i) => {
    const b = document.createElement("button");
    b.type = "button";
    b.className = "dot" + (i === slideIndex ? " active" : "");
    b.setAttribute("aria-label", `Go to image ${i + 1}`);
    b.addEventListener("click", () => goTo(i));
    dots.appendChild(b);
  });
}

function setMain(src) {
  const main = qs("#mainImg");
  if (!main) return;
  main.src = src;
}

function goTo(i) {
  if (!slides.length) return;
  slideIndex = (i + slides.length) % slides.length;
  const uri = slides[slideIndex]?.Uri || "";
  if (uri) setMain(uri);
  renderDots();
}

function next() {
  goTo(slideIndex + 1);
}
function prev() {
  goTo(slideIndex - 1);
}

// ✅ UPDATED: fullscreen button support + keep rest intact
function wireSlideshow() {
  const prevBtn = qs("#slidePrev");
  const nextBtn = qs("#slideNext");
  const mainImg = qs("#mainImg");
  const fsBtn = qs("#fullscreenBtn");

  if (prevBtn) prevBtn.onclick = prev;
  if (nextBtn) nextBtn.onclick = next;

  // Click image -> fullscreen
  if (mainImg) {
    mainImg.style.cursor = "zoom-in";
    mainImg.onclick = () => {
      const src = currentSlideSrc();
      if (src) openLightbox(src);
    };
  }

  // Click fullscreen icon -> fullscreen
  if (fsBtn) {
    fsBtn.type = "button";
    fsBtn.onclick = (e) => {
      e.preventDefault();
      e.stopPropagation();
      const src = currentSlideSrc();
      if (src) openLightbox(src);
    };
  }

  window.addEventListener("keydown", (e) => {
    // only move slideshow with arrows if lightbox is NOT open
    if (lightboxOpen) return;
    if (e.key === "ArrowLeft") prev();
    if (e.key === "ArrowRight") next();
  });
}

// ---------- Tabs ----------
function kvRow(k, v) {
  return `<div class="k">${k}</div><div class="v">${safeText(v)}</div>`;
}

function renderDescriptions(boat) {
  const arr = Array.isArray(boat?.GeneralBoatDescription) ? boat.GeneralBoatDescription : [];
  const parts = arr.map((s) => decodeApiHtml(s)).filter(Boolean);
  return parts.length ? parts.join("") : `<div class="small-hint">No description provided.</div>`;
}

function renderBasic(boat) {
  const engine = (boat?.Engines || [])[0] || {};
  return `
    <div class="kv">
      ${kvRow("Year", boat.ModelYear)}
      ${kvRow("Length", boat.NominalLength || boat.LengthOverall)}
      ${kvRow("Price", fmtPrice(boat.Price, boat.PriceHideInd))}
      ${kvRow("Located in", boatLocation(boat))}
      ${kvRow("Fuel Type", engine.Fuel || "")}
      ${kvRow("Total Engine Power", boat.TotalEnginePowerQuantity)}
      ${kvRow("Sales Status", boat.SalesStatus || boat.SalesStatusText || "—")}
    </div>
    <div style="margin-top:12px;border-top:1px solid var(--line);padding-top:12px">
      <div style="font-weight:900;margin-bottom:8px">Description</div>
      <div class="card" style="padding:12px;border-radius:12px;background:#fbfbfc">
        ${renderDescriptions(boat)}
      </div>
    </div>
  `;
}

function renderSpecs(boat) {
  const rows = [];
  const add = (k, v) => {
    if (v !== null && v !== undefined && String(v).trim() !== "") rows.push([k, String(v)]);
  };

  add("Make", boat.MakeString);
  add("Model", boat.Model);
  add("Condition (SaleClassCode)", boat.SaleClassCode);
  add("Listing Title", boat.ListingTitle);
  add("Sales Status", boat.SalesStatus);
  add("HIN", boat.BoatHullID);
  add("Stock #", boat.StockNumber);

  const engines = (boat.Engines || [])
    .map(
      (e, i) => `
      <tr><td>Engine ${i + 1}</td><td>
        ${safeText(e.Make)} ${safeText(e.Model)} — ${safeText(e.EnginePower)} — Fuel: ${safeText(e.Fuel)}
        ${e.Hours ? ` — Hours: ${safeText(e.Hours)}` : ""}
      </td></tr>
    `
    )
    .join("");

  return `
    <table class="spec-table">
      ${rows.map(([k, v]) => `<tr><td>${k}</td><td>${v}</td></tr>`).join("")}
      ${engines}
    </table>
  `;
}

function setTab(boat, tab) {
  qsa(".tab-btn").forEach((b) => b.classList.toggle("active", b.dataset.tab === tab));
  const body = qs("#tabBody");
  if (!body) return;
  body.innerHTML = tab === "specs" ? renderSpecs(boat) : renderBasic(boat);
}

function buildCtas(boat) {
  const office = boat?.Office || {};
  const email = office?.Email || "";
  const phone = office?.Phone || "";

  const wrap = qs("#cta");
  if (!wrap) return;
  wrap.innerHTML = "";

  if (email) {
    const a = document.createElement("a");
    a.className = "btn btn-primary";
    a.href = `mailto:${email}?subject=${encodeURIComponent(
      "Boat Inquiry: " + (boat.DocumentID || boat.BcnaID || "")
    )}`;
    a.textContent = email;
    wrap.appendChild(a);
  }

  if (phone) {
    const a = document.createElement("a");
    a.className = "btn";
    a.href = `tel:${phone}`;
    a.textContent = phone;
    wrap.appendChild(a);
  }
}

// ---------- Fetch ----------
async function fetchBoat(id) {
  const res = await fetch(`/api/boats/${encodeURIComponent(id)}`, { cache: "no-store" });
  const text = await res.text();

  if (!res.ok) {
    throw new Error(`API ${res.status}: ${text.slice(0, 200)}`);
  }

  let json;
  try {
    json = JSON.parse(text);
  } catch {
    throw new Error("API returned non-JSON response");
  }

  // support both shapes:
  if (json && Array.isArray(json.results)) {
    return json.results[0] || null;
  }
  return json;
}

// ---------- Main ----------
async function main() {
  showLoading();

  const boatId = getBoatId();
  if (!boatId) return showError("Missing boat_id in URL.");

  try {
    const boat = await fetchBoat(boatId);
    if (!boat) return showError("Boat not found.");

    window.__boat = boat;

    showDetail();

    // ✅ wire lightbox once (uses HTML #lightbox)
    wireLightboxControls();

    const title = `${safeText(boat.ModelYear)} ${safeText(boat.MakeString)} ${safeText(boat.Model)}`
      .replace(/\s+/g, " ")
      .trim();

    qs("#title").textContent = title;
    qs("#year").textContent = safeText(boat.SaleClassCode || "");
    qs("#price").innerHTML = `<span class="pill">${fmtPrice(boat.Price, boat.PriceHideInd)}</span>`;
    qs("#location").textContent = boatLocation(boat) || "—";
    qs("#crumbRight").textContent = `ID: ${boatId}`;

    slides = pickImages(boat);
    slideIndex = 0;

    const mainImg = slides[0]?.Uri || firstImage(boat) || "";
    if (mainImg) setMain(mainImg);

    renderDots();
    wireSlideshow();
    buildCtas(boat);

    setTab(boat, "basic");
    qsa(".tab-btn").forEach((btn) =>
      btn.addEventListener("click", () => setTab(boat, btn.dataset.tab))
    );
  } catch (e) {
    showError("Failed to load boat details.", String(e?.message || e));
  }
}

main();