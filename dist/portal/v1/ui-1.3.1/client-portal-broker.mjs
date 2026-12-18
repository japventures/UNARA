// Runs only in the original authenticated work tab. The opaque client frame
// receives a finite MessagePort capability, never the Admin SDK or credentials.
const UUID=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const MAX_LIFETIME=30*60*1000;
const own=(row,keys)=>Object.fromEntries(keys.filter(key=>Object.hasOwn(row,key)).map(key=>[key,row[key]]));
function publicSnapshot(snapshot,projectId){
 if(!snapshot||!Array.isArray(snapshot.projects)||snapshot.projects.length!==1||snapshot.projects[0].id!==projectId||snapshot.projects[0].status!=='active')throw Error('Proyecto no disponible.');
 const keys={projects:['id','title','status','development_route','disposition','created_at'],services:['id','project_id','firm_key','title','start_month','end_month','active','created_at'],stages:['id','service_id','title','position'],tasks:['id','stage_id','title','position','status','due_on','assignee_label','revision','dependency_blocked'],documents:['id','project_id','service_id','title','file_name','created_at','shared_with_client','active'],taskShares:['task_id','project_id','requires_client_action','active']};
 if(!Array.isArray(snapshot.tasks)||snapshot.tasks.some(task=>typeof task.dependency_blocked!=='boolean'))throw Error('Lectura de dependencias incompleta.');
 const result={};for(const [name,fields]of Object.entries(keys)){if(!Array.isArray(snapshot[name]))throw Error('Lectura incompleta.');result[name]=snapshot[name].map(row=>own(row,fields));}return result;
}
export function openClientPortal({window:hostWindow,projectId,isCurrent,authorize,reader,onBlocked,onClosed}={}){
 if(!hostWindow||!UUID.test(projectId)||!isCurrent?.()||typeof authorize!=='function'||typeof reader?.load!=='function'||typeof reader?.downloadDocument!=='function')return null;
 const nonce=hostWindow.crypto.randomUUID(),url=new URL('./client-portal.html?v=1.3.10',import.meta.url);url.hash=nonce;
 // Synchronous opening preserves the user's click activation. The launcher
 // severs opener before booting the sandbox and never initializes Admin Auth.
 let popup;try{popup=hostWindow.open(url.href,'_blank');}catch{onBlocked?.();return null;}
 if(!popup){onBlocked?.();return null;}
 const expiresAt=Date.now()+MAX_LIFETIME;
 let closed=false,port=null,transferred=false,ready=false,inflight=false,snapshot=null,permissionCheck=null,lastPermissionCheck=0,probe=0,startTimer=0;
 const seen=new Set();
 const current=()=>!closed&&Date.now()<expiresAt&&isCurrent()&&!popup.closed;
 function post(value){if(!closed&&port)try{port.postMessage(value);}catch{close();}}
 function close({closeWindow=false}={}){
  if(closed)return;closed=true;reader.clear?.();snapshot=null;hostWindow.removeEventListener('message',onLauncherReady);hostWindow.clearInterval(probe);hostWindow.clearTimeout(startTimer);
  if(port){try{port.postMessage({type:'end',reason:'La sesión de vista del cliente finalizó. Abre una nueva desde el proyecto.'});}catch{}port.onmessage=null;port.onmessageerror=null;port.close();port=null;}
  if(closeWindow)try{popup.close();}catch{}
  onClosed?.(handle);
 }
 async function bounded(operation){let timer;try{return await Promise.race([operation,new Promise((_,reject)=>{timer=hostWindow.setTimeout(()=>reject(Error('Tiempo de consulta agotado.')),40000);})]);}finally{hostWindow.clearTimeout(timer);}}
 async function confirmPermission(){
  if(!current())throw Error('Vista finalizada.');
  if(!permissionCheck)permissionCheck=bounded(Promise.resolve().then(()=>authorize())).then(allowed=>{if(allowed!==true||!current())throw Error('Acceso no disponible.');lastPermissionCheck=Date.now();return true;}).finally(()=>{permissionCheck=null;});
  return permissionCheck;
 }
 async function request(message){
  if(!current()){close();return;}
  if(!message||typeof message!=='object'||Array.isArray(message))return;
  if(message.type==='ready'){
   if(ready||message.nonce!==nonce){close();return;}ready=true;hostWindow.clearTimeout(startTimer);return;
  }
  const id=message.id,action=message.action;
  if(!ready||!Number.isSafeInteger(id)||id<1||seen.has(id)||!['load','download','ping','close'].includes(action)){close();return;}
  const fields=Object.keys(message),allowed=action==='download'?['id','action','documentId']:['id','action'];
  if(fields.some(key=>!allowed.includes(key))||action==='download'&&(typeof message.documentId!=='string'||!UUID.test(message.documentId))){close();return;}
  if(seen.size>=10000){close();return;}seen.add(id);
  if(action==='close'){post({id,ok:true});close({closeWindow:true});return;}
  if(action==='ping'){post({id,ok:true,data:{expiresAt}});return;}
  if(inflight){post({id,ok:false,error:'Hay una consulta en curso. Espera a que termine.'});return;}
  inflight=true;
  try{
   await confirmPermission();if(!current())return;
   if(action==='load'){
    snapshot=null;const loaded=await bounded(reader.load(projectId));if(!current())return;
    await confirmPermission();if(!current())return;
    const dto=publicSnapshot(loaded,projectId);snapshot=loaded;post({id,ok:true,data:dto});
   }else{
    const document=snapshot?.documents.find(row=>row.id===message.documentId&&row.project_id===projectId&&row.active===true&&row.shared_with_client===true);
    if(!document)throw Error('Documento no disponible.');
    const blob=await bounded(reader.downloadDocument(document));if(!current())return;
    await confirmPermission();if(!current())return;
    if(!(blob instanceof Blob)||blob.size!==document.size_bytes)throw Error('Descarga no confirmada.');
    post({id,ok:true,blob:new Blob([blob],{type:document.media_type})});
   }
  }catch{
   if(current())post({id,ok:false,error:'No se pudo confirmar el contenido compartido. Actualiza la vista o ábrela de nuevo desde el proyecto.'});
   // Any denied or uncertain authority ends the capability; no Admin fallback.
   close();
  }finally{inflight=false;}
 }
 function onLauncherReady(event){
  if(closed||transferred||event.source!==popup||event.origin!==url.origin||event.data?.type!=='unara-client-portal-launcher-ready'||event.data?.nonce!==nonce)return;
  if(!current()){close();return;}
  transferred=true;hostWindow.removeEventListener('message',onLauncherReady);
  const channel=new hostWindow.MessageChannel();port=channel.port1;port.onmessage=event=>{void request(event.data);};port.onmessageerror=()=>close();port.start();
  try{popup.postMessage({type:'unara-client-portal-start',nonce,expiresAt},url.origin,[channel.port2]);}catch{channel.port2.close();close();}
 }
 const handle=Object.freeze({close,focus(){if(current())try{popup.focus();}catch{}},projectId});
 hostWindow.addEventListener('message',onLauncherReady);
 startTimer=hostWindow.setTimeout(()=>close(),20000);
 probe=hostWindow.setInterval(()=>{
  if(!current()){close();return;}
  if(ready&&Date.now()-lastPermissionCheck>=30000&&!permissionCheck)void confirmPermission().catch(()=>close());
 },1000);
 return handle;
}
