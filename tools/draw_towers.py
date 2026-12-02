"""Generate the matched top-down tower atlases. Requires Node.js and Pillow."""
import hashlib
import json
import math
import random
import subprocess
from pathlib import Path

from PIL import Image, ImageDraw

ROOT = Path(__file__).resolve().parents[1]
SIZE, GRID, SCALE = 80, 9, 4
FRAME = 160
MID = SIZE / 2
COLORS = {
    "arrow": (160, 203, 111), "bow": (153, 216, 119), "frost": (105, 197, 250),
    "cannon": (245, 174, 95), "lightning": (183, 143, 255), "flame": (251, 100, 69),
}


def tint(color, factor):
    return tuple(min(255, round(value * factor)) for value in color)


def ring(count, radius, phase=-math.pi / 2, x=MID, y=MID):
    return [(x + radius * math.cos(phase + i * math.tau / count),
             y + radius * math.sin(phase + i * math.tau / count)) for i in range(count)]


class Layer:
    def __init__(self):
        self.image = Image.new("RGBA", (SIZE * SCALE, SIZE * SCALE))
        self.draw = ImageDraw.Draw(self.image)

    def poly(self, points, fill, outline=None):
        self.draw.polygon([(round(x * SCALE), round(y * SCALE)) for x, y in points],
                          fill=fill, outline=outline, width=SCALE)

    def circle(self, x, y, radius, fill, outline=None):
        rect = ((x-radius)*SCALE, (y-radius)*SCALE, (x+radius)*SCALE, (y+radius)*SCALE)
        self.draw.ellipse(rect, fill=fill, outline=outline, width=SCALE)

    def line(self, points, fill, width=1):
        self.draw.line([(x*SCALE, y*SCALE) for x, y in points], fill=fill,
                       width=round(width*SCALE), joint="curve")

    def plate(self, points, color):
        self.poly([(x, y+2) for x, y in points], tint(color, .39), (20, 24, 23))
        self.poly(points, color, tint(color, .66))
        center = tuple(sum(point[i] for point in points)/len(points) for i in (0, 1))
        for index, (x, y) in enumerate(points):
            after = points[(index+1)%len(points)]
            factor = 1.20 if (y+after[1])/2<center[1] else .91
            self.poly([center, (x,y), after], tint(color, factor))
        self.line([points[-1], *points[:2]], tint(color, 1.55), 1.25)

    def encoded(self):
        return self.image.resize((FRAME, FRAME), Image.Resampling.LANCZOS)


def foundation(layer, tier, primary, secondary, rng):
    gold = (187, 147, 85)
    stone = tuple(round(a*.33+b*.67) for a,b in zip(primary,(117,125,133)))
    radius = 21 + 1.8*tier
    corners = 4 if tier == 1 else 6 if tier < 4 else 8
    phase = (math.pi/4 if corners in (4, 8) else 0) + rng.choice([0, math.pi/corners])
    layer.circle(41, 43, radius+4, (12, 15, 14, 115))
    layer.plate(ring(corners, radius+2, phase), stone)
    layer.plate(ring(corners, radius-2, phase), tint(stone, 1.29))
    layer.poly(ring(corners, radius-5, phase), tint(stone, .65), gold)
    for n, (x, y) in enumerate(ring(2*tier+2, radius-2.5, phase)):
        light = primary if n % 2 == 0 else secondary
        angle = math.atan2(y-MID, x-MID)
        if tier >= 3:
            dx, dy = math.cos(angle), math.sin(angle)
            layer.line([(x-dx*8,y-dy*8),(x+dx*3,y+dy*3)], tint(light, .49), 3)
            layer.line([(x-dx*7,y-dy*7),(x+dx,y+dy)], tint(light, 1.20))
        layer.circle(x,y,1.2+tier*.18,tint(light,.94), tint(light,1.53))
    if tier >= 4:
        for x,y in ring(4,radius+1,phase):
            layer.plate(ring(4,4+tier*.4,phase,x,y),tint(secondary,.62))
    layer.circle(MID,MID,12+tier/2,tint(primary,.28),gold)
    layer.circle(MID,MID,9+tier/3,tint(primary,.53),tint(primary,.94))


def tube(layer, x, top, foot, width, metal, light):
    layer.plate([(x-width,foot),(x-width*.82,top),(x+width*.82,top),(x+width,foot)],metal)
    layer.line([(x-width*.47,top+1),(x-width*.47,foot-1)],tint(metal,1.42),1.3)
    layer.plate([(x-width-1,top),(x-width-1,top+3),(x+width+1,top+3),(x+width+1,top)],light)


def weapon(layer, kind, secondary_kind, tier, primary, secondary, rng):
    alloy = tuple(round(a*.48+b*.52) for a,b in zip(primary,(190,167,126)))
    layer.plate(ring(6,11+tier*1.15,0), alloy)
    if kind in ("arrow","bow"):
        span = 14+2.8*tier
        limb = [(MID-span,29),(MID-span+3,24),(MID-10,26),(MID,29),
                (MID+10,26),(MID+span-3,24),(MID+span,29),(MID+10,34),(MID,34),(MID-10,34)]
        layer.plate(limb,tint(primary,.92))
        layer.line([(MID-span+2,28),(MID,43),(MID+span-2,28)],(252,232,185),1.4)
        tube(layer,MID,14-tier,49,3+tier*.25,alloy,primary)
        layer.poly([(MID,9-tier),(MID-4,17-tier),(MID+4,17-tier)],tint(primary,1.39))
        if tier >= 4:
            layer.line([(MID-span+6,22),(MID,25),(MID+span-6,22)],secondary,2)
    elif kind == "cannon":
        offsets = (0,) if tier <= 2 else (-7,7) if tier < 5 else (-10,0,10)
        for offset in offsets:
            top = 12 - tier + abs(offset)*.35
            tube(layer,MID+offset,top,47,6 if tier<5 else 4,alloy,tint(primary,.73))
            layer.line([(MID+offset-2,top+1.4),(MID+offset+2,top+1.4)],(36,26,23))
        layer.line([(24,43),(56,43)],tint(secondary,.77),3)
    elif kind == "frost":
        for x,y,size in [(MID,26,13+tier*1.4),(MID-12,39,6+tier),(MID+12,39,6+tier)]:
            shape = [(x,y-size),(x+size*.56,y),(x+size*.33,y+size*.64),
                     (x-size*.37,y+size*.64),(x-size*.56,y)]
            layer.plate(shape,tint(primary,.78))
            layer.poly([shape[0],shape[1],(x+2,y+5)],tint(primary,1.38))
            layer.line([shape[0],(x+2,y+5),shape[3]],tint(secondary,1.32))
    elif kind == "lightning":
        for offset in [-13,13] + ([-22,22] if tier>=4 else []):
            x = MID+offset
            tube(layer,x,18+abs(offset)*.15,47,3,alloy,secondary)
            layer.line([(x,22),(x+offset*.17,33),(MID,32)],tint(primary,1.27),2)
        for radius in (11+tier*.7,8,4):
            layer.circle(MID,28,radius,tint(primary,1.5-radius*.053))
        layer.line([(MID+1,20),(MID-3,28),(MID+3,28),(MID-1,35)],(249,232,255),2)
    else:
        for offset in [-10,10]:
            layer.circle(MID+offset,45,5+tier*.6,tint(primary,.46),tint(secondary,1.18))
        tube(layer,MID,15-tier,49,6+tier*.35,alloy,primary)
        for offset in [-7,7] if tier>=3 else [0]:
            x=MID+offset
            layer.poly([(x,8-tier),(x+5,17),(x+3,25),(x-4,23),(x-5,17)],tint(primary,1.15))
            layer.poly([(x,13-tier),(x+2,18),(x,24),(x-2,19)],(255,211,122))
    if tier >= 3:
        # Secondary circuits are baked into the rotating head of each specific design.
        for side in (-1,1):
            for index in range(tier-2):
                y = 41+index*5
                x = MID+side*(12+index*3)
                width = 4+rng.randrange(4)
                layer.plate([(x-width,y-2),(x+width,y-2),(x+width-2,y+3),(x-width+2,y+3)],
                            tint(secondary,.40+index*.17))
                highlight = tint(secondary,1.34)
            if secondary_kind == "frost":
                layer.poly([(x,y-5),(x+3,y-1),(x,y+4),(x-3,y-1)], highlight, secondary)
            elif secondary_kind == "lightning":
                layer.line([(x+2,y-4),(x-2,y),(x+1,y),(x-1,y+3)],highlight,1.6)
            elif secondary_kind == "flame":
                layer.poly([(x,y-5),(x+3,y),(x+1,y+3),(x-2,y+2),(x-3,y)],highlight)
                layer.circle(x,y+1,1.15,(255,228,127))
            elif secondary_kind == "cannon":
                layer.circle(x,y,2.75,highlight)
                layer.circle(x,y,1.25,(61,45,38))
            else:
                layer.line([(x-3,y+1),(x,y-2),(x+3,y+1)],highlight,1.7)
    for n, (x,y) in enumerate(ring(tier+2,7+tier*.9,rng.choice([0,.4,.8]))):
        if n%2 or y>42:
            layer.circle(x,y,1.2,tint(secondary,1.52),tint(primary,.35))


def roster():
    script = """
import {TOWER_ART} from './dist/tower-art.mjs';
import {title} from './dist/towers.mjs';
console.log(JSON.stringify(TOWER_ART.map(item => ({...item,name:title(item)}))));
"""
    return json.loads(subprocess.check_output(["node","--input-type=module","-e",script],cwd=ROOT))


def main():
    bases = Image.new("RGBA", (FRAME*GRID, FRAME*GRID))
    heads = Image.new("RGBA", bases.size)
    for index, tower in enumerate(roster()):
        kind, _, second = tower["type"].partition("-")
        tier = tower["tier"]
        rng = random.Random(hashlib.sha256(tower["name"].encode()).digest())
        primary = COLORS[kind]
        secondary = COLORS[second or kind]
        if second:
            secondary = tint(secondary, .91+rng.randrange(19)/100)
        base, head = Layer(), Layer()
        foundation(base,tier,primary,secondary,rng)
        weapon(head,kind,second or kind,tier,primary,secondary,rng)
        location = (index%GRID*FRAME,index//GRID*FRAME)
        bases.paste(base.encoded(),location)
        heads.paste(head.encoded(),location)
    for name,atlas in [("tower-bases",bases),("tower-heads",heads)]:
        atlas.save(ROOT/"dist"/"art"/f"{name}-2x.webp",quality=96,method=6,alpha_quality=100)


if __name__ == "__main__":
    main()
