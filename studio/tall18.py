def patch(s, replace, section):
    """The host's kitchen: drafts may hold base type 6, and the plan needs the design's colours."""
    s = replace(s, "m.b>=0&&m.b<6&&", "m.b>=0&&m.b<7&&")
    return replace(s, "s+=fx.planUnit(x,u,t,m,o);", "s+=fx.planUnit(x,u,t,m,o,d);")


def editor(s, replace):
    """The unit editor. It loads before pro16.js, so every use of Tall18 is optional."""
    s = replace(s, "'رفوف مفتوحة|Open shelves'];", "'رفوف مفتوحة|Open shelves','دولاب طولي|Tall cabinet'];")
    # Resizing a run rebuilds its units, so carry the cabinet's own settings over.
    s = replace(s, " return {drawers:old[j]?.drawers||3,", " return {...(b===6?{kit:old[j].kit,low:old[j].low,skin:old[j].skin,steel:old[j].steel,show:old[j].show,wide:old[j].wide}:{}),drawers:old[j]?.drawers||3,")
    s = replace(s, "u:old[j]?.u??(b===3?4:0)}\n })\n }", "u:old[j]?.u??(b===3?4:0)}\n });\n window.Tall18?.refit(d.units[i],!same)\n }\n window.Tall18?.clean(d);")
    s = replace(s, "(j+1)+'. '+m.w+' '+tr(base[m.b])+(m.b===0?' ×'+(m.drawers||3):'')+' / '+tr(upper[m.u])",
                "(j+1)+'. '+m.w+' '+(m.b===6&&window.Tall18?Tall18.label(m)+' / '+Tall18.full():(m.b===3&&d.custom16?.oven===0?tr('موقد|Hob'):tr(base[m.b]))+(m.b===0?' ×'+(m.drawers||3):'')+' / '+tr(upper[m.u]))")
    s = replace(s, "sum=m.w+next.w;", "sum=m.w+next.w,floor=(a,b)=>a.b===6&&sum-60>=(b.b===6?60:35)?60:35;")
    s = replace(s, "input.min=Math.max(35,sum-100);input.max=Math.min(100,sum-35);", "input.min=Math.max(floor(m,next),sum-100);input.max=Math.min(100,sum-floor(next,m));")
    s = replace(s, "b.title=tr(base[a.b]);", "b.title=a.b===6&&window.Tall18?Tall18.name(a):tr(base[a.b]);if(a.b===6)b.dataset.tall='';")
    s = replace(s, " wrap.append(el('small',tr(title)));const choices", """ if(key==='u'&&m.b===6){wrap.append(el('small',tr('الدولاب الطولي يغطي مكان الخزانة العلوية أيضًا.|The tall cabinet also fills the wall unit\\'s place.')));continue}
 wrap.append(el('small',tr(title)));const choices""")
    s = replace(s, "change(()=>{if(key==='b'){if(j===3)m.u=4;else if(m.b===3&&m.u===4)m.u=0}m[key]=j}),m[key]===j))\n }",
                """change(()=>{
 if(key==='b'&&j===6&&window.Tall18){if(m.b!==6)Tall18.convert(d,arm,pos);return}
 if(key==='b'&&m.b===6)window.Tall18?.remove(d,arm,pos);
 if(key==='b'){if(j===3)m.u=4;else if(m.b===3&&m.u===4)m.u=0}m[key]=j}),m[key]===j));
 if(key==='b'&&m.b===6)window.Tall18?.options(wrap,d,arm,pos)
 }""")
    if s.count("[2,3,4].includes(") != 4:
        raise ValueError("Unexpected appliance checks")
    s = s.replace("[2,3,4].includes(", "[2,3,4,6].includes(")
    s = replace(s, " if(warnings.childElementCount)wrap.append(warnings);",
                " for(const c of window.Kitchen18?.conflicts(d)||[])if(c.kind.startsWith('tall'))warnings.append(el('small',c.text));\n if(warnings.childElementCount)wrap.append(warnings);")
    return replace(s, "window.Editor8={mount,", "window.Editor8={mount,select(i,j){arm=i;pos=j},")


def sheet(s, replace):
    return replace(s, "(base[m.b] || '—') + '</td><td>' + (upper[m.u] || '—')",
                   "(Tall18.is(m) ? Tall18.label(m) : m.b === 3 && d.custom16?.oven === 0 ? t('موقد', 'Hob') : base[m.b] || '—') + '</td><td>' + (Tall18.is(m) ? Tall18.full() : upper[m.u] || '—')")


def orbit(s, replace, section):
    s = replace(s, "w(0,9,0,ct,78,2,x),w(0,87,0,ct,4,tt+2,v);\n if(options16.splash)w(0,91,0,ct,options16.splash===1?10:57,1.5,v);",
                """w(0,9,0,ct,78,2,x);
 for(const [at,long] of window.Tall18?.tops(R.units[nt],ct)||[[0,ct]]){
  w(at,87,0,long,4,tt+2,v);if(options16.splash)w(at,91,0,long,options16.splash===1?10:57,1.5,v);
 }""")
    s = replace(s, "w(L+ot,9,0,2,78,tt-3,z,!0);\n const open18", "w(L+ot,9,0,2,78,tt-3,B.b===6&&B.skin?it:z,!0);\n const open18")
    s = replace(s, "const leaves18=()=>{", "const leaves18=(z18=z)=>{")
    s = replace(s, "w(L+2,47,2,k-4,2,tt-9,z,!0);", "w(L+2,47,2,k-4,2,tt-9,z18,!0);")
    s = replace(s, "tt=0;$(9,78,-3,z);rt(80);[L,k,tt]=keep;", "tt=0;$(9,78,-3,z18);rt(80);[L,k,tt]=keep;")
    return replace(s, " if(open18&&(B.b===1||B.b===2||", """ if(B.b===6){Tall18.model({d:R,m:B,x:L,T:tt,open:open18,colours:[z,it],box:w,front:$,pull:rt,part:part18,leaves:leaves18,
  zone:(x18,w18,t18,draw18)=>{const keep=[L,k,tt];L=x18;k=w18;tt=t18;draw18();[L,k,tt]=keep}});continue}
 if(B.b===3&&!open18&&options16.oven===0){$(9,78,tt-3,z);rt(80);w(L+2,91,4,k-4,1,tt-8,x);continue}
 if(open18&&(B.b===1||B.b===2||""")
