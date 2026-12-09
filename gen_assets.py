#!/usr/bin/env python3
"""IRON SAILS — art generation + chroma key -> transparent webp.

사용: python3 gen_assets.py [name ...]   (인자 없으면 전부)
각 항목은 assets_raw/{name}.png 로 생성하고 assets/{name}.webp 로 변환한다.
이미 있으면 건너뛴다.
"""
import os, subprocess, sys, json

ROOT = os.path.dirname(os.path.abspath(__file__))
RAW = os.path.join(ROOT, "assets_raw")
OUT = os.path.join(ROOT, "assets")
os.makedirs(RAW, exist_ok=True)
os.makedirs(OUT, exist_ok=True)

PIX = ("16-bit pixel art game sprite, chunky crisp pixels, clean 1px dark outline, "
       "limited warm palette of ink navy, teal, cream white, gold and rust, ")

SHIP_BG = (" seen from directly above (top-down bird's eye view), bow pointing RIGHT, "
           "isolated and centered on solid pure magenta #FF00FF background, no shadow, no text, no watermark")

A = {
    "ship_sloop": PIX + "a small pirate sloop warship with one white sail and a short wooden hull" + SHIP_BG,
    "ship_brig": PIX + "a medium pirate brigantine warship with two white sails, longer wooden hull and side cannon ports" + SHIP_BG,
    "ship_galleon": PIX + "a huge ornate pirate galleon warship with three white sails, golden trim, dark hardwood hull and many cannon ports" + SHIP_BG,
    "escort": PIX + "a tiny friendly escort sloop with small sky-blue and cream sails and a brass lantern at the bow" + SHIP_BG,
    "e_sloop": PIX + "a ragged pirate enemy sloop with torn dark-red sails, barnacled hull and a skull flag" + SHIP_BG,
    "e_ram": PIX + "a fast little enemy ramming boat with an iron spike ram at the bow, low black hull and a red pennant" + SHIP_BG,
    "e_barge": PIX + "a squat enemy bomb barge carrying a big black mortar barrel on deck, patched brown hull and tattered sail" + SHIP_BG,
    "e_fire": PIX + "a menacing enemy fireship loaded with burning oil barrels, orange flames and smoke on deck, charred hull" + SHIP_BG,
    "e_iron": PIX + "a heavy enemy ironclad warship plated in riveted dark iron, low smokestack with smoke, no sail" + SHIP_BG,
    "e_galleon": PIX + "an enemy mortar galleon with three ragged crimson sails and a huge rear mortar, scarred hull" + SHIP_BG,
    "boss_kraken": PIX + "a colossal deep-sea kraken seen from above: huge dark purple head with glowing yellow eyes and long teal tentacles spreading out, spiked suckers" + SHIP_BG,
    "boss_volcano": PIX + "a monstrous enemy flagship: an iron-plated volcano warship with glowing lava cracks, black smoke, molten cannon mouths and a skull figurehead" + SHIP_BG,
    "boss_ghost": PIX + "a ghostly haunted galleon warship, translucent cyan-green sails and glowing spectral hull ribs, floating ribs and blue soul fire" + SHIP_BG,
    "chest": PIX + "a wooden treasure chest with gold coins spilling out, brass lock, seen from above" +
             " isolated and centered on solid pure magenta #FF00FF background, no shadow, no text",
    "rock": PIX + "a single smooth dark basalt rock spire seen from above, flat top, subtle moss and one small white foam curl on one side, compact silhouette" +
            " isolated and centered on solid pure magenta #FF00FF background, no shadow, no text",
    "ice": PIX + "a floating jagged ice floe chunk with pale blue crystal facets, seen from above" +
           " isolated and centered on solid pure magenta #FF00FF background, no shadow, no text",
    "cap_jack": PIX + "character portrait bust of a grinning pirate captain with a tricorn hat, red coat, eyepatch and cutlass over his shoulder, facing the viewer" +
                " isolated on solid pure magenta #FF00FF background, no text",
    "cap_lina": PIX + "character portrait bust of a stern storm-sailor woman captain with short silver hair, teal coat and a harpoon over her shoulder, facing the viewer" +
                " isolated on solid pure magenta #FF00FF background, no text",
    "cap_bram": PIX + "character portrait bust of a burly ironclad admiral with a white beard, black iron breastplate and a huge hammer, facing the viewer" +
                " isolated on solid pure magenta #FF00FF background, no text",
    "title": ("16-bit pixel art key art, wide 16:9 game title illustration: a heroic pirate warship with white sails firing a full broadside, "
              "explosions and water spouts on a turquoise sunset sea, giant kraken tentacles rising behind, distant volcanic island, "
              "chunky pixels, ink navy and gold and teal palette, dramatic but readable, no text, no letters"),
}


ICONS = {
    "ic_cannon": "a small brass ship cannon barrel with wooden wheels, side view, pointing right",
    "ic_swivel": "a brass swivel gun on a wooden pivot post, side view, muzzle up",
    "ic_harpoon": "an iron harpoon spear with a rope coil and a small lightning spark",
    "ic_mortar": "a short wide black mortar cannon pointing up with a lit fuse and a round shell",
    "ic_flame": "a bright orange flame burst over a small wooden nozzle",
    "ic_escort": "a tiny friendly sloop ship with white sail and a brass lantern, side-top view",
    "ic_powder": "a wooden gunpowder barrel with an iron band and a fuse",
    "ic_gunner": "a brass stopwatch with a powder scoop crossed behind it",
    "ic_sail": "a curved white canvas sail on a wooden mast with rope rigging",
    "ic_oak": "a thick wooden plank shield with iron rivets",
    "ic_magnet": "a red horseshoe magnet with gold sparkle",
    "ic_ramplate": "a steel armor wedge with rivets and a golden ram spike",
    "ic_coin": "a small pile of gold coins",
    "ic_level": "a golden ship wheel emblem",
    # v1.4.0 해적 보물 8종 아이콘
    "ic_ghostcrew": "a small ghostly sailor spirit with a glowing lantern and a spectral cutlass",
    "ic_ricochet": "a round iron cannonball bouncing off a wooden plank with a curved white trail",
    "ic_boltchain": "an iron harpoon spear wrapped in a chain of blue lightning bolts",
    "ic_goldbullet": "a single shining golden cannonball with small sparkles",
    "ic_steelram": "an armored steel ship bow ram with rivets and a golden spike",
    "ic_flametrail": "a trail of orange fire burning across blue water",
    "ic_kegmaster": "a wooden gunpowder keg with a lit fuse and a small skull mark",
    "ic_windward": "a brass compass seal with swirling turquoise wind lines",
    # v1.4.0 바다 기믹 3종
    "ic_current": "bright turquoise wind current wave with three chevron arrows",
    "ic_mine": "a spiked floating sea mine with a red blinking light, dark iron",
    "ic_drift": "a small wooden supply chest floating on a rope buoy with a lantern",
}
for k, v in ICONS.items():
    A[k] = PIX + v + " isolated and centered on solid pure magenta #FF00FF background, no shadow, no text"
def gen(names):
    for n in names:
        raw = os.path.join(RAW, n + ".png")
        if os.path.exists(raw):
            print("skip", n)
            continue
        print("gen", n, flush=True)
        p = subprocess.run(["images", A[n], "--out", "work/iron-sails/assets_raw/%s.png" % n],
                           cwd="/workspace", capture_output=True, text=True)
        if p.returncode != 0:
            print("FAIL", n, p.stdout[-300:], p.stderr[-300:], flush=True)
        else:
            print("ok", n, flush=True)


def key(name, maxw, pad=6):
    from PIL import Image
    src = os.path.join(RAW, name + ".png")
    if not os.path.exists(src):
        return False
    im = Image.open(src).convert("RGBA")
    w, h = im.size
    px = im.load()
    # flood fill from borders: anything close to pure magenta becomes transparent
    def isbg(c):
        r, g, b, a = c
        return r > 150 and b > 150 and g < 110 and abs(r - b) < 90
    seen = bytearray(w * h)
    stack = []
    for x in range(w):
        stack.append((x, 0)); stack.append((x, h - 1))
    for y in range(h):
        stack.append((0, y)); stack.append((w - 1, y))
    while stack:
        x, y = stack.pop()
        if x < 0 or y < 0 or x >= w or y >= h:
            continue
        i = y * w + x
        if seen[i]:
            continue
        seen[i] = 1
        if not isbg(px[x, y]):
            continue
        px[x, y] = (0, 0, 0, 0)
        stack.extend(((x + 1, y), (x - 1, y), (x, y + 1), (x, y - 1)))
    # despill near edges
    for y in range(h):
        for x in range(w):
            r, g, b, a = px[x, y]
            if a and r > 120 and b > 120 and g < 110:
                m = max(r, b)
                px[x, y] = (min(r, g + 60), min(g, m - 40), min(b, g + 60), a)
    bbox = im.getbbox()
    if bbox:
        im = im.crop(bbox)
    w, h = im.size
    if w > maxw:
        im = im.resize((maxw, max(1, round(h * maxw / w))), Image.LANCZOS)
    out = os.path.join(OUT, name + ".webp")
    im.save(out, "WEBP", quality=88, method=6)
    print("key", name, im.size, os.path.getsize(out) // 1024, "KB")
    return True


SIZES = {  # 이름: 목표 최대 폭
    "ship_sloop": 220, "ship_brig": 280, "ship_galleon": 380, "escort": 150,
    # v1.4.0 장비 장착 스프라이트 · 기믹 · 이펙트
    "turret_swivel": 128, "turret_gatling": 128, "mortar_deck": 128, "cannon_port": 96, "cannon_barrel": 96,
    "flame_nozzle": 128, "flame_nozzle_evo": 128, "ram_steel": 128, "ram_gold": 128,
    "pennant": 96, "drift_chest": 128,
    "fx_spout": 192, "fx_muzzle": 160, "fx_hit": 128, "fx_boom": 192, "fx_flame": 220,
    "e_sloop": 200, "e_ram": 150, "e_barge": 220, "e_fire": 200, "e_iron": 260, "e_galleon": 300,
    "boss_kraken": 460, "boss_volcano": 420, "boss_ghost": 460,
    "chest": 96, "rock": 200, "ice": 200,
    "cap_jack": 220, "cap_lina": 220, "cap_bram": 220, "title": 1280,
}

SIZES.update({k: 128 for k in ICONS})
SIZES.update({k: 128 for k in ("ic_ghostcrew", "ic_ricochet", "ic_boltchain", "ic_goldbullet",
                               "ic_steelram", "ic_flametrail", "ic_kegmaster", "ic_windward",
                               "ic_current", "ic_mine", "ic_drift")})

if __name__ == "__main__":
    names = sys.argv[1:] or list(A.keys())
    gen([n for n in names if n in A and n != "title"])
    for n in names:
        if n in SIZES:
            key(n, SIZES[n])
