"""Known page and click addresses of the site, with labels from the repository.

Anyone can send a hit with any address and title to the visit counter. The report
therefore shows only addresses that this repository knows, and never a received title.
"""
import re
from functools import lru_cache
from pathlib import Path

import yaml

ROOT = Path(__file__).resolve().parents[1]
# One row for the page and click addresses that the repository does not know
OTHER = "(other)"
# Pages without a post title, and addresses of the former site that still have views
PAGE_TITLES = {
    "/": "Home", "/404.html": "Page Not Found", "/about": "About", "/cv": "Curriculum Vitae",
    "/experience": "Experience", "/news": "News", "/publications": "Publications", "/research": "Research",
    "/research-preview": "Research", "/search": "Search", "/service": "Service", "/services": "Services",
    "/sitemap": "Sitemap", "/software": "Software", "/software/wsn": "Wireless sensor network simulator",
    "/stats": "Site Reach", "/students": "Students", "/teaching": "Teaching",
    "/terms": "Terms and Privacy Policy", "/writing": "Writing",
}

# Hosts of removed links that still have clicks in the report
FORMER_HOSTS = {"www.arxivisual.org"}


def read_yaml(name):
    return yaml.safe_load((ROOT / "data" / name).read_text(encoding="utf-8"))


@lru_cache(maxsize=None)
def posts():
    """Title of each Writing post by its slug."""
    out = {}
    for file in (ROOT / "src/content/writing").glob("*.md"):
        front = yaml.safe_load(file.read_text(encoding="utf-8").split("---", 2)[1])
        # A front matter slug overrides the file name
        out[front.get("slug") or re.sub(r"^\d{4}-\d{2}-\d{2}-", "", file.stem)] = front["title"]
    return out


@lru_cache(maxsize=None)
def pages():
    """Title of each page by its address."""
    out = {f"/writing/{slug}": title for slug, title in posts().items()}
    folder = ROOT / "src/pages"
    for file in folder.rglob("*.astro"):
        route = file.relative_to(folder).with_suffix("").as_posix()
        # A route with a parameter is no address
        if "[" not in route:
            path = "/" + re.sub(r"(^|/)index$", "", route)
            # A new page without a title above shows its address
            out[path] = path
    return {**out, **PAGE_TITLES}


@lru_cache(maxsize=None)
def clicks():
    """Label of each counted click that is no link to another site."""
    out = {"cv-pdf": "CV (PDF)"}
    for thesis in read_yaml("cv.yml")["theses_own"]:
        if thesis.get("pdf_goatcounter"):
            out[thesis["pdf_goatcounter"]] = thesis["pdf_goatcounter_title"]
    for slug, title in posts().items():
        out[f"linkedin/writing/{slug}/"] = f"LinkedIn discuss: {title}"
    for paper in read_yaml("publications.yml"):
        # The same key as pubKey in src/lib/publications.ts
        key = paper.get("key") or (Path(paper["pdf"]).stem if paper.get("pdf")
                                   else re.sub(r"^https?://(dx\.)?doi\.org/", "", paper.get("doi") or ""))
        for kind in ("doi", "pdf", "slides", "poster") if key else ():
            out[f"{kind}/{key}"] = paper["title"]
    return out


@lru_cache(maxsize=None)
def links():
    """Addresses (host and path) of the links to other sites, and their hosts."""
    files = [f for f in (ROOT / "src").rglob("*") if f.suffix in {".astro", ".md", ".html", ".ts", ".js"}]
    text = "\n".join(f.read_text(encoding="utf-8") for f in files + sorted((ROOT / "data").glob("*.yml")))
    found = {u.rstrip("/.,;") for u in re.findall(r"https?://([^\s\"'<>()\[\]`{}$?#\\]+)", text)}
    return found, {u.split("/")[0] for u in found} | FORMER_HOSTS


def label(path, event):
    """(address, title) to publish for a received address."""
    if not event:
        return (path, pages()[path]) if path in pages() else (OTHER, "Other addresses")
    if path in clicks():
        return path, clicks()[path]
    if path.startswith("outbound/"):
        target = path.removeprefix("outbound/").rstrip("/")
        found, hosts = links()
        if target in found:
            return path, target
        # An old or built link: only its host is known
        host = target.split("/")[0]
        if host in hosts:
            return f"outbound/{host}", host
    return OTHER, "Other links"
