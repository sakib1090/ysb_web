# Logo source

Regenerates the whole logo pack from code (`mark.py` holds the mark geometry on a 512 grid).

```bash
pip install fonttools uharfbuzz      # plus rsvg-convert and ImageMagick
python3 build.py && python3 gen_guide.py
```
The text is shaped with HarfBuzz (correct Bangla conjuncts) and converted to outlines, so no SVG needs fonts installed.
Hind Siliguri is licensed under the SIL Open Font License.
