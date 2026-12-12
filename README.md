<div align="center">

<a href="https://huguryildiz.com/"><img src="public/assets/images/favicon/huy-readme.svg" width="132" height="132" alt="HUY monogram — visit huguryildiz.com"></a>

# Hüseyin Uğur Yıldız

**Academic Website**

Publications, research, software, writing, teaching, supervision, service, and a web + PDF curriculum vitae.

[![Astro](https://img.shields.io/badge/Astro-7-12314E?style=flat-square&logo=astro&logoColor=white)](https://astro.build) [![Node](https://img.shields.io/badge/Node-24-12314E?style=flat-square&logo=nodedotjs&logoColor=white)](https://nodejs.org) [![GitHub Pages](https://img.shields.io/badge/GitHub%20Pages-12314E?style=flat-square&logo=githubpages&logoColor=white)](https://pages.github.com) [![LaTeX](https://img.shields.io/badge/LaTeX-CV%20PDF-12314E?style=flat-square&logo=latex&logoColor=white)](cv/) [![GoatCounter](https://img.shields.io/badge/GoatCounter-analytics-12314E?style=flat-square&logo=googleanalytics&logoColor=white)](https://huguryildiz.com/stats/)

[![huguryildiz.com](https://img.shields.io/badge/huguryildiz.com-LIVE-E09A6A?style=flat-square&labelColor=2b2b2b&logo=googlechrome&logoColor=white)](https://huguryildiz.com) [![Deploy site to Pages](https://github.com/huguryildiz/huguryildiz.github.io/actions/workflows/deploy.yml/badge.svg)](https://github.com/huguryildiz/huguryildiz.github.io/actions/workflows/deploy.yml)

</div>

---

The source and scholarly content of [huguryildiz.com](https://huguryildiz.com), the academic
website of Hüseyin Uğur Yıldız. It is an [Astro](https://astro.build) site with no theme: one
hand-written layout, one stylesheet, published on GitHub Pages from `main`.

## Site sections

| Section | What it shows |
| --- | --- |
| [Home](https://huguryildiz.com/) | Profile, research focus, selected publications and an interactive ocean observatory simulation |
| [Research](https://huguryildiz.com/research/) | Research program, research map and topic previews |
| [Publications](https://huguryildiz.com/publications/) | Full catalogue with type, year and quartile filters, DOIs and PDFs |
| [Software](https://huguryildiz.com/software/) | Research software projects and learning resources |
| [Writing](https://huguryildiz.com/writing/) | Notes, announcements and longer pieces |
| [Teaching](https://huguryildiz.com/teaching/) · [Students](https://huguryildiz.com/students/) · [Service](https://huguryildiz.com/service/) | Courses, graduate supervision, editorial and committee work |
| [CV](https://huguryildiz.com/cv/) | Web CV and the downloadable PDF |
| [Site Reach](https://huguryildiz.com/stats/) | Aggregated GoatCounter readership, with its data limits stated |

## Repository map

| Path | Contents |
| --- | --- |
| `src/pages/`, `src/layouts/Academic.astro` | One Astro file per page and the shared layout (file map in `src/README.md`) |
| `src/content/writing/` | Writing entries, published at `/writing/<slug>/` |
| `src/fragments/` | Shared HTML: SVG icons, favicon, analytics tags and the ocean observatory (`hero-uwsn.html`) |
| `data/` | CV, publications and research map, edited by hand; they also feed the PDF CV |
| `data/metrics/` | Scholar, GoatCounter and OpenAlex snapshots, written only by scripts |
| `public/` | Published as is: `assets/` (styles, images, video), `files/` (PDFs), `robots.txt`, `CNAME` |
| `cv/` | LaTeX template for the PDF CV |
| `scripts/` | CV renderer, metrics fetchers, image helpers and tests (see `scripts/README.md`) |
| `PRODUCT.md`, `DESIGN.md` | Ocean observatory contract and the visual design system |

Only the build output `dist/` is published: the generated pages plus everything under `public/`.

## Local development

Astro needs Node 22.23.4 or newer; Homebrew's Node 24 works.

```bash
export PATH=/opt/homebrew/bin:$PATH
npm ci
npx astro dev      # live preview at http://localhost:4321
npx astro build    # production build into dist/
uv run --with jinja2 --with pyyaml --with requests python -m unittest discover -s scripts
```

## Updating content

- **CV:** edit `data/cv.yml`. The web pages and the PDF are rebuilt from it; never edit the
  PDF by hand. Run `npm run build:full` to refresh the PDF and then build the site locally.
  The homepage and PDF share `headline`. Reuse a web bullet in `bullets_tex` with a YAML
  alias (e.g. `*academic_software`). Separate PDF wording is reserved for condensed entries.
- **Publications:** edit `data/publications.yml`; totals and charts follow. Check authors,
  venue, year, DOI and the PDF path under `public/files/papers/`.
- **Writing:** add a dated Markdown file to `src/content/writing/` with `title`, `date`,
  `description` and `excerpt` (a missing field stops the build). Run
  `scripts/make_writing_thumbs.sh` to make the small cover the index shows.
- **Research topics:** edit `src/pages/research.astro`.
- **Software:** edit `data/software.yml` for both the Software page and the PDF CV.
  Set `include_in_cv: true` and supply `description_cv` for selected projects.
  Both lists sort automatically by name. Learning resources stay in `src/pages/software.astro`.
- **Tool icons:** a new raster icon gets a small copy from `scripts/make_icon_thumbs.sh`.
- **Metrics:** never edit them by hand. They come from `data/metrics/`, refreshed by the
  workflows below.

To change the HUY monogram, edit the SVGs in `public/assets/images/favicon/`, regenerate the
ICO and PNG files, and raise the `?v=` version in the layout, `src/fragments/shared/site-favicon.html`
and `site.webmanifest`.

## Deployment

`.github/workflows/deploy.yml` builds the site and the PDF CV on every push to `main`, daily and
on demand, then deploys to GitHub Pages. If the PDF fails to build, the job fails and the
previous site stays live.

| Workflow | Schedule | What it does |
| --- | --- | --- |
| `update-scholar.yml` | Mondays, and manual | Reads Google Scholar through SerpApi, commits the snapshot, starts a deploy |
| `update-goatcounter.yml` | Daily, and manual | Reads aggregated GoatCounter data, commits the snapshot, starts a deploy |
| `update-openalex.yml` | Manual only | Refreshes the unused OpenAlex snapshot |

## License

Code and content are licensed separately; [LICENSE](LICENSE) lists the exact paths.

- **Software** (layout, stylesheet, scripts, LaTeX template, workflows): MIT.
- **Content and media** (prose, biography, publication and teaching records, images): CC BY-NC
  4.0. This is a personal scholarly record: credit it and do not adopt it as your own CV.
- **Publication PDFs under `public/files/`:** excluded from both; most belong to their
  publishers and are posted under their self-archiving terms.

This is a working site, not a template: read and borrow from it, but do not fork it wholesale.
