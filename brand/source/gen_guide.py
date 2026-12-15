import os, re
P = "../ysb-logo-pack"
def svg(path, cls=""):
    s = open(os.path.join(P, path)).read().strip()
    s = re.sub(r'<svg ([^>]*?)width="[^"]+" height="[^"]+"', r'<svg \1', s, count=1)
    s = s.replace("<svg ", f'<svg class="{cls}" role="img" ', 1)
    # make mask ids unique per inline use
    uid = re.sub(r"\W", "", path)[-18:]
    s = re.sub(r'id="(m[0-9A-Fa-f]+)"', rf'id="\1{uid}"', s)
    s = re.sub(r'url\(#(m[0-9A-Fa-f]+)\)', rf'url(#\1{uid})', s)
    return s

def tile(label, file, bg, path, wide=True):
    return f'<figure class="tile {"wide" if wide else ""}" style="background:{bg}"><div class="art">{svg(path)}</div><figcaption><b>{label}</b><span>{file}</span></figcaption></figure>'

D, W, G = "#062E22", "#ffffff", "#F2F4F3"
fam = [
 ("Primary · horizontal (on dark)", "01-primary-horizontal/ysb-logo-horizontal-on-dark", D, "01-primary-horizontal/ysb-logo-horizontal-on-dark.svg"),
 ("Primary · horizontal (on light)", "01-primary-horizontal/ysb-logo-horizontal-on-light", W, "01-primary-horizontal/ysb-logo-horizontal-on-light.svg"),
 ("With tagline (on dark)", "02-horizontal-tagline/ysb-logo-tagline-on-dark", D, "02-horizontal-tagline/ysb-logo-tagline-on-dark.svg"),
 ("With tagline (on light)", "02-horizontal-tagline/ysb-logo-tagline-on-light", W, "02-horizontal-tagline/ysb-logo-tagline-on-light.svg"),
 ("Contained mark (on light)", "01-primary-horizontal/ysb-logo-horizontal-on-light-contained", W, "01-primary-horizontal/ysb-logo-horizontal-on-light-contained.svg"),
 ("Bilingual", "06-bangla/ysb-logo-bilingual-on-light", W, "06-bangla/ysb-logo-bilingual-on-light.svg"),
 ("বাংলা · horizontal", "06-bangla/ysb-logo-bangla-horizontal-on-dark", D, "06-bangla/ysb-logo-bangla-horizontal-on-dark.svg"),
 ("বাংলা · with tagline", "06-bangla/ysb-logo-bangla-tagline-on-light", W, "06-bangla/ysb-logo-bangla-tagline-on-light.svg"),
]
stacked = [
 ("Stacked (on dark)", "03-stacked/ysb-logo-stacked-on-dark", D, "03-stacked/ysb-logo-stacked-on-dark.svg"),
 ("Stacked (on light)", "03-stacked/ysb-logo-stacked-on-light", W, "03-stacked/ysb-logo-stacked-on-light.svg"),
 ("বাংলা · stacked", "06-bangla/ysb-logo-bangla-stacked-on-light", W, "06-bangla/ysb-logo-bangla-stacked-on-light.svg"),
]
marks = [
 ("App tile", "04-mark/ysb-mark-tile", D, "04-mark/ysb-mark-tile.svg"),
 ("Deep tile", "04-mark/ysb-mark-tile-deep", W, "04-mark/ysb-mark-tile-deep.svg"),
 ("Symbol", "04-mark/ysb-symbol", W, "04-mark/ysb-symbol.svg"),
 ("Symbol · reversed", "04-mark/ysb-symbol-white", D, "04-mark/ysb-symbol-white.svg"),
 ("Circle (avatars)", "04-mark/ysb-mark-circle", "#E8F0EC", "04-mark/ysb-mark-circle.svg"),
 ("Short · YSB", "05-wordmark/ysb-short-YSB-on-light", W, "05-wordmark/ysb-short-YSB-on-light.svg"),
]
mono = [
 ("Black", "07-monochrome/…-mono-black", W, "07-monochrome/ysb-logo-horizontal-mono-black.svg"),
 ("White", "07-monochrome/…-mono-white", "#15803D", "07-monochrome/ysb-logo-horizontal-mono-white.svg"),
 ("Flag green", "07-monochrome/…-mono-green", W, "07-monochrome/ysb-logo-horizontal-mono-green.svg"),
 ("Deep green", "07-monochrome/…-mono-deep-green", "#E8F0EC", "07-monochrome/ysb-logo-horizontal-mono-deep-green.svg"),
]
colours = [("Deep Green", "#062E22", "6, 46, 34", "87 · 0 · 26 · 82", "Backgrounds, text on light", True),
           ("Flag Green", "#006A4E", "0, 106, 78", "100 · 0 · 64 · 58", "Sprout, primary accent", True),
           ("Sun Red", "#E4313F", "228, 49, 63", "0 · 79 · 72 · 11", "Sun only — never for text", True),
           ("White", "#FFFFFF", "255, 255, 255", "0 · 0 · 0 · 0", "Tile, text on dark", False)]
icons = [("favicon.ico 16 · 32 · 48", "08-favicon/favicon-48.png", 48), ("Apple touch 180", "08-favicon/apple-touch-icon.png", 90),
         ("Android 512", "08-favicon/android-chrome-512x512.png", 90), ("iOS 1024", "09-app-icons/ios-app-icon-1024-1024.png", 90),
         ("iOS dark", "09-app-icons/ios-app-icon-dark-1024-1024.png", 90), ("Play Store 512", "09-app-icons/google-play-icon-512-512.png", 90)]
import base64
def img(p, size):
    b = base64.b64encode(open(os.path.join(P, p), "rb").read()).decode()
    return f'<img src="data:image/png;base64,{b}" width="{size}" height="{size}" alt="">'

def dont(label, art):
    return f'<figure class="dont"><div class="art">{art}</div><figcaption><span class="x">✕</span>{label}</figcaption></figure>'
base = svg("01-primary-horizontal/ysb-logo-horizontal-on-light.svg")
donts = "".join([
    dont("Don't stretch or squash", f'<div style="transform:scaleX(1.45);transform-origin:left">{base}</div>'),
    dont("Don't rotate", f'<div style="transform:rotate(-8deg)">{base}</div>'),
    dont("Don't recolour the sun", base.replace("#E4313F", "#F59E0B")),
    dont("Don't put the white tile on white", svg("01-primary-horizontal/ysb-logo-horizontal-on-dark.svg").replace('fill="#FFFFFF"','fill="#FFFFFF"').replace("<svg ", '<svg style="filter:none" ', 1).replace('fill="#FFFFFF"/>', 'fill="#F7F7F7"/>')),
    dont("Don't add shadows or effects", f'<div style="filter:drop-shadow(4px 6px 3px rgba(0,0,0,.45)) blur(.3px)">{base}</div>'),
    dont("Don't retype the name in another font", '<div style="display:flex;align-items:center;gap:12px">' + svg("04-mark/ysb-symbol.svg", "sym") + '<span style="font:italic 700 26px Georgia,serif;color:#062E22">Youth Startup Bangladesh</span></div>'),
])

html = f'''<!DOCTYPE html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>YSB Logo Guidelines</title>
<link rel="preconnect" href="https://fonts.googleapis.com"><link href="https://fonts.googleapis.com/css2?family=Hind+Siliguri:wght@400;500;600;700&display=swap" rel="stylesheet">
<style>
/* VOICE: a national organisation's brand book — calm, exact, proud.
   IDEA: a printed brand-guidelines booklet; each spread shows the logo at work on real grounds.
   PICTURE: the logo itself on its deep-green ground, large, with construction marks.
   COLOUR and TYPE: deep green field, flag green + sun red as the only accents; Hind Siliguri throughout (the logo's own face).
   LAYOUT: full-bleed hero, then sections on white with logos sitting on their true backgrounds. */
:root{{color-scheme:light;--deep:#062E22;--green:#006A4E;--red:#E4313F;--ink:#0B1F18;--muted:#5B6B65;--line:#DDE4E1;--bg:#FFFFFF}}
*{{box-sizing:border-box;min-width:0}}
body{{margin:0;background:var(--bg);color:var(--ink);font:16px/1.6 "Hind Siliguri",system-ui,sans-serif;overflow-x:clip}}
.band{{padding:clamp(32px,5vw,72px) max(5vw,18px)}}
.wrap{{max-width:1240px;margin:0 auto}}
h1{{font-size:clamp(32px,5vw,52px);line-height:1.05;margin:0;font-weight:700;letter-spacing:-.01em;text-wrap:balance}}
h2{{font-size:clamp(24px,3vw,32px);line-height:1.1;margin:0 0 8px;font-weight:700}}
p.lead{{color:var(--muted);max-width:62ch;margin:0 0 28px;font-size:17px}}
.hero{{background:var(--deep);color:#fff;position:relative;overflow:hidden}}
.hero .wrap{{display:grid;grid-template-columns:minmax(0,1fr);gap:40px}}
.hero .kicker{{color:#9FD8BF;font-weight:600;margin-bottom:10px}}
.hero p{{color:rgba(255,255,255,.78);max-width:56ch;font-size:17px}}
.stage{{position:relative;border:1px solid rgba(255,255,255,.14);border-radius:20px;padding:clamp(28px,6vw,80px);display:flex;justify-content:center;background:radial-gradient(1200px 400px at 50% 120%,rgba(0,106,78,.35),transparent)}}
.stage svg{{width:min(760px,100%);height:auto}}
.guides{{position:absolute;inset:clamp(18px,4vw,52px);border:1px dashed rgba(159,216,191,.35);border-radius:12px;pointer-events:none}}
.nav{{display:flex;gap:6px;overflow-x:auto;padding:12px max(5vw,18px);border-bottom:1px solid var(--line);position:sticky;top:0;background:#fff;z-index:2}}
.nav a{{flex:none;color:var(--ink);text-decoration:none;padding:8px 14px;border-radius:999px;font-weight:500;font-size:15px}}
.nav a:hover,.nav a:focus-visible{{background:#EEF4F1;outline:none}}
.grid{{display:grid;gap:14px;grid-template-columns:repeat(auto-fill,minmax(min(100%,380px),1fr))}}
.grid.sq{{grid-template-columns:repeat(auto-fill,minmax(min(100%,180px),1fr))}}
.tile{{margin:0;border:1px solid var(--line);border-radius:16px;overflow:hidden;display:flex;flex-direction:column}}
.tile .art{{flex:1;display:flex;align-items:center;justify-content:center;padding:34px 28px;min-height:170px}}
.tile .art svg{{width:100%;max-height:130px;height:auto}}
.grid.sq .tile .art svg{{max-height:110px;width:auto;max-width:100%}}
.tile figcaption{{background:#fff;border-top:1px solid var(--line);padding:10px 14px;display:flex;flex-direction:column}}
.tile figcaption b{{font-weight:600}}
.tile figcaption span{{color:var(--muted);font-size:13px;overflow-wrap:anywhere}}
.colours{{display:grid;gap:14px;grid-template-columns:repeat(auto-fill,minmax(min(100%,230px),1fr))}}
.sw{{border:1px solid var(--line);border-radius:16px;overflow:hidden}}
.sw .chip{{height:120px;display:flex;align-items:flex-end;padding:12px 14px;font-weight:700;font-size:20px}}
.sw dl{{margin:0;padding:12px 14px;display:grid;grid-template-columns:auto 1fr;gap:2px 12px;font-size:14px}}
.sw dt{{color:var(--muted)}} .sw dd{{margin:0;font-variant-numeric:tabular-nums}}
.copy{{border:1px solid var(--line);background:#fff;border-radius:8px;padding:2px 8px;font:inherit;font-size:13px;cursor:pointer;min-height:28px}}
.rules{{display:grid;gap:16px;grid-template-columns:repeat(auto-fit,minmax(min(100%,340px),1fr))}}
.card{{border:1px solid var(--line);border-radius:16px;padding:22px}}
.card h3{{margin:0 0 6px;font-size:19px}}
.card p{{margin:0;color:var(--muted)}}
.clear{{position:relative;background:var(--deep);border-radius:12px;padding:34px;margin-top:16px;display:flex;justify-content:center}}
.clear .box{{position:relative;padding:22px;outline:2px dashed #9FD8BF;outline-offset:0}}
.clear svg{{width:min(420px,100%);height:auto;display:block}}
.clear .x{{position:absolute;color:#9FD8BF;font-weight:700;font-size:13px}}
.sizes{{display:flex;align-items:flex-end;gap:22px;flex-wrap:wrap;margin-top:16px}}
.sizes div{{text-align:center;color:var(--muted);font-size:13px}}
.dont{{margin:0;border:1px solid var(--line);border-radius:16px;overflow:hidden}}
.dont .art{{height:150px;display:flex;align-items:center;justify-content:center;padding:20px;overflow:hidden;background:#fff}}
.dont .art svg{{width:260px;height:auto}} .dont .art .sym{{width:40px;height:auto}}
.dont figcaption{{padding:10px 14px;border-top:1px solid var(--line);font-weight:500;display:flex;gap:8px;align-items:center}}
.dont .x{{display:inline-flex;width:22px;height:22px;border-radius:50%;background:#FDE8EA;color:var(--red);align-items:center;justify-content:center;font-size:12px;flex:none}}
.icons{{display:flex;gap:22px;flex-wrap:wrap;align-items:flex-end}}
.icons figure{{margin:0;text-align:center;color:var(--muted);font-size:13px}}
.icons img{{border-radius:20%;box-shadow:0 1px 0 var(--line),0 6px 18px -8px rgba(6,46,34,.3);display:block;margin:0 auto 8px}}
table{{width:100%;border-collapse:collapse;font-size:15px}}
th,td{{text-align:left;padding:10px 12px;border-bottom:1px solid var(--line);vertical-align:top}}
th{{color:var(--muted);font-weight:600;font-size:13px}}
code{{font-size:13px;background:#F2F5F4;padding:1px 6px;border-radius:6px;overflow-wrap:anywhere}}
footer{{background:var(--deep);color:rgba(255,255,255,.7);font-size:14px}}
@media (max-width:600px){{.tile .art{{min-height:130px;padding:24px 18px}} th:nth-child(3),td:nth-child(3){{display:none}}}}
</style></head>
<body>
<header class="hero band"><div class="wrap">
  <div><div class="kicker">Brand guidelines · Logo</div><h1>Youth Startup Bangladesh</h1>
  <p>A sprout rising under the red sun of the flag, inside a white tile. One mark, built for every surface: web, app, print, social and Bangla.</p></div>
  <div class="stage"><span class="guides"></span>{svg("01-primary-horizontal/ysb-logo-horizontal-on-dark.svg")}</div>
</div></header>
<nav class="nav" aria-label="Sections"><a href="#family">Logo family</a><a href="#stacked">Stacked</a><a href="#marks">Marks</a><a href="#mono">Monochrome</a><a href="#colour">Colour</a><a href="#rules">Space &amp; size</a><a href="#icons">App &amp; favicon</a><a href="#donts">Don'ts</a><a href="#files">Files</a></nav>
<main>
<section id="family" class="band"><div class="wrap"><h2>Logo family</h2><p class="lead">Use the white tile on dark or photographic backgrounds. On white or light backgrounds, use the symbol without the tile, or the contained deep-green tile.</p>
<div class="grid">{"".join(tile(*x) for x in fam)}</div></div></section>
<section id="stacked" class="band" style="padding-top:0"><div class="wrap"><h2>Stacked</h2><p class="lead">For square spaces: posters, certificates, event standees, profile cards.</p>
<div class="grid">{"".join(tile(*x) for x in stacked)}</div></div></section>
<section id="marks" class="band" style="padding-top:0"><div class="wrap"><h2>Marks</h2><p class="lead">Use the mark alone where the name is already clear: app icons, avatars, favicons, merchandise.</p>
<div class="grid sq">{"".join(tile(*x, wide=False) for x in marks)}</div></div></section>
<section id="mono" class="band" style="padding-top:0"><div class="wrap"><h2>Monochrome</h2><p class="lead">For one-colour printing, embroidery, stamps and engraving. The sprout and sun are cut out of the tile, so the background shows through.</p>
<div class="grid">{"".join(tile(*x) for x in mono)}</div></div></section>
<section id="colour" class="band" style="background:#F6F8F7"><div class="wrap"><h2>Colour</h2><p class="lead">Taken from the national flag. CMYK values are approximate; confirm them with a printed proof.</p>
<div class="colours">{"".join(f'<div class="sw"><div class="chip" style="background:{h};color:{"#fff" if dark else "#062E22"};{"" if dark else "border-bottom:1px solid #DDE4E1"}">{n}</div><dl><dt>HEX</dt><dd>{h} <button class="copy" data-c="{h}">Copy</button></dd><dt>RGB</dt><dd>{r}</dd><dt>CMYK</dt><dd>{c}</dd><dt>Use</dt><dd>{u}</dd></dl></div>' for n,h,r,c,u,dark in colours)}</div>
<div class="card" style="margin-top:16px"><h3>Typeface: Hind Siliguri</h3><p>Bold for the name, SemiBold for Bangla lockups, Medium for the tagline. It covers both Latin and Bangla, so English and বাংলা lockups match. The logo files have the text converted to outlines, so no font installation is needed.</p></div>
</div></section>
<section id="rules" class="band"><div class="wrap"><h2>Clear space &amp; minimum size</h2>
<div class="rules"><div class="card"><h3>Clear space = one sun</h3><p>Keep empty space at least the diameter of the red sun around the logo on every side.</p>
<div class="clear"><div class="box">{svg("01-primary-horizontal/ysb-logo-horizontal-on-dark.svg")}</div></div></div>
<div class="card"><h3>Minimum size</h3><p>Horizontal logo: 120 px wide on screen, 30 mm in print. Mark alone: 16 px or 6 mm. Below that, use the favicon artwork, which has a larger sprout for legibility.</p>
<div class="sizes"><div>{svg("01-primary-horizontal/ysb-logo-horizontal-on-light.svg").replace("<svg ", '<svg style="width:120px;height:auto" ',1)}<br>120 px</div><div>{svg("04-mark/ysb-mark-tile-deep.svg").replace("<svg ", '<svg style="width:32px;height:32px" ',1)}<br>32 px</div><div>{img("08-favicon/favicon-16.png",16)}<br>16 px</div></div></div></div>
</div></section>
<section id="icons" class="band" style="background:#F6F8F7"><div class="wrap"><h2>App icons &amp; favicons</h2><p class="lead">Ready-made sizes for the website, iOS, Android, Google Play and Expo. Android adaptive icons keep the sprout inside the safe zone.</p>
<div class="icons">{"".join(f'<figure>{img(p,s)}{l}</figure>' for l,p,s in icons)}</div></div></section>
<section id="donts" class="band"><div class="wrap"><h2>Don'ts</h2><p class="lead">Always use the supplied files. Don't redraw or alter the logo.</p>
<div class="grid">{donts}</div></div></section>
<section id="files" class="band" style="padding-top:0"><div class="wrap"><h2>What's in the pack</h2><p class="lead">Every logo comes as SVG (vector, for web and design tools), PNG (transparent) and PDF (print-ready vector).</p>
<table><thead><tr><th>Folder</th><th>Contents</th><th>Use for</th></tr></thead><tbody>
<tr><td><code>01-primary-horizontal</code></td><td>On dark, on light, contained, with background</td><td>Website header, documents</td></tr>
<tr><td><code>02-horizontal-tagline</code></td><td>Name + "Where Young Ideas Become Ventures"</td><td>Banners, presentations</td></tr>
<tr><td><code>03-stacked</code></td><td>Vertical lockups, with or without tagline</td><td>Posters, certificates, standees</td></tr>
<tr><td><code>04-mark</code></td><td>Tile, deep tile, symbol, reversed, circle, at 64–1024 px</td><td>Avatars, stickers, merchandise</td></tr>
<tr><td><code>05-wordmark</code></td><td>Name only, short "YSB" lockup</td><td>Tight spaces, co-branding</td></tr>
<tr><td><code>06-bangla</code></td><td>বাংলা horizontal, tagline, stacked, bilingual</td><td>Bangla materials, government partners</td></tr>
<tr><td><code>07-monochrome</code></td><td>Black, white, flag green, deep green</td><td>One-colour print, embroidery, stamps</td></tr>
<tr><td><code>08-favicon</code></td><td>favicon.ico/svg, Apple touch, Android, maskable, webmanifest, HTML snippet</td><td>Website</td></tr>
<tr><td><code>09-app-icons</code></td><td>iOS 1024 (light/dark), Android adaptive + themed, Play Store, Expo icon/adaptive/splash</td><td>Mobile app</td></tr>
<tr><td><code>10-social</code></td><td>Avatar 1080, Open Graph, Facebook, LinkedIn, X, YouTube</td><td>Social profiles, link previews</td></tr>
<tr><td><code>11-print-email</code></td><td>Letterhead logo, email signature</td><td>Stationery, email</td></tr>
</tbody></table></div></section>
</main>
<footer class="band"><div class="wrap">Youth Startup Bangladesh · Logo guidelines v1.0 · December 2026</div></footer>
<script>{{
document.querySelectorAll(".copy").forEach(b=>b.addEventListener("click",async()=>{{try{{await navigator.clipboard.writeText(b.dataset.c);b.textContent="Copied";}}catch(e){{b.textContent=b.dataset.c;}}setTimeout(()=>b.textContent="Copy",1400);}}));
}}</script>
</body></html>'''
open(os.path.join(P, "BRAND-GUIDELINES.html"), "w").write(html)
print(len(html)//1024, "KB")
