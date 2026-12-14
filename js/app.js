import * as pdfjsLib from "../vendor/pdfjs/pdf.min.mjs";

// ---------------------------------------------------------------------------
// Settings
// ---------------------------------------------------------------------------

/** Folder that holds the lyrics PDFs (relative to index.html). */
const PDF_DIR = "pdfs/";

/** At 100% zoom a page fills the screen width, but never grows wider than this (CSS px). */
const MAX_FIT_WIDTH = 960;

const ZOOM_LEVELS = [0.5, 0.75, 1, 1.25, 1.5, 2, 2.5, 3, 4];

/** Browsers (notably iOS Safari) refuse to draw canvases larger than ~16.7 million pixels. */
const MAX_CANVAS_PIXELS = 16_000_000;

const PDFJS_BASE = new URL("../vendor/pdfjs/", import.meta.url).href;
pdfjsLib.GlobalWorkerOptions.workerSrc = PDFJS_BASE + "pdf.worker.min.mjs";

// ---------------------------------------------------------------------------
// DOM
// ---------------------------------------------------------------------------

const $ = (id) => document.getElementById(id);
const els = {
  title: $("title"),
  back: $("backBtn"),
  tools: $("viewerTools"),
  zoomIn: $("zoomIn"),
  zoomOut: $("zoomOut"),
  zoomFit: $("zoomFit"),
  download: $("downloadBtn"),
  theme: $("themeBtn"),
  library: $("library"),
  search: $("searchInput"),
  list: $("songList"),
  noResults: $("noResults"),
  viewer: $("viewer"),
  pages: $("pages"),
  status: $("status"),
  indicator: $("pageIndicator"),
};

const collator = new Intl.Collator(undefined, { numeric: true, sensitivity: "base" });

// ---------------------------------------------------------------------------
// State
// ---------------------------------------------------------------------------

let songs = []; // [{ path, title }]
let viewer = null; // state of the PDF that is open, see openSong()
let zoom = 1;
let openToken = 0; // guards against a slow load finishing after the user moved on

// ---------------------------------------------------------------------------
// Dark pages: inverts the PDF pages (white paper turns dark) for a dim church
// ---------------------------------------------------------------------------

function applyDarkPages(on) {
  document.documentElement.classList.toggle("dark-pages", on);
  els.theme.setAttribute("aria-pressed", String(on));
}

applyDarkPages(localStorage.getItem("darkPages") === "1");

els.theme.addEventListener("click", () => {
  const on = !document.documentElement.classList.contains("dark-pages");
  localStorage.setItem("darkPages", on ? "1" : "0");
  applyDarkPages(on);
});

const STAR_SVG = '<svg class="star" aria-hidden="true"><use href="#star"/></svg>';

// ---------------------------------------------------------------------------
// Song list
// ---------------------------------------------------------------------------

/**
 * "02 - O Holy Night.pdf" -> "O Holy Night". A leading number only sets the
 * running order (the list already shows each song's position), so it is hidden.
 */
function titleFromPath(path) {
  const name = path.split("/").pop().replace(/\.pdf$/i, "").replace(/[_]+/g, " ").replace(/\s+/g, " ").trim();
  const withoutNumber = name.replace(/^\d{1,3}\s*[-.)–—:]?\s+/, "").trim();
  return withoutNumber || name || path;
}

function isSafePdfPath(path) {
  return /\.pdf$/i.test(path) && !path.split("/").some((part) => part === ".." || part === "");
}

function encodePath(path) {
  return path.split("/").map(encodeURIComponent).join("/");
}

/**
 * The list of PDFs comes from pdfs/index.json, which the deploy workflow (or
 * `node scripts/build-manifest.mjs`) generates. When it is missing, fall back
 * to the folder listing that simple local servers such as
 * `python3 -m http.server` provide, so a local preview needs no build step.
 */
async function loadSongs() {
  let paths = null;

  try {
    const res = await fetch(PDF_DIR + "index.json", { cache: "no-cache" });
    if (res.ok) {
      const data = await res.json();
      paths = Array.isArray(data) ? data : data.files;
    }
  } catch { /* fall through to the folder listing */ }

  if (!Array.isArray(paths)) {
    try {
      const res = await fetch(PDF_DIR, { cache: "no-cache" });
      if (res.ok && (res.headers.get("content-type") || "").includes("html")) {
        const html = new DOMParser().parseFromString(await res.text(), "text/html");
        paths = [...html.querySelectorAll("a[href]")]
          .map((a) => a.getAttribute("href"))
          .filter((href) => /\.pdf$/i.test(href) && !/^([a-z]+:|\/)/i.test(href))
          .map((href) => decodeURIComponent(href.replace(/^\.\//, "")));
      }
    } catch { /* no listing either */ }
  }

  return [...new Set(paths || [])]
    .filter((p) => typeof p === "string" && isSafePdfPath(p))
    .map((path) => ({ path, title: titleFromPath(path) }))
    .sort((a, b) => collator.compare(a.path, b.path));
}

function renderSongList() {
  const chevron = '<svg class="chev" viewBox="0 0 24 24" aria-hidden="true"><path d="M9 6l6 6-6 6"/></svg>';
  els.list.replaceChildren(
    ...songs.map((song, i) => {
      const li = document.createElement("li");
      li.dataset.search = normalize(song.title);
      const a = document.createElement("a");
      a.href = "#/" + encodePath(song.path);
      a.innerHTML = `<span class="num">${i + 1}</span><span class="name"></span>${chevron}`;
      const name = a.querySelector(".name");
      name.textContent = song.title;
      name.dir = "auto"; // Arabic titles read right to left
      li.append(a);
      return li;
    }),
  );
}

function normalize(text) {
  return text.normalize("NFD").replace(/[̀-ًͯ-ٰٟ]/g, "").toLowerCase();
}

els.search.addEventListener("input", () => {
  const q = normalize(els.search.value.trim());
  let shown = 0;
  for (const li of els.list.children) {
    const match = !q || li.dataset.search.includes(q);
    li.hidden = !match;
    if (match) shown++;
  }
  els.noResults.hidden = shown > 0;
});

// ---------------------------------------------------------------------------
// Views
// ---------------------------------------------------------------------------

function setStatus(html) {
  els.status.innerHTML = html;
}

function showLibrary() {
  closeViewer();
  els.title.textContent = "Choir Lyrics";
  document.title = "Choir Lyrics";
  els.back.hidden = true;
  els.tools.hidden = true;
  els.viewer.hidden = true;

  if (songs.length === 0) {
    els.library.hidden = true;
    setStatus(
      `${STAR_SVG}<strong>No songs yet</strong>Add PDF files to the <code>pdfs</code> folder of the repository and they'll appear here.`,
    );
    return;
  }
  setStatus("");
  els.library.hidden = false;
  if (songs.length > 8 && matchMedia("(hover: hover)").matches) els.search.focus({ preventScroll: true });
}

function route() {
  const hash = location.hash.replace(/^#\/?/, "");
  if (hash) {
    let path;
    try { path = decodeURIComponent(hash); } catch { path = ""; }
    const known = songs.find((s) => s.path === path);
    if (known || (songs.length === 0 && isSafePdfPath(path))) {
      openSong(known || { path, title: titleFromPath(path) });
      return;
    }
  }
  if (songs.length === 1) {
    openSong(songs[0]);
    return;
  }
  showLibrary();
}

els.back.addEventListener("click", () => {
  history.pushState(null, "", location.pathname + location.search);
  route();
});

window.addEventListener("hashchange", route);

// ---------------------------------------------------------------------------
// PDF viewer
// ---------------------------------------------------------------------------

function closeViewer() {
  openToken++;
  if (!viewer) return;
  viewer.observer.disconnect();
  for (const p of viewer.pages) p.task?.cancel();
  viewer.loadingTask.destroy();
  viewer = null;
  els.pages.replaceChildren();
  els.indicator.hidden = true;
}

async function openSong(song) {
  closeViewer();
  const token = openToken;

  els.library.hidden = true;
  els.viewer.hidden = false;
  els.tools.hidden = false;
  els.back.hidden = songs.length <= 1;
  els.title.textContent = song.title;
  document.title = song.title + " · Choir Lyrics";
  const url = PDF_DIR + encodePath(song.path);
  els.download.href = url;
  els.download.setAttribute("download", song.path.split("/").pop());
  setStatus("Loading…");
  window.scrollTo(0, 0);

  const loadingTask = pdfjsLib.getDocument({
    url,
    cMapUrl: PDFJS_BASE + "cmaps/",
    cMapPacked: true,
    standardFontDataUrl: PDFJS_BASE + "standard_fonts/",
    wasmUrl: PDFJS_BASE + "wasm/",
    iccUrl: PDFJS_BASE + "iccs/",
  });

  const observer = new IntersectionObserver(onIntersect, { rootMargin: "100% 0px" });
  viewer = { loadingTask, observer, pages: [], doc: null };

  let doc;
  try {
    doc = await loadingTask.promise;
    if (token !== openToken) return;
    viewer.doc = doc;

    const pdfPages = await Promise.all(
      Array.from({ length: doc.numPages }, (_, i) => doc.getPage(i + 1)),
    );
    if (token !== openToken) return;

    viewer.pages = pdfPages.map((page, i) => {
      const base = page.getViewport({ scale: 1 });
      const el = document.createElement("div");
      el.className = "page loading";
      el.dataset.index = String(i);
      el.setAttribute("role", "img");
      el.setAttribute("aria-label", `Page ${i + 1} of ${doc.numPages}`);
      return { page, el, baseW: base.width, baseH: base.height, cssScale: 0, renderedScale: 0, visible: false, task: null, canvas: null };
    });
  } catch (err) {
    if (token !== openToken) return;
    console.error(err);
    setStatus(
      `<strong>This PDF didn't open</strong>Check that the file is a valid PDF, then upload it again.` +
        `<br><small>${escapeHtml(err?.message || String(err))}</small>` +
        (songs.length > 1 ? '<br><br><a href="#">Back to all songs</a>' : ""),
    );
    return;
  }

  setStatus("");
  const banner = document.createElement("div");
  banner.className = "heading";
  banner.innerHTML = `${STAR_SVG}<h2 dir="auto"></h2><p></p>`;
  banner.querySelector("h2").textContent = song.title;
  banner.querySelector("p").textContent = doc.numPages === 1 ? "1 page" : `${doc.numPages} pages`;
  els.pages.replaceChildren(banner, ...viewer.pages.map((p) => p.el));
  layout();
  for (const p of viewer.pages) observer.observe(p.el);
  updateIndicator();
}

function escapeHtml(text) {
  return text.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
}

/** Width that one page may take up at 100% zoom. */
function availableWidth() {
  const cs = getComputedStyle(els.pages);
  const width = document.documentElement.clientWidth - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight);
  return Math.max(200, Math.min(width, MAX_FIT_WIDTH));
}

/** Size every page for the current screen width and zoom, then redraw what is on screen. */
function layout() {
  if (!viewer) return;
  const avail = availableWidth();
  for (const p of viewer.pages) {
    p.cssScale = (avail / p.baseW) * zoom;
    p.el.style.width = Math.floor(p.baseW * p.cssScale) + "px";
    p.el.style.height = Math.floor(p.baseH * p.cssScale) + "px";
    if (p.visible) renderPage(p);
  }
  els.zoomFit.textContent = Math.round(zoom * 100) + "%";
  els.zoomOut.disabled = zoom <= ZOOM_LEVELS[0];
  els.zoomIn.disabled = zoom >= ZOOM_LEVELS[ZOOM_LEVELS.length - 1];
}

async function renderPage(p) {
  const dpr = Math.min(window.devicePixelRatio || 1, 3);
  let scale = p.cssScale * dpr;
  const pixels = p.baseW * p.baseH * scale * scale;
  if (pixels > MAX_CANVAS_PIXELS) scale *= Math.sqrt(MAX_CANVAS_PIXELS / pixels);
  if (Math.abs(scale - p.renderedScale) < 0.001 && p.canvas) return;

  p.task?.cancel();
  const viewport = p.page.getViewport({ scale });
  // Draw into a fresh canvas and swap it in when done, so the old (blurry) image
  // stays visible during a zoom instead of flashing blank.
  const canvas = document.createElement("canvas");
  canvas.width = Math.floor(viewport.width);
  canvas.height = Math.floor(viewport.height);

  const task = p.page.render({ canvas, canvasContext: canvas.getContext("2d"), viewport });
  p.task = task;
  try {
    await task.promise;
  } catch (err) {
    if (err?.name !== "RenderingCancelledException") console.error(err);
    return;
  } finally {
    if (p.task === task) p.task = null;
  }
  if (p.canvas) p.canvas.replaceWith(canvas);
  else p.el.append(canvas);
  p.canvas = canvas;
  p.renderedScale = scale;
  p.el.classList.remove("loading");
}

/** Free the memory of a page that has scrolled far away (only matters for long PDFs). */
function releasePage(p) {
  p.task?.cancel();
  if (!p.canvas) return;
  p.canvas.width = p.canvas.height = 0;
  p.canvas.remove();
  p.canvas = null;
  p.renderedScale = 0;
  p.el.classList.add("loading");
}

function onIntersect(entries) {
  if (!viewer) return;
  for (const entry of entries) {
    const p = viewer.pages[Number(entry.target.dataset.index)];
    if (!p) continue;
    p.visible = entry.isIntersecting;
    if (p.visible) renderPage(p);
    else if (viewer.pages.length > 20) releasePage(p);
  }
}

// ----- Zoom, keeping the spot the reader is looking at in place -----

function captureAnchor() {
  if (!viewer?.pages.length) return null;
  const top = els.viewer.getBoundingClientRect().top;
  const barBottom = Math.max(top, document.querySelector(".topbar").getBoundingClientRect().bottom);
  const p = viewer.pages.find((pg) => pg.el.getBoundingClientRect().bottom > barBottom) || viewer.pages[0];
  const rect = p.el.getBoundingClientRect();
  const sx = els.viewer.scrollWidth - els.viewer.clientWidth;
  return {
    p,
    frac: (barBottom - rect.top) / rect.height,
    barBottom,
    xFrac: sx > 0 ? els.viewer.scrollLeft / sx : 0.5,
  };
}

function restoreAnchor(a) {
  if (!a) return;
  const rect = a.p.el.getBoundingClientRect();
  window.scrollBy(0, rect.top + a.frac * rect.height - a.barBottom);
  const sx = els.viewer.scrollWidth - els.viewer.clientWidth;
  els.viewer.scrollLeft = sx * a.xFrac;
}

function setZoom(next) {
  next = Math.min(ZOOM_LEVELS[ZOOM_LEVELS.length - 1], Math.max(ZOOM_LEVELS[0], next));
  if (next === zoom || !viewer) return;
  const anchor = captureAnchor();
  zoom = next;
  layout();
  restoreAnchor(anchor);
}

function stepZoom(dir) {
  const i = ZOOM_LEVELS.findIndex((z) => z >= zoom - 1e-6);
  const idx = dir > 0 ? (ZOOM_LEVELS[i] > zoom + 1e-6 ? i : i + 1) : i - 1;
  setZoom(ZOOM_LEVELS[Math.max(0, Math.min(ZOOM_LEVELS.length - 1, idx))]);
}

els.zoomIn.addEventListener("click", () => stepZoom(1));
els.zoomOut.addEventListener("click", () => stepZoom(-1));
els.zoomFit.addEventListener("click", () => setZoom(1));

document.addEventListener("keydown", (e) => {
  if (!viewer || e.target instanceof HTMLInputElement) return;
  if (e.ctrlKey || e.metaKey || e.altKey) return;
  if (e.key === "+" || e.key === "=") stepZoom(1);
  else if (e.key === "-" || e.key === "_") stepZoom(-1);
  else if (e.key === "0") setZoom(1);
  else return;
  e.preventDefault();
});

// ----- Re-fit pages when the screen is resized or rotated -----

let lastWidth = document.documentElement.clientWidth;
let resizeTimer;
window.addEventListener("resize", () => {
  clearTimeout(resizeTimer);
  resizeTimer = setTimeout(() => {
    const width = document.documentElement.clientWidth;
    if (width === lastWidth) return; // mobile address bar showing/hiding only changes the height
    lastWidth = width;
    const anchor = captureAnchor();
    layout();
    restoreAnchor(anchor);
  }, 150);
});

// ----- "Page 2 / 5" indicator -----

let indicatorTimer;
function updateIndicator() {
  if (!viewer || viewer.pages.length < 2) {
    els.indicator.hidden = true;
    return;
  }
  const middle = window.innerHeight / 2;
  let current = 1;
  for (const p of viewer.pages) {
    const r = p.el.getBoundingClientRect();
    if (r.top <= middle) current = Number(p.el.dataset.index) + 1;
    else break;
  }
  els.indicator.textContent = `${current} / ${viewer.pages.length}`;
  els.indicator.hidden = false;
  els.indicator.classList.remove("faded");
  clearTimeout(indicatorTimer);
  indicatorTimer = setTimeout(() => els.indicator.classList.add("faded"), 1500);
}

window.addEventListener("scroll", updateIndicator, { passive: true });

// ---------------------------------------------------------------------------
// Start
// ---------------------------------------------------------------------------

setStatus("Loading…");
songs = await loadSongs();
renderSongList();
route();
