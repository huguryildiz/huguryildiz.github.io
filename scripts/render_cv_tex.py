#!/usr/bin/env python3
"""data/cv.yml + data/software.yml + data/publications.yml + data/metrics/scholar_metrics.json -> main.tex

GENERATED FILE: main.tex is not edited by hand. Source: data/cv.yml, data/software.yml,
data/publications.yml and data/metrics/scholar_metrics.json. Regenerate with:

    python3 scripts/render_cv_tex.py --out cv/build/main.tex
"""
import argparse
import json
import re
from datetime import datetime
from pathlib import Path

import yaml
from jinja2 import Environment, FileSystemLoader

REPO_ROOT = Path(__file__).resolve().parent.parent
TEMPLATE_DIR = REPO_ROOT / "cv"
CV_YML = REPO_ROOT / "data" / "cv.yml"
SOFTWARE_YML = REPO_ROOT / "data" / "software.yml"
PUBLICATIONS_YML = REPO_ROOT / "data" / "publications.yml"
SCHOLAR_JSON = REPO_ROOT / "data" / "metrics" / "scholar_metrics.json"

# The PDF's citation section must quote the same snapshot the web pages quote.
# Anything missing here is a hard failure rather than a silently omitted number:
# a CV that prints "h-index:" with nothing after it is worse than no build.
SCHOLAR_REQUIRED = ("citations_display", "h_index", "i10_index", "updated_utc", "profile_url")

_ESCAPES = {
    "\\": r"\textbackslash{}",
    "&": r"\&",
    "%": r"\%",
    "$": r"\$",
    "#": r"\#",
    "_": r"\_",
    "{": r"\{",
    "}": r"\}",
    "~": r"\textasciitilde{}",
    "^": r"\textasciicircum{}",
}


def tex_escape(text: str) -> str:
    """LaTeX özel karakterlerini kaçışlar. Türkçe karakterlere ve en dash'e
    dokunmaz (preamble'da inputenc[utf8] + fontenc[T1] var)."""
    return "".join(_ESCAPES.get(ch, ch) for ch in text)


def emphasise(text: str) -> str:
    r"""Nötr **…** vurgusunu \textbf{…} hâline getirir.
    tex_escape'ten SONRA çağrılmalı."""
    return re.sub(r"\*\*(.+?)\*\*", r"\\textbf{\1}", text)


def mdlink_to_href(text: str) -> str:
    r"""Inline [text](url) işaretini \href{url}{\underline{text}} hâline getirir.
    Saf bir sözdizimi dönüştürücüdür: hiçbir parçayı kendisi kaçışlamaz veya
    değiştirmez — çağıranın `text` ve `url` içeriğini önceden hazırlamış olması
    beklenir (bkz. tex_text, `url`'i kaçışsız bırakırken `text`'i kaçışlar).
    `]` hemen ardından `(` gelmediği sürece eşleşmez, bu yüzden alâkasız bir
    ``[3] (bkz. ...)`` metnini bozmaz."""
    return re.sub(
        r"\[([^\]]+)\]\(([^)]+)\)",
        lambda m: r"\href{%s}{\underline{%s}}" % (m.group(2), m.group(1)),
        text,
    )


def host_initials(name: str) -> str:
    """'Prof. Ian F. Akyildiz' -> 'I. F. Akyildiz': drops an honorific prefix and
    abbreviates every given name to its initial, keeping the surname in full."""
    name = re.sub(r"^(Prof\.|Dr\.)\s+", "", name)
    parts = name.split(" ")
    *given, surname = parts
    initials = [p if p.endswith(".") else p[0] + "." for p in given]
    return " ".join(initials + [surname])


def sentence_case(text: str) -> str:
    """Title Case -> sentence case: lowercases every word except the first."""
    words = text.split(" ")
    return " ".join([words[0]] + [w.lower() for w in words[1:]])


_MDLINK_RE = re.compile(r"\[([^\]]+)\]\(([^)]+)\)")


def tex_text(text: str) -> str:
    r"""Escape edilip vurgu ve link işaretleri LaTeX'e çevrilmiş düz metin.

    Naif "tex_escape(text) sonra mdlink_to_href" sırası [text](url)
    işaretlerindeki url'i de kaçışlar — url bir & veya _ içeriyorsa \href
    kırılır. Bunun yerine metin [text](url) eşleşmelerine göre parçalara
    bölünür: her düz-metin parçası VE her linkin görünen `text`'i
    tex_escape + emphasise'ten geçer, ama `url` bu ikisinden asla geçmez —
    zaten geçerli bir URL, kaçışlanmaya ihtiyacı yok."""
    out = []
    pos = 0
    for m in _MDLINK_RE.finditer(text):
        out.append(emphasise(tex_escape(text[pos:m.start()])))
        link_text = emphasise(tex_escape(m.group(1)))
        url = m.group(2)
        out.append(mdlink_to_href(f"[{link_text}]({url})"))
        pos = m.end()
    out.append(emphasise(tex_escape(text[pos:])))
    return "".join(out)


def load_scholar():
    """Google Scholar anlık görüntüsünü okur ve şablona hazırlar.

    Fail-closed: dosya yoksa, bozuksa ya da beklenen anahtarlardan biri
    eksikse render'ı düşürür. Sessizce boş bir metrik basmaktansa Actions
    derlemesinin kırılıp bir önceki PDF'in canlı kalması yeğdir (deploy.yml
    içindeki `test -s` guard'ıyla aynı felsefe)."""
    try:
        data = json.loads(SCHOLAR_JSON.read_text(encoding="utf-8"))
    except FileNotFoundError:
        raise SystemExit(f"render_cv_tex: {SCHOLAR_JSON} bulunamadı; CV metrikleri "
                         f"tek kaynaktan gelmek zorunda, elle yazılamaz.")
    except json.JSONDecodeError as exc:
        raise SystemExit(f"render_cv_tex: {SCHOLAR_JSON} okunamadı ({exc}).")
    missing = [k for k in SCHOLAR_REQUIRED if not data.get(k)]
    if missing:
        raise SystemExit(f"render_cv_tex: {SCHOLAR_JSON} içinde eksik alan(lar): "
                         f"{', '.join(missing)}.")
    data["updated_display"] = scholar_date(data["updated_utc"])
    return data


def scholar_date(updated_utc: str) -> str:
    """'2026-07-25T19:45:11Z' -> 'Jul 2026' — web sayfalarındaki `%b %Y` ile aynı."""
    return datetime.strptime(updated_utc, "%Y-%m-%dT%H:%M:%SZ").strftime("%b %Y")


def load_data():
    cv = yaml.safe_load(CV_YML.read_text(encoding="utf-8"))
    projects = yaml.safe_load(SOFTWARE_YML.read_text(encoding="utf-8"))
    cv["selected_research_software"] = sorted(
        ({"title": p.get("title_cv", p["title"]), "url": p["github"], "detail_tex": p["description_cv"]}
         for p in projects if p["include_in_cv"]),
        key=lambda project: project["title"].casefold(),
    )
    pubs = yaml.safe_load(PUBLICATIONS_YML.read_text(encoding="utf-8"))
    return cv, pubs


def numbered_by_type(pubs, pub_type, prefix):
    """Verilen type için yıla göre azalan sırada [PREFIX<n>] numaralarını hesaplar.
    En yeni kayıt en yüksek numarayı alır (örn. 24 kayıttan en yeni [J24]).

    Numaralama, data/publications.yml içindeki kayıtların ZATEN azalan yıl
    sırasında olduğunu varsayar (dosya konumuna göre numaralandırır, yılı
    yeniden sıralamaz). Bu varsayım bozulursa -- örn. sıra dışı bir kayıt
    eklenirse -- sessizce yanlış numaralandırmak yerine burada yüksek sesle
    patlar; assertion'ı bastırıp sessizce yeniden sıralamayın."""
    items = [p for p in pubs if p["type"] == pub_type]
    for a, b in zip(items, items[1:]):
        assert a["year"] >= b["year"], (
            f"data/publications.yml: {prefix} entries must stay in descending-year "
            f"order (numbering assumes file order == year order); found year "
            f"{a['year']} immediately before year {b['year']}"
        )
    n = len(items)
    numbered = []
    for i, p in enumerate(items):
        numbered.append({"num": n - i, "id": f"{prefix}{n - i}", **p})
    return numbered


def split_detail(detail: str):
    """'VOL(ISSUE), PAGES' ya da 'VOL, PAGES' -> (vol, rest).
    rest, kapanan \\emph parantezinden hemen sonra basılan kısımdır
    (issue varsa parantezle başlar, yoksa virgülle)."""
    paren = detail.find("(")
    comma = detail.find(",")
    if paren != -1 and (comma == -1 or paren < comma):
        return detail[:paren], detail[paren:]
    if comma != -1:
        return detail[:comma], detail[comma:]
    return detail, ""


def split_conf_detail(detail: str):
    """'pp. 1-4, IEEE' -> ('pp. 1-4', 'IEEE') for confint/confnat/proceedings entries."""
    pages, _, publisher = detail.rpartition(",")
    return pages.strip(), publisher.strip()


def prepare_publication(p):
    out = dict(p)
    out["authors_tex"] = tex_text(p["authors"])
    out["title_tex"] = tex_escape(p["title"])
    out["venue_tex"] = tex_escape(p["venue"])
    if p["type"] in ("journal", "editorial"):
        vol, rest = split_detail(p["detail"])
        out["vol_tex"] = tex_escape(vol)
        out["detail_rest_tex"] = tex_escape(rest)
    else:
        pages, publisher = split_conf_detail(p["detail"])
        out["pages_tex"] = tex_escape(pages)
        out["publisher_tex"] = tex_escape(publisher)
    if p.get("month"):
        out["date_tex"] = f"{p['year']}, {p['month']}"
    else:
        out["date_tex"] = str(p["year"])
    return out


def skill_tex(name: str) -> str:
    """Escapes one skill name; LaTeX gets its logo."""
    return r"\LaTeX{}" if name == "LaTeX" else tex_escape(name)


def role_period(period: str) -> str:
    """Render the web appointment dates in the compact PDF format."""
    return " – ".join(
        "Present" if part == "present" else datetime.strptime(part, "%b %Y").strftime("%m/%Y")
        for part in period.split(" – ")
    )


def technical_skills(cv: dict) -> list:
    """Builds the PDF Technical Skills lines from technical_skills and toolbox."""
    # Tool names per toolbox group, as /cv/ shows them
    groups = {g["group"]: [i["name"] for i in g["items"]] for g in cv["toolbox"]}
    lines = []
    for entry in cv["technical_skills"]:
        parts = []
        # Methods first, comma-separated
        if entry.get("methods"):
            parts.append(", ".join(skill_tex(m) for m in entry["methods"]))
        # Then the tools of the named group; an unknown name fails the build
        if entry.get("toolbox_group"):
            name = entry["toolbox_group"]
            if name not in groups:
                raise KeyError(f"technical_skills: unknown toolbox group {name!r}")
            parts.append(", ".join(skill_tex(t) for t in groups[name]))
        lines.append({"label_tex": tex_escape(entry["label"]),
                      "text_tex": "; ".join(parts) + "."})
    return lines


def build_context(cv, pubs, scholar):
    journals = [prepare_publication(p) for p in numbered_by_type(pubs, "journal", "J")]
    editorials = [prepare_publication(p) for p in numbered_by_type(pubs, "editorial", "E")]
    confints = [prepare_publication(p) for p in numbered_by_type(pubs, "confint", "C")]
    confnats = [prepare_publication(p) for p in numbered_by_type(pubs, "confnat", "CT")]

    journals_by_id = {j["id"]: j for j in journals}
    research_areas_tex = ", ".join(tex_escape(a) for a in cv["research_areas"])

    return {
        "cv": cv,
        "role_period": role_period,
        "theses_by_year": {str(t["year"]): t for t in cv["theses_own"]},
        "scholar": scholar,
        "tex": tex_text,
        "esc": tex_escape,
        "host_initials": host_initials,
        "sentence_case": sentence_case,
        "journals": journals,
        "editorials": editorials,
        "confints": confints,
        "confnats": confnats,
        "journals_by_id": journals_by_id,
        "research_areas_tex": research_areas_tex,
        "technical_skills": technical_skills(cv),
    }


def render(cv: dict, pubs: list, scholar: dict, out_path: Path) -> None:
    env = Environment(
        loader=FileSystemLoader(str(TEMPLATE_DIR)),
        trim_blocks=True,
        lstrip_blocks=True,
        keep_trailing_newline=True,
    )
    template = env.get_template("cv.tex.j2")
    ctx = build_context(cv, pubs, scholar)
    # Create the output folder (cv/build/ is not tracked) before writing
    out_path.parent.mkdir(parents=True, exist_ok=True)
    out_path.write_text(template.render(**ctx), encoding="utf-8")


def main():
    parser = argparse.ArgumentParser(description="Render main.tex from data/cv.yml + data/software.yml + data/publications.yml")
    parser.add_argument("--out", type=Path, default=REPO_ROOT / "cv" / "build" / "main.tex")
    args = parser.parse_args()
    cv, pubs = load_data()
    render(cv, pubs, load_scholar(), args.out)
    print(f"wrote {args.out}")


if __name__ == "__main__":
    main()
