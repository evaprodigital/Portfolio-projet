# Parcours de bout en bout dans Chromium. Usage : python3 tests/e2e.py (après npm run build)
import json, os, sys, re
from playwright.sync_api import sync_playwright
URL='file://'+os.path.abspath('dist/index.html'); OUT='/tmp/s/'
C={c['id']:c for c in json.load(open('src/data/generated/countries.json'))}
FR={c['fr']:i for i,c in C.items()}
ST="JSON.parse(localStorage.getItem('flag-quest:v1'))"
def cur(g): s=g.evaluate(ST)['session']; return s['items'][s['i']] if s and s['i']<len(s['items']) else None
def capital(): return dict(FRA=(2.35,48.8),ESP=(-3.7,40.4),ITA=(12.5,42.3),BEL=(4.6,50.7),DEU=(10.5,51),GBR=(-1.5,52.6),PRT=(-8,39.5),CHE=(8,46.8),IRL=(-8,53.2),NLD=(5.6,52.2))
def tap(g,id,shots=None):
    # Trouve le pays par son tracé, comme le ferait un joueur qui le voit.
    p=g.evaluate("""id=>{const e=document.querySelector(`main .map path[data-id="${id}"]`);const s=e.ownerSVGElement,m=e.getScreenCTM(),n=e.getTotalLength(),b=s.getBoundingClientRect();const r=e.getBoundingClientRect();
      for(let i=0;i<4000;i++){const x=r.left+Math.random()*r.width,y=r.top+Math.random()*r.height;if(x<b.left+5||x>b.right-70||y<b.top+60||y>b.bottom-5)continue;if(document.elementFromPoint(x,y)===e)return [x,y]}return null}""",id)
    assert p, 'introuvable '+id
    g.mouse.click(*p)
def solve(g,wrong=False):
    e=cur(g); t=e['type']; n=C[e['target']]['fr']
    if t=='discover': g.get_by_role('button',name='J’ai bien observé').click(); return t
    if t in('qcm','blank'): i=e['options'].index(e['target']); g.locator('main .opt').nth((i+1)%4 if wrong else i).click()
    elif t=='inverse': i=e['options'].index(e['target']); g.locator('main .opt').nth((i+1)%4 if wrong else i).click()
    elif t=='free': g.fill('#pays','Zzz' if wrong else n.lower()); g.keyboard.press('Enter')
    elif t in('locate','locateFlag'):
        g.wait_for_timeout(120)
        if wrong: g.get_by_role('button',name='Je ne sais pas').click()
        else: tap(g,e['target'])
    g.wait_for_timeout(60)
    return t
def cont(g): g.get_by_role('button',name='Continuer',exact=True).click(); g.wait_for_timeout(40)
def main():
    with sync_playwright() as p:
        b=p.chromium.launch(args=['--use-gl=swiftshader','--enable-webgl','--ignore-gpu-blocklist'])
        for name,vp,touch in (('d',dict(width=1280,height=800),False),('m',dict(width=390,height=844),True)):
            x=b.new_context(viewport=vp,reduced_motion='reduce',has_touch=touch); g=x.new_page(); errs=[]
            g.on('pageerror',lambda e:errs.append(str(e))); g.on('console',lambda m:errs.append(m.text) if m.type=='error' else None)
            shot=lambda n,**k:g.screenshot(path=f'{OUT}{name}-{n}.png',**k)
            g.goto(URL); g.wait_for_timeout(2500); shot('home0')
            g.get_by_role('button',name='Commencer mon exploration').click(); g.wait_for_timeout(300)
            seen=set(); first=True; guard=0
            while cur(g) and guard<80:
                guard+=1; t=cur(g)['type']
                if t not in seen: shot('ex-'+t)
                w= t=='locate' and first
                if w: first=False
                solve(g,w)
                if t!='discover':
                    if t not in seen: g.wait_for_timeout(300); shot('fb-'+t)
                    cont(g)
                seen.add(t)
                if guard==9: g.reload(); g.wait_for_timeout(900); assert cur(g), 'reprise'; assert g.locator('main .opt, main h1').count()
            shot('result'); g.get_by_role('button',name='Terminer').click()
            s=g.evaluate(ST); L=[k for k,v in s['countries'].items() if v['flag']['learned'] and v['geo']['learned']]; print(name,'appris',L,'xp',s['xp'],'questions',guard); assert len(L)==4
            g.get_by_role('button',name='Réglages').click(); shot('settings'); g.get_by_role('button',name='Avancer d’un jour').click(); g.get_by_role('button',name='Fermer').click()
            g.evaluate("location.hash='revisions'"); g.wait_for_timeout(300); shot('rev'); g.get_by_role('button',name='Commencer').click(); g.wait_for_timeout(200)
            k=0
            while cur(g) and k<40: 
                solve(g); g.wait_for_timeout(60)
                if g.get_by_role('button',name=re.compile('collection|Suivant')).count():
                    if k<99 and not os.path.exists(OUT+name+'-unlock.png'): g.wait_for_timeout(200); shot('unlock')
                    g.get_by_role('button',name=re.compile('Ajouter|Suivant')).click()
                cont(g); k+=1
            g.get_by_role('button',name='Terminer').click(); s=g.evaluate(ST); col=[i for i,v in s['countries'].items() if v['collectedAt']]; print(name,'collection',col); assert len(col)==4
            for h in ('accueil','explorer','apprendre','jouer','collection','statistiques','revisions'):
                g.evaluate(f"location.hash='{h}'"); g.wait_for_timeout(1500 if h=='accueil' else 400); shot(h,full_page=h not in('accueil',))
                o=g.evaluate("document.documentElement.scrollWidth-innerWidth"); assert o<=0,(h,o)
            shot('x'); g.evaluate("location.hash='explorer'"); g.wait_for_timeout(300); g.get_by_role('button',name='Europe',exact=True).click(); g.wait_for_timeout(600); shot('europe'); g.get_by_role('button',name='Asie',exact=True).click(); g.wait_for_timeout(400); shot('asie')
            g.evaluate("location.hash='collection'"); g.wait_for_timeout(300); g.get_by_role('button',name=re.compile('^Drapeau : la France|France')).first.click(); g.wait_for_timeout(400); shot('sheet')
            g.get_by_role('button',name='Fermer').click()
            g.evaluate("location.hash='jouer'"); g.wait_for_timeout(200)
            for m in ('Quiz drapeaux','Association','Mémoire','Trouve le pays','Drapeau mystère','Pays voisins','Carte vierge','Continent mystère','Chrono','Défi géographique','Expert','Aléatoire'):
                g.locator('button',has=g.get_by_text(m,exact=True)).first.click(); g.wait_for_timeout(350); shot('g-'+m.split()[0]+m.split()[-1])
                g.get_by_role('button',name='Quitter la session').click(); g.get_by_role('button',name='Arrêter la session').click(); g.wait_for_timeout(100)
            print(name,'erreurs',errs); assert not errs
            x.close()
        b.close()
if __name__=='__main__': main()
