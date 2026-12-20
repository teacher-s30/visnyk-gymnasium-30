"""Validate VIS-authoritative schema 2. Historical issue.json files are archival."""
import argparse,json,re,datetime
from pathlib import Path
from urllib.parse import unquote,quote
BASE='https://teacher-s30.github.io/visnyk-gymnasium-30/'
SITE='https://sites.google.com/school30.ukr.education/visnyk-gymnasium-30/'
FIELDS=set('id number year schoolYear semester month title type category start end publishedAt version status days events teachers keywords url cover'.split())
def require(ok,msg):
    if not ok: raise ValueError(msg)
def urlkey(s):
    require(isinstance(s,str) and not re.search(r'[\s\\<>"\'?#]|%2f|%5c|%2e',s,re.I),'url')
    if s.startswith(BASE):
        require(re.fullmatch(r'20\d{2}/[a-z0-9-]+/',s[len(BASE):]),'github path'); return s
    require(s.startswith(SITE),'host'); slug=unquote(s[len(SITE):]).removesuffix('/')
    require(bool(slug) and all(c.isalpha() or c.isdecimal() or c=='-' for c in slug),'sites path'); return SITE+quote(slug,safe='-')
def build(root):
    d=json.loads((root/'catalog.json').read_text(encoding='utf-8')); require(set(d)=={'schemaVersion','issues'} and d['schemaVersion']==2 and isinstance(d['issues'],list) and len(d['issues'])<=5000,'schema')
    ids=set(); urls=set()
    for i in d['issues']:
        require(set(i)==FIELDS,'public fields')
        for k in ('id','title','type','category','schoolYear','semester','version'): require(isinstance(i[k],str) and 0<len(i[k].strip())<500,k)
        for k in ('year','number','month','days','events','teachers'):
            require((k=='teachers' and i[k] is None) or (type(i[k]) is int and 0<=i[k]<=9007199254740991),k)
        require(2000<=i['year']<=2099 and i['number']>0 and 1<=i['month']<=12 and i['id']==f"VIS-{i['year']}-{i['number']:03d}" and i['status']=='Опубліковано','id/status')
        def date(s):
            require(isinstance(s,str) and re.fullmatch(r'\d{4}-\d{2}-\d{2}',s),'date'); return datetime.date.fromisoformat(s)
        require(date(i['start'])<=date(i['end']),'period')
        if i['publishedAt'] is not None: require(date(i['publishedAt'])>=date(i['end']),'publication date')
        require(isinstance(i['keywords'],list) and all(isinstance(x,str) for x in i['keywords']),'keywords')
        key=urlkey(i['url']); require(i['id'] not in ids and key not in urls,'duplicate'); ids.add(i['id']);urls.add(key)
        paths=[]
        if key.startswith(BASE): paths.append(key[len(BASE):]+'index.html')
        if i['cover'] is not None:
            require(isinstance(i['cover'],str) and re.fullmatch(r'cover-\d{4}-\d{3,}\.svg',i['cover']),'cover'); paths.append(i['cover'])
        for p in paths:
            f=root/p;require(f.resolve().is_relative_to(root.resolve()) and f.is_file(),'missing asset '+p)
    require('VIS-2026-001' in ids and 'VIS-2026-002' in ids and 'VIS-2026-003' in ids,'historical issue missing')
    return d
def main():
    p=argparse.ArgumentParser();p.add_argument('--root',type=Path,default=Path('.'));p.add_argument('--write',action='store_true');a=p.parse_args();d=build(a.root)
    # Seeds are last approved deployment snapshot; normal sync only updates catalog.json.
    if a.write: raise SystemExit('Use VIS sync; no automatic overwrite from historical metadata')
    print('OK:',len(d['issues']),'issues')
if __name__=='__main__':main()
