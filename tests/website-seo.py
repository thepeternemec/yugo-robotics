"""Run python3 tests/website-seo.py from any checkout. No network required."""
from pathlib import Path
from html.parser import HTMLParser
from urllib.parse import urljoin, urlsplit
import json
import xml.etree.ElementTree as ET

ROOT = Path(__file__).resolve().parents[1] / "website"
HOME = "https://yugorobotics.com/"
OLD = "yugo-robotics.vercel.app"


class Page(HTMLParser):
    def __init__(self, path):
        super().__init__()
        self.tags = []
        self.blocks = []
        self.title = ""
        self.mode = None
        self.feed(path.read_text())
        self.close()

    def handle_starttag(self, tag, attrs):
        self.tags.append((tag, dict(attrs)))
        if tag == 'script' and dict(attrs).get('type') == 'application/ld+json':
            self.mode = 'script'
        if tag == 'title':
            self.mode = tag

    def handle_data(self, data):
        if self.mode == 'script':
            self.blocks.append(json.loads(data))
        if self.mode == 'title':
            self.title += data

    def handle_endtag(self, tag):
        if tag == self.mode:
            self.mode = None

    def values(self, element, key, **match):
        return [a.get(key) for tag, a in self.tags if tag == element
                and all(a.get(k) == v for k, v in match.items())]


pages = {}
for path in ROOT.rglob('*.html'):
    rel = path.relative_to(ROOT)
    if rel.parts[0] == 'pitch' or rel.name == '404.html':
        continue
    url = HOME + ('' if str(rel) == 'index.html' else rel.with_suffix('').as_posix())
    pages[url] = Page(path)

locations = [e.text for e in ET.parse(ROOT / 'sitemap.xml').iterfind('.//{*}loc')]
assert sorted(locations) == sorted(pages), locations
robots = (ROOT / 'robots.txt').read_text().splitlines()
assert 'Sitemap: ' + HOME + 'sitemap.xml' in robots
assert 'Disallow: /pitch' in robots
assert 'noindex' in Page(ROOT / 'pitch/index.html').values('meta', 'content', name='robots')
redirects = json.loads((ROOT / 'vercel.json').read_text())['redirects']
for host in (OLD, "celeris-robotics.vercel.app", 'www.yugorobotics.com'):
    for route in ('', ':path*'):
        assert any(r.get('has') == [{'type': 'host', 'value': host}]
                   and r['source'] == '/' + route and r['destination'] == HOME + route
                   and r['permanent'] for r in redirects), (host, route)

titles, descriptions, linked = set(), set(), set()
for url, page in pages.items():
    assert page.values('link', 'href', rel='canonical') == [url], url
    assert page.values('meta', 'content', property='og:url') == [url], url
    assert page.values('meta', 'content', property='og:title') == [page.title], url
    assert page.title.strip() and page.title not in titles, url
    titles.add(page.title)
    desc, = page.values('meta', 'content', name='description')
    assert desc and desc not in descriptions, url
    descriptions.add(desc)
    assert 'noindex' not in ' '.join(page.values('meta', 'content', name='robots')), url
    assert len(page.values('h1', 'id')) == 1, url
    image, = page.values('meta', 'content', property='og:image')
    assert image.startswith(HOME) and (ROOT / urlsplit(image).path.lstrip('/')).is_file(), image
    graph, = page.blocks
    ids = {node['@id'] for node in graph['@graph']}
    assert {HOME + '#organization', HOME + '#website', url + '#webpage'} <= ids, url
    if '/blog/' in url:
        post, = [node for node in graph['@graph'] if node['@type'] == 'BlogPosting']
        assert post['url'] == url and post['image'] == image
    for href in page.values('a', 'href'):
        if not href:
            continue
        target = urlsplit(urljoin(url, href))
        if target.hostname != 'yugorobotics.com':
            assert target.hostname != OLD, (url, href)
            continue
        if target.path.startswith('/assets/'):
            assert (ROOT / target.path[1:]).is_file(), href
            continue
        destination = HOME.rstrip('/') + target.path
        assert destination in pages, (url, href)
        if destination != url:
            linked.add(destination)
        if target.fragment:
            assert any(a.get('id') == target.fragment for _, a in pages[destination].tags), (url, href)
assert linked == set(pages), set(pages) - linked
print(f'Passed SEO checks for {len(pages)} public pages and their internal links.')
