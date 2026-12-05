const UUID=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const FIRM='vision_accounts';
const TIMEOUT=45_000;
const BATCH=500;
const SCOPE_BATCH=100;
const SERVICE_PAGE=500;
const MAX_REVISION=2_147_483_647;
const PROFILE_KEYS=Object.freeze(['legal_name','company_code','entity_type','tax_classification','ein','formation_date','registration_state','country','assigned_accountant_name','assigned_accountant_email','owners','preferred_contact']);
const BILLING_KEYS=Object.freeze(['status','invoice_reference','notes']);
const META_KEYS=Object.freeze(['project_id','revision','created_at','updated_at']);
const CONTROL=/[\x00-\x1f\x7f]/;
const NOTE_CONTROL=/[\x00-\x08\x0b\x0c\x0e-\x1f\x7f]/;
const EMAIL=/^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const MESSAGES=Object.freeze({invalid:'Revisa los datos capturados antes de guardar.',stale:'La vista o la sesión cambió. Esta operación ya no se utilizará.',access:'La sesión o los permisos cambiaron. Actualiza el portal para continuar.',unavailable:'El proyecto o el servicio de Vision Accounts ya no está disponible.',conflict:'Los datos cambiaron. Actualiza antes de volver a guardar.',unconfirmed:'No se pudo confirmar el guardado. Actualiza antes de intentarlo otra vez.',read:'No se pudo consultar la información de Vision Accounts. Vuelve a actualizar.',timeout:'La operación tardó demasiado. Actualiza antes de volver a intentarlo.'});
function failure(kind,{field=null,confirmedRejection=false}={}){
 const error=new Error(MESSAGES[kind]||MESSAGES.read);error.name='VisionDataError';error.code='vision_'+kind;
 error.stale=kind==='stale';error.conflict=kind==='conflict';error.unavailable=kind==='unavailable';
 error.retryable=['read','timeout','unconfirmed'].includes(kind);error.unconfirmed=kind==='unconfirmed';error.confirmedRejection=confirmedRejection;
 if(field)error.field=field;return error;
}
const object=value=>value!==null&&typeof value==='object'&&!Array.isArray(value);
const isId=value=>typeof value==='string'&&UUID.test(value);
const id=value=>{if(!isId(value))throw failure('invalid',{confirmedRejection:true});return value.toLowerCase();};
const sameId=(a,b)=>isId(a)&&isId(b)&&a.toLowerCase()===b.toLowerCase();
const tick=()=>globalThis.performance?.now?.()??Date.now();
function invalid(field){throw failure('invalid',{field,confirmedRejection:true});}
function keysOnly(value,allowed,field){if(!object(value)||Object.keys(value).some(key=>!allowed.includes(key)))invalid(field);}
function text(value,max,field,{required=false,notes=false}={}){
 if(value===null||value===undefined){if(required)invalid(field);return null;}
 if(typeof value!=='string')invalid(field);
 const clean=value.trim();if(!clean){if(required)invalid(field);return null;}
 if([...clean].length>max||(notes?NOTE_CONTROL:CONTROL).test(clean))invalid(field);return clean;
}
function email(value,field){const clean=text(value,254,field);if(clean===null)return null;const normalized=clean.toLowerCase();if(!EMAIL.test(normalized)||[...normalized].length>254)invalid(field);return normalized;}
function dateOnly(value,field){
 const clean=text(value,10,field);if(clean===null)return null;
 if(!/^\d{4}-\d{2}-\d{2}$/.test(clean)||clean.slice(0,4)==='0000')invalid(field);
 const instant=new Date(clean+'T00:00:00Z');if(!Number.isFinite(instant.getTime())||instant.toISOString().slice(0,10)!==clean)invalid(field);return clean;
}
function percent(value,field){
 if(value===null||value===undefined||typeof value==='string'&&!value.trim())return null;
 if(typeof value==='string'){const clean=value.trim();if(!/^(?:\d+(?:\.\d+)?|\.\d+)$/.test(clean))invalid(field);value=Number(clean);}
 if(typeof value!=='number'||!Number.isFinite(value)||value<0||value>100)invalid(field);return Object.is(value,-0)?0:value;
}
function percentTotalValid(values){
 // Sum the decimal JSON representations, avoiding floating-point overflow of 100%.
 const parts=values.filter(value=>value!==null).map(value=>{const [mantissa,expText='0']=String(value).toLowerCase().split('e'),[whole,fraction='']=mantissa.split('.');let scale=fraction.length-Number(expText),amount=BigInt(whole+fraction);if(scale<0){amount*=10n**BigInt(-scale);scale=0;}return {amount,scale};});
 const scale=Math.max(0,...parts.map(part=>part.scale));const total=parts.reduce((sum,part)=>sum+part.amount*10n**BigInt(scale-part.scale),0n);return total<=100n*10n**BigInt(scale);
}
/** Pure canonical input validation. Known DTO metadata is ignored, never sent. */
export function normalizeVisionProfile(input){
 keysOnly(input,[...PROFILE_KEYS,...META_KEYS],'profile');
 const legal_name=text(input.legal_name,240,'legal_name',{required:true});
 let company_code=text(input.company_code,3,'company_code');if(company_code!==null){company_code=company_code.toUpperCase();if(!/^[A-Z0-9]{3}$/.test(company_code))invalid('company_code');}
 let ein=text(input.ein,32,'ein');if(ein!==null){ein=ein.replace(/[-\s]/g,'');if(!/^\d{9}$/.test(ein))invalid('ein');}
 const ownersInput=input.owners===undefined?[]:input.owners;if(!Array.isArray(ownersInput)||ownersInput.length>30)invalid('owners');
 const seen=new Set();let preferredCount=0;
 const owners=ownersInput.map(owner=>{
  keysOnly(owner,['id','name','email','ownership_percent','preferred'],'owners');if(!isId(owner.id))invalid('owners');const ownerId=id(owner.id);if(seen.has(ownerId))invalid('owners');seen.add(ownerId);
  const preferred=owner.preferred===undefined?false:owner.preferred;if(typeof preferred!=='boolean')invalid('owners');if(preferred)preferredCount++;
  return {id:ownerId,name:text(owner.name,150,'owners',{required:true}),email:email(owner.email,'owners'),ownership_percent:percent(owner.ownership_percent,'owners'),preferred};
 });
 if(preferredCount>1||!percentTotalValid(owners.map(owner=>owner.ownership_percent)))invalid('owners');
 let preferred_contact=null;
 if(input.preferred_contact!==undefined&&input.preferred_contact!==null){const contact=input.preferred_contact;keysOnly(contact,['name','email','phone'],'preferred_contact');if(preferredCount)invalid('preferred_contact');preferred_contact={name:text(contact.name,150,'preferred_contact',{required:true}),email:email(contact.email,'preferred_contact'),phone:text(contact.phone,80,'preferred_contact')};}
 return {legal_name,company_code,entity_type:text(input.entity_type,80,'entity_type'),tax_classification:text(input.tax_classification,80,'tax_classification'),ein,formation_date:dateOnly(input.formation_date,'formation_date'),registration_state:text(input.registration_state,80,'registration_state'),country:text(input.country,80,'country'),assigned_accountant_name:text(input.assigned_accountant_name,150,'assigned_accountant_name'),assigned_accountant_email:email(input.assigned_accountant_email,'assigned_accountant_email'),owners,preferred_contact};
}
export function normalizeVisionBilling(input){
 keysOnly(input,[...BILLING_KEYS,...META_KEYS,'service_id','source'],'billing');if(!['unknown','pending','paid'].includes(input.status))invalid('status');
 return {status:input.status,invoice_reference:text(input.invoice_reference,120,'invoice_reference'),notes:text(input.notes,500,'notes',{notes:true})};
}
function guard(isCurrent){let current=false;if(typeof isCurrent==='function'){try{current=isCurrent()===true;}catch{}}if(!current)throw failure('stale');}
function budget(isCurrent){
 const deadline=tick()+TIMEOUT,controller=typeof AbortController==='function'?new AbortController():null;let closed=false;
 const check=()=>{guard(isCurrent);if(closed||tick()>=deadline)throw failure('timeout');};
 async function run(factory){
  check();let task;try{task=factory();if(controller&&typeof task?.abortSignal==='function')task=task.abortSignal(controller.signal);}catch(error){check();throw error;}
  const observed=Promise.resolve(task).then(value=>{check();return value;},error=>{check();throw error;});let timer;
  const timeout=new Promise((_,reject)=>{timer=setTimeout(()=>{let error;try{check();error=failure('timeout');}catch(reason){error=reason;}reject(error);controller?.abort();},Math.max(1,Math.ceil(deadline-tick())));});
  try{check();const value=await Promise.race([observed,timeout]);check();return value;}finally{clearTimeout(timer);}
 }
 return {run,check,close(){closed=true;controller?.abort();}};
}
function queryFailure(error){
 if(error?.name==='VisionDataError')return error;const code=String(error?.code||'');
 if(code==='40001')return failure('conflict',{confirmedRejection:true});
 if(['42501','PGRST301','PGRST302','PGRST303'].includes(code)||[401,403].includes(Number(error?.status)))return failure('access',{confirmedRejection:true});
 if(['22023','22003','23503','23505','23514'].includes(code))return failure('unavailable',{confirmedRejection:true});
 return failure('read');
}
async function read(factory,limit){
 limit.check();let result;try{result=await limit.run(factory);limit.check();}catch(error){limit.check();throw queryFailure(error);}
 if(!object(result)||result.error)throw queryFailure(result?.error);return result.data;
}
async function collect(factories,limit){
 limit.check();const results=await Promise.allSettled(factories.map(factory=>read(factory,limit)));limit.check();let error=null;const values=[];
 for(const result of results){if(result.status==='rejected')error??=result.reason;else values.push(result.value);}if(error)throw error;return values;
}
function batches(ids,size=BATCH){const chunks=[];for(let at=0;at<ids.length;at+=size)chunks.push(ids.slice(at,at+size));return chunks;}
function projectIds(values){if(!Array.isArray(values))throw failure('invalid');return [...new Set(values.map(id))];}
function revision(value){if(!Number.isSafeInteger(value)||value<0||value>MAX_REVISION)throw failure('invalid',{confirmedRejection:true});return value;}
function stamp(value){if(typeof value!=='string'||!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d{1,9})?(?:Z|[+-]\d{2}:?\d{2})$/.test(value)||!Number.isFinite(Date.parse(value)))return false;try{return dateOnly(value.slice(0,10),'timestamp')===value.slice(0,10)&&Number(value.slice(11,13))<24&&Number(value.slice(14,16))<60&&Number(value.slice(17,19))<60;}catch{return false;}}
function sameValue(a,b){if(a===b)return true;if(Array.isArray(a)||Array.isArray(b))return Array.isArray(a)&&Array.isArray(b)&&a.length===b.length&&a.every((value,index)=>sameValue(value,b[index]));if(object(a)&&object(b)){const aKeys=Object.keys(a),bKeys=Object.keys(b);return aKeys.length===bKeys.length&&aKeys.every(key=>Object.hasOwn(b,key)&&sameValue(a[key],b[key]));}return false;}
function inputFrom(row,keys){return Object.fromEntries(keys.map(key=>[key,row[key]]));}
function metadata(row,allowed){
 if(!object(row)||!isId(row.project_id)||!allowed.has(id(row.project_id))||!Number.isSafeInteger(row.revision)||row.revision<1||row.revision>MAX_REVISION||!stamp(row.created_at)||!stamp(row.updated_at))throw failure('read');
 return {project_id:id(row.project_id),revision:row.revision,created_at:row.created_at,updated_at:row.updated_at};
}
function profileDTO(row,allowed){
 const meta=metadata(row,allowed);let normalized;try{keysOnly(row,[...META_KEYS,...PROFILE_KEYS],'profile');normalized=normalizeVisionProfile(inputFrom(row,PROFILE_KEYS));}catch{throw failure('read');}
 if(!sameValue(normalized,inputFrom(row,PROFILE_KEYS)))throw failure('read');return {...meta,...normalized};
}
function billingDTO(row,allowed,services){
 const meta=metadata(row,allowed);if(!isId(row.service_id)||row.source!=='manual')throw failure('read');const serviceId=id(row.service_id),service=services.get(serviceId);
 if(!service||service.project_id!==meta.project_id)throw failure('unavailable');let normalized;try{keysOnly(row,[...META_KEYS,'service_id','source',...BILLING_KEYS],'billing');normalized=normalizeVisionBilling(inputFrom(row,BILLING_KEYS));}catch{throw failure('read');}
 if(!sameValue(normalized,inputFrom(row,BILLING_KEYS)))throw failure('read');return {...meta,service_id:serviceId,source:'manual',...normalized};
}
function workspaceDTO(data,ids,services){
 if(!object(data)||!Array.isArray(data.profiles)||!Array.isArray(data.billing)||Object.keys(data).some(key=>!['profiles','billing'].includes(key)))throw failure('read');
 const allowed=new Set(ids),profileSeen=new Set(),billingSeen=new Set();
 const profiles=data.profiles.map(value=>{const row=profileDTO(value,allowed);if(profileSeen.has(row.project_id))throw failure('read');profileSeen.add(row.project_id);return row;});
 const billing=data.billing.map(value=>{const row=billingDTO(value,allowed,services);if(billingSeen.has(row.service_id))throw failure('read');billingSeen.add(row.service_id);return row;});
 return {profiles,billing};
}
function sameScope(before,after,serviceId=null){
 if(before.owner!==after.owner)throw failure('stale');
 for(const projectId of before.projects.keys()){
  if(!after.projects.has(projectId))throw failure('unavailable');
  if(serviceId){const service=after.services.get(serviceId);if(!service||service.project_id!==projectId)throw failure('unavailable');}
  else if(![...before.services.values()].some(service=>service.project_id===projectId&&after.services.has(service.id)))throw failure('unavailable');
 }
}
/** Ordinary authenticated SDK/RLS only. No uploads, provider calls, secrets or cache. */
export function createVisionData(client){
 if(typeof client?.from!=='function'||typeof client?.rpc!=='function'||typeof client?.auth?.getUser!=='function')throw new TypeError('Falta el cliente de Vision Accounts.');
 async function ownAdmin(limit,expectedOwner=null){
  limit.check();let result;try{result=await limit.run(()=>client.auth.getUser());limit.check();}catch(error){limit.check();throw queryFailure(error);}
  const user=result?.data?.user;if(result?.error||!isId(user?.id)||user.is_anonymous===true)throw failure('access');const owner=id(user.id);if(expectedOwner!==null&&owner!==expectedOwner)throw failure('stale');
  limit.check();const admin=await read(()=>client.from('unara_v1_admins').select('user_id,active').eq('user_id',owner).eq('active',true).maybeSingle(),limit);limit.check();
  if(!admin||!sameId(admin.user_id,owner)||admin.active!==true)throw failure('access');return owner;
 }
 async function serviceRows(chunk,limit){
  const rows=[];let start=0;
  while(true){
   limit.check();const page=await read(()=>client.from('unara_v1_services').select('id,project_id,firm_key,active').in('project_id',chunk).eq('firm_key',FIRM).eq('active',true).order('id').range(start,start+SERVICE_PAGE-1),limit);limit.check();
   if(!Array.isArray(page)||page.length>SERVICE_PAGE)throw failure('read');rows.push(...page);
   if(page.length<SERVICE_PAGE)return rows;start+=SERVICE_PAGE;
  }
 }
 async function scope(ids,limit,expectedOwner=null,requiredService=null){
  limit.check();const owner=await ownAdmin(limit,expectedOwner);limit.check();const chunks=batches(ids,SCOPE_BATCH);
  const factories=chunks.flatMap(chunk=>[
   ()=>client.from('unara_v1_projects').select('id,status').in('id',chunk),
   ()=>serviceRows(chunk,limit).then(data=>({data,error:null}))
  ]);
  limit.check();const results=await collect(factories,limit);limit.check();const allowed=new Set(ids),projects=new Map(),services=new Map();
  results.forEach((rows,index)=>{
   if(!Array.isArray(rows))throw failure('read');const chunk=new Set(chunks[Math.floor(index/2)]);
   for(const row of rows){
    if(index%2===0){if(!object(row)||!isId(row.id)||!chunk.has(id(row.id))||row.status!=='active'||projects.has(id(row.id)))throw failure('unavailable');projects.set(id(row.id),{id:id(row.id),status:row.status});}
    else{if(!object(row)||!isId(row.id)||!isId(row.project_id)||!chunk.has(id(row.project_id))||row.firm_key!==FIRM||row.active!==true||services.has(id(row.id)))throw failure('unavailable');services.set(id(row.id),{id:id(row.id),project_id:id(row.project_id),firm_key:FIRM,active:true});}
   }
  });
  if(projects.size!==allowed.size||[...projects.keys()].some(projectId=>![...services.values()].some(service=>service.project_id===projectId)))throw failure('unavailable');
  if(requiredService&&!services.has(requiredService))throw failure('unavailable');return {owner,projects,services};
 }
 async function workspace(ids,services,limit){
  const chunks=batches(ids);limit.check();const results=await collect(chunks.map(chunk=>()=>client.rpc('unara_v1_va_workspace_load',{p_project_ids:chunk})),limit);limit.check();
  const out={profiles:[],billing:[]},seenProfiles=new Set(),seenBilling=new Set();
  results.forEach((data,index)=>{const confirmed=workspaceDTO(data,chunks[index],services);for(const row of confirmed.profiles){if(seenProfiles.has(row.project_id))throw failure('read');seenProfiles.add(row.project_id);out.profiles.push(row);}for(const row of confirmed.billing){if(seenBilling.has(row.service_id))throw failure('read');seenBilling.add(row.service_id);out.billing.push(row);}});return out;
 }
 async function save(kind,projectId,serviceId,input,expectedRevision,isCurrent){
  let project,service,expected,normalized;
  try{
   guard(isCurrent);project=id(projectId);service=kind==='billing'?id(serviceId):null;expected=revision(expectedRevision);normalized=kind==='profile'?normalizeVisionProfile(input):normalizeVisionBilling(input);
   if(Object.hasOwn(input,'project_id')&&!sameId(input.project_id,project))invalid('project_id');
   if(kind==='billing'&&(Object.hasOwn(input,'service_id')&&!sameId(input.service_id,service)||Object.hasOwn(input,'source')&&input.source!=='manual'))invalid('service_id');
  }
  catch(error){const safe=queryFailure(error);safe.confirmedRejection=true;throw safe;}
  const inputKeys=kind==='profile'?PROFILE_KEYS:BILLING_KEYS;
  const limit=budget(isCurrent);let attempted=false,rejected=false;
  try{
   limit.check();const beforeScope=await scope([project],limit,null,service);limit.check();
   const beforeWorkspace=await workspace([project],beforeScope.services,limit);limit.check();
   const selectRow=data=>kind==='profile'?data.profiles.find(row=>row.project_id===project):data.billing.find(row=>row.project_id===project&&row.service_id===service);
   const before=selectRow(beforeWorkspace);if((before?.revision??0)!==expected)throw failure('conflict',{confirmedRejection:true});
   const noop=before!==undefined&&sameValue(inputFrom(before,inputKeys),normalized),expectedResult=noop?expected:expected+1;
   if(expectedResult>MAX_REVISION)throw failure('invalid');
   const writeScope=await scope([project],limit,beforeScope.owner,service);limit.check();sameScope(beforeScope,writeScope,service);
   let rpcRow=null,uncertain=false;
   const rpcName=kind==='profile'?'unara_v1_va_company_profile_save':'unara_v1_va_service_billing_save';
   const args={p_project_id:project,p_expected_revision:expected,p_input:normalized};if(service)args.p_service_id=service;
   limit.check();attempted=true;
   try{
    const result=await limit.run(()=>client.rpc(rpcName,args));limit.check();
    if(result?.error){const error=queryFailure(result.error);if(error.confirmedRejection){rejected=true;throw error;}uncertain=true;}
    else{try{rpcRow=kind==='profile'?profileDTO(result?.data,new Set([project])):billingDTO(result?.data,new Set([project]),writeScope.services);}catch{uncertain=true;}}
   }catch(error){limit.check();const safe=queryFailure(error);if(safe.stale||safe.code==='vision_timeout')throw safe;if(safe.confirmedRejection){rejected=true;throw safe;}uncertain=true;}
   if(rpcRow&&(rpcRow.revision!==expectedResult||!sameValue(inputFrom(rpcRow,inputKeys),normalized)))throw failure('unconfirmed');
   const afterWorkspace=await workspace([project],writeScope.services,limit);limit.check();
   const afterScope=await scope([project],limit,beforeScope.owner,service);limit.check();sameScope(beforeScope,afterScope,service);
   const confirmed=selectRow(afterWorkspace);if(!confirmed)throw failure('unconfirmed');
   // A lost no-op response cannot prove which operation produced this row.
   if(uncertain||!rpcRow){if(confirmed.revision!==expected+1||!sameValue(inputFrom(confirmed,inputKeys),normalized))throw failure('unconfirmed');}
   else if(!sameValue(confirmed,rpcRow))throw failure('conflict');
   if(kind==='billing'&&!afterScope.services.has(confirmed.service_id))throw failure('unavailable');
   limit.check();return confirmed;
  }catch(error){
   const safe=queryFailure(error);safe.confirmedRejection=!attempted||rejected;safe.unconfirmed=attempted&&!rejected;throw safe;
  }finally{limit.close();}
 }
 return Object.freeze({
  async load(projectIdsInput,isCurrent=()=>true){
   guard(isCurrent);const ids=projectIds(projectIdsInput);if(!ids.length)return {profiles:[],billing:[]};const limit=budget(isCurrent);
   try{
    limit.check();const before=await scope(ids,limit);limit.check();
    const data=await workspace(ids,before.services,limit);limit.check();
    const after=await scope(ids,limit,before.owner);limit.check();sameScope(before,after);
    if(data.billing.some(row=>!after.services.has(row.service_id)))throw failure('unavailable');limit.check();return data;
   }catch(error){throw queryFailure(error);}finally{limit.close();}
  },
  saveProfile(projectId,input,expectedRevision,isCurrent){return save('profile',projectId,null,input,expectedRevision,isCurrent);},
  saveBilling(projectId,serviceId,input,expectedRevision,isCurrent){return save('billing',projectId,serviceId,input,expectedRevision,isCurrent);}
 });
}
