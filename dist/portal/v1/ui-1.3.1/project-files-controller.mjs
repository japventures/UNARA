import {preflight} from './office139.mjs?v=1.3.10';
import {createProjectFilesData,decodeProjectFilesIntent,projectFilesScopeKey,projectFilesFolderGrant} from './project-files-data.mjs?v=1.3.10';
import {renderProjectFilesView} from './project-files-view.mjs?v=1.3.10';
const UUID=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/,HEX=/^[0-9a-f]{64}$/;
const FIRMS=['vision_accounts','legalkey','northreach','amplify','smartketing','umber'];
const id=v=>typeof v==='string'&&UUID.test(v),clone=v=>structuredClone(v),key=owner=>'unara-project-files-v1:'+owner;
const fresh=()=>({phase:'idle',scope:null,snapshot:null,message:'',busy:false});
const MAX_JOURNAL=131072;
/** Project-only host. getContext={allowed,owner,epoch,projectId,projectName?,
 * accessRevisionKey,busy,blocked,firmKeys?}. firmKeys only restricts presentation;
 * all authority comes from project_files_self/read and server Storage policies.
 * load()/requestStatus never replay writes or continue an upload automatically.
 * No File, Blob, transfer certificate, object path or URL is persisted locally.
 */
export function createProjectFilesHost({client,storage,getContext,onChange,onDenied,waitForAuthorization}={}){
 if(typeof getContext!=='function'||typeof onChange!=='function')throw TypeError('Falta el contexto de archivos del proyecto.');
 const api=createProjectFilesData(client,{waitForAuthorization});let disposed=false,entry=null,generation=0,state=fresh(),journal=null,journalRaw=null,storageFault=false,preparedReceipt=null,view=null;
 const localFiles=new Map(),urls=new Set();
 const context=()=>{try{return getContext()||{};}catch{return {};}};
 function identity(c){if(c.allowed!==true||!id(c.owner)||!id(c.projectId)||!Number.isSafeInteger(c.epoch)||c.epoch<0||typeof c.accessRevisionKey!=='string'||!c.accessRevisionKey.length)return null;const ceiling=Array.isArray(c.firmKeys)?FIRMS.filter(f=>c.firmKeys.includes(f)):null;return JSON.stringify([c.owner,c.epoch,c.projectId,c.accessRevisionKey,ceiling]);}
 const current=(captured=entry)=>!disposed&&captured!==null&&entry===captured&&identity(context())===captured.identity;
 const signal=(fn,value)=>{if(typeof fn==='function')try{fn(value);}catch{}};
 const emit=()=>{if(current())signal(onChange);};
 function reset(){generation++;state=fresh();journal=null;journalRaw=null;storageFault=false;preparedReceipt=null;entry=null;localFiles.clear();view?.destroy?.();view=null;for(const url of urls)try{globalThis.URL?.revokeObjectURL(url);}catch{}urls.clear();}
 function sync(){const c=context(),next=identity(c);if(disposed)return false;if(next!==entry?.identity){reset();if(next)entry=Object.freeze({identity:next,owner:c.owner,epoch:c.epoch,projectId:c.projectId,ceiling:Array.isArray(c.firmKeys)?FIRMS.filter(f=>c.firmKeys.includes(f)):null});}return current();}
 function decodeJournal(value){if(!value||Object.keys(value).sort().join(',')!=='intent,prepare,stage,version'||value.version!==1||!['rpc','storage','prepared','finalize','cancel'].includes(value.stage))throw Error();const intent=decodeProjectFilesIntent(value.intent,entry.owner),prepare=value.prepare===null?null:decodeProjectFilesIntent(value.prepare,entry.owner);if(prepare&&(prepare.operation!=='upload_prepare'||prepare.project_id!==intent.project_id||intent.operation!=='upload_cancel'&&prepare.permission_fingerprint!==intent.permission_fingerprint))throw Error();if(['storage','prepared'].includes(value.stage)&&intent.operation!=='upload_prepare'||value.stage==='finalize'&&(intent.operation!=='upload_finalize'||!prepare||intent.payload.upload_request_id!==prepare.request_id))throw Error();if(value.stage==='cancel'&&(intent.operation!=='upload_cancel'||!prepare||intent.payload.upload_request_id!==prepare.request_id||JSON.stringify(intent.binding)!==JSON.stringify(prepare.payload)))throw Error();return {version:1,stage:value.stage,intent,prepare};}
 function restore(){journal=null;journalRaw=null;storageFault=false;try{if(!storage?.getItem||!storage?.setItem||!storage?.removeItem)throw Error();const raw=storage.getItem(key(entry.owner));if(raw===null)return;if(typeof raw!=='string'||raw.length>MAX_JOURNAL)throw Error();journal=decodeJournal(JSON.parse(raw));journalRaw=raw;}catch{storageFault=true;}}
 function put(value){const raw=JSON.stringify(value);if(raw.length>MAX_JOURNAL)throw Error('La referencia de recuperación es demasiado grande.');const previous=storage.getItem(key(entry.owner));if(previous!==(journalRaw??null))throw Error('Hay otra operación de archivos pendiente en esta cuenta.');storage.setItem(key(entry.owner),raw);if(storage.getItem(key(entry.owner))!==raw)throw Error('No se pudo conservar la referencia de recuperación.');journal=decodeJournal(value);journalRaw=raw;return {value:journal,raw};}
 function retire(record){try{if(storage.getItem(key(entry.owner))!==record.raw)return false;storage.removeItem(key(entry.owner));if(storage.getItem(key(entry.owner))!==null)return false;if(journalRaw===record.raw){journal=null;journalRaw=null;preparedReceipt=null;}return true;}catch{storageFault=true;return false;}}
 function operationIntent(operation,payload,{previous=null,binding=null}={}){return decodeProjectFilesIntent({version:1,owner_id:entry.owner,project_id:entry.projectId,permission_fingerprint:state.scope.permission_fingerprint,request_id:globalThis.crypto.randomUUID(),operation,payload,previous,binding},entry.owner);}
 function permittedFolder(folder,write=false){if(!state.scope||!current())return false;const g=projectFilesFolderGrant(state.scope,folder);if(!g?.can_read||write&&!g.can_upload)return false;if(entry.ceiling===null)return true;if(folder!=='general')return entry.ceiling.includes(folder);return state.scope.companies.filter(c=>c.can_read).every(c=>entry.ceiling.includes(c.key));}
 function available(){return current()&&!state.busy&&!context().busy&&!context().blocked&&!journal&&!storageFault&&state.phase==='ready'&&state.scope&&state.snapshot;}
 function rowFor(input,capability){if(!available()||input?.projectId!==entry.projectId||!id(input.fileId))throw Error('Actualiza los archivos antes de continuar.');const row=state.snapshot.documents.find(file=>file.id===input.fileId);if(!row||!permittedFolder(row.folder_key)||row[capability]!==true||!Number.isSafeInteger(input.expectedRevision)||!HEX.test(input.expectedDigest||'')||row.revision!==input.expectedRevision||row.state_digest!==input.expectedDigest)throw Error('El archivo cambió. Actualiza y revisa tu selección antes de guardar.');return row;}
 function mapped(file){return {id:file.id,projectId:file.project_id,companyId:file.folder_key==='general'?null:file.folder_key,name:file.file_name,mimeType:file.media_type,createdAt:file.created_at,addedByDisplayName:file.added_by_display_name,clientVisible:file.client_visible,revision:file.revision,stateDigest:file.state_digest,canOpen:file.can_open,canDownload:file.can_download,canMove:file.can_move,canSetVisibility:file.can_set_visibility};}
 function fail(error){state.snapshot=null;state.phase=journal?'unknown':'error';state.message=error?.message||'No se pudo confirmar la operación de archivos.';if(error?.denied){state.scope=null;signal(onDenied,{projectId:entry.projectId});}}
 async function readFresh(live){const scope=await api.self(entry.owner,entry.projectId,live),snapshot=await api.read(scope,live);if(!live())return false;state.scope=scope;state.snapshot=snapshot;return true;}
 async function finish(record,receipt,live){
  if(receipt.operation==='upload_prepare'){preparedReceipt=receipt;put({...record.value,stage:'prepared'});state.phase='prepared';state.message='La preparación está confirmada. El archivo aún no está registrado; confirma la carga privada antes de continuar.';return {prepared:true,receipt};}
  const retired=retire(record);state.snapshot=null;state.phase='applied_stale';state.message='Operación confirmada; actualizando los archivos autorizados…';emit();
  if(!live())return {ok:false};await readFresh(live);if(!live())return {ok:false};
  const expected=receipt.result.file,row=expected?state.snapshot.documents.find(file=>file.id===expected.id):null;
  if(expected&&(!row||row.revision!==expected.revision||row.state_digest!==expected.state_digest)){state.phase='applied_stale';state.message='El cambio está confirmado, pero el archivo cambió después. Actualiza antes de editar.';return {ok:false};}
  if(['move','visibility'].includes(receipt.operation)&&record.value.intent.previous)view?.acknowledge?.({fileId:record.value.intent.previous.id,expectedRevision:record.value.intent.previous.revision,expectedDigest:record.value.intent.previous.state_digest});
  if(receipt.operation==='upload_cancel'||receipt.operation==='upload_finalize')localFiles.delete(record.value.prepare?.payload.id||record.value.intent.binding?.id);state.phase='ready';state.message=retired?(receipt.operation==='upload_cancel'?(expected?'La carga ya estaba registrada. Se conserva el archivo actual.':'Carga cancelada y confirmada. No se registrará el archivo.'): 'Operación confirmada.'):'Operación confirmada; falta retirar la referencia local. Consulta su resultado.';return {ok:retired,...(row?{file:mapped(row)}:{})};
 }
 async function load(){
  if(!sync()||state.busy||context().busy)return false;restore();const captured=entry,ticket=++generation,live=()=>current(captured)&&ticket===generation;
  state.busy=true;state.scope=null;state.snapshot=null;state.phase='loading';state.message='Consultando los archivos autorizados del proyecto…';emit();
  try{
   if(storageFault)throw Error('No se pudo validar la referencia local. Los cambios nuevos están bloqueados.');
   state.scope=await api.self(captured.owner,captured.projectId,live);if(!live())return false;
   if(journal&&journal.intent.project_id!==captured.projectId){await readFresh(live);if(!live())return false;state.phase='ready';state.message='Hay una operación de archivos pendiente en otro proyecto. Abre explícitamente ese proyecto para consultar su resultado.';return true;}
   if(journal){const record={value:journal,raw:journalRaw},result=await api.requestStatus(record.value.intent,state.scope,live);if(!live())return false;if(!result.found){state.phase='unknown';state.message='El servidor todavía no confirmó esta operación. Conservamos su referencia; no se reenviará automáticamente.';return false;}const done=await finish(record,result.result,live);return done.ok===true||done.prepared===true;}
   await readFresh(live);if(!live())return false;state.phase='ready';state.message='';return true;
  }catch(error){if(live())fail(error);return false;}finally{if(live()){state.busy=false;emit();}}
 }
 async function begin(operation,payload,options={}){
  if(!available())throw Error('Hay otra operación pendiente. Actualiza antes de guardar.');restore();if(journal||storageFault)throw Error('Consulta la operación anterior antes de guardar otro cambio.');const intent=operationIntent(operation,payload,options),record=put({version:1,stage:'rpc',intent,prepare:operation==='upload_prepare'?intent:null});
  return record;
 }
 async function metadata(operation,input){
  if(!sync())return {ok:false};let record=null;const captured=entry,ticket=++generation,live=()=>current(captured)&&ticket===generation;
  try{const row=rowFor(input,operation==='move'?'can_move':'can_set_visibility'),folder=input.companyId===null?'general':input.companyId;if(operation==='move'&&!permittedFolder(folder,true))throw Error('La carpeta de destino no está disponible.');record=await begin(operation,{id:row.id,expected_revision:row.revision,expected_digest:row.state_digest,...(operation==='move'?{folder_key:folder}:{client_visible:input.clientVisible})},{previous:row});state.busy=true;state.phase='saving';state.message='Guardando y confirmando el archivo…';emit();const receipt=await api.write(record.value.intent,live);if(!live())return {ok:false};return await finish(record,receipt,live);}catch(error){if(live()){if(record&&(error.notAttempted||error.confirmedRejection))retire(record);fail(error);}return {ok:false};}finally{if(live()){state.busy=false;emit();}}
 }
 function uploadDescription(file,folder){const mime=file?.type||(/\.pdf$/i.test(file?.name||'')?'application/pdf':/\.png$/i.test(file?.name||'')?'image/png':/\.(jpg|jpeg)$/i.test(file?.name||'')?'image/jpeg':'');return {id:globalThis.crypto.randomUUID(),folder_key:folder,title:file?.name,file_name:file?.name,media_type:mime,size_bytes:file?.size};}
 async function finalizePrepared(live){
  if(!journal||journal.intent.operation!=='upload_prepare'||!preparedReceipt||journal.intent.project_id!==entry.projectId)throw Error('Falta confirmar la preparación original.');
  const prepare=journal.intent,receipt=preparedReceipt,binding=clone(prepare.payload);if(state.scope.permission_fingerprint!==prepare.permission_fingerprint)throw Error('La autorización cambió. Solo se puede consultar la preparación histórica.');
  const intent=operationIntent('upload_finalize',{upload_request_id:prepare.request_id},{binding});const record=put({version:1,stage:'finalize',prepare,intent});
  try{const confirmed=await api.write(intent,live);if(!live())return {ok:false};return finish(record,confirmed,live);}
  catch(error){if(live()&&(error.notAttempted||error.confirmedRejection)&&journalRaw===record.raw)put({version:1,stage:'prepared',prepare,intent:prepare});throw error;}
 }
 async function upload(input){
  if(!sync()||input?.projectId!==entry.projectId||input.clientVisible!==false||!Array.isArray(input.files)||!input.files.length)return {ok:false};const folder=input.companyId===null?'general':input.companyId;if(!available()||!permittedFolder(folder,true))return {ok:false};
  const captured=entry,ticket=++generation,live=()=>current(captured)&&ticket===generation,files=[];let record=null;
  try{
   for(const file of input.files){
    if(!live())return {ok:false};await preflight(file);if(!live())return {ok:false};record=await begin('upload_prepare',uploadDescription(file,folder));localFiles.set(record.value.intent.payload.id,file);state.busy=true;state.phase='saving';state.message='Cargando un archivo privado para Solo equipo…';emit();
    const receipt=await api.write(record.value.intent,live);if(!live())return {ok:false};preparedReceipt=receipt;record=put({...record.value,stage:'storage'});
    await api.upload(receipt.result.transfer,file,live);if(!live())return {ok:false};record=put({...record.value,stage:'prepared'});
    const result=await finalizePrepared(live);if(!live()||!result.ok)return {ok:false};files.push(result.file);localFiles.delete(receipt.result.transfer.document_id);
    state.busy=false;
   }
   state.message='Archivos registrados. Visibilidad: Solo equipo.';return {ok:true,files};
  }catch(error){if(live()){if(record&&journal?.intent.operation==='upload_prepare'&&journal.stage==='rpc'&&(error.notAttempted||error.confirmedRejection))retire(record);fail(error);}return {ok:false};}finally{if(live()){state.busy=false;emit();}}
 }
 async function completeUpload(){if(!sync()||state.busy||context().busy||context().blocked||!journal||!['storage','prepared'].includes(journal.stage)||!preparedReceipt)return false;const captured=entry,ticket=++generation,live=()=>current(captured)&&ticket===generation;state.busy=true;state.phase='saving';state.message='Confirmando el archivo privado preparado…';emit();try{const scope=await api.self(entry.owner,entry.projectId,live);if(!live())return false;state.scope=scope;const result=await finalizePrepared(live);return result.ok===true;}catch(error){if(live())fail(error);return false;}finally{if(live()){state.busy=false;emit();}}}
 function prepareIntent(){return journal?.prepare||(journal?.intent.operation==='upload_prepare'?journal.intent:null);}
 function originalPermission(scope,intent){
  const grant=(folder,write)=>{const g=projectFilesFolderGrant(scope,folder);return g?.can_read===true&&(!write||g.can_upload===true);};
  if(intent.operation==='upload_prepare')return grant(intent.payload.folder_key,true);
  if(['upload_finalize','upload_cancel'].includes(intent.operation))return grant(intent.binding.folder_key,true);
  return grant(intent.previous.folder_key,intent.operation!=='download_prepare')&&(intent.operation!=='move'||grant(intent.payload.folder_key,true));
 }
 async function retryPending(){
  if(!sync()||state.busy||context().busy||context().blocked)return false;restore();
  if(!journal||storageFault||journal.intent.project_id!==entry.projectId||!['rpc','finalize','cancel'].includes(journal.stage))return false;
  const captured=entry,record={value:journal,raw:journalRaw},ticket=++generation,live=()=>current(captured)&&ticket===generation;let receipt=null;
  state.busy=true;state.snapshot=null;state.phase='checking';state.message='Consultando el intento original antes del reintento solicitado…';emit();
  try{
   state.scope=await api.self(captured.owner,captured.projectId,live);if(!live())return false;
   const status=await api.requestStatus(record.value.intent,state.scope,live);if(!live())return false;
   if(status.found)receipt=status.result;
   else{
    const scope=await api.self(captured.owner,captured.projectId,live);if(!live())return false;state.scope=scope;
    if(scope.permission_fingerprint!==record.value.intent.permission_fingerprint||!originalPermission(scope,record.value.intent)){state.phase='unknown';state.message='La autorización cambió. Conservamos el intento original; consulta su resultado o cancela expresamente una carga preparada.';return false;}
    if(storage.getItem(key(captured.owner))!==record.raw){storageFault=true;state.phase='unknown';state.message='La referencia local cambió. No se envió otro guardado.';return false;}
    state.phase='saving';state.message='Reintentando únicamente el mismo guardado solicitado…';emit();
    receipt=await api.write(record.value.intent,live);if(!live())return false;
   }
   const result=await finish(record,receipt,live);return result.ok===true||result.prepared===true;
  }catch(error){if(live()){state.snapshot=null;state.phase='unknown';state.message='No se confirmó el resultado original. Conservamos su referencia; no se reenviará automáticamente.';if(error?.denied){state.scope=null;signal(onDenied,{projectId:captured.projectId});}}return false;}
  finally{if(live()){state.busy=false;emit();}}
 }
 async function cancelUpload(){
  if(!sync()||state.busy||context().busy||context().blocked)return false;restore();
  const prepare=prepareIntent();if(!journal||storageFault||!prepare||prepare.project_id!==entry.projectId)return false;
  const captured=entry,original={value:journal,raw:journalRaw},ticket=++generation,live=()=>current(captured)&&ticket===generation;let record=null,receipt=null;
  state.busy=true;state.snapshot=null;state.phase='checking';state.message='Comprobando el resultado antes de cancelar la carga pendiente…';emit();
  try{
   const scope=await api.self(captured.owner,captured.projectId,live);if(!live())return false;state.scope=scope;
   if(!originalPermission(scope,{operation:'upload_cancel',binding:prepare.payload}))throw Error('No se confirmó el permiso sobre la carpeta de la carga.');
   const result=await api.requestStatus(original.value.intent,scope,live);if(!live())return false;
   if(result.found&&['upload_finalize','upload_cancel'].includes(original.value.intent.operation)){const done=await finish(original,result.result,live);return done.ok===true;}
   if(original.value.intent.operation==='upload_prepare'&&!result.found){state.phase='unknown';state.message='La preparación aún no está confirmada. Reintenta únicamente su solicitud original antes de cancelar; no se envió una cancelación.';return false;}
   if(storage.getItem(key(captured.owner))!==original.raw)throw Error('La referencia local cambió. No se envió otra operación.');
   let intent;
   if(original.value.intent.operation==='upload_cancel'){
    if(scope.permission_fingerprint!==original.value.intent.permission_fingerprint){state.phase='unknown';state.message='La autorización cambió. Consulta el resultado de la cancelación original antes de cualquier otro intento.';return false;}
    intent=original.value.intent;record=original;
   }else{
    intent=operationIntent('upload_cancel',{upload_request_id:prepare.request_id},{binding:clone(prepare.payload)});
    record=put({version:1,stage:'cancel',intent,prepare});
   }
   state.phase='saving';state.message='Cancelando únicamente la carga pendiente. Los archivos registrados se conservan…';emit();
   receipt=await api.write(intent,live);if(!live())return false;
   const done=await finish(record,receipt,live);return done.ok===true;
  }catch(error){if(live()){state.snapshot=null;state.phase='unknown';state.message='La cancelación no está confirmada. Conservamos la referencia; consulta su resultado antes de otra carga.';if(error?.denied){state.scope=null;signal(onDenied,{projectId:captured.projectId});}}return false;}
  finally{if(live()){state.busy=false;emit();}}
 }
 function selectPendingFile(file){
  if(!sync()||state.busy||context().busy||context().blocked)return false;const prepare=prepareIntent();
  if(!prepare||prepare.project_id!==entry.projectId||!file||file.name!==prepare.payload.file_name||file.size!==prepare.payload.size_bytes||(file.type&&file.type!==prepare.payload.media_type)){state.message='Selecciona el archivo original con el mismo nombre, tipo y tamaño.';emit();return false;}
  localFiles.set(prepare.payload.id,file);state.message='Archivo original seleccionado. Puedes continuar su envío o confirmar si ya se recibió.';emit();return true;
 }
 async function resumeUpload(){
  if(!sync()||state.busy||context().busy||context().blocked||!journal||!['storage','prepared'].includes(journal.stage)||!preparedReceipt)return false;
  const prepare=prepareIntent(),file=prepare&&localFiles.get(prepare.payload.id);if(!prepare||!file||prepare.project_id!==entry.projectId)return false;
  const captured=entry,ticket=++generation,live=()=>current(captured)&&ticket===generation;state.busy=true;state.phase='saving';state.message='Continuando el envío del archivo original, sin sobrescribir ningún objeto…';emit();
  try{state.scope=await api.self(captured.owner,captured.projectId,live);if(!live())return false;if(state.scope.permission_fingerprint!==prepare.permission_fingerprint)throw Error('La autorización cambió. Cancela la preparación antes de iniciar otra carga.');
   put({version:1,stage:'storage',intent:prepare,prepare});await api.upload(preparedReceipt.result.transfer,file,live);if(!live())return false;put({version:1,stage:'prepared',intent:prepare,prepare});const done=await finalizePrepared(live);return done.ok===true;
  }catch(error){if(live())fail(error);return false;}finally{if(live()){state.busy=false;emit();}}
 }
 async function download(input,open=false){
  if(!sync())return {ok:false};let record=null,preview=null;const captured=entry,ticket=++generation,live=()=>current(captured)&&ticket===generation;
  try{const row=rowFor(input,open?'can_open':'can_download');const previewWindow=view?.ownerDocument?.defaultView||globalThis.window;if(open&&['application/pdf','image/png','image/jpeg'].includes(row.media_type))try{preview=previewWindow?.open('about:blank','_blank');if(preview)preview.opener=null;}catch{}
   record=await begin('download_prepare',{id:row.id,expected_revision:row.revision,expected_digest:row.state_digest},{previous:row});state.busy=true;state.phase='saving';state.message='Comprobando el acceso al archivo privado…';emit();const receipt=await api.write(record.value.intent,live);if(!live()){try{preview?.close();}catch{}return {ok:false};}if(!retire(record))throw Error('La referencia local cambió. Consulta el resultado antes de descargar.');const blob=await api.download(receipt.result.transfer,live);if(!live()){try{preview?.close();}catch{}return {ok:false};}
   const win=view?.ownerDocument?.defaultView||globalThis.window,urlAPI=win?.URL||globalThis.URL,BlobType=win?.Blob||globalThis.Blob;const safeMime=['application/pdf','image/png','image/jpeg'].includes(row.media_type)?row.media_type:'application/octet-stream';
   if(typeof urlAPI?.createObjectURL!=='function'||typeof BlobType!=='function')throw Error('Este navegador no pudo preparar la descarga.');const typed=new BlobType([blob],{type:safeMime}),url=urlAPI.createObjectURL(typed);urls.add(url);
   let opened=false;if(preview&&!preview.closed&&safeMime!=='application/octet-stream'){try{preview.location.replace(url);opened=true;preview=null;}catch{}}
   if(!opened){const doc=view?.ownerDocument||globalThis.document,a=doc.createElement('a');a.href=url;a.download=row.file_name;a.rel='noopener noreferrer';a.hidden=true;doc.body.append(a);a.click();a.remove();}
   const revokeTimer=setTimeout(()=>{try{urlAPI.revokeObjectURL(url);}catch{}urls.delete(url);},60000);revokeTimer.unref?.();
   await readFresh(live);if(!live())return {ok:false};state.phase='ready';state.message='Archivo privado confirmado.';return {ok:true};
  }catch(error){try{preview?.close();}catch{}if(live()){if(record&&(error.notAttempted||error.confirmedRejection))retire(record);fail(error);}return {ok:false};}finally{if(live()){state.busy=false;emit();}}
 }
 function props(){
  const c=context(),readable=current()&&state.phase==='ready'&&!state.busy&&!c.busy&&state.scope&&state.snapshot,writeable=readable&&!c.blocked&&!journal&&!storageFault;
  const grantFor=folder=>{const g=projectFilesFolderGrant(state.scope,folder);const allowed=readable&&permittedFolder(folder);return {canRead:Boolean(allowed),canUpload:Boolean(allowed&&writeable&&g?.can_upload),canReceiveMoves:Boolean(allowed&&writeable&&g?.can_receive_moves)};};
  const files=readable?state.snapshot.documents.filter(file=>permittedFolder(file.folder_key)).map(file=>{const result=mapped(file);for(const key of ['canOpen','canDownload','canMove','canSetVisibility'])result[key]=Boolean(result[key]&&writeable);return result;}):[];
  const captured=entry,live=()=>current(captured),guard=fn=>input=>live()?fn(input):Promise.resolve({ok:false});
  return {project:{id:entry?.projectId||c.projectId||'',name:c.projectTitle||c.projectName||c.project?.title||'Proyecto'},companies:FIRMS.map(key=>({key,...grantFor(key)})),general:grantFor('general'),files,actions:{onUpload:guard(upload),onMove:guard(input=>metadata('move',input)),onSetVisibility:guard(input=>metadata('visibility',input)),onOpen:guard(input=>download(input,true)),onDownload:guard(input=>download(input,false))}};
 }
 function getState(){
  sync();const active=current(),notBusy=active&&!state.busy&&!context().busy&&!context().blocked&&!storageFault,own=Boolean(journal&&journal.intent.project_id===entry?.projectId),prepare=prepareIntent(),validTransfer=Boolean(preparedReceipt?.result.transfer&&Date.parse(preparedReceipt.result.transfer.expires_at)>Date.now()),sameProof=Boolean(state.scope&&journal?.intent.permission_fingerprint===state.scope.permission_fingerprint);
  return Object.freeze({visibleDocuments:active&&!state.busy&&state.phase==='ready'?(state.snapshot?.documents||[]).map(d=>({...d})):[],phase:active?state.phase:'idle',busy:active&&(state.busy||context().busy===true),pending:active&&Boolean(journal||storageFault),hasPending:active&&Boolean(journal||storageFault),projectId:entry?.projectId??null,message:state.message,canRead:active&&Boolean(state.scope&&state.snapshot)&&state.phase==='ready',
   canRetryPending:!!(notBusy&&own&&sameProof&&['rpc','finalize','cancel'].includes(journal.stage)&&originalPermission(state.scope,journal.intent)),
   canCompleteUpload:!!(notBusy&&own&&prepare&&validTransfer&&['storage','prepared'].includes(journal.stage)&&state.scope?.permission_fingerprint===prepare.permission_fingerprint&&originalPermission(state.scope,prepare)),
   canResumeUpload:!!(notBusy&&own&&prepare&&localFiles.has(prepare.payload.id)&&validTransfer&&['storage','prepared'].includes(journal.stage)&&state.scope?.permission_fingerprint===prepare.permission_fingerprint&&originalPermission(state.scope,prepare)),
   canCancelUpload:!!(notBusy&&own&&prepare&&state.scope&&originalPermission(state.scope,{operation:'upload_cancel',binding:prepare.payload})&&(journal.intent.operation!=='upload_prepare'||preparedReceipt||['storage','prepared'].includes(journal.stage))&&(journal.intent.operation!=='upload_cancel'||sameProof)),
   pendingFile:active&&own&&prepare?Object.freeze({name:prepare.payload.file_name,size:prepare.payload.size_bytes,type:prepare.payload.media_type}):null,scope:state.busy?null:state.scope});
 }

 function render(document){sync();if(!document?.createElement)throw TypeError('Falta el documento de archivos del proyecto.');const root=document.createElement('section');root.className='project-files-host';const s=getState(),notice=document.createElement('p');notice.className='pfv-status'+(s.phase==='error'?' pfv-status-error':'');notice.setAttribute('role',s.phase==='error'?'alert':'status');notice.textContent=s.message;root.append(notice);
  const captured=entry,actions=document.createElement('div');actions.className='pfv-header-actions';for(const [label,fn,disabled]of [['Actualizar / consultar resultado',load,s.busy],['Reintentar el guardado original',retryPending,!s.canRetryPending],['Continuar envío del archivo',resumeUpload,!s.canResumeUpload],['Confirmar archivo ya enviado',completeUpload,!s.canCompleteUpload],['Cancelar carga pendiente',cancelUpload,!s.canCancelUpload]].filter((_,index)=>index===0||s.pending)){const b=document.createElement('button');b.type='button';b.className='pfv-btn';b.textContent=label;b.disabled=disabled;b.addEventListener('click',()=>{if(!b.disabled&&current(captured))void fn();});actions.append(b);}root.append(actions);if(s.pendingFile){const label=document.createElement('label'),input=document.createElement('input');label.textContent='Archivo original de la carga pendiente: '+s.pendingFile.name;input.type='file';input.accept=s.pendingFile.type;input.disabled=s.busy;input.setAttribute('aria-label','Seleccionar archivo original de la carga pendiente');input.addEventListener('change',()=>{if(!input.disabled&&current(captured))selectPendingFile(input.files?.[0]);});label.append(input);root.append(label);}
  if(!view)view=renderProjectFilesView(props());else view.update(props());root.append(view);return root;
 }
 function dispose(){if(disposed)return;reset();disposed=true;}
 return Object.freeze({open:load,load,refresh:load,requestStatus:load,render,getState,completeUpload,retryPending,cancelUpload,resumeUpload,selectPendingFile,reset,dispose});
}
