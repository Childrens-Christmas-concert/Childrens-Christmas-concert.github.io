# Choir Lyrics

A simple website that shows the choir's lyrics PDFs. Pages are drawn sharp at the width of the
screen, so they're easy to read on a phone, and you can scroll through every page.

## Adding or changing lyrics

**Put PDF files in the [`pdfs/`](pdfs/) folder.** That's the only step. Every PDF there appears
on the site, with its file name as the song title. See [`pdfs/README.md`](pdfs/README.md) for
naming tips (ordering, subfolders).

To remove a song, delete its PDF. To replace one, upload a new file with the same name.

## Features

- Song list with search (shown when there is more than one PDF; a single PDF opens straight away)
- Pages fill the width of the phone; they re-fit when you rotate it
- Zoom in and out (− / + buttons, or the `-` `+` `0` keys); pinch-zoom also works
- Christmas look: a night sky over Bethlehem with a single glowing star, titles set in IM Fell
  English (an old English printing-type revival). The PDF pages stay plain white for readability.
- "Dark pages" button for dim rooms (white pages turn dark, text turns light)
- Page counter ("2 / 5") while scrolling, and a download button for the original PDF
- Each song has its own link (e.g. `…/#/Amazing%20Grace.pdf`) that you can share
- No external services or CDNs: PDF.js is included in [`vendor/pdfjs/`](vendor/pdfjs/)

## Publishing with GitHub Pages (one-time setup)

1. On GitHub, open the repository's **Settings → Pages**.
2. Under **Build and deployment → Source**, choose **GitHub Actions**.
3. Push to the `main` branch (or run the **Deploy website to GitHub Pages** workflow from the
   **Actions** tab).

The site will be at `https://<your-username>.github.io/choir-lyrics/`. After that, every push
to `main` (including uploading PDFs on github.com) redeploys it within about a minute.

## Previewing on your computer

```sh
python3 -m http.server 8000
# then open http://localhost:8000
```

That lists the PDFs placed directly in `pdfs/`. To include PDFs in subfolders as well, first run
`node scripts/build-manifest.mjs`, which writes the full list to `pdfs/index.json`.

## How it works

| Path | What it is |
| --- | --- |
| `index.html`, `css/`, `js/app.js` | The website (plain HTML/CSS/JS, no build step) |
| `pdfs/` | Your lyrics PDFs |
| `scripts/build-manifest.mjs` | Writes `pdfs/index.json`, the list of PDFs the site reads |
| `.github/workflows/deploy.yml` | Builds that list and publishes the site to GitHub Pages |
| `fonts/` | IM Fell English (SIL Open Font License), used for titles |
| `vendor/pdfjs/` | [PDF.js](https://mozilla.github.io/pdf.js/) 6.5.438 (Apache-2.0), which draws the PDFs |

Browsers on phones can't show a PDF embedded in a page, so the site draws each page itself with
PDF.js at the screen's full pixel density.
