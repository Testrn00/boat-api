// server.js (FULL REWRITE — FIXED STATUS + FETCH ALL + BOAT DETAIL)
//
// ✅ Always requests Boats.com using the EXACT fixed status string
// ✅ Fetches ALL results using rows+offset so results.length matches numResults
// ✅ Optional make filter passed upstream
// ✅ DOES NOT pass condition upstream (condition filtering is done client-side)
// ✅ Adds /api/boats/:id so detail pages can deep link

import express from "express";
import fetch from "node-fetch";
import cors from "cors";
import dotenv from "dotenv";
import path from "path";
import { fileURLToPath } from "url";

dotenv.config();

const app = express();
app.use(cors());
app.use(express.json());

// Static frontend
const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const PUBLIC_DIR = path.join(__dirname, "public");
app.use(express.static(PUBLIC_DIR));

const API_KEY = process.env.BOATS_API_KEY;
const SEARCH_URL = "https://api.boats.com/inventory/search";
const DETAIL_URL = "https://api.boats.com/inventory";

// ✅ EXACT fixed status param (your known-working example)
const STATUS_FIXED = "Active,Sale Pending,On-Order,Trade-In Pending";

// Boats.com commonly defaults to 25 results per page; use 25 for predictable paging
const ROWS = 25;
// safety caps
const MAX_TOTAL = 500;

function pickFirst(query, keys) {
  for (const k of keys) {
    const v = query[k];
    if (v !== undefined && v !== null && String(v).trim() !== "") return String(v);
  }
  return "";
}

async function fetchSearchBatch({ make, offset }) {
  const params = new URLSearchParams();
  params.set("key", API_KEY);
  params.set("status", STATUS_FIXED);

  // pagination
  params.set("rows", String(ROWS));
  params.set("offset", String(offset));

  if (make) params.set("make", make);

  const url = `${SEARCH_URL}?${params.toString()}`;
  console.log("[boats] search:", url);

  const resp = await fetch(url);
  if (!resp.ok) {
    const text = await resp.text().catch(() => "");
    throw new Error(`Upstream ${resp.status}: ${text.slice(0, 800)}`);
  }
  return await resp.json();
}

async function fetchAllSearchResults({ make }) {
  let offset = 0;
  let numResults = null;
  let all = [];

  while (true) {
    const data = await fetchSearchBatch({ make, offset });
    if (numResults === null) {
      numResults = Number(data?.numResults ?? 0) || 0;
      if (numResults > MAX_TOTAL) numResults = MAX_TOTAL;
    }

    const batch = Array.isArray(data?.results) ? data.results : [];
    all.push(...batch);

    if (batch.length < ROWS) break;
    if (all.length >= numResults) break;
    if (all.length >= MAX_TOTAL) break;

    offset += ROWS;
  }

  if (numResults !== null && all.length > numResults) all = all.slice(0, numResults);

  return { numResults: numResults ?? all.length, results: all };
}

// List endpoint (fetches ALL)
app.get("/api/boats", async (req, res) => {
  try {
    if (!API_KEY) return res.status(500).json({ error: "BOATS_API_KEY not set in environment" });

    const make = pickFirst(req.query, ["make"]).trim();
    const out = await fetchAllSearchResults({ make });
    return res.json(out);
  } catch (err) {
    console.error("[boats] server error:", err);
    return res.status(500).json({ error: "Failed to fetch boats", details: String(err?.message || err) });
  }
});

// Detail endpoint (deep link support)
app.get("/api/boats/:id", async (req, res) => {
  try {
    if (!API_KEY) return res.status(500).json({ error: "BOATS_API_KEY not set in environment" });

    const id = String(req.params.id || "").trim();
    if (!id) return res.status(400).json({ error: "Missing boat id" });

    const url = `${DETAIL_URL}/${encodeURIComponent(id)}?key=${encodeURIComponent(API_KEY)}`;
    console.log("[boats] detail:", url);

    const resp = await fetch(url);
    if (!resp.ok) {
      const text = await resp.text().catch(() => "");
      return res.status(resp.status).json({ error: "Failed to fetch boat by ID", details: text.slice(0, 800) });
    }
    return res.json(await resp.json());
  } catch (err) {
    console.error("[boats] detail error:", err);
    return res.status(500).json({ error: "Failed to fetch boat by ID", details: String(err?.message || err) });
  }
});

// Frontend routes
app.get(["/listings", "/listings/"], (req, res) => res.sendFile(path.join(PUBLIC_DIR, "listings.html")));
app.get(["/yacht-detail", "/yacht-detail/"], (req, res) => res.sendFile(path.join(PUBLIC_DIR, "detail.html")));
app.get("/", (req, res) => res.sendFile(path.join(PUBLIC_DIR, "index.html")));

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => console.log(`Server running on port ${PORT}`));