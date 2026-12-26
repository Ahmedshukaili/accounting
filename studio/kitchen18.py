def patch(s, replace, section):
    s = replace(s, " states[kind]=d}\n window.StudioFinish", """ if(K)try{d.room18=JSON.parse(sessionStorage.getItem(key))?.room18}catch{}
 states[kind]=d}
 if(K)window.Kitchen18?.initial(d);
 window.StudioFinish""")
    s = replace(s, " window.styleOther16=(data,id,record)=>{", """ if(K){
   window.kitchenState18=()=>d;
   window.editRoom18=(apply,{record=true,rebuild=false,plan:top}={})=>{
     if(!form.checkValidity()){form.reportValidity();return false}
     if(record)Editor8.remember(d);
     apply(d);
     if(top!==undefined)plan=!!top;
     if(rebuild)start();else update();
     return true;
   };
 }
 window.styleOther16=(data,id,record)=>{""")
    s = replace(s, " for(const [k] of fields)d[k]=+form.elements[k].value;", """ for(const [k] of fields)d[k]=+form.elements[k].value;
 if(K)window.Kitchen18?.initial(d);""")
    s = replace(s, "window.ksOther={...d,kind,lengths,leaves,plan};", """window.ksOther={...d,kind,lengths,leaves,plan};
 if(K)window.redrawRoom18=()=>{svg.innerHTML=draw(plan,Editor8.arm,true)};""")
    s = replace(s, "z=Math.min(486/W,321/H);", "v18=K&&d.room18&&window.Kitchen18?.view(d,runIndex,top,interactive),z=v18?v18.z:Math.min(486/W,321/H);")
    s = replace(s, "translate('+(320-w*z/2)+' '+(225-H*z/2)+') scale(", "translate('+(v18?v18.x:320-w*z/2)+' '+(v18?v18.y:225-H*z/2)+') scale(")
    s = replace(s, "font-family=\"Arial\" font-size=\"'+14/z+'\" fill=\"#483827\"", "font-family=\"Arial\" font-size=\"'+(v18?v18.k:1)*14/z+'\" fill=\"#483827\"")
    s = replace(s, " line(0,-16/z,w,-16/z);", " if(v18)s+=Kitchen18.backdrop(d,v18);\n else{\n line(0,-16/z,w,-16/z);")
    s = replace(s, "label(-43/z,h/2,h+' cm')}\n", "label(-43/z,h/2,h+' cm')}\n }\n")
    s = replace(s, "label(-34/z,left/2,left+' cm')", "if(!v18)label(-34/z,left/2,left+' cm')")
    s = replace(s, "label(w+34/z,right/2,right+' cm')", "if(!v18)label(w+34/z,right/2,right+' cm')")
    s = replace(s, "if(d.island){r((w-d.il)/2,iy,d.il,d.iw,stone,ink);label(w/2,iy+d.iw/2,d.il+' × '+d.iw+' cm')}",
                """if(d.island){
 const spot=d.room18&&window.Kitchen18?.island(d)||{x:(w-d.il)/2,y:iy};
 r(spot.x,spot.y,d.il,d.iw,stone,ink);if(!v18)label(spot.x+d.il/2,spot.y+d.iw/2,d.il+' × '+d.iw+' cm')
 }
 if(d.room18&&window.Kitchen18)s+=Kitchen18.plan(d,v18,z,interactive)""")
    s = replace(s, "s+=fx.kitchen(d,runIndex,w,leaf,(i,x,u)=>hit(runIndex,i,x,0,u,h),size);", """const units18=fx.kitchen(d,runIndex,w,leaf,(i,x,u)=>hit(runIndex,i,x,0,u,h),size);
 s+=d.room18&&window.Kitchen18?Kitchen18.elevation(d,v18,runIndex,units18,interactive):units18;""")
    # A template replaces the cabinets, so open units and the island shift no longer apply.
    return replace(s, "Object.assign(d,{custom16:{light:1},shape:1", "Object.assign(d,{custom16:{light:1},room18:{...d.room18,open:[],ix:0,iy:0},shape:1")


def orbit(s, replace, section):
    """Open base units, the moved island and the measured room in the 3D model."""
    # Leaf, drawer and flap helpers. A and the unit variables are swapped while a moving part is drawn.
    s = replace(s, "w(L+ot,9,0,2,78,tt-3,z,!0);if(B.b===3)w(L,9,tt-3,k,78,3,x)", """w(L+ot,9,0,2,78,tt-3,z,!0);
 const open18=window.Kitchen18&&R.room18&&window.Kitchen18.isOpen(R,nt,I);
 const part18=(px,py,pz,rx,ry,draw)=>{const main=A,group=new Ze;group.position.set(px,py,pz);group.rotation.set(rx,ry,0);main.add(group);A=group;draw();A=main};
 const leaves18=()=>{
   const keep=[L,k,tt],n=k>60?2:1;
   w(L+2,47,2,k-4,2,tt-9,z,!0);
   for(let j=0;j<n;j++)part18(keep[0]+(j?keep[1]:0),0,keep[2],0,j?Math.PI/2:-Math.PI/2,()=>{
     k=keep[1]/n;L=j?-k:0;tt=0;$(9,78,-3,z);rt(80);[L,k,tt]=keep;
   });
 };
 const flap18=(low,high,inside,colour)=>{
   w(L,9,tt-3,k,low-9,3,colour);w(L,high,tt-3,k,87-high,3,colour);
   w(L+2,low,2,k-4,high-low,1,inside);for(const y of [.35,.7])w(L+3,low+(high-low)*y,3,k-6,1,tt-8,"#a4a7a8");
   part18(L,low,tt,Math.PI/2,0,()=>{w(.5,0,-2.5,k-1,high-low,2.5,colour);w(5,6,-3.2,k-10,high-low-14,.7,"#43454a")});
 };
 if(open18&&(B.b===1||B.b===2||B.b===3&&(options16.oven??1)===0))leaves18();
 if(open18&&B.b===3&&(options16.oven??1)!==0)flap18(17,67,"#1d1c1b",x),w(L+2,91,4,k-4,1,tt-8,x);
 else if(open18&&B.b===4)flap18(11,76,"#7d8486","#aeb4b5");
 else if(open18&&B.b===3)w(L+2,91,4,k-4,1,tt-8,x);
 else if(B.b===3)w(L,9,tt-3,k,78,3,x)""")
    s = replace(s, "else if(B.b===2)rt(80),$(9,78,tt-3,z),options16.sink", "else if(B.b===2)open18||(rt(80),$(9,78,tt-3,z)),options16.sink")
    s = replace(s, "else if(B.b===1)$(9,78,tt-3,z),rt(80);", "else if(B.b===1)open18||($(9,78,tt-3,z),rt(80));")
    # Lower drawers reach the full extension used in the plan; upper ones step back so all stay visible.
    s = replace(s, "for(let Lt=0;Lt<ot;Lt++)$(9+Lt*78/ot,78/ot-1,tt-3,z),rt(9+(Lt+1)*78/ot-7)", """for(let Lt=0;Lt<ot;Lt++){
   const draw18=()=>{$(9+Lt*78/ot,78/ot-1,tt-3,z);rt(9+(Lt+1)*78/ot-7)};
   if(!open18){draw18();continue}
   const reach=Math.min(50,Math.max(45,tt-12)),out=reach*(1-.6*Lt/Math.max(1,ot-1)),y=10+Lt*78/ot,deep=tt-12;
   part18(0,0,out,0,0,()=>{
     draw18();w(L+3,y,tt-3-deep,k-6,1.5,deep,"#d9c7a6");
     for(const side of [L+3,L+k-5])w(side,y,tt-3-deep,2,78/ot*.6,deep,"#d9c7a6");
   });
 }""")
    s = replace(s, "K&&R.island&&(ut((dt-R.il)/2,Math.max(tt+85,Ot[1]||0,Ot[2]||0)+24),",
                "K&&R.island&&((p18=>ut(p18?p18.x:(dt-R.il)/2,p18?p18.y:Math.max(tt+85,Ot[1]||0,Ot[2]||0)+24))(R.room18&&window.Kitchen18?.island(R)),")
    # Use the measured room, with its openings, instead of the illustrative one.
    s = replace(s, "B=-ct/2;A=F;", """B=-ct/2;A=F;
 const real18=K&&window.Kitchen18?.room(R);
 if(real18){ct=real18.w;it=real18.d;v=real18.h;g=-Dt.z-1;B=real18.x0-Dt.x;Bt.x=Math.max(Bt.x,ct*.85);Bt.z=Math.max(Bt.z,it*.75);Bt.y=Math.max(Bt.y,v*.9)}""")
    s = replace(s, 'L("right",-B,I,g,5,v,it,Y[0])', 'L("right",B+ct,I,g,5,v,it,Y[0])')
    return replace(s, 'L("right",-B-.6,I,g,.6,7,it,"#f4eee2"),', """L("right",B+ct-.6,I,g,.6,7,it,"#f4eee2"),
 real18&&window.Kitchen18.solids(R).forEach(([side,x,y,z,...size])=>L(side,x-Dt.x,I+y,z-Dt.z-(side==="back"?1:0),...size)),""")
