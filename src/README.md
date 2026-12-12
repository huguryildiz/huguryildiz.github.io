# Astro source

The build of huguryildiz.com, with [Astro](https://astro.build). The Astro project lives at the
repository root; `.github/workflows/deploy.yml` builds it, adds the CV PDF and publishes `dist/`
to GitHub Pages.

## What it builds

Every page the Jekyll site publishes, at the same address:

| Address | Source |
| --- | --- |
| `/` | `src/pages/index.astro` (hero from `src/fragments/hero-uwsn.html`) |
| `/research/` | `src/pages/research.astro`, map in `src/components/ResearchMap.astro` |
| `/publications/` | `src/pages/publications.astro`, filters in `src/scripts/publications.js` and copy controls in `src/scripts/bib-copy.js` |
| `/publications/<key>.bib`, `/publications/all.bib` | `src/pages/publications/[key].bib.ts` and `src/lib/publications.ts` |
| `/assets/css/redesign.min.css` | Minified from `public/assets/css/redesign.css` at build time |
| `/cv/`, `/service/`, `/teaching/`, `/students/` | `src/pages/*.astro`, data from `data/cv.yml` |
| `/software/` | `src/pages/software.astro` and `data/software.yml` (also used by the PDF CV) |
| `/terms/`, `/404.html` | `src/pages/*.astro` |
| `/stats/` | `src/pages/stats.astro`, script in `src/scripts/stats.js` |
| `/writing/`, `/writing/<slug>/` | `src/pages/writing/`, one page per `src/content/writing/*.md` |
| `/feed.xml`, `/sitemap.xml` | `src/pages/feed.xml.ts`, `src/pages/sitemap.xml.ts` |

`src/layouts/Academic.astro` is the shared page shell (port of `_layouts/academic.html`).
It writes the head metadata that jekyll-seo-tag used to produce: title, Open Graph,
Twitter and JSON-LD.

## Where the inputs live

- posts in `src/content/writing/` (content collection in `src/content.config.ts`; its schema
  fails the build when a front matter field is missing or malformed);
- YAML and JSON in `../data/` (`readData` in `src/lib/site.ts`); the weekly Scholar and daily
  GoatCounter snapshots are in `../data/metrics/` and reach the pages unchanged;
- the SVG symbols, favicon, analytics and hero fragments in `src/fragments/`, imported as
  raw HTML;
- `../public/` holds `assets/`, `files/`, `robots.txt`, `CNAME` and a link to the root
  `LICENSE`; it is copied into `dist/` as is.

The page bodies themselves are Astro files. `_layouts/`, `_pages/` and `index.md` are the
former Jekyll sources and are no longer built: edit the matching `.astro` file instead.

## Parity with the Jekyll output

The port aims at identical pages. Details that keep it so:

- Post dates are shown and stamped in the Europe/Istanbul timezone; a date-only value
  means local midnight, as in Jekyll.
- Titles and descriptions in metadata and feed titles get typographic quotes, as
  jekyll-seo-tag's and jekyll-feed's `smartify` gave them; visible page titles stay as
  written.
- "min read" counts whitespace-separated tokens of the rendered HTML, as Liquid's
  `number_of_words` did, including the class kramdown put on inline code.
- A post without `image` uses `/assets/images/og-default.jpg`, the posts default
  the Jekyll site used.
- A post with `published: false` or a date in the future is left out, and a `slug` in
  front matter replaces the file-name slug, as Jekyll does.
- Code blocks get no syntax colouring; the site CSS styles none.
- The footer names Astro instead of Jekyll.

Deliberate differences from Jekyll:

- Text from `data/*.yml` is rendered as plain text. Liquid printed it as raw HTML, so
  markup such as `<i>…</i>` in a YAML string would now show literally. No current field
  holds markup.
- Every post must carry `title`, `date`, `description` and `excerpt`; a missing field fails
  the build instead of falling back to a generated excerpt.

Known gaps: metadata smartening handles quotes and dashes only (no Markdown stripping),
and a post with fenced code may differ from Jekyll by a minute in "min read". No current
post is affected.

## Build

Astro needs Node 22.23.4 or newer. The Homebrew Node (`/opt/homebrew/bin/node`) is new
enough; an older `node` earlier on `PATH` makes Astro refuse to start.

Run from the repository root:

```bash
PATH=/opt/homebrew/bin:$PATH npm ci
PATH=/opt/homebrew/bin:$PATH npx astro build   # output in dist/
```

Serve `dist/` with any static server, for example `python3 -m http.server 4321 -d dist`.
On macOS, `.DS_Store` files under `public/` are copied into `dist/`; a fresh clone, as in CI,
has none.

## Release checks

After building, run `uv run --with pyyaml python scripts/check_site.py` from the repository root.
Deployment runs this offline check before uploading the site. It compares the individual
BibTeX downloads and the clipboard text with the complete bibliography, and checks internal
links, page metadata and the sitemap. A custom `pdf_label` identifies supporting documents
that must not appear as the article's full text in JSON-LD.

The separate Site quality workflow tests the local build at mobile and desktop widths.
It checks both themes, filters, keyboard actions and clipboard output, and retains Lighthouse
reports for 14 days. The local server has different caching and latency from GitHub Pages.
