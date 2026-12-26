#!/usr/bin/env python3
"""Makes Descent's sprite sheet: Graphics/sprites.png and Code/src/sprite_index.ts.

    python3 tools/sprites.py

Every sprite is 16 x 16 pixels. Dungeon tiles are made procedurally, with four
variants of each floor and wall for each of the five depth bands (each band
has its own stone), so a level doesn't look like a grid of copies. Items and
robots are drawn from small pixel templates below, recoloured per item.
The result is the same every run (fixed random seeds), so the sheet only
changes when this file does.
"""
import os, random, math
from PIL import Image

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
T = 16
COLS = 16

sprites = []          # (name, image)


def add(name, img):
    sprites.append((name, img))


def new():
    return Image.new('RGBA', (T, T), (0, 0, 0, 0))


def clamp(v):
    return max(0, min(255, int(round(v))))


def shade(c, f):
    """Lighter (f > 1) or darker (f < 1)."""
    return tuple(clamp(x * f) for x in c[:3]) + (255,)


def mix(a, b, t):
    return tuple(clamp(a[i] * (1 - t) + b[i] * t) for i in range(3)) + (255,)


def jitter(c, rnd, amount):
    d = rnd.uniform(-amount, amount)
    return tuple(clamp(x + d) for x in c[:3]) + (255,)


# ------------------------------------------------------------------ tiles

BANDS = [   # name, floor, wall, accent
    ('upper', (46, 50, 58), (84, 90, 102), (122, 104, 80)),
    ('flooded', (36, 52, 56), (66, 92, 96), (78, 132, 86)),
    ('foundry', (52, 43, 40), (96, 76, 66), (255, 122, 50)),
    ('crypts', (40, 40, 62), (74, 72, 110), (90, 200, 255)),
    ('deep', (30, 28, 34), (62, 56, 70), (210, 52, 66)),
]


def noise_fill(img, base, rnd, amount):
    for x in range(T):
        for y in range(T):
            img.putpixel((x, y), jitter(base, rnd, amount))


def floor(band, v):
    name, base, wall, accent = BANDS[band]
    rnd = random.Random(f'floor-{name}-{v}')
    img = new()
    noise_fill(img, base, rnd, 4)
    dark = shade(base, 0.72)
    light = shade(base, 1.18)
    if v == 0:      # flagstones: four slabs with dark joints
        off = rnd.randint(0, 3)
        for i in range(T):
            img.putpixel(((7 + off) % T, i), dark)
            img.putpixel((i, 7), dark)
        for i in range(T):
            img.putpixel((i, 8), light if i % 3 else base)
    elif v == 1:    # cobbles: rounded stones
        for _ in range(7):
            cx, cy, r = rnd.randint(1, 14), rnd.randint(1, 14), rnd.randint(2, 3)
            col = jitter(shade(base, rnd.uniform(1.0, 1.2)), rnd, 4)
            for x in range(cx - r, cx + r + 1):
                for y in range(cy - r, cy + r + 1):
                    if 0 <= x < T and 0 <= y < T and (x - cx) ** 2 + (y - cy) ** 2 <= r * r:
                        img.putpixel((x, y), col if (x - cx) ** 2 + (y - cy) ** 2 < (r - 0.8) ** 2 else dark)
    elif v == 2:    # cracked
        x, y = rnd.randint(2, 6), 0
        while y < T and 0 <= x < T:
            img.putpixel((x, y), dark)
            if rnd.random() < 0.4 and x + 1 < T:
                img.putpixel((x + 1, y), shade(base, 0.85))
            x += rnd.choice([-1, 0, 1]); y += 1
        for _ in range(4):
            img.putpixel((rnd.randint(0, 15), rnd.randint(0, 15)), light)
    else:           # the band's own floor
        if name == 'upper':        # dirt and pebbles
            for _ in range(14):
                img.putpixel((rnd.randint(0, 15), rnd.randint(0, 15)), mix(base, accent, 0.5))
            for _ in range(3):
                x, y = rnd.randint(1, 14), rnd.randint(1, 14)
                img.putpixel((x, y), light); img.putpixel((x + 1, y), shade(base, 1.3))
        elif name == 'flooded':    # moss in the joints
            for i in range(T):
                img.putpixel((i, 11), dark)
            for _ in range(16):
                img.putpixel((rnd.randint(0, 15), rnd.choice([10, 11, 12, rnd.randint(0, 15)])), mix(base, accent, 0.55))
        elif name == 'foundry':    # a riveted plate
            for i in range(T):
                img.putpixel((i, 0), dark); img.putpixel((0, i), dark)
                img.putpixel((i, 1), light)
            for (x, y) in [(3, 4), (12, 4), (3, 12), (12, 12)]:
                img.putpixel((x, y), shade(base, 1.45)); img.putpixel((x + 1, y + 1), dark)
        elif name == 'crypts':     # a circuit trace
            col = mix(base, accent, 0.35)
            y = rnd.randint(4, 11)
            for x in range(0, 9):
                img.putpixel((x, y), col)
            for yy in range(y, T):
                img.putpixel((8, yy), col)
            img.putpixel((8, y), mix(base, accent, 0.6))
            img.putpixel((3, y - 1), col); img.putpixel((3, y - 2), mix(base, accent, 0.6))
        else:                      # obsidian with a red vein
            x = rnd.randint(0, 15)
            for y in range(T):
                img.putpixel((x % T, y), mix(base, accent, 0.4 if y % 3 else 0.6))
                x += rnd.choice([0, 1, 1])
    return img


def wall(band, v):
    name, floorc, base, accent = BANDS[band]
    rnd = random.Random(f'wall-{name}-{v}')
    img = new()
    noise_fill(img, base, rnd, 5)
    mortar = shade(base, 0.6)
    hi = shade(base, 1.22)
    if v in (0, 2):     # bricks, 4 rows; v2 cracked and chipped
        for row in range(4):
            y0 = row * 4
            off = 0 if row % 2 == 0 else 4
            for x in range(T):
                img.putpixel((x, y0 + 3), mortar)
                img.putpixel((x, y0), hi if (x + off) % 8 not in (0,) else mortar)
            for x in range(off, T + 8, 8):
                for y in range(y0, y0 + 3):
                    if 0 <= x % 24 < T and x < T:
                        img.putpixel((x, y), mortar)
            for x in range(T):     # brick tones differ
                pass
        if v == 2:
            x = rnd.randint(4, 11)
            for y in range(2, 14):
                img.putpixel((x, y), shade(base, 0.45))
                x += rnd.choice([-1, 0, 1]); x = max(0, min(15, x))
            for _ in range(3):
                cx, cy = rnd.randint(1, 14), rnd.randint(1, 14)
                img.putpixel((cx, cy), shade(base, 0.5))
    elif v == 1:        # big blocks
        for x in range(T):
            img.putpixel((x, 7), mortar); img.putpixel((x, 15), mortar)
            img.putpixel((x, 0), hi); img.putpixel((x, 8), hi)
        for y in range(0, 7):
            img.putpixel((10, y), mortar)
        for y in range(8, 15):
            img.putpixel((4, y), mortar)
    else:               # the band's own wall
        for row in range(4):
            y0 = row * 4
            for x in range(T):
                img.putpixel((x, y0 + 3), mortar)
            off = 0 if row % 2 == 0 else 4
            for x in range(off, T, 8):
                for y in range(y0, y0 + 3):
                    img.putpixel((x, y), mortar)
        if name == 'upper':        # rough rock breaking through the bricks, with ore flecks
            cx, cy = rnd.choice([7, 8]), rnd.choice([7, 8])
            for x in range(T):
                for y in range(T):
                    d = math.hypot((x - cx) * 0.9, y - cy) + rnd.uniform(-0.8, 0.8)
                    if d < 4.8:
                        img.putpixel((x, y), jitter(mix(shade(base, 0.8 if d > 3.9 else 1.0), (120, 100, 78), 0.45), rnd, 7))
                    elif d < 5.5:
                        img.putpixel((x, y), mortar)
            for _ in range(5):
                x, y = cx + rnd.randint(-3, 3), cy + rnd.randint(-3, 3)
                img.putpixel((x, y), (214, 172, 96, 255))
                if rnd.random() < 0.5 and x + 1 < T:
                    img.putpixel((x + 1, y), (150, 116, 64, 255))
        elif name == 'flooded':    # moss and drips
            for _ in range(22):
                x = rnd.randint(0, 15); y = rnd.choice([0, 1, 2, 3, 4, rnd.randint(0, 15)])
                img.putpixel((x, y), mix(base, accent, rnd.uniform(0.5, 0.8)))
            for x in (3, 11):
                for y in range(5, 5 + rnd.randint(3, 8)):
                    img.putpixel((x, y), (90, 150, 170, 255))
        elif name == 'foundry':    # glowing seams
            for x in range(T):
                if rnd.random() < 0.7:
                    img.putpixel((x, 7), mix(accent, (255, 210, 120), rnd.uniform(0, 0.5)))
            for _ in range(5):
                img.putpixel((rnd.randint(0, 15), rnd.randint(0, 15)), shade(base, 0.5))
        elif name == 'crypts':     # data lights
            for (x, y) in [(2, 1), (6, 5), (13, 9), (9, 13), (4, 9)]:
                img.putpixel((x, y), accent if rnd.random() < 0.6 else (120, 255, 160, 255))
        else:                      # red veins
            x = rnd.randint(0, 15)
            for y in range(T):
                img.putpixel((x % T, y), mix(base, accent, 0.65))
                x += rnd.choice([-1, 0, 1])
    return img


def water(v):
    rnd = random.Random(f'water-{v}')
    img = new()
    noise_fill(img, (30, 64, 104), rnd, 4)
    for k in range(3):
        y = 3 + k * 5 + (v + k) % 3 - 1
        x0 = (v * 5 + k * 7) % 12
        for i in range(5):
            x = (x0 + i) % T
            yy = y + (0 if i in (0, 4) else -1 if i == 2 else 0)
            img.putpixel((x, yy), (86, 146, 210, 255))
        img.putpixel(((x0 + 2) % T, y - 1), (150, 200, 240, 255))
    return img


def vent(v):
    img = new()
    noise_fill(img, (58, 34, 26), random.Random(f'vent-{v}'), 3)
    for i in range(T):
        img.putpixel((i, 0), (34, 20, 16, 255)); img.putpixel((i, 15), (34, 20, 16, 255))
        img.putpixel((0, i), (34, 20, 16, 255)); img.putpixel((15, i), (34, 20, 16, 255))
    for k in range(4):
        y = 3 + k * 3
        for x in range(2, 14):
            glow = (255, 122 + (x * 7 + k * 13 + v * 20) % 60, 60, 255)
            img.putpixel((x, y), glow)
            img.putpixel((x, y + 1), (90, 40, 22, 255))
    return img


def pad(charged):
    img = new()
    noise_fill(img, (24, 52, 34), random.Random(f'pad-{charged}'), 3)
    rim = (76, 196, 113, 255) if charged else (58, 74, 63, 255)
    for i in range(1, 15):
        for (x, y) in [(i, 1), (i, 14), (1, i), (14, i)]:
            img.putpixel((x, y), rim)
    bolt = [(8, 3), (7, 4), (7, 5), (6, 6), (6, 7), (7, 7), (8, 7), (9, 7), (9, 8), (8, 9), (8, 10), (7, 11), (7, 12)]
    for (x, y) in bolt:
        img.putpixel((x, y), (255, 236, 120, 255) if charged else (80, 92, 84, 255))
    return img


def landing(v):
    img = floor(0, 1 if v else 0)
    ring = (143, 184, 255, 255)
    for x in range(T):
        for y in range(T):
            d = math.hypot(x - 7.5, y - 7.5)
            if v == 0 and 5.6 <= d <= 7.0:
                img.putpixel((x, y), ring if d < 6.4 else shade(ring, 0.6))
            if v == 1 and (x in (1, 14) or y in (1, 14)) and 1 <= x <= 14 and 1 <= y <= 14:
                img.putpixel((x, y), shade(ring, 0.8))
    arrow(img, -1, ring)
    return img


def shaft(v):
    img = new()
    for x in range(T):
        for y in range(T):
            d = math.hypot(x - 7.5, y - 7.5)
            if v == 0:
                img.putpixel((x, y), (8, 8, 10, 255) if d < 6.5 else (70, 60, 40, 255) if d < 7.6 else (46, 50, 58, 255))
            else:
                edge = x in (0, 15) or y in (0, 15)
                stripe = (x + y) % 4 < 2
                img.putpixel((x, y), ((255, 207, 90, 255) if stripe else (30, 30, 30, 255)) if edge else (10, 10, 12, 255))
    arrow(img, 1, (255, 207, 90, 255))
    return img


def arrow(img, d, col):
    """A pixel arrow, pointing up (-1) or down (1)."""
    rows = ['...##...', '..####..', '.######.', '########', '..####..', '..####..', '..####..', '..####..']
    if d > 0:
        rows = rows[::-1]
    for j, row in enumerate(rows):
        for i, ch in enumerate(row):
            if ch == '#':
                img.putpixel((4 + i, 4 + j), col)


def station(v):
    img = new()
    core = (60, 200, 230, 255)
    for x in range(T):
        for y in range(T):
            d = abs(x - 7.5) + abs(y - 7.5)
            if v == 0:
                if d <= 7:
                    img.putpixel((x, y), core if d <= 5 else shade(core, 0.55))
                if d <= 2.5:
                    img.putpixel((x, y), (210, 250, 255, 255))
            else:
                if 2 <= x <= 13 and 2 <= y <= 13:
                    img.putpixel((x, y), (36, 60, 70, 255) if (x in (2, 13) or y in (2, 13)) else (22, 36, 44, 255))
                if d <= 4.5:
                    img.putpixel((x, y), core if d > 1.5 else (210, 250, 255, 255))
    return img


def shop(v):
    img = new()
    green = (127, 224, 192, 255)
    for x in range(1, 15):
        for y in range(1, 15):
            img.putpixel((x, y), (29, 74, 61, 255) if 2 <= x <= 13 and 2 <= y <= 13 else (18, 46, 38, 255))
    if v == 1:   # an awning
        for x in range(1, 15):
            for y in range(1, 4):
                img.putpixel((x, y), (230, 230, 220, 255) if (x // 2) % 2 else (200, 70, 60, 255))
    glyph = ['..#..', '.####', '#.#..', '.###.', '..#.#', '####.', '..#..']
    for j, row in enumerate(glyph):
        for i, ch in enumerate(row):
            if ch == '#':
                img.putpixel((6 + i, 5 + j + (1 if v else 0) - 1), green)
    return img


def door(v, across, locked=False):
    img = new()
    if locked:
        body, dark, trim = (192, 57, 43, 255), (120, 30, 24, 255), (255, 211, 77, 255)
    elif v == 0:
        body, dark, trim = (154, 107, 60, 255), (96, 66, 38, 255), (60, 44, 30, 255)
    else:
        body, dark, trim = (120, 128, 140, 255), (72, 78, 88, 255), (160, 168, 180, 255)
    for i in range(1, 15):
        for k in range(5, 11):
            x, y = (k, i) if across else (i, k)
            img.putpixel((x, y), dark if k in (5, 10) else body)
    for i in (3, 8, 12):   # planks or bands
        for k in range(6, 10):
            x, y = (k, i) if across else (i, k)
            img.putpixel((x, y), trim if v and not locked else dark)
    if locked:
        img.putpixel((7, 7), trim); img.putpixel((8, 7), trim); img.putpixel((7, 8), (20, 20, 20, 255)); img.putpixel((8, 8), (20, 20, 20, 255))
    else:
        kx, ky = (8, 9) if across else (9, 8)
        img.putpixel((kx, ky), (230, 200, 90, 255))
    return img


# ------------------------------------------------------------------ templates
# '.' is transparent; 'o' the outline; a (light), b (mid), c (dark) the item's
# colours; w white; k black; others per template.

def template(rows, pal):
    img = new()
    h = len(rows); oy = (T - h) // 2
    for j, row in enumerate(rows):
        ox = (T - len(row)) // 2
        for i, ch in enumerate(row):
            if ch in pal:
                img.putpixel((ox + i, oy + j), pal[ch])
    return img


def palette(main, outline=(16, 16, 20)):
    main = main + (255,) if len(main) == 3 else main
    return {'o': outline + (255,), 'a': shade(main, 1.35), 'b': main, 'c': shade(main, 0.65), 'w': (255, 255, 255, 255), 'k': (20, 20, 24, 255)}


GEM = ['...oooo...', '..oawabo..', '.oaabbbco.', 'oaabbbbcco', '.obbbbcco.', '..obbcco..', '...obco...', '....oo....']
SHARD = ['....oo....', '...oao....', '..oabbo...', '..oabbco..', '.oabbbco..', '.obbbbcco.', 'oabbbcccco', 'oooooooooo']
COIN = ['..oooooo..', '.oaaaaabo.', 'oaabbbbbco', 'oabbccbbco', 'oabbccbbco', 'oabbbbbbco', '.obbbbbco.', '..oooooo..']
NECKLACE = ['oo......oo', 'o.o....o.o', '.o.o..o.o.', '..o.oo.o..', '...owwo...', '...wwww...', '....ww....']
SKULL = ['..oooooo..', '.oaaaaaao.', 'oaaaaaaabo', 'oakkaakkbo', 'oakkaakkbo', 'oaaabbaabo', '.oaaaaabo.', '..oakakbo.', '...ooooo..']
CROWN = ['o..o..o..o', 'oaoaoaoaoo', 'oaaaaaaaao', 'oarbbgbbco', 'oaaaaaaaco', 'oooooooooo']
STATUE = ['...ooo....', '..oaao....', '..oaao....', '.oaaabo...', 'oaobbbo...', '...obbo...', '..obbbco..', '..obcbco..', '.oooooooo.', '.occcccco.']
CORE = ['.o.o.o.o..', 'oooooooooo', '.oaaaaabo.', 'ooawwwaboo', '.oawkwabo.', 'ooawwwaboo', '.obbbbbbo.', 'oooooooooo', '.o.o.o.o..']
EGG = ['...oooo...', '..oaaabo..', '.oaabbbbo.', '.oabcbbbo.', 'oabbbbcbbo', 'oabbbbbbco', 'oabcbbbbco', '.obbbbbco.', '..oooooo..']
BOOK = ['oooooooooo', 'owbbbbbbbo', 'owbaaaabbo', 'owbbbbbbbo', 'owbaaaabbo', 'owbbbbbbbo', 'owccccccco', 'oooooooooo']
BAR = ['...oooooo.', '..oaaaaabo', '.oaaaaabco', 'oooooooobo', 'obbbbbbbco', 'occcccccco', 'oooooooooo']
HEART = ['.oo...oo..', 'oaao.oabo.', 'oaabobbbco', 'oabbbbbbco', '.obbbbbco.', '..obbbco..', '...obco...', '....oo....']
SCRAP = ['....oo....', '..ooaoo...', '.oabbbo.o.', 'oabocbooao', '.obo.obbco', '..oo..oco.', '......oo..']
PISTOL = ['..........', 'oooooooooo', 'oaaaaaaabo', 'obbbbbbbco', 'oobcoooooo', '.obco.....', '.obco.....', '.oooo.....']
RIFLE = ['oooooooooooooo', 'oaaaaaaaaaaabo', 'oobbbbbbbbbbco', '.oobcoooooooo.', '.obco.........', '.oooo.........']
CANNON = ['...ooooooo', '.ooaaaaaaa', 'oaabbbbbbo', 'oabbbbbbco', 'oabbcccoco', '.ooocbcoo.', '...occo...', '...oooo...']
SHIELD = ['oooooooooo', 'oaaaaaaabo', 'oaabbbbbco', 'oabbwwbbco', 'oabbwwbbco', '.obbbbbco.', '..obbbco..', '...oooo...']
ARMOR = ['.oo....oo.', 'oaao..obbo', 'oaaooooboo', 'oaabbbbbco', '.oabbbbco.', '.oabbbbco.', '.oabbbbco.', '.oooooooo.']
SCANNER = ['..oooooo..', '.oaaaaabo.', 'oabbbbbbco', '.oobbbcoo.', '...oaoo...', '...oaw....', '..oobboo..', '.oooooooo.']
BATTERY = ['...oooo...', '..oaaaao..', '.oaaaaabo.', '.obbbbbco.', '.obwwbbco.', '.obbwwbco.', '.obbbbbco.', '.occcccco.', '.oooooooo.']
MEDKIT = ['...oooo...', '..o....o..', 'oooooooooo', 'owwwrrwwwo', 'owwrrrrwwo', 'owwwrrwwwo', 'owwwwwwwwo', 'oooooooooo']
KEYCARD = ['oooooooooo', 'oaaaaaaabo', 'oayyaaaabo', 'oayyaaaabo', 'oaaaaaaabo', 'okkkkkkkko', 'oooooooooo']
MINE = ['....r.....', '...oooo...', '..oaabbo..', '.oabbbbco.', '.obbrrbco.', '.obbbbbco.', '..obbbco..', '...oooo...']
BOX = ['oooooooooo', 'oaaaaaaabo', 'oakkkkkkbo', 'oakkkkkkbo', 'oakkkkkkbo', 'oakkkkkkbo', 'obbbbbbbco', 'oooooooooo']
ROBOTS = [
    ['....w.....', '....o.....', '..oooooo..', '.obbbbbbo.', '.obwkbwko.', '.obbbbbbo.', 'ooooooooo.', 'oaaaaaaabo', 'oabbbbbbbo', 'oooooooooo', '.okkokko..', '.oooooooo.'],
    ['...oooo...', '..oaaabo..', '.oawkwkbo.', '.oaaaaabo.', '..oooooo..', '.oaaaaabo.', 'ooabbbbcoo', 'o.obbbbo.o', '..obbbbo..', '..oo..oo..', '.ooo..ooo.'],
    ['.o......o.', '..o....o..', '..oooooo..', '.oaaaaaao.', 'oawwaawwbo', 'oakwaakwbo', 'oaaaaaaabo', '.obbbbbbo.', 'oobbbbbboo', 'o.oooooo.o', 'o.o....o.o'],
    ['..oooooo..', '.oaaaaabo.', 'oabbwwbbco', 'oabwkkwbco', 'oabbwwbbco', '.obbbbbco.', 'o.oooooo.o', '.o.o..o.o.', 'o..o..o..o'],
]
WRECK = ['..........', '..o...oo..', '.oco.occo.', 'occcoccco.', '.oocccoco.', 'occocccooo', 'oocccocco.', '.oooooooo.']


def main():
    for b in range(len(BANDS)):
        for v in range(4):
            add(f'floor-{b}-{v}', floor(b, v))
    for b in range(len(BANDS)):
        for v in range(4):
            add(f'wall-{b}-{v}', wall(b, v))
    for v in range(3):
        add(f'water-{v}', water(v))
    for v in range(2):
        add(f'vent-{v}', vent(v))
    add('pad-on', pad(True)); add('pad-off', pad(False))
    for v in range(2):
        add(f'landing-{v}', landing(v)); add(f'shaft-{v}', shaft(v))
        add(f'station-{v}', station(v)); add(f'shop-{v}', shop(v))
        add(f'door-{v}-across', door(v, True)); add(f'door-{v}-along', door(v, False))
    add('locked-across', door(0, True, True)); add('locked-along', door(0, False, True))

    gold, silver, bronze = (233, 192, 60), (190, 198, 210), (196, 128, 70)
    items = {
        'Ancient Coin': (COIN, gold), 'Pearl Necklace': (NECKLACE, (230, 230, 240)), 'Ruby': (GEM, (220, 40, 60)),
        'Meteorite Shard': (SHARD, (120, 110, 140)), 'Crystal Skull': (SKULL, (170, 220, 250)), 'Jeweled Crown': (CROWN, gold),
        'Golden Statue': (STATUE, gold), 'Ancient AI Core': (CORE, (70, 200, 160)), 'Dragon Egg': (EGG, (110, 180, 80)),
        'Drowned Ledger': (BOOK, (60, 110, 120)), 'Sunken Bullion': (BAR, gold), 'Forge Seal': (COIN, bronze),
        'Molten Heart': (HEART, (255, 110, 40)), 'Memory Crystal': (GEM, (90, 200, 255)), 'Sealed Archive': (BOOK, (120, 90, 170)),
        'Scrap': (SCRAP, (130, 120, 110)), 'Warden Core': (CORE, (240, 90, 60)),
        'Scanner': (SCANNER, silver), 'Long-range Scanner': (SCANNER, (90, 170, 230)), 'Deep Scanner': (SCANNER, (160, 100, 230)),
        'Blaster': (PISTOL, (90, 130, 200)), 'Ion Gun': (PISTOL, (80, 200, 220)), 'Railgun': (RIFLE, silver),
        'Plasma Lance': (RIFLE, (230, 90, 200)), 'Arc Welder': (PISTOL, (240, 180, 50)), 'Pulse Cannon': (CANNON, (200, 90, 70)),
        'Thermal Shield': (SHIELD, (230, 100, 50)), 'Kinetic Shield': (SHIELD, (120, 140, 170)), 'EM Shield': (SHIELD, (230, 210, 70)),
        'Armor': (ARMOR, silver), 'Heavy Plating': (ARMOR, (110, 116, 128)), 'Reactive Armor': (ARMOR, (90, 170, 120)),
        'Insulated Hull': (ARMOR, (200, 170, 90)),
        'Battery Cell': (BATTERY, (80, 200, 110)), 'Capacitor': (BATTERY, (70, 140, 230)), 'Repair Kit': (MEDKIT, (230, 230, 230)),
        'Keycard': (KEYCARD, (90, 140, 230)), 'Mine': (MINE, (110, 116, 120)),
    }
    for name, (rows, col) in items.items():
        pal = palette(col)
        pal.update({'r': (220, 50, 50, 255), 'g': (60, 200, 90, 255), 'y': (240, 210, 70, 255)})
        add('item-' + name, template(rows, pal))
    # The other devices: a box with its own emblem.
    emblems = {
        'Sensor': ['.www.', 'wkkkw', 'wkbkw', '.www.'], 'Cargo Rack': ['wwwww', 'w.w.w', 'wwwww', 'w...w'],
        'Servo Pack': ['.w.w.', 'wwwww', '.www.', 'ww.ww'], 'Muffler': ['w...w', '.w.w.', '..w..', '.w.w.'],
        'Analyzer': ['wwww.', 'w..w.', 'wwwww', '...ww'], 'Decoy': ['.www.', 'wkwkw', 'wwwww', '.w.w.'],
        'Sonar': ['w...w', 'w.w.w', 'w.w.w', 'w...w'], 'EMP Charge': ['..ww.', '.ww..', 'wwww.', '..ww.'],
        'Cargo Beacon': ['..w..', '.www.', 'wwwww', '..w..'], 'Grapple': ['w.w.w', 'wwwww', '..w..', '..w..'],
    }
    colours = [(90, 140, 200), (200, 120, 70), (120, 180, 90), (170, 110, 200), (200, 180, 80)]
    for i, (name, mark) in enumerate(emblems.items()):
        pal = palette(colours[i % len(colours)])
        img = template(BOX, pal)
        for j, row in enumerate(mark):
            for k, ch in enumerate(row):
                if ch != '.':
                    img.putpixel((5 + k + 1, 6 + j), pal[ch])
        add('item-' + name, img)
    unknown = template(BOX, palette((150, 110, 230)))
    for (x, y) in [(7, 6), (8, 6), (9, 7), (8, 8), (8, 9)]:
        unknown.putpixel((x, y), (255, 255, 255, 255))
    add('item-Unknown Device', unknown)
    # Robots: grey, tinted to each robot's colour on the map.
    for v, rows in enumerate(ROBOTS):
        add(f'robot-{v}', template(rows, palette((200, 200, 200))))
    add('robot-wreck', template(WRECK, palette((90, 90, 90))))

    rows = (len(sprites) + COLS - 1) // COLS
    sheet = Image.new('RGBA', (COLS * T, rows * T), (0, 0, 0, 0))
    index = {}
    for i, (name, img) in enumerate(sprites):
        x, y = (i % COLS) * T, (i // COLS) * T
        sheet.paste(img, (x, y))
        index[name] = (x, y)
    os.makedirs(os.path.join(ROOT, 'Graphics'), exist_ok=True)
    sheet.save(os.path.join(ROOT, 'Graphics', 'sprites.png'))
    big = sheet.resize((sheet.width * 4, sheet.height * 4), Image.NEAREST)
    big.save(os.path.join(ROOT, 'Graphics', 'sprites-preview.png'))
    with open(os.path.join(ROOT, 'Code', 'src', 'sprite_index.ts'), 'w') as f:
        f.write('// Made by tools/sprites.py with Graphics/sprites.png: where each 16 x 16 sprite is on the sheet.\n')
        f.write('const SPRITE_INDEX: { [name: string]: [number, number] } = {\n')
        for name, (x, y) in index.items():
            f.write(f"    {name!r}: [{x}, {y}],\n".replace("'", '"'))
        f.write('};\n')
    print(f'{len(sprites)} sprites, sheet {sheet.width} x {sheet.height}')


main()
