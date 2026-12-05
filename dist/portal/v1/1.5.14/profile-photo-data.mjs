// Own-profile photo adapter. Browser rasterization is local; no public URL,
// upload fallback, table access, external image processor or automatic retry.
const UUID=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const MAX_INPUT=5*1024*1024;
const MAX_OUTPUT=2*1024*1024;
const MAX_PIXELS=16_000_000;
const MAX_DIMENSION=16_384;
const AVATAR_SIDE=512;
const MAX_REVISION=2_147_483_647;
const TIMEOUT=60_000;
const TYPES=new Set(['image/jpeg','image/png','image/webp']);
const MESSAGES=Object.freeze({
 invalid:'Selecciona una imagen JPEG, PNG o WebP de hasta 5 MB y 16 megapíxeles.',
 unsupported:'No se pudo procesar la imagen con este navegador. Selecciona otra imagen o actualiza el navegador.',
 stale:'La vista o la sesión cambió. Esta operación no se utilizará.',
 denied:'No se pudo confirmar el acceso a tu foto. Actualiza la sesión.',
 conflict:'La foto cambió. Actualiza y revisa antes de guardar otra vez.',
 read:'No se pudo consultar tu foto. Vuelve a actualizar.',
 timeout:'La operación tardó demasiado. Actualiza antes de continuar.',
 unconfirmed:'No se pudo confirmar el cambio de foto. Actualiza y revisa antes de volver a intentarlo.'
});
function failure(kind,{confirmedRejection=false,unconfirmed=false}={}){
 const error=new Error(MESSAGES[kind]||MESSAGES.read);
 error.name='ProfilePhotoDataError';error.code='profile_photo_'+kind;
 error.denied=kind==='denied';error.stale=kind==='stale';error.conflict=kind==='conflict';
 error.confirmedRejection=confirmedRejection;error.unconfirmed=unconfirmed||kind==='unconfirmed';
 error.retryable=!error.unconfirmed&&['read','timeout'].includes(kind);return error;
}
const object=v=>v!==null&&typeof v==='object'&&!Array.isArray(v);
const isId=v=>typeof v==='string'&&UUID.test(v);
function id(v,kind='invalid'){if(!isId(v))throw failure(kind);return v.toLowerCase();}
function revision(v,kind='invalid',write=false){
 if(!Number.isSafeInteger(v)||v<0||v>MAX_REVISION||write&&v===MAX_REVISION)throw failure(kind);
 return v;
}
function exact(v,keys,kind='read'){
 if(!object(v)||Object.keys(v).length!==keys.length||keys.some(k=>!Object.hasOwn(v,k)))throw failure(kind);
}
function guard(isCurrent){
 let current=false;if(typeof isCurrent==='function')try{current=isCurrent()===true;}catch{}
 if(!current)throw failure('stale');
}
const tick=()=>globalThis.performance?.now?.()??Date.now();
function serverError(error){
 if(error?.name==='ProfilePhotoDataError')return error;
 const code=String(error?.code||''),status=Number(error?.statusCode??error?.status);
 if(['42501','PGRST301','PGRST302','PGRST303'].includes(code)||status===401||status===403)return failure('denied',{confirmedRejection:true});
 if(['40001','40P01'].includes(code)||status===409)return failure('conflict',{confirmedRejection:true});
 if(['22023','22003','22P02','23503','23505','23514','P0001'].includes(code)||status===413)return failure('invalid',{confirmedRejection:true});
 if(['PGRST202','42883'].includes(code))return failure('read',{confirmedRejection:true});
 return failure('read');
}
function budget(isCurrent){
 const deadline=tick()+TIMEOUT,controller=typeof AbortController==='function'?new AbortController():null;let closed=false;
 const check=()=>{guard(isCurrent);if(closed||tick()>=deadline)throw failure('timeout');};
 async function run(factory){
  check();let task;
  try{task=factory();if(controller&&typeof task?.abortSignal==='function')task=task.abortSignal(controller.signal);}
  catch(error){check();throw error;}
  const observed=Promise.resolve(task).then(value=>{check();return value;},error=>{check();throw error;});
  let timer;const timeout=new Promise((_,reject)=>{timer=setTimeout(()=>{let error;try{check();error=failure('timeout');}catch(cause){error=cause;}reject(error);controller?.abort();},Math.max(1,Math.ceil(deadline-tick())));});
  try{check();const value=await Promise.race([observed,timeout]);check();return value;}finally{clearTimeout(timer);}
 }
 return {check,run,close(){closed=true;controller?.abort();}};
}
function dimensions(width,height,maxPixels=MAX_PIXELS,maxSide=MAX_DIMENSION,kind='invalid'){
 if(!Number.isSafeInteger(width)||!Number.isSafeInteger(height)||width<1||height<1||width>maxSide||height>maxSide||width*height>maxPixels)throw failure(kind);
 return {width,height};
}
function ascii(bytes,at,value){
 if(at<0||at+value.length>bytes.length)return false;
 return [...value].every((character,index)=>bytes[at+index]===character.charCodeAt(0));
}
function pngDimensions(bytes,kind){
 if(bytes.length<33||![137,80,78,71,13,10,26,10].every((v,i)=>bytes[i]===v)||!ascii(bytes,12,'IHDR'))throw failure(kind);
 const view=new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength);
 if(view.getUint32(8)!==13)throw failure(kind);
 return {width:view.getUint32(16),height:view.getUint32(20)};
}
const JPEG_SOF=new Set([0xc0,0xc1,0xc2,0xc3,0xc5,0xc6,0xc7,0xc9,0xca,0xcb,0xcd,0xce,0xcf]);
function jpegDimensions(bytes,kind){
 if(bytes.length<4||bytes[0]!==0xff||bytes[1]!==0xd8)throw failure(kind);
 const view=new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength);let p=2;
 while(p<bytes.length){
  if(bytes[p++]!==0xff)throw failure(kind);
  while(p<bytes.length&&bytes[p]===0xff)p++;
  if(p>=bytes.length)throw failure(kind);
  const marker=bytes[p++];
  if(marker===0xd9||marker===0xda||marker===0x00)throw failure(kind);
  if(marker===0xd8||marker===0x01||marker>=0xd0&&marker<=0xd7)continue;
  if(p+2>bytes.length)throw failure(kind);
  const segment=view.getUint16(p);if(segment<2||p+segment>bytes.length)throw failure(kind);
  if(JPEG_SOF.has(marker)){
   if(segment<8)throw failure(kind);
   return {width:view.getUint16(p+5),height:view.getUint16(p+3)};
  }
  p+=segment;
 }
 throw failure(kind);
}
function webpDimensions(bytes,kind){
 if(bytes.length<20||!ascii(bytes,0,'RIFF')||!ascii(bytes,8,'WEBP'))throw failure(kind);
 const view=new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength);
 const end=view.getUint32(4,true)+8;if(end!==bytes.length)throw failure(kind);
 let p=12;
 while(p+8<=end){
  const size=view.getUint32(p+4,true),at=p+8,next=at+size+(size&1);
  if(next>end||at+size>end)throw failure(kind);
  if(ascii(bytes,p,'VP8X')){
   if(size!==10||(bytes[at]&0x02)!==0)throw failure(kind); // static avatar, not animation
   const word24=i=>bytes[i]+bytes[i+1]*256+bytes[i+2]*65536;
   return {width:word24(at+4)+1,height:word24(at+7)+1};
  }
  if(ascii(bytes,p,'VP8 ')){
   if(size<10||bytes[at+3]!==0x9d||bytes[at+4]!==0x01||bytes[at+5]!==0x2a)throw failure(kind);
   return {width:view.getUint16(at+6,true)&0x3fff,height:view.getUint16(at+8,true)&0x3fff};
  }
  if(ascii(bytes,p,'VP8L')){
   if(size<5||bytes[at]!==0x2f)throw failure(kind);
   const bits=view.getUint32(at+1,true);
   return {width:(bits&0x3fff)+1,height:((bits>>>14)&0x3fff)+1};
  }
  p=next;
 }
 throw failure(kind);
}
function imageHeader(bytes,mime,kind='invalid'){
 if(mime==='image/png')return pngDimensions(bytes,kind);
 if(mime==='image/jpeg')return jpegDimensions(bytes,kind);
 if(mime==='image/webp')return webpDimensions(bytes,kind);
 throw failure(kind);
}
async function inspectBlob(blob,limit,{stored=false}={}){
 const kind=stored?'read':'invalid';
 if(typeof Blob!=='function'||!(blob instanceof Blob)||!TYPES.has(blob.type)||blob.size<1||blob.size>(stored?MAX_OUTPUT:MAX_INPUT)||stored&&blob.type!=='image/png')throw failure(kind);
 limit.check();let buffer;
 try{buffer=await limit.run(()=>blob.arrayBuffer());limit.check();}
 catch(error){limit.check();if(error?.name==='ProfilePhotoDataError')throw error;throw failure(kind);}
 if(!(buffer instanceof ArrayBuffer)||buffer.byteLength!==blob.size)throw failure(kind);
 const header=imageHeader(new Uint8Array(buffer),blob.type,kind);
 return dimensions(header.width,header.height,stored?AVATAR_SIDE*AVATAR_SIDE:MAX_PIXELS,stored?AVATAR_SIDE:MAX_DIMENSION,kind);
}
/** Decode only bounded input, rasterize to one PNG and discard source metadata.
 * No ObjectURL is created here. The caller owns the displayed URL lifecycle. */
async function normalizePhoto(file,limit){
 const header=await inspectBlob(file,limit);limit.check();
 if(typeof globalThis.createImageBitmap!=='function'||typeof globalThis.document?.createElement!=='function')throw failure('unsupported');
 let bitmap=null,decoded=null,canvas=null;
 try{
  // If decode outlives the budget, close its late bitmap instead of exposing it.
  bitmap=await limit.run(()=>Promise.resolve(globalThis.createImageBitmap(file)).then(image=>{
   decoded=image;
   try{limit.check();return image;}catch(error){image?.close?.();decoded=null;throw error;}
  }));limit.check();
  const original=dimensions(bitmap.width,bitmap.height);
  if(!((original.width===header.width&&original.height===header.height)||(original.width===header.height&&original.height===header.width)))throw failure('invalid');
  const scale=Math.min(1,AVATAR_SIDE/Math.max(original.width,original.height));
  const width=Math.max(1,Math.round(original.width*scale)),height=Math.max(1,Math.round(original.height*scale));
  canvas=globalThis.document.createElement('canvas');canvas.width=width;canvas.height=height;
  const ctx=canvas.getContext('2d',{alpha:true});if(!ctx||typeof canvas.toBlob!=='function')throw failure('unsupported');
  ctx.imageSmoothingEnabled=true;ctx.imageSmoothingQuality='high';ctx.drawImage(bitmap,0,0,width,height);
  const png=await limit.run(()=>new Promise(resolve=>canvas.toBlob(resolve,'image/png')));limit.check();
  const output=await inspectBlob(png,limit,{stored:true});limit.check();
  if(output.width!==width||output.height!==height)throw failure('unsupported');
  return {blob:png,width,height,size:png.size};
 }catch(error){
  limit.check();if(error?.name==='ProfilePhotoDataError')throw error;throw failure('unsupported');
 }finally{(bitmap||decoded)?.close?.();if(canvas){canvas.width=0;canvas.height=0;}}
}
/** Prepare a safe local preview. Returns the normalized PNG Blob only. */
export async function prepareProfilePhoto(file,isCurrent){
 let limit;
 try{
  guard(isCurrent);limit=budget(isCurrent);
  const output=await normalizePhoto(file,limit);limit.check();return output.blob;
 }catch(error){const safe=serverError(error);safe.confirmedRejection=true;safe.unconfirmed=false;safe.retryable=false;throw safe;}
 finally{limit?.close();}
}
const BUCKET='unara-profile-photos';
const RECORD=['owner_id','revision','object_path','media_type','size_bytes','updated_at'];
const RESERVATION=['upload_id','owner_id','expected_revision','object_path','media_type','size_bytes','expires_at'];
const TIMESTAMP=/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d{1,9})?(?:Z|[+-]\d{2}:\d{2})$/i;
function timestamp(value,kind='read'){
 if(typeof value!=='string'||value.length>64||!TIMESTAMP.test(value)||!Number.isFinite(Date.parse(value)))throw failure(kind);
 return value;
}
function pngPath(path,owner,kind='read'){
 if(typeof path!=='string')throw failure(kind);
 const root=owner+'/',suffix='.png';
 if(!path.startsWith(root)||!path.endsWith(suffix))throw failure(kind);
 const upload=path.slice(root.length,-suffix.length);
 if(!isId(upload)||upload!==upload.toLowerCase()||path!==root+upload+suffix)throw failure(kind);
 return path;
}
function outputSize(value,kind='read'){
 if(!Number.isSafeInteger(value)||value<1||value>MAX_OUTPUT)throw failure(kind);
 return value;
}
function decodeRecord(raw,owner,kind='read'){
 exact(raw,RECORD,kind);
 if(id(raw.owner_id,kind)!==owner)throw failure('stale');
 const rev=revision(raw.revision,kind);
 const updated=rev===0?null:timestamp(raw.updated_at,kind);
 if(rev===0&&raw.updated_at!==null)throw failure(kind);
 if(raw.object_path===null){
  if(raw.media_type!==null||raw.size_bytes!==null)throw failure(kind);
  return Object.freeze({owner_id:owner,revision:rev,object_path:null,media_type:null,size_bytes:null,updated_at:updated});
 }
 if(rev===0||raw.media_type!=='image/png')throw failure(kind);
 return Object.freeze({owner_id:owner,revision:rev,object_path:pngPath(raw.object_path,owner,kind),
  media_type:'image/png',size_bytes:outputSize(raw.size_bytes,kind),updated_at:updated});
}
function decodeReservation(raw,owner,upload,expected,size){
 exact(raw,RESERVATION);
 if(id(raw.owner_id,'read')!==owner)throw failure('stale');
 if(id(raw.upload_id,'read')!==upload||revision(raw.expected_revision,'read')!==expected||
 raw.media_type!=='image/png'||outputSize(raw.size_bytes)!==size)throw failure('read');
 const path=pngPath(raw.object_path,owner);
 if(path!==owner+'/'+upload+'.png')throw failure('read');
 return Object.freeze({upload_id:upload,owner_id:owner,expected_revision:expected,object_path:path,
  media_type:'image/png',size_bytes:size,expires_at:timestamp(raw.expires_at)});
}
const sameRecord=(a,b)=>RECORD.every(key=>a[key]===b[key]);
/** Ordinary authenticated RPC + private Storage only. All methods are explicit;
 * the host owns view/epoch guards and the ObjectURL display lifecycle. */
export function createProfilePhotoData(client){
 if(typeof client?.rpc!=='function'||typeof client?.auth?.getUser!=='function'||typeof client?.storage?.from!=='function')throw new TypeError('Falta el cliente ordinario de fotos.');
 async function ownUser(owner,limit){
  limit.check();let result;
  try{result=await limit.run(()=>client.auth.getUser());limit.check();}
  catch(error){limit.check();throw serverError(error);}
  if(result?.error)throw serverError(result.error);
  const user=result?.data?.user;
  if(!isId(user?.id)||user.is_anonymous===true)throw failure('denied');
  if(id(user.id,'read')!==owner)throw failure('stale');
 }
 async function readRpc(name,args,limit){
  limit.check();let result;
  try{result=await limit.run(()=>client.rpc(name,args));limit.check();}
  catch(error){limit.check();throw serverError(error);}
  if(!object(result))throw failure('read');if(result.error)throw serverError(result.error);return result.data;
 }
 async function currentRecord(owner,limit){
  limit.check();const raw=await readRpc('unara_v1_profile_photo_load',{},limit);limit.check();return decodeRecord(raw,owner);
 }
 function mutateFailure(error,attempted,rejected){
  const safe=serverError(error);
  if(!attempted||rejected){safe.confirmedRejection=true;safe.unconfirmed=false;safe.retryable=false;return safe;}
  if(!safe.denied&&!safe.stale&&safe.code!=='profile_photo_timeout')return failure('unconfirmed',{unconfirmed:true});
  safe.confirmedRejection=false;safe.unconfirmed=true;safe.retryable=false;return safe;
 }
 async function writeRpc(name,args,limit,markAttempted,markRejected){
  limit.check();let result;
  // Mark before invocation; an aborted POST is not proof of rollback.
  markAttempted();
  try{result=await limit.run(()=>client.rpc(name,args));limit.check();}
  catch(error){limit.check();throw serverError(error);}
  if(!object(result))throw failure('read');
  if(result.error){const safe=serverError(result.error);if(safe.confirmedRejection)markRejected();throw safe;}
  return result.data;
 }
 async function upload(reservation,blob,limit){
  limit.check();let result;
  try{result=await limit.run(()=>client.storage.from(BUCKET).upload(reservation.object_path,blob,
   {contentType:'image/png',cacheControl:'0',upsert:false}));limit.check();}
  catch(error){limit.check();throw serverError(error);}
  if(!object(result)||result.error)throw serverError(result?.error);
  const row=result.data;
  // Supabase Storage SDK may add id/fullPath metadata. Never use these as
  // navigation targets: the exact reserved relative path remains authoritative.
  if(!object(row)||row.path!==reservation.object_path)throw failure('read');
  if(Object.hasOwn(row,'fullPath')&&row.fullPath!==BUCKET+'/'+reservation.object_path)throw failure('read');
 }
 async function downloadBlob(path,limit){
  limit.check();let result;
  try{result=await limit.run(()=>client.storage.from(BUCKET).download(path));limit.check();}
  catch(error){limit.check();throw serverError(error);}
  if(!object(result)||result.error)throw serverError(result?.error);
  return result.data;
 }
 return Object.freeze({
  async load(ownerId,isCurrent){
   guard(isCurrent);const owner=id(ownerId),limit=budget(isCurrent);
   try{
    await ownUser(owner,limit);limit.check();
    const data=await currentRecord(owner,limit);limit.check();
    await ownUser(owner,limit);limit.check();return data;
   }catch(error){throw serverError(error);}finally{limit.close();}
  },
  async save(file,expectedRevision,ownerId,isCurrent){
   let limit,attempted=false,rejected=false;
   try{
    guard(isCurrent);const owner=id(ownerId),expected=revision(expectedRevision,'invalid',true);limit=budget(isCurrent);
    await ownUser(owner,limit);limit.check();
    const before=await currentRecord(owner,limit);limit.check();
    if(before.revision!==expected)throw failure('conflict');
    // No upload or external service sees the original file. Reserve only
    // after local decode, dimension checks, canvas and PNG size validation.
    const output=await normalizePhoto(file,limit);limit.check();
    if(typeof globalThis.crypto?.randomUUID!=='function')throw failure('unsupported');
    const uploadId=id(globalThis.crypto.randomUUID());
    await ownUser(owner,limit);limit.check();
    const rawReserve=await writeRpc('unara_v1_profile_photo_reserve',
     {p_upload_id:uploadId,p_expected_revision:expected,p_size_bytes:output.size},limit,
     ()=>{attempted=true;},()=>{rejected=true;});limit.check();
    const reservation=decodeReservation(rawReserve,owner,uploadId,expected,output.size);
    await ownUser(owner,limit);limit.check();
    // Verify the current pointer again before spending an immutable upload.
    const preUpload=await currentRecord(owner,limit);limit.check();
    if(!sameRecord(before,preUpload))throw failure('conflict');
    await ownUser(owner,limit);limit.check();
    await upload(reservation,output.blob,limit);limit.check();
    await ownUser(owner,limit);limit.check();
    // One finalize, never automatic re-upload, re-finalize or object deletion.
    const rawFinal=await writeRpc('unara_v1_profile_photo_finalize',
     {p_upload_id:uploadId,p_expected_revision:expected},limit,
     ()=>{attempted=true;},()=>{rejected=true;});limit.check();
    const ack=decodeRecord(rawFinal,owner);
    if(ack.revision!==expected+1||ack.object_path!==reservation.object_path||ack.media_type!=='image/png'||ack.size_bytes!==output.size)throw failure('read');
    await ownUser(owner,limit);limit.check();
    const after=await currentRecord(owner,limit);limit.check();
    await ownUser(owner,limit);limit.check();
    if(!sameRecord(after,ack))throw failure('read');
    return after;
   }catch(error){throw mutateFailure(error,attempted,rejected);}finally{limit?.close();}
  },
  async remove(expectedRevision,ownerId,isCurrent){
   let limit,attempted=false,rejected=false;
   try{
    guard(isCurrent);const owner=id(ownerId),expected=revision(expectedRevision,'invalid',true);limit=budget(isCurrent);
    await ownUser(owner,limit);limit.check();
    const before=await currentRecord(owner,limit);limit.check();
    if(before.revision!==expected)throw failure('conflict');
    if(before.object_path===null){await ownUser(owner,limit);limit.check();return before;}
    await ownUser(owner,limit);limit.check();
    // Clear only the active pointer. No physical Storage delete.
    const raw=await writeRpc('unara_v1_profile_photo_remove',{p_expected_revision:expected},limit,
     ()=>{attempted=true;},()=>{rejected=true;});limit.check();
    const ack=decodeRecord(raw,owner);
    if(ack.revision!==expected+1||ack.object_path!==null)throw failure('read');
    await ownUser(owner,limit);limit.check();
    const after=await currentRecord(owner,limit);limit.check();
    await ownUser(owner,limit);limit.check();
    if(!sameRecord(after,ack))throw failure('read');
    return after;
   }catch(error){throw mutateFailure(error,attempted,rejected);}finally{limit?.close();}
  },
  async download(record,ownerId,isCurrent){
   guard(isCurrent);const owner=id(ownerId),expected=decodeRecord(record,owner,'invalid'),limit=budget(isCurrent);
   try{
    await ownUser(owner,limit);limit.check();
    const before=await currentRecord(owner,limit);limit.check();
    if(!sameRecord(before,expected))throw failure('stale');
    if(before.object_path===null){await ownUser(owner,limit);limit.check();return null;}
    await ownUser(owner,limit);limit.check();
    const blob=await downloadBlob(before.object_path,limit);limit.check();
    if(typeof Blob!=='function'||!(blob instanceof Blob)||blob.type!==before.media_type||blob.size!==before.size_bytes)throw failure('read');
    await inspectBlob(blob,limit,{stored:true});limit.check();
    // A pointer revoked/replaced while downloading must never be displayed.
    await ownUser(owner,limit);limit.check();
    const after=await currentRecord(owner,limit);limit.check();
    await ownUser(owner,limit);limit.check();
    if(!sameRecord(after,before))throw failure('stale');
    return blob;
   }catch(error){throw serverError(error);}finally{limit.close();}
  }
 });
}
