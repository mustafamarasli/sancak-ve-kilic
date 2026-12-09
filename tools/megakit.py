"""Quaternius Medieval Village MegaKit (CC0) parçalarını oyuna hazırlar.

Yalnız PARCALAR listesindeki glTF'leri alır; pürüzlülük/ORM dokularını atar (standart malzeme
kullanılıyor), renk ve normal dokularını 512 px JPEG'e çevirir ve public/models/village-kit altına yazar.

Kullanım: python3 tools/megakit.py <MegaKit klasörü (glTF/ ve License_Standard.txt içeren)>
"""
import json
import shutil
import sys
from pathlib import Path

from PIL import Image

PARCALAR = [
    'Wall_Plaster_Straight', 'Wall_Plaster_WoodGrid', 'Wall_Plaster_Door_Round', 'Wall_Plaster_Window_Wide_Round',
    'Wall_Plaster_Window_Thin_Round', 'Wall_UnevenBrick_Straight', 'Wall_UnevenBrick_Door_Round',
    'Wall_UnevenBrick_Window_Wide_Round', 'Wall_UnevenBrick_Window_Thin_Round', 'Corner_Exterior_Wood',
    'Roof_RoundTiles_4x4', 'Roof_RoundTiles_4x6', 'Roof_RoundTiles_6x6', 'Roof_RoundTiles_8x8',
    'Roof_Tower_RoundTiles', 'Roof_Wooden_2x1', 'Prop_Chimney', 'Prop_Wagon', 'Prop_Crate',
    'Prop_WoodenFence_Single', 'Prop_Support', 'Floor_WoodDark', 'Door_1_Round', 'Window_Wide_Round1',
    'Window_Thin_Round1', 'WindowShutters_Wide_Round_Open', 'Roof_Front_Brick4', 'Roof_Front_Brick6',
    'Roof_Front_Brick8',
]
BOYUT = 512


def main(kaynak: Path) -> None:
    hedef = Path(__file__).resolve().parent.parent / 'public' / 'models' / 'village-kit'
    (hedef / 'Textures').mkdir(parents=True, exist_ok=True)
    shutil.copy2(kaynak / 'License_Standard.txt', hedef / 'License.txt')
    dokular: set[str] = set()
    for ad in PARCALAR:
        gltf = json.loads((kaynak / 'glTF' / f'{ad}.gltf').read_text())
        tut = []  # korunan görüntü dizinleri (eski -> yeni)
        for malzeme in gltf.get('materials', []):
            pbr = malzeme.get('pbrMetallicRoughness', {})
            pbr.pop('metallicRoughnessTexture', None)
            malzeme.pop('occlusionTexture', None)
            for alan in (pbr.get('baseColorTexture'), malzeme.get('normalTexture')):
                if alan is not None:
                    tut.append(gltf['textures'][alan['index']]['source'])
        eski_imgs = gltf.get('images', [])
        yeni_dizin = {}
        yeni_imgs = []
        for i in sorted(set(tut)):
            ad_img = eski_imgs[i]['name']
            yeni_dizin[i] = len(yeni_imgs)
            yeni_imgs.append({'mimeType': 'image/jpeg', 'name': ad_img, 'uri': f'Textures/{ad_img}.jpg'})
            dokular.add(ad_img)
        yeni_tex = []
        tex_dizin = {}
        for i, tex in enumerate(gltf.get('textures', [])):
            if tex['source'] in yeni_dizin:
                tex_dizin[i] = len(yeni_tex)
                yeni_tex.append({**tex, 'source': yeni_dizin[tex['source']]})
        for malzeme in gltf.get('materials', []):
            pbr = malzeme.get('pbrMetallicRoughness', {})
            for alan in (pbr.get('baseColorTexture'), malzeme.get('normalTexture')):
                if alan is not None:
                    alan['index'] = tex_dizin[alan['index']]
        gltf['images'] = yeni_imgs
        gltf['textures'] = yeni_tex
        (hedef / f'{ad}.gltf').write_text(json.dumps(gltf, separators=(',', ':')))
        shutil.copy2(kaynak / 'glTF' / gltf['buffers'][0]['uri'], hedef / gltf['buffers'][0]['uri'])
    for ad_img in sorted(dokular):
        resim = Image.open(kaynak / 'glTF' / f'{ad_img}.png').convert('RGB').resize((BOYUT, BOYUT), Image.LANCZOS)
        resim.save(hedef / 'Textures' / f'{ad_img}.jpg', quality=90 if 'Normal' in ad_img else 84, optimize=True)
    print(f'{len(PARCALAR)} parça, {len(dokular)} doku -> {hedef}')


if __name__ == '__main__':
    main(Path(sys.argv[1]))
