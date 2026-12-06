#!/usr/bin/env python3
"""Prépare les pages, optimise les photos, crée des assets versionnés et précompresse dist/.
Dépendances : Pillow (images et OG), BeautifulSoup (HTML), brotli (compression).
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
BASE_URL = os.environ.get('SITE_URL', SETTINGS['site_url']).strip().rstrip('/')
url_parts = urlparse(BASE_URL)
if url_parts.scheme != 'https' or not url_parts.netloc or url_parts.path not in ('', '/') or url_parts.query or url_parts.fragment:
    raise SystemExit('SITE_URL doit être une URL HTTPS absolue, ex. https://arthurp.fr')
SOCIAL_IMAGE = BASE_URL + '/og/card.jpg'
CARD = SETTINGS['card']


def font(size: int, bold: bool = False):
    # Cette police est utilisée pour RENDRE une image JPEG, pas distribuée dans le projet.
    candidates = [
        '/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf' if bold else '/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf',
        '/usr/share/fonts/truetype/liberation2/LiberationSans-Bold.ttf' if bold else '/usr/share/fonts/truetype/liberation2/LiberationSans-Regular.ttf',
    ]
    for candidate in candidates:
        if Path(candidate).exists(): return ImageFont.truetype(candidate, size)
    return ImageFont.load_default()


def generate_social_card() -> None:
    """Une vraie image d'aperçu sans service externe ni photo non autorisée."""
    output = DIST / 'og' / 'card.jpg'
    output.parent.mkdir(parents=True,exist_ok=True)
    if Image is None:
        raise SystemExit('Pillow est nécessaire pour générer og/card.jpg. Exécute pip install -r requirements-build.txt')
    supplied = SITE / 'og-cover.jpg'
    if supplied.exists():
        with Image.open(supplied) as origin:
            im = ImageOps.fit(ImageOps.exif_transpose(origin).convert('RGB'), (1200,630), method=Image.Resampling.LANCZOS, centering=(0.5,0.5))
            im.save(output, quality=88, optimize=True, progressive=True, exif=b'')
        return
    img=Image.new('RGB',(1200,630),'#f8f5ec')
    draw=ImageDraw.Draw(img)
    # Dossier éditorial avec bleu cobalt, jaune et vert sauge (comme le site).
    draw.rectangle((0,0,1200,18), fill='#2447d8')
    draw.rectangle((743,18,1200,630), fill='#dcebe2')
    draw.polygon([(745,18),(1200,18),(1200,350),(845,570)],fill='#cddbe3')
    # Deux panneaux graphiques pour les deux passions.
    draw.polygon([(800,69),(1092,32),(1172,430),(882,477)],fill='#2447d8')
    draw.polygon([(813,94),(1100,77),(1133,402),(864,433)],fill='#c1d8df')
    # Voile stylisée sur un mer cobalt.
    draw.polygon([(845,300),(1143,292),(1133,400),(865,411)],fill='#24649e')
    draw.line((986,115,984,370),fill='#173852',width=6)
    draw.polygon([(979,125),(870,331),(976,327)],fill='#fff7e8')
    draw.polygon([(996,179),(1098,333),(995,330)],fill='#e7ec7b')
    draw.polygon([(911,351),(1089,351),(1065,370),(933,375)], fill='#172b40')
    # seconde vignette "code" en bas, décalée façon collage.
    draw.rounded_rectangle((870,438,1171,588),radius=4,fill='#102848')
    draw.rounded_rectangle((885,450,1156,575),radius=2,fill='#192d4d')
    draw.text((903,472),CARD['code1'],font=font(25,True),fill='#e7ec7b')
    draw.text((903,522),CARD['code2'],font=font(17),fill='#c8dce3')
    draw.text((58,56),CARD['kicker'],font=font(18,True),fill='#2447d8')
    draw.line((58,94,689,94),fill='#2447d8',width=2)
    draw.text((55,135),'ARTHUR',font=font(91,True),fill='#1e252b')
    draw.text((55,232),'PUECHBERTY.',font=font(67,True),fill='#2447d8')
    draw.rounded_rectangle((55,358,666,415),radius=2,fill='#e7ec7b')
    draw.text((70,368),CARD['badge'],font=font(28,True),fill='#1e252b')
    draw.text((58,459),CARD['d1'],font=font(23),fill='#233044')
    draw.text((58,495),CARD['d2'],font=font(23),fill='#233044')
    draw.line((58,575,691,575),fill='#9baab2',width=1)
    draw.text((58,587),CARD['foot'],font=font(14,True),fill='#263551')
    img.save(output, 'JPEG', quality=85, optimize=True, progressive=True, exif=b'')


def improve_html_metadata(html_text: str, page: str) -> str:
    path={'index.html':'/','mentions-legales.html':'/mentions-legales','confidentialite.html':'/confidentialite'}[page]
    replacements={
        '__CANONICAL_URL__':BASE_URL+path,
        '__OG_IMAGE_URL__':SOCIAL_IMAGE,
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


def minimize_html(text: str) -> str:
    text = re.sub(r'<!--.*?-->', '', text, flags=re.S)
    text = re.sub(r'>\s*\n\s*<', '><', text)
    return text.strip() + '\n'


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


PAGES = ('index.html', 'mentions-legales.html', 'confidentialite.html')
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
    generate_social_card()
    for folder in ('fonts', 'icons'):
        if (SITE / folder).exists(): shutil.copytree(SITE / folder, DIST / folder, dirs_exist_ok=True)
    shutil.copy2(SITE / 'icons' / 'favicon.ico', DIST / 'favicon.ico')
    if (SITE / 'manifest.webmanifest').exists():
        shutil.copy2(SITE / 'manifest.webmanifest', DIST / 'manifest.webmanifest')
    for filename in PAGES:
        source = SITE / filename
        if not source.exists(): continue
        txt = source.read_text(encoding='utf-8')
        for placeholder, replacement in assets.items(): txt = txt.replace(placeholder, replacement)
        txt = improve_html_metadata(txt, filename)
        (DIST / filename).write_text(minimize_html(txt), encoding='utf-8')
    errors = DIST / 'errors'; errors.mkdir(parents=True, exist_ok=True)
    for code in (403, 404, 405, 500, 503):
        txt = (SITE / 'errors' / f'{code}.html').read_text(encoding='utf-8')
        txt = txt.replace('/__ERROR_CSS__', '__CSS_ERROR__')
        for placeholder, replacement in assets.items(): txt = txt.replace(placeholder, replacement)
        (errors / f'{code}.html').write_text(minimize_html(txt), encoding='utf-8')
    # Service worker : URL fixe, liste de préchargement et identifiant de version injectés.
    precache = ['/', '/mentions-legales', '/confidentialite', '/manifest.webmanifest', '/favicon.ico']
    for file in sorted(DIST.rglob('*')):
        rel = file.relative_to(DIST).as_posix()
        if file.is_file() and (rel.startswith('assets/') or rel.startswith('fonts/') or rel.startswith('icons/')) and not rel.endswith('.txt'):
            precache.append('/' + rel)
    sw = (SITE / 'sw.js').read_text(encoding='utf-8') if (SITE / 'sw.js').exists() else ''
    sw = sw.replace('__BUILD_ID__', build_id).replace("'__PRECACHE__'", json.dumps(precache))
    (DIST / 'sw.js').write_text(sw, encoding='utf-8')
    (DIST / 'robots.txt').write_text('User-agent: *\nAllow: /\nDisallow: /errors/\nDisallow: /healthz\nSitemap: ' + BASE_URL + '/sitemap.xml\n', encoding='utf-8')
    from xml.sax.saxutils import escape
    sitemap = '<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n'
    sitemap += ''.join(f'  <url><loc>{escape(BASE_URL + path)}</loc></url>\n' for path in ('/', '/mentions-legales', '/confidentialite'))
    sitemap += '</urlset>\n'
    (DIST / 'sitemap.xml').write_text(sitemap, encoding='utf-8')
    precompress()
    for page in DIST.glob('*.html'):
        gz = DIST / (page.name + '.gz')
        print(f'{page.name}: {page.stat().st_size:,} B' + (f' ; gzip {gz.stat().st_size:,} B' if gz.exists() else ''))
    print(f'Build {build_id} ; canonical {BASE_URL}')


if __name__ == '__main__':
    main()
