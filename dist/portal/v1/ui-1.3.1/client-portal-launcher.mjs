/** Temporary client-view launcher. Never initializes Auth, storage or an SDK. */
const MAX_LIFETIME=30*60*1000,SETUP_DEADLINE=20000;
const NONCE=/^[A-Za-z0-9_-]{22,128}$/;
const root=document.getElementById('client-portal-launcher');
const ownOrigin=new URL(document.URL).origin;
let openerRef=window.opener,frame=null,port=null,transferred=false,ended=false,setupTimer=0,expiryTimer=0;
let nonce='';try{nonce=decodeURIComponent(location.hash.slice(1));}catch{}
function card(message){
 const section=document.createElement('section');section.className='launcher-card';section.setAttribute('role','status');
 const title=document.createElement('h1');title.textContent='Portal del cliente';
 const description=document.createElement('p');description.textContent=message;
 const close=document.createElement('button');close.type='button';close.textContent='Cerrar vista';close.addEventListener('click',()=>{finish('Vista cerrada.');try{window.close();}catch{}});
 section.append(title,description,close);root.classList.remove('is-frame');root.replaceChildren(section);
}
function finish(message){
 if(ended)return;ended=true;clearTimeout(setupTimer);clearTimeout(expiryTimer);window.removeEventListener('message',start);
 if(port){try{port.close();}catch{}port=null;}if(frame){frame.remove();frame=null;}openerRef=null;
 try{window.opener=null;}catch{}try{history.replaceState(null,'',location.pathname+location.search);}catch{}card(message);
}
function start(event){
 if(ended||transferred||event.source!==openerRef||event.origin!==ownOrigin)return;
 const value=event.data;if(!value||value.type!=='unara-client-portal-start'||value.nonce!==nonce||event.ports.length!==1)return;
 const now=Date.now();if(!Number.isSafeInteger(value.expiresAt)||value.expiresAt<=now||value.expiresAt>now+MAX_LIFETIME){event.ports[0].close();finish('Esta vista ya no está disponible.');return;}
 transferred=true;window.removeEventListener('message',start);port=event.ports[0];
 try{window.opener=null;if(window.opener!==null)throw Error();openerRef=null;history.replaceState(null,'',location.pathname+location.search);}catch{finish('No se pudo preparar una vista aislada.');return;}
 frame=document.createElement('iframe');frame.setAttribute('sandbox','allow-scripts allow-downloads');frame.setAttribute('referrerpolicy','no-referrer');frame.title='Portal del cliente';
 frame.addEventListener('load',()=>{
  if(ended||!port||Date.now()>=value.expiresAt){finish('Esta vista ya no está disponible.');return;}
  try{frame.contentWindow.postMessage({type:'unara-client-portal-start',nonce,expiresAt:value.expiresAt},'*',[port]);port=null;clearTimeout(setupTimer);}catch{finish('No se pudo preparar una vista aislada.');}
 },{once:true});
 frame.src=new URL('./client-portal-frame.html?v=1.3.10',import.meta.url).href;root.classList.add('is-frame');root.replaceChildren(frame);
 expiryTimer=setTimeout(()=>finish('Esta vista temporal finalizó. Abre una nueva desde el proyecto.'),Math.max(0,value.expiresAt-Date.now()));
}
window.addEventListener('message',event=>{
 if(ended||!frame||event.source!==frame.contentWindow||event.origin!=='null')return;
 if(event.data?.type==='unara-client-portal-frame-close'&&event.data?.nonce===nonce){finish('Vista cerrada.');try{window.close();}catch{}}
});
window.addEventListener('pagehide',()=>{if(port)try{port.close();}catch{}port=null;if(frame){frame.remove();frame=null;}openerRef=null;try{window.opener=null;history.replaceState(null,'',location.pathname+location.search);}catch{}});
if(window.parent!==window||!openerRef||!NONCE.test(nonce)||ownOrigin==='null'){
 try{window.opener=null;history.replaceState(null,'',location.pathname+location.search);}catch{}finish('Abre esta vista temporal desde el proyecto autorizado.');
}else{
 window.addEventListener('message',start);setupTimer=setTimeout(()=>finish('No se pudo iniciar la vista temporal. Ábrela de nuevo desde el proyecto.'),SETUP_DEADLINE);
 try{openerRef.postMessage({type:'unara-client-portal-launcher-ready',nonce},ownOrigin);}catch{finish('No se pudo iniciar la vista temporal.');}
}
