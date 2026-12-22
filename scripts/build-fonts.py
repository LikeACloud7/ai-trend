"""Cuts the interface font down to what the site shows. Run it after adding Korean text with new syllables:

    pip install fonttools brotli && npm run fonts

Without that step nothing breaks: a character outside the small file is taken from the full one, 1.3 MB.
"""

import re
from pathlib import Path

from fontTools import subset
from fontTools.ttLib import TTFont

PACKAGE = 'node_modules/@fontsource-variable/wanted-sans'
FULL = Path(PACKAGE, 'files/wanted-sans-korean-wght-normal.woff2')
OUT = Path('src/fonts')
# Latin with accents, Greek, punctuation, arrows, maths and shapes: what titles and author names are made of.
LATIN = [*range(0x20, 0x250), *range(0x2B0, 0x400), *range(0x1E00, 0x2000), *range(0x2000, 0x2C00), 0xFB01, 0xFB02]

texts = '\n'.join(path.read_text() for path in [Path('src/text/ko.js'), Path('src/language.jsx')])
hangul = {ord(char) for char in re.findall('[ㄱ-ㆎ가-힣]', texts)}
available = set(TTFont(FULL).getBestCmap())
small = available & ({*LATIN} | hangul)


def ranges(points):
    runs = []
    for point in sorted(points):
        if runs and point == runs[-1][1] + 1:
            runs[-1][1] = point
        else:
            runs.append([point, point])
    return ', '.join(f'U+{a:X}' if a == b else f'U+{a:X}-{b:X}' for a, b in runs)


OUT.mkdir(exist_ok=True)
options = subset.Options(flavor='woff2', layout_features=['*'], hinting=False)
font = subset.load_font(str(FULL), options)
subsetter = subset.Subsetter(options)
subsetter.populate(unicodes=small)
subsetter.subset(font)
subset.save_font(font, str(OUT / 'wanted-sans-site.woff2'), options)
(OUT / 'LICENSE').write_text(Path(PACKAGE, 'LICENSE').read_text())

FACE = """@font-face {{
  font-family: 'Wanted Sans Variable';
  font-style: normal;
  font-display: swap;
  font-weight: 400 1000;
  src: url({url}) format('woff2');
  unicode-range: {range};
}}
"""
(OUT / 'fonts.css').write_text(
    '/* Written by scripts/build-fonts.py. */\n'
    + FACE.format(url='./wanted-sans-site.woff2', range=ranges(small))
    + '\n/* Everything else the font has, fetched only when such a character is shown. */\n'
    + FACE.format(url=f'@{PACKAGE.split("@", 1)[1]}/files/{FULL.name}', range=ranges(available - small))
)
print(f'{len(small)} characters ({len(hangul)} Hangul), {(OUT / "wanted-sans-site.woff2").stat().st_size // 1024} KB')
