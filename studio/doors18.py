"""Integration points for the door swing, groove and glazing controls."""


def patch(s, replace, section):
    s = replace(s, "try{d.custom16=JSON.parse(sessionStorage.getItem(key))?.custom16}catch{}",
                """try{d.custom16=JSON.parse(sessionStorage.getItem(key))?.custom16}catch{}
 if(!K)try{d.swing18=JSON.parse(sessionStorage.getItem(key))?.swing18}catch{}""")
    s = replace(s, "window.styleOther16=(data,id,record)=>{", """window.doorPlan18=on=>{
   if(K||!form.checkValidity())return;
   plan=!!on;
   if(root.classList.contains('orbitOn'))$('#flat5').click();
   update();
 };
 window.swingDoor18=data=>{
   if(K||!form.checkValidity())return;
   d.swing18=data;update();
 };
 window.styleOther16=(data,id,record)=>{""")
    # Changes that only show on the front bring the front view back, as for kitchens.
    s = replace(s, "     d.custom16=data;\n", """     d.custom16=data;
     if(!K&&id&&!['paint','trim','scheme','thick','frame','side','glass','project','room','note'].includes(id))plan=false;
""")
    s = replace(s, "form.oninput=e=>{if(!e.target.name)return;", """form.oninput=e=>{if(!e.target.name)return;
 if(!K&&['look','inlay','metal'].includes(e.target.name))plan=false;
 """)
    s = replace(s, "for(const [k] of fields)d[k]=+form.elements[k].value;",
                """for(const [k] of fields)d[k]=+form.elements[k].value;
 if(!K&&window.Doors18)d.swing18=Doors18.sanitize(d.swing18);""")
    # The save button and the canvas follow the chosen view for doors as well.
    if s.count('draw(K&&plan,') < 1:
        raise ValueError('Expected the shared plan switch')
    s = s.replace('draw(K&&plan,', 'draw(plan,')
    s = replace(s, "views[0][1].innerHTML=draw(false);", """views[0][1].innerHTML=draw(false);
 if(!K&&window.Doors18){const v=svg.cloneNode(true);v.innerHTML=draw(true);views.push([tr('المسقط والفتح|Opening plan'),v])}""")
    s = replace(s, " if(fx&&!K){\n", """ if(fx&&!K){
 if(top)return Mat6.decorate(Doors18.plan({...d,kind:E?'exterior-door':'interior-door'}),'sketch');
""")
    return replace(s, "if(!K&&style>=4){", """const cut=K?'':window.Doors18?.grooves(d,x,y,a,b,style);
 if(cut)s+=cut;
 else if(!K&&style>=4){""")


def finishes(s, replace, section):
    s = replace(s, "function pane(x,y,w,h,type=0) {\n    let s = rect(x,y,w,h,glass[type],ink,1.6);",
                "function pane(x,y,w,h,type=0,behind=null) {\n    let s = (behind?.s||'')+rect(x,y,w,h,glass[type]+(behind?.a||''),ink,1.6);")
    s = replace(s, "const scale=Math.min(472/width,318/height);",
                """const swing=window.Doors18?.elevation(d), see=window.Doors18?.through(d);
    const scale=Math.min(472/width,318/height,swing?.fit||Infinity);
    // Open leaves are collected first, then placed as a whole with their hardware.
    const parts=['','',''], on=(i,part)=>{if(swing)parts[i]+=part;else s+=part};""")
    s = replace(s, "vert=left-12/scale;", "vert=Math.min(left,swing?.min??left)-12/scale;")
    s = replace(s, "ink,1,glass[o.glassType||0]);", "ink,1,glass[o.glassType||0]+(arch?.a||''));")
    s = replace(s, "const mid=(left+right)/2;", "const mid=(left+right)/2, arch=see?.(left+f,head+f,1,1,o.glassType);")
    s = replace(s, "ink,1,frame)\n", """ink,1,frame)
          +(arch?path(`M${left+f} ${-f}a${width/2-f} ${top-f} 0 0 1 ${width-2*f} 0Z`,'none',0,'#e9dfca')
            +path(`M${mid-width*.22} ${-f}v${-top*.3}q${width*.22} ${-top*.42} ${width*.44} 0v${top*.3}Z`,'#8a6a45',1,'#7f9b8e'):'')
""")
    s = replace(s, "pane(left+f,head+f,width-2*f,top-f,o.glassType);",
                "pane(left+f,head+f,width-2*f,top-f,o.glassType,see?.(left+f,head+f,width-2*f,top-f,o.glassType));")
    s = replace(s, "+rect(0,0,w,h,ink);\n", "+rect(0,0,w,h,ink)+(swing?.behind||'');\n")
    s = replace(s, "pane(w+f,0,r-f,h-f,o.glassType);", "pane(w+f,0,r-f,h-f,o.glassType,see?.(w+f,0,r-f,h-f,o.glassType));")
    s = replace(s, "pane(-l,0,l-f,h-f,o.glassType);", "pane(-l,0,l-f,h-f,o.glassType,see?.(-l,0,l-f,h-f,o.glassType));")
    s = replace(s, "s+=panel(u+1,1,b-2,h-2,wood,look);", "const leaf=u?1:0;\n      on(leaf,panel(u+1,1,b-2,h-2,wood,look));")
    s = replace(s, "s+=pane(u+(b-gw)/2,h*.1,gw,h*(o.glass===1?.8:.41),o.tint===2?3:o.tint);",
                """const type=o.tint===2?3:o.tint, area=[u+(b-gw)/2,h*.1,gw,h*(o.glass===1?.8:.41)];
        on(leaf,pane(...area,type,see?.(...area,type,leaf)));""")
    s = replace(s, "if(!type && o.hinge!==1) {", "if(!type && o.hinge!==1 && !swing?.away) {")
    s = replace(s, "for(const y of [0,h-3]) s+=rect(pivot-4,y,8,3,hardware,ink,.6);", "for(const y of [0,h-3]) on(2,rect(pivot-4,y,8,3,hardware,ink,.6));")
    s = replace(s, "s+=rect(hinge-1.4,h*p,2.8,8,hardware,ink,.55,1);", "on(2,rect(hinge-1.4,h*p,2.8,8,hardware,ink,.55,1));")
    s = replace(s, "if(o.hinge===2) s+=rect(hinge-2,h*p+2,4,4,ink);", "if(o.hinge===2) on(2,rect(hinge-2,h*p+2,4,4,ink));")
    s = replace(s, "if(o.closer===1) s+=", "if(o.closer===1 && !swing) s+=")
    s = replace(s, "const mid=leaves===1?w/2:side?a/2:a+(w-a)/2;", "const fixed=s;\n    if(swing) s='';\n    const mid=leaves===1?w/2:side?a/2:a+(w-a)/2;")
    return replace(s, "return s+path(`M${left-6} ${h+1}H${right+6}`,ink)+'</g>';",
                   "return (swing?swing.compose(fixed,parts,s,wood):s)+path(`M${left-6} ${h+1}H${right+6}`,ink)+'</g>';")


def orbit(s, replace, section):
    # Boxes crossing the glazed hole of a leaf are cut around it.
    s = replace(s, 'if(Math.min(H,gt,dt)<=0)return;', '''if(Math.min(H,gt,dt)<=0)return;
 if(hole18&&J<hole18[2]&&J+H>hole18[0]&&R<hole18[3]&&R+gt>hole18[1]){
  const cut=hole18,[a,b,c,e]=cut,x0=Math.max(J,a),x1=Math.min(J+H,c);hole18=null;
  w(J,R,K,a-J,gt,dt,Q,tt);w(c,R,K,J+H-c,gt,dt,Q,tt);w(x0,R,K,x1-x0,b-R,dt,Q,tt);w(x0,e,K,x1-x0,R+gt-e,dt,Q,tt);
  hole18=cut;return}
''')
    s = replace(s, 'let _=new Map,', '''let hole18=null;
 const pane18=(mesh,type,gt)=>{
  if(!mesh)return;
  const key="glass18"+type+"-"+gt;
  _.has(key)||_.set(key,new nr({color:["#b8d2d6","#e3e9e6","#8ba3a1","#a69887"][type||0],roughness:type===1?.85:.12,metalness:.03,transparent:true,depthWrite:false,opacity:Math.max(.12,Doors18.alpha(type,gt))}));
  mesh.material=_.get(key);mesh.castShadow=false;
 };
 let _=new Map,''')
    s = replace(s, 'for(let[ct,it]of[[0,lt],[lt,dt-lt]])if(it)if(w(ct+.5,0,0,it-1,Q-1,6,z,!0),R.look>=4)',
                '''const s18=R.swing18||{},pose18=window.Doors18?.pose(R),base18=A,leaf18=[],gt18=s18.gt&&!gt&&options16.glass?s18.gt:0,cut18=R.look!==8&&s18.gw?s18:null;
 const enter18=i=>{
  const p=pose18?.leaves[i];
  if(!p){A=base18;return}
  if(!leaf18[i]){
   const pivot=new Ze,inner=new Ze;
   pivot.position.set(p.hinge+p.x,0,p.z+p.dz);pivot.rotation.y=p.turn;inner.position.set(-p.hinge,0,-p.z);
   pivot.add(inner);base18.add(pivot);leaf18[i]=inner;
  }
  A=leaf18[i];
 };
 if(pose18?.sliding&&pose18.out)for(const p of pose18.leaves)if(p){
  const a=p.x<0?-lt:0;
  w(R.leaves===1?(p.x<0?-dt:dt):(p.x<0?-lt:dt),Q+7,11,R.leaves===1?dt:lt,4,6,x);
 }
 const glaze18=(ct,it)=>{
  hole18=null;
  if(!gt18)return;
  const gw=it*(options16.glass===1?.21:.65),gh=Q*(options16.glass===1?.8:.41),gx=ct+(it-gw)/2,gy=Q*.9-gh;
  pane18(w(gx,gy,2,gw,gh,2,"#809ca6"),options16.tint===2?3:options16.tint||0,gt18);
  hole18=[gx,gy,gx+gw,gy+gh];
 };
 if(gt&&s18.gt&&(options16.side||options16.top)){
  const g=Doors18.geometry(R),f=g.frame,type=options16.glassType||0,th=options16.top?Math.min(Q*.18,50):0;
  for(const [a,b] of [[-g.left-f,-1],[g.right-dt-f,1]])if(a>1){
   const px=b<0?g.left+f:dt+7,pw=(b<0?-7:g.right-f)-px;
   w(b<0?g.left:g.right-f,0,-5,f,Q+7,15,z,!0);w(px,Q,-5,pw,7,15,z,!0);
   pane18(w(px,0,2,pw,Q,2,"#809ca6"),type,s18.gt);
  }
  const wide=g.right-g.left,y=Q+7;
  if(options16.top===1){
   w(g.left,y,-5,f,th,15,z,!0);w(g.right-f,y,-5,f,th,15,z,!0);w(g.left+f,y+th-f,-5,wide-2*f,f,15,z,!0);
   pane18(w(g.left+f,y,2,wide-2*f,th-f,2,"#809ca6"),type,s18.gt);
  }else if(options16.top===2){
   const arc=(rx,ry)=>Array.from({length:33},(_,i)=>{const q=Math.PI*i/32;return new mt((g.left+g.right)/2-rx*Math.cos(q),y+ry*Math.sin(q))});
   const add=(points,z0,deep)=>{const m=w(0,0,0,1,1,1,z,!0);m.geometry=new tr(new Ji(points),{depth:deep,bevelEnabled:!1});m.userData.trim=!0;m.scale.set(1,1,1);m.position.set(0,0,z0);return m};
   add([...arc(wide/2,th),...arc(wide/2-f,th-f).reverse()],-5,15);
   pane18(add(arc(wide/2-f,th-f),2,2),type,s18.gt);
  }
 }
 for(let[ct,it]of[[0,lt],[lt,dt-lt]])if(it)if(enter18(ct?1:0),glaze18(ct,it),w(ct+.5,0,0,it-1,Q-1,6,z,!0),R.look>=4)''')
    s = replace(s, 'g.lineWidth=1.15,g.stroke(new Path2D(Doors.path(R.look,it-2,Q-2)))',
                'g.lineWidth=cut18?cut18.gw/10:1.15,g.stroke(new Path2D(Doors.path(R.look,it-2,Q-2))),hole18&&g.clearRect(hole18[0]-ct-1,Q-1-hole18[3],hole18[2]-hole18[0],hole18[3]-hole18[1])')
    s = replace(s, 'for(let v=2;v<it-2;v+=4)w(ct+v,0,6,2,Q-1,1.6,z,!0)',
                'for(let W=cut18?cut18.gw/10:2,step=cut18?(cut18.gs||40)/10:4,v=cut18?W/2:2;v<it-2;v+=step)w(ct+v,0,6,Math.min(step-W,it-v-.5),Q-1,cut18?cut18.gd/10:1.6,z,!0)')
    s = replace(s, 'g+=R.look===1?15:it/3)', 'g+=cut18?.gs?cut18.gs/10:R.look===1?15:it/3)')
    s = replace(s, 'w(0,0,0,v*1.22,1,.8,R.look===2?m:x)', 'w(0,0,0,v*1.22,cut18?cut18.gw/10:1,.8,R.look===2?m:x)')
    s = replace(s, 'k.rotation.z=B*I*.61', '''k.rotation.z=B*I*.61;
 if(hole18&&k.position.y>hole18[1]-v*.35&&k.position.y<hole18[3]+v*.35){
  const c=(hole18[2]-hole18[0])/2;k.scale.x*=(v-c)/v;k.position.x+=I*c/2;k.position.y+=B*c*.35;
 }''')
    s = replace(s, 'let nt=R.leaves===1?R.side?dt-10:10:lt+(R.side?-9:9);',
                'hole18=null;enter18(R.leaves===1||R.side?0:1);let nt=R.leaves===1?R.side?dt-10:10:lt+(R.side?-9:9);')
    s = replace(s, 'ht=!!Corner9.geom(R)?.right,', 'ht=!K&&!H?!!window.Doors18?.pose(R)?.fromLeft:!!Corner9.geom(R)?.right,')
    # In the room view an open or glazed door needs a real opening in the back wall.
    s = replace(s, 'g=-Bt.z/2-1,', 'open18=!K&&!H&&(window.Doors18?.pose(R)||R.swing18?.gt)?[-Dt.x,dt-Dt.x]:null,g=open18?-6-Dt.z:-Bt.z/2-1,')
    s = replace(s, 'L("back",B-5,I,g-5,ct+10,v,5,Y[0])', '''(open18?(()=>{
  const d18=Doors18.geometry(R),glass=R.swing18?.gt&&gt,q0=glass?d18.left-Dt.x:open18[0],q1=glass?d18.right-Dt.x:open18[1],top=Q+(glass&&options16.top?Math.min(Q*.18,50):0);
  L("back",B-5,I,g-5,q0-B+5,v,5,Y[0]);L("back",q1,I,g-5,-B+5-q1,v,5,Y[0]);L("back",q0,I+top,g-5,q1-q0,v-top,5,Y[0]);
  k(q0-90,I-5,g-155,q1-q0+180,5,155,Y[1]);L("back",q0-90,I,g-160,q1-q0+180,v,5,Y[0]);
 })():L("back",B-5,I,g-5,ct+10,v,5,Y[0]))''')
    return replace(s, 'L("back",B,I,g,ct,7,.7,"#f4eee2")',
                   '(open18?(L("back",B,I,g,open18[0]-B,7,.7,"#f4eee2"),L("back",open18[1],I,g,-B-open18[1],7,.7,"#f4eee2")):L("back",B,I,g,ct,7,.7,"#f4eee2"))')
