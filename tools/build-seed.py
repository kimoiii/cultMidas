"""Builds web/tradeskills-seed.json.gz.
Usage: python3 tools/build-seed.py <wow-classic-items data.json> <tradeskills.json.gz saved by the app> <out>
  data.json: npm package wow-classic-items (MIT), data/json/data.json
  tradeskills.json.gz: Documents/Midas Desktop/tradeskills.json.gz after the app has read every skill
Adds offline gathered lists (herbs, ore, leather, fish) and drops skills the app doesn't show."""
import json,gzip,re,sys
d=json.load(open(sys.argv[1]))
s=json.load(gzip.open(sys.argv[2]))
Q={'Poor':0,'Common':1,'Uncommon':2,'Rare':3,'Epic':4,'Legendary':5}
C=[x for x in d if x['itemId']<23000]
tg=lambda n:[x for x in C if x.get('class')=='Trade Goods' and x.get('subclass')==n]
G={
 '182':[x for x in tg('Herb') if x['name']!='Bloodthistle'],
 '186':[x for x in tg('Metal & Stone') if not re.search(r'\b(bar|rod|bolt|ingot|grinding|flux|plates)\b|Guardian',x['name'],re.I)],
 '393':[x for x in tg('Leather') if not re.search(r'^(cured|enchanted|refined)\b|\bsalt\b|Ruined|Feather|Deviate|Murloc|Carapace',x['name'],re.I)],
 '356':[x for x in C if re.search(r'^Raw |Clam Meat|Lobster|Sagefish|Mightfish',x['name']) and x.get('class') in ('Trade Goods','Consumable') and not re.search(r'Stew|Steak|Recipe|Delight|Smoked|Cooked|Baked|Fried|Truffle|Tallhorn',x['name'])],
}
EXTRA={'182':[248821,248822,248823,249274,249424],'186':[248815,249391,249425,249426,248820],'393':[248824,249428,249429],'356':[251524]}
allit={}
for v in s['skills'].values():
  for i,it in v['items'].items(): allit.setdefault(i,it)
for k,l in G.items():
  sk=s['skills'][k]; ids=[]
  for x in l:
    i=str(x['itemId']); ids.append(x['itemId'])
    if i not in sk['items']: sk['items'][i]=[x['name'],Q.get(x.get('quality'),1),x.get('icon','').lower(),0]
  for i in EXTRA[k]:
    ids.append(i); sk['items'].setdefault(str(i),allit[str(i)])
  sk['gathered']=ids; print(k,len(ids))
s['skills'].pop('3012',None)
out=json.dumps(s,separators=(',',':')).encode()
open(sys.argv[3],'wb').write(gzip.compress(out,9))
print(len(out))
