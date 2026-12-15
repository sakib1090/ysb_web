"""Shape text with HarfBuzz and convert glyphs to SVG path outlines (no font needed to display)."""
import uharfbuzz as hb
from fontTools.ttLib import TTFont
from fontTools.pens.svgPathPen import SVGPathPen
from fontTools.pens.transformPen import TransformPen
from fontTools.pens.boundsPen import BoundsPen

_cache = {}
def _load(path):
    if path not in _cache:
        blob = hb.Blob.from_file_path(path)
        face = hb.Face(blob)
        font = hb.Font(face)
        tt = TTFont(path)
        _cache[path] = (font, tt, tt["head"].unitsPerEm, tt.getGlyphSet())
    return _cache[path]

def text_path(text, fontfile, size, x=0, y=0, tracking=0.0):
    """Returns (d, width, ascent_px, descent_px). y is the baseline. tracking in em."""
    font, tt, upem, gs = _load(fontfile)
    buf = hb.Buffer(); buf.add_str(text); buf.guess_segment_properties()
    hb.shape(font, buf, {"kern": True, "liga": True})
    scale = size / upem
    order = tt.getGlyphOrder()
    pen = SVGPathPen(gs)
    cx = 0
    n = len(buf.glyph_infos)
    for i, (info, pos) in enumerate(zip(buf.glyph_infos, buf.glyph_positions)):
        name = order[info.codepoint]
        t = TransformPen(pen, (scale, 0, 0, -scale, x + (cx + pos.x_offset) * scale, y - pos.y_offset * scale))
        gs[name].draw(t)
        cx += pos.x_advance + (tracking * upem if i < n - 1 else 0)
    hhea = tt["hhea"]
    return pen.getCommands(), cx * scale, hhea.ascent * scale, -hhea.descent * scale

def cap_height(fontfile, size):
    _, tt, upem, _ = _load(fontfile)
    os2 = tt["OS/2"]
    return (getattr(os2, "sCapHeight", 0) or upem * 0.7) * size / upem

def ink_bounds(text, fontfile, size):
    font, tt, upem, gs = _load(fontfile)
    d, w, a, de = text_path(text, fontfile, size)
    return w
