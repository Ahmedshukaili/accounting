// Fridge and freezer in a tall cabinet: appliance kits 3 to 5 of Tall18.
//   show   0 behind cabinet doors, 1 visible, standing on the floor between two side panels
//   wide   the cabinet width it asks for: 60, 70 or 90 cm
// Both kinds reach 190 cm, which leaves room for a 178 cm built-in or a 185 cm standing appliance.
window.Cold18 = (() => {
  const t=(ar,en)=>document.documentElement.lang==='en'?en:ar;
  const TOP=190, SPLIT=87, WIDE=[60,70,90], SIDE=2;
  const is=m=>m?.b===6&&m.kit>2;
  const both=m=>m.kit===5;
  const need=m=>WIDE[m.wide||0];
  const finishes=[['أسود','Black'],['ستانلس','Stainless steel'],['أبيض','White']];
  const ink='#332e2a';
  const tint=m=>[{body:'#242729',edge:'#0d0e0f',bar:'#7c8183'},{body:'#bbbebe',edge:'#6f7374',bar:'#84898b'},{body:'#f2f2ef',edge:'#a9aaa6',bar:'#b4b7b5'}][m.steel||0];

  // A rest under 25 cm is too low for a door, so a fixed panel closes it.
  const zones=(d,m,toe)=>[{type:'cold',from:m.show?0:toe,to:TOP},{type:d.h-TOP>=25?'upper':'cover',from:TOP,to:d.h}];
  /* Doors across the unit, in cm from its left edge and from the floor */
  function doors(m,from=0,to=TOP) {
    const w=m.w,col=(x,width,right,role,low=from,high=to)=>({x,w:width,right,role,from:low,to:high});
    if(w>=80)return both(m)?[col(0,w*.42,false,'freezer'),col(w*.42,w*.58,true,'fridge')]
      :[col(0,w/2,false,m.kit===4?'freezer':'fridge'),col(w/2,w/2,true,m.kit===4?'freezer':'fridge')];
    // One leaf wider than 60 cm sags; a visible appliance under 75 cm still has a single door.
    const pair=!m.show&&w>60||w>=75,row=(role,low,high)=>pair?[col(0,w/2,false,role,low,high),col(w/2,w/2,true,role,low,high)]:[col(0,w,false,role,low,high)];
    return both(m)?[...row('freezer',from,SPLIT),...row('fridge',SPLIT,to)]:row(m.kit===4?'freezer':'fridge',from,to);
  }
  // Doors of a visible appliance sit inside the side panels and stop short of the floor and the shelf.
  function shown(m) {
    const inset=SIDE+.8,f=(m.w-2*inset)/m.w;
    return doors(m).map(a=>({...a,x:inset+a.x*f,w:a.w*f,from:Math.max(a.from,4),to:Math.min(a.to,TOP-5)}));
  }
  // Pull height: beside the split of a combined appliance, else at hand height.
  const pullAt=(m,a)=>a.from===SPLIT?SPLIT+7:a.to===SPLIT?SPLIT-6:105;

  const svg=()=>window.StudioFinish;
  function flake(x,y,r,c,sw=1) {
    let s='';
    for(const a of [0,60,120]) {
      const dx=r*Math.cos(a*Math.PI/180),dy=r*Math.sin(a*Math.PI/180);
      s+=`M${(x-dx).toFixed(2)} ${(y-dy).toFixed(2)}L${(x+dx).toFixed(2)} ${(y+dy).toFixed(2)}`;
    }
    return svg().path(s,c,sw);
  }
  function body(m,x,H) {
    const {rect,path}=svg(),c=tint(m),list=shown(m);
    let s=rect(x+SIDE,H-TOP+1.8,m.w-2*SIDE,TOP-1.8,'#15110e');
    for(const a of list) {
      const left=x+a.x,y=H-a.to,h=a.to-a.from;
      s+=rect(left+.3,y+.3,a.w-.6,h-.6,c.body,c.edge,.8,1.2);
      s+=path(`M${left+a.w*.2} ${y+4}V${y+h-4}`,m.steel===2?'#ffffff':'#ffffff30',a.w*.12);
      const long=Math.min(58,h*.42),at=a.from>=SPLIT?y+h-long-6:a.to<=SPLIT?y+6:y+h/2-long/2;
      s+=rect(a.right?left+3.2:left+a.w-5.2,at,2,long,c.bar,ink,.4,1);
    }
    const first=list.find(a=>a.role===(m.w>=80?'freezer':'fridge'))||list[0],cx=x+first.x+first.w/2;
    if(m.w>=80)s+=rect(cx-7,H-132,14,28,'#15181a',ink,.6,1.2)+rect(cx-4.5,H-129,9,4,'#7fb7d6','none',1,.5)+rect(cx-4,H-110,8,4,'#3c4245');
    else s+=rect(cx-5,H-first.to+9,10,3.2,'#101314','none',1,.6)+rect(cx-3,H-first.to+10,6,1.2,'#9fd0e8');
    return s;
  }
  function front(d,m,x,toe,{handle,panel,colour,style}) {
    const {rect,path}=svg();
    // The whole niche takes the cabinet colour, so only its side panels show beside the appliance.
    if(m.show)return panel(x,d.h-TOP,m.w,TOP,colour,-1)+body(m,x,d.h);
    let s='';
    for(const a of doors(m,toe))s+=panel(x+a.x,d.h-a.to,a.w,a.to-a.from,colour,style)+handle(d.h-pullAt(m,a),x+a.x,a.w);
    // A built-in fridge breathes through the plinth.
    s+=rect(x+m.w*.2,d.h-toe+2,m.w*.6,Math.max(2,toe-4),'#121110','#00000080',.4,.8);
    for(let j=1;j<9;j++)s+=path(`M${(x+m.w*(.2+j*.0667)).toFixed(2)} ${d.h-toe+2.8}v${Math.max(1,toe-5.6)}`,'#8b8780',.7);
    return s;
  }
  function plan(x,u,depth,m,colour) {
    const {rect}=svg();
    return rect(x,0,u,depth,colour,ink,1.4)+rect(x+4,5,u-8,depth-(m.show?5:11),'#e3edf0',ink,.8,1.5)+flake(x+u/2,depth/2,Math.min(11,u*.2),'#4e7f94',1.8)
      +(m.show?rect(x+4,depth-4,u-8,5,tint(m).body,ink,.7):'');
  }
  const fills=(a)=>Math.max(2,Math.round((a.to-a.from)/(a.role==='freezer'?26:34)));
  function opened(d,m,x,toe,wood) {
    const {rect,path}=svg(),list=m.show?shown(m):doors(m,toe);
    let s='';
    for(const a of list) {
      const left=x+a.x,y=d.h-a.to,h=a.to-a.from,n=fills(a);
      s+=rect(left+.5,y+.5,a.w-1,h-1,'#e9f1f3',ink,.7);
      for(let j=0;j<n;j++) {
        const at=y+h*j/n;
        if(a.role==='freezer')s+=rect(left+3,at+2,a.w-6,h/n-3.4,'#cfe0e6','#7c98a3',.7,1)+rect(left+a.w/2-5,at+4.6,10,1.5,'#7c98a3','none',1,.6);
        else if(j)s+=rect(left+2,at,a.w-4,1.5,'#a9c4cd');
      }
    }
    for(const a of list) {
      const left=x+a.x,y=d.h-a.to,h=a.to-a.from,hinge=a.right?left+a.w:left,e=hinge+(a.right?-1:1)*a.w*.24;
      s+=path(`M${hinge} ${y}L${e} ${y-4}V${y+h+5}L${hinge} ${y+h}Z`,ink,.9,m.show?tint(m).body:wood);
    }
    return s;
  }

  /* 3D. `zone` draws fronts over part of the unit, at a given depth. */
  function model({m,x,T,open,colour,box,part,front,pull,zone,from,to}) {
    const w=m.w,c=tint(m),list=m.show?shown(m):doors(m,from);
    if(m.show)for(const at of [x,x+w-SIDE])box(at,0,0,SIDE,9,T-3,colour,true);
    box(x,to-1.8,0,w,1.8,T-3,colour,true);
    // A 3 cm door; `z` is its back and `left` its edge, in the unit or on its hinge.
    const leaf=(a,left,z,flip)=>{
      if(!m.show){zone(left,a.w,z+3,()=>{front(a.from,a.to-a.from,z,colour);pull(pullAt(m,a))});return}
      const h=a.to-a.from,long=Math.min(58,h*.42),y=a.from>=SPLIT?a.from+6:a.to<=SPLIT?a.to-long-6:a.from+h/2-long/2;
      box(left+.3,a.from+.3,z,a.w-.6,h-.6,4,c.body);
      box(a.right?left+3.2:left+a.w-5.2,y,z+4,2,long,3,c.bar);
      if(flip)return;
      if(w>=80&&a.x<w*.3){box(left+a.w/2-7,104,z+4,14,28,.3,'#15181a');box(left+a.w/2-4.5,125,z+4.2,9,4,.3,'#7fb7d6')}
      if(w<80&&!a.right&&a.role===(m.kit===4?'freezer':'fridge'))box(left+a.w/2-5,a.to-13,z+4,10,3.2,.3,'#101314');
    };
    const face=m.show?T-1:T-3;
    if(!open) {
      if(m.show)box(x+SIDE,1,2,w-2*SIDE,to-6,T-4,c.edge);
      for(const a of list)leaf(a,x+a.x,face,false);
      return;
    }
    for(const a of list) {
      const left=x+a.x+1,wide=a.w-2,h=a.to-a.from,n=fills(a);
      box(left,a.from+1,2,wide,h-2,1,'#eef4f5');
      for(const at of [left,left+wide-1])box(at,a.from+1,3,1,h-2,T-8,'#eef4f5');
      for(const at of [a.from+1,a.to-2])box(left,at,3,wide,1,T-8,'#eef4f5');
      for(let j=0;j<n;j++) {
        const at=a.from+h*j/n;
        if(a.role==='freezer')box(left+2,at+2,5,wide-4,h/n-4,T-14,'#cfe0e6');
        else if(j)box(left+1.5,at,4,wide-3,1,T-12,'#a9c4cd');
      }
      part(x+a.x+(a.right?a.w:0),0,face+3,0,a.right?Math.PI/2:-Math.PI/2,()=>leaf(a,a.right?-a.w:0,-3,true));
    }
  }

  const face=m=>m.show?t('جهاز ظاهر','visible appliance'):t('مخفي خلف ضلف الدولاب','hidden behind cabinet doors');
  const finish=m=>m.show?t(...finishes[m.steel||0]):'';
  function icon(m) {
    const {rect}=svg(),unit={w:60,b:6,steel:1,...m},H=232,wood='#d9bd94',line='#342218';
    const panel=(x,y,w,h,c)=>rect(x+1,y+1,w-2,h-2,c,line,3),bar=(y,x,w)=>rect(x+w*.3,y-2,w*.4,4,line);
    return `<svg viewBox="-3 -3 66 238" aria-hidden="true">${panel(0,0,60,H-TOP,wood)}${front({h:H},unit,0,8,{handle:bar,panel,colour:wood,style:0})}${unit.kit>3?flake(30,H-(unit.kit===5?45:58),11,m.show?'#2f6f8a':line,3.4):''}</svg>`;
  }
  return {TOP,SPLIT,WIDE,SIDE,is,both,need,finishes,zones,doors,shown,front,plan,opened,model,face,finish,icon,flake};
})();
