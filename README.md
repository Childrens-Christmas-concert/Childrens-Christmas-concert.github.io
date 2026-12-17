# Christmas concert programme

A one-page website showing the concert's songs in running order, with who sings each one.
Built for phones: families can see what's next and search for their child's name.

## Changing the songs

**Everything on the page comes from [`songs.txt`](songs.txt).** To edit it on github.com:

1. Open `songs.txt` and click the pencil icon (**Edit this file**).
2. Make your changes.
3. Click **Commit changes**. The website updates about a minute later.

Each song is one line, in the order it's sung:

```
Little Drummer Boy | Michel Akiki – Kate Massoud
Les anges dans nos campagnes / يا رعاة | Choir
* Introduction | Marianne Elkhoury
```

- Put `|` between the song name and the soloists.
- Separate several soloists with `–` or a comma. The site shows them as
  "Michel Akiki and Clarita Khoury".
- Write `Choir` after the `|` (or `—`, or nothing) when the whole choir sings. The site shows "Full choir".
- Start the line with `*` for a part that is not a song (prayer, introduction, closing).
  It is shown in italics, with the people named after the `|`.
- Song names can be in Arabic, French or English.
- To change the order, move lines up or down. Numbers are added automatically.
- The `Title:` and `Subtitle:` lines at the top set the heading.
- `Musician: Guitar | Charbel Ziade – Laeticia Massoud` lines list the musicians at the
  bottom of the page, in the order written.
- Lines starting with `#` are notes and don't appear on the site.

## Features

- Running order with soloists, numbered automatically
- **Follow along**: tap a song when it starts and it's marked "Now singing"; a bar at the bottom
  shows what's next, with Next and Previous buttons. Each phone keeps its own place.
- **Find a singer or song**: search ignores accents and capitals ("lumiere" finds "lumière"),
  and the address updates (for example `…/?q=rena`) so you can share a link to one singer's songs
- The Star of Bethlehem's ray runs down the programme to a stable in Bethlehem. Its light travels
  down the ray as you scroll and the town's windows light up when it arrives. Tap the star to
  send a bead of light down to the stable.
- Gentle snowfall, with a "Pause the snow" button at the bottom of the page
- A nativity picture at the top, if [`images/nativity.jpg`](images/) exists
- Animation is switched off for people who have "reduce motion" turned on
- Prints as a plain black-on-white programme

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
| `index.html`, `css/style.css`, `js/app.js`, `js/sky.js` | The website (plain HTML/CSS/JS, no build step); `sky.js` draws the snow and sparkles |
| `images/` | The nativity picture, `nativity.jpg` (optional) |
| `fonts/` | IM Fell English, plus EB Garamond's digits for song names (both SIL Open Font License) |
| `.github/workflows/deploy.yml` | Publishes the site to GitHub Pages |
