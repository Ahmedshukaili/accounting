"""Wardrobe editor and 3D anchors for real bay widths, heights and openings."""

CLEAN = """const clean18=old=>{
 const base=initial(),num=(v,lo,hi,def)=>v!=null&&v!==''&&Number.isFinite(+v)?Math.min(hi,Math.max(lo,Math.round(+v))):def,one=(v,list,def)=>list.includes(v)?v:def;
 const m={...base,shape:one(old.shape,['straight','L','U'],base.shape),door:one(old.door,['regular','glass'],base.door),depth:one(+old.depth,[40,45,50,55,60,65],base.depth),gap:one(+old.gap,[5,8,10],base.gap)};
 for(const [k,lo,hi] of [['w',100,450],['w2',100,450],['w3',100,450],['h',150,340],['glass',1,60],['handles',0,2],['tone',0,99],['led',0,1],['corner',0,3],['returnSide',0,1]])m[k]=num(old[k],lo,hi,base[k]);
 if([0,1].includes(old.fit18))m.fit18=old.fit18;else{delete m.fit18;if(window.requested18?.())m.fit18=0}
 for(const k of ['custom16','needs18','open18','clear18','take18'])if(old[k]!=null)m[k]=old[k];
 m.runs=base.runs.map((run,i)=>{
 const bays=Array.isArray(old.runs[i])?old.runs[i].slice(0,10).filter(b=>b&&typeof b==='object'):[];
 return bays.length?bays.map(b=>{
 const bay={layout:num(b.layout,0,2,0),drawers:num(b.drawers,0,4,0),shelves:num(b.shelves,1,10,4)};
 for(const k of ['w18','shelf18','rail18','use18','doors18','slide18'])if(b[k]!=null)bay[k]=b[k];
 return bay}):run});
 return m
};
"""

EDIT = """let export18=false,last18;
window.closetEdit18={
 state:()=>({model,arm,bay,mode,step}),draw,
 // Repeated key presses on one handle belong to a single undo step.
 change(fn,key){
 const now=Date.now(),join=key&&last18&&last18.key===key&&last18.size===historyStack.length&&!redo8.length&&now-last18.time<900;
 if(join){fn(model);render()}else change(()=>fn(model));
 last18=key&&{key,size:historyStack.length,time:now}
 },
 preview(fn){const keep=model;model=JSON.parse(JSON.stringify(model));try{fn(model);draw()}finally{model=keep}},
 select(i,j){arm=i;bay=j;render()},
 show(n){if(valid()){mode=n;render()}}
};
"""


def patch(s, replace, section):
    s = replace(s, "let model=initial(),arm=0", CLEAN + "let model=initial(),arm=0")
    s = replace(s, "if(old?.runs?.length===3)model=old}", "if(old?.runs?.length===3)model=clean18(old)}")
    s = replace(s, "const sizeIds=['w','w2','w3','h'];", EDIT + "const sizeIds=['w','w2','w3','h'];")

    # Presets and copies keep each bay's own width and say what the bay is for.
    s = replace(s, "tr('فساتين','Long hang'),0,0,4]", "tr('فساتين','Long hang'),0,0,4,'long']")
    s = replace(s, "tr('قمصان','Double hang'),2,0,4]", "tr('قمصان','Double hang'),2,0,4,'short']")
    s = replace(s, "tr('أحذية','Shoes'),1,0,7]", "tr('أحذية','Shoes'),1,0,7,'shoes']")
    s = replace(s, "tr('حقائب','Bags'),1,1,3]", "tr('حقائب','Bags'),1,1,3,'bags']")
    s = replace(s, "tr('ملابس مطوية','Folded'),1,3,4]", "tr('ملابس مطوية','Folded'),1,3,4,'folded']")
    s = replace(s, "for(const [label,layout,drawers,shelves] of sets)item(label,()=>{run[bay]={layout,drawers,shelves}});",
                "const own18=(to,from)=>{const {w18,doors18,slide18,...rest}=from;return {...rest,...window.Closet18?.own(to)}};\n"
                " for(const [label,layout,drawers,shelves,use18] of sets)item(label,()=>{run[bay]=own18(run[bay],{layout,drawers,shelves,...(use18?{use18}:{})});window.Closet18?.fitRails(model,arm,bay)});")
    s = replace(s, "()=>{run[bay+1<run.length?bay+1:bay-1]={...run[bay]}}",
                "()=>{const to=bay+1<run.length?bay+1:bay-1;run[to]=own18(run[to],run[bay])}")
    s = replace(s, "model.runs[arm]=a.map(()=>({...a[bay]}))",
                "model.runs[arm]=a.map(b=>{const {w18,doors18,slide18,...rest}=a[bay];return {...rest,...window.Closet18?.own(b)}})")
    s = replace(s, "if(n!==model.runs[i].length)resize(i,n)}});",
                "if(n!==model.runs[i].length)resize(i,n)}});\n window.Closet18?.sanitize(model);window.Leaves18?.sanitize(model);")
    s = replace(s, "options('shelves',nums(6,2),cfg.shelves,nums(6,2))", "options('shelves',nums(10),cfg.shelves,nums(10))")

    # Exports never carry handles, the selected bay or open leaves over the elevations.
    s = replace(s, " step=0;\n for(arm=0;", " step=0;export18=true;\n for(arm=0;")
    s = replace(s, "if(lengths().length>1){arm=0;mode=2;draw();", "if(lengths().length>1||model.open18||window.Leaves18?.any(model)){arm=0;mode=2;draw();")
    s = replace(s, "}finally{[arm,mode,step]=old;draw()}", "}finally{export18=false;[arm,mode,step]=old;draw()}")

    s = replace(s, "run=m.runs[arm],k=w/run.length;",
                "run=m.runs[arm],C18=window.Closet18,open18=m.open18&&C18,pick18=!export18&&(step===1||C18?.active()),"
                "wide18=C18?.widths(m,arm,w)||run.map(()=>w/run.length),left18=wide18.map((_,i)=>wide18.slice(0,i).reduce((a,b)=>a+b,0));")
    s = replace(s, "const u=i*k+2,z=k-3,", "const k=wide18[i],u=left18[i]+2,z=k-3,")
    s = replace(s, "for(let j=1;j<=piece.shelves;j++){const p=4+j*(bottom-5)/(piece.shelves+1);s+=plank(p);if(j%2===0)",
                "const set18=C18?.shelves(m,arm,i);\n for(let j=1;j<=piece.shelves;j++){const p=set18?h-set18[piece.shelves-j]:4+j*(bottom-5)/(piece.shelves+1);s+=plank(p);if(!piece.use18&&j%2===0)")
    s = replace(s, "3,'#af9382')}\n }else{", "3,'#af9382')}\n if(piece.use18&&C18)s+=C18.items(m,arm,i,u,z);\n }else{")
    s = replace(s, "const cnt=piece.layout===2?2:1;", "const cnt=piece.layout===2?2:1,rails18=C18?.rails(m,arm,i);")
    s = replace(s, "const rail=cnt===1?", "const rail=rails18?h-rails18[cnt-1-j]:cnt===1?")
    s = replace(s, "s+=plank(Math.max(5,rail-12))+rect(u,rail,z,2,'#d7c2a5');\n",
                "const end18=rails18&&cnt===2&&!j?h-rails18[0]-2:top+space;\n"
                " s+=(rails18&&j?'':plank(Math.max(5,rail-12)))+rect(u,rail,z,2,'#d7c2a5');\n"
                " if(piece.use18&&C18)s+=C18.garments(m,piece.use18,u,z,rail,end18);else\n")
    s = replace(s, "Math.min((top+space-rail)/100,1.25)", "Math.min((end18-rail)/100,1.25)")
    s = replace(s, """if(mode===0)s+=rect(i*k,0,k,h,"transparent",""", """if(mode===0)s+=rect(left18[i],0,k,h,"transparent",""")
    s = replace(s, "if(mode===0&&step===1)s+=text(", "if(mode===0&&pick18)s+=text(")
    s = replace(s, "if(mode===0&&step===1&&i===bay)", "if(mode===0&&pick18&&i===bay)")
    s = replace(s, "if(mode===1){\n const total=", "if(C18)s+=C18.notes(m,arm,scale,open18&&!export18);\n if(open18&&!export18)s+=C18.openLeaves(m,arm,h-toe,c);\n else if(mode===1){\n const total=")
    s = replace(s, " s+='</g>'+text(x+w*scale/2,", " if(mode===0&&!export18&&C18)s+=C18.handles(m,arm,bay,scale);\n s+='</g>'+text(x+w*scale/2,")
    s = replace(s, " field('cabinet').innerHTML=Mat6.decorate(s,'closet');",
                " const focus18=document.activeElement?.closest?.('#cabinet [data-handle]')?.dataset.handle;\n"
                " field('cabinet').innerHTML=Mat6.decorate(s,'closet');\n"
                " if(focus18)field('cabinet').querySelector('[data-handle=\"'+focus18+'\"]')?.focus({preventScroll:true});\n ")

    # Plan of an L: the frame grows only when swings or clear space are shown.
    s = replace(s, "const scale=Math.min(486/g.w,330/g.b);",
                "const box18=open18?open18.bounds(m):[0,0,g.w,g.b],scale=Math.min(486/(box18[2]-box18[0]),330/(box18[3]-box18[1]));")
    s = replace(s, "(320-g.w*scale/2)+' '+(223-g.b*scale/2)", "(320-(box18[0]+box18[2])*scale/2)+' '+(223-(box18[1]+box18[3])*scale/2)")
    s = replace(s, "const l=g.net[i],n=m.runs[i].length;", "const l=g.net[i],n=m.runs[i].length,wide=C18?.widths(m,i,l)||m.runs[i].map(()=>l/n);let at18=0;")
    s = replace(s, "for(let j=0;j<n;j++)s+=rect(j*l/n,0,l/n,d,", "for(let j=0;j<n;at18+=wide[j++])s+=rect(at18,0,wide[j],d,")
    s = replace(s, "s+=Corner9.plot(g)+text(g.w/2,", "s+=Corner9.plot(g)+(window.Leaves18?.plan(m,open18&&!export18)||'')+(open18?open18.planOverlay(m,arm,bay,scale):'')+text(g.w/2,")
    s = replace(s, "text(g.right?g.net[0]/2:g.reserve+g.net[0]/2,d+17/scale,", "text(g.right?g.net[0]/2:g.reserve+g.net[0]/2,open18?d/2+5/scale:d+17/scale,")
    s = replace(s, "text(g.right?g.w-d-33/scale:d+33/scale,", "text(open18?(g.right?g.w-d/2:d/2):g.right?g.w-d-33/scale:d+33/scale,")

    # Straight and U plans. The left return counts from its far end, as seen from the room.
    s = replace(s, ",scale=Math.min(500/boundW,310/boundH);",
                ",box18=open18?open18.bounds(m):[0,0,boundW,boundH],scale=Math.min(500/(box18[2]-box18[0]),310/(box18[3]-box18[1]));")
    s = replace(s, "(640-boundW*scale)/2+' '+(434-boundH*scale)/2", "(320-(box18[0]+box18[2])*scale/2)+' '+(217-(box18[1]+box18[3])*scale/2)")
    s = replace(s, "for(let j=1;j<m.runs[i].length;j++){let p=j*l/m.runs[i].length;s+=rect(X+(i?0:p),y+(i?p:0),i?d:1,i?1:d,'#35211688')}",
                "const wide=C18?.widths(m,i,l)||m.runs[i].map(()=>l/m.runs[i].length);let at18=0;\n"
                " wide.forEach((a,j)=>{const p=i===1?l-at18-a:at18,edge=i===1?l-at18:at18;\n"
                " if(j)s+=rect(X+(i?0:edge),y+(i?edge:0),i?d:1,i?1:d,'#35211688');\n"
                " s+=rect(X+(i?0:p),y+(i?p:0),i?d:a,i?a:d,'transparent',(pick18&&i===arm&&j===bay?'stroke=\"#fdd684\" stroke-width=\"2\" ':'')+'data-zone=\"'+i+'\" data-part=\"'+j+'\"');at18+=a});")
    return replace(s, "l+' cm',13/scale)\n });s+='</g>';", "l+' cm',13/scale)\n });s+=window.Leaves18?.plan(m,open18&&!export18)||'';if(open18)s+=open18.planOverlay(m,arm,bay,scale);s+='</g>';")


def orbit(s, replace, section):
    s = replace(s, "let it=R.runs[nt],v=ct/it.length;",
                "let it=R.runs[nt],wide18=window.Closet18?.widths(R,nt,ct)||it.map(()=>ct/it.length);")
    s = replace(s, "let B=I*v,k=g.layout===2?0:g.drawers,L=6+k*15;",
                "let v=wide18[I],B=wide18.slice(0,I).reduce((a,b)=>a+b,0),k=g.layout===2?0:g.drawers,L=6+k*15,"
                "set18=window.Closet18?.shelves(R,nt,I),rails18=window.Closet18?.rails(R,nt,I);")
    s = replace(s, "w(B+2,L+$*(Q-L-5)/(g.shelves+1),2,v-4,2,tt-3,z,!0)",
                "w(B+2,set18?set18[$-1]-2:L+$*(Q-L-5)/(g.shelves+1),2,v-4,2,tt-3,z,!0)")
    return replace(s, "let rt=Q-22-$*(Q-L)/2;w(B+2,rt,2,v-4,2,tt-4,z,!0),",
                   "let rt=rails18?rails18[rails18.length-1-$]+12:Q-22-$*(Q-L)/2;rails18&&$||w(B+2,Math.min(rt,Q-5),2,v-4,2,tt-4,z,!0),")
