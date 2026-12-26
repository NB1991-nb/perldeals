#!/usr/bin/env python3
"""Vorrat für den Vegan-Finder: vegan gekennzeichnete Lebensmittel (Deutschland) je Suchwort aus Open Food Facts (ODbL).
Aufruf: python3 scripts/vegan-off.py [--neu]   (lädt fehlende bzw. mit --neu alle Begriffe, max. ~8 Suchen je Minute)"""
import json,re,sys,time,urllib.parse,urllib.request,os
R=os.path.dirname(os.path.dirname(os.path.abspath(__file__)));F=R+'/src/data/vegan-off.json'
T={'milch':['haferdrink','sojadrink','mandeldrink'],'sahne':['kochcreme','schlagcreme'],'butter':['margarine'],'käse':['käse','feta','mozzarella','frischkäse'],'joghurt':['joghurt','skyr','quark'],
'ei':['rührei','eiersatz'],'honig':['agavendicksaft','ahornsirup'],'nutella':['schokocreme','nougat'],'schokolade':['schokolade','zartbitter'],'gummibärchen':['fruchtgummi','gummi'],'keks':['kekse','cookies'],
'eis':['eis','sorbet'],'hackfleisch':['hack','burger','sojagranulat'],'wurst':['salami','aufschnitt','leberwurst','bratwurst'],'hähnchen':['schnitzel','nuggets','filet'],'fisch':['fischstäbchen','thunfisch','lachs'],
'mayonnaise':['mayonnaise','remoulade'],'brühe':['gemüsebrühe'],'pesto':['pesto'],'chips':['chips','flips'],'müsli':['granola','müsli'],'whey':['protein'],'saft':['apfelsaft'],
'':['tofu','tempeh','seitan','kokosmilch','hummus','ketchup','senf','nudeln','brot','pizza','riegel','kakao','marmelade','erdnussbutter','falafel','gnocchi','aufstrich','lasagne','popcorn','cappuccino','espresso','pudding','waffeln','soße','curry','suppe','kuchen','limonade']}
BAD=[b.lower() for b in json.load(open(R+'/src/data/vegan-marken-nein.json'))]
def get(p):
    u='https://world.openfoodfacts.org/cgi/search.pl?'+urllib.parse.urlencode(dict(p,json=1,action='process',sort_by='unique_scans_n',page_size=60,tagtype_0='countries',tag_contains_0='contains',tag_0='en:germany',tagtype_1='labels',tag_contains_1='contains',tag_1='en:vegan',fields='code,product_name,product_name_de,brands,quantity,labels_tags,ingredients_analysis_tags,ingredients_text,ingredients_text_de'))
    for i in range(5):
        try: return json.load(urllib.request.urlopen(urllib.request.Request(u,headers={'User-Agent':'perldeals-vegan-finder/1.0 (kontakt@perldeals.com)'}),timeout=25))['products']
        except Exception as e: time.sleep(6+4*i)
    return None
TIER=re.compile(r'honig|honey|\bmiel\b|molke|whey|lactos[ée]rum|(?:mager|voll|butter|kuh|schaf|ziegen)milch|milchpulver|milcheiwei|milchzucker|laktose(?!frei)|lactose(?!frei)|butterreinfett|butterfett|gelatine|karmin|carmin|cochenille|e ?120\b|schellack|shellac|e ?904\b|bienenwachs|beeswax|e ?901\b|h[üu]hnerei|eigelb|eiklar|vollei|casein|kasein|lanolin|wollfett|schmalz|kollagen|collagen|lab\b',re.I)
def tier(name,ing):
    if TIER.search(name) and not re.search(r'vegan|ohne|statt|frei',name,re.I): return True
    ing=re.split(r'spuren|traces|kann .{0,40}enthalten',str(ing or ''),flags=re.I)[0]
    return bool(TIER.search(ing))
cl=lambda s,n: re.sub(r'\s+',' ',re.sub(r'<[^>]+>','',str(s or ''))).replace('&quot;','"').replace('&amp;','&').strip()[:n]
D=json.load(open(F)) if os.path.exists(F) else {'items':{}}
for w in [x for v in T.values() for x in v]:
    if w in D['items'] and '--neu' not in sys.argv: continue
    P=get({'search_terms':w})
    if P is None: print(w,'FEHLER',flush=True); continue
    seen=set();o=[]
    for p in P:
        n=cl(p.get('product_name_de'),90) or cl(p.get('product_name'),90); b=cl(str(p.get('brands') or '').split(',')[0],40); c=str(p.get('code') or ''); A=p.get('ingredients_analysis_tags') or []
        if not n or not re.fullmatch(r'\d{8,14}',c) or 'en:vegan' not in A or tier(n,p.get('ingredients_text_de')) or tier(n,p.get('ingredients_text')) or 'en:vegan' not in (p.get('labels_tags') or []): continue
        if any(re.search(r'(?<![\w-])'+re.escape(x)+r'(?![\w-])',str(p.get('brands')),re.I) for x in BAD): continue
        if len(w)>3 and w not in (n+' '+b).lower() : continue
        if len(w)<=3 and not re.search(r'\b'+w+r'\b|'+w+r'creme',(n).lower()): continue
        k=(b.lower(),re.sub(r'[^a-zäöüß]','',n.lower()))
        if k in seen: continue
        seen.add(k); o.append({'n':n,'b':b,'q':cl(p.get('quantity'),20),'c':c})
    o.sort(key=lambda x:not x['b']); D['items'][w]=o[:10]; print(w,len(o),flush=True)
    D.update(_info='Open Food Facts (openfoodfacts.org), Open Database License. Nur Produkte mit Vegan-Kennzeichnung UND veganer Zutatenprüfung.',stand=time.strftime('%Y-%m-%d'),konzept=T)
    json.dump(D,open(F,'w'),ensure_ascii=False,indent=1); time.sleep(7)
# Zweiter Durchgang: Produktbild je Artikel (Pfad bei images.openfoodfacts.org, CC BY-SA; ausgeliefert über /api/vegan-bild.php)
for L in D['items'].values():
    for x in L:
        if 'i' in x: continue
        try:
            u='https://world.openfoodfacts.org/api/v2/product/%s?fields=image_front_small_url'%x['c']
            j=json.load(urllib.request.urlopen(urllib.request.Request(u,headers={'User-Agent':'perldeals-vegan-finder/1.0 (kontakt@perldeals.com)'}),timeout=20))
            m=re.match(r'https://images\.openfoodfacts\.org/images/products/([\d/]+/front_[a-z]{2}\.\d+\.200\.jpg)$',(j.get('product') or {}).get('image_front_small_url') or '')
            x['i']=m.group(1) if m else ''
        except Exception: pass
        time.sleep(.7)
json.dump(D,open(F,'w'),ensure_ascii=False,indent=1); print('Bilder',sum(1 for L in D['items'].values() for x in L if x.get('i')),flush=True)
