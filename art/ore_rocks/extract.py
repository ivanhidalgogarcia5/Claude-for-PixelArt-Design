"""Cuts ore_rocks_sheet.aseprite into one 32x32 PNG per ore, size and biome.

    python art/ore_rocks/extract.py

Sheet: 64x256, 2 columns (small, large) x 8 rows (ORES order), RGBA, one frame.
Biomes: standard = "Layer"; meadow = "Layer" + "meadow"; desert = "Layer" + "desert".
A biome variant is only written for cells where its overlay layer has pixels.
Needs Pillow. Does not need Aseprite (reads the file format directly).
"""
import os, shutil, struct, zlib
from PIL import Image

HERE = os.path.dirname(os.path.abspath(__file__))
SRC = os.path.join(HERE, "ore_rocks_sheet.aseprite")
CELL = 32
ORES = ["coal", "copper", "amethyst", "gold", "iron", "nickel", "crystal", "silver"]
SIZES = ["small", "large"]
BIOMES = {"standard": [], "meadow": ["meadow"], "desert": ["desert"]}
BASE = "Layer"


def read_layers(path):
    d = open(path, "rb").read()
    _, magic, frames, w, h, depth = struct.unpack_from("<IHHHHH", d, 0)
    if magic != 0xA5E0 or depth != 32 or frames != 1:
        raise SystemExit(f"expected a 1-frame RGBA .aseprite (magic={magic:x} depth={depth} frames={frames})")
    pos = 128
    fbytes, _, old_n, _, _, new_n = struct.unpack_from("<IHHH2sI", d, pos)
    p, names, images = pos + 16, [], {}
    for _ in range(new_n or old_n):
        size, kind = struct.unpack_from("<IH", d, p)
        body = d[p + 6:p + size]
        if kind == 0x2004:  # layer
            n = struct.unpack_from("<H", body, 16)[0]
            names.append(body[18:18 + n].decode())
        elif kind == 0x2005:  # cel
            layer, x, y, _, cel_type = struct.unpack_from("<HhhBH", body, 0)
            if cel_type not in (0, 2):
                raise SystemExit(f"unsupported cel type {cel_type} on layer {layer}")
            cw, ch = struct.unpack_from("<HH", body, 16)
            raw = body[20:] if cel_type == 0 else zlib.decompress(body[20:])
            canvas = Image.new("RGBA", (w, h))
            canvas.paste(Image.frombytes("RGBA", (cw, ch), raw), (x, y))
            images[layer] = canvas
        p += size
    return {names[i]: im for i, im in images.items()}


def main():
    layers = read_layers(SRC)
    for biome, overlays in BIOMES.items():
        out = os.path.join(HERE, biome)
        shutil.rmtree(out, ignore_errors=True)
        os.makedirs(out)
        for row, ore in enumerate(ORES):
            for col, size in enumerate(SIZES):
                box = (col * CELL, row * CELL, (col + 1) * CELL, (row + 1) * CELL)
                if overlays and not any(layers[o].crop(box).getbbox() for o in overlays):
                    print(f"skip {biome}/{ore}_{size}: no {'+'.join(overlays)} pixels")
                    continue
                im = layers[BASE].crop(box)
                for o in overlays:
                    im = Image.alpha_composite(im, layers[o].crop(box))
                im.save(os.path.join(out, f"ore_{ore}_{size}.png"))
    print("done")


if __name__ == "__main__":
    main()
