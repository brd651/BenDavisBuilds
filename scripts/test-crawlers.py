"""Exercise generated crawler artifacts with the standard robots parser."""
from pathlib import Path
from urllib.parse import unquote, urljoin, urlsplit
from urllib.robotparser import RobotFileParser
from xml.etree import ElementTree
from html.parser import HTMLParser
import re
import unittest

ROOT = Path(__file__).resolve().parents[1] / 'dist'
ORIGIN = 'https://bendavisbuilds.com'

class Document(HTMLParser):
    def __init__(self, source):
        super().__init__()
        self.links = []
        self.anchors = set()
        self.meta = {}
        self.canonical = None
        self.feed(source)
    def handle_starttag(self, tag, attrs):
        attrs = dict(attrs)
        if 'id' in attrs:
            self.anchors.add(attrs['id'])
        if tag == 'a' and 'name' in attrs:
            self.anchors.add(attrs['name'])
        if tag in ('a', 'area', 'link') and 'href' in attrs:
            self.links.append(attrs['href'])
        if tag == 'meta' and attrs.get('property') == 'og:url':
            self.links.append(attrs.get('content'))
        if tag == 'meta':
            self.meta[attrs.get('name', attrs.get('property'))] = attrs.get('content')
        elif tag == 'link' and attrs.get('rel') == 'canonical':
            self.canonical = attrs.get('href')

class Crawlers(unittest.TestCase):
    def test_internal_links_and_fragments(self):
        outputs = {'/' + f.relative_to(ROOT).as_posix() for f in ROOT.rglob('*') if f.is_file()}
        pages = {path: Document((ROOT / path[1:]).read_text()) for path in outputs if path.endswith('.html')}
        for path, page in pages.items():
            source = ORIGIN + path.removesuffix('index.html')
            for href in page.links:
                with self.subTest(source=source, href=href):
                    self.assertTrue(href and href.strip())
                    target = urlsplit(urljoin(source, href))
                    if target.netloc != urlsplit(ORIGIN).netloc:
                        continue
                    dest = unquote(target.path) or '/'
                    if dest.endswith('/'):
                        dest += 'index.html'
                    self.assertTrue(dest in outputs, f'Missing local destination {dest}')
                    if target.fragment and dest in pages:
                        self.assertIn(unquote(target.fragment), pages[dest].anchors)

    def test_public_search_and_training_are_separate(self):
        parser = RobotFileParser()
        parser.parse((ROOT / 'robots.txt').read_text().splitlines())
        for bot in ['Googlebot', 'bingbot', 'OAI-SearchBot', 'ChatGPT-User', 'Claude-SearchBot', 'Claude-User', 'PerplexityBot', 'Google-Extended']:
            for path in ['/', '/about/', '/leadership/', '/_astro/example.js']:
                self.assertTrue(parser.can_fetch(bot, ORIGIN + path), (bot, path))
            self.assertFalse(parser.can_fetch(bot, ORIGIN + '/api/contact'), bot)
            # Allow a crawler to read noindex metadata rather than hide it in robots.
            self.assertTrue(parser.can_fetch(bot, ORIGIN + '/about/test/'), bot)
        for bot in ['GPTBot', 'ClaudeBot']:
            self.assertFalse(parser.can_fetch(bot, ORIGIN + '/about/'), bot)
        self.assertEqual(parser.site_maps(), [ORIGIN + '/sitemap.xml'])

    def test_sitemap_and_ai_index_are_public_and_real(self):
        sitemap = ElementTree.fromstring((ROOT / 'sitemap.xml').read_text())
        urls = [node.text for node in sitemap.findall('.//{*}loc')]
        self.assertIn(ORIGIN + '/about/', urls)
        for url in urls:
            self.assertTrue(url.startswith(ORIGIN + '/'))
            path = url.removeprefix(ORIGIN).lstrip('/')
            head = Document((ROOT / path / 'index.html').read_text())
            self.assertEqual(head.meta['robots'], 'index, follow', url)
            self.assertEqual(head.canonical, url)
        llms = (ROOT / 'llms.txt').read_text()
        for url in re.findall(r'\]\((https://[^)]+)\)', llms):
            self.assertIn(url, urls)
        for text in ['about/test', '/lab/', 'labs.', 'sample/', 'technical-sample', 'Website-LocalDocs', 'AGENTS.md', '10.0.', 'draft-sentinel', '2999-']:
            self.assertNotIn(text, llms)
            self.assertNotIn(text, (ROOT / 'sitemap.xml').read_text())

    def test_non_public_pages_remain_readable_but_noindex(self):
        for path in ['about/test', 'lab', 'mentorship', 'writing/search', 'writing/sample', 'writing/archive/sample']:
            head = Document((ROOT / path / 'index.html').read_text())
            self.assertEqual(head.meta['robots'], 'noindex, nofollow', path)
        self.assertFalse((ROOT / 'writing/technical-sample').exists())
        for path in ['AGENTS.md', 'agents.txt', 'ai.txt', 'llms-full.txt', '.env']:
            self.assertFalse((ROOT / path).exists(), path)

if __name__ == '__main__':
    unittest.main(verbosity=2)
