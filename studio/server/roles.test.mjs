// Runs the real PHP files behind simulated sessions and synthetic rates.
// Optional: STUDIO_EXPORT (flat host export) and STUDIO_ENTRY (host studio.php) also check both pages.
import assert from 'node:assert/strict';
import {spawn,execFileSync} from 'node:child_process';
import {cpSync,mkdirSync,mkdtempSync,rmSync,writeFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join,dirname} from 'node:path';
import {fileURLToPath} from 'node:url';

const here=dirname(fileURLToPath(import.meta.url)),root=mkdtempSync(join(tmpdir(),'studio-roles-'));
const {STUDIO_EXPORT:source,STUDIO_ENTRY:entry}=process.env;
const write=(path,text)=>{mkdirSync(dirname(join(root,path)),{recursive:true});writeFileSync(join(root,path),text)};
const rate=price=>({name:'x',price});
const settings=JSON.stringify({cabinet:{base_price:1,materials:{plywood:rate(2)},finishes:{finish_67faaa9a9c4b2:rate(3)}}});
write('role.php',`<?php session_name('T');session_start();$_SESSION=json_decode($_GET['s'],true);setcookie('customer',$_GET['c']??'');echo 'ok';`);
write('acounting/config/db_connect.php',`<?php session_name('T');session_start();
class Rows extends PDOStatement{public array $data=[];function fetchAll(int $m=PDO::FETCH_DEFAULT,mixed ...$a):array{return $this->data;}}
class Db extends PDO{function __construct(){}function query(string $q,?int $m=null,mixed ...$a):PDOStatement|false{
  $mode=$_SESSION['mode']??'';if($mode==='down')throw new PDOException('secret');
  $r=new Rows;$r->data=$mode==='empty'?[]:['pricing_all'=>'${settings}'];return $r;}}
$pdo=new Db;`);
write('woodwork/includes/calculator_auth_bootstrap.php',`<?php $wwCustomer=($_COOKIE['customer']??'')==='7'?['id'=>7]:null;if(!$wwCustomer){header('Location: /login');exit;}`);
if(source) {
  execFileSync('python3',[join(here,'../build.py'),source,join(root,'assets'),root]);
  if(entry)execFileSync('python3',[join(here,'../version-entry.py'),entry,join(root,'assets'),join(root,'woodwork/studio.php')]);
} else {
  mkdirSync(join(root,'acounting/woodwork/includes'),{recursive:true});mkdirSync(join(root,'woodwork/handlers'),{recursive:true});
  cpSync(join(here,'studio_estimate.php'),join(root,'acounting/woodwork/studio_estimate.php'));
  cpSync(join(here,'estimate18.php'),join(root,'acounting/woodwork/includes/studio_estimate18.php'));
  cpSync(join(here,'studio_prices.php'),join(root,'woodwork/handlers/studio_prices.php'));
}
mkdirSync(join(root,'woodwork/includes'),{recursive:true});
cpSync(join(here,'../../calculators/options.php'),join(root,'woodwork/includes/design_options.php'));
const port=8700+Math.floor(Math.random()*70),base=`http://127.0.0.1:${port}`;
const php=spawn('php',['-S',`127.0.0.1:${port}`,'-t',root],{stdio:'ignore'});
const design={kind:'closet',design:{w:240,h:240,depth:60,lengths:[240],shape:'straight',door:'regular',glass:4,tone:0}};
const login=async(session,customer='')=>{
  const reply=await fetch(`${base}/role.php?c=${customer}&s=${encodeURIComponent(JSON.stringify(session))}`);
  return reply.headers.getSetCookie().map(c=>c.split(';')[0]).join('; ');
};
const ask=(cookie,{method='POST',body=JSON.stringify(design),headers={}}={})=>fetch(`${base}/acounting/woodwork/studio_estimate.php`,{
  method,redirect:'manual',body:method==='POST'?body:undefined,headers:{cookie,'content-type':'application/json','x-sindian-studio':'1',...headers}});
const closed=async(reply,status)=>{
  const text=await reply.text();
  assert.equal(reply.status,status,text);
  assert.doesNotMatch(text,/total|amount|secret/);
};
try {
  for(let i=0;;i++){try{await fetch(base+'/role.php?s={}');break}catch(e){if(i>40)throw e;await new Promise(r=>setTimeout(r,100))}}
  const admin={user_id:1,role:'admin'};
  for(const [session,customer] of [[{}],[{},'7'],[{user_id:2,role:'staff'}],[{role:'admin'}],[{user_id:1}],[{user_id:1,role:'Admin'}],[{user_id:0,role:'admin'}]]) {
    const cookie=await login(session,customer);
    await closed(await ask(cookie),403);
    for(const path of ['woodwork/handlers/studio_prices.php'])await closed(await fetch(`${base}/${path}`,{headers:{cookie}}),410);
    await closed(await fetch(`${base}/acounting/woodwork/includes/studio_estimate18.php`,{headers:{cookie}}),403);
    if(entry) {
      await closed(await fetch(`${base}/acounting/woodwork/includes/studio_admin18.php`,{headers:{cookie}}),403);
      const page=await fetch(`${base}/acounting/woodwork/studio.php`,{headers:{cookie},redirect:'manual'});
      assert.equal(page.status,302);assert.equal(await page.text(),'');
    }
  }
  const cookie=await login(admin);
  const good=await ask(cookie),reply=await good.json();
  assert.equal(good.status,200);
  assert.equal(good.headers.get('cache-control'),'private, no-store, max-age=0');
  assert.ok(Math.abs(reply.lines.reduce((a,row)=>a+row.amount,0)-reply.total)<.001);
  assert.ok(reply.total>0);
  await closed(await ask(cookie,{method:'GET'}),405);
  await closed(await ask(cookie,{headers:{'sec-fetch-site':'cross-site'}}),403);
  await closed(await ask(cookie,{headers:{'x-sindian-studio':''}}),403);
  for(const body of ['','[]','{"kind":"x","design":{}}','{"kind":"closet","design":{}}','x'.repeat(70000)])await closed(await ask(cookie,{body}),422);
  await closed(await ask(await login({...admin,mode:'empty'})),422);
  await closed(await ask(await login({...admin,mode:'down'})),503);
  if(entry) {
    const page=await(await fetch(`${base}/acounting/woodwork/studio.php`,{headers:{cookie}})).text();
    assert.match(page,/studio_estimate\.php/);assert.doesNotMatch(page,/priceList10|base_price|<\?/);
    const own=await(await fetch(`${base}/woodwork/studio.php`,{headers:{cookie:await login({},'7')}})).text();
    assert.match(own,/id="atelier"/);
    assert.doesNotMatch(own,/studio_estimate|admin18|compare|workshop|priceList|OMR|ر\.ع/i);
    // The customer area must not trust an accounting role by itself.
    assert.equal((await fetch(`${base}/woodwork/studio.php`,{headers:{cookie},redirect:'manual'})).status,302);
    for(const file of own.matchAll(/(?:src|href)="(\/assets\/[^"?]+)/g))
      assert.doesNotMatch(await(await fetch(base+file[1])).text(),/studio_estimate|studio_prices|priceBook|\bOMR\b|ر\.ع|openWorkshop18/,file[1]);
  }
  console.log(`Passed: role, method, origin, input and settings checks${entry?' on both pages and every public asset':''}`);
} finally {php.kill();rmSync(root,{recursive:true})}
