// A customer who asks for the drawing set also sends management the workshop copy,
// with part codes and the parts schedule. The admin studio sends nothing here: its
// payload starts the customer's quote, so it stays plain.
(() => {
  const {t,kind,design}=window.Studio18;
  const {context,prepare,node}=window.Sheets18;
  const keys={closet:'ks-wardrobe-v3',kitchen:'ks8-kitchen','interior-door':'door7-interior-door','exterior-door':'door7-exterior-door'};
  const admin=document.querySelector('#room11').dataset.mode==='admin';
  async function payload() {
    const data=context(),state=JSON.parse(sessionStorage.getItem(keys[data.k])||'null');
    if(!state)throw Error('storage');
    state.extras18=window.Extras18.count(data.design);
    const views=[];
    for(const [i,[label,svg]] of data.views.entries())
      views.push([label,await window.ksImage(prepare(svg,'r'+i,data.design,admin))]);
    return {kind:data.k,title:data.settings.project||'',size:data.size,state,views,
      summary:[...window.studio16Summary(admin).split('\n').slice(1),admin?'':Parts18.legend(data.design)].filter(Boolean).join('\n'),
      ...admin?{}:{parts:Parts18.rows(data.design)}};
  }
  if(admin){window.studioPayload18=payload;return}
  const dialog=document.querySelector('#sheet15');
  const sent=new Map();
  const box=document.createElement('div');
  box.className='request18';box.setAttribute('role','status');
  async function send(body) {
    const reply=await fetch('/woodwork/handlers/studio_request.php',{method:'POST',credentials:'same-origin',cache:'no-store',redirect:'error',
      headers:{'Content-Type':'application/json','X-Sindian-Studio':'1'},body:JSON.stringify(body)});
    const data=await reply.json();
    if(!data.success)throw Error(data.code);
    return data;
  }
  function show(status,message,label,fn) {
    box.dataset.status=status;
    box.replaceChildren();
    node('span',box,null,message);
    if(!label)return;
    const button=node('button',box,null,label);
    button.type='button';button.onclick=fn;
  }
  const done=({reference,phone})=>show('done',phone
    ? t(`وصل طلبك إلى فريقنا برقم ${reference}. سنتواصل معك على رقمك المنتهي بـ ${phone} لتجهيز عرض السعر.`,
        `Our team received your request ${reference}. We will contact you on the number ending in ${phone} to prepare your quote.`)
    : t(`وصل طلبك إلى فريقنا برقم ${reference}.`,`Our team received your request ${reference}.`));
  function failed(code) {
    if(code==='login')return show('error',t('انتهت جلستك، فلم يُرسل الطلب. تصميمك باقٍ في هذه الصفحة.','Your session ended, so the request was not sent. Your design is still on this page.'),
      t('تسجيل الدخول','Sign in'),()=>location.assign('/woodwork/login.php?redirect='+encodeURIComponent('/woodwork/studio.php?product='+kind())));
    if(code==='limit')return show('error',t('وصلت إلى حد الطلبات اليومي. طلباتك السابقة محفوظة لدى فريقنا.','You reached the daily request limit. Your earlier requests are saved with our team.'));
    show('error',t('تعذّر إرسال الطلب إلى فريقنا.','We could not send your request.'),t('أعد المحاولة','Try again'),request);
  }
  let ticket=0;
  async function request() {
    const id=++ticket,key=kind()+sessionStorage.getItem(keys[kind()]);
    if(!sent.has(key)) {
      show('busy',t('نرسل لوحاتك إلى فريقنا…','Sending your drawings to our team…'));
      const job=payload().then(send);
      sent.set(key,job);
      job.catch(()=>sent.delete(key));
    }
    try {const result=await sent.get(key);if(id===ticket)done(result)}
    catch(error) {if(id===ticket)failed(error.message)}
  }
  const open=window.openSheets17;
  window.openSheets17=()=>{
    if(!design())return;
    open();
    if(!dialog.open||!dialog.querySelector('.book17'))return;
    dialog.querySelector('.actions17').after(box);
    request();
  };
})();
