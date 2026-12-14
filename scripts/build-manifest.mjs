#!/usr/bin/env node
// Writes pdfs/index.json: the list of every PDF in the pdfs/ folder (subfolders included).
// The website reads this file to know which songs exist. The GitHub Pages workflow runs
// this script automatically on every push, so you normally never need to run it yourself.
//
//   node scripts/build-manifest.mjs

import { readdir, writeFile } from "node:fs/promises";
import { join, relative, sep } from "node:path";
import { fileURLToPath } from "node:url";

const pdfDir = fileURLToPath(new URL("../pdfs/", import.meta.url));

async function walk(dir) {
  const out = [];
  for (const entry of await readdir(dir, { withFileTypes: true })) {
    if (entry.name.startsWith(".")) continue;
    const full = join(dir, entry.name);
    if (entry.isDirectory()) out.push(...(await walk(full)));
    else if (/\.pdf$/i.test(entry.name)) out.push(relative(pdfDir, full).split(sep).join("/"));
  }
  return out;
}

const collator = new Intl.Collator(undefined, { numeric: true, sensitivity: "base" });
const files = (await walk(pdfDir)).sort(collator.compare);

await writeFile(join(pdfDir, "index.json"), JSON.stringify({ files }, null, 2) + "\n");
console.log(`pdfs/index.json: ${files.length} PDF file(s)`);
for (const f of files) console.log("  " + f);
