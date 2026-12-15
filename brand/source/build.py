"""Generates the complete YSB logo pack: SVG (outlined), PNG, PDF, favicons, app icons, social assets."""
import json, os, shutil, subprocess
from mark import GREEN, RED, DEEP, WHITE, symbol, tile, LEFT_LEAF, right_leaf
from textpath import text_path

OUT = "../ysb-logo-pack"
B, SB, M = "HindSiliguri_700Bold.ttf", "HindSiliguri_600SemiBold.ttf", "HindSiliguri_500Medium.ttf"
NAME, NAME_BN = "Youth Startup Bangladesh", "ইয়ুথ স্টার্টআপ বাংলাদেশ"
TAG, TAG_BN = "Where Young Ideas Become Ventures", "যেখানে তরুণদের আইডিয়া হয়ে ওঠে উদ্যোগ"
INK = DEEP  # text colour on light backgrounds
TRACK = -0.01
SYM_X, SYM_Y, SYM_W, SYM_H = 118, 90, 276, 358
mw = lambda kind, m: m * SYM_W / SYM_H if kind == "symbol" else m

if os.path.exists(OUT):
    shutil.rmtree(OUT)

def svg_doc(w, h, body, bg=None):
    bgr = f'<rect width="{w:g}" height="{h:g}" fill="{bg}"/>' if bg else ""
    return f'<svg xmlns="http://www.w3.org/2000/svg" width="{w:g}" height="{h:g}" viewBox="0 0 {w:g} {h:g}">{bgr}{body}</svg>\n'

def save(folder, name, svg, png_width=None, png_sizes=None, pdf=True):
    d = os.path.join(OUT, folder)
    os.makedirs(d, exist_ok=True)
    p = os.path.join(d, name + ".svg")
    open(p, "w").write(svg)
    if png_sizes:
        for s in png_sizes:
            subprocess.run(["rsvg-convert", "-w", str(s), "-h", str(s), p, "-o", os.path.join(d, f"{name}-{s}.png")], check=True)
    else:
        subprocess.run(["rsvg-convert", "-w", str(png_width or 2000), p, "-o", os.path.join(d, name + ".png")], check=True)
    if pdf:
        subprocess.run(["rsvg-convert", "-f", "pdf", p, "-o", os.path.join(d, name + ".pdf")], check=True)
    return p

def mono_tile(color, r=116):
    """One-colour tile with the sprout + sun knocked out (true transparency)."""
    mid = f"m{color.strip('#')}"
    return (f'<defs><mask id="{mid}" maskUnits="userSpaceOnUse" x="0" y="0" width="512" height="512">'
            f'<rect width="512" height="512" rx="{r}" fill="#fff"/>{symbol("#000", "#000")}</mask></defs>'
            f'<rect width="512" height="512" rx="{r}" fill="{color}" mask="url(#{mid})"/>')

def mark_g(kind, x, y, size, mono=None):
    s = size / 512
    if kind == "tile":
        inner = mono_tile(mono) if mono else tile()
    elif kind == "tile-dark":  # deep tile, for light backgrounds that want a contained mark
        inner = tile(fill=DEEP, green="#FFFFFF", red=RED)
    else:  # symbol only, cropped to its ink box (118,90)-(394,448) so it aligns optically with text
        s = size / SYM_H
        return f'<g transform="translate({x - SYM_X * s:g} {y - SYM_Y * s:g}) scale({s:g})">{symbol(mono or GREEN, mono or RED)}</g>'
    return f'<g transform="translate({x:g} {y:g}) scale({s:g})">{inner}</g>'

def lockup_h(text_color, kind="tile", mono=None, name=NAME, font=B, tagline=None, tag_font=M, pad=0):
    """Horizontal lockup. Mark 100 units; name cap-height ~38% of mark."""
    m = 100
    fs = 48 if font == B else 46
    gap = 26
    d1, w1, _, _ = text_path(name, font, fs, tracking=TRACK if name == NAME else 0)
    if tagline:
        y1 = 50
        d1, w1, _, _ = text_path(name, font, fs, x=pad + mw(kind, m) + gap, y=y1, tracking=TRACK if name == NAME else 0)
        d2, w2, _, _ = text_path(tagline, tag_font, 25, x=pad + mw(kind, m) + gap + 1, y=86)
        body = mark_g(kind, pad, pad, m, mono) + f'<path d="{d1}" fill="{text_color}"/><path d="{d2}" fill="{text_color}" fill-opacity="{1 if mono else 0.78}"/>'
        w = pad + mw(kind, m) + gap + max(w1, w2) + pad
    else:
        d1, w1, _, _ = text_path(name, font, fs, x=pad + mw(kind, m) + gap, y=pad + 66 if font == B else pad + 64, tracking=TRACK if name == NAME else 0)
        body = mark_g(kind, pad, pad, m, mono) + f'<path d="{d1}" fill="{text_color}"/>'
        w = pad + mw(kind, m) + gap + w1 + pad
    return w, m + 2 * pad, body

def lockup_stacked(text_color, kind="tile", mono=None, lines=("Youth Startup", "Bangladesh"), font=B, tagline=TAG, tag_font=M):
    m = 180
    fs = 64
    paths, widths = [], []
    for ln in lines:
        d, w, _, _ = text_path(ln, font, fs, tracking=TRACK)
        widths.append(w)
    tw = 0
    if tagline:
        _, tw, _, _ = text_path(tagline, tag_font, 30)
    W = max(max(widths), tw, m) + 40
    body = mark_g(kind, (W - mw(kind, m)) / 2, 0, m, mono)
    y = m + 92
    for ln, w in zip(lines, widths):
        d, _, _, _ = text_path(ln, font, fs, x=(W - w) / 2, y=y, tracking=TRACK)
        body += f'<path d="{d}" fill="{text_color}"/>'
        y += 70
    if tagline:
        d, _, _, _ = text_path(tagline, tag_font, 30, x=(W - tw) / 2, y=y + 6)
        body += f'<path d="{d}" fill="{text_color}" fill-opacity="{1 if mono else 0.75}"/>'
        y += 30
    return W, y + 14, body

def pad_svg(w, h, body, p, bg=None):
    return svg_doc(w + 2 * p, h + 2 * p, f'<g transform="translate({p} {p})">{body}</g>', bg)

# ───────────────────────── 01 Primary horizontal
for variant, tc, kind, bg in [("on-dark", WHITE, "tile", DEEP), ("on-light", INK, "symbol", None), ("on-light-contained", INK, "tile-dark", None)]:
    w, h, body = lockup_h(tc, kind)
    save("01-primary-horizontal", f"ysb-logo-horizontal-{variant}", pad_svg(w, h, body, 4))
    if bg:  # with background (exactly like the original header)
        save("01-primary-horizontal", f"ysb-logo-horizontal-{variant}-with-background", pad_svg(w, h, body, 28, bg))

# ───────────────────────── 02 Horizontal with tagline
for variant, tc, kind in [("on-dark", WHITE, "tile"), ("on-light", INK, "symbol")]:
    w, h, body = lockup_h(tc, kind, tagline=TAG)
    save("02-horizontal-tagline", f"ysb-logo-tagline-{variant}", pad_svg(w, h, body, 4))

# ───────────────────────── 03 Stacked / vertical
for variant, tc, kind in [("on-dark", WHITE, "tile"), ("on-light", INK, "symbol"), ("on-light-contained", INK, "tile-dark")]:
    w, h, body = lockup_stacked(tc, kind)
    save("03-stacked", f"ysb-logo-stacked-{variant}", pad_svg(w, h, body, 4), png_width=1600)
w, h, body = lockup_stacked(WHITE, "tile", tagline=None)
save("03-stacked", "ysb-logo-stacked-no-tagline-on-dark", pad_svg(w, h, body, 4), png_width=1600)
w, h, body = lockup_stacked(INK, "symbol", tagline=None)
save("03-stacked", "ysb-logo-stacked-no-tagline-on-light", pad_svg(w, h, body, 4), png_width=1600)

# ───────────────────────── 04 Mark / icon / symbol
save("04-mark", "ysb-mark-tile", svg_doc(512, 512, tile()), png_sizes=[64, 128, 256, 512, 1024])
save("04-mark", "ysb-mark-tile-deep", svg_doc(512, 512, tile(fill=DEEP, green=WHITE)), png_sizes=[256, 512, 1024])
save("04-mark", "ysb-symbol", svg_doc(512, 512, symbol()), png_sizes=[256, 512, 1024])
save("04-mark", "ysb-symbol-white", svg_doc(512, 512, symbol(WHITE, RED)), png_sizes=[256, 512, 1024])
save("04-mark", "ysb-mark-circle", svg_doc(512, 512, f'<circle cx="256" cy="256" r="256" fill="{WHITE}"/><g transform="translate(51 46) scale(0.8)">{symbol()}</g>'), png_sizes=[256, 512, 1024])

# ───────────────────────── 05 Wordmark only + short "YSB"
for variant, tc in [("on-dark", WHITE), ("on-light", INK)]:
    d, w, _, _ = text_path(NAME, B, 96, y=78, tracking=TRACK)
    save("05-wordmark", f"ysb-wordmark-{variant}", svg_doc(w + 8, 112, f'<g transform="translate(4 4)"><path d="{d}" fill="{tc}"/></g>'))
    w2, h2, body = lockup_h(tc, "tile" if tc == WHITE else "symbol", name="YSB", font=B)
    save("05-wordmark", f"ysb-short-YSB-{variant}", pad_svg(w2, h2, body, 4), png_width=1200)

# ───────────────────────── 06 Bangla & bilingual
for variant, tc, kind in [("on-dark", WHITE, "tile"), ("on-light", INK, "symbol")]:
    w, h, body = lockup_h(tc, kind, name=NAME_BN, font=SB)
    save("06-bangla", f"ysb-logo-bangla-horizontal-{variant}", pad_svg(w, h, body, 4))
    w, h, body = lockup_h(tc, kind, name=NAME_BN, font=SB, tagline=TAG_BN, tag_font=M)
    save("06-bangla", f"ysb-logo-bangla-tagline-{variant}", pad_svg(w, h, body, 4))
    w, h, body = lockup_h(tc, kind, name=NAME, font=B, tagline=NAME_BN, tag_font=SB)
    save("06-bangla", f"ysb-logo-bilingual-{variant}", pad_svg(w, h, body, 4))
    w, h, body = lockup_stacked(tc, kind, lines=("ইয়ুথ স্টার্টআপ", "বাংলাদেশ"), font=SB, tagline=TAG_BN)
    save("06-bangla", f"ysb-logo-bangla-stacked-{variant}", pad_svg(w, h, body, 4), png_width=1600)

# ───────────────────────── 07 Monochrome (one colour, cut-out mark)
for cname, col in [("black", "#000000"), ("white", "#FFFFFF"), ("green", GREEN), ("deep-green", DEEP)]:
    w, h, body = lockup_h(col, "tile", mono=col)
    save("07-monochrome", f"ysb-logo-horizontal-mono-{cname}", pad_svg(w, h, body, 4))
    w, h, body = lockup_stacked(col, "tile", mono=col, tagline=None)
    save("07-monochrome", f"ysb-logo-stacked-mono-{cname}", pad_svg(w, h, body, 4), png_width=1600)
    save("07-monochrome", f"ysb-mark-mono-{cname}", svg_doc(512, 512, mono_tile(col)), png_sizes=[512, 1024])

# ───────────────────────── 08 Favicons (web)
fav = os.path.join(OUT, "08-favicon"); os.makedirs(fav, exist_ok=True)
fav_svg = svg_doc(512, 512, f'<rect width="512" height="512" rx="116" fill="{WHITE}"/><g transform="translate(-26 -20) scale(1.1)">{symbol()}</g>')  # mark enlarged for tiny sizes
open(os.path.join(fav, "favicon.svg"), "w").write(fav_svg)
for s in [16, 32, 48, 180, 192, 512]:
    subprocess.run(["rsvg-convert", "-w", str(s), "-h", str(s), os.path.join(fav, "favicon.svg"), "-o", os.path.join(fav, f"favicon-{s}.png")], check=True)
shutil.move(os.path.join(fav, "favicon-180.png"), os.path.join(fav, "apple-touch-icon.png"))
shutil.move(os.path.join(fav, "favicon-192.png"), os.path.join(fav, "android-chrome-192x192.png"))
shutil.move(os.path.join(fav, "favicon-512.png"), os.path.join(fav, "android-chrome-512x512.png"))
# Apple touch icon must not be transparent: flatten on white square (iOS rounds corners itself)
subprocess.run(["rsvg-convert", "-w", "180", "-h", "180", "-b", WHITE, "/dev/stdin", "-o", os.path.join(fav, "apple-touch-icon.png")], input=svg_doc(512, 512, f'<rect width="512" height="512" fill="{WHITE}"/><g transform="translate(-26 -20) scale(1.1)">{symbol()}</g>').encode(), check=True)
# maskable: content inside 80% safe zone on full-bleed background
mask_svg = svg_doc(512, 512, f'<rect width="512" height="512" fill="{WHITE}"/><g transform="translate(77 72) scale(0.7)">{symbol()}</g>')
open(os.path.join(fav, "maskable-icon.svg"), "w").write(mask_svg)
subprocess.run(["rsvg-convert", "-w", "512", "-h", "512", os.path.join(fav, "maskable-icon.svg"), "-o", os.path.join(fav, "maskable-icon-512x512.png")], check=True)
subprocess.run(["convert", os.path.join(fav, "favicon-16.png"), os.path.join(fav, "favicon-32.png"), os.path.join(fav, "favicon-48.png"), os.path.join(fav, "favicon.ico")], check=True)
json.dump({"name": NAME, "short_name": "YSB", "icons": [
    {"src": "/android-chrome-192x192.png", "sizes": "192x192", "type": "image/png"},
    {"src": "/android-chrome-512x512.png", "sizes": "512x512", "type": "image/png"},
    {"src": "/maskable-icon-512x512.png", "sizes": "512x512", "type": "image/png", "purpose": "maskable"}],
    "theme_color": GREEN, "background_color": DEEP, "display": "standalone"}, open(os.path.join(fav, "site.webmanifest"), "w"), indent=2)
open(os.path.join(fav, "HOW-TO-USE.html.txt"), "w").write("""<!-- Put these files in your site root and add to <head>: -->
<link rel="icon" href="/favicon.ico" sizes="48x48">
<link rel="icon" href="/favicon.svg" type="image/svg+xml">
<link rel="apple-touch-icon" href="/apple-touch-icon.png">
<link rel="manifest" href="/site.webmanifest">
<meta name="theme-color" content="#062E22">
""")

# ───────────────────────── 09 App icons (iOS / Android / Expo)
app = "09-app-icons"
ios = svg_doc(1024, 1024, f'<rect width="1024" height="1024" fill="{WHITE}"/><g transform="translate(112 112) scale(1.5625)">{symbol()}</g>')  # full-bleed, iOS masks corners
save(app, "ios-app-icon-1024", ios, png_sizes=[1024], pdf=False)
ios_dark = svg_doc(1024, 1024, f'<rect width="1024" height="1024" fill="{DEEP}"/><g transform="translate(112 112) scale(1.5625)">{symbol(WHITE, RED)}</g>')
save(app, "ios-app-icon-dark-1024", ios_dark, png_sizes=[1024], pdf=False)
# Android adaptive: 108dp canvas; keep logo inside the 66dp safe circle
fg = svg_doc(432, 432, f'<g transform="translate(96 92) scale(0.47)">{symbol()}</g>')
save(app, "android-adaptive-foreground", fg, png_sizes=[432, 1024], pdf=False)
save(app, "android-adaptive-background", svg_doc(432, 432, f'<rect width="432" height="432" fill="{WHITE}"/>'), png_sizes=[432, 1024], pdf=False)
mono = svg_doc(432, 432, f'<g transform="translate(96 92) scale(0.47)">{symbol("#000", "#000")}</g>')
save(app, "android-monochrome-themed-icon", mono, png_sizes=[432], pdf=False)
save(app, "google-play-icon-512", svg_doc(512, 512, f'<rect width="512" height="512" fill="{WHITE}"/><g transform="translate(56 56) scale(0.78)">{symbol()}</g>'), png_sizes=[512], pdf=False)
# Expo: icon.png, adaptive-icon.png, splash-icon.png
save(app, "expo-icon", ios, png_sizes=[1024], pdf=False)
save(app, "expo-adaptive-icon", svg_doc(1024, 1024, f'<g transform="translate(227 218) scale(1.115)">{symbol()}</g>'), png_sizes=[1024], pdf=False)
save(app, "expo-splash-icon", svg_doc(1024, 1024, f'<g transform="translate(128 128) scale(1.5)">{tile()}</g>'), png_sizes=[1024], pdf=False)

# ───────────────────────── 10 Social media
soc = "10-social"
def centered_logo_banner(W, H, bg=DEEP, scale=1.0, tagline=True):
    w, h, body = lockup_h(WHITE, "tile", tagline=TAG if tagline else None)
    s = min(W * 0.62 / w, H * 0.42 / h) * scale
    lines = "".join(f'<path d="M-40 {H*0.18+i*H*0.11:g} C {W*0.3:g} {H*0.05+i*H*0.09:g}, {W*0.55:g} {H*0.42+i*H*0.1:g}, {W+40:g} {H*0.12+i*H*0.12:g}" stroke="#86EFAC" stroke-opacity="0.13" stroke-width="{max(1.2, W/1200):g}" fill="none"/>' for i in range(7))
    return svg_doc(W, H, f'{lines}<g transform="translate({(W - w*s)/2:g} {(H - h*s)/2:g}) scale({s:g})">{body}</g>', bg)
# Profile avatar (circle-safe)
av = svg_doc(1080, 1080, f'<rect width="1080" height="1080" fill="{DEEP}"/><g transform="translate(250 250) scale({580/512:g})">{tile()}</g>')
save(soc, "profile-avatar-1080-dark", av, png_sizes=[1080], pdf=False)
av2 = svg_doc(1080, 1080, f'<rect width="1080" height="1080" fill="{WHITE}"/><g transform="translate(225 215) scale({630/512:g})">{symbol()}</g>')
save(soc, "profile-avatar-1080-light", av2, png_sizes=[1080], pdf=False)
for name, W, H in [("open-graph-1200x630", 1200, 630), ("facebook-cover-1640x624", 1640, 624), ("linkedin-banner-1584x396", 1584, 396), ("x-twitter-header-1500x500", 1500, 500), ("youtube-banner-2560x1440", 2560, 1440)]:
    sc = 0.55 if "youtube" in name else 1.0  # keep inside YouTube's safe area
    p = os.path.join(OUT, soc); os.makedirs(p, exist_ok=True)
    fp = os.path.join(p, name + ".svg")
    open(fp, "w").write(centered_logo_banner(W, H, scale=sc))
    subprocess.run(["rsvg-convert", "-w", str(W), "-h", str(H), fp, "-o", fp[:-4] + ".png"], check=True)

# ───────────────────────── 11 Print: letterhead strip & email signature
pr = "11-print-email"
w, h, body = lockup_h(INK, "symbol")
save(pr, "email-signature-logo", pad_svg(w, h, body, 4), png_width=600, pdf=False)
w, h, body = lockup_h(INK, "symbol", tagline=TAG)
save(pr, "letterhead-logo", pad_svg(w, h, body, 4), png_width=2400)

print("done")
