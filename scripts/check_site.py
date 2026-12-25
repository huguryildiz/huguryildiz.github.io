"""Validate Astro output offline after a build. Run from the repository root."""
import re
from html.parser import HTMLParser
from pathlib import Path
from urllib.parse import unquote, urljoin, urlsplit
from xml.etree import ElementTree

import yaml

ROOT = Path('dist')
SITE = 'https://huguryildiz.com'
errors = []


def check(ok, message):
    if not ok:
        errors.append(message)


class Page(HTMLParser):
    def __init__(self, file):
        super().__init__()
        self.tags = []
        self.feed(file.read_text(encoding='utf-8'))
        self.close()
        self.ids = {a['id'] for _, a in self.tags if 'id' in a}

    def handle_starttag(self, tag, attrs):
        self.tags.append((tag, dict(attrs)))


def check_pages():
    pages = {'/' + str(f.relative_to(ROOT)).removesuffix('index.html'): Page(f)
             for f in ROOT.rglob('*.html')}
    sitemap = [e.text for e in ElementTree.parse(ROOT / 'sitemap.xml').iterfind('.//{*}loc')]
    check(len(set(sitemap)) == len(sitemap), 'Duplicate sitemap URLs')
    for url in sitemap:
        check(url.startswith(SITE + '/') and (ROOT / unquote(url[len(SITE)+1:])).exists(),
              f'Missing sitemap target {url}')
    descriptions = set()
    for path, page in pages.items():
        tags = page.tags
        # A redirect page only has to lead to a page that exists
        refresh = [a.get('content', '') for t, a in tags if t == 'meta' and a.get('http-equiv') == 'refresh']
        if refresh:
            check(refresh[0].partition('url=')[2] in pages, f'{path} broken redirect {refresh[0]}')
            continue
        canonical = [a.get('href') for t, a in tags if t == 'link' and a.get('rel') == 'canonical']
        check(canonical == [SITE + path], f'{path} canonical')
        check(path == '/404.html' or SITE + path in sitemap, f'{path} missing from sitemap')
        check(sum(t == 'h1' for t, _ in tags) == 1, f'{path} expected one h1')
        desc = [a.get('content') for t, a in tags if t == 'meta' and a.get('name') == 'description']
        check(len(desc) == 1 and desc[0] and desc[0] not in descriptions, f'{path} description')
        descriptions.update(desc)
        for tag, a in tags:
            check(tag != 'img' or 'alt' in a, f'{path} missing image alt')
            refs = [a.get(k) for k in ('href', 'src', 'poster', 'data-src')]
            if a.get('property') == 'og:image':
                refs.append(a.get('content'))
            for ref in filter(None, refs):
                url = urlsplit(urljoin(SITE + path, ref))
                if url.netloc != urlsplit(SITE).netloc:
                    continue
                dest = unquote(url.path)
                check((ROOT / dest.lstrip('/')).exists(), f'{path} missing {ref}')
                if url.fragment and dest in pages:
                    check(unquote(url.fragment) in pages[dest].ids, f'{path} broken anchor {ref}')
    print(f'{len(pages)} HTML pages, {len(sitemap)} sitemap entries')
    return pages['/publications/']


def check_publications(page):
    pubs = yaml.safe_load(Path('data/publications.yml').read_text(encoding='utf-8'))
    links = {a.get('href') for tag, a in page.tags if tag == 'a'}
    copies = [a['data-bib'] for tag, a in page.tags if tag == 'button' and 'data-bib' in a]
    entries, dois = [], set()
    for pub in pubs:
        key = pub.get('key') or Path(pub['pdf']).stem
        link = f'/publications/{key}.bib'
        entry = (ROOT / link[1:]).read_text(encoding='utf-8')
        check(link in links and ('pdf' not in pub or pub['pdf'] in links), f'{key} missing download')
        check(copies.count(entry) == 1, f'{key} clipboard mismatch')
        check('{' + key + ',' in entry and f"year = {{{pub['year']}}}" in entry, f'{key} metadata')
        title = re.sub(r'\\([&%$#_])', r'\1', entry)
        check(pub['title'] in title, f'{key} title')
        if pub.get('doi'):
            doi = pub['doi'].removeprefix('https://doi.org/')
            check(re.fullmatch(r'10\.\d{4,9}/\S+', doi) and doi.lower() not in dois, f'{key} invalid or repeated DOI')
            check(f'doi = {{{doi}}}' in entry and pub['doi'] in links, f'{key} DOI mismatch')
            dois.add(doi.lower())
        else:
            check('doi = ' not in entry, f'{key} unexpected DOI')
        entries.append(entry)
    check(len(copies) == len(entries) > 0, 'Unexpected number of clipboard entries')
    check('/publications/all.bib' in links and
          (ROOT / 'publications/all.bib').read_text(encoding='utf-8') == '\n'.join(entries),
          'Complete bibliography mismatch')
    print(f'{len(entries)} records, {len(dois)} DOIs')


if __name__ == '__main__':
    check_publications(check_pages())
    if errors:
        raise SystemExit('\n'.join(errors))
