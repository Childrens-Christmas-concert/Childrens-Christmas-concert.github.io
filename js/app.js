// Builds the programme from songs.txt. To change the songs, edit songs.txt; nothing here.

const $ = (id) => document.getElementById(id);
const els = {
  title: $("title"),
  subtitle: $("subtitle"),
  search: $("search"),
  songs: $("songs"),
  noMatch: $("noMatch"),
  noMatchText: $("noMatchText"),
  clear: $("clearSearch"),
  status: $("status"),
};

const names = new Intl.ListFormat("en-GB", { style: "long", type: "conjunction" });

// ---------------------------------------------------------------------------
// Reading songs.txt
// ---------------------------------------------------------------------------

/**
 * songs.txt format:
 *   # note                      ignored
 *   Title: Christmas Recital    page title (also "Subtitle:")
 *   Song name | A – B, C        a song and its soloists
 *   Song name | —               the whole choir (also: nothing after |, or no |)
 */
function parseProgramme(text) {
  const programme = { title: "", subtitle: "", songs: [] };

  for (const raw of text.split(/\r?\n/)) {
    const line = raw.trim();
    if (!line || line.startsWith("#")) continue;

    const setting = line.match(/^(title|subtitle)\s*:\s*(.*)$/i);
    if (setting) {
      programme[setting[1].toLowerCase()] = setting[2].trim();
      continue;
    }

    const bar = line.indexOf("|");
    const title = (bar === -1 ? line : line.slice(0, bar)).trim();
    const who = bar === -1 ? "" : line.slice(bar + 1).trim();
    if (!title) continue;

    const soloists = /^[-–—\s]*$/.test(who)
      ? []
      : who.split(/\s+[-–—]+\s+|\s*[,/&]\s*/).map((n) => n.trim()).filter((n) => n && !/^[-–—]+$/.test(n));

    programme.songs.push({ title, soloists });
  }
  return programme;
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
    const f = fold(text[i]);
    for (const ch of f) {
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

let programme = { title: "", subtitle: "", songs: [] };

function render() {
  const query = fold(els.search.value.trim());
  const items = [];

  programme.songs.forEach((song, i) => {
    if (query && !fold(song.title).includes(query) && !song.soloists.some((n) => fold(n).includes(query))) return;

    const li = document.createElement("li");
    li.className = "song";
    li.innerHTML = `<span class="num" aria-hidden="true">${i + 1}</span><svg class="spark" aria-hidden="true"><use href="#spark"/></svg>`;

    const h2 = document.createElement("h2");
    h2.dir = "auto";
    appendHighlighted(h2, song.title, query);

    const who = document.createElement("p");
    if (song.soloists.length === 0) {
      who.className = "who choir";
      who.textContent = "Full choir";
    } else {
      who.className = "who";
      for (const part of names.formatToParts(song.soloists)) {
        if (part.type === "element") appendHighlighted(who, part.value, query);
        else who.append(part.value);
      }
    }

    li.setAttribute("aria-label", `${i + 1}. ${song.title}. ${song.soloists.length ? names.format(song.soloists) : "Full choir"}`);
    li.append(h2, who);
    items.push(li);
  });

  els.songs.replaceChildren(...items);

  const nothing = query && items.length === 0;
  els.noMatch.hidden = !nothing;
  if (nothing) els.noMatchText.textContent = `No singer or song matches “${els.search.value.trim()}”.`;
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
// Start
// ---------------------------------------------------------------------------

try {
  const res = await fetch("songs.txt", { cache: "no-cache" });
  if (!res.ok) throw new Error(`songs.txt returned ${res.status}`);
  programme = parseProgramme(await res.text());
} catch (err) {
  console.error(err);
  els.status.textContent =
    "The song list didn't load. Refresh the page. If it still doesn't appear, check that songs.txt is in the repository.";
}

if (programme.title) {
  els.title.textContent = programme.title;
  document.title = programme.title;
}
els.subtitle.textContent = programme.subtitle;
if (!els.status.textContent && programme.songs.length === 0) {
  els.status.textContent = "No songs yet. Add them to songs.txt, one per line.";
}

els.search.value = new URLSearchParams(location.search).get("q") || "";
render();
