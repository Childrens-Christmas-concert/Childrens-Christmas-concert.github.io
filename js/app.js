// Builds the programme from songs.txt. To change the songs, edit songs.txt; nothing here.

import { burst, setSnow, canAnimate } from "./sky.js";

/** The nativity picture. If this file isn't in the repository, the page simply has no picture. */
const SCENE_IMAGE = "images/nativity.jpg";

const root = document.documentElement;
const $ = (id) => document.getElementById(id);
const els = {
  title: $("title"),
  subtitle: $("subtitle"),
  search: $("search"),
  hint: $("hint"),
  songs: $("songs"),
  noMatch: $("noMatch"),
  noMatchText: $("noMatchText"),
  clear: $("clearSearch"),
  status: $("status"),
  programme: $("programme"),
  ray: $("ray"),
  pulse: $("rayPulse"),
  starBtn: $("starBtn"),
  footer: $("bethlehem"),
  band: $("band"),
  bandList: $("bandList"),
  stable: $("stable"),
  snowToggle: $("snowToggle"),
  sceneImg: $("sceneImg"),
  nowBar: $("nowBar"),
  nowTitle: $("nowTitle"),
  nowNext: $("nowNext"),
  prev: $("prevSong"),
  next: $("nextSong"),
  stop: $("stopFollow"),
};

/** Arabic letters need a little more line height than Latin ones. */
const ARABIC = /[\u0600-\u06FF]/;

const names = new Intl.ListFormat("en-GB", { style: "long", type: "conjunction" });

// ---------------------------------------------------------------------------
// Reading songs.txt
// ---------------------------------------------------------------------------

/**
 * songs.txt format:
 *   # note                      ignored
 *   Title: Christmas Recital    page title (also "Subtitle:")
 *   Song name | A – B, C        a song and its soloists
 *   Song name | Choir           the whole choir (also: —, nothing after |, or no |)
 *   * Introduction | A          a part that is not a song (prayer, introduction, closing)
 *   Musician: Guitar | A – B    a musician, listed at the bottom of the page
 */
function parseProgramme(text) {
  const programme = { title: "", subtitle: "", songs: [], musicians: [] };

  for (const raw of text.split(/\r?\n/)) {
    const line = raw.trim();
    if (!line || line.startsWith("#")) continue;

    const musician = line.match(/^musicians?\s*:\s*(.*)$/i);
    if (musician) {
      const [instrument, who = ""] = musician[1].split("|").map((s) => s.trim());
      const players = splitNames(who);
      if (instrument && players.length) programme.musicians.push({ instrument, players });
      continue;
    }

    const setting = line.match(/^(title|subtitle)\s*:\s*(.*)$/i);
    if (setting) {
      programme[setting[1].toLowerCase()] = setting[2].trim();
      continue;
    }

    const moment = line.startsWith("*");
    const entry = moment ? line.replace(/^\*+\s*/, "") : line;
    const bar = entry.indexOf("|");
    const title = (bar === -1 ? entry : entry.slice(0, bar)).trim();
    const who = bar === -1 ? "" : entry.slice(bar + 1).trim();
    if (!title) continue;

    const soloists = /^[-–—\s]*$/.test(who) || /^(the\s+)?(full\s+)?(choir|chorale)$/i.test(who)
      ? []
      : splitNames(who);

    programme.songs.push({ title, soloists, moment });
  }
  return programme;
}

/** "A – B, C" → ["A", "B", "C"] */
function splitNames(text) {
  return text
    .split(/\s+[-–—]+\s+|\s*[,/&]\s*|\s+and\s+/)
    .map((n) => n.trim())
    .filter((n) => n && !/^[-–—]+$/.test(n));
}

/** Fills in the musicians at the bottom of the page. */
function renderBand() {
  const rows = programme.musicians.map(({ instrument, players }) => {
    const row = document.createElement("div");
    const dt = document.createElement("dt");
    const dd = document.createElement("dd");
    dt.textContent = instrument;
    dd.textContent = names.format(players);
    row.append(dt, dd);
    return row;
  });
  els.bandList.replaceChildren(...rows);
  els.band.hidden = rows.length === 0;
}

// ---------------------------------------------------------------------------
// Search (accent- and case-insensitive, so "levons" finds "Levons", "noel" finds "Noël")
// ---------------------------------------------------------------------------

function fold(text) {
  return text.normalize("NFD").replace(/[̀-ًͯ-ٰٟ]/g, "").toLowerCase();
}

/** Appends `text` to `parent`, wrapping the part that matches `query` in <mark>. */
function appendHighlighted(parent, text, query) {
  if (!query) {
    parent.append(text);
    return;
  }
  // Fold character by character, remembering where each folded character came from,
  // so a match in the folded text can be mapped back onto the original.
  let folded = "";
  const origin = [];
  for (let i = 0; i < text.length; i++) {
    for (const ch of fold(text[i])) {
      folded += ch;
      origin.push(i);
    }
  }
  const at = folded.indexOf(query);
  if (at === -1) {
    parent.append(text);
    return;
  }
  const start = origin[at];
  const end = origin[at + query.length - 1] + 1;
  const mark = document.createElement("mark");
  mark.textContent = text.slice(start, end);
  parent.append(text.slice(0, start), mark, text.slice(end));
}

// ---------------------------------------------------------------------------
// Rendering
// ---------------------------------------------------------------------------

let programme = { title: "", subtitle: "", songs: [], musicians: [] };

/** Index of the song being sung now while following along, or null. */
let current = null;

function render() {
  const query = fold(els.search.value.trim());
  const items = [];

  programme.songs.forEach((song, i) => {
    const everyone = song.soloists.length === 0 && !song.moment;
    if (
      query &&
      !fold(song.title).includes(query) &&
      !song.soloists.some((n) => fold(n).includes(query)) &&
      !(everyone && "full choir".includes(query))
    ) return;

    const li = document.createElement("li");
    li.className = song.moment ? "song moment" : "song";
    li.dataset.index = String(i);
    li.innerHTML = `<span class="num" aria-hidden="true">${i + 1}</span><svg class="spark" aria-hidden="true"><use href="#spark"/></svg>`;

    const h2 = document.createElement("h2");
    if (ARABIC.test(song.title)) h2.className = "has-arabic";
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "song-btn";
    btn.dir = "auto";
    btn.title = song.moment ? "Mark as the part happening now" : "Mark as the song being sung now";
    appendHighlighted(btn, song.title, query);
    h2.append(btn);

    // A part that is not a song and names nobody (say, an interval) has no second line.
    const who = document.createElement("p");
    if (song.soloists.length === 0) {
      who.className = "who choir";
      appendHighlighted(who, "Full choir", query);
      who.hidden = song.moment;
    } else {
      who.className = "who";
      for (const part of names.formatToParts(song.soloists)) {
        if (part.type === "element") appendHighlighted(who, part.value, query);
        else who.append(part.value);
      }
    }

    li.append(h2, who);
    items.push(li);
  });

  els.songs.replaceChildren(...items);

  const nothing = query && items.length === 0;
  els.noMatch.hidden = !nothing;
  if (nothing) els.noMatchText.textContent = `No singer or song matches “${els.search.value.trim()}”.`;

  applyFollowState();
  queueLight();
}

// Keep the search in the address (…/?q=rena) so a family can share a link to their child.
function syncQueryToUrl() {
  const q = els.search.value.trim();
  const url = new URL(location.href);
  if (q) url.searchParams.set("q", q);
  else url.searchParams.delete("q");
  history.replaceState(null, "", url);
}

els.search.addEventListener("input", () => {
  render();
  syncQueryToUrl();
});

els.clear.addEventListener("click", () => {
  els.search.value = "";
  render();
  syncQueryToUrl();
  els.search.focus();
});

// ---------------------------------------------------------------------------
// Following along: tap a song when it starts; Next moves to the one after
// ---------------------------------------------------------------------------

const FOLLOW_KEY = "nowSinging";
const FOLLOW_KEEP_MS = 6 * 60 * 60 * 1000; // forget the place after six hours

function saveFollow() {
  try {
    if (current === null) localStorage.removeItem(FOLLOW_KEY);
    else localStorage.setItem(FOLLOW_KEY, JSON.stringify({ i: current, title: programme.songs[current].title, at: Date.now() }));
  } catch { /* private browsing: following still works, it just isn't remembered */ }
}

function restoreFollow() {
  try {
    const saved = JSON.parse(localStorage.getItem(FOLLOW_KEY) || "null");
    if (saved && Date.now() - saved.at < FOLLOW_KEEP_MS && programme.songs[saved.i]?.title === saved.title) current = saved.i;
  } catch { /* nothing saved */ }
}

/** Marks the current song (and those already sung) in the list, and updates the bar. */
function applyFollowState() {
  for (const li of els.songs.children) {
    const i = Number(li.dataset.index);
    const isNow = i === current;
    li.classList.toggle("now", isNow);
    li.classList.toggle("sung", current !== null && i < current);
    li.querySelector(".song-btn").setAttribute("aria-pressed", String(isNow));

    const label = li.querySelector(".now-label");
    if (isNow && !label) {
      const p = document.createElement("p");
      p.className = "now-label";
      p.textContent = programme.songs[i].moment ? "Now" : "Now singing";
      li.querySelector("h2").after(p);
    } else if (!isNow && label) {
      label.remove();
    }
  }

  const following = current !== null;
  root.classList.toggle("following", following);
  els.nowBar.hidden = !following;
  els.hint.hidden = following;
  if (following) {
    const next = programme.songs[current + 1];
    els.nowTitle.textContent = `${current + 1}. ${programme.songs[current].title}`;
    els.nowNext.textContent = next ? `Next: ${next.title}` : "Last song";
    els.prev.disabled = current === 0;
    els.next.disabled = !next;
  }
}

function setCurrent(index, { reveal = false } = {}) {
  current = index;
  saveFollow();
  applyFollowState();
  queueLight();
  if (reveal && index !== null) {
    els.songs
      .querySelector(`[data-index="${index}"]`)
      ?.scrollIntoView({ block: "center", behavior: canAnimate() ? "smooth" : "auto" });
  }
}

els.songs.addEventListener("click", (e) => {
  const btn = e.target.closest(".song-btn");
  if (!btn) return;
  const index = Number(btn.closest(".song").dataset.index);
  setCurrent(index === current ? null : index);
});

els.prev.addEventListener("click", () => current > 0 && setCurrent(current - 1, { reveal: true }));
els.next.addEventListener("click", () => current < programme.songs.length - 1 && setCurrent(current + 1, { reveal: true }));
els.stop.addEventListener("click", () => setCurrent(null));

// ---------------------------------------------------------------------------
// The light on the ray: it travels down as the page scrolls, lighting each
// song's spark as it passes and waking Bethlehem when it arrives
// ---------------------------------------------------------------------------

let lightQueued = false;

function queueLight() {
  if (lightQueued) return;
  lightQueued = true;
  requestAnimationFrame(() => {
    lightQueued = false;
    updateLight();
  });
}

function updateLight() {
  const ray = els.ray.getBoundingClientRect();
  const maxScroll = root.scrollHeight - window.innerHeight;
  const progress = maxScroll > 4 ? Math.min(1, Math.max(0, window.scrollY / maxScroll)) : 1;

  // The light's head sits a little below the middle of the screen at the top of
  // the page and reaches the very bottom of the screen at the end of the page.
  const line = window.innerHeight * (0.62 + 0.4 * progress);
  const lit = Math.max(0, Math.min(ray.height, line - ray.top));

  root.style.setProperty("--lit", `${lit.toFixed(1)}px`);
  for (const li of els.songs.children) {
    li.classList.toggle("lit", li.getBoundingClientRect().top + 25 <= line);
  }
  els.footer.classList.toggle("arrived", ray.height > 0 && lit >= ray.height - 3);

  // The picture at the top scrolls more slowly than the page.
  if (canAnimate()) root.style.setProperty("--scroll", String(Math.min(window.scrollY, 900).toFixed(0)));
}

window.addEventListener("scroll", queueLight, { passive: true });
window.addEventListener("resize", queueLight);
new ResizeObserver(queueLight).observe(els.programme);

// ---------------------------------------------------------------------------
// Tapping the star sends a bead of light down the ray to the stable
// ---------------------------------------------------------------------------

function bless() {
  els.footer.classList.add("blessed");
  const stable = els.stable.getBoundingClientRect();
  if (stable.top < window.innerHeight && stable.bottom > 0) {
    burst(stable.left + stable.width / 2, stable.top + stable.height * 0.7, 18);
  }
  setTimeout(() => els.footer.classList.remove("blessed"), 2200);
}

els.starBtn.addEventListener("click", () => {
  const star = els.starBtn.getBoundingClientRect();
  burst(star.left + star.width / 2, star.top + star.height * 0.46);

  if (!canAnimate()) {
    bless();
    return;
  }

  const length = els.ray.offsetHeight;
  const duration = Math.min(3400, Math.max(1500, length * 1.2));
  const beadHeight = els.pulse.offsetHeight;
  els.pulse
    .animate(
      [
        { transform: `translateY(${-beadHeight}px)`, opacity: 0 },
        { opacity: 1, offset: 0.06 },
        { transform: `translateY(${length - beadHeight}px)`, opacity: 1 },
      ],
      { duration, easing: "linear" },
    )
    .finished.then(bless, () => {});

  // Each song's spark flashes as the bead passes it.
  const rayTop = els.ray.getBoundingClientRect().top;
  for (const li of els.songs.children) {
    const at = li.getBoundingClientRect().top + 25 - rayTop;
    setTimeout(() => {
      li.classList.add("flash");
      setTimeout(() => li.classList.remove("flash"), 700);
    }, (duration * at) / length);
  }
});

// ---------------------------------------------------------------------------
// Snow
// ---------------------------------------------------------------------------

function storedSnowChoice() {
  try { return localStorage.getItem("snow"); } catch { return null; }
}

let snowOn = storedSnowChoice() !== "off";

function applySnow() {
  setSnow(snowOn);
  els.snowToggle.textContent = snowOn ? "Pause the snow" : "Let it snow";
}

if (canAnimate()) {
  els.snowToggle.hidden = false;
  applySnow();
  els.snowToggle.addEventListener("click", () => {
    snowOn = !snowOn;
    try { localStorage.setItem("snow", snowOn ? "on" : "off"); } catch { /* not remembered */ }
    applySnow();
  });
}

// ---------------------------------------------------------------------------
// Start
// ---------------------------------------------------------------------------

// The picture: shown if images/nativity.jpg exists. Wait for it briefly so the
// page doesn't jump when it appears, but never hold the programme up for long.
const sceneSettled = new Promise((resolve) => {
  els.sceneImg.addEventListener("load", () => {
    root.classList.add("has-scene");
    queueLight();
    resolve();
  });
  els.sceneImg.addEventListener("error", () => {
    els.sceneImg.remove();
    resolve();
  });
  els.sceneImg.src = SCENE_IMAGE;
  setTimeout(resolve, 1200);
});

const songsLoaded = (async () => {
  try {
    const res = await fetch("songs.txt", { cache: "no-cache" });
    if (!res.ok) throw new Error(`songs.txt returned ${res.status}`);
    programme = parseProgramme(await res.text());
  } catch (err) {
    console.error(err);
    els.status.textContent =
      "The song list didn't load. Refresh the page. If it still doesn't appear, check that songs.txt is in the repository.";
  }
})();

await Promise.all([songsLoaded, sceneSettled]);

if (programme.title) {
  els.title.textContent = programme.title;
  document.title = programme.title;
}
els.subtitle.textContent = programme.subtitle;
renderBand();
if (!els.status.textContent && programme.songs.length === 0) {
  els.status.textContent = "No songs yet. Add them to songs.txt, one per line.";
}
els.hint.hidden = programme.songs.length === 0;

els.search.value = new URLSearchParams(location.search).get("q") || "";
restoreFollow();

// The light's first run down the ray is slow ("intro"); after that it tracks the scroll.
root.classList.add("intro", "ready");
render();
setTimeout(() => root.classList.remove("intro"), 2600);
