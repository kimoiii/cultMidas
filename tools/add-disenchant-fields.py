"""Adds item level and vendor sell price to web/items.json for gear that can be disenchanted.

Usage: python tools/add-disenchant-fields.py <wow-classic-items data.json> web/items.json
Rows become: id,quality,category,vendorPrice,icon,itemLevel,sellPrice (numbers in base 36).
Only Armor and Weapon items of Uncommon, Rare or Epic quality get the two extra fields.
"""
import json, sys

def b36(n):
    s = ''
    while True:
        n, r = divmod(n, 36); s = '0123456789abcdefghijklmnopqrstuvwxyz'[r] + s
        if not n: return s

src, path = sys.argv[1], sys.argv[2]
data = {x['itemId']: x for x in json.load(open(src, encoding='utf8'))}
gear = {'Uncommon', 'Rare', 'Epic'}
j = json.load(open(path, encoding='utf8'))
rows, n = [], 0
for r in j['rows'].split(';'):
    f = r.split(',')[:5]
    x = data.get(int(f[0], 36))
    if x and x.get('class') in ('Armor', 'Weapon') and x.get('quality') in gear and x.get('itemLevel'):
        f += [''] * (5 - len(f)) + [b36(x['itemLevel']), b36(x.get('sellPrice') or 0)]; n += 1
    rows.append(','.join(f))
j['rows'] = ';'.join(rows)
open(path, 'w', encoding='utf8').write(json.dumps(j, separators=(',', ':')))
print(n, 'gear rows')
