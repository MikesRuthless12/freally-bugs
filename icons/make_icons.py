"""The Freally icon sets: each app's icons for every screen size and app type,
made from the owner's icon masters.

    python icons/make_icons.py               # every product
    python icons/make_icons.py teleprompt    # one

The owner, 2026-10-01: "ensure that you create an icon-set for all of those
apps, with the actual icons i gave you so that way they will be available for
all screen sizes and app types".

For each product:

1. **The master.** Three of the masters have their background baked in, so
   they are cut out. The background pixels connected to the image's edge become
   transparent, which makes the mask follow the icon's own outline. (A fitted
   rounded square clipped the border.)
   - Teleprompt (a JPEG) and File Manager (an RGB PNG) have a checkerboard.
     The owner asked: "ensure it has an actual transparent background, not a
     checkerboard background".
   - Sourcerer (a JPEG) has black outside its green border. The owner asked:
     "i want everything around the border that is surrounding the magnifying
     glass to be transparent".

   Every master is then cropped to the icon and centred on a transparent
   1024x1024 square. That square is the canonical master, and every file below
   is drawn from it. The owner's own masters are never edited.

2. **The set, written into the product's repo** (`INSTALL`). These are paths
   the build already reads, so the files it uses are overwritten in place.
   - **Tauri desktop** (`src-tauri/icons`):
     - 32x32, 64x64, 128x128, 128x128@2x and icon.png (512);
     - icon.ico, with every Windows DPI step from 16 to 256;
     - icon.icns, 16 to 1024, on Apple's 824-of-1024 grid;
     - the Windows Store Square*Logo tiles and StoreLogo.
   - **Android** (`icons/android`): ic_launcher, ic_launcher_round and the
     adaptive ic_launcher_foreground for each density. Their background is the
     tile's own dark colour.
   - **iOS** (`icons/ios`): every AppIcon size, opaque, as the App Store
     requires.
   - **Web** (the repo's `docs/`): favicon.ico, favicon-32/48/96/192,
     apple-touch-icon, and the master copy the docs site carries.
   - **The product's other icon homes:**
     - Sourcerer's `assets/icons`: the SVG master its `xtask icon-build`
       renders, plus the .ico, .icns, hicolor and png sets;
     - File Manager's mobile app;
     - the Freally launcher tiles in the apps that show their siblings.

3. **The holding page's web set**, in `site-kit/icons/<product>/`. publish.py
   copies it beside the page.
"""

import base64
import io
import os
import sys
from collections import deque

from PIL import Image, ImageDraw, ImageFilter

HERE = os.path.dirname(os.path.abspath(__file__))
BUGS = os.path.dirname(HERE)
WORKSPACE = os.path.dirname(BUGS)
SITE_ICONS = os.path.join(BUGS, "site-kit", "icons")

MASTER = 1024

# product: its repo, the owner's master in it, and the master's baked-in
# background ("light" checkerboard, "dark", or None for real transparency)
PRODUCTS = {
    "sourcerer": ("Freally Sourcerer", "images/freally-main.jpg", "dark"),
    "teleprompt": ("Freally Teleprompt", "images/freally-main.jpg", "light"),
    "file-manager": ("Freally File Manager", "images/freally-main.png", "light"),
    "capture": ("Freally Capture", "images/freally-main.png", None),
    # the company's own mark, for freallyproducts.com itself (owner, 2026-10-01:
    # "i want this: …\Freally\images\freally-logo - to be my favicon for the
    # freallyproducts.com's main site"); a JPEG with a checkerboard baked in
    "freally": ("Freally", "images/freally-logo.jpg", "light"),
    # the two newest apps (owner, 2026-10-13: "the icons are in "images" folder
    # under "freally-icon""), already transparent; each repo makes its own app icons
    "handscore": ("Freally Handscore", "images/freally-icon.png", None),
    "takelight": ("Freally Takelight", "images/freally-icon.png", None),
}

# Where each set goes in each repo. Every path is one the repo already ships,
# except "cutout": the canonical master beside the owner's own.
INSTALL = {
    "sourcerer": {
        "cutout": "images/freally-main.png",
        "tauri": ["apps/freally-ui/src-tauri/icons"],
        "masters": ["apps/freally-ui/src-tauri/icons/freally_app_icon.png"],
        "web": "docs",
        "launchers": ["apps/freally-ui/public/app-icons"],
        "sourcerer_assets": "assets/icons",
    },
    "teleprompt": {
        "cutout": "images/freally-main.png",
        "tauri": ["src-tauri/icons"],
        "masters": ["docs/freally-icon.png"],
        "web": "docs",
        "launchers": [],
    },
    "file-manager": {
        "cutout": "images/freally-main-transparent.png",
        "tauri": ["apps/freally-ui/src-tauri/icons"],
        "masters": [
            "apps/freally-ui/src-tauri/app-icon.png",
            "apps/freally-ui/src-tauri/icons/freally_app_icon.png",
        ],
        "sized": {
            "apps/freally-mobile/src-tauri/icons/icon.png": 512,
            "apps/freally-mobile/public/icons/icon-32.png": 32,
            "apps/freally-mobile/public/icons/icon-64.png": 64,
            "apps/freally-mobile/public/icons/icon-128.png": 128,
            "apps/freally-mobile/public/icons/icon-512.png": 512,
        },
        "web": "docs",
        "launchers": ["apps/freally-ui/public/app-icons"],
    },
    "capture": {
        "tauri": ["src-tauri/icons"],
        "masters": ["docs/freally-icon.png"],
        "web": "docs",
        "launchers": ["ui/public/app-icons"],
    },
    # only the website's set, in site-kit/icons/freally: publish.py puts it at
    # the root of freallyproducts.com
    "freally": {"tauri": [], "launchers": []},
    # only the holding page's set, in site-kit/icons/<product>
    "handscore": {"tauri": [], "launchers": []},
    "takelight": {"tauri": [], "launchers": []},
}

TAURI_PNGS = {"32x32.png": 32, "64x64.png": 64, "128x128.png": 128, "128x128@2x.png": 256, "icon.png": 512}
STORE = {f"Square{s}x{s}Logo.png": s for s in (30, 44, 71, 89, 107, 142, 150, 284, 310)} | {"StoreLogo.png": 50}
ICO_SIZES = [16, 20, 24, 30, 32, 36, 40, 48, 60, 64, 72, 80, 96, 128, 256]
DENSITIES = {"mdpi": 1, "hdpi": 1.5, "xhdpi": 2, "xxhdpi": 3, "xxxhdpi": 4}
IOS = {
    "AppIcon-20x20@1x.png": 20, "AppIcon-20x20@2x.png": 40, "AppIcon-20x20@2x-1.png": 40,
    "AppIcon-20x20@3x.png": 60, "AppIcon-29x29@1x.png": 29, "AppIcon-29x29@2x.png": 58,
    "AppIcon-29x29@2x-1.png": 58, "AppIcon-29x29@3x.png": 87, "AppIcon-40x40@1x.png": 40,
    "AppIcon-40x40@2x.png": 80, "AppIcon-40x40@2x-1.png": 80, "AppIcon-40x40@3x.png": 120,
    "AppIcon-60x60@2x.png": 120, "AppIcon-60x60@3x.png": 180, "AppIcon-76x76@1x.png": 76,
    "AppIcon-76x76@2x.png": 152, "AppIcon-83.5x83.5@2x.png": 167, "AppIcon-512@2x.png": 1024,
}
WEB = {"favicon-32.png": 32, "favicon-48.png": 48, "favicon-96.png": 96, "favicon-192.png": 192}
HICOLOR = [16, 22, 24, 32, 48, 64, 96, 128, 256, 512]
PNG_SET = [16, 32, 48, 64, 128, 256, 512, 1024]

ADAPTIVE = """<?xml version="1.0" encoding="utf-8"?>
<adaptive-icon xmlns:android="http://schemas.android.com/apk/res/android">
  <foreground android:drawable="@mipmap/ic_launcher_foreground"/>
  <background android:drawable="@color/ic_launcher_background"/>
</adaptive-icon>"""

BACKGROUND = """<?xml version="1.0" encoding="utf-8"?>
<resources>
  <color name="ic_launcher_background">{}</color>
</resources>"""


# -- the master ------------------------------------------------------------------

def light(p):
    """A checkerboard's white or grey square."""
    r, g, b = p[:3]
    return min(r, g, b) >= 165 and max(r, g, b) - min(r, g, b) <= 22


def dark(p):
    """Black, give or take the JPEG's noise."""
    return max(p[:3]) <= 48


def cut_out(im, background):
    """The icon with its baked-in background made transparent."""
    im = im.convert("RGB")
    w, h = im.size
    px = im.load()
    bg = bytearray(w * h)
    edge = [(x, y) for x in range(w) for y in (0, h - 1)] + [(x, y) for y in range(h) for x in (0, w - 1)]
    queue = deque(p for p in edge if background(px[p]))
    for x, y in queue:
        bg[y * w + x] = 1
    while queue:
        x, y = queue.popleft()
        for nx, ny in ((x + 1, y), (x - 1, y), (x, y + 1), (x, y - 1)):
            if 0 <= nx < w and 0 <= ny < h and not bg[ny * w + nx] and background(px[nx, ny]):
                bg[ny * w + nx] = 1
                queue.append((nx, ny))
    mask = Image.frombytes("L", (w, h), bytes(0 if b else 255 for b in bg))
    # drop specks left in the background, then a soft one-pixel edge
    mask = mask.filter(ImageFilter.MedianFilter(5))
    mask = mask.filter(ImageFilter.MinFilter(3)).filter(ImageFilter.GaussianBlur(1.0))
    out = im.convert("RGBA")
    out.putalpha(mask)
    return out


def master(product):
    """The canonical master: the icon, cropped to itself, on a transparent 1024 square."""
    repo, path, background = PRODUCTS[product]
    im = Image.open(os.path.join(WORKSPACE, repo, *path.split("/")))
    im = cut_out(im, {"light": light, "dark": dark}[background]) if background else im.convert("RGBA")
    im = im.crop(im.getchannel("A").getbbox())
    side = max(im.size)
    square = Image.new("RGBA", (side, side), (0, 0, 0, 0))
    square.alpha_composite(im, ((side - im.width) // 2, (side - im.height) // 2))
    return scaled(square, MASTER)


def interior(im):
    """The tile's own dark colour: the median of its dark pixels away from the edge."""
    w, h = im.size
    middle = im.crop((w // 8, h // 8, w - w // 8, h - h // 8))
    flat = getattr(middle, "get_flattened_data", middle.getdata)()  # Pillow 12 renamed it
    pixels = [p for p in flat if p[3] == 255 and sum(p[:3]) < 120]
    if not pixels:
        return (9, 12, 9)
    return tuple(sorted(p[i] for p in pixels)[len(pixels) // 2] for i in range(3))


# -- drawing ----------------------------------------------------------------------

def scaled(im, size):
    # premultiplied, so the transparent edge doesn't pick up a fringe
    return im.convert("RGBa").resize((size, size), Image.LANCZOS).convert("RGBA")


def placed(im, size, fraction, fill=None, circle=False):
    """`im` at `fraction` of a `size` square, centred, on `fill` (or transparent)."""
    canvas = Image.new("RGBA", (size, size), (0, 0, 0, 0))
    if fill and circle:
        big = 4 * size
        disc = Image.new("L", (big, big), 0)
        ImageDraw.Draw(disc).ellipse([0, 0, big - 1, big - 1], fill=255)
        canvas.paste(Image.new("RGBA", (size, size), fill + (255,)), (0, 0), disc.resize((size, size), Image.LANCZOS))
    elif fill:
        canvas = Image.new("RGBA", (size, size), fill + (255,))
    inner = max(1, round(size * fraction))
    canvas.alpha_composite(scaled(im, inner), ((size - inner) // 2, (size - inner) // 2))
    return canvas


def opaque(im, size, fill):
    """For iOS and the apple-touch icon: no transparency, the tile on its own dark."""
    return placed(im, size, 1.0, fill).convert("RGB")


def round_icon(im, size, fill):
    """Android's round launcher icon: a dark disc 8/192 in from the edge, the
    tile inside it (a rounded tile fits a circle at 0.8 of it across)."""
    disc_size = round(size * 176 / 192)
    canvas = Image.new("RGBA", (size, size), (0, 0, 0, 0))
    disc = placed(im, disc_size, 0.8, fill, circle=True)
    canvas.alpha_composite(disc, ((size - disc_size) // 2, (size - disc_size) // 2))
    return canvas


def save_png(im, path):
    os.makedirs(os.path.dirname(path), exist_ok=True)
    im.save(path, "PNG", optimize=True)
    return path


def save_ico(im, path, sizes):
    # Pillow drops a size larger than the image it saves from, so the base is
    # the biggest layer and every other one is drawn at its own size
    os.makedirs(os.path.dirname(path), exist_ok=True)
    ordered = sorted(sizes, reverse=True)
    layers = [scaled(im, s) for s in ordered]
    layers[0].save(path, "ICO", sizes=[(s, s) for s in ordered], append_images=layers[1:])
    return path


# Every PNG entry an .icns holds: (OSType, pixels). Pillow's writer leaves out
# the 16, 32 and 64 @1x entries (icp4/icp5/icp6), so the container is written here.
ICNS_ENTRIES = [
    (b"icp4", 16), (b"icp5", 32), (b"icp6", 64), (b"ic07", 128), (b"ic08", 256),
    (b"ic09", 512), (b"ic10", 1024), (b"ic11", 32), (b"ic12", 64), (b"ic13", 256), (b"ic14", 512),
]


def save_icns(im, path):
    """macOS: the tile on Apple's grid (824 of 1024), every size the format holds."""
    os.makedirs(os.path.dirname(path), exist_ok=True)
    grid = placed(im, MASTER, 824 / 1024)
    body = b""
    for ostype, size in ICNS_ENTRIES:
        data = io.BytesIO()
        scaled(grid, size).save(data, "PNG", optimize=True)
        png = data.getvalue()
        body += ostype + (8 + len(png)).to_bytes(4, "big") + png
    with open(path, "wb") as f:
        f.write(b"icns" + (8 + len(body)).to_bytes(4, "big") + body)
    return path


def write_text(path, text):
    os.makedirs(os.path.dirname(path), exist_ok=True)
    with open(path, "w", encoding="utf-8", newline="\n") as f:
        f.write(text)
    return path


# -- the sets ---------------------------------------------------------------------

def tauri_set(im, folder, fill):
    """What `tauri icon` writes (desktop, Windows Store, Android, iOS), from this master."""
    written = [save_png(scaled(im, size), os.path.join(folder, name)) for name, size in (TAURI_PNGS | STORE).items()]
    written.append(save_ico(im, os.path.join(folder, "icon.ico"), ICO_SIZES))
    written.append(save_icns(im, os.path.join(folder, "icon.icns")))
    android = os.path.join(folder, "android")
    for density, scale in DENSITIES.items():
        mipmap = os.path.join(android, f"mipmap-{density}")
        legacy = round(48 * scale)
        written.append(save_png(placed(im, legacy, 160 / 192), os.path.join(mipmap, "ic_launcher.png")))
        written.append(save_png(round_icon(im, legacy, fill), os.path.join(mipmap, "ic_launcher_round.png")))
        # adaptive: 108dp, the tile inside the 66dp safe zone
        written.append(save_png(placed(im, round(108 * scale), 0.55), os.path.join(mipmap, "ic_launcher_foreground.png")))
    written.append(write_text(os.path.join(android, "mipmap-anydpi-v26", "ic_launcher.xml"), ADAPTIVE))
    written.append(write_text(os.path.join(android, "values", "ic_launcher_background.xml"),
                              BACKGROUND.format("#{:02x}{:02x}{:02x}".format(*fill))))
    for name, size in IOS.items():
        written.append(save_png(opaque(im, size, fill), os.path.join(folder, "ios", name)))
    return written


def web_set(im, folder, fill, icon_name=None):
    written = [save_png(scaled(im, s), os.path.join(folder, n)) for n, s in WEB.items()]
    written.append(save_png(opaque(im, 180, fill), os.path.join(folder, "apple-touch-icon.png")))
    written.append(save_ico(im, os.path.join(folder, "favicon.ico"), [16, 32, 48]))
    if icon_name:
        written.append(save_png(scaled(im, 256), os.path.join(folder, icon_name)))
    return written


def sourcerer_assets(im, folder):
    """Sourcerer's assets/icons, which its `xtask icon-build` renders from freally.svg."""
    written = [save_ico(im, os.path.join(folder, "freally.ico"), ICO_SIZES),
               save_icns(im, os.path.join(folder, "freally.icns"))]
    for size in HICOLOR:
        written.append(save_png(scaled(im, size), os.path.join(folder, "hicolor", f"{size}x{size}", "apps", "freally.png")))
    for size in PNG_SET:
        written.append(save_png(scaled(im, size), os.path.join(folder, "png", f"freally-{size}.png")))
    # The SVG master carries the artwork itself, so `xtask icon-build` (resvg
    # renders embedded raster images) makes this same icon, not an older one.
    data = io.BytesIO()
    im.save(data, "PNG", optimize=True)
    svg = (
        '<?xml version="1.0" encoding="UTF-8"?>\n'
        '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1024 1024" width="1024" height="1024">\n'
        '  <title>Freally Sourcerer</title>\n'
        '  <desc>The green magnifying glass on its dark tile inside a green border, transparent outside it:'
        ' the owner\'s icon (images/freally-main.jpg) cut out of its black background by Freally Bugs\''
        ' icons/make_icons.py.</desc>\n'
        f'  <image width="1024" height="1024" href="data:image/png;base64,{base64.b64encode(data.getvalue()).decode()}"/>\n'
        '</svg>\n'
    )
    written.append(write_text(os.path.join(folder, "freally.svg"), svg))
    return written


def main(only):
    masters = {p: master(p) for p in PRODUCTS}
    for product in only:
        repo = os.path.join(WORKSPACE, PRODUCTS[product][0])
        spec = INSTALL[product]
        im = masters[product]
        fill = interior(im)

        def here(rel):
            return os.path.join(repo, *rel.split("/"))

        written = []
        if spec.get("cutout"):
            written.append(save_png(im, here(spec["cutout"])))
        for folder in spec["tauri"]:
            written += tauri_set(im, here(folder), fill)
        for path in spec.get("masters", []):
            written.append(save_png(im, here(path)))
        for path, size in spec.get("sized", {}).items():
            written.append(save_png(scaled(im, size), here(path)))
        if spec.get("web") and os.path.isdir(here(spec["web"])):
            written += web_set(im, here(spec["web"]), fill)
        for folder in spec["launchers"]:
            # the sibling tiles this app shows: only the ones it already has
            for sibling, art in masters.items():
                tile = os.path.join(here(folder), f"freally-{sibling}.png")
                if os.path.exists(tile):
                    with Image.open(tile) as old:
                        size = old.width
                    written.append(save_png(scaled(art, size), tile))
        if spec.get("sourcerer_assets"):
            written += sourcerer_assets(im, here(spec["sourcerer_assets"]))
        written += web_set(im, os.path.join(SITE_ICONS, product), fill, f"{product}-icon.png")
        print(f"{product}: {len(written)} files, tile colour #{'%02x%02x%02x' % fill}")


if __name__ == "__main__":
    asked = sys.argv[1:] or list(PRODUCTS)
    unknown = [p for p in asked if p not in PRODUCTS]
    if unknown:
        raise SystemExit(f"unknown product(s): {', '.join(unknown)}; known: {', '.join(PRODUCTS)}")
    main(asked)
