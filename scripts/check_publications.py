"""Look for papers that OpenAlex lists for the author and data/publications.yml does not.

The script changes no data. It prints the papers; with --issues it also opens one GitHub issue for each.
An issue is opened once: a closed one means that the paper was judged, so it is not reported again.
"""
import argparse
import re
import subprocess
import sys
import time
import unicodedata
from pathlib import Path

import requests
import yaml

ROOT = Path(__file__).resolve().parent.parent
API = "https://api.openalex.org/works"
AUTHOR = "A5085505896"   # public OpenAlex profile
OWNER = "huguryildiz"    # GitHub account that gets the issues
# Records that the Publications page does not list
NOT_PAPERS = {"software", "dataset", "dissertation", "paratext", "erratum", "peer-review"}
MOST = 10                # more new papers than this means a fault in the profile


def doi_of(address):
    """The DOI in an address, in small letters, or None."""
    found = re.match(r"https?://(?:dx\.)?doi\.org/(10\..+)", address or "", re.I)
    return found.group(1).lower() if found else None


def plain(title):
    """Letters and digits only, to compare titles."""
    return re.sub(r"[^a-z0-9]", "", unicodedata.normalize("NFKD", title).encode("ascii", "ignore").decode().lower())


def fetch_works():
    """All OpenAlex records of the author."""
    works, page = [], 1
    while True:
        params = {"filter": f"authorships.author.id:{AUTHOR}", "per-page": 100, "page": page,
                  "select": "id,doi,title,type,publication_year,primary_location"}
        for wait in (5, 20, None):
            r = requests.get(API, params=params, timeout=30)
            # a busy server gets two more chances
            if r.status_code not in (429, 500, 502, 503) or wait is None:
                break
            time.sleep(wait)
        if r.status_code != 200:
            sys.exit(f"ERROR: OpenAlex answered {r.status_code}.")
        body = r.json()
        works += body["results"]
        if not body["results"] or len(works) >= body["meta"]["count"]:
            break
        page += 1
    if not works:
        sys.exit("ERROR: OpenAlex gave no work for the author.")
    return works


def missing(works, record):
    """The works that are papers and are not in the publication record."""
    dois = {doi_of(p.get("doi")) for p in record} - {None}
    titles = {plain(p["title"]): doi_of(p.get("doi")) for p in record}
    # An older work belongs to another person with a similar name
    first = min(p["year"] for p in record)
    found = []
    for w in works:
        doi, title = doi_of(w["doi"]), plain(w["title"] or "")
        if w["type"] in NOT_PAPERS or (w["publication_year"] or first) < first or doi in dois:
            continue
        # The same title with another DOI is a new paper, unless it is the preprint of the listed one
        if title in titles and (not doi or not titles[title] or w["type"] == "preprint"):
            continue
        found.append(w)
    return found


def one_line(text):
    return " ".join((text or "").split())


def addresses(work):
    """The lines that identify a work in an issue. OpenAlex may add the DOI later, so its own address is kept too."""
    return [f"- Address: {a}" for a in (work["doi"], work["id"]) if a]


def describe(work):
    source = (work["primary_location"] or {}).get("source") or {}
    return "\n".join([one_line(work["title"]) or "Untitled", "",
                      f"- Venue: {one_line(source.get('display_name')) or 'unknown'}",
                      f"- Year: {work['publication_year'] or 'unknown'}",
                      f"- Type: {work['type']}", *addresses(work), ""])


def gh(*args):
    return subprocess.run(["gh", *args], check=True, capture_output=True, text=True).stdout


def not_reported(works):
    """The works that no open or closed issue of this check names."""
    # Only issues of the workflow count: anyone can open an issue in a public repository
    bodies = gh("issue", "list", "--app", "github-actions", "--state", "all", "--limit", "1000",
                "--json", "body", "--jq", ".[].body")
    # Whole lines are compared, so that one DOI cannot match the start of another
    known, new = set(bodies.lower().replace("\r", "").split("\n")), []
    for w in works:
        lines = {line.lower() for line in addresses(w)}
        if not lines & known:
            new.append(w)
        known |= lines
    return new


def open_issue(work):
    body = (describe(work) + "\nOpenAlex lists this paper for the author, and `data/publications.yml` does not have it. "
            "OpenAlex can be wrong: check the authors first. Add the paper, or close this issue; "
            "a closed issue is not opened again.\n")
    title = f"New publication? {one_line(work['title']) or work['id']}"[:200]
    print(gh("issue", "create", "--title", title, "--body", body, "--assignee", OWNER).strip())


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--issues", action="store_true", help="open a GitHub issue for each paper; for the workflow only")
    args = parser.parse_args()
    record = yaml.safe_load((ROOT / "data/publications.yml").read_text(encoding="utf-8"))
    works = fetch_works()
    new = missing(works, record)
    print(f"[OK] {len(works)} works on OpenAlex, {len(record)} listed papers, {len(new)} not listed")
    for w in new:
        print("\n" + describe(w))
    if not args.issues:
        return
    new = not_reported(new)
    print(f"[OK] {len(new)} not reported before")
    if len(new) > MOST:
        sys.exit(f"ERROR: more than {MOST} new papers. Look at the OpenAlex profile; no issue was opened.")
    for w in new:
        open_issue(w)


if __name__ == "__main__":
    main()
