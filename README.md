<div align="center">

<a href="https://huguryildiz.com/"><img src="assets/images/favicon/huy-readme.svg" width="132" height="132" alt="HUY monogram — visit huguryildiz.com"></a>

# Hüseyin Uğur Yıldız

**Academic Website**

Publications, research, software, writing, teaching, supervision, service, and a web + PDF curriculum vitae.

[![Astro](https://img.shields.io/badge/Astro-7-12314E?style=flat-square&logo=astro&logoColor=white)](https://astro.build) [![Node](https://img.shields.io/badge/Node-24-12314E?style=flat-square&logo=nodedotjs&logoColor=white)](https://nodejs.org) [![GitHub Pages](https://img.shields.io/badge/GitHub%20Pages-12314E?style=flat-square&logo=githubpages&logoColor=white)](https://pages.github.com) [![LaTeX](https://img.shields.io/badge/LaTeX-CV%20PDF-12314E?style=flat-square&logo=latex&logoColor=white)](cv-latex/) [![GoatCounter](https://img.shields.io/badge/GoatCounter-analytics-12314E?style=flat-square&logo=googleanalytics&logoColor=white)](https://huguryildiz.com/stats/)

[![huguryildiz.com](https://img.shields.io/badge/huguryildiz.com-LIVE-E09A6A?style=flat-square&labelColor=2b2b2b&logo=googlechrome&logoColor=white)](https://huguryildiz.com) [![Deploy site to Pages](https://github.com/huguryildiz/huguryildiz.github.io/actions/workflows/deploy.yml/badge.svg)](https://github.com/huguryildiz/huguryildiz.github.io/actions/workflows/deploy.yml)

</div>

---

Source code and scholarly content for [huguryildiz.com](https://huguryildiz.com),
the academic website of Hüseyin Uğur Yıldız. The site presents publications,
the research program, research software, teaching, graduate supervision,
professional service, and a web and PDF curriculum vitae. It also keeps a
writing section for notes and announcements and publishes an aggregated,
privacy-conscious site-reach report.

The website is generated with Astro (from `astro/`) and deployed to GitHub Pages
from the `main` branch. It uses no theme: every page renders through a single
custom academic interface.

## Site sections

| Section | Content |
| --- | --- |
| [Home](https://huguryildiz.com/) | Academic profile, research focus, news, and an interactive ocean observatory simulation |
| [Research](https://huguryildiz.com/research/) | Research program, interactive research map, and key research topics |
| [Publications](https://huguryildiz.com/publications/) | Publication catalogue with type, year, and quartile filters; DOI and local full-text links |
| [Software](https://huguryildiz.com/software/) | Research software projects in alphabetical order, plus code and learning resources |
| [Writing](https://huguryildiz.com/writing/) | Notes, announcements, and longer pieces retained as part of the scholarly record |
| [Teaching](https://huguryildiz.com/teaching/) | Undergraduate and graduate courses |
| [Students](https://huguryildiz.com/students/) | Graduate supervision and information for prospective students |
| [Service](https://huguryildiz.com/service/) | Editorial, reviewing, committee, chairing, institutional, and invited-talk activities |
| [CV](https://huguryildiz.com/cv/) | Web curriculum vitae and the downloadable PDF version |
| [Site Reach](https://huguryildiz.com/stats/) | Aggregated GoatCounter page-view, content, geographic, referral, and reading-environment summaries, selectable by date range, with explicit data limitations |

## Rendering architecture

The repository has one presentation path. Every page uses it, in the order of the top navigation above.

| Path | Pages | Rendering chain |
| --- | --- | --- |
| Academic interface | All of them — the eight sections above, writing posts, site reach, terms, and 404 | Page (`astro/src/pages/`) → `astro/src/layouts/Academic.astro` → `assets/css/redesign.css`; posts are rendered by `astro/src/pages/writing/[slug].astro` |

The primary navigation is defined directly in `astro/src/layouts/Academic.astro`; there
is no navigation data file. The Stats and Terms links sit in the footer. The site
uses no theme: extend `assets/css/redesign.css` instead of adding one.

### HUY monogram and site icons

The blue [HUY monogram](assets/images/favicon/favicon.svg) appears in the masthead
and browser tab. The Y curves into a wave, echoing the home page’s ocean observatory.
On the website, a 2.4-second animation shows light filtering through the water
and bubbles rising beside the Y. It starts on page load and replays when
visitors hover over the masthead link or focus it with the keyboard.

The [README logo](assets/images/favicon/huy-readme.svg) uses CSS inside the SVG
to repeat the animation every four seconds. Both versions respect the system’s
reduced motion setting. The website also shows the static logo when JavaScript
is disabled.

To update the artwork, edit both SVGs and regenerate the ICO and PNG files in
[`assets/images/favicon/`](assets/images/favicon/). Increment the `?v=` version
across [the layout](astro/src/layouts/Academic.astro),
[the icon links and animation](_includes/_shared/site-favicon.html), and
[the web app manifest](assets/images/favicon/site.webmanifest) so browsers
pick up the new icons.

## Repository map

| Path | Responsibility |
| --- | --- |
| `astro/` | The site build: Astro config, pages, layout and page scripts (see `astro/README.md`) |
| `astro/src/pages/` | Home page, main and utility pages, writing index and posts, feed and sitemap |
| `astro/src/layouts/Academic.astro` | Primary navigation, page shell, head metadata, footer, theme control, and shared interactions |
| `_posts/` | Dated writing entries published under `/writing/<slug>/` |
| `_includes/_shared/` | Shared fragments: favicon markup and animation, direct GA4, GoatCounter |
| `_includes/icons.html` | SVG icon symbols used across all pages |
| `_includes/hero-uwsn.html` | Interactive ocean observatory simulation and underwater acoustic-network scenario |
| `astro/src/components/ResearchMap.astro` | Interactive research map rendered from `_data/research_map.yml` and `_data/research_relations.yml` |
| `assets/css/redesign.css` | All site styles |
| `_data/cv.yml` | CV data — the source for the CV, Service, Teaching and Students pages and the downloadable PDF |
| `_data/publications.yml` | Publication records — the source for the Publications page and the downloadable PDF |
| `_data/research_map.yml`, `_data/research_relations.yml` | Research-map topics with their publication mapping, and the curated links between topics |
| `_data/scholar_metrics.json` | Google Scholar metrics snapshot; rendered by the home, CV and Publications pages |
| `_data/openalex_metrics.json` | OpenAlex metrics snapshot; dormant fallback, not rendered |
| `_data/site_stats.json` | Sanitized GoatCounter snapshot rendered by the Site Reach page |
| `cv-latex/cv.tex.j2` | LaTeX template for the PDF CV, filled by `scripts/render_cv_tex.py` |
| `files/` | CV, theses, papers, and other downloadable scholarly documents |
| `assets/images/` | The only image location: portraits, research graphics, course images, software previews, and favicons |
| `assets/video/courses/`, `assets/video/topics/` | Course and research-topic media |
| `scripts/` | Metrics retrieval (Google Scholar, GoatCounter, OpenAlex), the CV PDF renderer, and dormant utilities; excluded from the build (see `scripts/README.md`) |
| `PRODUCT.md` | Product, data-honesty, design, and accessibility contract for the ocean observatory simulation |
| `DESIGN.md` | Visual design tokens and principles for the whole site |
| `AGENTS.md`, `CLAUDE.md` | Working rules for coding agents |
| `design-artifacts/` | Design prompts, review screenshots, and banner images; excluded from the build |

## Writing entries

Add dated records in `_posts/`. Keep new entries self-contained on this site: do not add
LinkedIn embeds. A `linkedin:` URL in front matter renders the "Discuss this post on
LinkedIn" box at the end of the post.

## What gets published

Generated output under `astro/dist/` is not a source and should not be edited.

Only two things reach the public site: the pages under `astro/src/pages/`, and the
files that `astro/public/` links in (`assets/`, `files/`, `robots.txt`, `CNAME`,
`LICENSE`). Any other path in the repository stays private. To publish a new
top-level file, add a link to it in `astro/public/`.

## Local development

Astro needs Node 22.23.4 or newer; Homebrew's Node 24 works:

```bash
cd astro
PATH=/opt/homebrew/bin:$PATH npm ci
PATH=/opt/homebrew/bin:$PATH npx astro dev      # live server at http://localhost:4321
PATH=/opt/homebrew/bin:$PATH npx astro build    # production build into astro/dist
```

## Content maintenance

The web CV, the downloadable PDF, and the publication catalogue share one
source of truth: `_data/cv.yml` and `_data/publications.yml`.

- Updating the CV means editing `_data/cv.yml`. The CV, Service, Teaching and
  Students pages render it directly, and the
  PDF regenerates from the same file on every deploy via
  `scripts/render_cv_tex.py` — never edit `files/Yildiz_HuseyinUgur_CV.pdf` or
  `main.tex` by hand. Run `scripts/build_cv_pdf.sh` to refresh the local PDF
  from the same data and template used by production.
- Publication records live in `_data/publications.yml`; `astro/src/pages/publications.astro`
  renders them and also drives the PDF's publication list. Verify metadata,
  DOI links, and local PDF paths when adding a record.
- Research-map content belongs in `_data/research_map.yml` and
  `_data/research_relations.yml`; `astro/src/components/ResearchMap.astro` renders both.
- Software projects are hand-written entries in `astro/src/pages/software.astro`, kept in
  alphabetical order. Each has a preview image under `assets/images/software/`;
  update the page `description` when a project is added or removed.
- The writing index is `astro/src/pages/writing/index.astro`; dated entries live in
  `_posts/`. A post's URL is `/writing/<file name without the date>/`, or
  `/writing/<slug>/` when its front matter sets `slug`.
- Do not infer or hand-edit bibliometric values without a source. The citation
  counts, h-index, and work count shown on the home page and the CV come from
  `_data/scholar_metrics.json`. To refresh that snapshot locally, run:

  ```bash
  SERPAPI_KEY=... SCHOLAR_AUTHOR_ID=nQwHS1gAAAAJ python3 scripts/fetch_scholar.py
  ```

  Google Scholar has no public API, so the script reads the profile through
  SerpApi's Google Scholar Author endpoint. The key is a secret: never print it,
  embed it in browser code, or commit it. The OpenAlex snapshot is a dormant
  fallback that no page renders; refresh it only when needed:

  ```bash
  OPENALEX_AUTHOR_ID=A5085505896 python3 scripts/fetch_openalex.py
  ```

  Both scripts require Python's `requests` package. `OPENALEX_MAILTO` is optional.
- `astro/src/pages/stats.astro` renders the sanitized snapshot in
  `_data/site_stats.json`. The daily GitHub Actions workflow runs
  `scripts/fetch_goatcounter.py` with the `GOATCOUNTER_API_TOKEN` repository
  secret. The token must never be placed in client-side code or committed
  data. The public report does not infer visitors, sessions, bounce rate, or
  other measures unavailable from the source API.

The JSON Resume conversion (`scripts/update_cv_json.sh`,
`scripts/cv_markdown_to_json.py`) is a dormant utility, not part of the CV
pipeline. It parsed the former `_pages/cv.md`, which no longer exists, so it must
be pointed at a new source before any further use.

## Validation

There is no automated test suite. Before publishing a change:

1. Run `git diff --check` and inspect the focused diff.
2. Complete a production build (`npx astro build` in `astro/`).
3. Inspect the affected page at desktop and narrow mobile widths.
4. Check light and dark themes.
5. Exercise changed controls with both keyboard and pointer input.
6. Check the browser console when JavaScript changes.
7. Confirm that affected internal links and local assets resolve.

Changes to shared layouts, navigation, CSS, or theme behavior should be checked
on every page.

## Deployment and metrics

A push to `main`, a daily schedule, or manual dispatch starts
`.github/workflows/deploy.yml`, which builds the site with Astro (Node 24, from
`astro/`), renders and compiles the CV PDF from `_data/cv.yml` +
`_data/publications.yml` with `scripts/render_cv_tex.py` and `pdflatex`, places it at
`astro/dist/files/Yildiz_HuseyinUgur_CV.pdf`, and deploys to GitHub Pages. A failed
or empty PDF fails the build so the previously deployed site stays live. The
custom domain is declared in `CNAME`.

`.github/workflows/update-scholar.yml` runs weekly and can also be triggered
manually. It reads the Google Scholar profile through SerpApi and commits an
updated `_data/scholar_metrics.json` only when the snapshot changes. It needs the
`SERPAPI_KEY` and `SCHOLAR_AUTHOR_ID` repository secrets.

`.github/workflows/update-openalex.yml` is a dormant fallback: manual dispatch
only, no schedule. `_data/openalex_metrics.json` is retained as a second
bibliometric source but is not rendered by any page and is not refreshed
automatically.

`.github/workflows/update-goatcounter.yml` runs daily and can also be triggered
manually. It retrieves aggregated analytics with a repository secret and
commits `_data/site_stats.json` only when the snapshot changes.

## License

Code and content are licensed separately; see [LICENSE](LICENSE) for the exact
paths each covers.

- **Software** — the layouts, includes, stylesheet, scripts, LaTeX template, and
  workflows are MIT licensed. Take any part of them, including the
  `_data/cv.yml` → web CV + LaTeX PDF pipeline.
- **Content and media** — the prose, biography, publication and teaching
  records, and images are CC BY-NC 4.0. This is a personal scholarly record, so
  reuse means credit and non-commercial use, not adoption as your own CV.
- **Publication PDFs under `files/`** — excluded from both. Copyright in most of
  them belongs to their publishers and they are posted here only under the
  self-archiving terms each publisher permits.

This repository is a working site rather than a template: content is written
directly into the pages, and `_includes/hero-uwsn.html` is specific to one
research programme. It is published to be read and borrowed from, not forked
wholesale.
