"""Build the public Studio 16 assets from a flat, unmodified hosting export.

Usage: python3 studio/build.py path/to/export path/to/output
The existing host is the source of the legacy scripts and bundled Three.js.
Fail closed on missing integration points. Never copy PHP or private settings.
"""
from pathlib import Path
import sys

here = Path(__file__).parent
source, out = map(Path, sys.argv[1:])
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


def wardrobe(s):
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
    # Reuse the quote's view generator, including its restoration of the active bay.
    s = replace(s, "field('price').onclick=()=>{", "window.closetViews17=()=>{")
    return replace(s, " window.ksQuote('closet',", """ return views;
};
field('price').onclick=()=>{
 const views=window.closetViews17();
 if(!views)return;
 window.ksQuote('closet',""")


def suite(s):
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
    return replace(s, " ksQuote(kind,{summary,", """ return views;
 };
 form.onsubmit=e=>{e.preventDefault();const views=window.otherViews17();
 ksQuote(kind,{summary,""")


def orbit(s):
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
    return s


def controls(s):
    catalog = s[s.index('const catalogs = ')+len('const catalogs = '):s.index(';\n\n  const panel')]
    return '\n'.join((here / name).read_text() for name in ['finishes.js','wardrobe.js','controls.js']) + f"""
installStudio({catalog});
""" + '\n'.join((here / name).read_text() for name in ['sheets.js','workspace.js'])


def sheet(s):
    s = section(s, '  function decorateDoor()', '  function renderGuide()', '')
    s = replace(s, '    decorateDoor();', '')
    s = replace(s, '    d.units.forEach(', '    d.units.slice(0,d.shape+1).forEach(')
    s = replace(s, '  function openSheet() {', '''  function openSheet() {
    if (window.openSheets17) return window.openSheets17();''')
    return replace(s, "q('#detail4')?.textContent", "q(kind()==='closet'?'#printspec':'#detail4')?.textContent")


assets = {
    'desk10/plan.js': wardrobe, 'desk10/suite.js': suite, 'model15.js': orbit,
    'pro15.js': sheet, 'pro16.js': controls,
    'pro16.css': lambda s: section(s, '  html.proDesk #atelier :is(#sk4,#cabinet)', '\n}', '') + '\n' + '\n'.join(
        (here / name).read_text() for name in ['controls.css','workspace.css','sheets.css']),
}
results = {path: fn((source / Path(path).name).read_text()) for path, fn in assets.items()}
for path, result in results.items():
    target = out / path
    target.parent.mkdir(parents=True, exist_ok=True)
    target.write_text(result)
