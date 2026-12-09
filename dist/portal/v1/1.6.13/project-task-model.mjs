/** Pure presentation model. Service/group/stage headers are never task rows. */
export const PROJECT_TASK_STATUSES=Object.freeze({pending:'Por iniciar',in_progress:'En curso',blocked:'Bloqueada',completed:'Completada',not_applicable:'No aplica'});
export const PROJECT_TASK_FIRMS=Object.freeze({vision_accounts:'VA',legalkey:'LK',northreach:'NR',amplify:'Amplify',smartketing:'Smartketing',umber:'Umber'});
const arr=value=>Array.isArray(value)?value:[];
const str=value=>typeof value==='string'?value:'';
export const projectTaskKey=(domain,task)=>domain==='operational'?'operational:'+task.firm_key+':'+task.id:'service:'+task.id;
export function projectTaskCounts(rows){const result={total:0,active:0,completed:0,notApplicable:0,closed:0};for(const row of rows){result.total++;if(row.task.status==='completed')result.completed++;else if(row.task.status==='not_applicable')result.notApplicable++;else result.active++;}result.closed=result.completed+result.notApplicable;return result;}
export function projectTaskPhase(task,today){
 if(task.status==='completed')return {key:'completed',label:'Completada'};
 if(task.status==='not_applicable')return {key:'not_applicable',label:'No aplica'};
 if(task.dependency_blocked===true)return {key:'waiting',label:'En espera de la tarea anterior'};
 if(task.status==='blocked')return {key:'blocked',label:'Bloqueada'};
 if(/^\d{4}-\d{2}-\d{2}$/.test(today||'')&&task.due_on&&task.due_on<today)return {key:'late',label:'Atrasada'};
 return task.status==='in_progress'?{key:'progress',label:'En curso'}:{key:'pending',label:'Por iniciar'};
}
/** A dirty status draft retains its original CAS revision and base status. */
export function reconcileProjectStatusDraft(task,saved){
 const fresh=()=>({revision:task.revision,status:task.status,baseStatus:task.status});
 if(!saved||!Number.isSafeInteger(saved.revision)||!Object.hasOwn(PROJECT_TASK_STATUSES,saved.status))return {draft:fresh(),stale:false};
 const baseStatus=Object.hasOwn(PROJECT_TASK_STATUSES,saved.baseStatus)?saved.baseStatus:saved.revision===task.revision?task.status:null;
 const dirty=baseStatus===null||saved.status!==baseStatus;
 if(saved.revision!==task.revision&&!dirty)return {draft:fresh(),stale:false};
 const draft={revision:saved.revision,status:saved.status,baseStatus};
 return {draft,stale:saved.revision!==task.revision||baseStatus===null||baseStatus!==task.status};
}
export function groupProjectTaskRows(rows){
 const map=new Map();for(const row of rows){
  const key=row.domain==='service'?'service:'+row.service.id:'independent';
  if(!map.has(key))map.set(key,{key,domain:row.domain,service:row.service||null,label:row.domain==='service'?row.service.title||'Servicio':'Independientes',origin:row.origin,rows:[],stages:[]});
  const group=map.get(key);group.rows.push(row);
  if(row.domain==='service'){let stage=group.stages.find(value=>value.id===row.stage.id);if(!stage){stage={id:row.stage.id,key:key+':stage:'+row.stage.id,title:row.stage.title||'Etapa',position:Number(row.stage.position)||0,rows:[]};group.stages.push(stage);}stage.rows.push(row);}
 }
 const groups=[...map.values()];for(const group of groups){group.counts=projectTaskCounts(group.rows);group.stages.sort((a,b)=>a.position-b.position||a.title.localeCompare(b.title,'es'));}
 return groups.sort((a,b)=>a.domain!==b.domain?a.domain==='service'?-1:1:(Number(a.service?.position)||0)-(Number(b.service?.position)||0)||a.label.localeCompare(b.label,'es'));
}
export function buildProjectTaskModel({project,services=[],stages=[],tasks=[],operationalTasks=[],firmKey=null,allowedFirmKeys=null,nowDate}={}){
 if(!str(project?.id))return {rows:[],groups:[],counts:projectTaskCounts([])};
 const permitted=firm=>Object.hasOwn(PROJECT_TASK_FIRMS,firm)&&(firmKey===null||firmKey===firm)&&(!Array.isArray(allowedFirmKeys)||allowedFirmKeys.includes(firm));
 const servicesById=new Map(arr(services).filter(value=>value?.project_id===project.id&&value.active===true&&permitted(value.firm_key)).map(value=>[value.id,value]));
 const stagesById=new Map(arr(stages).filter(value=>servicesById.has(value?.service_id)).map(value=>[value.id,value]));
 const rows=[],seen=new Set();
 for(const task of arr(tasks)){
  const stage=stagesById.get(task?.stage_id),service=stage?servicesById.get(stage.service_id):null;
  if(!service||!str(task.id)||!Object.hasOwn(PROJECT_TASK_STATUSES,task.status)||task.project_id&&task.project_id!==project.id)continue;
  const key=projectTaskKey('service',task);if(seen.has(key))continue;seen.add(key);
  const code=str(service.code)||str(service.service_code)||str(service.title).split(/\s*[·|]\s*/)[0]||'Servicio';
  rows.push({key,domain:'service',task,service,stage,firmKey:service.firm_key,origin:PROJECT_TASK_FIRMS[service.firm_key]+' · '+code,phase:projectTaskPhase(task,nowDate)});
 }
 for(const task of arr(operationalTasks)){
  if(task?.task_kind!=='operational'||task.project_id!==project.id||task.optional!==false||!permitted(task.firm_key)||!str(task.id)||!Object.hasOwn(PROJECT_TASK_STATUSES,task.status)||task.status==='not_applicable')continue;
  const key=projectTaskKey('operational',task);if(seen.has(key))continue;seen.add(key);
  rows.push({key,domain:'operational',task,service:null,stage:null,firmKey:task.firm_key,origin:'Independiente',phase:projectTaskPhase(task,nowDate)});
 }
 rows.sort((a,b)=>(a.domain==='service'&&b.domain==='service'?(Number(a.service.position)||0)-(Number(b.service.position)||0)||(Number(a.stage.position)||0)-(Number(b.stage.position)||0)||(Number(a.task.position)||0)-(Number(b.task.position)||0):0)||str(a.task.due_on||'9999-12-31').localeCompare(str(b.task.due_on||'9999-12-31'))||str(a.task.title).localeCompare(str(b.task.title),'es'));
 return {rows,groups:groupProjectTaskRows(rows),counts:projectTaskCounts(rows)};
}
