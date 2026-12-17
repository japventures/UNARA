import {FIRMS} from '../1.5.43/model.mjs';
// The origin of truth is the signed-in subject under RLS. Do not pass file paths,
// email addresses, roles or service credentials with an upload.
export async function loadRequests(client, data, owner) {
 const services=new Map(data.services.map(s=>[s.id,s]));
 if(!services.size)return [];
 const {data:rows,error}=await client.from('unara_v138_requests')
  .select('id,project_id,service_id,title,kind').eq('user_id',owner)
  .eq('state','pending').eq('shared',true).order('created_at');
 if(error||!Array.isArray(rows))throw Error('No se pudieron leer las solicitudes.');
 return rows.map(r=>{
  const service=services.get(r.service_id);
  if(!service||service.project_id!==r.project_id||!['sign','upload'].includes(r.kind)||!r.id||!r.title)throw Error('Revisa el acceso a la solicitud.');
  return {id:r.id,title:r.title,project:r.project_id,service:r.service_id,firm:service.firm_key,kind:r.kind};
 });
}
// A new server snapshot is required to retry an upload whose outcome is unknown.
const attempts=new WeakMap();
const receiptError=()=>Object.assign(Error('Actualiza las solicitudes antes de reintentar.'),{code:'CHECK_RECEIPT'});
const signatures={
 'application/pdf':[0x25,0x50,0x44,0x46,0x2d],
 'image/png':[137,80,78,71,13,10,26,10],
 'image/jpeg':[255,216,255]
};
export async function receiveUpload(client,context,id,kind,file,current) {
 const allowed=()=>current()&&kind==='upload'&&context.clientRequests?.some(r=>r.id===id&&r.kind===kind);
 if(!allowed()||!(file instanceof Blob)||file.size<8||file.size>5000000||
    !Object.hasOwn(signatures,file.type))throw Error('Archivo no válido.');
 const pending=attempts.get(context)??new Set();
 if(pending.has(id))throw receiptError();
 attempts.set(context,pending);
 pending.add(id);
 let submitted=false;
 try{
  const bytes=new Uint8Array(await file.arrayBuffer());
  if(!signatures[file.type].every((v,i)=>bytes[i]===v))throw Object.assign(Error('Formato incorrecto.'),{code:'INVALID_FILE'});
  let binary='';
  for(let i=0;i<bytes.length;i+=16384)binary+=String.fromCharCode(...bytes.subarray(i,i+16384));
  if(!allowed())throw Error('Acceso actualizado.');
  const encoded=btoa(binary);
  submitted=true;
  const {data,error}=await client.rpc('unara_v138_receive_file',{request_key:id,encoded});
  if(error||data?.state!=='received'||!allowed())throw receiptError();
  context.clientRequests=context.clientRequests.filter(r=>r.id!==id);
  return {state:'received'};
 }catch(error){
  if(submitted)throw receiptError();
  pending.delete(id);
  throw error;
 }
}

function signRequest(snapshot,id){
 const r=snapshot.clientRequests?.find(r=>r.id===id&&r.kind==='sign');
 if(!r?.service||!r.project||typeof r.firm!=='string'||!Object.hasOwn(FIRMS,r.firm))throw Error('Empresa no disponible.');
 return {firm:r.firm,service:r.service,project:r.project};
}
const sameService=(r,data)=>data?.firm===r.firm&&data.service===r.service&&data.project===r.project;
// Only accept a server-issued signing session for the active request.
export async function signingSession(client,snapshot,id,current){
 const request=signRequest(snapshot,id);
 if(!current())throw Error('Solicitud no disponible.');
 const {data,error}=await client.functions.invoke('unara-signature-session',{body:{id}});
 if(error||!current()||!sameService(request,data)||typeof data?.url!=='string')throw Error('Sesión no disponible.');
 const url=new URL(data.url);
 if(!['https://www.signwell.com','https://signwell.com'].includes(url.origin)||url.username||url.password||url.pathname==='/')throw Error('Destino no válido.');
 url.searchParams.set('signwell_embedded_iframe','1');
 return url.href;
}
export async function openSignature(client,snapshot,id,current,host,refresh){
 if(host.querySelector('.unara-sign-session'))throw Error('Ya hay una firma abierta.');
 const request=signRequest(snapshot,id);
 const company=FIRMS[request.firm];
 const url=await signingSession(client,snapshot,id,current);
 if(!current()||!host.isConnected||host.querySelector('.unara-sign-session'))throw Error('Solicitud no disponible.');
 const dialog=document.createElement('dialog');
 dialog.className='unara-sign-session';
 dialog.setAttribute('aria-label','Revisar y firmar');
 const frame=document.createElement('iframe');
 frame.title='Firma electrónica';
 frame.referrerPolicy='no-referrer';
 const close=document.createElement('button');
 close.type='button';
 close.textContent='Volver al portal';
 close.onclick=()=>dialog.close();
 const label=document.createElement('strong');
 label.textContent='Empresa prestadora · '+company;
 label.style.margin='0 16px 10px';
 dialog.append(close,label,frame);
 host.append(dialog);
 dialog.showModal();
 // A message can request a refresh, never certify a signature.
 const origin=new URL(url).origin;
 let disposed=false,checking=false;
 const timer=setInterval(()=>{if(!dialog.isConnected||!current())dispose(false);},750);
 function dispose(sync){
  if(disposed)return;
  disposed=true;
  window.removeEventListener('message',onMessage);
  clearInterval(timer);
  frame.remove();
  dialog.remove();
  if(sync&&current())refresh();
 }
 async function onMessage(event){
  if(disposed||checking||!current()||!dialog.isConnected||event.origin!==origin||
     !frame.contentWindow||event.source!==frame.contentWindow)return;
  if(event.data?.type==='SW-document.closed'){dialog.close();return;}
  if(event.data?.type!=='SW-document.completed')return;
  checking=true;
  const status=document.createElement('p');
  status.setAttribute('role','status');
  status.textContent='Verificando tu firma…';
  frame.replaceWith(status);
  let confirmed=false;
  try{
   const {data,error}=await client.functions.invoke('unara-signature-session',{body:{id,check:true}});
   confirmed=!error&&sameService(request,data)&&data?.state==='completed';
  }catch{}
  if(disposed||!dialog.isConnected||!current())return;
  status.textContent=confirmed?company+' · Firma confirmada. Puedes volver al portal.':
   'Aún no pudimos confirmar tu firma. Vuelve al portal y actualiza tus solicitudes.';
  close.focus();
 }
 dialog.addEventListener('close',()=>dispose(true),{once:true});
 window.addEventListener('message',onMessage);
 frame.src=url;
 return {state:'opened'};
}
