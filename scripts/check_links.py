"""Check the links to other sites after a build. Run from the repository root.

check_site.py checks the links inside the site; this script needs the network.
Only a link that is surely broken fails the run. Many sites refuse automated
requests, so a refusal is listed for a look by hand and never fails the run.
"""
import argparse
import os
import re
import sys
import threading
import time
from collections import defaultdict
from concurrent.futures import ThreadPoolExecutor
from html.parser import HTMLParser
from pathlib import Path
from urllib.parse import urldefrag, urlsplit

import requests

SITE_HOST = 'huguryildiz.com'
# A browser-like agent: some servers refuse the default one of the library
HEADERS = {'User-Agent': 'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 Chrome/140 Safari/537.36',
           'Accept': 'text/html,application/xhtml+xml,*/*;q=0.8', 'Accept-Language': 'en'}
TIMEOUT = (10, 10)   # seconds to connect, seconds to read
WORKERS = 24         # links checked at the same time
PER_HOST = 2         # links of one host checked at the same time
RETRY_AFTER = 5      # seconds before the second try

OK, BROKEN, UNKNOWN = 'ok', 'broken', 'unknown'


class Links(HTMLParser):
    """Collect what a reader can open or see: links, frames, images, media."""

    def __init__(self):
        super().__init__()
        self.urls = set()

    def handle_starttag(self, tag, attrs):
        a = dict(attrs)
        # <link> holds addresses for the browser, not for the reader
        ref = a.get('href') if tag in ('a', 'area') else a.get('src')
        if ref and re.match(r'https?://', ref):
            self.urls.add(urldefrag(ref).url)


def collect(root):
    """Map each external URL to the pages that carry it."""
    found = defaultdict(set)
    for file in root.rglob('*.html'):
        parser = Links()
        parser.feed(file.read_text(encoding='utf-8'))
        page = '/' + str(file.relative_to(root)).removesuffix('index.html')
        for url in parser.urls:
            if urlsplit(url).hostname not in (SITE_HOST, 'www.' + SITE_HOST):
                found[url].add(page)
    return found


def classify(url, status, final, headers=()):
    """Turn an HTTP answer into a verdict and a short reason."""
    start, end = urlsplit(url), urlsplit(final)
    if start.hostname == 'doi.org':
        # The redirect alone proves that the DOI is registered
        if 300 <= status < 400:
            return OK, 'registered DOI'
    if status in (404, 410):
        return BROKEN, f'HTTP {status}'
    # Vercel names the reason when the owner or the host switched a site off
    if status == 402 and 'x-vercel-error' in headers:
        return BROKEN, 'the site is switched off'
    if not 200 <= status < 300:
        return UNKNOWN, f'HTTP {status}'
    # A private Google file answers with the sign-in page
    if end.hostname == 'accounts.google.com':
        return BROKEN, 'asks the reader to sign in'
    # A removed page often leads to the bare front page of the site
    deep = not re.fullmatch(r'/?(index\.\w+)?', start.path)
    if deep and not end.path.strip('/') and not end.query:
        return BROKEN, f'leads only to the front page {final}'
    return OK, f'HTTP {status}'


def failure(error):
    """Turn a connection error into a verdict and a short reason."""
    text = str(error)
    if re.search(r'Temporary failure|Errno -3\b', text):
        return UNKNOWN, 'the name service did not answer'
    if re.search(r'NameResolutionError|Name or service not known|nodename nor servname|getaddrinfo', text):
        return BROKEN, 'the host does not exist'
    if isinstance(error, requests.exceptions.SSLError):
        return UNKNOWN, 'certificate problem'
    if isinstance(error, requests.exceptions.Timeout):
        return UNKNOWN, 'no answer in time'
    return UNKNOWN, type(error).__name__


def ask(url):
    """Request one URL once."""
    follow = urlsplit(url).hostname != 'doi.org'
    try:
        # The body is not needed, so the connection closes after the headers
        with requests.get(url, headers=HEADERS, timeout=TIMEOUT, stream=True, allow_redirects=follow) as r:
            return classify(url, r.status_code, r.url, r.headers)
    except requests.exceptions.RequestException as error:
        return failure(error)


def check_all(urls):
    """Check the URLs side by side, with few requests at a time to each host."""
    gates = defaultdict(lambda: threading.Semaphore(PER_HOST))
    # Create the gates here, so the threads only read the dictionary
    for url in urls:
        gates[urlsplit(url).hostname]

    def one(url):
        with gates[urlsplit(url).hostname]:
            verdict = ask(url)
            if verdict[0] != OK:
                time.sleep(RETRY_AFTER)
                verdict = ask(url)
            return url, verdict

    with ThreadPoolExecutor(WORKERS) as pool:
        return dict(pool.map(one, urls))


def report(found, results):
    """Write the result as Markdown."""
    groups = defaultdict(list)
    for url, (verdict, reason) in sorted(results.items()):
        groups[verdict].append((url, reason))
    lines = ['## Links to other sites', '',
             f'{len(results)} links: {len(groups[OK])} work, {len(groups[BROKEN])} broken, '
             f'{len(groups[UNKNOWN])} could not be checked.']
    for verdict, title in ((BROKEN, 'Broken: correct or remove'),
                           (UNKNOWN, 'Could not be checked: the site refused or did not answer')):
        if groups[verdict]:
            lines += ['', f'### {title}', '']
            for url, reason in groups[verdict]:
                pages = sorted(found[url])
                more = f' and {len(pages) - 3} more' if len(pages) > 3 else ''
                lines.append(f'- <{url}> ({reason}) on {", ".join(pages[:3])}{more}')
    return '\n'.join(lines) + '\n', len(groups[BROKEN])


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--root', type=Path, default=Path('dist'), help='folder of the built site')
    root = parser.parse_args().root
    found = collect(root)
    # An empty list means a missing build, not a site without problems
    if not found:
        sys.exit(f'No external links in {root}. Build the site first.')
    text, broken = report(found, check_all(sorted(found)))
    print(text)
    # On GitHub the same text appears on the page of the run
    if os.environ.get('GITHUB_STEP_SUMMARY'):
        with open(os.environ['GITHUB_STEP_SUMMARY'], 'a', encoding='utf-8') as file:
            file.write(text)
    sys.exit(1 if broken else 0)


if __name__ == '__main__':
    main()
