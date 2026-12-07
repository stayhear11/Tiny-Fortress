"""Pack approved tower sprites and their motion layers for Canvas and the catalog."""
import json
from pathlib import Path
from shutil import copyfile

from PIL import Image, ImageChops, ImageDraw

ROOT = Path(__file__).resolve().parents[1]
SOURCE = ROOT / 'art-source/towers/redesign'
DIST = ROOT / 'dist'
OUTPUT = DIST / 'art/towers/redesign'
SIZE = 160
CENTER = SIZE // 2

# Regions sit in the original 160px coordinate system. The pivot does not move
# when the front assembly is extracted.
AIM_ASSEMBLIES = {
    'bow-cannon': (28, 9, 122, 135),
    'bow-bow': (24, 5, 136, 133),
    'cannon-cannon': (37, 12, 123, 154),
    'bow-frost': (17, 11, 143, 118),
    'cannon-frost': (25, 16, 135, 130),
    'bow-flame': (11, 9, 149, 115),
    'cannon-flame': (24, 13, 139, 125),
    'bow-lightning': (33, 7, 127, 140),
    'bow-water': (46, 6, 114, 129),
    'cannon-water': (16, 8, 144, 119),
    'bow-storm': (13, 13, 147, 125),
    'bow-steam': (39, 7, 121, 125),
    'cannon-steam': (15, 8, 145, 112),
    'bow-plasma': (14, 8, 146, 124),
    'cannon-plasma': (14, 14, 146, 141),
}
# Fixed structures move just the local mechanism, with no targeting rotation.
FIXED_ASSEMBLIES = {
    'cannon-bow': ((48, 38, 107, 113), 'hammer'),
    'cannon-storm': ((42, 35, 119, 119), 'bell'),
    'frost-frost': ((44, 39, 116, 112), 'pulse'),
    'flame-flame': ((39, 42, 121, 118), 'pulse'),
    'lightning-lightning': ((42, 38, 118, 123), 'pulse'),
    'frost-flame': ((44, 40, 116, 142), 'wheel'),
    'flame-frost': ((55, 25, 111, 100), 'valve'),
    'frost-lightning': ((24, 13, 136, 101), 'cloud'),
    'lightning-flame': ((29, 27, 131, 133), 'ring'),
    'cannon-lightning': ((36, 30, 124, 125), 'pulse'),
}
FIXED_EVOLUTIONS = {
    'ascension-armageddon': ((44, 27, 116, 122), 'hammer'),
    'ascension-steamjet': ((57, 8, 107, 87), 'valve'),
    'ascension-mine': ((31, 36, 129, 120), 'pulse'),
    'ascension-antimatter': ((41, 43, 119, 118), 'ring'),
    'ascension-stormfall': ((36, 32, 124, 125), 'bell'),
}


def split_sprite(sprite, box, aimed):
    bounds = Image.new('L', (SIZE, SIZE))
    mask = ImageDraw.Draw(bounds)
    mask.rounded_rectangle(box, radius=13, fill=255)
    if aimed:
        safety = Image.new('L', bounds.size)
        # 70px leaves room for up to 4px equivalent recoil.
        ImageDraw.Draw(safety).ellipse((10, 10, 150, 150), fill=255)
        bounds = ImageChops.multiply(bounds, safety)
    alpha = sprite.getchannel('A')
    head = sprite.copy()
    head.putalpha(ImageChops.multiply(alpha, bounds))
    base = sprite.copy()
    base.putalpha(ImageChops.subtract(alpha, head.getchannel('A')))
    if aimed:
        # The stationary bearing is exposed only when the weapon moves off
        # its resting position. Keep it below both the body and weapon.
        bearing = Image.new('RGBA', sprite.size)
        draw = ImageDraw.Draw(bearing)
        for radius, color in [(22, '#352721'), (19, '#91683d'), (16, '#533e2c'), (12, '#795936')]:
            draw.ellipse((CENTER-radius, CENTER-radius, CENTER+radius, CENTER+radius), fill=color)
        bearing.putalpha(ImageChops.multiply(bearing.getchannel('A'), alpha))
        base = Image.alpha_composite(bearing, base)
    assert head.getbbox() and base.getbbox()
    if aimed:
        for y in range(SIZE):
            for x in range(SIZE):
                if head.getpixel((x, y))[3]>25:
                    assert (x-CENTER)**2+(y-CENTER)**2 <= 71**2
    return base, head


def pack():
    raw = json.loads((SOURCE/'manifest.json').read_text())
    OUTPUT.mkdir(parents=True, exist_ok=True)
    files = []
    frames = {}
    families = raw['families']
    evolution_families = {family['evolution']['type']: key for key, family in families.items()}
    for tier, sprites in raw['towers'].items():
        filename = f'tier-{tier}.webp'
        atlas = Image.open(SOURCE/filename).convert('RGBA')
        layered = Image.new('RGBA', (atlas.width, atlas.height*2))
        path = f'./art/towers/redesign/{filename}'
        files.append(path)
        assert len({tuple(cell['rect'][:2]) for cell in sprites.values()}) == len(sprites)
        for key, item in sprites.items():
            x, y, width, height = item['rect']
            assert (width, height)==(SIZE, SIZE)
            sprite = atlas.crop((x, y, x+SIZE, y+SIZE))
            family_key = evolution_families.get(key,key)
            family = families[family_key]
            local = FIXED_EVOLUTIONS.get(key) or FIXED_ASSEMBLIES.get(family_key)
            aimed = local is None and family['artDirection']=='aimed'
            box, motion = (AIM_ASSEMBLIES[family_key], 'recoil') if aimed else local
            base, head = split_sprite(sprite, box, aimed)
            layered.paste(base,(x,y))
            layered.paste(head,(x,y+atlas.height))
            north = head.getchannel('A').point(lambda a: 255 if a>96 else 0).getbbox()
            muzzle = [.5,max(.08,north[1]/SIZE)] if aimed else [.5,.5]
            frames[f'{tier}:{key}'] = {
                'path':path,'column':x//SIZE,'row':y//SIZE,
                'columns':atlas.width//SIZE,'rows':layered.height//SIZE,
                'layerRow':(y+atlas.height)//SIZE,
                'mode':'aimed' if aimed else 'fixed',
                'motion':motion,'muzzle':muzzle,
            }
        layered.save(OUTPUT/filename,'WEBP',quality=91,method=6)
    effects = {}
    for group in ['effects','evolutionEffects','motionParts']:
        for key, item in raw[group].items():
            filename = item['atlas']
            texture_key = f'part:{key}' if group == 'motionParts' else key
            effects[texture_key] = [f'./art/towers/redesign/{filename}',*item['rect']]
    for filename in sorted({entry[0].rsplit('/',1)[1] for entry in effects.values()}):
        copyfile(SOURCE/filename,OUTPUT/filename)
        files.append(f'./art/towers/redesign/{filename}')
    attack = {
        key:{name:family.get(name) for name in ['effect','finisherEffect','impactEffect']}
        for key,family in families.items()
    }
    attack.update({family['evolution']['type']:{'evolutionEffect':family['evolution']['effect']}
                   for family in families.values()})
    names = {key:family['name'] for key,family in families.items()}
    names.update({family['evolution']['type']:family['evolution']['name'] for family in families.values()})
    lines = ['// Generated by tools/pack_tower_redesign.py.']
    for key,value in [('redesignFrames',frames),('redesignEffects',effects),('redesignAttacks',attack),('redesignNames',names)]:
        compact = ',\n'.join('  '+json.dumps(k)+':'+json.dumps(v,ensure_ascii=False,separators=(',',':')) for k,v in value.items())
        lines.append(f'export const {key} = {{\n{compact}\n}};')
    (DIST/'tower-redesign-data.mjs').write_text('\n'.join(lines)+'\n')
    (DIST/'tower-redesign-cache.js').write_text('const TOWER_REDESIGN_ASSETS = '+json.dumps(files)+';\n')


if __name__=='__main__':
    pack()
