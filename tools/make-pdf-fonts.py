"""Gör woff-filerna som PDF-exporten använder av woff2-filerna i fonts/.

Behövs bara när ett typsnitt läggs till. Kräver: pip install fonttools brotli
"""
from copy import deepcopy
from pathlib import Path
from fontTools.ttLib import TTFont

for src in sorted((Path(__file__).parent.parent / "fonts").glob("*.woff2")):
    font = TTFont(src)
    # fontkit kraschar på tomma tecken (t.ex. mellanslag) som ligger sist i filen.
    # Lägg därför alltid ett tecken med innehåll sist.
    order = font.getGlyphOrder()
    solid = next(g for g in order if font["glyf"][g].numberOfContours > 0)
    font.setGlyphOrder([*order, "pad"])
    font["glyf"].glyphs["pad"] = deepcopy(font["glyf"][solid])
    font["glyf"].glyphOrder = font.getGlyphOrder()
    font["hmtx"].metrics["pad"] = font["hmtx"].metrics[solid]
    font["maxp"].numGlyphs = len(font.getGlyphOrder())
    font.flavor = "woff"
    font.save(src.with_suffix(".woff"))
