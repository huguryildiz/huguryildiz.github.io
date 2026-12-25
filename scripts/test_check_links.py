"""Tests of check_links.py. They use no network."""
import tempfile
import unittest
from pathlib import Path

import requests

import check_links as c


class ClassifyTest(unittest.TestCase):
    def verdict(self, url, status, final=None):
        return c.classify(url, status, final or url)[0]

    def test_missing_page_is_broken(self):
        for status in (404, 410):
            self.assertEqual(self.verdict('https://a.org/x', status), c.BROKEN)

    def test_refusal_is_not_broken(self):
        for status in (401, 403, 406, 418, 429, 503, 999):
            self.assertEqual(self.verdict('https://a.org/x', status), c.UNKNOWN)

    def test_doi_needs_only_the_redirect(self):
        self.assertEqual(self.verdict('https://doi.org/10.1/x', 302), c.OK)
        self.assertEqual(self.verdict('https://doi.org/10.1/x', 404), c.BROKEN)

    def test_private_google_file_is_broken(self):
        self.assertEqual(self.verdict('https://drive.google.com/file/d/1/view', 200,
                                      'https://accounts.google.com/v3/signin'), c.BROKEN)

    def test_front_page_instead_of_the_page(self):
        self.assertEqual(self.verdict('https://a.org/2016/', 200, 'https://a.org/'), c.BROKEN)
        self.assertEqual(self.verdict('https://a.org/', 200, 'https://b.a.org/'), c.OK)
        self.assertEqual(self.verdict('https://a.org/x', 200, 'https://a.org/y'), c.OK)
        self.assertEqual(self.verdict('https://a.org/index.html', 200, 'https://a.org/'), c.OK)

    def test_switched_off_site(self):
        off = {'x-vercel-error': 'DEPLOYMENT_DISABLED'}
        self.assertEqual(c.classify('https://a.org/', 402, 'https://a.org/', off)[0], c.BROKEN)
        self.assertEqual(self.verdict('https://a.org/', 402), c.UNKNOWN)

    def test_connection_errors(self):
        gone = requests.exceptions.ConnectionError('NameResolutionError: Failed to resolve')
        self.assertEqual(c.failure(gone)[0], c.BROKEN)
        later = requests.exceptions.ConnectionError(
            'NameResolutionError: [Errno -3] Temporary failure in name resolution')
        self.assertEqual(c.failure(later)[0], c.UNKNOWN)
        self.assertEqual(c.failure(requests.exceptions.ReadTimeout('slow'))[0], c.UNKNOWN)


class CollectTest(unittest.TestCase):
    def test_external_links_with_their_pages(self):
        with tempfile.TemporaryDirectory() as folder:
            root = Path(folder)
            (root / 'cv').mkdir()
            (root / 'cv/index.html').write_text(
                '<link rel="preconnect" href="https://skip.org"><a href="/cv/">in</a>'
                '<a href="https://huguryildiz.com/x">own</a><a href="https://a.org/?p=1&amp;q=2#top">out</a>'
                '<img src="https://b.org/i.png">', encoding='utf-8')
            self.assertEqual(c.collect(root), {'https://a.org/?p=1&q=2': {'/cv/'}, 'https://b.org/i.png': {'/cv/'}})

    def test_report_counts_broken_links(self):
        text, broken = c.report({'https://a.org/x': {'/cv/'}}, {'https://a.org/x': (c.BROKEN, 'HTTP 404')})
        self.assertEqual(broken, 1)
        self.assertIn('<https://a.org/x> (HTTP 404) on /cv/', text)


if __name__ == '__main__':
    unittest.main()
