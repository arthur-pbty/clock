#!/usr/bin/env python3
"""Prépare les pages, dessine les icônes et l'image d'aperçu, crée des assets versionnés et précompresse dist/.
Dépendances : Pillow (icônes et OG), BeautifulSoup (HTML), brotli (compression).
Le serveur Rust fonctionne aussi avec le dist/ déjà fourni, sans Python en production.
"""
from __future__ import annotations

import gzip
import html
import json
import hashlib
import os
import re
import shutil
import subprocess
from pathlib import Path
from urllib.parse import urlparse
from bs4 import BeautifulSoup

ROOT = Path(__file__).resolve().parents[1]
SITE = ROOT / 'site'
DIST = ROOT / 'dist'
try:
    import brotli
except ImportError:
    brotli = None
try:
    from PIL import Image, ImageOps, ImageDraw, ImageFont
except ImportError:
    Image = ImageOps = ImageDraw = ImageFont = None



CONFIG = ROOT / 'site-settings.json'
SETTINGS = json.loads(CONFIG.read_text(encoding='utf-8'))
BASE_URL = (os.environ.get('SITE_URL') or SETTINGS['site_url']).strip().rstrip('/')
url_parts = urlparse(BASE_URL)
if url_parts.scheme != 'https' or not url_parts.netloc or url_parts.path not in ('', '/') or url_parts.query or url_parts.fragment:
    raise SystemExit('SITE_URL doit être une URL HTTPS absolue, ex. https://arthurp.fr')
SOCIAL_IMAGE = BASE_URL + '/og/card.jpg'
SOCIAL_IMAGE_EN = BASE_URL + '/og/card-en.jpg'
CARD = SETTINGS['card']
CARD_EN = SETTINGS['card_en']

# Pages publiques : fichier source (dans site/) -> URL propre. Les pages anglaises sont sous /en/.
URLS = {
    'index.html': '/', 'mentions-legales.html': '/mentions-legales', 'confidentialite.html': '/confidentialite',
    'en/index.html': '/en/', 'en/legal-notice.html': '/en/legal-notice', 'en/privacy.html': '/en/privacy',
}
# Paires (français, anglais) pour le sitemap et le contrôle de parité.
PAIRS = (('/', '/en/'), ('/mentions-legales', '/en/legal-notice'), ('/confidentialite', '/en/privacy'))


def font(size: int, bold: bool = False, kind: str = 'sans'):
    """Polices du site (woff2, licence OFL) : l'image d'aperçu a la même typographie que les pages."""
    files = {'display': 'space-grotesk.woff2', 'sans': 'dm-sans.woff2', 'mono': 'dm-mono-500.woff2'}
    f = ImageFont.truetype(str(SITE / 'fonts' / files[kind]), size)
    if kind != 'mono':
        f.set_variation_by_name('Bold' if bold else 'Regular')
    return f


PAPER, INK, BLUE, CORAL, MINT, YELLOW, MIST = '#f9f6ee', '#1e252b', '#2447d8', '#f28f70', '#dcebe2', '#e7ec7b', '#dfe7f7'


def draw_dial(draw, cx: float, cy: float, r: float, face: str = PAPER, hand: str = INK) -> None:
    """Cadran à 10 h 10 : bague bleue, index, aiguilles et trotteuse corail."""
    import math
    draw.ellipse((cx - r, cy - r, cx + r, cy + r), fill=BLUE)
    inner = r * 0.84
    draw.ellipse((cx - inner, cy - inner, cx + inner, cy + inner), fill=face)
    for i in range(12):
        a = math.radians(i * 30)
        r1, r2 = inner * (0.72 if i % 3 == 0 else 0.8), inner * 0.9
        w = max(2, int(r * (0.06 if i % 3 == 0 else 0.03)))
        draw.line((cx + r1 * math.sin(a), cy - r1 * math.cos(a), cx + r2 * math.sin(a), cy - r2 * math.cos(a)), fill=hand, width=w)
    def needle(deg, length, width, color):
        a = math.radians(deg)
        draw.line((cx, cy, cx + length * math.sin(a), cy - length * math.cos(a)), fill=color, width=width)
    needle(305, inner * 0.5, max(3, int(r * 0.09)), hand)
    needle(60, inner * 0.72, max(2, int(r * 0.06)), hand)
    needle(190, inner * 0.78, max(1, int(r * 0.025)), CORAL)
    c = r * 0.07
    draw.ellipse((cx - c, cy - c, cx + c, cy + c), fill=CORAL)


def generate_icons() -> None:
    """Icônes de l'appli installable et favicon, dessinées ici (aucune image externe)."""
    out = DIST / 'icons'
    out.mkdir(parents=True, exist_ok=True)
    def icon(size: int, maskable: bool = False):
        scale = 4
        S = size * scale
        img = Image.new('RGB', (S, S), PAPER)
        d = ImageDraw.Draw(img)
        if maskable:
            draw_dial(d, S / 2, S / 2, S * 0.36)  # reste dans la zone sûre (cercle de 40 %)
        else:
            d.rectangle((0, 0, S, S * 0.06), fill=BLUE)
            draw_dial(d, S / 2, S * 0.53, S * 0.4)
        return img.resize((size, size), Image.Resampling.LANCZOS)
    icon(192).save(out / 'icon-192.png', optimize=True)
    icon(512).save(out / 'icon-512.png', optimize=True)
    icon(512, maskable=True).save(out / 'icon-maskable-512.png', optimize=True)
    fav = Image.new('RGBA', (256, 256), (0, 0, 0, 0))
    draw_dial(ImageDraw.Draw(fav), 128, 128, 124)
    fav.save(DIST / 'favicon.ico', sizes=[(16, 16), (32, 32), (48, 48), (64, 64)])


def generate_social_card(CARD: dict, filename: str) -> None:
    """Image d'aperçu 1200×630 au style du portfolio, sans service externe."""
    output = DIST / 'og' / filename
    output.parent.mkdir(parents=True, exist_ok=True)
    if Image is None:
        raise SystemExit('Pillow est nécessaire pour générer og/card.jpg. Exécute pip install -r requirements-build.txt')
    scale = 2
    img = Image.new('RGB', (1200 * scale, 630 * scale), PAPER)
    d = ImageDraw.Draw(img)
    k = lambda *v: tuple(x * scale for x in v)
    d.rectangle(k(0, 0, 1200, 18), fill=BLUE)
    d.rectangle(k(743, 18, 1200, 630), fill=MINT)
    d.polygon([k(745, 18), k(1200, 18), k(1200, 350), k(845, 570)], fill=MIST)
    draw_dial(d, 975 * scale, 300 * scale, 205 * scale)
    d.rounded_rectangle(k(790, 520, 1160, 600), radius=4 * scale, fill='#102848')
    d.text(k(812, 560), '19:24:07', font=font(30 * scale, kind='mono'), fill=YELLOW, anchor='lm')
    d.text(k(1140, 560), CARD['code2'], font=font(12 * scale, kind='mono'), fill='#c8dce3', anchor='rm')
    d.text(k(58, 56), CARD['kicker'], font=font(17 * scale, kind='mono'), fill=BLUE)
    d.line(k(58, 94, 689, 94), fill=BLUE, width=2 * scale)
    d.text(k(50, 112), 'CLOCK.', font=font(130 * scale, True, 'display'), fill=INK)
    d.text(k(58, 268), CARD['title'], font=font(56 * scale, True, 'display'), fill=BLUE)
    d.rounded_rectangle(k(55, 358, 690, 415), radius=2 * scale, fill=YELLOW)
    d.text(k(72, 373), CARD['badge'], font=font(22 * scale, kind='mono'), fill=INK)
    d.text(k(58, 459), CARD['d1'], font=font(23 * scale), fill='#233044')
    d.text(k(58, 495), CARD['d2'], font=font(23 * scale), fill='#233044')
    d.line(k(58, 575, 691, 575), fill='#9baab2', width=scale)
    d.text(k(58, 587), CARD['foot'], font=font(13 * scale, kind='mono'), fill='#263551')
    img.resize((1200, 630), Image.Resampling.LANCZOS).save(output, 'JPEG', quality=86, optimize=True, progressive=True)


def improve_html_metadata(html_text: str, page: str) -> str:
    path=URLS[page]
    replacements={
        '__CANONICAL_URL__':BASE_URL+path,
        '__OG_IMAGE_URL__':SOCIAL_IMAGE_EN if page.startswith('en/') else SOCIAL_IMAGE,
        '__SITE_URL__':BASE_URL,
    }
    for placeholder,replacement in replacements.items():
        html_text=html_text.replace(placeholder,replacement)
    return html_text


def css_minify(css: str) -> str:
    """Compactage conservateur du CSS : chaînes et échappements préservés."""
    out = []
    i, n = 0, len(css)
    quote = None
    while i < n:
        c = css[i]
        if quote:
            out.append(c)
            if c == '\\' and i + 1 < n:
                i += 1
                out.append(css[i])
            elif c == quote:
                quote = None
            i += 1
            continue
        if c in "\"'":
            quote = c
            out.append(c)
            i += 1
            continue
        if c == '/' and i + 1 < n and css[i+1] == '*':
            end = css.find('*/', i+2)
            i = end+2 if end >= 0 else n
            continue
        if c.isspace():
            j = i+1
            while j < n and css[j].isspace():
                j += 1
            before = out[-1] if out else ''
            after = css[j] if j < n else ''
            if before and after and before not in '{:;,(>}' and after not in '{};:,>':
                out.append(' ')
            i = j
            continue
        out.append(c)
        i += 1
    return ''.join(out).strip()


def js_compact(js: str) -> str:
    # Terser (facultatif) fournit une minification syntaxique plus poussée.
    if shutil.which('terser'):
        result = subprocess.run(['terser', '--compress', '--mangle', '--ecma', '2018'],
                                input=js, text=True, capture_output=True, check=False)
        if result.returncode == 0 and result.stdout.strip():
            return result.stdout
        print('Terser a échoué, compactage conservateur utilisé.')
    # Ne touche pas aux chaînes, template literals ni à l'insertion automatique de ;
    # afin de conserver les animations et la visionneuse à l'identique.
    lines = []
    for line in js.splitlines():
        stripped = line.strip()
        if not stripped or stripped.startswith('//'):
            continue
        lines.append(stripped)
    return '\n'.join(lines) + '\n'


def asset(filename: str, payload: bytes) -> str:
    digest = hashlib.sha256(payload).hexdigest()[:12]
    path = Path(filename)
    name = f'assets/{path.stem}.{digest}{path.suffix}'
    dest = DIST / name
    dest.parent.mkdir(parents=True, exist_ok=True)
    dest.write_bytes(payload)
    return name


def espaces_insecables(html: str) -> str:
    """Espace insécable avant « ? ! ; : » % € · » et après « « », pour qu'une ligne ne commence jamais par un signe seul. Balises, scripts et code intacts."""
    morceaux = re.split(r'(<(?:script|style|pre|code|textarea)\b.*?</(?:script|style|pre|code|textarea)>|<[^>]+>)', html, flags=re.S)
    return ''.join(m if m.startswith('<') else re.sub(r' (?=[?!;:»%€·])|(?<=«) ', '\u00a0', m) for m in morceaux)


def minimize_html(text: str) -> str:
    text = re.sub(r'<!--.*?-->', '', text, flags=re.S)
    text = re.sub(r'>\s*\n\s*<', '><', text)
    return espaces_insecables(text).strip() + '\n'


def precompress() -> None:
    count = 0
    for file in list(DIST.rglob('*')):
        if not file.is_file() or file.suffix not in ('.html', '.css', '.js', '.svg', '.txt', '.xml', '.json', '.webmanifest'):
            continue
        data = file.read_bytes()
        if len(data) < 256:
            continue
        with (file.parent / (file.name + '.gz')).open('wb') as handle:
            with gzip.GzipFile(filename='', mode='wb', fileobj=handle, compresslevel=9, mtime=0) as stream:
                stream.write(data)
        if brotli:
            (file.parent / (file.name + '.br')).write_bytes(brotli.compress(data, quality=11))
        count += 1
    print(f'{count} assets précompressés (gzip' + (', Brotli' if brotli else '') + ')')


PAGES = tuple(URLS)
CSS_FILES = {'__CSS_BASE__': 'base.css', '__CSS_THEMES__': 'themes.css', '__CSS_FACES__': 'faces.css',
             '__CSS_TOOLS__': 'tools.css', '__CSS_LEGAL__': 'legal.css', '__CSS_ERROR__': 'error.css'}


def build_js() -> str:
    """Les modules ES gardent leurs imports relatifs : un seul dossier versionné par empreinte globale."""
    sources = sorted((SITE / 'js').glob('*.js'))
    digest = hashlib.sha256()
    compacted = {}
    for source in sources:
        payload = js_compact(source.read_text(encoding='utf-8')).encode('utf-8')
        compacted[source.name] = payload
        digest.update(source.name.encode() + b'\0' + payload)
    folder = f'assets/js-{digest.hexdigest()[:12]}'
    (DIST / folder).mkdir(parents=True, exist_ok=True)
    for name, payload in compacted.items():
        (DIST / folder / name).write_bytes(payload)
    return folder


def URLS_FILE(url: str) -> str:
    return next(src for src, u in URLS.items() if u == url)


def main() -> None:
    if DIST.exists(): shutil.rmtree(DIST)
    DIST.mkdir(parents=True)
    fonts_css = (SITE / 'css' / 'fonts.css').read_text(encoding='utf-8')
    assets = {}
    for placeholder, filename in CSS_FILES.items():
        source = SITE / 'css' / filename
        if not source.exists(): continue
        css = source.read_text(encoding='utf-8')
        if filename in ('base.css', 'legal.css', 'error.css'): css = fonts_css + css
        assets[placeholder] = '/' + asset(filename, css_minify(css).encode('utf-8'))
    js_dir = build_js()
    assets['__JS_DIR__'] = '/' + js_dir
    build_id = hashlib.sha256(''.join(sorted(assets.values())).encode()).hexdigest()[:12]
    generate_social_card(CARD, 'card.jpg')
    generate_social_card(CARD_EN, 'card-en.jpg')
    shutil.copytree(SITE / 'fonts', DIST / 'fonts', dirs_exist_ok=True)
    generate_icons()
    shutil.copy2(SITE / 'manifest.webmanifest', DIST / 'manifest.webmanifest')
    shutil.copy2(SITE / 'manifest-en.webmanifest', DIST / 'manifest-en.webmanifest')
    for filename in PAGES:
        source = SITE / filename
        if not source.exists(): continue
        txt = source.read_text(encoding='utf-8')
        for placeholder, replacement in assets.items(): txt = txt.replace(placeholder, replacement)
        txt = improve_html_metadata(txt, filename)
        (DIST / filename).parent.mkdir(parents=True, exist_ok=True)
        (DIST / filename).write_text(minimize_html(txt), encoding='utf-8')
    for lang in ('', 'en'):
        errors = DIST / 'errors' / lang; errors.mkdir(parents=True, exist_ok=True)
        for code in (403, 404, 405, 500, 503):
            txt = (SITE / 'errors' / lang / f'{code}.html').read_text(encoding='utf-8')
            txt = txt.replace('/__ERROR_CSS__', '__CSS_ERROR__')
            for placeholder, replacement in assets.items(): txt = txt.replace(placeholder, replacement)
            (errors / f'{code}.html').write_text(minimize_html(txt), encoding='utf-8')
    # Service worker : URL fixe, liste de préchargement et identifiant de version injectés.
    precache = list(URLS.values()) + ['/manifest.webmanifest', '/manifest-en.webmanifest', '/favicon.ico']
    for file in sorted(DIST.rglob('*')):
        rel = file.relative_to(DIST).as_posix()
        if file.is_file() and (rel.startswith('assets/') or rel.startswith('fonts/') or rel.startswith('icons/')) and not rel.endswith('.txt'):
            precache.append('/' + rel)
    sw = (SITE / 'sw.js').read_text(encoding='utf-8') if (SITE / 'sw.js').exists() else ''
    sw = sw.replace('__BUILD_ID__', build_id).replace("'__PRECACHE__'", json.dumps(precache))
    (DIST / 'sw.js').write_text(sw, encoding='utf-8')
    (DIST / 'robots.txt').write_text('User-agent: *\nAllow: /\nDisallow: /errors/\nDisallow: /healthz\nSitemap: ' + BASE_URL + '/sitemap.xml\n', encoding='utf-8')
    from xml.sax.saxutils import escape
    sitemap = '<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">\n'
    # lastmod : date de dernière modification du fichier source de la page (Bing s'en sert pour savoir quoi revisiter)
    import datetime
    def lastmod(source):
        return datetime.datetime.fromtimestamp((SITE / source).stat().st_mtime, datetime.timezone.utc).strftime('%Y-%m-%d')
    source_of = {url: src for src, url in URLS.items()}
    for fr, en in PAIRS:
        alternates = (f'<xhtml:link rel="alternate" hreflang="fr" href="{escape(BASE_URL + fr)}"/>'
                      f'<xhtml:link rel="alternate" hreflang="en" href="{escape(BASE_URL + en)}"/>'
                      f'<xhtml:link rel="alternate" hreflang="x-default" href="{escape(BASE_URL + fr)}"/>')
        for path in (fr, en):
            sitemap += f'  <url><loc>{escape(BASE_URL + path)}</loc><lastmod>{lastmod(source_of[path])}</lastmod>{alternates}</url>\n'
    sitemap += '</urlset>\n'
    (DIST / 'sitemap.xml').write_text(sitemap, encoding='utf-8')
    # Les deux langues gardent les mêmes liens : la génération échoue sinon.
    import sys
    sys.path.insert(0, str(Path(__file__).resolve().parent))
    from check_langues import verifier_parite
    erreurs = []
    for fr, en in PAIRS:
        erreurs += verifier_parite(DIST / URLS_FILE(fr), DIST / URLS_FILE(en))
    if erreurs:
        raise SystemExit('Versions française et anglaise différentes :\n- ' + '\n- '.join(erreurs))
    precompress()
    for page in [*DIST.glob('*.html'), *DIST.glob('en/*.html')]:
        gz = DIST / (page.name + '.gz')
        print(f'{page.name}: {page.stat().st_size:,} B' + (f' ; gzip {gz.stat().st_size:,} B' if gz.exists() else ''))
    print(f'Build {build_id} ; canonical {BASE_URL}')


if __name__ == '__main__':
    main()
