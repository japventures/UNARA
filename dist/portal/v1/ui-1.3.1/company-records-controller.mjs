import {checkClient} from './duplicate-guard.mjs?v=1.3.12.5';
import {createCompanyLifecycleData} from './company-lifecycle-data.mjs';
import {validateDirectoryRead} from './merge-dto.mjs';
import {validateArchiveRead} from './archive-data.mjs';
import {projectCanonicalDirectory} from './directory-model.mjs';
import {validArchiveIntent} from './archive-data.mjs';
import {validateMergeReference} from './merge-journal.mjs';
import {createCompanyArchiveWorkspace} from './company-archive-workspace.mjs';
import {createCompanyMergeWorkspace} from './company-merge-workspace.mjs';
import{createCompanyRecordsData,companyRecordsManifestKey,companyRecordsPermissionsEqual,validateCompanyRecordsIntent,CompanyRecordsError}from'./company-records-data.mjs?v=1.3.12.3';
import{createCompanyOperationsData}from'./company-operations-data.mjs?v=1.3.12.3';
import{renderCompanyRecords}from'./company-records-view.mjs?v=1.3.6';
import{phoneDraftValues,normalizeClientPhone}from'../1.5.47/phone-input.mjs';
const clone=v=>JSON.parse(JSON.stringify(v)),plain=v=>!!v&&typeof v==='object'&&!Array.isArray(v)&&(Object.getPrototypeOf(v)===Object.prototype||Object.getPrototypeOf(v)===null),same=(a,b)=>companyRecordsPermissionsEqual(a,b);
const UUID=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i,identifier=v=>typeof v==='string'&&UUID.test(v);
const safeError=(code,message,flags={})=>new CompanyRecordsError(code,message,flags);
const opaque=()=>{if(typeof globalThis.crypto?.randomUUID!=='function')throw safeError('storage','No se puede crear una operación segura en este navegador.',{notAttempted:true});return globalThis.crypto.randomUUID();};
const recordKind=r=>r?.kind==='person'?'person':'client',journalKey=owner=>'unara-company-records-v1:'+owner,draftKey=(owner,firm,kind)=>'unara-company-records-draft-v1:'+owner+':'+firm+':'+kind;
const empty=()=>({firmKey:null,panel:'crm',busy:false,writeBlocked:true,manifest:null,message:'',status:'idle',pending:null,storageFault:false,projects:[],projectId:null,documents:null,billing:null,directory:{clients:[],people:[],links:[]},canonicalModel:null,archiveState:null,lifecycleReady:false,lifecycleUnavailable:false,archiveFilter:'active',tab:'clients',recordTab:'details',query:'',selection:null,editor:null,linkEditor:null});
export function createCompanyRecordsController({client,storage,getContext,onChange=()=>{},onClose=()=>{},onDenied=()=>{},onSaved=()=>{},waitForAuthorization,onResumeFirm,onOpenProject,projectEntry=null}={}){
 const lifecycleData=createCompanyLifecycleData(client,{waitForAuthorization});
 const data=createCompanyRecordsData(client,{waitForAuthorization}),ops=createCompanyOperationsData(client,{waitForAuthorization});
 let state=empty(),generation=0,renderRevision=0,disposed=false,contextKey=null,authorized=false,needsFresh=true,journal=null;
 const context=()=>{try{return getContext?.()||{};}catch{return {};}};
 const identity=c=>JSON.stringify([c.owner,c.epoch,c.firmKey,c.accessRevisionKey,c.panel||'crm',c.projectId??null]);
 const allowed=c=>c.allowed===true&&c.adminCandidate===true&&identifier(c.owner)&&Number.isSafeInteger(c.epoch)&&typeof c.accessRevisionKey==='string'&&c.accessRevisionKey.length>0&&typeof c.firmKey==='string'&&['crm','documents','billing'].includes(c.panel||'crm');
 const notify=()=>{if(!disposed)try{onChange();}catch{}};
 let archiveOpen=false;const archiveWorkspace=createCompanyArchiveWorkspace({client,storage,getContext,onChange:notify,onExit:()=>{archiveOpen=false;void load();},waitForAuthorization});
 let mergeOpen=false;const mergeWorkspace=createCompanyMergeWorkspace({client,storage,getContext,onChange:notify,onExit:()=>{mergeOpen=false;state.selection=null;state.editor=null;state.linkEditor=null;void load();},onDenied,onApplied:()=>{},waitForAuthorization});
 const signal=(callback,value)=>{try{callback(value);}catch{}};
 function snapshot(){const c=context();return{owner:c.owner,epoch:c.epoch,firmKey:c.firmKey,accessRevisionKey:c.accessRevisionKey,panel:c.panel||'crm',projectId:state.projectId,generation,key:identity(c)};}
 function current(s){const c=context();return!disposed&&allowed(c)&&generation===s.generation&&identity(c)===s.key&&state.firmKey===s.firmKey&&state.panel===s.panel&&state.projectId===s.projectId;}
 function gate(s){if(!current(s))throw safeError('stale','La vista cambió. Actualiza antes de continuar.');}
 function sync(){const c=context(),key=identity(c);if(key!==contextKey){generation++;contextKey=key;state=empty();state.firmKey=c.firmKey||null;state.panel=c.panel||'crm';state.projectId=c.projectId??null;authorized=false;needsFresh=true;journal=null;}return c;}
 function lifecyclePending(c){
  if(!identifier(c.owner))return null;
  for(const firm of ['vision_accounts','legalkey','northreach','amplify','umber','smartketing']){
   const merge=storage.getItem('company-merge:'+firm+':unara-crm-merge-v2:'+c.owner);if(merge!==null){validateMergeReference(JSON.parse(merge),c.owner);return{type:'merge',firmKey:firm};}
   const raw=storage.getItem('company-archive:'+c.owner+':'+firm);if(raw!==null){const value=JSON.parse(raw);if(value.owner!==c.owner||value.firmKey!==firm||!['client','person'].includes(value.kind)||!identifier(value.id)||!validArchiveIntent(value.intent,c.owner)||value.intent.kind!==value.kind)throw Error('La referencia CRM requiere revisión.');return{type:'archive',firmKey:firm,kind:value.kind,id:value.id};}
  }return null;
 }
 function flags(){const c=context();try{state.lifecyclePending=lifecyclePending(c);}catch{state.storageFault=true;}state.writeBlocked=!!state.lifecyclePending||state.busy||c.busy===true||c.blocked===true||needsFresh||!!journal||state.storageFault||!authorized||!state.manifest?.clients_manage_write||state.panel!=='crm';state.pending=journal?.intent||(journal?.invalid?{invalid:true}:null);}
 function emit(){flags();notify();}
 function storeGet(key){if(!storage?.getItem||!storage?.setItem||!storage?.removeItem)throw safeError('storage','El guardado seguro local no está disponible.',{notAttempted:true});return storage.getItem(key);}
 function restoreJournal(owner){try{const raw=storeGet(journalKey(owner));if(raw===null){journal=null;return;}try{if(typeof raw!=='string'||raw.length>262144)throw Error();const parsed=JSON.parse(raw);if(!plain(parsed)||Object.keys(parsed).sort().join(',')!=='intent,version'||parsed.version!==1)throw Error();const intent=validateCompanyRecordsIntent(parsed.intent);if(intent.owner!==owner)throw Error();journal={raw,intent};}catch{journal={raw,invalid:true};state.storageFault=true;state.message='Hay una operación local que no se pudo verificar. No se enviarán cambios nuevos.';}}catch{state.storageFault=true;state.message='El almacenamiento local seguro no está disponible. Puedes consultar la información.';}}
 async function lock(owner,callback){const manager=globalThis.navigator?.locks;if(!manager?.request)throw safeError('storage','Este navegador no permite bloquear un guardado entre pestañas.',{notAttempted:true});return manager.request(journalKey(owner),{mode:'exclusive',ifAvailable:true},lock=>{if(!lock)throw safeError('busy','Otra pestaña está procesando una operación de esta cuenta.',{notAttempted:true});return callback();});}
 function persistIntent(intent){const key=journalKey(intent.owner),prior=storeGet(key);if(prior!==null){restoreJournal(intent.owner);throw safeError('pending','Consulta el resultado de la operación pendiente antes de guardar otra.',{notAttempted:true});}const raw=JSON.stringify({version:1,intent});if(raw.length>262144)throw safeError('storage','La operación supera el límite de recuperación local.',{notAttempted:true});const record={raw,intent};try{storage.setItem(key,raw);if(storeGet(key)!==raw)throw Error();}catch{throw safeError('storage','No se pudo verificar el registro local; no se envió el cambio.',{notAttempted:true,preparedRecord:record});}journal=record;emit();return journal;}
 function retire(expected,{dropDraft=false}={}){
  if(!expected?.intent||storeGet(journalKey(expected.intent.owner))!==expected.raw)return false;
  if(dropDraft&&expected.intent.operation.endsWith('_create')){
   const i=expected.intent,kind=i.operation==='person_create'?'person':'client',key=draftKey(i.owner,i.firmKey,kind),raw=storeGet(key);
   if(raw!==null){if(raw.length>32768)throw safeError('storage','El borrador local cambió.');const saved=JSON.parse(raw);if(saved?.owner!==i.owner||saved?.firmKey!==i.firmKey||saved?.kind!==kind||saved?.id!==i.payload.id)throw safeError('storage','El borrador local cambió.');if(storeGet(key)!==raw)throw safeError('storage','El borrador local cambió.');storage.removeItem(key);if(storeGet(key)!==null)throw safeError('storage','Falta retirar el borrador confirmado.');}
  }
  if(storeGet(journalKey(expected.intent.owner))!==expected.raw)return false;
  storage.removeItem(journalKey(expected.intent.owner));if(storeGet(journalKey(expected.intent.owner))!==null)return false;if(journal?.raw===expected.raw)journal=null;return true;
 }
 function rows(kind){return state.directory[kind==='person'?'people':'clients'];}
 function row(kind,id){return rows(kind).find(value=>value.id===id)||null;}
 function installRow(kind,value){const list=rows(kind),index=list.findIndex(r=>r.id===value.id);if(index<0)list.push(value);else list[index]=value;}
 function editable(value){return value?.access==='full'&&value.can_edit===true&&plain(value.write_permissions);}
 function sameRecord(before,after){return editable(before)&&editable(after)&&before.id===after.id&&before.canonical_id===after.canonical_id&&before.revision===after.revision&&before.scope_digest===after.scope_digest&&same(before.write_permissions,after.write_permissions);}
 function combine(...dicts){const result={};for(const dict of dicts)for(const[key,value]of Object.entries(dict)){if(result[key]&&!same(result[key],value))throw safeError('stale','Los permisos cambiaron. Actualiza antes de guardar.',{notAttempted:true});result[key]=clone(value);}return result;}
 function draftFields(raw,kind){const source=plain(raw)?raw:{},take=k=>typeof source[k]==='string'?source[k]:'';const draft={display_name:take('display_name'),email:take('email'),phone:take('phone'),...phoneDraftValues(source)};if(kind==='client'){draft.kind=['individual','business'].includes(source.kind)?source.kind:'individual';draft.address=take('address');}return draft;}
 function normalize(raw,kind){const draft=draftFields(raw,kind),profile={display_name:draft.display_name.trim(),email:draft.email.trim(),phone:normalizeClientPhone(draft,{required:true})};if(!profile.display_name||profile.display_name.length>500)throw safeError('invalid_input','Escribe el nombre completo.',{notAttempted:true});if(!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(profile.email)||profile.email.length>320)throw safeError('invalid_input','Escribe un correo válido.',{notAttempted:true});if(kind==='client'){profile.kind=draft.kind;profile.address=draft.address.trim();}return profile;}
 function saveDraft(){const e=state.editor;if(e?.mode!=='create')return;const c=context(),value={version:1,owner:c.owner,firmKey:c.firmKey,kind:e.kind,id:e.createId,draft:e.draft};try{const key=draftKey(c.owner,c.firmKey,e.kind),raw=JSON.stringify(value);if(raw.length>32768)throw Error();storeGet(key);storage.setItem(key,raw);if(storeGet(key)!==raw)throw Error();}catch{state.storageFault=true;state.message='No se pudo conservar el borrador local. Los cambios nuevos están bloqueados.';}}
 function newDraft(kind,s){let id=opaque(),draft=draftFields({},kind);try{const raw=storeGet(draftKey(s.owner,s.firmKey,kind));if(raw!==null){if(raw.length>32768)throw Error();const saved=JSON.parse(raw);if(!plain(saved)||saved.version!==1||saved.owner!==s.owner||saved.firmKey!==s.firmKey||saved.kind!==kind||!identifier(saved.id)||!plain(saved.draft))throw Error();id=saved.id;draft=draftFields(saved.draft,kind);}}catch{state.storageFault=true;throw safeError('storage','El borrador local no se pudo verificar.',{notAttempted:true});}return{mode:'create',kind,createId:id,draft};}
 async function readWorkspace(s,{afterApplied=false}={}){
  gate(s);state.busy=true;state.status='loading';state.message='';emit();
  try{
   const proof=await data.self(s.owner,s.firmKey,()=>current(s));gate(s);
   if((s.panel==='crm'&&!proof.crm_read)||(s.panel==='documents'&&!proof.documents_read)||(s.panel==='billing'&&!proof.billing_read))throw safeError('denied','Esta sección no está habilitada para la empresa seleccionada.');
   let directory=null,documents=null,billing=null,projects=[];
   if(s.panel==='crm'){
    directory=await data.read({owner:s.owner,firmKey:s.firmKey,panel:'crm'},()=>current(s));
    state.canonicalModel=null;state.archiveState=null;state.lifecycleReady=false;state.lifecycleUnavailable=false;
    if(proof.clients_manage_write)try{const scope=await lifecycleData.manifest(s.firmKey,s.owner,()=>current(s));gate(s);
    if(scope.enabled!==true)throw safeError('stale','Actualiza para confirmar las acciones de CRM.');
    const canonical=await lifecycleData.mergeRead(s.firmKey,s.owner,()=>current(s)),archives=await lifecycleData.archiveRead(s.firmKey,s.owner,()=>current(s));gate(s);
    if(canonical.permission_fingerprint!==scope.permission_fingerprint||archives.permission_fingerprint!==scope.permission_fingerprint)throw safeError('stale','El alcance CRM cambió. Actualiza.');
    const verified=validateDirectoryRead(canonical.directory,{ownerId:s.owner});state.canonicalModel=projectCanonicalDirectory(verified);state.archiveState=validateArchiveRead(archives.archive,{ownerId:s.owner,directory:verified});state.lifecycleReady=true;
    }catch{gate(s);state.canonicalModel=null;state.archiveState=null;state.lifecycleReady=false;state.lifecycleUnavailable=true;}
   }
   else{const scope=await ops.self(s.owner,s.firmKey,()=>current(s)),workspace=await ops.read(scope,()=>current(s));gate(s);if(!Array.isArray(workspace.projects)||workspace.projects.some(p=>!identifier(p.id)||typeof p.title!=='string')||new Set(workspace.projects.map(p=>p.id)).size!==workspace.projects.length)throw safeError('invalid_response','No se pudo verificar el índice de proyectos.');projects=workspace.projects.map(p=>({id:p.id,title:p.title}));if(s.projectId!==null){if(!projects.some(p=>p.id===s.projectId))throw safeError('denied','El proyecto seleccionado no está disponible en esta empresa.');const result=await data.read({owner:s.owner,firmKey:s.firmKey,panel:s.panel,projectId:s.projectId},()=>current(s));if(s.panel==='documents')documents=result;else billing=result;}}
   const after=await data.self(s.owner,s.firmKey,()=>current(s));gate(s);if(companyRecordsManifestKey(proof)!==companyRecordsManifestKey(after))throw safeError('stale','El alcance cambió durante la consulta. Actualiza para leer información vigente.');
   state.manifest=after;state.projects=projects;state.documents=documents;state.billing=billing;if(directory){state.directory=directory;if(state.selection){const selected=row(state.selection.kind,state.selection.id);state.selection=selected?{kind:recordKind(selected),id:selected.id,canonicalId:selected.canonical_id||null}:null;}}
   authorized=true;needsFresh=afterApplied;state.status='ready';if(journal)state.message=journal.invalid?'Hay una operación local que no se pudo verificar. No se enviarán cambios nuevos.':'Hay una operación pendiente de confirmación. Consulta su estado antes de guardar otra.';else if(s.panel!=='crm'&&s.projectId===null)state.message='Selecciona un proyecto para consultar sus metadatos.';return true;
  }catch(error){if(!current(s))return false;authorized=false;needsFresh=true;state.manifest=null;state.directory={clients:[],people:[],links:[]};state.documents=null;state.billing=null;state.projects=[];state.status=afterApplied?'applied_stale':'error';state.message=afterApplied?'El cambio fue confirmado. Falta actualizar la información; no vuelvas a enviarlo.':s.panel==='crm'&&error.code==='invalid_response'?'No se pudo verificar el directorio. Pulsa Actualizar. Si el problema continúa, indica a soporte la empresa seleccionada y la versión del portal.':error instanceof CompanyRecordsError?error.message:'No se pudo cargar la información. Actualiza para reintentar la consulta.';if(error.code==='denied')signal(onDenied,{firmKey:s.firmKey,panel:s.panel});return false;}
  finally{if(current(s)){state.busy=false;emit();}}
 }
 async function load(){const c=sync();if(disposed||!allowed(c)){authorized=false;state.status='error';state.message='Esta sección requiere Admin en la empresa seleccionada.';emit();return false;}if(state.busy||c.busy)return false;state.storageFault=false;restoreJournal(c.owner);return readWorkspace(snapshot());}
 async function open(){sync();return load();}
 // Keep project intake on the normal CRM journal, scope checks and readback.
 function projectLink(personId=''){
  flags();
  if(!projectEntry||state.writeBlocked)return;
  const clientId=projectEntry.clientId;
  if(!editable(row('client',clientId))){
   state.message='Este cliente no permite vincular contactos desde esta empresa.';emit();return;
  }
  state.editor=null;
  state.linkEditor={mode:'link',client_id:clientId,person_id:personId,role_label:''};
  state.message=personId?'Contacto creado. Confirma su relación con el cliente.':'';
  emit();
 }
 async function openForProject(){
  if(!projectEntry)return;
  sync();const s=snapshot();
  if(!await load()||!current(s))return;
  flags();
  if(state.writeBlocked||!state.manifest?.effective_permissions?.includes('clients.manage'))return;
  if(projectEntry.clientId)projectLink();else newRecord('client');
 }
 function projectVerified(intent,result){
  if(!projectEntry||intent.firmKey!==state.firmKey)return;
  if(intent.operation==='client_create'&&!projectEntry.clientId){
   projectEntry.finish({clientId:result.id});return;
  }
  if(intent.operation==='person_create'&&projectEntry.clientId){
   projectLink(result.id);return;
  }
  if(intent.operation==='contact_link'&&intent.payload.client_id===projectEntry.clientId){
   projectEntry.finish({clientId:projectEntry.clientId,personId:intent.payload.person_id,ids:result.association_ids});
  }
 }
 async function freshManifest(s){gate(s);const proof=await data.self(s.owner,s.firmKey,()=>current(s));gate(s);if(!proof.clients_manage_write||!state.manifest||companyRecordsManifestKey(proof)!==companyRecordsManifestKey(state.manifest))throw safeError('stale','Los permisos o registros cambiaron. Actualiza antes de guardar.',{notAttempted:true});return proof;}
 async function freshRow(s,kind,before){const result=await data.read({owner:s.owner,firmKey:s.firmKey,panel:'crm',kind,id:before.id},()=>current(s));gate(s);if(!sameRecord(before,result.record))throw safeError('stale','El registro o su alcance cambió. Actualiza y revisa el cambio antes de guardarlo.',{notAttempted:true});return result.record;}
 async function inspect(kind,id,{edit=false}={}){const c=sync();if(!allowed(c)||state.busy||!['client','person'].includes(kind)||!identifier(id))return;const s=snapshot();state.busy=true;state.message='';emit();try{const result=await data.read({owner:s.owner,firmKey:s.firmKey,panel:'crm',kind,id},()=>current(s));const proof=await data.self(s.owner,s.firmKey,()=>current(s));gate(s);if(companyRecordsManifestKey(proof)!==companyRecordsManifestKey(state.manifest))throw safeError('stale','El alcance cambió. Actualiza la lista antes de continuar.');if(!result.record){state.selection=null;throw safeError('stale','El registro ya no está disponible en esta vista.');}installRow(kind,result.record);state.selection={kind,id:result.record.id,canonicalId:result.record.canonical_id||null};state.recordTab='details';state.tab=kind==='person'?'contacts':'clients';if(edit){if(c.blocked||needsFresh||journal||state.storageFault||!proof.clients_manage_write||!editable(result.record))throw safeError('denied','Este registro solo se puede consultar en el alcance actual.');state.editor={mode:'edit',kind,record:clone(result.record),draft:draftFields(result.record.profile,kind)};state.linkEditor=null;}}catch(error){if(current(s)){state.message=error instanceof CompanyRecordsError?error.message:'No se pudo consultar el registro.';if(error.code==='stale'||error.code==='denied'){needsFresh=true;if(error.code==='denied')signal(onDenied,{firmKey:s.firmKey,panel:s.panel});}}}finally{if(current(s)){state.busy=false;emit();}}}
 function newRecord(kind){const c=sync();flags();if(!allowed(c)||state.writeBlocked||!['client','person'].includes(kind))return;try{state.editor=newDraft(kind,snapshot());state.linkEditor=null;saveDraft();state.message='';}catch(error){state.message=error.message;}emit();}
 function updateDraft(value){if(!state.editor||state.busy||!plain(value))return;state.editor.draft=draftFields(value,state.editor.kind);
  saveDraft();
  // Keep the mounted input and caret while typing. Surface a persistence failure immediately.
  if(state.storageFault)emit();
 }
 function cancelEditor(){if(state.busy||journal)return;const e=state.editor,c=context();if(e?.mode==='create'){try{const key=draftKey(c.owner,c.firmKey,e.kind),raw=storeGet(key);if(raw!==null){const saved=JSON.parse(raw);if(saved?.owner===c.owner&&saved?.firmKey===c.firmKey&&saved?.kind===e.kind&&saved?.id===e.createId)storage.removeItem(key);}}catch{state.storageFault=true;}}state.editor=null;emit();}
 function openLink(){flags();if(state.writeBlocked)return;const selection=state.selection;state.linkEditor={mode:'link',client_id:selection?.kind==='client'?selection.id:'',person_id:selection?.kind==='person'?selection.id:'',role_label:''};state.editor=null;emit();}
 function editRole(id){flags();if(state.writeBlocked)return;const link=state.directory.links.find(r=>r.id===id);if(!link||!editable(row('client',link.client_id))||!editable(row('person',link.person_id)))return;state.linkEditor={mode:'role',...clone(link),original:clone(link)};state.editor=null;emit();}
 function updateLink(value){if(!state.linkEditor||state.busy||!plain(value))return;const e=state.linkEditor;state.linkEditor={...e,client_id:e.mode==='role'?e.client_id:typeof value.client_id==='string'?value.client_id:e.client_id,person_id:e.mode==='role'?e.person_id:typeof value.person_id==='string'?value.person_id:e.person_id,role_label:typeof value.role_label==='string'?value.role_label:e.role_label};emit();}
 function readbackMatches(intent,receipt){const r=receipt.result;if(intent.operation.endsWith('_create')||intent.operation.startsWith('profile_')){const actual=row(r.kind,r.id);return actual?.access==='full'&&actual.revision===r.revision&&actual.canonical_id===(intent.operation.endsWith('_create')?r.id:r.canonical_id);}if(intent.operation==='contact_role')return state.directory.links.some(link=>link.id===r.id&&link.revision===r.revision);return r.association_ids.every(id=>state.directory.links.some(link=>link.id===id));}
 async function terminal(s,pending,receipt){
  if(!current(s))return false;
  try{if(!retire(pending,{dropDraft:true})){state.storageFault=true;state.status='applied_stale';state.message='El servidor confirmó el cambio, pero el registro local cambió. No se enviará otra operación.';needsFresh=true;emit();return false;}}
  catch{state.storageFault=true;needsFresh=true;state.status='applied_stale';state.message='El servidor confirmó el cambio. Falta retirar su borrador local; no lo vuelvas a enviar.';emit();return false;}
  state.editor=null;state.linkEditor=null;needsFresh=true;state.status='applied_stale';state.message='El cambio fue confirmado. Actualizando la información…';emit();signal(onSaved,{firmKey:s.firmKey,operation:pending.intent.operation,id:receipt.result.id||receipt.result.created_id||pending.intent.payload.id});
  const loaded=await readWorkspace(s,{afterApplied:true});if(!current(s))return false;
  if(loaded&&!readbackMatches(pending.intent,receipt)){needsFresh=true;state.status='applied_stale';state.message='Guardado confirmado; el registro actual cambió después. Actualiza antes de editar.';emit();return false;}
  if(loaded){needsFresh=false;state.message='Guardado confirmado.';projectVerified(pending.intent,receipt.result);if(current(s))emit();}return loaded;
 }
 async function mutate(build){const c=sync();flags();if(!allowed(c)||state.writeBlocked)return false;const s=snapshot();state.busy=true;state.message='';emit();let attempt=null;try{return await lock(s.owner,async()=>{gate(s);restoreJournal(s.owner);if(journal)throw safeError('pending','Consulta la operación pendiente antes de guardar otra.',{notAttempted:true});if(context().blocked||context().busy)throw safeError('busy','Hay otra operación pendiente. Puedes actualizar o consultar su estado.',{notAttempted:true});const proof=await freshManifest(s),intent=validateCompanyRecordsIntent(await build(s,proof));gate(s);if(context().blocked||context().busy)throw safeError('busy','Hay otra operación pendiente.',{notAttempted:true});attempt=persistIntent(intent);const receipt=intent.operation.endsWith('_create')?await data.create(intent,()=>current(s)):await data.update(intent,()=>current(s));return terminal(s,attempt,receipt);});}catch(error){if(!attempt&&error.preparedRecord)attempt=error.preparedRecord;if(!current(s)){if(attempt&&(error.notAttempted===true||error.confirmedRejection===true))try{retire(attempt);}catch{}return false;}if(attempt&&(error.notAttempted===true||error.confirmedRejection===true)){try{if(!retire(attempt)){state.storageFault=true;state.message='El resultado local cambió. Consulta el estado antes de continuar.';}}catch{state.storageFault=true;}needsFresh=true;}else if(attempt){needsFresh=true;state.message='No se pudo confirmar el resultado. Consulta el estado; no vuelvas a enviar el cambio.';}if(!state.message)state.message=error instanceof CompanyRecordsError?error.message:'No se pudo preparar el cambio. Actualiza antes de continuar.';if(error.code==='stale'||error.code==='conflict'||error.code==='denied')needsFresh=true;if(error.code==='storage')state.storageFault=true;state.status='error';return false;}finally{if(current(s)){state.busy=false;emit();}}}
 async function saveProfile(value){if(!state.editor)return false;if(plain(value))updateDraft(value);const e=clone(state.editor);let profile;try{profile=normalize(e.draft,e.kind);if(e.kind!=='person')checkClient(state.directory.clients,profile,e.mode==='create'?null:e.record?.id);}catch(error){state.message=error.message;emit();return false;}return mutate(async(s,proof)=>{const base={owner:s.owner,firmKey:s.firmKey,requestId:opaque(),canonicalId:null};if(e.mode==='create'&&row(e.kind,e.createId))throw safeError('stale','Este borrador corresponde a un registro que ya existe. Revisa el registro antes de continuar.',{notAttempted:true});if(e.mode==='create')return{...base,operation:e.kind==='person'?'person_create':'client_create',payload:{id:e.createId,profile},expectedPermissions:clone(proof.write_permissions)};const fresh=await freshRow(s,e.kind,e.record);return{...base,canonicalId:fresh.canonical_id,operation:e.kind==='person'?'profile_person':'profile_client',payload:{id:fresh.id,expected_revision:fresh.revision,scope_digest:fresh.scope_digest,profile},expectedPermissions:clone(fresh.write_permissions)};});}
 async function saveLink(value){if(!state.linkEditor)return false;if(plain(value))updateLink(value);const e=clone(state.linkEditor);
 if(projectEntry&&(!projectEntry.clientId||e.client_id!==projectEntry.clientId||e.mode!=='link'))return false;
 const beforeClient=row('client',e.client_id),beforePerson=row('person',e.person_id);if(!editable(beforeClient)||!editable(beforePerson)||!['Owner','Admin','Staff'].includes(e.role_label)){state.message='Selecciona un cliente, un contacto con perfil editable y Owner, Admin o Staff.';emit();return false;}return mutate(async s=>{const freshClient=await freshRow(s,'client',beforeClient),freshPerson=await freshRow(s,'person',beforePerson),expectedPermissions=combine(freshClient.write_permissions,freshPerson.write_permissions),payload={client_revision:freshClient.revision,person_revision:freshPerson.revision,client_scope_digest:freshClient.scope_digest,person_scope_digest:freshPerson.scope_digest,role_label:e.role_label};if(e.mode==='role'){const latest=await data.read({owner:s.owner,firmKey:s.firmKey,panel:'crm'},()=>current(s)),link=latest.links.find(r=>r.id===e.id);gate(s);if(!link||!e.original||link.client_id!==e.original.client_id||link.person_id!==e.original.person_id||link.revision!==e.original.revision||link.role_label!==e.original.role_label)throw safeError('stale','La relación cambió. Actualiza antes de modificar su rol.',{notAttempted:true});return{owner:s.owner,firmKey:s.firmKey,requestId:opaque(),operation:'contact_role',payload:{id:link.id,expected_revision:link.revision,...payload},expectedPermissions,canonicalId:null};}return{owner:s.owner,firmKey:s.firmKey,requestId:opaque(),operation:'contact_link',payload:{id:opaque(),client_id:freshClient.id,person_id:freshPerson.id,...payload},expectedPermissions,canonicalId:null};});}
 async function checkStatus(){
  const c=sync();if(!allowed(c)||state.busy||c.busy)return false;restoreJournal(c.owner);
  if(!journal?.intent){state.message=journal?'La operación local no se pudo verificar. No se enviarán cambios nuevos.':'No hay una operación pendiente en esta cuenta.';emit();return false;}
  if(journal.intent.firmKey!==c.firmKey){state.message='Selecciona la empresa de la operación pendiente para consultar su estado.';emit();return false;}
  const s=snapshot(),pending=journal;state.busy=true;state.message='Consultando el resultado…';emit();let confirmed=false;
  try{
   const result=await data.status(pending.intent,()=>current(s));gate(s);
   if(!result.found){needsFresh=true;state.message='El servidor todavía no confirmó esta operación. Se conserva su registro y no se enviará otra.';return false;}
   confirmed=true;
   return await lock(s.owner,async()=>{gate(s);return terminal(s,pending,result.result);});
  }catch(error){if(current(s)){needsFresh=true;state.status=confirmed?'applied_stale':'error';state.message=confirmed?'Guardado confirmado. Falta retirar la referencia local con un bloqueo seguro; no se enviará otra operación.':error instanceof CompanyRecordsError?error.message:'No se pudo consultar el resultado. Se conserva la operación pendiente.';}return false;}
  finally{if(current(s)){state.busy=false;emit();}}
 }
 async function selectProject(id){if(state.busy||(id!==null&&!identifier(id)))return;generation++;state.projectId=id;state.documents=null;state.billing=null;needsFresh=true;await load();}
 function render(document){sync();flags();if(mergeOpen)return mergeWorkspace.render(document);if(archiveOpen)return archiveWorkspace.render(document);const rendered=snapshot(),ticket=++renderRevision,live=fn=>(...args)=>current(rendered)&&renderRevision===ticket?fn(...args):undefined;const intake=projectEntry?{
   back:live(()=>{if(!state.busy)projectEntry.finish(null);}),
   cancel:live(()=>{if(state.busy||journal)return;cancelEditor();if(projectEntry.clientId)projectLink();else projectEntry.finish(null);}),
   newPerson:live(()=>{if(state.linkEditor&&!state.busy)newRecord('person');})
  }:null;
  return renderCompanyRecords({document,state,projectEntry:intake,onOpenProject:live(id=>{if(!state.busy&&!state.writeBlocked&&state.canonicalModel?.projects.some(p=>p.id===id))onOpenProject?.(id);}),onResumeLifecycle:live(()=>{const c=context(),p=state.lifecyclePending;if(state.busy||!p||!allowed(c))return;if(p.firmKey!==c.firmKey){onResumeFirm?.(p.firmKey);return;}if(p.type==='merge'){mergeOpen=true;mergeWorkspace.open();}else{archiveOpen=true;archiveWorkspace.open(p.kind,p.id);}emit();}),onArchive:live(async target=>{if(state.busy||state.writeBlocked||!state.lifecycleReady)return;const captured=snapshot();if(target?.kind&&target.id)await inspect(target.kind,target.id);if(!current(captured))return;flags();if(state.busy||state.writeBlocked||!state.selection)return;archiveOpen=true;archiveWorkspace.open(state.selection.kind,state.selection.id);emit();}),onMerge:live(async target=>{if(state.busy||state.writeBlocked||!state.lifecycleReady)return;const captured=snapshot();if(target?.kind&&target.id)await inspect(target.kind,target.id);if(!current(captured))return;flags();if(state.busy||state.writeBlocked||!state.selection)return;mergeOpen=true;mergeWorkspace.open({kind:state.selection.kind,sourceId:state.selection.id,sourceIds:target?.sourceIds});emit();}),onBack:live(()=>{if(state.busy)return;state.selection=null;state.editor=null;state.linkEditor=null;state.recordTab='details';emit();}),onRecordTab:live(key=>{if(state.busy||!['details','links'].includes(key))return;state.recordTab=key;emit();}),onTab:live(key=>{if(state.busy||!['clients','contacts'].includes(key))return;state.tab=key;state.selection=null;state.editor=null;state.linkEditor=null;emit();}),onFilter:live(value=>{if(!state.busy&&['active','archived','all'].includes(value)){state.archiveFilter=value;emit();}}),onQuery:live(value=>{if(typeof value==='string'){state.query=value;emit();}}),onSelect:live((kind,id)=>inspect(kind,id)),onNew:live(newRecord),onEdit:live((kind,id)=>inspect(kind,id,{edit:true})),onDraft:live(updateDraft),onCancel:live(cancelEditor),onSaveProfile:live(saveProfile),onOpenLink:live(openLink),onEditRole:live(editRole),onLinkDraft:live(updateLink),onSaveLink:live(saveLink),onCancelLink:live(()=>{if(!state.busy&&!journal){state.linkEditor=null;emit();}}),onRefresh:live(load),onStatus:live(checkStatus),onProjectSelect:live(selectProject)});}
 function getState(){const c=context(),matches=!disposed&&allowed(c)&&identity(c)===contextKey;return{phase:matches?state.status:'idle',authorized:matches&&authorized,permissionFingerprint:matches&&authorized?companyRecordsManifestKey(state.manifest):null,pending:!!journal||mergeWorkspace.getState().pending||archiveWorkspace.getState().pending,pendingFirm:journal?.intent?.firmKey||null,busy:matches&&(state.busy||mergeWorkspace.getState().busy||archiveWorkspace.getState().busy)};}
 function reset(){archiveOpen=false;archiveWorkspace.reset();mergeOpen=false;mergeWorkspace.reset();generation++;renderRevision++;contextKey=null;authorized=false;needsFresh=true;journal=null;state=empty();}
 function storageChanged(event){const c=context();if(disposed||!allowed(c)||event?.key!==journalKey(c.owner))return;restoreJournal(c.owner);needsFresh=true;emit();}
 globalThis.addEventListener?.('storage',storageChanged);
 function dispose(){if(disposed)return;archiveWorkspace.dispose();mergeWorkspace.dispose();globalThis.removeEventListener?.('storage',storageChanged);generation++;disposed=true;authorized=false;journal=null;state=empty();}
 async function openRecord(kind,id){
  sync();const s=snapshot();
  if(await open()&&current(s)&&authorized&&!state.busy&&!state.editor&&!state.linkEditor&&row(kind,id))await inspect(kind,id);
 }
 return Object.freeze({open,openRecord,openForProject,projectState:()=>({busy:state.busy,pending:!!journal||!!state.lifecyclePending}),async openCreate(kind){sync();const captured=snapshot();await open();if(current(captured))newRecord(kind);},load,render,reset,getState,dispose});
}
