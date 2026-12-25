"""Fetch aggregated GoatCounter statistics into data/metrics/site_stats.json.

The /stats/ report lets a reader switch between preset and arbitrary date
ranges. Presets are queried directly, while ``daily_breakdowns`` stores one
small, exact aggregate per site-calendar day. The browser can therefore merge the daily
blocks for a custom range without exposing raw hits or falling back to
all-time figures.

GoatCounter reports tracked events in the same totals and hit list as real
page views. This script separates them before it computes page-view totals,
daily trends, and hourly profiles; clicks never inflate a page-view KPI.

Requires GOATCOUNTER_API_TOKEN. Run by .github/workflows/update-goatcounter.yml.
"""

import ipaddress, os, re, sys, json, time, unicodedata, requests
from datetime import date, datetime, timedelta, timezone
from zoneinfo import ZoneInfo, ZoneInfoNotFoundError

from site_labels import OTHER, label

TOKEN = os.getenv("GOATCOUNTER_API_TOKEN", "").strip()
if not TOKEN:
    sys.exit("ERROR: GOATCOUNTER_API_TOKEN env var is missing.")

SITE = "huguryildiz.goatcounter.com"
SITE_NAME = SITE.split(".goatcounter.com")[0]
BASE = f"https://{SITE}/api/v0"
HEADERS = {"Authorization": f"Bearer {TOKEN}"}

TRACKING_START = date(2019, 1, 1)
SITE_TIMEZONE = os.getenv("GOATCOUNTER_SITE_TIMEZONE", "Europe/Istanbul").strip()
try:
    SITE_ZONE = ZoneInfo(SITE_TIMEZONE)
except ZoneInfoNotFoundError:
    sys.exit(f"ERROR: unknown GOATCOUNTER_SITE_TIMEZONE: {SITE_TIMEZONE}")
TODAY = datetime.now(timezone.utc).date()

# Limit daily backfill work. Days with both clicks and views require one
# query per page per dimension. Store progress for the following run.
SCHEMA = 3
DAILY_CALL_BUDGET = int(os.getenv("GOATCOUNTER_DAILY_CALL_BUDGET", "280"))
RATE_LIMITED = False
REQUEST_DELAY_SECONDS = float(os.getenv("GOATCOUNTER_REQUEST_DELAY_SECONDS", "0.32"))

# key, label, length in days (None = everything since TRACKING_START), and how
# many days back the window ends. The offset is what lets "yesterday" be a
# single day that is not the most recent one.
WINDOWS = [
    ("today", "Today", 1, 0),
    ("yesterday", "Yesterday", 1, 1),
    ("7d", "Last 7 days", 7, 0),
    ("30d", "Last 30 days", 30, 0),
    ("90d", "Last 90 days", 90, 0),
    ("12m", "Last 12 months", 365, 0),
    ("all", "All time", None, 0),
]

# JSON key -> API path. /stats/hits is absent on purpose: it carries pages,
# events and the hour-of-day profile in a single response, so fetch_window
# handles it separately rather than fetching it once per derived list.
DIMENSIONS = [
    ("countries", "/stats/locations"),
    ("referrers", "/stats/toprefs"),
    ("browsers", "/stats/browsers"),
    ("systems", "/stats/systems"),
    ("sizes", "/stats/sizes"),
    ("languages", "/stats/languages"),
]

# A location, browser, system, or language value may be empty in GoatCounter.
# The public report excludes such unknown values rather than inferring them, so
# only content pages must sum to the page-view KPI. Screen sizes are optional,
# but when present they must reconcile as well.
COMPLETE_PAGEVIEW_DIMENSIONS = ("pages",)
OPTIONAL_PAGEVIEW_DIMENSIONS = ("sizes",)

REGION_COUNTRIES = 5

# Turkish provinces, keyed by the licence-plate number that doubles as the
# ISO 3166-2:TR suffix (TR-34) and as the `data-code` on public/assets/maps/turkey.svg.
# GoatCounter resolves regions through MaxMind GeoLite2, which returns the
# transliterated ISO name ("Istanbul", "Sanliurfa"); province_key() folds those
# onto the Turkish spellings below, so the map and the ranked list can share one
# canonical name instead of showing "Sanliurfa" beside "Şanlıurfa".
TR_PROVINCES = {
    "01": "Adana", "02": "Adıyaman", "03": "Afyonkarahisar", "04": "Ağrı",
    "05": "Amasya", "06": "Ankara", "07": "Antalya", "08": "Artvin",
    "09": "Aydın", "10": "Balıkesir", "11": "Bilecik", "12": "Bingöl",
    "13": "Bitlis", "14": "Bolu", "15": "Burdur", "16": "Bursa",
    "17": "Çanakkale", "18": "Çankırı", "19": "Çorum", "20": "Denizli",
    "21": "Diyarbakır", "22": "Edirne", "23": "Elazığ", "24": "Erzincan",
    "25": "Erzurum", "26": "Eskişehir", "27": "Gaziantep", "28": "Giresun",
    "29": "Gümüşhane", "30": "Hakkâri", "31": "Hatay", "32": "Isparta",
    "33": "Mersin", "34": "İstanbul", "35": "İzmir", "36": "Kars",
    "37": "Kastamonu", "38": "Kayseri", "39": "Kırklareli", "40": "Kırşehir",
    "41": "Kocaeli", "42": "Konya", "43": "Kütahya", "44": "Malatya",
    "45": "Manisa", "46": "Kahramanmaraş", "47": "Mardin", "48": "Muğla",
    "49": "Muş", "50": "Nevşehir", "51": "Niğde", "52": "Ordu",
    "53": "Rize", "54": "Sakarya", "55": "Samsun", "56": "Siirt",
    "57": "Sinop", "58": "Sivas", "59": "Tekirdağ", "60": "Tokat",
    "61": "Trabzon", "62": "Tunceli", "63": "Şanlıurfa", "64": "Uşak",
    "65": "Van", "66": "Yozgat", "67": "Zonguldak", "68": "Aksaray",
    "69": "Bayburt", "70": "Karaman", "71": "Kırıkkale", "72": "Batman",
    "73": "Şırnak", "74": "Bartın", "75": "Ardahan", "76": "Iğdır",
    "77": "Yalova", "78": "Karabük", "79": "Kilis", "80": "Osmaniye",
    "81": "Düzce",
}

# Names that do not fold onto a province by transliteration alone: renamed
# provinces (Içel became Mersin in 2002) and the short forms GeoLite2 has been
# seen to use.
TR_ALIASES = {"icel": "33", "afyon": "03", "urfa": "63", "kmaras": "46"}
# How many of the busiest pages get their own referrer lookup (one request each).
REF_PAGES = 5
# List endpoints that reject an `offset` parameter (see stats_list).
NO_OFFSET = {"/stats/hits"}


def get(path, start, end, params=None):
    """GET an API path for a date range. Returns parsed JSON, or None on any
    failure so a single bad endpoint never aborts the whole run.

    Transient failures (connection errors, 5xx, rate limiting) are retried:
    a single blip used to abort the whole run and skip that day's snapshot.
    A 4xx is a request we got wrong, so it is not retried.
    """
    # /hits and /total read instants. Dimension endpoints use the calendar
    # labels in the account zone to select UTC day aggregates.
    zone = timezone.utc if path in ("/stats/hits", "/stats/total") else SITE_ZONE
    start_at = datetime.combine(start, datetime.min.time(), zone)
    end_at = datetime.combine(end, datetime.max.time().replace(microsecond=0), zone)
    q = {
        "start": start_at.isoformat(timespec="seconds"),
        "end": end_at.isoformat(timespec="seconds"),
    }
    q.update(params or {})
    return request_json(path, q, f"[{start}..{end}]")


def request_json(path, query, label=""):
    """GET an API path with the given query and retry transient failures.

    Returns parsed JSON, or None after three failed attempts, a 4xx answer
    other than 404, or once the rate limit has been hit.
    """
    global RATE_LIMITED
    if RATE_LIMITED:
        return None
    url = f"{BASE}{path}"
    where = f"{path} {label}".strip()

    for attempt in range(3):
        if attempt:
            time.sleep(2 ** attempt)
        try:
            r = requests.get(url, headers=HEADERS, params=query, timeout=30)
        except requests.RequestException as e:
            print(f"[WARN] {where}: request failed ({e})")
            continue
        time.sleep(REQUEST_DELAY_SECONDS)  # stay below GoatCounter's 4 req/s limit
        if r.status_code == 200:
            try:
                return r.json()
            except ValueError:
                print(f"[WARN] {where}: non-JSON response, skipping")
                return None
        print(f"[WARN] {where}: HTTP {r.status_code} - {r.text[:200]}")
        if r.status_code == 429:
            RATE_LIMITED = True
            reset = r.headers.get("X-Rate-Limit-Reset") or r.headers.get("Retry-After")
            if reset:
                print(f"[WARN] GoatCounter rate limit reset hint: {reset}; skipping this request")
            return None
        # 404 is normally "we got the path wrong", but GoatCounter intermittently
        # answers a valid stats path with its HTML 404 page around the scheduled
        # run time; those runs aborted while a manual re-run minutes later
        # succeeded. It is retried like a 5xx, and still gives up after three.
        if r.status_code < 500 and r.status_code not in (404, 429):
            return None
    return None


def stats_list(path, start, end, limit=100, max_pages=10, extra=None, strict=False):
    """Fetch a /stats/<x> list endpoint, paginating while the API reports
    `more: true`.

    /stats/hits is the one list endpoint that takes no `offset`, and
    GoatCounter rejects an unknown query parameter with a 400 rather than
    ignoring it — sending one there returned an HTML error page and left the
    "most viewed pages" panel empty. One answer holds at most 100 paths, so a
    range with more is read again as two shorter ranges and merged. A single
    day with more is continued by excluding the paths already received.
    """
    paged = path not in NO_OFFSET
    out, offset = [], 0
    for _ in range(max_pages if paged else 1):
        params = {"limit": limit}
        params.update(extra or {})
        if paged:
            params["offset"] = offset
        data = get(path, start, end, params)
        if data is None:
            if strict:
                return None
            break
        # Each list endpoint names its payload differently: `stats` for the
        # dimension breakdowns, `hits` for pages, `refs` for the per-page
        # referrer detail.
        payload_keys = ("stats", "hits", "refs")
        items = data.get("stats") or data.get("hits") or data.get("refs") or []
        if not items:
            # A 200 with nothing readable means the payload keys differ from
            # what we look for; print them so the next run can be diagnosed.
            print(f"[INFO] {path} [{start}..{end}]: no items; response keys = {sorted(data)}")
            if strict and not any(key in data for key in payload_keys):
                return None
            break
        out.extend(items)
        if not data.get("more"):
            break
        if not paged:
            if start < end:
                middle = start + (end - start) // 2
                halves = [stats_list(path, a, b, limit, max_pages, extra, strict)
                          for a, b in ((start, middle), (middle + timedelta(days=1), end))]
                if None in halves:
                    return None
                return merge_hits(halves[0] + halves[1])
            rest = remaining_hits(path, start, limit, max_pages, extra, out)
            if rest is None:
                print(f"[WARN] {path} [{start}..{end}]: the paths after the first {limit} could not be read")
                if strict:
                    return None
                break
            out.extend(rest)
            break
        offset += limit
    return out


def remaining_hits(path, day, limit, max_pages, extra, first):
    """The paths of one day after the first answer, or None when they cannot all be read."""
    seen, rest = {hit.get("path_id") for hit in first}, []
    for _ in range(max_pages):
        if None in seen:
            return None
        # One comma-separated value: a repeated key would keep only its first ID
        exclude = ",".join(str(i) for i in sorted(seen))
        data = get(path, day, day, {"limit": limit, **(extra or {}), "exclude_paths": exclude})
        items = (data or {}).get("hits")
        # A path that comes back means the exclusion was ignored
        if items is None or any(hit.get("path_id") in seen for hit in items):
            return None
        rest.extend(items)
        if not data.get("more"):
            return rest
        if not items:
            return None
        seen.update(hit.get("path_id") for hit in items)
    return None


def merge_hits(hits):
    """Join the rows of one path that came from ranges next to each other."""
    merged = {}
    for hit in hits:
        key = (hit.get("path"), bool(hit.get("event")))
        if key not in merged:
            merged[key] = dict(hit, count=0, stats=[])
        row = merged[key]
        row["count"] += int(hit.get("count") or 0)
        row["stats"] += hit.get("stats") or []
        # The later range knows the current title of the page
        row["title"] = hit.get("title") or row.get("title")
    return list(merged.values())


# Referrers that GoatCounter names itself instead of giving their host
REFERRER_GROUPS = {"Google", "Yandex", "Baidu", "Email", "RSS", "Reddit", "Twitter", "Hacker News",
                   "Telegram Messenger", "Slack Chat"}


def public_referrer(name):
    """False for free text, and for a referrer on a private network, such as a local preview of the site."""
    if name in REFERRER_GROUPS:
        return True
    # Anyone can send any referrer; only the form of an address is accepted
    if not re.fullmatch(r"(https?://)?(\[[0-9A-Fa-f:.]+\]|[\w-]+(\.[\w-]+)+)(:\d+)?(/\S*)?", name):
        return False
    host = name.split("://")[-1].split("/")[0]
    # The port goes, but the colons of a bare IPv6 address stay
    host = host[1:].split("]")[0] if host.startswith("[") else host.split(":")[0] if host.count(":") == 1 else host
    host = host.lower().rstrip(".")
    try:
        return ipaddress.ip_address(host).is_global
    except ValueError:
        return not (host == "localhost" or host == "home.arpa"
                    or host.endswith((".localhost", ".local", ".internal", ".home.arpa")) or ".corp." in host)


def clean_referrers(rows):
    """Rows of accepted referrers by site: the rest of an address is free text, except a page of this site."""
    out = []
    for row in rows:
        if not public_referrer(row["name"]):
            continue
        name = row["name"].split("://")[-1]
        host, _, path = name.partition("/")
        own = host.lower().removeprefix("www.") in ("huguryildiz.com", "huguryildiz.github.io")
        if own and label("/" + path.rstrip("/"), False)[0] != OTHER:
            host = name
        out.append(dict(row, name=host))
    return merge_rows(out, "name")


def known_address(row):
    """The row with an address and a title from the repository; its count and ID stay."""
    path, title = label(row["path"], row["event"])
    return {**row, "path": path, "title": title}


def normalize(key, items):
    """Reduce an API list to the {name/path, count} shape the report reads."""
    if key == "pages":
        # `event` separates a real page from a tracked interaction (a CV
        # download, a DOI click); both arrive in the same /stats/hits list and
        # are split apart by the caller.
        rows = [known_address({"path": i.get("path"), "title": "",
                               "path_id": i.get("path_id"), "event": bool(i.get("event")),
                               "count": int(i.get("count") or 0)})
                for i in items if i.get("path")]
    elif key == "countries":
        rows = [{"code": i.get("id"), "name": i.get("name"), "count": int(i.get("count") or 0)}
                for i in items if i.get("id")]
    elif key == "referrers":
        rows = clean_referrers({"name": i.get("name"), "count": int(i.get("count") or 0)}
                               for i in items
                               if i.get("name")
                               and SITE_NAME not in i["name"]
                               and "huguryildiz.com" not in i["name"])
    else:
        rows = [{"name": i.get("name"), "count": int(i.get("count") or 0)}
                for i in items if i.get("name")]
    rows.sort(key=lambda r: r["count"], reverse=True)
    return rows


def merge_rows(rows, field):
    merged = {}
    for row in rows:
        key = row[field]
        if key not in merged:
            merged[key] = dict(row, count=0)
        merged[key]["count"] += row["count"]
    return sorted(merged.values(), key=lambda r: r["count"], reverse=True)


def dimension_filters(pages, events):
    # A repeated include_paths key previously returned just the leading
    # page. A complete event-free day needs no filter. Otherwise query each
    # non-event path separately so the API never has to decode an array.
    if not pages:
        return []
    if not events:
        return [(None, sum(p["count"] for p in pages))]
    if any(not p.get("path_id") for p in pages):
        raise ValueError("Missing path ID on a day with events")
    return [({"include_paths": [str(p["path_id"])]}, p["count"]) for p in pages]


def province_key(name):
    """Fold a province name to a comparison key: lower-case, unaccented, and
    stripped of spaces and punctuation. 'Şanlıurfa', 'Sanliurfa' and
    'SANLIURFA' all reduce to 'sanliurfa'. The dotted capital İ needs the
    explicit substitution because casefolding it leaves a combining dot that
    NFKD then splits into its own character."""
    flat = unicodedata.normalize("NFKD", name.replace("İ", "I").replace("ı", "i"))
    flat = "".join(c for c in flat if not unicodedata.combining(c))
    return "".join(c for c in flat.lower() if c.isalnum())


TR_BY_KEY = {province_key(n): c for c, n in TR_PROVINCES.items()}
TR_BY_KEY.update(TR_ALIASES)


def window_bounds(days, offset):
    if days is None:
        return TRACKING_START, TODAY
    end = TODAY - timedelta(days=offset)
    return max(TRACKING_START, end - timedelta(days=days - 1)), end


def hour_profile(hits):
    """Fold the per-path hourly buckets into one 24-slot hour-of-day profile.

    /stats/hits returns hourly buckets unless `group` is set, so the numbers
    are already in the response used for the page ranking and this costs no
    extra request. The hours are in the site's own time zone as configured in
    GoatCounter — recorded alongside the profile so the report can name it
    instead of leaving the reader to guess.
    """
    hours = [0] * 24
    for hit in hits:
        if hit.get("event"):
            continue
        for day in hit.get("stats") or []:
            for i, value in enumerate((day.get("hourly") or [])[:24]):
                hours[i] += int(value or 0)
    return hours


def attach_refs(pages, start, end):
    """Per-page referrer breakdown for the busiest pages.

    The site-wide referrer list answers "who links to the site"; this answers
    "who links to *this page*", which is the more useful question when one
    page dominates the ranking. Best-effort: a page without a stored path_id,
    or one the endpoint has nothing for, simply carries no `refs` key and the
    report omits its disclosure row.
    """
    for page in pages[:REF_PAGES]:
        path_id = page.get("path_id")
        if not path_id:
            continue
        refs = clean_referrers({"name": r.get("name"), "count": int(r.get("count") or 0)}
                               for r in stats_list("/stats/hits/%s" % path_id, start, end)
                               if r.get("name"))
        refs = [r for r in refs if r["count"]][:5]
        if refs and sum(r["count"] for r in refs) <= page["count"]:
            page["refs"] = refs
    return pages


def daily_series_from_hits(hits):
    """Merge per-path daily buckets into a page-view-only site series."""
    by_day = {}
    for hit in hits:
        if hit.get("event"):
            continue
        for point in hit.get("stats") or []:
            day = point.get("day")
            if day:
                hours = point.get("hourly") or []
                count = sum(int(v or 0) for v in hours) if hours else int(point.get("daily") or 0)
                by_day[day] = by_day.get(day, 0) + count
    return [{"date": day, "views": by_day[day]} for day in sorted(by_day)]


def fetch_site_meta():
    """Site time zone, first recorded hit and retention setting.

    The hour-of-day panel is unreadable without knowing which clock it is on,
    and `data_retention` is worth publishing next to it: it states how long
    GoatCounter keeps the raw hits this report is derived from. All of it is
    optional — the API shape here is thinner than the stats endpoints, so a
    miss degrades to an absent field rather than a failed run.
    """
    meta = {}
    # Not routed through get(): that helper always sends start/end, and this
    # endpoint rejects an unknown query parameter with a 400 rather than
    # ignoring it — the same trap documented on /stats/hits and `offset`.
    # The call is retried like the stats calls: it fails on some scheduled runs.
    data = request_json("/sites", {})
    if not isinstance(data, dict):
        print("[WARN] /sites: no usable response after retries")
        return meta
    sites = data.get("sites") or []
    site = next((s for s in sites if s.get("code") == SITE_NAME), sites[0] if sites else None)
    if not site:
        return meta
    # `timezone` used to be an object with a `Zone` field; the API now returns
    # the zone name as a plain string. Both shapes are read so neither a stale
    # nor a current response blanks the panel — and so a shape change cannot
    # crash the run again.
    tz = (site.get("user_defaults") or {}).get("timezone")
    zone = tz.get("Zone") if isinstance(tz, dict) else tz
    # The string form carries GoatCounter's country prefix ("TR.Europe/Istanbul");
    # the panel prints this verbatim, so only the IANA name is kept.
    if isinstance(zone, str) and "." in zone and "/" in zone:
        zone = zone.split(".", 1)[1]
    if zone and isinstance(zone, str):
        meta["timezone"] = zone
    if site.get("first_hit_at"):
        meta["first_hit_at"] = site["first_hit_at"]
    # The field is misspelled "setttings" in the API response, and has been
    # for as long as the v0 schema has existed; both spellings are read so a
    # future correction upstream does not silently blank the panel.
    settings = site.get("setttings") or site.get("settings") or {}
    if settings.get("data_retention") is not None:
        meta["data_retention_days"] = int(settings["data_retention"])
    return meta


def fetch_window(label, days, offset):
    """Build one preset window block.

    The total endpoint remains a required health check and supplies no public
    count: its ``total`` includes events. Page-view totals are derived from the
    non-event hit rows, the same rows shown in the readership panel.
    """
    start, end = window_bounds(days, offset)
    total = get("/stats/total", start, end)
    if total is None:
        return None, None, None

    block = {
        "label": label,
        "start": start.isoformat(),
        "end": end.isoformat(),
        "pageviews": 0,
    }

    # One /stats/hits response feeds three panels: the page ranking, the
    # tracked-interaction ranking, and the hour-of-day profile.
    hits = stats_list("/stats/hits", start, end, strict=True)
    if hits is None:
        return None, None, None
    rows = normalize("pages", hits)
    pages = [r for r in rows if not r["event"]]
    events = [r for r in rows if r["event"]]
    block["pages_total"] = len(pages)
    block["pages"] = attach_refs(pages, start, end)
    block["events_total"] = len(events)
    block["events"] = events
    block["pageviews"] = sum(r["count"] for r in pages)
    block["hourly"] = hour_profile(hits)

    return block, total, hits


def fetch_daily_breakdown(day):
    """Fetch one exact site-calendar-day block used for custom ranges."""
    hits = stats_list("/stats/hits", day, day, strict=True)
    if hits is None:
        return None
    rows = normalize("pages", hits)
    pages = [r for r in rows if not r["event"]]
    events = [r for r in rows if r["event"]]
    block = {
        "pageviews": sum(r["count"] for r in pages),
        "pages": pages,
        "events": events,
        "hourly": hour_profile(hits),
    }
    return add_dimensions(block, day)


def add_dimensions(block, day):
    result = block.copy()
    filters = dimension_filters(block["pages"], block["events"])
    for key, path in DIMENSIONS:
        rows = []
        for params, limit in filters:
            items = stats_list(path, day, day, extra=params, strict=True)
            if items is None:
                return None
            part = normalize(key, items)
            if sum(r["count"] for r in part) > limit:
                print(f"[WARN] {day} {key} exceeds its page count")
                return None
            rows.extend(part)
        result[key] = merge_rows(rows, "code" if key == "countries" else "name")
    return result


def temporal_blocks(hits, start, end):
    """Regroup site-local hourly buckets by UTC day before joining dimensions."""
    blocks = {}
    while start <= end:
        blocks[start.isoformat()] = dict(pages=[], events=[], pageviews=0, hourly=[0]*24)
        start += timedelta(days=1)
    for hit in hits:
        counts = {}
        for point in hit.get("stats") or []:
            hours = point.get("hourly") or []
            if not any(hours):
                continue
            if len(hours) != 24:
                raise ValueError("Incomplete hourly buckets")
            midnight = datetime.combine(date.fromisoformat(point["day"]), datetime.min.time(), SITE_ZONE)
            for hour, value in enumerate(hours):
                if not value:
                    continue
                utc = (midnight + timedelta(hours=hour)).astimezone(timezone.utc)
                day = utc.date().isoformat()
                n = int(value)
                counts[day] = counts.get(day, 0) + n
                if not hit.get("event"):
                    blocks[day]["hourly"][utc.hour] += n
                    blocks[day]["pageviews"] += n
        if sum(counts.values()) != int(hit["count"]):
            raise ValueError("Incomplete hit series, keeping the previous snapshot")
        for day, count in counts.items():
            row = normalize("pages", [dict(hit, count=count)])[0]
            blocks[day]["events" if row["event"] else "pages"].append(row)
    return blocks


def pageview_breakdown_mismatches(block):
    """Return page-view dimensions whose row sums disagree with the KPI."""
    expected = int(block.get("pageviews") or 0)
    mismatches = {}
    for key in COMPLETE_PAGEVIEW_DIMENSIONS + OPTIONAL_PAGEVIEW_DIMENSIONS:
        rows = block.get(key) or []
        if key in OPTIONAL_PAGEVIEW_DIMENSIONS and not rows:
            continue
        actual = sum(int(row.get("count") or 0) for row in rows)
        if actual != expected:
            mismatches[key] = actual
    return mismatches


def load_previous_site_meta():
    """Site metadata stored by the previous snapshot, or {} if none."""
    try:
        with open("data/metrics/site_stats.json", encoding="utf-8") as f:
            site = json.load(f).get("site")
    except (OSError, ValueError, AttributeError):
        return {}
    return site if isinstance(site, dict) else {}


def load_daily_cache():
    try:
        with open("data/metrics/site_stats.json", encoding="utf-8") as f:
            old = json.load(f)
    except (OSError, ValueError):
        return {}
    if old.get("schema") != SCHEMA:
        return {}
    cache = old.get("daily_breakdowns")
    if not isinstance(cache, dict):
        return {}
    # Stored days follow the present rules for addresses, titles and referrers
    for block in cache.values():
        for key in ("pages", "events"):
            block[key] = [known_address(r) for r in block.get(key) or []]
        if isinstance(block.get("referrers"), list):
            block["referrers"] = clean_referrers(block["referrers"])
    return cache


def add_regions(block, day):
    """Attach the day's Turkish province rows; None when the lookup fails."""
    tr = [r for r in block.get("countries") or [] if r.get("code") == "TR"]
    result = block.copy()
    # A day without views from Türkiye has an exact, empty province list.
    if not tr:
        result["regions"] = []
        return result
    rows = []
    for params, _ in dimension_filters(block["pages"], block["events"]):
        part, _ = fetch_regions(tr, day, day, params)
        if part is None:
            return None
        rows.extend(r for r in part if r["code"])
    # Province rows can never exceed the country's own count for the day.
    if sum(r["count"] for r in rows) > tr[0]["count"]:
        print(f"[WARN] {day} provinces exceed the Türkiye count")
        return None
    result["regions"] = merge_rows(rows, "code")
    return result


def region_cost(block):
    """API calls add_regions needs for one day."""
    if not any(r.get("code") == "TR" for r in block.get("countries") or []):
        return 0
    return len(dimension_filters(block["pages"], block["events"]))


def same_value(key, old, new):
    """Equality of a stored and a fetched field; the order of page and event rows does not count."""
    if key in ("pages", "events") and isinstance(old, list) and isinstance(new, list):
        old, new = (sorted(json.dumps(r, sort_keys=True) for r in rows) for rows in (old, new))
    return old == new


def enrich_days(blocks, cache, remaining=None):
    if remaining is None:
        remaining = DAILY_CALL_BUDGET
    for day in reversed(blocks):
        block = blocks[day]
        old = cache.get(day, {})
        if (day != TODAY.isoformat() and all(same_value(k, old.get(k), v) for k, v in block.items())
                and all(isinstance(old.get(k), list) for k, _ in DIMENSIONS)):
            blocks[day] = block = old
        else:
            cost = len(DIMENSIONS) * len(dimension_filters(block["pages"], block["events"]))
            if cost > remaining:
                continue
            remaining -= cost
            block = add_dimensions(block, date.fromisoformat(day))
            if block is None:
                continue
            blocks[day] = block
        # Province rows are cached per day like the other dimensions.
        if isinstance(block.get("regions"), list):
            continue
        cost = region_cost(block)
        if cost > remaining:
            continue
        remaining -= cost
        updated = add_regions(block, date.fromisoformat(day))
        if updated is not None:
            blocks[day] = updated
    return remaining


def assemble_window(window, blocks, provinces=False):
    days = [v for k,v in blocks.items() if window["start"] <= k <= window["end"]]
    original = {r["path"]: r for r in window["pages"]}
    window["pageviews"] = sum(d["pageviews"] for d in days)
    window["hourly"] = [sum(d["hourly"][i] for d in days) for i in range(24)]
    for key, field in [("pages", "path"), ("events", "path")] + [
            (k, "code" if k == "countries" else "name") for k, _ in DIMENSIONS]:
        complete = all(key in d for d in days)
        rows = merge_rows((r for d in days for r in d[key]), field) if complete else []
        window[key] = rows
        window[key+"_total"] = len(rows) if complete else None
    for row in window["pages"]:
        prev = original.get(row["path"], {})
        if prev.get("count") == row["count"] and prev.get("refs"):
            row["refs"] = prev["refs"]
    window.update(regions=[], regions_total=0, regions_unmatched=[])
    if not provinces:
        return
    tr = [r for r in window["countries"] if r["code"] == "TR"]
    if not tr:
        return
    rows = []
    start, end = date.fromisoformat(window["start"]), date.fromisoformat(window["end"])
    # Unknown addresses share one row in the window, but each keeps its own ID here
    pages = merge_rows((dict(r, path_id=r.get("path_id")) for d in days for r in d["pages"]), "path_id")
    for params, _ in dimension_filters(pages, window["events"]):
        part, unknown = fetch_regions(tr, start, end, params)
        if part is None:
            return
        rows.extend(r for r in part if r["code"])
        window["regions_unmatched"].extend(unknown)
    if sum(r["count"] for r in rows) <= tr[0]["count"]:
        window["regions"] = merge_rows(rows, "code")
        window["regions_total"] = len(window["regions"])


def window_daily_sum_mismatches(windows, daily_breakdowns, tracked_since):
    """Find preset windows whose direct total differs from daily aggregates."""
    mismatches = {}
    tracked_start = date.fromisoformat(tracked_since)
    for key, _, days, offset in WINDOWS:
        if key not in windows:
            continue
        start, end = window_bounds(days, offset)
        start = max(start, tracked_start)
        expected = sum(block["pageviews"] for day, block in daily_breakdowns.items()
                       if start.isoformat() <= day <= end.isoformat())
        actual = windows[key]["pageviews"]
        if expected != actual:
            mismatches[key] = {"window": actual, "daily": expected}
    return mismatches


def fetch_regions(countries, start, end, page_filter):
    """Sub-country regions for the busiest countries.

    GoatCounter resolves visitors to a country and, below it, an ISO 3166-2
    region — it has no city data at all (upstream request: arp242/goatcounter
    issue 850). For Turkey a region is a province, which is the closest this
    source gets to a city breakdown. The detail endpoint is best-effort: if it
    returns nothing, the map is displayed without province shading.

    Returns (rows, unmatched). GoatCounter sends no ISO code for a region, only
    a name, so Turkish rows are matched to a province code by name; whatever
    fails to match is returned alongside rather than dropped, so a name the
    table does not know shows up in the snapshot instead of silently vanishing
    from the map.
    """
    out, unmatched = [], []
    for country in countries[:REGION_COUNTRIES]:
        cc = country.get("code")
        if not cc:
            continue
        items = stats_list(f"/stats/locations/{cc}", start, end, extra=page_filter, strict=True)
        if items is None:
            return None, []
        for item in items:
            name = (item.get("name") or item.get("id") or "").strip()
            count = int(item.get("count") or 0)
            if not name or not count:
                continue
            # The detail endpoint repeats the country row itself; skip it.
            if name == country.get("name"):
                continue
            code = item.get("id")
            if cc == "TR":
                code = TR_BY_KEY.get(province_key(name))
                if code:
                    name = TR_PROVINCES[code]
                else:
                    unmatched.append({"name": name, "country": cc, "count": count})
            out.append({"name": name, "country": country.get("name"),
                        "country_code": cc, "code": code, "count": count})
    out.sort(key=lambda r: r["count"], reverse=True)
    unmatched.sort(key=lambda r: r["count"], reverse=True)
    return out, unmatched


def main():
    site_meta = fetch_site_meta()
    if not site_meta.get("timezone"):
        # Keep the last known metadata so the time-zone check below still runs
        # and the report keeps its time-zone and retention notes.
        # Fresh fields win; the previous snapshot only fills the missing ones.
        site_meta = {**load_previous_site_meta(), **site_meta}
        if site_meta.get("timezone"):
            print(f"[WARN] site meta unavailable; checking against the previous snapshot ({site_meta['timezone']})")
        else:
            print("[WARN] site meta unavailable; the time-zone check is skipped")
    reported_zone = site_meta.get("timezone")
    if reported_zone and reported_zone != SITE_TIMEZONE:
        sys.exit(f"ERROR: GoatCounter reports timezone {reported_zone}, but the collector is configured "
                 f"for {SITE_TIMEZONE}. Set GOATCOUNTER_SITE_TIMEZONE before collecting.")

    windows, all_hits = {}, None
    for key, label, days, offset in WINDOWS:
        print(f"[..] window {key} ({label})")
        block, _, hits = fetch_window(label, days, offset)
        if block is None:
            if key == "all":
                sys.exit("ERROR: could not fetch the all-time window; aborting to avoid overwriting good data.")
            print(f"[WARN] window {key}: skipped")
            continue
        windows[key] = block
        if key == "all":
            all_hits = hits

    blocks = temporal_blocks(all_hits, TRACKING_START, TODAY)
    tracked_since = next((day for day, b in blocks.items() if b["pageviews"]), None)
    if not tracked_since:
        sys.exit("ERROR: no page views returned.")
    blocks = {day: b for day, b in blocks.items() if day >= tracked_since}
    if sum(b["pageviews"] for b in blocks.values()) != windows["all"]["pageviews"]:
        sys.exit("ERROR: daily totals disagree with the all-time hit list.")
    # Resolve the current province map before spending quota on older days.
    cache = load_daily_cache()
    recent_start = (TODAY - timedelta(days=6)).isoformat()
    recent = {day: b for day, b in blocks.items() if day >= recent_start}
    older = {day: b for day, b in blocks.items() if day < recent_start}
    remaining = enrich_days(recent, cache)
    if "7d" in windows:
        assemble_window(windows["7d"], recent, provinces=True)
    enrich_days(older, cache, remaining)
    blocks.update(recent)
    blocks.update(older)
    daily_breakdowns = blocks
    timeseries = [{"date": day, "views": b["pageviews"]} for day, b in blocks.items()]
    for key, window in windows.items():
        if key != "7d":
            assemble_window(window, blocks)

    all_win = windows["all"]
    out = {
        "schema": SCHEMA,
        "report_timezone": "UTC",
        "updated": datetime.now(timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ"),
        "range": {"start": tracked_since, "end": TODAY.isoformat()},
        "window_order": [key for key, _, _, _ in WINDOWS if key in windows],
        "windows": windows,
        "timeseries": timeseries,
        "daily_breakdowns": daily_breakdowns,
        "site": site_meta,
        # Flat mirror of all-time data for older readers of this file.
        "totals": {"pageviews": all_win["pageviews"], "visitors": None},
        "pages": all_win["pages"],
        "countries": all_win["countries"],
        "referrers": all_win["referrers"],
        "browsers": all_win["browsers"],
        "systems": all_win["systems"],
        "sizes": all_win["sizes"],
    }

    if all_win["pageviews"] == 0:
        sys.exit("ERROR: all-time pageviews is 0. Check the API token / site.")

    for key, block in windows.items():
        if sum(block.get("hourly") or []) != block["pageviews"]:
            sys.exit(f"ERROR: {key} hourly total does not equal its page-view total; snapshot not written.")
        mismatches = pageview_breakdown_mismatches(block)
        if mismatches:
            print(f"[WARN] {key} breakdown totals {mismatches} do not equal page-view total "
                  f"{block['pageviews']}; affected breakdowns will be unavailable")

    if window_daily_sum_mismatches(windows, blocks, tracked_since):
        sys.exit("ERROR: inconsistent daily totals, snapshot not written.")

    os.makedirs("data/metrics", exist_ok=True)
    with open("data/metrics/site_stats.json", "w", encoding="utf-8") as f:
        json.dump(out, f, indent=2, ensure_ascii=False)

    for key in out["window_order"]:
        w = windows[key]
        print(f"[OK] {key:>4}: views={w['pageviews']} pages={w['pages_total']} "
              f"events={w['events_total']} countries={w['countries_total']} refs={w['referrers_total']} "
              f"browsers={w['browsers_total']} systems={w['systems_total']} sizes={w['sizes_total']} "
              f"langs={w['languages_total']}")
    print(f"[OK] tracked since {tracked_since}, {len(timeseries)} days of series")
    complete = sum("countries" in b for b in blocks.values())
    print(f"[OK] daily detail for {complete}/{len(blocks)} tracked days")
    print(f"[OK] site meta: {out['site'] or 'unavailable'}")
    print("[OK] Saved data/metrics/site_stats.json")


if __name__ == "__main__":
    main()
