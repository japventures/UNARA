// Run from repo root with Node, Playwright and CHROME pointing to Chromium.
// No live requests, account, cookies or Supabase client.
const {chromium} = require('playwright');
const fs = require('node:fs');
const assert = require('node:assert/strict');
const html = fs.readFileSync('dist/portal/index.html','utf8');
const current = html.match(/name="unara-design-version" content="([^"]+)"/)[1];
const next = current.replace(/\d+$/, n => String(Number(n)+10));
const entry = html.match(/src="\.\/(v1\/[^"]+\/bootstrap\.mjs)(?:\?v=[\d.]+)?"/)[1];
const url = 'https://qa.invalid/portal/';
const app = `import {createPortalShell} from './portal-shell.mjs';
const root = document.getElementById('app');
window.mount = function(admin) {
 const shell = createPortalShell({root,admin,workspace:true});
 shell.setState({admin,staff:true,workspace:true,active:'home',accountRoleLabel:'Admin'});
};
if(!location.hash) mount(false);`;
async function test(browser,width) {
 const context=await browser.newContext({viewport:{width,height:850}});
 const page=await context.newPage();
 page.setDefaultTimeout(3000);
 const errors=[],checks=[];
 let latest=current,offline=false;
 page.on('pageerror', e=>errors.push(e.message));
 await context.route('**/*',r=>{
  const u=new URL(r.request().url());
  if(u.origin!=='https://qa.invalid'||!u.pathname.startsWith('/portal/'))return r.abort();
  const path=u.pathname.slice('/portal/'.length);
  if(!path || path==='index.html'){
   const probe=u.searchParams.has('check');
   if(probe){
    checks.push(u.search);
    if(offline)return r.abort();
   }
   const version=probe?latest:(u.searchParams.get('v')===next?next:current);
   return r.fulfill({contentType:'text/html',body:html.replace('content="'+current+'"','content="'+version+'"')});
  }
  if(path===entry)return r.fulfill({contentType:'text/javascript',body:app});
  if(!/\.(css|mjs)$/.test(path)||!fs.existsSync('dist/portal/'+path))return r.fulfill({status:204});
  return r.fulfill({path:'dist/portal/'+path,contentType:path.endsWith('css')?'text/css':'text/javascript'});
 });
 await page.clock.install();
 await page.goto(url+'#invite=fixture');
 await page.clock.fastForward(310000);assert.equal(checks.length,0);
 await page.goto(url+'?v=old');
 const banner=page.locator('.unara-release-notice');
 const link=banner.locator('a');
 const sync=async()=>{await page.clock.fastForward(310000);await page.evaluate(()=>window.dispatchEvent(new Event('online')));};
 await page.locator('.unara-rail-version').waitFor();
 await page.waitForTimeout(150);assert.ok(checks.length>0, JSON.stringify(errors));
 assert.equal(await banner.count(),0);
 for(const v of ['1.2.12','1.3.2beta','0.0.0']){
  latest=v;await sync();
  await page.waitForTimeout(90);assert.equal(await banner.count(),0);
 }
 offline=true;await sync();await page.waitForTimeout(90);assert.equal(await banner.count(),0);
 offline=false;latest=next;
 await sync();await banner.waitFor();
 assert.equal(await banner.count(),1);
 assert.equal(await link.innerText(),'Actualizar');
 assert.equal(await link.getAttribute('href'),url+'?v='+next);
 assert.ok(await banner.evaluate(el=>el.scrollWidth<=el.clientWidth+1&&el.getBoundingClientRect().right<=innerWidth+1));
 await banner.getByRole('button',{name:'Más tarde'}).click();await sync();
 assert.equal(await banner.count(),0);
 await page.clock.fastForward(31*60000);
 await banner.waitFor();
 await page.evaluate(()=>window.mount(true));
 await banner.waitFor();assert.equal(await banner.count(),1);
 await link.click();
 await page.waitForURL(url+'?v='+next);
 await page.locator('.unara-rail-version').waitFor();
 assert.equal(await page.locator('.unara-rail-version').innerText(),'v'+next);
 assert.equal(await banner.count(),0);
 await page.goto(url);
 await banner.waitFor();
 await page.evaluate(()=>{
   const input=document.createElement('textarea');
   document.querySelector('.unara-shell-content').append(input);
 });
 await page.locator('textarea').fill('Borrador de prueba');
 assert.equal(await link.getAttribute('target'),'_blank');
 const [other]=await Promise.all([context.waitForEvent('page'),link.click()]);
 await other.locator('.unara-rail-version').waitFor();
 assert.equal(await other.locator('.unara-rail-version').innerText(),'v'+next);
 assert.equal(await page.locator('textarea').inputValue(),'Borrador de prueba');
 await other.close();
 await page.evaluate(()=>document.querySelector('#app').replaceChildren());
 await banner.waitFor({state:'detached'});
 assert.ok(checks.length>=6&&checks.every(s=>/^\?check=\d+$/.test(s)));
 assert.deepEqual(errors,[]);
 console.log('PASS',width,'no callback probes, offline/old/malformed ignored, snooze, remount, upgrade, draft protected, sign-out');
 await context.close();
}
(async()=>{const b=await chromium.launch({executablePath:process.env.CHROME||undefined});
 try{for(const width of [1360,390,320])await test(b,width)}finally{await b.close()}})()
 .catch(e=>{console.error(e);process.exitCode=1;});
