const UUID=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const BUCKET='unara-v1-private',MAX=10*1024*1024;
const COLUMNS='id,project_id,service_id,title,file_name,media_type,size_bytes,bucket_id,object_path,created_at,shared_with_client,active';
const stable=value=>value&&typeof value==='object'?Array.isArray(value)?value.map(stable):Object.fromEntries(Object.keys(value).sort().map(key=>[key,stable(value[key])])):value;
const equal=(a,b)=>JSON.stringify(stable(a))===JSON.stringify(stable(b));
const id=value=>{if(typeof value!=='string'||!UUID.test(value))throw Error('Selecciona una referencia válida.');return value;};
const text=(value,max,required=false)=>{if(typeof value!=='string')throw Error('Revisa los datos de la solicitud.');const result=value.trim();if(result.length>max||required&&!result)throw Error('Revisa los datos de la solicitud.');return result;};
const sha=async blob=>[...new Uint8Array(await crypto.subtle.digest('SHA-256',await blob.arrayBuffer()))].map(b=>b.toString(16).padStart(2,'0')).join('');
async function sourceId(requestId,hash){const bytes=new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode('unara-signature-source|'+id(requestId)+'|'+hash))).slice(0,16);bytes[6]=(bytes[6]&15)|128;bytes[8]=(bytes[8]&63)|128;const h=[...bytes].map(v=>v.toString(16).padStart(2,'0')).join('');return h.slice(0,8)+'-'+h.slice(8,12)+'-'+h.slice(12,16)+'-'+h.slice(16,20)+'-'+h.slice(20);}
function canonical(projectId,payload,sourceDocumentId){
 const signers=Array.isArray(payload.signers)?payload.signers.map(row=>({id:id(row.id),name:text(row.name,240,true),email:text(row.email,320,true).toLowerCase()})):[];
 return {project_id:id(projectId),source_document_id:id(sourceDocumentId),destination_service_id:payload.destination_service_id?id(payload.destination_service_id):null,title:text(payload.title,240,true),message:text(payload.message||'',5000),source_sha256:payload.source_sha256,signers,fields:payload.fields,pages:payload.pages};
}
function sameDraft(row,input){return row&&row.project_id===input.project_id&&row.source_document_id===input.source_document_id&&row.destination_service_id===input.destination_service_id&&row.title===input.title&&row.message===input.message&&row.source_sha256===input.source_sha256&&equal(row.signers,input.signers)&&equal(row.fields,input.fields)&&equal(row.pages,input.pages);}
function dto(row){if(!row||!UUID.test(row.id)||!UUID.test(row.project_id)||!Number.isSafeInteger(row.revision)||row.revision<1||!Array.isArray(row.signers)||!Array.isArray(row.fields)||!Array.isArray(row.pages))throw Error('No se pudo confirmar la solicitud. Actualiza su lectura.');return row;}
async function bounded(promise,ms=45000){let timer;try{return await Promise.race([promise,new Promise((_,reject)=>{timer=setTimeout(()=>reject(Error('La operación sigue sin confirmarse. Actualiza su estado antes de reintentar.')),ms);})]);}finally{clearTimeout(timer);}}
function failure(code){const error=Error(code==='40001'?'La solicitud cambió. Actualiza antes de guardar o enviar.':code==='42501'?'La sesión cambió o no permite esta operación. Vuelve a comprobar el acceso.':code==='22023'||code==='23514'||code==='23503'?'Revisa el proyecto, el PDF, los firmantes y las posiciones de firma.':'No se pudo confirmar la operación. Actualiza antes de reintentar.');error.confirmedRejection=['40001','42501','22023','23514','23503','23505','P0001'].includes(code);return error;}
export function createSignatureData(client){
 const documents=()=>client.from('unara_v1_documents');
 async function read(query){const r=await bounded(query);if(r?.error)throw failure(r.error.code);return r.data;}
 async function list(projectId){const rows=await read(client.rpc('unara_v1_signature_list',{p_project_id:id(projectId)}));if(!Array.isArray(rows))throw Error('No se pudo consultar las solicitudes del proyecto.');return rows.map(dto);}
 async function edge(action,request){
  if(typeof client.functions?.invoke!=='function')throw Error('El servicio de firma todavía no está disponible.');
  const result=await bounded(client.functions.invoke('unara-signatures',{body:{action,...request}}),120000);
  if(result.error){let info;try{info=await result.error.context?.json?.();}catch{}const error=Error(typeof info?.error?.message==='string'?info.error.message:'No se pudo confirmar el servicio de firma. Actualiza la solicitud antes de reintentar.');error.code=info?.error?.code||'service_unavailable';throw error;}
  return result.data;
 }
 async function loadDocument(row,isCurrent=()=>true){
  const current=()=>{if(!isCurrent())throw Error('La sesión cambió. Vuelve a abrir el proyecto.');};current();id(row?.id);id(row?.project_id);
  if(row.media_type!=='application/pdf'||row.bucket_id!==BUCKET||typeof row.file_name!=='string'||row.object_path!==row.project_id+'/'+row.id+'/'+row.file_name||!row.active||row.size_bytes<1||row.size_bytes>MAX)throw Error('Selecciona un PDF privado disponible.');
  const r=await bounded(client.storage.from(BUCKET).download(row.object_path));current();if(r.error||!(r.data instanceof Blob)||r.data.size!==Number(row.size_bytes))throw Error('No se pudo consultar el PDF. Actualiza el proyecto.');return r.data;
 }
 async function saveDraft(projectId,payload,{requestId,expectedRevision=0}={},isCurrent=()=>true){
  id(requestId);if(!isCurrent())throw Error('La sesión cambió.');
  const input=canonical(projectId,payload,payload.source_document_id);
  const row=dto(await read(client.rpc('unara_v1_signature_save_draft',{p_id:requestId,p_expected_revision:expectedRevision,p_input:input})));
  if(!isCurrent())throw Error('La sesión cambió. La solicitud requiere una nueva lectura.');
  const rows=await list(projectId);if(!isCurrent())throw Error('La sesión cambió.');
  const confirmed=rows.find(r=>r.id===row.id&&r.revision===row.revision);
  if(!confirmed||!sameDraft(confirmed,input))throw Error('El borrador pudo guardarse, pero su lectura no se confirmó. Actualiza antes de reintentar.');
  return {request:confirmed,requests:rows};
 }
 async function uploadAndSaveDraft(projectId,file,payload,meta,isCurrent=()=>true){
  const current=()=>{if(!isCurrent())throw Error('La sesión cambió durante la subida. Vuelve a consultar el proyecto antes de reintentar.');};current();id(projectId);id(meta?.requestId);
  if(!(file instanceof Blob)||file.type!=='application/pdf'||file.size<1||file.size>MAX)throw Error('Selecciona un PDF de hasta 10 MB.');
  const fileName=typeof file.name==='string'?file.name.trim():'';
  if(!fileName||fileName.length>240||!/\.pdf$/i.test(fileName)||/[\\/\x00-\x1f]/.test(fileName))throw Error('El nombre del PDF no es válido.');
  const actualHash=await sha(file);current();if(actualHash!==payload.source_sha256)throw Error('El PDF cambió. Vuelve a preparar las posiciones de firma.');
  const documentId=await sourceId(meta.requestId,actualHash),objectPath=projectId+'/'+documentId+'/'+fileName;
  let row=await read(documents().select(COLUMNS).eq('id',documentId).maybeSingle());current();
  if(row){
   if(row.project_id!==projectId||row.file_name!==fileName||row.object_path!==objectPath||row.media_type!=='application/pdf'||Number(row.size_bytes)!==file.size||!row.active)throw Error('El documento de este borrador requiere revisión.');
   const existing=await loadDocument(row,isCurrent);if(await sha(existing)!==actualHash)throw Error('La versión guardada del PDF cambió. Revisa el documento antes de continuar.');
  }else{
   const uploaded=await bounded(client.storage.from(BUCKET).upload(objectPath,file,{upsert:false,contentType:'application/pdf'}));current();
   if(uploaded.error){const prior=await bounded(client.storage.from(BUCKET).download(objectPath));current();if(prior.error||!(prior.data instanceof Blob)||await sha(prior.data)!==actualHash)throw Error('No se pudo confirmar la subida privada. Actualiza antes de reintentar.');}
   const inserted=await bounded(documents().insert({id:documentId,project_id:projectId,service_id:payload.destination_service_id||null,title:text(payload.title,240,true),file_name:fileName,media_type:'application/pdf',size_bytes:file.size,bucket_id:BUCKET,object_path:objectPath,shared_with_client:false,active:true}).select(COLUMNS).maybeSingle());current();
   row=inserted.data;
   if(inserted.error||!row){const confirmation=await bounded(documents().select(COLUMNS).eq('id',documentId).maybeSingle());current();row=confirmation.data;if(confirmation.error||!row)throw Error('El PDF quedó privado, pero falta confirmar su registro. Actualiza antes de reintentar.');}
   if(row.id!==documentId||row.project_id!==projectId||row.object_path!==objectPath||Number(row.size_bytes)!==file.size||row.shared_with_client!==false)throw Error('El archivo subido requiere revisión. No se envió a ningún firmante.');
  }
  try{return {...await saveDraft(projectId,{...payload,source_document_id:documentId},meta,isCurrent),document:row};}
  catch(error){error.uploadedDocument=row;throw error;}
 }
 return Object.freeze({
  list,loadDocument,saveDraft,uploadAndSaveDraft,
  async status(){const s=await edge('status');if(typeof s?.ready!=='boolean'||!['test','live',null].includes(s.mode))throw Error('No se pudo comprobar la conexión de firma.');return s;},
  async send(request){dto(request);const r=await edge('send',{request_id:id(request.id),expected_revision:request.revision});return dto(r?.request);},
  async refresh(request){dto(request);const r=await edge('refresh',{request_id:id(request.id)});return dto(r?.request);}
 });
}
