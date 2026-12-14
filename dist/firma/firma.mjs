import {readPublicConfiguration} from '../portal/v1/1.3.0/configuration.mjs';
import {createSelfSecurityTransport} from '../portal/v1/1.5.38/self-security-transport.mjs';
import {createClient} from '../portal/v1/1.0.1/vendor/supabase-js-2.119.2.mjs';
const $=s=>document.querySelector(s), frame=$('#stage'), open=$('#open'), msg=$('#msg'), result=$('#result');
const refresh=$('#refresh'), login=$('#login'), closeButton=$('#close'), intro=$('#intro');
let client,listener,watch,attempt=0;
function clearFrame(){
  clearTimeout(watch);frame.onload=null;
  if(listener)removeEventListener('message',listener);listener=null;frame.hidden=true;frame.removeAttribute('src');
  closeButton.hidden=true;intro.hidden=false;$('main').classList.remove('wide');
}
function reset(){
  attempt++;clearFrame();
  open.hidden=true;login.hidden=true;refresh.hidden=true;$('#fields').hidden=true;$('#note').hidden=true;
  msg.textContent='';result.textContent='';$('h2').textContent='Firma dentro de UNARA';
}
function stop(label){
 reset();result.textContent=label;result.focus();refresh.hidden=false;
 refresh.textContent='Verificar estado';
}
function loginRequired(){
 reset();msg.textContent='Inicia sesión en el portal con la cuenta autorizada. Después vuelve aquí y verifica el acceso.';
 login.hidden=false;refresh.hidden=false;refresh.textContent='Verificar acceso';
}
function safeURL(raw){
 const u=new URL(raw);
 if(!['https://www.signwell.com','https://signwell.com'].includes(u.origin)||u.username||u.password||u.pathname==='/')throw Error();
 // The provider requires this marker in embedded mode, as in its official SDK.
 u.searchParams.set('signwell_embedded_iframe','1');
 return u.href;
}
async function update(action){
 reset();
 const serial=attempt;
 msg.textContent=action==='open'?'Preparando tu documento…':'Verificando tu acceso…';
 try{
   if(!client){
    const config=readPublicConfiguration(await (await fetch('/portal/app-config.json',{cache:'no-store'})).json());
    const auth=createSelfSecurityTransport({supabaseUrl:config.supabaseUrl});
    client=createClient(config.supabaseUrl,config.publishableKey,{global:{fetch:auth.fetch},auth:{persistSession:true,autoRefreshToken:true,detectSessionInUrl:false}});
    client.auth.onAuthStateChange(event=>{if(event==='SIGNED_OUT')loginRequired()});
   }
   const {data:session}=await client.auth.getSession();
   if(serial!==attempt)return;
   if(!session?.session){loginRequired();return}
   const {data,error}=await client.functions.invoke('unara-firma-piloto',{body:{action}});
   if(serial!==attempt)return;
   if(error?.context?.status===401){loginRequired();return}
   if(error?.context?.status===403){stop('Esta prueba está reservada a la cuenta autorizada.');return}
   if(error||data?.mode!=='test')throw Error();
   $('h2').textContent='Calendario de obra · Homer';
   if(data.state==='archived' && data.archived===true){
     msg.textContent='Prueba completada. El PDF firmado está guardado en el proyecto.';return;
   }
   if(data.code && data.code!=='provider_preparing'){stop('La preparación requiere revisión. No se enviarán solicitudes adicionales.');return}
   if(['new','draft','ready','sent','partially_signed'].includes(data.state)&&!data.url){
     msg.textContent=data.state==='new'?'PDF de una página · Completa los tres campos.':'PDF de una página · Puedes continuar tu prueba.';
     $('#fields').hidden=false;$('#note').hidden=false;open.hidden=false;
     if(data.state!=='new'){refresh.hidden=false;refresh.textContent='Verificar estado'}
     return;
   }
   if(!data.url){stop('Comprobando el estado de la solicitud. Verifica de nuevo en unos momentos.');return}
   if(action!=='open'||!['sent','partially_signed'].includes(data.state))throw Error();
   const url=safeURL(data.url);
   intro.hidden=true;frame.hidden=false;closeButton.hidden=false;$('main').classList.add('wide');
   // Keep remote code on the provider origin. Never grant it the portal's storage.
   const origins=['https://www.signwell.com','https://signwell.com'];
   listener=event=>{
    if(serial!==attempt||event.source!==frame.contentWindow||!origins.includes(event.origin))return;
    switch(event.data?.type){
     case 'SW-document.documentLoaded':clearTimeout(watch); break;
     case 'SW-document.completed':update('refresh');break;
     case 'SW-document.closed':stop('Cerraste la revisión.');break;
     case 'SW-document.error':stop('No se pudo abrir el visor. Verifica el estado.');break;
    }
   };
   addEventListener('message',listener);
   frame.onload=()=>{
    if(serial!==attempt)return;
    clearTimeout(watch);
    const payload={isEmbedded:true,isEmbeddedModal:false,isLargeDevice:matchMedia('(min-width: 769px)').matches,
      allowRedirect:false,iframeRedirect:false,allowShareLink:false,allowCC:false,allowClose:true,allowDownload:true,
      showHeader:true,signatureDefaultName:true};
    frame.contentWindow.postMessage({type:'SW-Embedder-SetAttr',payload},new URL(url).origin);
   };
   watch=setTimeout(()=>{if(serial===attempt)stop('El visor tardó demasiado. Verifica el estado.');},30000);
   frame.src=url;
 }catch{
   if(serial!==attempt)return;
   stop('No se pudo verificar la solicitud. Comprueba el estado antes de continuar.');
 }
}
open.addEventListener('click',()=>update('open'));
refresh.addEventListener('click',()=>update(refresh.textContent==='Verificar acceso'?'status':'refresh'));
closeButton.addEventListener('click',()=>stop('Cerraste la revisión.'));
addEventListener('pagehide',reset);
addEventListener('pageshow',event=>{if(event.persisted)update('status')});
update('status');
