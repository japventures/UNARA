import {FIRMS} from '../1.3.0/model.mjs';
const UUID=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;
const HEX=/^[0-9a-f]{64}$/;
const CONTEXT=['schema_version','owner_id','firm_key','permission_fingerprint','can_manage_catalog','server_now'];
const PAYLOAD=['firm_key','code','title','duration_days','stages','active','published'];
const DEFINITE=new Set(['42501','PT409','22023','23503','23505','23514','40P01','PGRST202']);
const scopes=new WeakSet();
const plain=v=>v!==null&&typeof v==='object'&&!Array.isArray(v)&&(Object.getPrototypeOf(v)===Object.prototype||Object.getPrototypeOf(v)===null);
const exact=(v,keys)=>plain(v)&&Reflect.ownKeys(v).length===keys.length&&keys.every(key=>{const d=Object.getOwnPropertyDescriptor(v,key);return d&&d.enumerable&&Object.hasOwn(d,'value');});
const id=v=>typeof v==='string'&&v.length===36&&UUID.test(v);
const firm=v=>typeof v==='string'&&Object.hasOwn(FIRMS,v);
const fingerprint=v=>typeof v==='string'&&v.length===64&&HEX.test(v);
const rev=(v,min=1)=>Number.isSafeInteger(v)&&v>=min&&v<=2147483646;
const text=(v,max,{empty=false}={})=>typeof v==='string'&&[...v].length<=max&&(empty||v.trim().length>0)&&!/[\u0000-\u001f\u007f]/.test(v);
const day=v=>v===null||Number.isSafeInteger(v)&&v>=0&&v<=3650;
function time(v){
 if(typeof v!=='string'||!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d{1,6})?(?:Z|[+-]\d{2}:\d{2})(?![\s\S])/.test(v)||!Number.isFinite(Date.parse(v)))return false;
 const year=Number(v.slice(0,4)),month=Number(v.slice(5,7)),day=Number(v.slice(8,10)),maxDay=new Date(Date.UTC(year===0?400:year,month,0)).getUTCDate(),zone=v.endsWith('Z')?null:v.slice(-6),hours=zone?Number(zone.slice(1,3)):0,minutes=zone?Number(zone.slice(4,6)):0;
 return year>=1&&month>=1&&month<=12&&day>=1&&day<=maxDay&&Number(v.slice(11,13))<=23&&Number(v.slice(14,16))<=59&&Number(v.slice(17,19))<=59&&hours<=14&&minutes<=59&&(hours!==14||minutes===0);
}
const freeze=v=>{if(v&&typeof v==='object'&&!Object.isFrozen(v)){for(const child of Object.values(v))freeze(child);Object.freeze(v);}return v;};
const canonical=v=>Array.isArray(v)?v.map(canonical):plain(v)?Object.fromEntries(Object.keys(v).sort().map(key=>[key,canonical(v[key])])):v;
const same=(a,b)=>JSON.stringify(canonical(a))===JSON.stringify(canonical(b));
function error(code,message,{attempted=false,confirmed=false}={}){const e=Error(message);e.name='CompanyAdminError';e.code=code;e.denied=code==='42501';e.unavailable=code==='PGRST202';e.notAttempted=!attempted;e.confirmedRejection=confirmed;e.unconfirmed=attempted&&!confirmed;return e;}
function ensure(ok,message='No se pudo confirmar el catálogo de esta empresa. Actualiza antes de continuar.'){if(!ok)throw error('read',message);}
function array(v,max){ensure(Array.isArray(v)&&v.length<=max&&Reflect.ownKeys(v).length===v.length+1);for(let i=0;i<v.length;i++){const d=Object.getOwnPropertyDescriptor(v,String(i));ensure(d&&d.enumerable&&Object.hasOwn(d,'value'));}return v;}
function context(v,{owner,firmKey,permissionFingerprint=null}={}){ensure(v.schema_version===1&&id(owner)&&v.owner_id===owner&&firm(firmKey)&&v.firm_key===firmKey&&fingerprint(v.permission_fingerprint)&&v.can_manage_catalog===true&&time(v.server_now));if(permissionFingerprint!==null)ensure(v.permission_fingerprint===permissionFingerprint,'La autorización de esta empresa cambió. Actualiza antes de continuar.');}
function template(v,firmKey,{record=true}={}){
 ensure(exact(v,record?['id','revision',...PAYLOAD]:PAYLOAD));if(record)ensure(id(v.id)&&rev(v.revision));
 ensure(v.firm_key===firmKey&&firm(firmKey)&&text(v.code,60)&&text(v.title,240)&&(v.duration_days===null||Number.isSafeInteger(v.duration_days)&&v.duration_days>=1&&v.duration_days<=3650)&&typeof v.active==='boolean'&&typeof v.published==='boolean');
 const keys=new Set(),earlier=new Set();let count=0;
 for(const stage of array(v.stages,50)){
  ensure(exact(stage,['key','title','offset_days','duration_days','tasks'])&&text(stage.key,80)&&!keys.has(stage.key)&&text(stage.title,240)&&day(stage.offset_days)&&day(stage.duration_days));keys.add(stage.key);
  for(const task of array(stage.tasks,500)){
   ensure(++count<=500&&exact(task,['key','title','starts_after_days','due_after_days','depends_on_task_key','assignee_label','optional'])&&text(task.key,80)&&!keys.has(task.key)&&text(task.title,240)&&day(task.starts_after_days)&&day(task.due_after_days)&&(task.depends_on_task_key===null||text(task.depends_on_task_key,80)&&earlier.has(task.depends_on_task_key))&&(task.assignee_label===null||text(task.assignee_label,240,{empty:true}))&&typeof task.optional==='boolean');keys.add(task.key);earlier.add(task.key);
  }
 }
 return v;
}
export function normalizeCompanyCatalogTemplate(model,firmKey){
 ensure(plain(model)&&firm(firmKey)&&model.firm_key===firmKey&&typeof model.active==='boolean'&&typeof model.published==='boolean','Selecciona una plantilla de la empresa vigente.');
 const output={firm_key:firmKey,code:typeof model.code==='string'?model.code.trim():model.code,title:typeof model.title==='string'?model.title.trim():model.title,duration_days:model.duration_days??null,stages:Array.isArray(model.stages)?model.stages.map(stage=>({key:stage.key,title:typeof stage.title==='string'?stage.title.trim():stage.title,offset_days:stage.offset_days??null,duration_days:stage.duration_days??null,tasks:Array.isArray(stage.tasks)?stage.tasks.map(task=>({key:task.key,title:typeof task.title==='string'?task.title.trim():task.title,starts_after_days:task.starts_after_days??null,due_after_days:task.due_after_days??null,depends_on_task_key:task.depends_on_task_key??null,assignee_label:task.assignee_label===null||task.assignee_label===''?null:task.assignee_label,optional:task.optional})):stage.tasks})):model.stages,active:model.active,published:model.published};
 template(output,firmKey,{record:false});return freeze(output);
}
export function decodeCompanyAdminIntent(v,owner){
 ensure(exact(v,['version','owner_id','firm_key','permission_fingerprint','request_id','template_id','expected_revision','template'])&&v.version===1&&id(owner)&&v.owner_id===owner&&firm(v.firm_key)&&fingerprint(v.permission_fingerprint)&&id(v.request_id)&&id(v.template_id)&&rev(v.expected_revision,0)&&v.expected_revision<2147483646);
 template(v.template,v.firm_key,{record:false});return freeze(structuredClone(v));
}
export function decodeCompanyCatalogSelf(v,{owner,firmKey}={}){ensure(exact(v,CONTEXT));context(v,{owner,firmKey});const result=freeze(structuredClone(v));scopes.add(result);return result;}
export function decodeCompanyCatalogRead(v,scope){
 ensure(scopes.has(scope)&&exact(v,[...CONTEXT,'complete','templates','assignee_options']));context(v,{owner:scope.owner_id,firmKey:scope.firm_key,permissionFingerprint:scope.permission_fingerprint});ensure(v.complete===true);
 const seen=new Set();for(const row of array(v.templates,10000)){template(row,scope.firm_key);ensure(!seen.has(row.id));seen.add(row.id);}
 const choices=new Set();for(const row of array(v.assignee_options,10000)){ensure(exact(row,['firm_key','value','label'])&&row.firm_key===scope.firm_key&&text(row.value,240)&&text(row.label,500)&&!choices.has(row.value));choices.add(row.value);}
 return freeze(structuredClone(v));
}
export function decodeCompanyCatalogReceipt(v,intent){
 ensure(exact(v,[...CONTEXT,'request_id','operation','changed','result','applied_at']));context(v,{owner:intent.owner_id,firmKey:intent.firm_key,permissionFingerprint:intent.permission_fingerprint});ensure(v.request_id===intent.request_id&&v.operation==='catalog_save'&&typeof v.changed==='boolean'&&time(v.applied_at)&&exact(v.result,['template','dependency_plan']));
 const row=template(v.result.template,intent.firm_key),proof=v.result.dependency_plan;
 ensure(row.id===intent.template_id&&row.revision===(intent.expected_revision===0?1:intent.expected_revision+(v.changed?1:0))&&(intent.expected_revision!==0||v.changed===true)&&same(normalizeCompanyCatalogTemplate(row,intent.firm_key),intent.template));
 ensure(exact(proof,['template_id','template_revision','firm_key','committed'])&&proof.template_id===row.id&&proof.template_revision===row.revision&&proof.firm_key===intent.firm_key&&proof.committed===true);
 return freeze(structuredClone(v));
}
export function companyCatalogReceiptMatches(read,receipt,intent){const row=read?.templates?.find(row=>row.id===intent.template_id);return Boolean(read?.owner_id===intent.owner_id&&read.firm_key===intent.firm_key&&row&&row.revision>=receipt.result.template.revision&&(row.revision>receipt.result.template.revision||same(normalizeCompanyCatalogTemplate(row,intent.firm_key),intent.template)));}
export function createCompanyAdminData(client,{waitForAuthorization}={}){
 if(typeof client?.rpc!=='function'||typeof client?.auth?.getUser!=='function')throw TypeError('Falta la conexión autenticada de empresa.');
 async function call(name,args,owner,current,{mutating=false}={}){
  if(!id(owner)||typeof current!=='function')throw error('context','Falta comprobar el acceso de empresa.');
  let attempted=false,closed=false,timer;const abort=new AbortController();
  const guard=()=>{let valid=false;try{valid=current()===true;}catch{}if(closed||!valid)throw error('stale','La empresa o la autorización cambió. Consulta antes de continuar.',{attempted});};
  const deadline=new Promise((_,reject)=>{timer=setTimeout(()=>{closed=true;abort.abort();reject(error('timeout','La respuesta tardó demasiado. Consulta el estado antes de continuar.',{attempted}));},mutating?45000:30000);});
  const own=async()=>{guard();const response=await Promise.race([client.auth.getUser(),deadline]);guard();if(response?.error||response?.data?.user?.id!==owner||response.data.user.is_anonymous!==false)throw error('42501','No se pudo comprobar tu cuenta.',{attempted});};
  try{
   await own();if(typeof waitForAuthorization==='function'&&await Promise.race([waitForAuthorization(owner,current),deadline])!==true)throw error('stale','El acceso se está actualizando. Vuelve a consultar.');guard();
   if(mutating)attempted=true;const request=client.rpc(name,args),response=await Promise.race([typeof request?.abortSignal==='function'?request.abortSignal(abort.signal):request,deadline]);guard();
   if(response?.error){const code=String(response.error.code||'rpc');throw error(code,code==='42501'?'Tu acceso administrativo a esta empresa cambió. Actualiza el acceso.':code==='PT409'?'El catálogo o la autorización cambió. Actualiza antes de guardar.':code==='PGRST202'?'La administración del catálogo de esta empresa todavía no está disponible.':'No se pudo confirmar la operación. Consulta su estado.',{attempted,confirmed:mutating&&DEFINITE.has(code)});}
   await own();guard();return response.data;
  }catch(cause){if(cause?.name==='CompanyAdminError')throw cause;throw error('transport','No se pudo confirmar la comunicación. Consulta el estado antes de continuar.',{attempted});}
  finally{closed=true;clearTimeout(timer);abort.abort();}
 }
 return Object.freeze({
  async self(owner,firmKey,current){if(!firm(firmKey))throw error('context','Selecciona una empresa válida.');return decodeCompanyCatalogSelf(await call('unara_v1_company_catalog_self_v1',{p_firm_key:firmKey},owner,current),{owner,firmKey});},
  async read(scope,current){if(!scopes.has(scope))throw error('context','Actualiza la autorización de empresa.');return decodeCompanyCatalogRead(await call('unara_v1_company_catalog_read_v1',{p_firm_key:scope.firm_key},scope.owner_id,current),scope);},
  async save(intent,current){intent=decodeCompanyAdminIntent(intent,intent?.owner_id);const raw=await call('unara_v1_company_catalog_save_v1',{p_request_id:intent.request_id,p_firm_key:intent.firm_key,p_permission_fingerprint:intent.permission_fingerprint,p_template_id:intent.template_id,p_expected_revision:intent.expected_revision,p_template:intent.template},intent.owner_id,current,{mutating:true});try{return decodeCompanyCatalogReceipt(raw,intent);}catch{throw error('receipt','El guardado pudo aplicarse, pero falta validar su confirmación. Consulta el estado.',{attempted:true});}},
  async status(intent,scope,current){intent=decodeCompanyAdminIntent(intent,intent?.owner_id);if(!scopes.has(scope)||scope.owner_id!==intent.owner_id||scope.firm_key!==intent.firm_key)throw error('context','La referencia pertenece a otra empresa.');const raw=await call('unara_v1_company_catalog_request_status_v1',{p_firm_key:scope.firm_key,p_request_id:intent.request_id,p_permission_fingerprint:scope.permission_fingerprint},scope.owner_id,current);ensure(exact(raw,[...CONTEXT,'request_id','found','result']));context(raw,{owner:scope.owner_id,firmKey:scope.firm_key,permissionFingerprint:scope.permission_fingerprint});ensure(raw.request_id===intent.request_id&&typeof raw.found==='boolean'&&(raw.found||raw.result===null));return freeze({...raw,result:raw.found?decodeCompanyCatalogReceipt(raw.result,intent):null});}
 });
}
