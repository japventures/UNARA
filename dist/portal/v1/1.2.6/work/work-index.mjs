import {FIRMS,STATUSES} from './model.mjs';

const DAY=86400000;
const DUE=['all','overdue','today','next7','no_date'];
const fail=message=>Object.assign(new Error(message),{code:'work_validation'});
const freeze=value=>{if(value&&typeof value==='object'&&!Object.isFrozen(value)){Object.values(value).forEach(freeze);Object.freeze(value);}return value;};
const list=(data,key)=>{if(data[key]==null)return [];if(!Array.isArray(data[key]))throw fail('La colección '+key+' no está disponible.');return data[key];};
const mapById=rows=>new Map(rows.filter(row=>row&&typeof row.id==='string'&&row.id).map(row=>[row.id,row]));
const name=(value,fallback)=>typeof value==='string'&&value.trim()?value:fallback;
const owner=value=>typeof value==='string'&&value.trim()?value.trim():null;
function calendar(value){
 if(typeof value!=='string'||!/^\d{4}-\d{2}-\d{2}$/.test(value))throw fail('Selecciona una fecha de calendario válida.');
 const stamp=Date.parse(value+'T00:00:00Z');
 if(!Number.isFinite(stamp)||new Date(stamp).toISOString().slice(0,10)!==value)throw fail('Selecciona una fecha de calendario válida.');
 return value;
}
function dueValue(value){
 if(value==null||typeof value==='string'&&!value.trim())return {date:null,stamp:null,invalid:false};
 if(typeof value!=='string')return {date:null,stamp:null,invalid:true};
 try{const date=calendar(value.trim());return {date,stamp:Date.parse(date+'T00:00:00Z'),invalid:false};}
 catch{return {date:null,stamp:null,invalid:true};}
}
const search=value=>String(value??'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLocaleLowerCase('es');
function normalizedFilters(input={}){
 if(!input||typeof input!=='object'||Array.isArray(input))throw fail('Selecciona filtros de trabajo válidos.');
 const text=(key,fallback='all')=>typeof input[key]==='string'&&input[key].trim()?input[key].trim():fallback;
 const due=text('due');if(!DUE.includes(due))throw fail('Selecciona un filtro de fechas válido.');
 return {firm:text('firm'),projectId:text('projectId'),clientId:text('clientId'),assignee:text('assignee'),status:text('status').toLowerCase(),due,query:typeof input.query==='string'?input.query.trim():'',includeArchived:input.includeArchived===true};
}
function summary(rows){
 const applicable=rows.filter(row=>row.validStatus&&row.status!=='not_applicable').length;
 const completed=rows.filter(row=>row.status==='completed').length;
 return {
  total:rows.length,applicable,completed,notApplicable:rows.filter(row=>row.status==='not_applicable').length,
  open:rows.filter(row=>row.isOpen).length,overdue:rows.filter(row=>row.isOverdue).length,
  blocked:rows.filter(row=>row.status==='blocked').length,
  unassigned:rows.filter(row=>row.isOpen&&row.isUnassigned).length,
  noDate:rows.filter(row=>row.isOpen&&row.hasNoDate).length,
  percent:applicable?Math.round(completed*100/applicable):null,
  completionRatio:applicable?completed/applicable:null
 };
}
function groupsFor(rows,keyFor,labelFor){
 const groups=new Map();
 for(const row of rows){const key=keyFor(row);if(!groups.has(key))groups.set(key,{label:labelFor(row),rows:[]});groups.get(key).rows.push(row);}
 return [...groups].map(([key,value])=>({id:key,key,label:value.label,...summary(value.rows)}))
  .sort((a,b)=>a.label.localeCompare(b.label,'es')||String(a.key??'').localeCompare(String(b.key??'')));
}
const taskOrder=(a,b)=>{
 if(Boolean(a.dueDate)!==Boolean(b.dueDate))return a.dueDate?-1:1;
 const date=(a.dueDate??'').localeCompare(b.dueDate??'');if(date)return date;
 const aPos=Number.isFinite(a.position)?a.position:Number.MAX_SAFE_INTEGER,bPos=Number.isFinite(b.position)?b.position:Number.MAX_SAFE_INTEGER;
 return aPos-bPos||String(a.id??'').localeCompare(String(b.id??''));
};
function optionsFor({projects,services,clients,rows,includeArchived,sourceClientsAvailable}){
 const eligibleProjects=projects.filter(project=>includeArchived||project.status!=='archived'),ids=new Set(eligibleProjects.map(project=>project.id));
 const firms=new Map(services.filter(service=>ids.has(service.project_id)&&(includeArchived||service.active!==false)&&typeof service.firm_key==='string').map(service=>[service.firm_key,FIRMS[service.firm_key]||service.firm_key]));
 const assignees=[...new Set(rows.map(row=>row.assigneeLabel).filter(Boolean))].sort((a,b)=>a.localeCompare(b,'es'));
 return {
  firms:[{value:'all',label:'Todas las empresas'},...[...firms].sort((a,b)=>a[1].localeCompare(b[1],'es')).map(([value,label])=>({value,label}))],
  projects:[{value:'all',label:'Todos los proyectos'},...eligibleProjects.map(project=>({value:project.id,label:name(project.title,'Proyecto sin título')})).sort((a,b)=>a.label.localeCompare(b.label,'es')||a.value.localeCompare(b.value))],
  clients:[{value:'all',label:'Todos los clientes'},...(sourceClientsAvailable?[{value:'unlinked',label:'Sin cliente vinculado'},...clients.map(client=>({value:client.id,label:name(client.display_name,'Cliente sin nombre')})).sort((a,b)=>a.label.localeCompare(b.label,'es')||a.value.localeCompare(b.value))]:[])],
  assignees:[{value:'all',label:'Todos los responsables'},{value:'unassigned',label:'Sin responsable'},...assignees.map(value=>({value,label:value}))],
  statuses:[{value:'all',label:'Todos los estados'},{value:'open',label:'Pendientes'},...Object.entries(STATUSES).map(([value,label])=>({value,label}))],
  due:[{value:'all',label:'Todas las fechas'},{value:'overdue',label:'Vencidas pendientes'},{value:'today',label:'Con fecha hoy'},{value:'next7',label:'Hoy y próximos 6 días'},{value:'no_date',label:'Sin fecha'}]
 };
}

/** One already-authorized snapshot. This read model grants no scope or access. */
export function buildWorkIndex(data,{filters={},asOf}={}){
 if(!data||typeof data!=='object'||Array.isArray(data))throw fail('Falta la lectura de trabajo.');
 const day=calendar(asOf),stamp=Date.parse(day+'T00:00:00Z'),chosen=normalizedFilters(filters);
 const rawTasks=list(data,'tasks'),stages=list(data,'stages'),services=list(data,'services'),projects=list(data,'projects');
 const clients=list(data,'clients'),links=list(data,'clientProjects');
 const stageMap=mapById(stages),serviceMap=mapById(services),projectMap=mapById(projects),clientMap=mapById(clients);
 const sourceClientsAvailable=Array.isArray(data.clients)&&Array.isArray(data.clientProjects);
 const linksByProject=new Map();
 for(const link of links){
  if(!link||typeof link.project_id!=='string'||typeof link.client_id!=='string')continue;
  if(!linksByProject.has(link.project_id))linksByProject.set(link.project_id,new Set());
  linksByProject.get(link.project_id).add(link.client_id);
 }
 const orphans={missingStage:0,missingService:0,missingProject:0,total:0},joined=[];
 for(const task of rawTasks){
  const stage=stageMap.get(task?.stage_id);if(!stage){orphans.missingStage++;continue;}
  const service=serviceMap.get(stage.service_id);if(!service){orphans.missingService++;continue;}
  const project=projectMap.get(service.project_id);if(!project){orphans.missingProject++;continue;}
  const primary=linksByProject.get(project.id),client=primary?.size===1?clientMap.get([...primary][0])??null:null;
  const clientLinkStatus=!sourceClientsAvailable?'unavailable':!primary?.size?'unlinked':primary.size!==1?'ambiguous':client?'linked':'client_missing';
  const due=dueValue(task.due_on),assigneeLabel=owner(task.assignee_label),validStatus=Object.hasOwn(STATUSES,task.status);
  const isOpen=validStatus&&!['completed','not_applicable'].includes(task.status);
  const firmKey=typeof service.firm_key==='string'?service.firm_key:null;
  joined.push({...structuredClone(task),stage:structuredClone(stage),service:structuredClone(service),project:structuredClone(project),
   client:client?{id:client.id,display_name:client.display_name,kind:client.kind??null,status:client.status??null}:null,
   clientLinkStatus,firmKey,firmName:FIRMS[firmKey]||firmKey||'Empresa sin definir',
   archived:project.status==='archived',inactiveService:service.active===false,
   assigneeLabel,dueDate:due.date,invalidDueDate:due.invalid,validStatus,isOpen,
   isUnassigned:assigneeLabel===null,hasNoDate:due.date===null&&!due.invalid,
   isOverdue:isOpen&&due.date!==null&&due.date<day,
   isDueToday:due.date===day,isDueNext7:due.stamp!==null&&due.stamp>=stamp&&due.stamp<stamp+7*DAY
  });
 }
 orphans.total=orphans.missingStage+orphans.missingService+orphans.missingProject;
 const active=joined.filter(row=>!row.archived&&!row.inactiveService),eligible=chosen.includeArchived?joined:active;
 const tokens=search(chosen.query).split(/\s+/).filter(Boolean);
 const rows=eligible.filter(row=>{
  if(chosen.firm!=='all'&&row.firmKey!==chosen.firm)return false;
  if(chosen.projectId!=='all'&&row.project.id!==chosen.projectId)return false;
  if(chosen.clientId!=='all'&&(chosen.clientId==='unlinked'?row.clientLinkStatus!=='unlinked':row.client?.id!==chosen.clientId))return false;
  if(chosen.assignee!=='all'&&(chosen.assignee==='unassigned'?!row.isUnassigned:row.assigneeLabel!==chosen.assignee))return false;
  if(chosen.status!=='all'&&(chosen.status==='open'?!row.isOpen:row.status!==chosen.status))return false;
  if(chosen.due==='overdue'&&!row.isOverdue||chosen.due==='today'&&!row.isDueToday||chosen.due==='next7'&&!row.isDueNext7||chosen.due==='no_date'&&!row.hasNoDate)return false;
  const haystack=search([row.title,row.stage.title,row.service.title,row.project.title,row.client?.display_name,row.firmName,row.assigneeLabel].filter(Boolean).join(' '));
  return tokens.every(token=>haystack.includes(token));
 }).sort(taskOrder);
 const metrics=summary(rows);
 const options=optionsFor({projects,services,clients,rows:eligible,includeArchived:chosen.includeArchived,sourceClientsAvailable});
 return freeze({
  asOf:day,filters:chosen,rows,options,metrics,
  groups:{
   firm:groupsFor(rows,row=>row.firmKey,row=>row.firmName),
   project:groupsFor(rows,row=>row.project.id,row=>name(row.project.title,'Proyecto sin título')),
   assignee:groupsFor(rows,row=>row.assigneeLabel,row=>row.assigneeLabel??'Sin responsable')
  },
  counts:{sourceTasks:rawTasks.length,joined:joined.length,active:active.length,eligible:eligible.length,
   archivedExcluded:chosen.includeArchived?0:joined.length-active.length,filtered:rows.length,orphans,
   invalidDueDates:eligible.filter(row=>row.invalidDueDate).length,invalidStatuses:eligible.filter(row=>!row.validStatus).length,
   ambiguousClientProjects:[...linksByProject].filter(([,ids])=>ids.size>1).length,clientDirectoryAvailable:sourceClientsAvailable}
 });
}

/** Normalizes only these three fields. The ordinary controller owns expected revision and persistence. */
export function validateWorkTaskPatch(task,patch){
 if(!task||typeof task!=='object'||typeof task.id!=='string'||!task.id.trim())throw fail('Selecciona una tarea existente.');
 if(!patch||typeof patch!=='object'||Array.isArray(patch)||Object.keys(patch).some(key=>!['status','due_on','assignee_label'].includes(key)))throw fail('Sólo puedes actualizar estado, fecha objetivo y responsable.');
 const result={};
 if(Object.hasOwn(patch,'status')){
  if(typeof patch.status!=='string')throw fail('Selecciona un estado válido.');
  const status=patch.status.trim().toLowerCase();
  if(!Object.hasOwn(STATUSES,status))throw fail('Selecciona un estado válido.');
  result.status=status;
 }
 if(Object.hasOwn(patch,'due_on')){
  if(patch.due_on===null||typeof patch.due_on==='string'&&!patch.due_on.trim())result.due_on=null;
  else result.due_on=calendar(typeof patch.due_on==='string'?patch.due_on.trim():patch.due_on);
 }
 if(Object.hasOwn(patch,'assignee_label')){
  const value=patch.assignee_label;
  if(value!==null&&typeof value!=='string')throw fail('Escribe un responsable válido.');
  const label=value===null?null:value.trim();
  if(label&&label.length>240)throw fail('El responsable debe tener hasta 240 caracteres.');
  result.assignee_label=label||null;
 }
 return freeze(result);
}
