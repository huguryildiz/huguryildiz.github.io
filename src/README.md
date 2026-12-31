# Astro source

The build of huguryildiz.com, with [Astro](https://astro.build). The Astro project lives at the
repository root; `.github/workflows/deploy.yml` builds it, adds the CV PDF and publishes `dist/`
to GitHub Pages.

## What it builds

Every page of the site, at the address it has always had:

| Address | Source |
| --- | --- |
| `/` | `src/pages/index.astro`; opening dive in `src/components/Dive.astro` and `src/scripts/dive.js`, pictures in `public/assets/images/dive/`, with the moving sea of the first stop as `air/<camera>-sea.av1.mp4` and, for browsers without AV1, `air/<camera>-sea.mp4`; the entrance of the section below it in `src/scripts/record-assemble.js`; the current research areas in `src/components/Networks.astro` and `src/scripts/networks.js`; the selected publications in `src/components/PaperPile.astro` and `src/scripts/paper-pile.js`, with pictures from `scripts/make_paper_pages.py` |
| `/research/` | `src/pages/research.astro`, topic network in `src/components/ResearchTopics.astro` (topics, links and places in `src/lib/research-graph.ts` from `data/research_keywords.yml`, moving picture in `src/scripts/research-graph.js`); each 3D model is `src/components/TopicModel.astro` with a scene from `src/scripts/topic-scenes/`; the examples in `src/lib/research-models/` are solved by `scripts/build_research_models.mjs` into `data/research_models.json` |
| `/publications/` | `src/pages/publications.astro`, filters in `src/scripts/publications.js`, entrance of the rows in `src/scripts/row-embed.js` and copy controls in `src/scripts/bib-copy.js` |
| `/publications/<key>.bib`, `/publications/all.bib` | `src/pages/publications/[key].bib.ts` and `src/lib/publications.ts` |
| `/assets/css/redesign.min.css` | Minified from `public/assets/css/redesign.css` at build time |
| `/cv/`, `/service/`, `/students/` | `src/pages/*.astro`, data from `data/cv.yml`; the book on `/cv/` is `src/scripts/cv-book.js`, which draws the pages of the published CV PDF with `pdfjs-dist` |
| `/teaching/` | `src/pages/teaching.astro`, data from `data/cv.yml`; the 3D model on a course card is `src/components/CourseModel.astro` with a scene from `src/scripts/topic-scenes/`; its numbers and captions are in `src/lib/course-models/` |
| `/software/` | `src/pages/software.astro` and `data/software.yml` (also used by the PDF CV) |
| `/software/wsn/` | `src/pages/software/wsn.astro`, page script `src/scripts/wsn.js` with its helpers `wsn-*.js` (3D view, routing, and the optimization model, solved in a Web Worker); sample networks in `data/wsn.json`, written by `scripts/build_wsn.py` |
| `/assets/highs/` | `src/pages/assets/highs/[file].ts`; the HiGHS solver files of the simulator, copied from the `highs` package |
| `/terms/`, `/404.html` | `src/pages/*.astro` |
| `/stats/` | `src/pages/stats.astro`, script in `src/scripts/stats.js` |
| `/writing/`, `/writing/<slug>/` | `src/pages/writing/`, one page per `src/content/writing/*.md` |
| `/about/`, `/news/`, `/experience/`, `/services/`, `/research-preview/` | Redirects from former addresses, listed in `astro.config.mjs` |
| `/feed.xml`, `/sitemap.xml` | `src/pages/feed.xml.ts`, `src/pages/sitemap.xml.ts` |

`src/layouts/Academic.astro` is the shared page shell. It writes the head metadata: title,
Open Graph, Twitter and JSON-LD.

## Where the inputs live

- posts in `src/content/writing/` (content collection in `src/content.config.ts`; its schema
  fails the build when a front matter field is missing or malformed);
- YAML and JSON in `../data/` (`readData` in `src/lib/site.ts`); the weekly Scholar and daily
  GoatCounter snapshots are in `../data/metrics/` and reach the pages unchanged;
- the SVG symbols, favicon and analytics fragments in `src/fragments/`, imported as raw HTML;
- `../public/` holds `assets/`, `files/`, `robots.txt`, `CNAME` and a link to the root
  `LICENSE`; it is copied into `dist/` as is.

The page bodies themselves are Astro files.

## Rules of the content

- Every post must carry `title`, `date`, `description` and `excerpt`; a missing field fails
  the build.
- Post dates are shown and stamped in the Europe/Istanbul timezone; a date without a time
  means local midnight.
- A post with `published: false` or a date in the future is left out, and a `slug` in
  front matter replaces the file-name slug.
- A post without `image` uses `/assets/images/og-default.jpg`.
- Titles and descriptions in metadata and feed titles get typographic quotes and dashes
  (`smartify`); Markdown in them is not removed. Visible page titles stay as written.
- "min read" counts the whitespace-separated tokens of the rendered HTML, tags included.
- Code blocks get no syntax colouring; the site CSS styles none.
- Text from `data/*.yml` is rendered as plain text, so markup such as `<i>…</i>` in a YAML
  string would show literally.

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
Deployment runs this offline check before uploading the site, and publishes only when the
unit tests and the Site quality workflow pass too. It compares the individual
BibTeX downloads and the clipboard text with the complete bibliography, and checks internal
links, page metadata and the sitemap. A custom `pdf_label` identifies supporting documents
that must not appear as the article's full text in JSON-LD.

The Site quality workflow, which `deploy.yml` calls, tests the local build at mobile and desktop widths.
It checks both themes, filters, keyboard actions and clipboard output, and retains Lighthouse
reports for 14 days. The local server has different caching and latency from GitHub Pages.
