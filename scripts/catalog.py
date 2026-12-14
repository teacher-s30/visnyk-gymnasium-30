import argparse,json,re,datetime
from pathlib import Path
from urllib.parse import unquote
BASE='https://teacher-s30.github.io/visnyk-gymnasium-30/'
def build(root):
    old=json.loads((root/'catalog.json').read_text(encoding='utf-8'))
    if old['schemaVersion']!=1: raise ValueError('schemaVersion')
    issues={}
    for i in old['issues']:
        if i['id'] in issues: raise ValueError('duplicate existing id')
        issues[i['id']]=i
    seen=set()
    for p in sorted(root.glob('[0-9][0-9][0-9][0-9]/*/issue.json')):
        i=json.loads(p.read_text(encoding='utf-8'))
        if i['id'] in seen: raise ValueError('duplicate metadata id')
        seen.add(i['id'])
        if i['status'] not in ('Опубліковано','Чернетка','На погодженні'): raise ValueError('invalid metadata status')
        if i['status']!='Опубліковано' and i['id'] in issues: raise ValueError('existing publication removal requires manual review')
        if i['status']=='Опубліковано':
            if unquote(i['url'].removeprefix(BASE)).rstrip('/') != p.parent.relative_to(root).as_posix(): raise ValueError('metadata path mismatch')
            issues[i['id']]=i
    nums=set(); urls=set()
    for i in issues.values():
        for k in ('title','type','category','schoolYear','semester','version'):
            if not isinstance(i[k],str) or not i[k].strip(): raise ValueError(k)
        for k in ('number','year','month','days','events','teachers'):
            if type(i[k]) is not int or i[k]<0: raise ValueError(k)
        if not 1<=i['month']<=12 or i['number']<1 or not re.fullmatch(r'VIS-\d{4}-\d{3,}',i['id']): raise ValueError('id/month/number')
        if i['id']!=f"VIS-{i['year']}-{i['number']:03d}": raise ValueError('id mismatch')
        a,b=[datetime.date.fromisoformat(i[k]) for k in ('start','end')]
        if a>b: raise ValueError('date order')
        if i['publishedAt'] is not None: datetime.date.fromisoformat(i['publishedAt'])
        if not isinstance(i['keywords'],list) or not all(isinstance(x,str) for x in i['keywords']): raise ValueError('keywords')
        if i['status']!='Опубліковано': raise ValueError('status')
        if not re.fullmatch(re.escape(BASE)+r'\d{4}/[a-z0-9-]+/',i['url']): raise ValueError('url')
        if not re.fullmatch(r'[\w-]+\.svg',i['cover'],flags=re.ASCII): raise ValueError('cover path')
        rel=unquote(i['url'][len(BASE):]); target=root/rel/'index.html'; cover=root/i['cover']
        for f in (target,cover):
            if not f.resolve().is_relative_to(root.resolve()) or not f.is_file(): raise ValueError(f'missing or unsafe {f}')
        key=(i['year'],i['number'])
        if key in nums or i['url'] in urls: raise ValueError('duplicate number/url')
        nums.add(key);urls.add(i['url'])
    return {'schemaVersion':1,'issues':sorted(issues.values(),key=lambda i:(i['year'],i['number']))}
def main():
    p=argparse.ArgumentParser();p.add_argument('--root',type=Path,default=Path('.'));p.add_argument('--write',action='store_true');a=p.parse_args();r=a.root
    data=build(r); old=json.loads((r/'catalog.json').read_text(encoding='utf-8')); html=(r/'index.html').read_text(encoding='utf-8'); pattern=r'(<script id="seed" type="application/json">)(.*?)(</script>)'; m=re.search(pattern,html,re.S)
    if not m: raise ValueError('seed missing')
    seed=json.dumps(data,ensure_ascii=False).replace('<','\\u003c'); new=re.sub(pattern,lambda m:m[1]+seed+m[3],html,count=1,flags=re.S)
    if a.write:
        (r/'catalog.json').write_text(json.dumps(data,ensure_ascii=False,indent=2)+'\n',encoding='utf-8');(r/'index.html').write_text(new,encoding='utf-8')
    elif old!=data or json.loads(m[2])!=data: raise ValueError('catalog/seed stale; run --write locally and review diff')
    print(f'OK: {len(data["issues"])} issues')
if __name__=='__main__': main()
