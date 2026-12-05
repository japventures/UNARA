const UUID=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const BUCKET='unara-v1-private';
const MAX_BYTES=10*1024*1024;
const MAX_PIXELS=16_000_000;
const TIMEOUT=45_000;
const COVER_FIELDS='project_id,document_id,revision,created_at,updated_at';
const DOCUMENT_FIELDS='id,project_id,service_id,title,file_name,media_type,size_bytes,bucket_id,object_path,created_at,shared_with_client,active';
const DOCUMENT_KEYS=DOCUMENT_FIELDS.split(',');
const TYPES=new Set(['image/png','image/jpeg']);
const FAILURE={
 stale:'La selección cambió. Esta lectura ya no se utilizará.',
 invalid:'Selecciona una referencia válida de proyecto e imagen.',
 unavailable:'La portada ya no está disponible en este proyecto.',
 conflict:'La portada cambió. Actualiza antes de guardar tu selección.',
 unconfirmed:'No se pudo confirmar la portada. Actualiza antes de intentar guardarla otra vez.',
 read:'No se pudo consultar la portada. Vuelve a actualizar la información.',
 access:'La sesión o los permisos cambiaron. Actualiza el portal para continuar.',
 timeout:'La operación tardó demasiado. Actualiza antes de volver a intentarlo.',
 image:'Selecciona una imagen PNG o JPEG válida.',
 size:'Selecciona una imagen de hasta 10 MB.',
 dimensions:'Selecciona una imagen de hasta 16 megapíxeles.'
};
function failure(kind,{confirmedRejection=false}={}){
 const error=new Error(FAILURE[kind]||FAILURE.read);
 error.name='ProjectCoverError';error.code='cover_'+kind;
 error.stale=kind==='stale';error.unavailable=['unavailable','image','size','dimensions'].includes(kind);
 error.conflict=kind==='conflict';error.retryable=['read','unconfirmed','timeout'].includes(kind);
 error.confirmedRejection=confirmedRejection;
 return error;
}
const isId=value=>typeof value==='string'&&UUID.test(value);
const id=value=>{if(!isId(value))throw failure('invalid');return value.toLowerCase();};
const sameId=(a,b)=>isId(a)&&isId(b)&&a.toLowerCase()===b.toLowerCase();
const object=value=>value!==null&&typeof value==='object'&&!Array.isArray(value);
const tick=()=>globalThis.performance?.now?.()??Date.now();
function guard(isCurrent){
 if(typeof isCurrent!=='function')throw new TypeError('Falta el estado de la lectura de portada.');
 let active=false;try{active=Boolean(isCurrent());}catch{}
 if(!active)throw failure('stale');
}
function budget(isCurrent=null){
 const deadline=tick()+TIMEOUT,controller=typeof AbortController==='function'?new AbortController():null;
 let closed=false;
 const check=()=>{if(isCurrent)guard(isCurrent);if(closed||tick()>=deadline)throw failure('timeout');};
 async function run(value,{late}={}){
  check();
  let task=value;
  if(controller&&typeof task?.abortSignal==='function')task=task.abortSignal(controller.signal);
  const observed=Promise.resolve(task).then(result=>{
   if(closed||tick()>=deadline){try{late?.(result);}catch{}throw failure('timeout');}
   if(isCurrent){try{guard(isCurrent);}catch(error){try{late?.(result);}catch{}throw error;}}
   return result;
  },error=>{if(isCurrent)guard(isCurrent);if(closed||tick()>=deadline)throw failure('timeout');throw error;});
  let timer;
  const timeout=new Promise((_,reject)=>{timer=setTimeout(()=>{let error;try{check();error=failure('timeout');}catch(reason){error=reason;}reject(error);controller?.abort();},Math.max(1,Math.ceil(deadline-tick())));});
  try{return await Promise.race([observed,timeout]);}
  finally{clearTimeout(timer);}
 }
 return {run,check,close(){closed=true;controller?.abort();}};
}
function queryFailure(error){
 const code=String(error?.code||'');
 if(code==='40001')return failure('conflict',{confirmedRejection:true});
 if(['42501','PGRST301','PGRST302','PGRST303'].includes(code)||Number(error?.status)===401||Number(error?.status)===403)return failure('access',{confirmedRejection:true});
 if(['22023','23503','23505','23514'].includes(code))return failure('unavailable',{confirmedRejection:true});
 return failure('read');
}
async function read(query,limit){
 let result;try{result=await limit.run(query);}catch(error){if(error?.name==='ProjectCoverError')throw error;throw failure('read');}
 if(!object(result)||result.error)throw queryFailure(result?.error);
 return result.data;
}
function safeName(name,type){
 return typeof name==='string'&&name.length>=1&&name.length<=240&&name===name.trim()&&!/[\\/\x00-\x1f]/.test(name)&&!['.','..'].includes(name)&&(type==='image/png'?/\.png$/i.test(name):/\.(jpe?g)$/i.test(name));
}
function counts(rows,key='id'){
 const out=new Map();for(const row of rows){const value=row?.[key];if(isId(value)){const k=value.toLowerCase();out.set(k,(out.get(k)||0)+1);}}return out;
}
/** Pure validation over the caller's current authorized snapshot; never selects a default. */
export function eligibleImages(projectId,{projects,services,documents}={}){
 if(!isId(projectId)||!Array.isArray(projects)||!Array.isArray(services)||!Array.isArray(documents))return [];
 const key=projectId.toLowerCase(),projectRows=projects.filter(project=>sameId(project?.id,key));
 if(projectRows.length!==1||projectRows[0].status!=='active')return [];
 const docCounts=counts(documents),serviceCounts=counts(services);
 return documents.filter(document=>{
  if(!object(document)||!isId(document.id)||!sameId(document.project_id,key)||docCounts.get(document.id.toLowerCase())!==1||document.active!==true||!TYPES.has(document.media_type)||!Number.isSafeInteger(document.size_bytes)||document.size_bytes<1||document.size_bytes>MAX_BYTES||document.bucket_id!==BUCKET||!safeName(document.file_name,document.media_type))return false;
  if(document.object_path!==key+'/'+document.id.toLowerCase()+'/'+document.file_name)return false;
  if(document.service_id===null)return true;
  if(!isId(document.service_id)||serviceCounts.get(document.service_id.toLowerCase())!==1)return false;
  return services.some(service=>sameId(service?.id,document.service_id)&&sameId(service.project_id,key)&&service.active===true);
 });
}
function timestamp(value){return typeof value==='string'&&Number.isFinite(Date.parse(value));}
function coverRow(row,projectId,{zero=false}={}){
 if(!object(row)||!sameId(row.project_id,projectId)||!(row.document_id===null||isId(row.document_id))||!Number.isSafeInteger(row.revision)||row.revision<(zero?0:1))throw failure('read');
 if(row.revision===0){if(!zero||row.document_id!==null||row.created_at!==null||row.updated_at!==null)throw failure('read');}
 else if(!timestamp(row.created_at)||!timestamp(row.updated_at))throw failure('read');
 return {project_id:row.project_id.toLowerCase(),document_id:row.document_id===null?null:row.document_id.toLowerCase(),revision:row.revision,created_at:row.created_at,updated_at:row.updated_at};
}
const absentRow=projectId=>({project_id:projectId,document_id:null,revision:0,created_at:null,updated_at:null});
const sameCover=(a,b)=>a.project_id===b.project_id&&a.document_id===b.document_id&&a.revision===b.revision&&a.created_at===b.created_at&&a.updated_at===b.updated_at;
const sameDocument=(a,b)=>DOCUMENT_KEYS.every(key=>a[key]===b[key]);
const sameService=(a,b)=>a===null&&b===null||object(a)&&object(b)&&sameId(a.id,b.id)&&sameId(a.project_id,b.project_id)&&a.active===b.active;
function imageHeader(bytes,expectedType){
 let type,width,height;
 if(bytes.length>=33&&[137,80,78,71,13,10,26,10].every((value,i)=>bytes[i]===value)){
  type='image/png';const view=new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength);
  if(view.getUint32(8)!==13||String.fromCharCode(...bytes.subarray(12,16))!=='IHDR')throw failure('image');
  width=view.getUint32(16);height=view.getUint32(20);
 }else if(bytes.length>=12&&bytes[0]===255&&bytes[1]===216&&bytes[2]===255){
  type='image/jpeg';let at=2,markers=0;
  const sof=new Set([0xc0,0xc1,0xc2,0xc3,0xc5,0xc6,0xc7,0xc9,0xca,0xcb,0xcd,0xce,0xcf]);
  while(at<bytes.length&&markers++<65536){
   if(bytes[at]!==255)throw failure('image');
   while(at<bytes.length&&bytes[at]===255)at++;
   if(at>=bytes.length)throw failure('image');
   const marker=bytes[at++];
   if(marker===0xd9||marker===0xda)break;
   if(marker===0xd8||marker===0x01||marker>=0xd0&&marker<=0xd7)continue;
   if(at+2>bytes.length)throw failure('image');
   const length=bytes[at]*256+bytes[at+1];
   if(length<2||at+length>bytes.length)throw failure('image');
   if(sof.has(marker)){
    if(length<8)throw failure('image');
    height=bytes[at+3]*256+bytes[at+4];width=bytes[at+5]*256+bytes[at+6];break;
   }
   at+=length;
  }
 }else throw failure('image');
 if(type!==expectedType||!Number.isInteger(width)||!Number.isInteger(height)||width<1||height<1)throw failure('image');
 if(width>MAX_PIXELS||height>MAX_PIXELS||width*height>MAX_PIXELS)throw failure('dimensions');
 return {media_type:type,width,height};
}
async function validateBlob(blob,expectedType,expectedSize,limit){
 limit.check();
 if(!(blob instanceof Blob)||!TYPES.has(expectedType)||!Number.isSafeInteger(blob.size)||blob.size<1||blob.size>MAX_BYTES)throw failure(blob?.size>MAX_BYTES?'size':'image');
 if(expectedSize!==null&&blob.size!==expectedSize)throw failure('unavailable');
 if(blob.type&&!TYPES.has(blob.type)&&blob.type!=='application/octet-stream')throw failure('image');
 if(TYPES.has(blob.type)&&blob.type!==expectedType)throw failure('image');
 let buffer;try{buffer=await limit.run(blob.arrayBuffer());}catch(error){if(error?.name==='ProjectCoverError')throw error;throw failure('image');}
 if(!(buffer instanceof ArrayBuffer)||buffer.byteLength!==blob.size||buffer.byteLength>MAX_BYTES)throw failure('image');
 const geometry=imageHeader(new Uint8Array(buffer),expectedType);
 if(typeof globalThis.createImageBitmap==='function'){
  let bitmap;
  try{
   bitmap=await limit.run(globalThis.createImageBitmap(blob),{late:value=>value?.close?.()});
   limit.check();
   if(!Number.isInteger(bitmap.width)||!Number.isInteger(bitmap.height)||bitmap.width<1||bitmap.height<1||bitmap.width*bitmap.height>MAX_PIXELS)throw failure('dimensions');
   // EXIF orientation can swap width and height, but cannot change the pixel area.
   if(bitmap.width*bitmap.height!==geometry.width*geometry.height)throw failure('image');
   return {...geometry,width:bitmap.width,height:bitmap.height};
  }catch(error){if(error?.name==='ProjectCoverError')throw error;throw failure('image');}
  finally{bitmap?.close?.();}
 }
 limit.check();return geometry;
}
/** Validates an upload locally; never creates a URL or uploads/copies the file. */
export async function validateCoverFile(file){
 const limit=budget();
 try{
  if(!(file instanceof Blob)||typeof file.name!=='string'||!TYPES.has(file.type)||!safeName(file.name.trim(),file.type))throw failure('image');
  const shape=await validateBlob(file,file.type,null,limit);
  return {file,file_name:file.name.trim(),media_type:file.type,size_bytes:file.size,width:shape.width,height:shape.height};
 }finally{limit.close();}
}

/** Ordinary authenticated SDK only. No elevated key, URLs, caches or automatic writes. */
export function createProjectCovers(client){
 if(typeof client?.from!=='function'||typeof client?.rpc!=='function')throw new TypeError('Falta el cliente de portadas.');
 const coverQuery=projectId=>client.from('unara_v1_project_covers').select(COVER_FIELDS).eq('project_id',projectId).maybeSingle();
 const projectQuery=projectId=>client.from('unara_v1_projects').select('id,status').eq('id',projectId).maybeSingle();
 async function positiveAdmin(limit){
  if(typeof client.auth?.getUser!=='function')throw failure('access');
  const result=await limit.run(client.auth.getUser());
  const user=result?.data?.user;
  if(result?.error||!isId(user?.id)||user.is_anonymous===true)throw failure('access');
  const row=await read(client.from('unara_v1_admins').select('user_id,active').eq('user_id',user.id).eq('active',true).maybeSingle(),limit);
  if(!row||!sameId(row.user_id,user.id)||row.active!==true)throw failure('access');
 }
 async function fresh(cover,document,limit){
  limit.check();
  const requests=[
   ['cover',coverQuery(cover.project_id)],
   ['project',projectQuery(cover.project_id)],
   ['document',client.from('unara_v1_documents').select(DOCUMENT_FIELDS).eq('id',document.id).eq('project_id',cover.project_id).maybeSingle()]
  ];
  if(document.service_id!==null)requests.push(['service',client.from('unara_v1_services').select('id,project_id,active').eq('id',document.service_id).eq('project_id',cover.project_id).maybeSingle()]);
  const results=await Promise.allSettled(requests.map(async([name,query])=>[name,await read(query,limit)]));
  limit.check();
  let rejected=null;const values={service:null};
  for(const result of results){if(result.status==='rejected'){rejected??=result.reason;}else values[result.value[0]]=result.value[1];}
  if(rejected)throw rejected;
  if(!values.cover)throw failure('unavailable');
  const actualCover=coverRow(values.cover,cover.project_id);
  if(!sameCover(actualCover,cover))throw failure('conflict');
  if(!sameId(values.project?.id,cover.project_id)||values.project.status!=='active'||!sameDocument(document,values.document||{}))throw failure('unavailable');
  const eligible=eligibleImages(cover.project_id,{projects:[values.project],services:values.service?[values.service]:[],documents:values.document?[values.document]:[]});
  if(eligible.length!==1||!sameId(eligible[0].id,cover.document_id))throw failure('unavailable');
  return {cover:actualCover,project:values.project,document:values.document,service:values.service};
 }
 return Object.freeze({
  eligibleImages,
  async list(projectIds){
   if(!Array.isArray(projectIds)||projectIds.some(value=>!isId(value)))throw failure('invalid');
   const wanted=[...new Set(projectIds.map(value=>value.toLowerCase()))];if(!wanted.length)return [];
   const limit=budget();
   try{
    const batches=[];for(let at=0;at<wanted.length;at+=100)batches.push(wanted.slice(at,at+100));
    const results=await Promise.allSettled(batches.map(async batch=>await read(client.from('unara_v1_project_covers').select(COVER_FIELDS).in('project_id',batch),limit)));
    limit.check();const rows=[],seen=new Set(),allowed=new Set(wanted);let rejected=null;
    for(const result of results){
     if(result.status==='rejected'){rejected??=result.reason;continue;}
     if(!Array.isArray(result.value)){rejected??=failure('read');continue;}
     for(const value of result.value){
      if(!allowed.has(String(value?.project_id||'').toLowerCase())){rejected??=failure('read');continue;}
      const row=coverRow(value,value.project_id);if(seen.has(row.project_id)){rejected??=failure('read');continue;}seen.add(row.project_id);rows.push(row);
     }
    }
    if(rejected)throw rejected;return rows;
   }finally{limit.close();}
  },
  async save(projectId,documentId,expectedRevision,isCurrent){
   guard(isCurrent);const project=id(projectId),document=documentId===null?null:id(documentId);
   if(!Number.isSafeInteger(expectedRevision)||expectedRevision<0)throw failure('invalid');
   const limit=budget(isCurrent);
   try{
    let rpcRow=null,rpcUncertain=false;
    try{
     const result=await limit.run(client.rpc('unara_v1_project_cover_save',{p_project_id:project,p_document_id:document,p_expected_revision:expectedRevision}));
     limit.check();
     if(result?.error){const error=queryFailure(result.error);if(error.confirmedRejection)throw error;rpcUncertain=true;}
     else{try{rpcRow=coverRow(result?.data,project,{zero:true});}catch{rpcUncertain=true;}}
    }catch(error){
     if(error?.stale||error?.confirmedRejection||error?.code==='cover_timeout')throw error;
     const mapped=queryFailure(error);if(mapped.confirmedRejection)throw mapped;
     rpcUncertain=true;
    }
    const settled=await Promise.allSettled([read(coverQuery(project),limit),read(projectQuery(project),limit)]);
    limit.check();
    for(const result of settled)if(result.status==='rejected')throw rpcUncertain?failure('unconfirmed'):result.reason;
    const actual=settled[0].value,activeProject=settled[1].value;
    if(!sameId(activeProject?.id,project)||activeProject.status!=='active')throw failure('unconfirmed');
    if(actual===null){
     if(document!==null||expectedRevision!==0||rpcRow&&rpcRow.revision!==0)throw failure('unconfirmed');
     // An absent row is not enough to prove authorization: RLS also hides rows
     // after privilege/session revocation. Confirm an active own Admin read.
     await positiveAdmin(limit);limit.check();
     const finalReads=await Promise.allSettled([read(coverQuery(project),limit),read(projectQuery(project),limit)]);limit.check();
     for(const result of finalReads)if(result.status==='rejected')throw failure('unconfirmed');
     const finalRow=finalReads[0].value,finalProject=finalReads[1].value;
     if(!sameId(finalProject?.id,project)||finalProject.status!=='active')throw failure('unconfirmed');
     if(finalRow!==null){const changed=coverRow(finalRow,project);if(changed.document_id===null)return changed;throw failure('conflict');}
     return absentRow(project);
    }
    const confirmed=coverRow(actual,project);
    if(confirmed.document_id!==document||rpcRow&&confirmed.revision<rpcRow.revision)throw failure('conflict');
    limit.check();return confirmed;
   }finally{limit.close();}
  },
  async loadPhoto(cover,snapshot,isCurrent){
   guard(isCurrent);
   if(!object(cover)||!isId(cover.project_id)||!isId(cover.document_id))throw failure('unavailable');
   const selectedCover=coverRow(cover,cover.project_id),eligible=eligibleImages(selectedCover.project_id,snapshot);
   const document=eligible.find(row=>sameId(row.id,selectedCover.document_id));if(!document)throw failure('unavailable');
   const selectedDocument=Object.fromEntries(DOCUMENT_KEYS.map(key=>[key,document[key]]));
   const initialService=document.service_id===null?null:snapshot.services.find(row=>sameId(row.id,document.service_id));
   const limit=budget(isCurrent);
   try{
    const before=await fresh(selectedCover,selectedDocument,limit);
    if(!sameService(initialService,before.service))throw failure('unavailable');
    const storage=client.storage?.from(BUCKET);if(typeof storage?.download!=='function')throw failure('read');
    let downloaded;try{downloaded=await limit.run(storage.download(selectedDocument.object_path));}catch(error){if(error?.name==='ProjectCoverError')throw error;throw failure('read');}
    limit.check();if(downloaded?.error)throw queryFailure(downloaded.error);
    const blob=downloaded?.data;
    await validateBlob(blob,selectedDocument.media_type,selectedDocument.size_bytes,limit);
    const after=await fresh(selectedCover,selectedDocument,limit);
    if(!sameCover(before.cover,after.cover)||!sameService(before.service,after.service)||!sameDocument(before.document,after.document))throw failure('unavailable');
    limit.check();return blob;
   }finally{limit.close();}
  }
 });
}
