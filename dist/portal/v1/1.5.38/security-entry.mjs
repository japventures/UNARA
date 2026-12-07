// Capture and remove recovery credentials before importing any application module.
let recovery=null,mode='setup',captureFailed=false;
try{
 let fragment=location.hash.slice(1),query=location.search;
 const values=new URLSearchParams(fragment);
 mode=location.pathname.endsWith('/recover.html')||values.get('type')==='recovery'?'recover':'setup';
 history.replaceState(null,'',location.pathname);
 if(mode==='recover'){
  const allowed=new Set(['access_token','refresh_token','type','expires_in','expires_at','token_type','sb']);
  const duplicate=[...values.keys()].some((key,index,keys)=>keys.indexOf(key)!==index);
  const access=values.get('access_token'),refresh=values.get('refresh_token');
  if(!query&&fragment.length<=24000&&!duplicate&&[...values.keys()].every(key=>allowed.has(key))&&
   values.get('type')==='recovery'&&typeof access==='string'&&access.length>0&&access.length<=16384&&
   typeof refresh==='string'&&refresh.length>0&&refresh.length<=4096&&
   (!values.has('token_type')||values.get('token_type')==='bearer')&&(!values.has('sb')||values.get('sb')==='')){
   recovery={access_token:access,refresh_token:refresh};
  }
 }
 fragment='';query='';
}catch{captureFailed=true;recovery=null;}
const target=document.createElement('main');
target.id='recipient-security';
target.className='recipient-security';
target.setAttribute('aria-busy','true');
document.body.replaceChildren(target);
const heading=document.createElement('h1');
heading.textContent='Preparando tu acceso seguro…';
target.append(heading);
let mounted=null,closed=false;
addEventListener('pagehide',()=>{closed=true;recovery=null;mounted?.dispose();target.replaceChildren();});
async function boot(){
 try{
  if(captureFailed||!['/portal/','/portal/index.html','/portal/recover.html','/portal/mfa-setup.html'].includes(location.pathname))throw Error();
  const stylesheet=document.createElement('link');stylesheet.rel='stylesheet';stylesheet.href=new URL('../1.5.36/security-recovery.css',import.meta.url).href;document.head.append(stylesheet);
  const [{readPublicConfiguration},{createClient},{mountRecipientSecurity}]=await Promise.all([
   import('../1.3.0/configuration.mjs'),import('../1.0.1/vendor/supabase-js-2.119.2.mjs'),import('./recipient-security.mjs')
  ]);
  const response=await fetch('/portal/app-config.json',{cache:'no-store',referrerPolicy:'no-referrer',signal:AbortSignal.timeout(15000)});
  if(!response.ok||closed)throw Error();
  const cfg=readPublicConfiguration(await response.json());
  if(cfg.supabaseUrl!=='https://vgksadeprdrrvllknqul.supabase.co'||closed)throw Error();
  const client=createClient(cfg.supabaseUrl,cfg.publishableKey,{auth:{
   persistSession:false,autoRefreshToken:false,detectSessionInUrl:false,storageKey:'unara-recipient-security-v2'
  }});
  if(closed)return;
  mounted=mountRecipientSecurity({root:target,client,mode,recovery});
  recovery=null;
  target.setAttribute('aria-busy','false');
 }catch{
  recovery=null;if(closed)return;
  heading.textContent='No se pudo preparar este acceso.';
  const text=document.createElement('p');text.textContent='Abre el enlace oficial completo o contacta a tu Super Admin. No se enviará otro correo automáticamente.';
  target.replaceChildren(heading,text);target.setAttribute('aria-busy','false');
 }
}
void boot();
