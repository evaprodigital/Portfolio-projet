# Test de niveau, validation le jour même et raccourci « je le connais déjà ».
import sys; sys.path.insert(0,'tests')
from e2e import *
TINY={'VAT','MCO','SMR','AND','LIE','MLT'}
with sync_playwright() as p:
    b=p.chromium.launch()
    for nm,vp in (('d',dict(width=1280,height=800)),('m',dict(width=390,height=844))):
        x=b.new_context(viewport=vp,reduced_motion='reduce'); g=x.new_page(); errs=[]; g.on('pageerror',lambda e:errs.append(str(e))); g.goto(URL); g.wait_for_timeout(1500)
        shot=lambda n:g.screenshot(path=f'/tmp/s/t{nm}-{n}.png'); shot('home')
        g.get_by_role('button',name='Tester mon niveau').click(); g.wait_for_timeout(400); shot('q'); n=0
        while cur(g):
            e=cur(g); t=e['target']; uid=e['uid']
            if n in (2,5,12): g.get_by_role('button',name='Je ne sais pas').click(); g.wait_for_timeout(250); n==2 and shot('miss')
            elif t in TINY: c=g.locator(f'main .map path[data-id="{t}"]').bounding_box(); g.mouse.click(c['x']+c['width']/2,c['y']+c['height']/2)
            else: tap(g,t)
            if n==0: g.wait_for_timeout(150); shot('ok')
            g.wait_for_function("u=>{const s=JSON.parse(localStorage.getItem('flag-quest:v1')).session;return s.i>=s.items.length||s.items[s.i].uid!==u}",arg=uid,timeout=5000); g.wait_for_timeout(130); n+=1
        g.wait_for_timeout(200); shot('res'); col=[i for i,v in g.evaluate(ST)['countries'].items() if v['collectedAt']]; print(nm,n,'questions',len(col),'validés'); assert n==45 and len(col)==42
        # leçon des pays ratés, puis validation immédiate
        g.get_by_role('button',name='Apprendre la suite').click(); g.wait_for_timeout(300)
        assert cur(g)['type']=='discover'; shot('disc'); g.get_by_role('button',name=re.compile('Je le connais déjà')).click(); g.wait_for_timeout(200)
        def run():
            k=0
            while cur(g) and k<60:
                t=solve(g); g.wait_for_timeout(100)
                if g.get_by_role('button',name=re.compile('Ajouter|Suivant \\(')).count(): g.get_by_role('button',name=re.compile('Ajouter|Suivant \\(')).click()
                if t!='discover': cont(g)
                k+=1
        run(); g.wait_for_timeout(200); shot('lres'); bt=g.get_by_role('button',name='Les collectionner maintenant')
        if bt.count(): bt.click(); g.wait_for_timeout(200); run()
        g.get_by_role('button',name='Terminer').click(); s=g.evaluate(ST); c=sum(1 for v in s['countries'].values() if v['collectedAt']); print(nm,'collection',c,errs); assert c>=43 and not errs
        g.wait_for_timeout(1500); shot('home2')
        g.evaluate("localStorage.clear()"); g.reload(); g.evaluate("location.hash='apprendre'"); g.wait_for_timeout(500); shot('learn'); assert g.evaluate("document.documentElement.scrollWidth-innerWidth")<=0
        g.get_by_role('button',name='Ouvrir par un test').first.click(); g.wait_for_timeout(200); assert len(g.evaluate(ST)['session']['items'])==8; g.get_by_role('button',name=re.compile('^Terminer')).click(); g.wait_for_timeout(200); shot('zero')
        x.close()
    b.close()
