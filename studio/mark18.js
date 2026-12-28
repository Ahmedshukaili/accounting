// The company's watermark: logo, website and phone numbers over every drawing the studio shows, saves or prints.
// The website and numbers come from the calculator settings page, so every output reads the same ones.
window.Mark18=(()=>{
  const saved=window.Shared18?.mark||{};
  const site=saved.site||'khashabsindian.com',phones=saved.phones?.length?saved.phones:['96022880','91100069'];
  const INK='#3d2413',TILE=[330,210];
  const safe=text=>String(text).replace(/[&<>"]/g,c=>`&#${c.charCodeAt(0)};`);
  const url=svg=>'data:image/svg+xml;charset=utf-8,'+encodeURIComponent(svg);
  const picture=async src=>{const img=new Image();img.src=src;await img.decode();return img};
  let logo=null;

  // The logo file has wide empty margins. Keep the artwork only, small enough to repeat.
  async function load() {
    const img=await picture('/assets/img/logo.png'),k=Math.min(1,600/Math.max(img.width,img.height));
    const c=document.createElement('canvas'),ctx=c.getContext('2d',{willReadFrequently:true});
    c.width=Math.round(img.width*k);c.height=Math.round(img.height*k);
    ctx.drawImage(img,0,0,c.width,c.height);
    const {data}=ctx.getImageData(0,0,c.width,c.height);
    let x0=c.width,y0=c.height,x1=-1,y1=-1;
    for(let y=0;y<c.height;y++)for(let x=0;x<c.width;x++)if(data[(y*c.width+x)*4+3]>20) {
      x0=Math.min(x0,x);x1=Math.max(x1,x);y0=Math.min(y0,y);y1=Math.max(y1,y);
    }
    if(x1<0)return;
    const w=x1-x0+1,h=y1-y0+1,out=document.createElement('canvas'),high=Math.min(h,240);
    out.height=high;out.width=Math.round(w*high/h);
    out.getContext('2d').drawImage(img,x0/k,y0/k,w/k,h/k,0,0,out.width,high);
    logo={src:out.toDataURL('image/png'),ratio:w/h,img:out};
  }

  // One tile: the logo beside the website and the numbers. The pale outline keeps it visible on dark wood.
  function art() {
    const high=84,wide=logo?high*logo.ratio:0,at=logo?wide+10:0,half=(at+150)/2;
    const line=(text,y,size)=>`<text x="${at}" y="${y}" font-size="${size}">${safe(text)}</text>`;
    return `<g opacity=".15" transform="translate(${TILE[0]/2} ${TILE[1]/2}) rotate(-20) translate(${-half} ${-high/2})">`
      +(logo?`<image href="${logo.src}" width="${wide}" height="${high}"/>`:'')
      +`<g direction="ltr" font-family="Arial,sans-serif" font-weight="700" fill="${INK}" stroke="#fff" stroke-width="2.4" paint-order="stroke">`
      +line(site,36,16)+line(phones.join(' · '),58,16)+'</g></g>';
  }
  const open=(w,h)=>`<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}"`;
  const tile=()=>url(open(...TILE)+`>${art()}</svg>`);
  const cover=(w,h)=>url(open(w,h)+`><defs><pattern id="m" width="${TILE[0]}" height="${TILE[1]}" patternUnits="userSpaceOnUse">${art()}</pattern></defs><rect width="100%" height="100%" fill="url(#m)"/></svg>`);

  /** Paints a drawing into a saved picture, with the watermark over it and a clear contact line under it. */
  async function sign(ctx,img,x,y,w,h) {
    await ready;
    const bar=Math.round(h*.062),room=h-bar,k=room/h;
    ctx.drawImage(img,x+w*(1-k)/2,y,w*k,room);
    ctx.drawImage(await picture(cover(w,room)),x,y,w,room);
    const size=Math.round(bar*.46),mid=y+room+bar/2,high=bar*.86,wide=logo?high*logo.ratio:0;
    ctx.save();
    ctx.font=`700 ${size}px Arial,sans-serif`;ctx.direction='ltr';ctx.textAlign='left';ctx.textBaseline='middle';ctx.fillStyle=INK;
    const text=[site,...phones].join('   ·   '),long=ctx.measureText(text).width;
    let at=x+(w-long-(wide?wide+size:0))/2;
    if(logo){ctx.drawImage(logo.img,at,mid-high/2,wide,high);at+=wide+size}
    ctx.fillText(text,at,mid);
    ctx.fillRect(x+w*.03,y+room,w*.94,1);
    ctx.restore();
  }
  /** Covers an element on the page. A real picture, because printers may drop backgrounds. */
  function over(el) {
    const img=document.createElement('img');
    img.className='mark18';img.alt='';img.setAttribute('aria-hidden','true');
    el.classList.add('marked18');
    ready.then(()=>{img.src=cover('100%','100%')});
    el.append(img);
  }
  /** Letterhead and watermark for one page of a drawing set. */
  function page(paper,heading) {
    over(paper);
    const mark=document.createElement('img');
    mark.className='logo18';mark.alt='';mark.hidden=true;
    ready.then(()=>{if(logo){mark.src=logo.src;mark.hidden=false}});
    heading.prepend(mark);
    const line=document.createElement('bdi');
    line.className='sign18';line.dir='ltr';line.textContent=[site,...phones].join('  ·  ');
    heading.children[1].after(line);
  }
  const ready=load().catch(()=>{}).then(()=>document.documentElement.style.setProperty('--mark18',`url("${tile()}")`));
  return {ready,sign,over,page,site,phones};
})();
