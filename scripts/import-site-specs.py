#!/usr/bin/env python3
"""Reads the public spec table of every product in officialCatalog.json (one request per second).

Writes src/data/siteSpecs.generated.json. Images stay on casacasette.it; only their URLs are recorded.
"""
import datetime, html, json, pathlib, re, time, urllib.request

ROOT = pathlib.Path(__file__).resolve().parent.parent
FIELDS = {
    'Dimensioni esterne': 'external', 'Dimensioni interne': 'internal', 'Altezza minima': 'minHeight',
    'Altezza massima': 'maxHeight', 'Pareti': 'walls', 'Porte': 'doors', 'Finestre': 'windows', 'Tetto': 'roof',
    'Sporgenza tetto': 'overhang', 'Pavimentazione': 'floor', 'Area tetto': 'roofArea', 'Mq': 'area',
}


def text(fragment):
    return re.sub(r'\s+', ' ', html.unescape(re.sub(r'<[^>]+>', ' ', fragment))).strip()


def main():
    catalog = json.loads((ROOT / 'src/data/officialCatalog.json').read_text())
    out, failed, model_files = {}, [], set()
    for product in catalog:
        try:
            request = urllib.request.Request(product['sourceUrl'], headers={'User-Agent': 'casa-client'})
            page = urllib.request.urlopen(request, timeout=40).read().decode('utf-8', 'replace')
        except Exception as error:  # a missing page must not stop the import
            failed.append((product['id'], str(error)))
            continue
        spec = {}
        table = []
        for row in re.findall(r'<tr[^>]*>(.*?)</tr>', page, re.S):
            cells = [text(c) for c in re.findall(r'<t[dh][^>]*>(.*?)</t[dh]>', row, re.S)]
            # The characteristics table: label/value pairs, without the price and financing tables.
            if len(cells) == 2 and all(cells) and '€' not in ''.join(cells) and '$' not in cells[0] and cells[0] != 'Prodotto' and [cells[0], cells[1][:400]] not in table:
                table.append([cells[0], cells[1][:400]])
            if len(cells) == 2 and cells[0] in FIELDS:
                spec.setdefault(FIELDS[cells[0]], cells[1][:300])
        # The product's own photo gallery (related products and accessories live in other folders).
        images = [product['image']] + sorted(set(re.findall(r'https://www\.casacasette\.it/storage/gallery_images/[^"\'<>]+?\.(?:jpg|jpeg|png|webp)', page)))
        model_files.update(re.findall(r'https?://[^"\'<> ]+\.(?:glb|gltf|obj|fbx|usdz)\b', page))
        out[product['id']] = {**spec, 'images': images[:24], 'table': table[:30],
                              # Technical sheets stay on casacasette.it: they are copyrighted, so only the link is kept.
                              'sheets': sorted(set(re.findall(r'https://www\.casacasette\.it/storage/attachment/[^"\'<> ]+?\.pdf', page)))}
        time.sleep(1)
    (ROOT / 'src/data/siteSpecs.generated.json').write_text(
        json.dumps({'readAt': datetime.date.today().isoformat(), 'products': out}, ensure_ascii=False, indent=1) + '\n')
    print('read', len(out), 'failed', failed[:5], len(failed))
    print('3D model files found:', sorted(model_files)[:5])
    for key in FIELDS.values():
        print(key, sum(key in v for v in out.values()))
    print('images', sum(len(v['images']) for v in out.values()))


if __name__ == '__main__':
    main()
