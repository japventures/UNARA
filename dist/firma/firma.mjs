import {readPublicConfiguration} from '../portal/v1/1.3.0/configuration.mjs';
import {createSelfSecurityTransport} from '../portal/v1/1.5.38/self-security-transport.mjs';
import {createClient} from '../portal/v1/1.0.1/vendor/supabase-js-2.119.2.mjs';
import {createProjectFilesData} from '../portal/v1/ui-1.3.1/project-files-data.mjs';
const $=s=>document.querySelector(s),frame=$('#stage'),intro=$('#panel'),closeButton=$('#close');
const open=$('#open'),refresh=$('#refresh'),login=$('#login'),view=$('#view'),project=$('#project');
const uuid=value=>typeof value==='string'&&/^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/.test(value);
let client,listener,watch,retry,attempt=0,record=null,checking=false,owner=null;
function clearFrame(){
  clearTimeout(watch);frame.onload=null;
  if(listener)removeEventListener('message',listener);listener=null;frame.hidden=true;frame.removeAttribute('src');
  closeButton.hidden=true;intro.hidden=false;$('main').classList.remove('wide');
}

function reset(){
 attempt++;clearTimeout(retry);clearFrame();record=null;
 for(const el of [open,login,refresh,view,project])el.hidden=true;
 view.disabled=false;view.textContent='Ver documento';
 $('#notice').textContent='';refresh.className='text';refresh.textContent='Verificar estado';
}
function display(title,description,details=false,done=false){
 $('h1').textContent=title;$('#desc').textContent=description;
 $('#status').setAttribute('href',done?'#tick':'#time');
 document.body.classList.toggle('pending',!done);
 intro.classList.toggle('plain',!details);$('.row').hidden=!details;
 $('#meta').textContent=done?'Homer · PDF firmado':'Homer · PDF';
}
function stop(label){
 reset();display('Revisa el estado de tu firma',label);
 refresh.hidden=false;refresh.className='primary';
}
function loginRequired(){
 reset();owner=null;checking=false;
 display('Inicia sesión en UNARA','Abre el portal con la cuenta autorizada. Después vuelve aquí para continuar.');
 login.hidden=false;refresh.hidden=false;refresh.textContent='Verificar acceso';
}
function safeURL(raw){
 const u=new URL(raw);
 if(!['https://www.signwell.com','https://signwell.com'].includes(u.origin)||u.username||u.password||u.pathname==='/')throw Error();
 // The provider requires this marker in embedded mode, as in its official SDK.
 u.searchParams.set('signwell_embedded_iframe','1');
 return u.href;
}

async function update(action,step=0){
 reset();const serial=attempt;
 if(!step)display(checking?'Verificando tu firma':action==='open'?'Preparando el documento':'Firma electrónica',
 checking?'Estamos comprobando si tu PDF ya está guardado. Esta página se actualizará automáticamente.':action==='open'?'Abriendo el visor de firma…':'Verificando tu acceso…',checking);
 try{
   if(!client){
    const config=readPublicConfiguration(await (await fetch('/portal/app-config.json',{cache:'no-store'})).json());
    const auth=createSelfSecurityTransport({supabaseUrl:config.supabaseUrl});
    client=createClient(config.supabaseUrl,config.publishableKey,{global:{fetch:auth.fetch},auth:{persistSession:true,autoRefreshToken:true,detectSessionInUrl:false}});
    client.auth.onAuthStateChange((event,session)=>{if(event==='SIGNED_OUT'||(owner && session?.user?.id && owner!==session.user.id))loginRequired()});
   }
   const {data:session}=await client.auth.getSession();
   if(serial!==attempt)return;
   if(!session?.session){loginRequired();return}

   const userId=session.session.user?.id;
   if(!uuid(userId)||owner&&owner!==userId){loginRequired();return}
   owner=userId;
   const {data,error}=await client.functions.invoke('unara-firma-piloto',{body:{action}});
   if(serial!==attempt)return;
   if(error?.context?.status===401){loginRequired();return}
   if(error?.context?.status===403){checking=false;stop('Esta prueba está reservada a la cuenta autorizada.');return}
   if(error||data?.mode!=='test')throw Error();
   if(data.state==='archived'&&data.archived===true){
     checking=false;
     display('Firma completada','Tu documento firmado ya está guardado en los archivos del proyecto Homer.',true,true);
     if(uuid(data.documentId)&&uuid(data.projectId)){
       record={owner,projectId:data.projectId,documentId:data.documentId};view.hidden=project.hidden=false;
     }else $('#notice').textContent='Puedes consultarlo en Archivos desde el portal.';
     return;
   }
   if(['declined','cancelled','expired'].includes(data.state)){
     checking=false;display('Solicitud cerrada','Esta solicitud ya no está disponible para firma.');return;
   }
   if(data.code&&!['provider_preparing','archive_pending'].includes(data.code)){
     stop('La solicitud requiere revisión. No se enviarán solicitudes adicionales.');return;
   }
   if(checking||['completed','archiving','sending'].includes(data.state)||data.code==='archive_pending'){
     checking=true;
     const delays=[1500,2500,4000,6000,10000,15000];
     const more=step<delays.length;
     display('Verificando tu firma',more?'Estamos comprobando si tu PDF ya está guardado. Esta página se actualizará automáticamente.':'Todavía no pudimos confirmar el guardado. Vuelve a comprobar el estado en unos momentos.',true);
     refresh.hidden=false;refresh.className='primary';refresh.textContent=more?'Verificar ahora':'Verificar estado';
     if(more)retry=setTimeout(()=>{if(serial===attempt)update('refresh',step+1)},delays[step]);
     return;
   }
   if(['new','draft','ready','sent','partially_signed'].includes(data.state)&&!data.url){
     display('Revisa y firma tu documento','Completa tus iniciales, la fecha y la firma. Guardaremos el PDF en los archivos del proyecto Homer.',true);
     open.hidden=false;
     if(data.state!=='new')refresh.hidden=false;
     return;
   }
   if(action!=='open'||!['sent','partially_signed'].includes(data.state))throw Error();
   const url=safeURL(data.url);
   intro.hidden=true;frame.hidden=false;closeButton.hidden=false;$('main').classList.add('wide');
   // Keep remote code on the provider origin. Never grant it the portal's storage.
   const origins=['https://www.signwell.com','https://signwell.com'];
   listener=event=>{
    if(serial!==attempt||event.source!==frame.contentWindow||!origins.includes(event.origin))return;
    switch(event.data?.type){
     case 'SW-document.documentLoaded':clearTimeout(watch); break;
     case 'SW-document.completed':checking=true;update('refresh');break;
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

async function showDocument(){
 const ref=record,serial=attempt;
 if(!ref||view.disabled)return;
 const current=()=>record===ref&&attempt===serial&&owner===ref.owner;
 view.disabled=true;view.textContent='Abriendo…';$('#notice').textContent='';
 let preview;
 try{
  preview=window.open('about:blank','_blank');
  if(preview){preview.opener=null;preview.document.title='UNARA · Documento';preview.document.body.textContent='Comprobando tu acceso al PDF…'}
 }catch{preview=null}
 try{
  const api=createProjectFilesData(client);
  const scope=await api.self(owner,ref.projectId,current);
  const snapshot=await api.read(scope,current);
  const file=snapshot.documents.find(x=>x.id===ref.documentId&&x.project_id===ref.projectId);
  if(!current()||!file?.can_open||!file.can_download||file.media_type!=='application/pdf')throw Error();
  const intent={version:1,owner_id:owner,project_id:ref.projectId,permission_fingerprint:scope.permission_fingerprint,
    request_id:crypto.randomUUID(),operation:'download_prepare',binding:null,previous:file,
    payload:{id:file.id,expected_revision:file.revision,expected_digest:file.state_digest}};
  const receipt=await api.write(intent,current);
  const blob=await api.download(receipt.result.transfer,current);
  if(!current())throw Error();
  const url=URL.createObjectURL(new Blob([blob],{type:'application/pdf'}));
  setTimeout(()=>URL.revokeObjectURL(url),60000);
  if(preview&&!preview.closed){preview.location.replace(url);preview=null}
  else{const a=document.createElement('a');a.href=url;a.download=file.file_name;a.rel='noopener';document.body.append(a);a.click();a.remove();$('#notice').textContent='Se inició la descarga del PDF.'}
 }catch{
  try{preview?.close()}catch{}
  if(current())$('#notice').textContent='No pudimos abrir el PDF. Consulta los archivos de Homer desde el proyecto.';
 }finally{if(current()){view.disabled=false;view.textContent='Ver documento'}}
}
view.addEventListener('click',showDocument);
project.addEventListener('click',()=>{
 if(!record||record.owner!==owner)return;
 try{
  sessionStorage.setItem('unara:signature-return',JSON.stringify({owner,id:record.projectId,at:Date.now()}));
  location.assign('/portal/#proyecto-firma');
 }catch{location.assign('/portal/')}
});
open.addEventListener('click',()=>update('open'));
refresh.addEventListener('click',()=>update(refresh.textContent==='Verificar acceso'?'status':'refresh'));
closeButton.addEventListener('click',()=>stop('Cerraste la revisión.'));
addEventListener('pagehide',()=>{reset();display('Firma electrónica','Verificando tu acceso…')});
addEventListener('pageshow',event=>{if(event.persisted)update('status')});
update('status');
