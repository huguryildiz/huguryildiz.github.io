<div align="center">

<a href="https://huguryildiz.com/"><img src="public/assets/images/favicon/huy-readme.svg" width="132" height="132" alt="HUY monogram — visit huguryildiz.com"></a>

# Hüseyin Uğur Yıldız

**Academic Website**

Publications, research, software, writing, teaching, supervision, service, and a web + PDF curriculum vitae.

[![Astro](https://img.shields.io/badge/Astro-7-12314E?style=flat-square&logo=astro&logoColor=white)](https://astro.build) [![Node](https://img.shields.io/badge/Node-24-12314E?style=flat-square&logo=nodedotjs&logoColor=white)](https://nodejs.org) [![GitHub Pages](https://img.shields.io/badge/GitHub%20Pages-12314E?style=flat-square&logo=githubpages&logoColor=white)](https://pages.github.com) [![LaTeX](https://img.shields.io/badge/LaTeX-CV%20PDF-12314E?style=flat-square&logo=latex&logoColor=white)](cv/) [![GoatCounter](https://img.shields.io/badge/GoatCounter-analytics-12314E?style=flat-square&logo=googleanalytics&logoColor=white)](https://huguryildiz.com/stats/)

[![huguryildiz.com](https://img.shields.io/badge/huguryildiz.com-LIVE-E09A6A?style=flat-square&labelColor=2b2b2b&logo=googlechrome&logoColor=white)](https://huguryildiz.com) [![Deploy site to Pages](https://github.com/huguryildiz/huguryildiz.github.io/actions/workflows/deploy.yml/badge.svg)](https://github.com/huguryildiz/huguryildiz.github.io/actions/workflows/deploy.yml)

</div>

---

This repository holds the source and the scholarly content of
[huguryildiz.com](https://huguryildiz.com), the academic website of Hüseyin Uğur Yıldız.
The site is built with [Astro](https://astro.build) and published on GitHub Pages from the
`main` branch. It uses no theme: every page goes through one hand-written layout and one
stylesheet.

## Site sections

| Section | What it shows |
| --- | --- |
| [Home](https://huguryildiz.com/) | Academic profile, research focus, selected publications, software, and an interactive ocean observatory simulation |
| [Research](https://huguryildiz.com/research/) | Research program, an interactive research map, and the key research topics with short animated previews |
| [Publications](https://huguryildiz.com/publications/) | Full publication catalogue with type, year and quartile filters, DOI links and local PDFs |
| [Software](https://huguryildiz.com/software/) | Research software projects in alphabetical order, plus code and learning resources |
| [Writing](https://huguryildiz.com/writing/) | Notes, announcements and longer pieces kept as part of the scholarly record |
| [Teaching](https://huguryildiz.com/teaching/) | Undergraduate and graduate courses |
| [Students](https://huguryildiz.com/students/) | Graduate supervision and information for prospective students |
| [Service](https://huguryildiz.com/service/) | Editorial, reviewing, committee, chairing, institutional and invited-talk activities |
| [CV](https://huguryildiz.com/cv/) | Web CV and the downloadable PDF |
| [Site Reach](https://huguryildiz.com/stats/) | Aggregated GoatCounter readership summaries by date range, with their data limits stated |

The Site Reach and Terms pages are linked from the footer.

## How the site is built

Each page is an Astro file in `src/pages/`. All pages share one layout,
`src/layouts/Academic.astro`, which writes the head metadata, the navigation, the theme
toggle and the footer. All styling is in `public/assets/css/redesign.css`.

The content is kept as data where it is reused:

- `data/cv.yml` feeds the CV, Service, Teaching and Students pages and the PDF CV.
- `data/publications.yml` feeds the Publications page, the home page and the PDF CV.
- `data/research_map.yml` and `data/research_relations.yml` feed the research map.
- `src/content/writing/*.md` are the writing entries, published at `/writing/<slug>/`.
- `data/metrics/` holds the snapshots that scripts write (`scholar_metrics.json`,
  `site_stats.json`, `openalex_metrics.json`). They are never edited by hand.

Only the build output in `dist/` is published. It contains the generated pages and everything
under `public/`: `assets/`, `files/`, `robots.txt`, `CNAME` and `LICENSE` (a link to the root
`LICENSE`). Nothing else in the repository reaches the public site.

## Repository map

| Path | Contents |
| --- | --- |
| `src/` | Pages, layout, components, page scripts and helpers (file map in `src/README.md`) |
| `src/content/writing/` | Writing entries |
| `src/fragments/` | Shared HTML fragments: SVG icons, favicon and analytics tags, and the ocean observatory simulation (`hero-uwsn.html`) |
| `data/` | CV, publications and research map, edited by hand |
| `data/metrics/` | Scholar, GoatCounter and OpenAlex snapshots, written by scripts |
| `public/assets/css/redesign.css` | All site styles |
| `public/assets/images/` | All images: portrait, research graphics, course images, software previews and favicons |
| `public/assets/video/` | Course videos and the research-topic previews |
| `public/files/` | The PDF CV, theses and publication PDFs |
| `cv/` | LaTeX template for the PDF CV; the CI build compiles it in `cv/build/` |
| `legacy/` | Unused files kept for reference; nothing builds or publishes them |
| `scripts/` | CV PDF renderer, metrics fetchers and their tests (see `scripts/README.md`) |
| `.github/workflows/` | Deploy and metrics-refresh workflows |
| `PRODUCT.md` | Product, data-honesty and accessibility contract for the ocean observatory |
| `DESIGN.md` | Visual design system: palette, typography, layout and components |

## HUY monogram and site icons

The blue [HUY monogram](public/assets/images/favicon/favicon.svg) appears in the masthead and in the
browser tab. The Y curves into a wave, a nod to the home page's ocean observatory. The
masthead and the [README logo](public/assets/images/favicon/huy-readme.svg) share one CSS animation:
light filters through the water and bubbles rise beside the Y for 2.4 seconds, then a
1.6-second pause. The masthead works without JavaScript. The tab icon plays cached PNG frames
while the page is visible; browsers that cache the original favicon may show it static. Both
animations respect the system's reduced-motion setting.

To change the artwork, edit both SVGs and regenerate the ICO and PNG files in
[`public/assets/images/favicon/`](public/assets/images/favicon/). Then raise the `?v=` version in
[the layout](src/layouts/Academic.astro),
[the icon links and animation](src/fragments/shared/site-favicon.html) and
[the web app manifest](public/assets/images/favicon/site.webmanifest), so browsers fetch the new
icons.

## Local development

Astro needs Node 22.23.4 or newer. Homebrew's Node 24 works:

```bash
export PATH=/opt/homebrew/bin:$PATH
npm ci
npx astro dev      # live preview at http://localhost:4321
npx astro build    # production build into dist/
```

The scripts in `scripts/` have unit tests:

```bash
uv run --with jinja2 --with pyyaml --with requests python -m unittest discover -s scripts
```

## Updating content

**CV.** Edit `data/cv.yml`. The CV, Service, Teaching and Students pages render it directly,
and the PDF is rebuilt from it on every deploy. Do not edit
`public/files/Yildiz_HuseyinUgur_CV.pdf` or `main.tex` by hand. To refresh the local copy of the PDF,
run `scripts/build_cv_pdf.sh`.

**Publications.** Add or correct records in `data/publications.yml`. The page computes its
totals, year groups and charts from the records. Check the authors, venue, year, DOI and the
local PDF path under `public/files/papers/` for every new record.

**Research map.** Edit `data/research_map.yml` and `data/research_relations.yml`.

**Research topics.** The topic cards are written in `src/pages/research.astro`. Each card
shows a short looping video from `public/assets/video/topics/`, with a still poster image from
`public/assets/images/research/`. The videos are decorative and carry no data.

**Software.** Entries are written directly in `src/pages/software.astro`, in alphabetical
order, each with a preview image in `public/assets/images/software/`. Update the page `description`
when a project is added or removed.

**Writing.** Add a dated Markdown file to `src/content/writing/`. The post's address is
`/writing/<file name without the date>/`, or `/writing/<slug>/` when the front matter sets
`slug`. Every post needs `title`, `date`, `description` and `excerpt`; a missing field stops
the build. A `linkedin:` URL in the front matter adds a "Discuss this post on LinkedIn" link
at the end of the post.

**Metrics.** Citation counts, h-index and work count come from `data/metrics/scholar_metrics.json`.
Never edit them by hand. The weekly workflow refreshes the file; to refresh it locally:

```bash
SERPAPI_KEY=... SCHOLAR_AUTHOR_ID=nQwHS1gAAAAJ python3 scripts/fetch_scholar.py
```

Google Scholar has no public API, so the script reads the profile through SerpApi. The key is
a secret. `data/metrics/openalex_metrics.json` is a second source that no page shows and that is
refreshed only by hand (`scripts/fetch_openalex.py`).

**Site reach.** `data/metrics/site_stats.json` is refreshed daily from GoatCounter by
`scripts/fetch_goatcounter.py`. The report shows only what GoatCounter measures; it does not
estimate visitors, sessions or bounce rate.

## Checking a change

There is no automated test suite for the pages. Before publishing:

1. Run `git diff --check` and read the diff.
2. Run a production build (`npx astro build` in the repository root).
3. Look at the changed page at desktop and narrow mobile widths, in light and dark themes.
4. Use any changed controls with the keyboard and the mouse.
5. Read the browser console when a script changed.
6. Make sure changed internal links and local files resolve.

Changes to the shared layout, navigation or stylesheet should be checked on every page.

## Deployment and metrics

`.github/workflows/deploy.yml` runs on every push to `main`, once a day, and on manual
dispatch. It builds the site with Astro, renders the PDF CV from `data/cv.yml` and
`data/publications.yml` with `scripts/render_cv_tex.py` and `pdflatex`, places it at
`/files/Yildiz_HuseyinUgur_CV.pdf`, and deploys to GitHub Pages. If the PDF fails to build, the
job fails and the previous site stays live. The custom domain is set in `public/CNAME`.

| Workflow | Schedule | What it does |
| --- | --- | --- |
| `update-scholar.yml` | Weekly (Mondays) and manual | Reads Google Scholar through SerpApi; commits `scholar_metrics.json` when it changes. Needs the `SERPAPI_KEY` and `SCHOLAR_AUTHOR_ID` secrets |
| `update-goatcounter.yml` | Daily and manual | Reads aggregated GoatCounter data; commits `site_stats.json` when it changes |
| `update-openalex.yml` | Manual only | Refreshes the unused OpenAlex snapshot |

The Scholar and GoatCounter workflows start a deploy after they run. A push made with the
workflow's own token does not start other workflows, so each one dispatches `deploy.yml`
itself; otherwise the pages would keep the previous snapshot.

## License

Code and content are licensed separately; [LICENSE](LICENSE) lists the exact paths each covers.

- **Software.** The layout, includes, stylesheet, scripts, LaTeX template and workflows are
  MIT licensed. You may take any part of them, including the `data/cv.yml` → web CV + PDF
  pipeline.
- **Content and media.** The prose, biography, publication and teaching records, and the images
  are CC BY-NC 4.0. This is a personal scholarly record: reuse means credit and
  non-commercial use, not adoption as your own CV.
- **Publication PDFs under `public/files/`.** Excluded from both licenses. Most belong to their
  publishers and are posted here under each publisher's self-archiving terms.

This repository is a working site, not a template. Content is written directly into the
pages, and the ocean observatory is specific to one research program. It is published to be
read and borrowed from, not forked wholesale.
