"""Citations among the papers of the research map, read from OpenAlex.

The lines of the map on /research/ join a paper to the earlier papers of the map that it cites. This script asks OpenAlex
for the reference list of every paper in data/research_map.yml and writes data/metrics/research_citations.json.
Nothing is written when a request fails.
"""
import json
import re
import sys
import time
import unicodedata
from pathlib import Path

import requests
import yaml

ROOT = Path(__file__).resolve().parent.parent
OUT = ROOT / "data/metrics/research_citations.json"
API = "https://api.openalex.org/works"
NOTE = "Written by scripts/fetch_citations.py from OpenAlex. Each paper of the research map with the papers of the map that it cites."


def doi_of(address):
    """The DOI in an address, in small letters, or None."""
    found = re.match(r"https?://(?:dx\.)?doi\.org/(10\..+)", address or "", re.I)
    return found.group(1).lower() if found else None


def plain(title):
    """Letters and digits only, to compare titles."""
    return re.sub(r"[^a-z0-9]", "", unicodedata.normalize("NFKD", title).encode("ascii", "ignore").decode().lower())


def map_papers(areas, record):
    """Address -> DOI for each paper of the map. An address without a DOI takes the one in the publication record."""
    by_title = {plain(p["title"]): doi_of(p.get("doi")) for p in record}
    return {p["url"]: doi_of(p["url"]) or by_title.get(plain(p["title"]))
            for area in areas for group in area.get("groups") or [] for p in group["pubs"]}


def fetch_works(dois):
    """The OpenAlex records of the DOIs, asked for in small groups."""
    works = []
    for i in range(0, len(dois), 25):
        params = {"filter": "doi:" + "|".join(dois[i:i + 25]), "per-page": 100, "select": "id,doi,referenced_works"}
        for wait in (5, 20, None):
            r = requests.get(API, params=params, timeout=30)
            # a busy server gets two more chances
            if r.status_code not in (429, 500, 502, 503) or wait is None:
                break
            time.sleep(wait)
        if r.status_code != 200:
            sys.exit(f"ERROR: OpenAlex answered {r.status_code}. The snapshot is not changed.")
        works += r.json()["results"]
    return works


def citations(papers, works, before):
    """Address -> addresses it cites. The reference list of a published paper does not change, so a link that was found
    before stays when OpenAlex leaves it out for a while."""
    address = {doi: url for url, doi in papers.items() if doi}
    ids = {w["id"]: address[doi_of(w["doi"])] for w in works if doi_of(w["doi"]) in address}
    links = {(ids[w["id"]], ids[r]) for w in works if w["id"] in ids for r in w["referenced_works"] if r in ids}
    # the same address may have come back with other capitals
    now = {url.lower(): url for url in papers}
    known = {(now.get(a.lower()), now.get(b.lower())) for a, cited in before.items() for b in cited}
    kept = {(a, b) for a, b in known if a and b} - links
    links = {(a, b) for a, b in links | kept if a != b}
    return {a: sorted(b for x, b in links if x == a) for a in sorted({a for a, _ in links})}, kept


def main():
    papers = map_papers(yaml.safe_load((ROOT / "data/research_map.yml").read_text(encoding="utf-8")),
                        yaml.safe_load((ROOT / "data/publications.yml").read_text(encoding="utf-8")))
    before = json.loads(OUT.read_text(encoding="utf-8"))["cites"] if OUT.exists() else {}
    works = fetch_works(sorted(doi for doi in papers.values() if doi))
    known = {doi_of(w["doi"]) for w in works if w["referenced_works"]}
    cites, kept = citations(papers, works, before)
    if not cites:
        sys.exit("ERROR: OpenAlex gave no citation among the papers. The snapshot is not changed.")
    for url, doi in papers.items():
        if doi not in known:
            print(f"[WARN] no reference list for {url}")
    for a, b in sorted(kept):
        print(f"[WARN] kept from the former snapshot: {a} -> {b}")
    OUT.write_text(json.dumps({"_note": NOTE, "cites": cites}, indent=2) + "\n", encoding="utf-8")
    print(f"[OK] {sum(map(len, cites.values()))} citations among {len(papers)} papers, saved to {OUT.relative_to(ROOT)}")


if __name__ == "__main__":
    main()
