# Joue chaque type d'exercice jusqu'au bout, micro-États et clavier compris.
import json, os, sys
sys.path.insert(0,'tests'); from e2e import URL, ST, cur, tap, C
from playwright.sync_api import sync_playwright
def ses(items,**k): return dict(kind='game',title='Test',items=[dict(uid=f'u{i}',**e) for i,e in enumerate(items)],i=0,right=0,total=0,xp=0,misses=[],pending={},**k)
with sync_playwright() as p:
    b=p.chromium.launch(); g=b.new_page(viewport=dict(width=1280,height=800),reduced_motion='reduce'); errs=[]; g.on('pageerror',lambda e:errs.append(str(e)))
    g.goto(URL)
    def load(x): g.evaluate("s=>{const k='flag-quest:v1';const o=JSON.parse(localStorage.getItem(k)||'{\"v\":1,\"countries\":{}}');o.session=s;localStorage.setItem(k,JSON.stringify(o))}",x); g.reload(); g.wait_for_timeout(500)
    res=lambda: g.evaluate(ST)['session']['right']
    cont=lambda: (g.get_by_role('button',name='Continuer',exact=True).click(),g.wait_for_timeout(150))
    tiny=['VAT','MCO','SMR','AND','LIE','MLT','LUX','RUS','CYP','ISL']
    load(ses([dict(type='locate',target=t) for t in tiny]))
    for n,t in enumerate(tiny):
        c=g.locator('main .map path[data-id="%s"]'%t).bounding_box(); g.mouse.click(c['x']+c['width']/2,c['y']+c['height']/2) if t in tiny[:6] else tap(g,t); g.wait_for_timeout(80)
        assert res()==n+1,(t,c)
        if t=='VAT': g.screenshot(path='/tmp/s/y-vat.png')
        cont()
    load(ses([dict(type='locate',target='FRA')])); g.mouse.click(900,650); g.wait_for_timeout(200); g.screenshot(path='/tmp/s/y-miss.png')
    load(ses([dict(type='locate',target='DEU')])); g.locator('main .map > svg').focus()
    for k in ['ArrowLeft','ArrowRight','+','+']: g.keyboard.press(k)
    g.wait_for_timeout(100); g.screenshot(path='/tmp/s/y-kb.png'); g.keyboard.press('Enter'); g.wait_for_timeout(100); assert cur(g); assert g.evaluate(ST)['session']['total']==1
    load(ses([dict(type='neighbours',target='GRC')]))
    for n in ('ALB','MKD','BGR','TUR'): tap(g,n); g.wait_for_timeout(120)
    g.get_by_role('button',name='Valider 4 pays').click(); g.wait_for_timeout(200); assert res()==1; g.screenshot(path='/tmp/s/y-nei.png')
    ids=['FRA','ITA','DEU','POL']; load(ses([dict(type='match',target='FRA',options=ids)]))
    for i in ids:
        a=[x for x in g.locator('main .opt').all() if x.locator('img').count()]; from re import search
        src=g.evaluate("id=>id",i); flag=[x for x in a if x.locator('img').get_attribute('alt').endswith({'FRA':'bleu, blanc, rouge','ITA':'vert, blanc, rouge','DEU':'noir, rouge, or','POL':'blanc, rouge'}[i]) and (i!='POL' or 'couleurs blanc' in x.locator('img').get_attribute('alt'))][0]
        flag.click(); g.locator('main .opt',has_text=C[i]['fr']).click(); g.wait_for_timeout(60)
    g.wait_for_timeout(150); assert res()==1
    load(ses([dict(type='memory',target='FRA',options=ids)]))
    cards=g.locator('main .scene.relative'); seen={}
    n=cards.count(); assert n==8
    names={v:k for k,v in {'FRA':'Drapeau aux couleurs bleu, blanc, rouge','ITA':'Drapeau aux couleurs vert, blanc, rouge','DEU':'Drapeau aux couleurs noir, rouge, or','POL':'Drapeau aux couleurs blanc, rouge'}.items()}|{C[i]['fr']:i for i in ids}
    for i in range(0,8,2):
        for j in (i,i+1): cards.nth(j).click(force=True); g.wait_for_timeout(40); seen[j]=names[cards.nth(j).get_attribute('aria-label')]
        g.wait_for_timeout(1250)
    for i in ids:
        pr=[j for j in seen if seen[j]==i]
        if cards.nth(pr[0]).is_disabled(): continue
        for j in pr: cards.nth(j).click(force=True); g.wait_for_timeout(40)
        g.wait_for_timeout(700)
    assert res()==1
    load(ses([dict(type='qcm',target='FRA',options=ids)],timeLeft=3,endless=dict(level='facile',mode='chrono'),mode='chrono'))
    for _ in range(4):
        e=cur(g); 
        if not e or g.locator('main .opt').count()==0: break
        g.locator('main .opt').nth(e['options'].index(e['target'])).click(); g.wait_for_timeout(650)
    g.wait_for_timeout(2500); g.get_by_role('button',name='Terminer').wait_for(timeout=3000); g.screenshot(path='/tmp/s/y-chrono.png')
    load(ses([dict(type='continent',target='JPN',options=['europe','asie','afrique','amerique-nord','amerique-sud','oceanie'])])); g.locator('main .opt').nth(1).click(); g.wait_for_timeout(200); assert res()==1; g.screenshot(path='/tmp/s/y-cont.png')
    print('jeux ok',errs); assert not errs; b.close()
