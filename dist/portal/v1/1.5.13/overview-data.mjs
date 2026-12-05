const UUID=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const TIMEOUT=45_000;
const ACCESS_RPC='unara_v1_project_overview_access';
const LOAD_RPC='unara_v1_project_overview_load';
const PROJECT_KEYS=Object.freeze(['id','title']);
const SERVICE_KEYS=Object.freeze(['id','project_id','firm_key','total_tasks','completed_tasks','percent','overdue_count','stage_count','completed_stage_count']);
const MESSAGES=Object.freeze({invalid:'Selecciona un proyecto válido.',stale:'La vista o la sesión cambió. Esta lectura ya no se utilizará.',access:'No se pudo confirmar el acceso al resumen interno. Actualiza la sesión.',unavailable:'El proyecto ya no está disponible en este resumen.',read:'No se pudo consultar el resumen de proyectos. Vuelve a actualizar.',timeout:'La consulta tardó demasiado. Vuelve a actualizar.'});
function failure(kind){const error=new Error(MESSAGES[kind]||MESSAGES.read);error.name='OverviewDataError';error.code='overview_'+kind;error.stale=kind==='stale';error.denied=kind==='access';error.unavailable=kind==='unavailable';error.retryable=['read','timeout'].includes(kind);return error;}
const object=value=>value!==null&&typeof value==='object'&&!Array.isArray(value);
const isId=value=>typeof value==='string'&&UUID.test(value);
const id=value=>{if(!isId(value))throw failure('invalid');return value.toLowerCase();};
const tick=()=>globalThis.performance?.now?.()??Date.now();
function keys(value,allowed){if(!object(value)||Object.keys(value).some(key=>!allowed.includes(key))||allowed.some(key=>!Object.hasOwn(value,key)))throw failure('read');}
function guard(isCurrent){let valid=false;if(typeof isCurrent==='function'){try{valid=isCurrent()===true;}catch{}}if(!valid)throw failure('stale');}
function budget(isCurrent){
 const deadline=tick()+TIMEOUT,controller=typeof AbortController==='function'?new AbortController():null;let closed=false;
 const check=()=>{guard(isCurrent);if(closed||tick()>=deadline)throw failure('timeout');};
 async function run(factory){
  check();let task;try{task=factory();if(controller&&typeof task?.abortSignal==='function')task=task.abortSignal(controller.signal);}catch(error){check();throw error;}
  const observed=Promise.resolve(task).then(value=>{check();return value;},error=>{check();throw error;});let timer;
  const timeout=new Promise((_,reject)=>{timer=setTimeout(()=>{let reason;try{check();reason=failure('timeout');}catch(error){reason=error;}reject(reason);controller?.abort();},Math.max(1,Math.ceil(deadline-tick())));});
  try{check();const value=await Promise.race([observed,timeout]);check();return value;}finally{clearTimeout(timer);}
 }
 return {run,check,close(){closed=true;controller?.abort();}};
}
function queryFailure(error){if(error?.name==='OverviewDataError')return error;const code=String(error?.code||'');if(['42501','PGRST301','PGRST302','PGRST303'].includes(code)||[401,403].includes(Number(error?.status)))return failure('access');if(['22023','22003'].includes(code))return failure('invalid');return failure('read');}
async function read(factory,limit){limit.check();let result;try{result=await limit.run(factory);limit.check();}catch(error){limit.check();throw queryFailure(error);}if(!object(result)||result.error)throw queryFailure(result?.error);return result.data;}
function safeText(value,max){return typeof value==='string'&&value.trim().length>0&&[...value].length<=max&&!/[\x00-\x1f\x7f]/.test(value);}
const count=value=>Number.isSafeInteger(value)&&value>=0;
function decode(data,selectedProjectId=null){
 keys(data,['projects','services']);if(!Array.isArray(data.projects)||!Array.isArray(data.services))throw failure('read');
 const projectMap=new Map(),serviceIds=new Set();
 const projects=data.projects.map(row=>{
  keys(row,PROJECT_KEYS);if(!isId(row.id)||!safeText(row.title,240))throw failure('read');const projectId=id(row.id);
  if(projectMap.has(projectId)||selectedProjectId!==null&&projectId!==selectedProjectId)throw failure('read');
  const result=Object.freeze({id:projectId,title:row.title});projectMap.set(projectId,result);return result;
 });
 if(selectedProjectId!==null&&projects.length!==1)throw failure('unavailable');
 if(selectedProjectId===null&&data.services.length!==0)throw failure('read');
 const services=data.services.map(row=>{
  keys(row,SERVICE_KEYS);if(!isId(row.id)||!isId(row.project_id)||typeof row.firm_key!=='string'||!/[a-z]/.test(row.firm_key)||!/^[a-z][a-z0-9_]{0,79}$/.test(row.firm_key))throw failure('read');
  const serviceId=id(row.id),projectId=id(row.project_id);if(serviceIds.has(serviceId)||!projectMap.has(projectId))throw failure('read');serviceIds.add(serviceId);
  if(!count(row.total_tasks)||!count(row.completed_tasks)||!count(row.overdue_count)||!count(row.stage_count)||!count(row.completed_stage_count)||row.completed_tasks>row.total_tasks||row.overdue_count>row.total_tasks-row.completed_tasks||row.completed_stage_count>row.stage_count)throw failure('read');
  if(row.percent!==null&&(!Number.isInteger(row.percent)||row.percent<0||row.percent>100))throw failure('read');
  if(row.total_tasks===0&&(row.completed_tasks!==0||row.percent!==null))throw failure('read');
  if(row.total_tasks>0&&row.percent!==Number((BigInt(row.completed_tasks)*200n+BigInt(row.total_tasks))/(BigInt(row.total_tasks)*2n)))throw failure('read');
  return Object.freeze({id:serviceId,project_id:projectId,firm_key:row.firm_key,total_tasks:row.total_tasks,completed_tasks:row.completed_tasks,percent:row.percent,overdue_count:row.overdue_count,stage_count:row.stage_count,completed_stage_count:row.completed_stage_count});
 });
 return Object.freeze({projects:Object.freeze(projects),services:Object.freeze(services)});
}
/** Read-only, narrowly scoped RPCs. No core tables, client payloads, private fields or cache. */
export function createOverviewData(client){
 if(typeof client?.rpc!=='function'||typeof client?.auth?.getUser!=='function')throw new TypeError('Falta el cliente del resumen de proyectos.');
 async function ownUser(limit,expectedOwner=null){
  limit.check();let result;try{result=await limit.run(()=>client.auth.getUser());limit.check();}catch(error){limit.check();throw queryFailure(error);}
  const user=result?.data?.user;if(result?.error||!isId(user?.id)||user.is_anonymous===true)throw failure('access');const owner=id(user.id);if(expectedOwner!==null&&owner!==expectedOwner)throw failure('stale');return owner;
 }
 async function access(owner,limit){
  limit.check();const result=await read(()=>client.rpc(ACCESS_RPC),limit);limit.check();keys(result,['owner_id','eligible']);
  if(!isId(result.owner_id)||id(result.owner_id)!==owner)throw failure('stale');if(typeof result.eligible!=='boolean')throw failure('read');return result.eligible;
 }
 async function load(selectedProjectId,isCurrent){
  guard(isCurrent);const selected=selectedProjectId===null?null:id(selectedProjectId),limit=budget(isCurrent);
  try{
   limit.check();const owner=await ownUser(limit);limit.check();
   const eligible=await access(owner,limit);limit.check();if(!eligible)throw failure('access');
   const raw=await read(()=>client.rpc(LOAD_RPC,{p_project_id:selected}),limit);limit.check();const data=decode(raw,selected);
   const stillEligible=await access(owner,limit);limit.check();if(!stillEligible)throw failure('access');
   await ownUser(limit,owner);limit.check();return data;
  }catch(error){throw queryFailure(error);}finally{limit.close();}
 }
 return Object.freeze({
  async resolveAccess(ownerId,isCurrent){
   guard(isCurrent);const expected=id(ownerId),limit=budget(isCurrent);
   try{limit.check();const owner=await ownUser(limit,expected);limit.check();const eligible=await access(owner,limit);limit.check();await ownUser(limit,owner);limit.check();return eligible;}
   catch(error){throw queryFailure(error);}finally{limit.close();}
  },
  load(isCurrent){return load(null,isCurrent);},
  async loadProject(projectId,isCurrent){guard(isCurrent);return load(id(projectId),isCurrent);}
 });
}
