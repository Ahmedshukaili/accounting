"""Hob, oven and hood choices. Every patch runs after tall18, whose anchors it extends."""


def editor(s, replace):
    """The unit editor. It loads before pro16.js, so every use of Cook18 is optional."""
    s = replace(s, "'فرن وموقد|Oven & hob'", "'موقد أو فرن|Hob or oven'")
    s = replace(s, "steel:old[j].steel}:{}),", "steel:old[j].steel}:b===3&&old[j]?{cook:old[j].cook,under:old[j].under,back:old[j].back}:{}),")
    s = replace(s, " window.Tall18?.clean(d);", " window.Tall18?.clean(d);window.Cook18?.clean(d);")
    s = replace(s, "(m.b===3&&d.custom16?.oven===0?tr('موقد|Hob'):tr(base[m.b]))", "(m.b===3&&window.Cook18?Cook18.label(d,m):tr(base[m.b]))")
    s = replace(s, "?Tall18.name(a):tr(base[a.b]);", "?Tall18.name(a):a.b===3&&window.Cook18?Cook18.name(d,a):tr(base[a.b]);")
    s = replace(s, " if(key==='b'){if(j===3)m.u=4;", """ if(key==='b'&&j===3&&window.Cook18){if(m.b!==3)Cook18.convert(d,arm,pos);return}
 if(key==='u'&&j===4&&window.Cook18?.down(d))d.custom16={...d.custom16,hood:3};
 if(key==='b'){if(j===3)m.u=4;""")
    s = replace(s, " if(key==='b'&&m.b===6)window.Tall18?.options(wrap,d,arm,pos)\n", """ if(key==='b'&&m.b===6)window.Tall18?.options(wrap,d,arm,pos);
 if(key==='b'&&m.b===3)window.Cook18?.options(wrap,d,arm,pos);
 if(key==='u'&&(m.u===4||window.Cook18?.hob(d,m)))window.Cook18?.hoodPicker(wrap,d)
""")
    s = replace(s, "||(a.b===3&&a.u!==4))", "||(a.b===3&&a.u!==4&&!(window.Cook18&&(Cook18.down(d)||!Cook18.hob(d,a)))))")
    return replace(s, "if(c.kind.startsWith('tall'))", "if(/^(tall|cook)/.test(c.kind))")


def sheet(s, replace):
    return replace(s, "m.b === 3 && d.custom16?.oven === 0 ? t('موقد', 'Hob') : base[m.b] || '—') + '</td><td>' + (Tall18.is(m) ? Tall18.full() : upper[m.u] || '—')",
                   "m.b === 3 ? Cook18.label(d, m) : base[m.b] || '—') + '</td><td>' + (Tall18.is(m) ? Tall18.full() : m.u === 4 ? Cook18.hoodPart(d) : upper[m.u] || '—')")


def orbit(s, replace, section):
    # The hood waits for the part helper, which the model declares after the wall units.
    s = replace(s, "else B.u===4&&(w(L+k*.32,160,0,k*.36,Q-160,tt*.44,\"#888889\"),w(L,148,0,k,12,tt*.86,x));", "")
    s = replace(s, " if(B.b===3&&!open18&&options16.oven===0){$(9,78,tt-3,z);rt(80);w(L+2,91,4,k-4,1,tt-8,x);continue}\n", """ if(B.u===4)Cook18.hoodModel({d:R,m:B,x:L,T:tt,dark:x,colour:it,box:w,front:$,part:part18});
 if(B.b===3){Cook18.model({d:R,m:B,x:L,T:tt,open:open18,dark:x,colour:z,box:w,front:$,pull:rt,part:part18,leaves:leaves18,flap:flap18});continue}
""")
    s = replace(s, "if(open18&&(B.b===1||B.b===2||B.b===3&&(options16.oven??1)===0))leaves18();", "if(open18&&(B.b===1||B.b===2))leaves18();")
    s = replace(s, " if(open18&&B.b===3&&(options16.oven??1)!==0)flap18(17,67,\"#1d1c1b\",x),w(L+2,91,4,k-4,1,tt-8,x);\n else if(open18&&B.b===4)", " if(open18&&B.b===4)")
    s = replace(s, " else if(open18&&B.b===3)w(L+2,91,4,k-4,1,tt-8,x);\n", "")
    return section(s, " else if(B.b===3)w(L,9,tt-3,k,78,3,x)", "else if(B.b===2)open18", " ")
