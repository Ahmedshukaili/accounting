"""Build the public studio assets from a flat, unmodified hosting export.

Usage: python3 studio/build.py path/to/export path/to/assets [path/to/private]
The optional third folder receives the admin PHP tree, relative to the web root.
The existing host is the source of the legacy scripts and bundled Three.js.
Fail closed on missing integration points. Never copy PHP or private settings.
"""
from hashlib import sha256
from importlib import util
from pathlib import Path
import re
import sys

sys.dont_write_bytecode = True

here = Path(__file__).parent


def feature(name):
    spec = util.spec_from_file_location(name, here / f"{name}.py")
    module = util.module_from_spec(spec)
    spec.loader.exec_module(module)
    return module


FEATURES = ['kitchen18', 'closet18', 'leaves18', 'doors18', 'fronts18', 'tall18', 'cook18']
kitchen18, closet18, leaves18, doors18, fronts18, tall18, cook18 = map(feature, FEATURES)
source, out = map(Path, sys.argv[1:3])
private = Path(sys.argv[3]) if len(sys.argv) > 3 else None
if source.resolve() == out.resolve():
    raise ValueError("Keep the original export separate")


def replace(text, old, new):
    if text.count(old) != 1:
        raise ValueError(f"Expected a unique anchor: {old}")
    return text.replace(old, new)


def section(text, start, end, new):
    a = text.index(start)
    b = text.index(end, a)
    return text[:a] + new + text[b:]


def shared_wardrobe(s):
    # Shared18 comes from calculators/studio-settings.js: the limits, defaults and finishes management saved.
    s = replace(s, "const initial=()=>({", """if(window.Shared18)Shared18.tones=tones.map(t=>t[3]);
const shared18=base=>window.Shared18?.start('closet',base)||base,sizes18=()=>window.Shared18?.sizes()||['100–450','150–340'];
const initial=()=>shared18({""")
    s = replace(s, " applyFilter();field('finish')", " applyFilter();window.Shared18?.closet(model);field('finish')")
    a = s.index("tr('أدخل أرقامًا صحيحة.")
    b = s.index(");", a) + 1
    return s[:a] + """tr('أدخل أرقامًا صحيحة. العرض '+sizes18()[0]+' والارتفاع '+sizes18()[1]+' سم.','Whole centimetres only. Width '+sizes18()[0]+', height '+sizes18()[1]+'.')""" + s[b:]


def shared_suite(s):
    s = replace(s, "sink:0,upper:3,led:1};", "sink:0,upper:3,led:1};d=window.Shared18?.start(kind,d)||d;")
    s = replace(s, "const choices=Array.isArray(a);", "const choices=Array.isArray(a);if(!choices&&window.Shared18)[a,b]=Shared18.limits(kind,k,a,b,d[k]);")
    return replace(s, "Mat6.bind(form,!K);", "Mat6.bind(form,!K);window.Shared18?.gallery(form,kind);")


def wardrobe(s):
    s = shared_wardrobe(s)
    s = replace(s, "model=initial();step", "model={...initial(),custom16:{}};step")
    s = replace(s, "model={...initial(),shape", "model={...initial(),custom16:{},shape")
    s = replace(s, "const lengths=()=>", """window.styleCloset16=(data,id,record)=>{
 if(!data){StudioFinish.initial('closet',model);render();return}
 if(!valid())return;
 const apply=()=>{
   model.custom16=data;
   model.led=+!!data.light;
   if(['front','pullShape','paint'].includes(id)||id==='tint'&&model.door==='glass'||id==='mirror'&&data.mirror===2)mode=1;
   else if(!['runner','note','project','room'].includes(id))mode=0;
   if(id==='pullShape'&&model.handles===2)model.handles=0;
 };
 if(record)change(apply);else{apply();render()}
};
const lengths=()=>""")
    s = replace(s, "function render(){", """function render(){
 window.StudioFinish?.initial('closet',model);""")
    s = replace(s, "change(()=>model.tone=i)", "change(()=>{model.tone=i;if(model.custom16)delete model.custom16.paint;mode=1})")
    s = replace(s, "else model[id]=v;", """else model[id]=v;
 if(id==='led'&&model.custom16)model.custom16.light=v;
 if(id==='door'&&model.custom16)model.custom16.mirror=0;""")
    s = replace(s, "tr('دافئة','Warm')", "tr('تشغيل','On')")
    s = replace(s, "c=tones[m.tone][2]", "o=m.custom16||{},fx=window.StudioFinish,c=fx?fx.paint(o.paint,tones[m.tone][2]):tones[m.tone][2]")
    s = replace(s, "s+=rect(0,0,w,h,c)+rect(2,h-6,w-4,6,'#251911');", """const toe=[8,10,12][o.plinthH||0];
 s+=rect(0,0,w,h,c)+rect(2,h-toe,w-4,toe,'#251911');""")
    s = replace(s, ",bottom=h-8-drawers*15;", """,floor=h-toe-drawers*15;
 const storage=fx?.storage(m,i,u,z,floor);
 const bottom=storage?.bottom??floor;""")
    s = replace(s, "s+=rect(u,3,z,h-11,'url(#shadow)')+rect(u,3,z,h-11,'url(#vein)');", """const back=['#e6dece',c,'#986443'][o.interior??1];
 s+=rect(u,3,z,h-toe-3,back)+rect(u,3,z,h-toe-3,'url(#shadow)');
 if(storage)s+=storage.s;""")
    s = replace(s, "if(m.led)s+=", "if(!fx&&m.led)s+=")
    s = replace(s, "s+=plank(top+space*.13)+rect(u,top+space*.22,z,2,'#d7c2a5');", """const rail=cnt===1?Math.min(bottom-14,Math.max(16,h-[160,180,200][o.rail??1])):top+space*.22;
 s+=plank(Math.max(5,rail-12))+rect(u,rail,z,2,'#d7c2a5');""")
    s = replace(s, "+(top+space*.22)+", "+rail+")
    s = replace(s, "Math.min(space/142,1.25)", "Math.min((top+space-rail)/100,1.25)")
    s = replace(s, "rect(u,bottom+j*15,z,14,c)+rect(mid-7,bottom+j*15+3,14,1.5,'#26160e');",
                """rect(u,floor+j*15,z,14,c)+rect(mid-7,floor+j*15+3,14,1.5,'#26160e');
 if(fx&&i===run.length-1)s+=fx.mirror(u,z,bottom,o);""")
    s = replace(s, "for(let i=0;i<doors;i++){", """if(fx)s+=fx.front(m,doors,w,h-toe,c,glass);
 else for(let i=0;i<doors;i++){""")
    s = replace(s, "finish:tones[model.tone][2],mode", "finish:c,mode,arm,bay")
    s = replace(s, "field('cabinet').innerHTML=Mat6.decorate(s,'closet');",
                "field('cabinet').innerHTML=Mat6.decorate(s,'closet');window.Decor18?.apply(model,'closet',field('cabinet'));")
    # Reuse the quote's view generator, including its restoration of the active bay.
    s = replace(s, "field('price').onclick=()=>{", "window.closetViews17=()=>{")
    s = replace(s, " window.ksQuote('closet',", """ return views;
};
field('price').onclick=()=>{
 const views=window.closetViews17();
 if(!views)return;
 window.ksQuote('closet',""")
    return leaves18.patch(fronts18.patch(closet18.patch(s, replace, section), replace, section), replace, section)


def suite(s):
    s = shared_suite(s)
    s = replace(s, "const snapshot=document.createElement('button');", "window.ksImage=renderImage;\nconst snapshot=document.createElement('button');")
    s = replace(s, "svg.innerHTML=draw(K&&plan,K?Editor8.arm:0,true);",
                "svg.innerHTML=draw(K&&plan,K?Editor8.arm:0,true);if(K)window.Decor18?.apply(d,'kitchen',svg);else window.DoorPick18?.apply(d,kind,svg);")
    s = replace(s, "views[0][1].innerHTML=draw(false);",
                "views[0][1].innerHTML=draw(false);if(K)window.Decor18?.apply(d,'kitchen',views[0][1]);else window.DoorPick18?.apply(d,kind,views[0][1]);")
    s = replace(s, "side.innerHTML=draw(false,i);",
                "side.innerHTML=draw(false,i);window.Decor18?.apply(d,'kitchen',side);")
    s = replace(s, "v.innerHTML=draw(true);",
                "v.innerHTML=draw(true);")
    s = replace(s, "ctx.fillRect(0,0,960,651);ctx.drawImage(img,0,0);", "ctx.fillRect(0,0,960,651);await Mark18.sign(ctx,img,0,0,960,651);")
    s = replace(s, "states[kind]=d}", """try{d.custom16=JSON.parse(sessionStorage.getItem(key))?.custom16}catch{}
 states[kind]=d}
 window.StudioFinish?.initial(kind,d);""")
    s = replace(s, "function update(){", """window.styleOther16=(data,id,record)=>{
   if(!form.checkValidity())return;
   if(data){
     if(K&&record)Editor8.remember(d);
     d.custom16=data;
     if(K){
       d.led=+!!data.light;form.elements.led.value=d.led;
       if(id==='handle'&&d.pull===3&&data.handle!==3)d.pull=form.elements.pull.selectedIndex=0;
       if(!['soft','fridge','bin','cutlery','project','room','note'].includes(id))plan=false;
     }
   }
   StudioFinish.initial(kind,d);update();
 };
 function update(){""")
    s = replace(s, "if(K)Editor8.remember(d);if(e.target.name", """if(K)Editor8.remember(d);
 if(d.custom16){
   const name=e.target.name;
   if(name==='tone')delete d.custom16.paint;
   if(name==='upper')delete d.custom16.upperPaint;
   if(name==='led')d.custom16.light=+e.target.value;
   if(name==='pull'&&d.custom16.handle===3)d.custom16.handle=0;
   if(['tone','upper','look','led','pull'].includes(name))plan=false;
 }
 if(e.target.name""")
    s = replace(s, "const w=K&&!top?", "const fx=window.StudioFinish,o=d.custom16||{};\n const w=K&&!top?")
    s = replace(s, "if(!K){\n r(-5", """const capture=draw=>(...args)=>{const saved=s;s='';draw(...args);const part=s;s=saved;return part};
 const leaf=capture(panel);
 if(fx&&!K){
 return Mat6.decorate(fx.door({...d,kind:E?'exterior-door':'interior-door'},N,leaf),'sketch')
 }
 if(!K){
 r(-5""")
    s = replace(s, "if(m.b===2){r(x+4,6", """if(fx)s+=fx.planUnit(x,u,t,m,o);
 else if(m.b===2){r(x+4,6""")
    s = replace(s, "if(m.b===3){r(x+3,4", "if(!fx&&m.b===3){r(x+3,4")
    s = replace(s, " }else{\n r(0,0,w,h,'#e3dbcc');", """ }else if(fx){
 const size=capture((cx,u)=>{if(u*z>31)label(cx,h+17/z,u)});
 s+=fx.kitchen(d,runIndex,w,leaf,(i,x,u)=>hit(runIndex,i,x,0,u,h),size);
 }else{
 r(0,0,w,h,'#e3dbcc');""")
    s = replace(s,"Object.assign(d,{shape:1","Object.assign(d,{custom16:{light:1},shape:1")
    s = replace(s, "window.ksOther={...d,kind,lengths,leaves}", "window.ksOther={...d,kind,lengths,leaves,plan}")
    s = replace(s, "form.onsubmit=e=>{e.preventDefault();const views=", "window.otherViews17=()=>{const views=")
    s = replace(s, " ksQuote(kind,{summary,", """ return views;
 };
 form.onsubmit=e=>{e.preventDefault();const views=window.otherViews17();
 ksQuote(kind,{summary,""")
    s = tall18.patch(kitchen18.patch(s, replace, section), replace, section)
    return doors18.patch(s, replace, section)


def orbit(s):
    s = replace(s, 'function p(J,R){let K=',
                'function p(J,R){let sw=window.Decor18?.canvas(J)||window.DoorPick18?.canvas(J);if(sw){let key=sw.key||J;if(!d.has(key)){let H=new qi(sw);H.colorSpace=ve,H.anisotropy=4,d.set(key,H)}return d.get(key)}let K=')
    s = replace(s, 'let Ot=Q+tt;_.has(Ot)||_.set(Ot,new nr({color:p(Q,tt)?16777215:Q,map:p(Q,tt),',
                'let map18=p(Q,tt),Ot=Q+tt+(map18?map18.uuid:"");_.has(Ot)||_.set(Ot,new nr({color:map18?16777215:Q,map:map18,')
    s = replace(s, 'function J(R){X();',
                'function J(R){window.Decor18?.prepare(R);window.DoorPick18?.prepare(R);X();')
    s = replace(s, 'z=H?R.finish:K?f[R.tone]:Doors.woods[R.tone][2]',
                'options16=R.custom16||{},base16=H?R.finish:K?f[R.tone]:Doors.woods[R.tone][2],z=window.StudioFinish?.paint(options16.paint,base16)||base16')
    if s.count('f[R.upper]') != 2:
        raise ValueError('Unexpected upper cabinet material')
    s = s.replace('f[R.upper]', '(window.StudioFinish?.paint(options16.upperPaint,f[R.upper])||f[R.upper])')
    s = replace(s,'let Y=[m,x,"#bfc2c4"][R.metal]', 'let trim16=window.StudioFinish?.paint(options16.trim,z)||z,Y=[m,x,"#bfc2c4"][R.metal]')
    s = replace(s,'7,Q,15,z,!0);w(-7,Q,-5,dt+14,7,15,z,!0)', '7,Q,15,trim16,!0);w(-7,Q,-5,dt+14,7,15,trim16,!0)')
    s = replace(s,'R.pull!==3&&w(L+k*.32,ot,tt+1,k*.36,2,3,[x,m,"#cdd1d2"][R.pull])',
                '''R.pull!==3&&options16.handle!==3&&w(L+(options16.handle===1?k/2-2:options16.handle===2?1:k*.32),ot,tt+1,options16.handle===1?4:options16.handle===2?k-2:k*.36,options16.handle===1?4:2,3,[x,m,"#cdd1d2"][R.pull])''')
    s = replace(s,'w(L+4,91,6,k-8,1,tt-11,"#888987"),w(L+k/2,92,5,3,25,3,x),w(L+k/2,115,5,3,3,19,x),w(L+k/2,109,21,3,7,3,x)',
                '''options16.sink!==2&&(()=>{const tap=["#c5ced0",x,"#b87a47",m][options16.tap||0],n=options16.sink===1?2:1;for(let j=0;j<n;j++)w(L+4+j*(k-8)/n,91,6,(k-8)/n-1,1,tt-11,"#888987");w(L+k/2,92,5,3,25,3,tap);w(L+k/2,115,5,3,3,19,tap);w(L+k/2,109,21,3,7,3,tap)})()''')
    s = replace(s,'w(0,87,0,ct,4,tt+2,v);', '''w(0,87,0,ct,4,tt+2,v);
 if(options16.splash)w(0,91,0,ct,options16.splash===1?10:57,1.5,v);
 if(options16.wall)w(0,0,-1,ct,Q,1,window.StudioFinish?.paint(options16.wall,"#e3dbcc")||"#e3dbcc");''')
    s = replace(s,'g?"#809ca6":z,!g),g&&Tt', 'options16.mirror===2&&$===Math.floor((k-1)/2)?"#c7dee4":g?"#809ca6":z,!g),g&&Tt')
    for module in [kitchen18, closet18, doors18, fronts18, leaves18, tall18, cook18]:
        if hasattr(module, 'orbit'):
            s = module.orbit(s, replace, section)
    return s


def controls(s):
    catalog = s[s.index('const catalogs = ')+len('const catalogs = '):s.index(';\n\n  const panel')]
    finishes = (here / 'finishes.js').read_text()
    if hasattr(doors18, 'finishes'):
        finishes = doors18.finishes(finishes, replace, section)
    parts = [(here / name).read_text() for name in ['mark18.js', 'wardrobe.js', 'decors.js', 'doors.js', 'controls.js', *(f'{f}.js' for f in FEATURES), 'cold18.js', 'parts18.js', 'extras18.js']]
    return '\n'.join([finishes, *parts]) + f"""
installStudio({catalog});
""" + '\n'.join((here / name).read_text() for name in ['sheets.js','workspace.js','request18.js'])


def editor(s):
    return cook18.editor(tall18.editor(s, replace), replace)


def sheet(s):
    s = cook18.sheet(tall18.sheet(s, replace), replace)
    s = section(s, '  function decorateDoor()', '  function renderGuide()', '')
    s = replace(s, '    decorateDoor();', '')
    s = replace(s, '    d.units.forEach(', '    d.units.slice(0,d.shape+1).forEach(')
    s = replace(s, '  function openSheet() {', '''  function openSheet() {
    if (window.openSheets17) return window.openSheets17();''')
    # Customers never receive rates or an estimate in the studio.
    s = section(s, '  const stoneMap = [', '  function renderSpec()', '')
    s = replace(s, "    const price = estimate(d);\n", '')
    s = section(s, "      + (price ?", "      + (kind() === 'kitchen'", '')
    s = section(s, "      + '<p>' + t('التقدير", "    const btn =", "      + '<p>' + t('الرسم للتوضيح، والتأكيد النهائي بعد المعاينة.', 'The drawing is for review. Final confirmation follows the site visit.') + '</p>';\n")
    s = replace(s, '  loadPrices();\n', '')
    return replace(s, "q('#detail4')?.textContent", "q(kind()==='closet'?'#printspec':'#detail4')?.textContent")


def handoff(s):
    # The calculator shows a total only once the customer reaches its result step.
    s = section(s, '  function showEstimate(box)', "  window.addEventListener('DOMContentLoaded'", '')
    s = replace(s, '      setTimeout(() => showEstimate(box), 50);\n', '')
    # The calculator already adds its sliding surcharge for this door type; the feature would charge it twice.
    s = replace(s, "      if (d.type === 'sliding') clickCard('.item-card[data-feature=\"feature_69b48336ea3a8\"]');\n", '')
    s = replace(s, 'Dimensions and finishes were applied, and the estimate uses those values.', 'Dimensions and finishes were applied. Review them, then complete the steps to request your quote.')
    return replace(s, 'نُقلت المقاسات والخامات، وحُسب التقدير من هذه القيم.', 'نُقلت المقاسات والخامات. راجعها ثم أكمل الخطوات لطلب عرض السعر.')


def presentation(s):
    # Side-by-side comparison lives in the admin include, not in public assets.
    s = replace(s, 'const saved=new Map()\n', '')
    s = section(s, " button(actions,saved.has(kind())", " button(actions,t('↗ لوحة العرض'", '')
    s = replace(s, '()=>show(false)', 'show')
    s = replace(s, "image.alt=a.name;imgs.push(image)", "image.alt=a.name;imgs.push(image);Mark18.over(box)")
    s = replace(s, "imgs.forEach((im,j)=>{const x=1320*(list.length-1-j);ctx.drawImage(im,x+20,94,1280,868);ctx.fillText(im.previousSibling.textContent,x+660,1004)})",
                "for(const [j,im] of imgs.entries()){const x=1320*(list.length-1-j);await Mark18.sign(ctx,im,x+20,94,1280,868);ctx.fillText(im.previousSibling.textContent,x+660,1004)}")
    s = replace(s, 'function show(pair){', 'function show(){')
    s = replace(s, 'const list=pair?[saved.get(kind()),now]:[now]', 'const list=[now]')
    s = replace(s, "(pair?(j?t('بعد','After'):t('قبل','Before')):t('الرسم الحالي','Current drawing'))", "t('الرسم الحالي','Current drawing')")
    return replace(s, "if(q('#rates10'))q('#rates10').open=false\n", '')


def viewer(s, model):
    # The loader fetches the model by a fixed name, so pin it to the build it was released with.
    s = replace(s, "import('./model15.js')", f"import('./model15.js?v=18-{sha256(model.encode()).hexdigest()[:12]}')")
    return replace(s, "tr(' سم　|　غرفة تقديرية ',' cm　|　Illustrative room ')",
                   "(design.room18?.on&&window.Kitchen18?tr(' سم　|　غرفتك ',' cm　|　Your room '):tr(' سم　|　غرفة تقديرية ',' cm　|　Illustrative room '))")


assets = {
    'desk10/plan.js': wardrobe, 'desk10/suite.js': suite, 'desk10/editor.js': editor, 'model15.js': orbit,
    'pro14.js': presentation, 'pro15.js': sheet, 'pro16.js': controls,
    'design/transfer.js': handoff,
    'design/settings.js': None,
    'pro16.css': lambda s: s[:s.index('@media(min-width:930px)')] + '\n' + '\n'.join(
        (here / name).read_text() for name in ['controls.css','workspace.css','sheets.css', *(f'{f}.css' for f in FEATURES),'site18.css','mark18.css']),
}
results = {path: fn((source / Path(path).name).read_text()) if fn else (here.parent / 'calculators/studio-settings.js').read_text()
           for path, fn in assets.items()}
results['view15.js'] = viewer((source / 'view15.js').read_text(), results['model15.js'])
# Public files must not carry rates, an estimate or the comparison tool.
PRIVATE = re.compile(r'studio_prices|studio_estimate|priceBook|price_all|base_price|\bOMR\b|ر\.ع|تقدير السعر|Estimate from|compare14|pin14|مقارن|\bcompar(?:e|ison)\b', re.I)
for path, result in results.items():
    if path != 'model15.js' and (leak := PRIVATE.search(result)):
        raise ValueError(f'Private feature in {path}: {leak[0]}')
for path, result in results.items():
    target = out / path
    target.parent.mkdir(parents=True, exist_ok=True)
    target.write_text(result)

if private:
    script = '\n'.join((here / name).read_text() for name in ['nest18.js', 'workshop18.js', 'admin18.js'])
    style = (here / 'admin18.css').read_text()
    if '<?' in script + style or '</script' in script or '</style' in style:
        raise ValueError('Admin assets cannot be embedded safely')
    guard = "<?php if (!defined('SINDIAN_STUDIO_ADMIN') || SINDIAN_STUDIO_ADMIN !== true) { http_response_code(403); exit; } ?>"
    files = {
        'acounting/woodwork/includes/studio_admin18.php': f'{guard}<style>{style}</style><script>{script}</script>',
        'acounting/woodwork/includes/studio_estimate18.php': (here / 'server/estimate18.php').read_text(),
        'acounting/woodwork/studio.php': (here / 'server/studio.php').read_text(),
        'acounting/woodwork/studio_estimate.php': (here / 'server/studio_estimate.php').read_text(),
        'woodwork/handlers/studio_prices.php': (here / 'server/studio_prices.php').read_text(),
        'acounting/woodwork/includes/studio_requests18.php': (here / 'server/requests18.php').read_text(),
        'acounting/woodwork/includes/studio_request_pdf18.php': (here / 'server/request_pdf.php').read_text(),
        'acounting/woodwork/studio_requests.php': (here / 'server/studio_requests.php').read_text(),
        'acounting/woodwork/includes/studio_quotes18.php': (here / 'server/quotes18.php').read_text(),
        'acounting/woodwork/includes/quote_access18.php': (here / 'server/quote_access18.php').read_text(),
        'acounting/woodwork/studio_quote.php': (here / 'server/studio_quote.php').read_text(),
        'acounting/uploads/quotes/.htaccess': (here / 'server/quotes.htaccess').read_text(),
        'woodwork/handlers/studio_request.php': (here / 'server/studio_request.php').read_text(),
    }
    for path, result in files.items():
        (private / path).parent.mkdir(parents=True, exist_ok=True)
        (private / path).write_text(result)
