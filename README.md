# Christmas Recital programme

A one-page website showing the recital's songs in running order, with who sings each one.
Built for phones: families can see what's next and search for their child's name.

## Changing the songs

**Everything on the page comes from [`songs.txt`](songs.txt).** To edit it on github.com:

1. Open `songs.txt` and click the pencil icon (**Edit this file**).
2. Make your changes.
3. Click **Commit changes**. The website updates about a minute later.

Each song is one line, in the order it's sung:

```
Little Drummer Boy | Michel Akiki – Clarita Khoury
Les anges dans nos campagnes | —
```

- Put `|` between the song name and the soloists.
- Separate several soloists with `–` or a comma. The site shows them as
  "Michel Akiki and Clarita Khoury".
- Write `—` after the `|` (or leave it empty) when the whole choir sings. The site shows "Full choir".
- To change the order, move lines up or down. Numbers are added automatically.
- The `Title:` and `Subtitle:` lines at the top set the heading.
- Lines starting with `#` are notes and don't appear on the site.

## Features

- Running order with soloists, numbered automatically
- **Find a singer or song**: search ignores accents and capitals ("lumiere" finds "lumière"),
  and the address updates (for example `…/?q=rena`) so you can share a link to one singer's songs
- Christmas look: the Star of Bethlehem's ray runs down the programme and comes to rest on a
  stable in Bethlehem; titles set in IM Fell English
- Prints as a plain black-on-white programme
- Respects "reduce motion" settings; works on any screen size

## Publishing

The site is published with GitHub Pages by [`.github/workflows/deploy.yml`](.github/workflows/deploy.yml)
on every push to `main`. One-time setup (already done for this repository): **Settings → Pages →
Source: GitHub Actions**.

## Previewing on your computer

```sh
python3 -m http.server 8000
# then open http://localhost:8000
```

(Opening `index.html` directly from disk won't load `songs.txt`; use the command above.)

## Files

| Path | What it is |
| --- | --- |
| `songs.txt` | The programme: title and songs. The only file you need to edit |
| `index.html`, `css/style.css`, `js/app.js` | The website (plain HTML/CSS/JS, no build step) |
| `fonts/` | IM Fell English, plus EB Garamond's digits for song names (both SIL Open Font License) |
| `.github/workflows/deploy.yml` | Publishes the site to GitHub Pages |
