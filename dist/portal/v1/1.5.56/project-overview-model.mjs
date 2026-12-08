import {FIRMS,STATUSES} from '../1.5.43/model.mjs';

const rows=v=>Array.isArray(v)?v:[];
const text=v=>typeof v==='string'?v.trim():'';
const count=v=>Number.isSafeInteger(v)&&v>=0;
const allowedFirm=v=>Object.hasOwn(FIRMS,v)&&v!=='casa_norte';
const day=v=>typeof v==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(v)&&Number.isFinite(Date.parse(v+'T00:00:00Z'))&&new Date(v+'T00:00:00Z').toISOString().slice(0,10)===v;
const position=(a,b)=>(Number.isFinite(a.position)?a.position:0)-(Number.isFinite(b.position)?b.position:0)||String(a.id).localeCompare(String(b.id));
function validAggregate(v,pid){
 return v&&typeof v.id==='string'&&v.id&&v.project_id===pid&&allowedFirm(v.firm_key)&&count(v.total_tasks)&&count(v.completed_tasks)&&v.completed_tasks<=v.total_tasks&&count(v.overdue_count)&&v.overdue_count<=v.total_tasks-v.completed_tasks&&(v.total_tasks===0?v.percent===null:Number.isSafeInteger(v.percent)&&v.percent>=0&&v.percent<=100)&&(v.stage_count==null&&v.completed_stage_count==null||count(v.stage_count)&&count(v.completed_stage_count)&&v.completed_stage_count<=v.stage_count);
}
export function overviewToday(){
 const parts=new Intl.DateTimeFormat('en-US',{timeZone:'America/Mexico_City',year:'numeric',month:'2-digit',day:'2-digit'}).formatToParts(new Date());
 const value=key=>parts.find(part=>part.type===key).value;
 return value('year')+'-'+value('month')+'-'+value('day');
}
/** Only correlates already-authorized data. It performs no request and emits
 * selected fields, never raw clients, contacts, documents, or financial data. */
export function projectOverviewModel({project,services=[],details=null,allowedFirmKeys=null,nowDate=overviewToday()}={}){
 if(!project||typeof project.id!=='string'||!project.id||!text(project.title)||!Array.isArray(services)||!day(nowDate))throw new TypeError('No se pudo confirmar el resumen del proyecto.');
 const firms=new Set((Array.isArray(allowedFirmKeys)?allowedFirmKeys:Object.keys(FIRMS)).filter(allowedFirm));
 const available=services.filter(v=>firms.has(v?.firm_key));
 if(available.some(v=>!validAggregate(v,project.id))||new Set(available.map(v=>v.id)).size!==available.length)throw new TypeError('No se pudo confirmar el avance de los servicios.');
 const detailProvided=details!==null;
 if(detailProvided&&(!details||!Array.isArray(details.services)||!Array.isArray(details.stages)||!Array.isArray(details.tasks)))throw new TypeError('No se pudieron confirmar las tareas del proyecto.');
 const source=detailProvided?details:{services:[],stages:[],tasks:[]},serviceIds=new Set(available.map(v=>v.id)),serviceDetails=new Map();
 for(const s of rows(source.services)){
  if(!serviceIds.has(s?.id))continue;
  const expected=available.find(v=>v.id===s.id);
  if(s.project_id!==project.id||s.firm_key!==expected.firm_key||serviceDetails.has(s.id))throw new TypeError('El detalle no coincide con el servicio autorizado.');
  serviceDetails.set(s.id,s);
 }
 const taskRows=[],serviceRows=[],stageIds=new Set(),taskIds=new Set();
 for(const aggregate of available){
  const detail=serviceDetails.get(aggregate.id),stages=rows(source.stages).filter(s=>s?.service_id===aggregate.id).sort(position),mapped=[];
  for(const stage of stages){
   if(typeof stage.id!=='string'||!stage.id||stageIds.has(stage.id))throw new TypeError('No se pudieron confirmar las etapas del proyecto.');
   stageIds.add(stage.id);
   for(const task of rows(source.tasks).filter(t=>t?.stage_id===stage.id).sort(position)){
    if(typeof task.id!=='string'||!task.id||taskIds.has(task.id)||!Object.hasOwn(STATUSES,task.status)||!text(task.title))throw new TypeError('No se pudieron confirmar las tareas del proyecto.');
    taskIds.add(task.id);
    const item=Object.freeze({id:task.id,service_id:aggregate.id,firm_key:aggregate.firm_key,service_title:text(detail?.title)||FIRMS[aggregate.firm_key],stage_title:text(stage.title)||'Etapa',title:text(task.title),status:task.status,starts_on:day(task.starts_on)?task.starts_on:null,due_on:day(task.due_on)?task.due_on:null,assignee_label:text(task.assignee_label)||null,dependency_blocked:task.dependency_blocked===true,predecessor_id:typeof task.predecessor_id==='string'?task.predecessor_id:null,overdue:task.dependency_blocked!==true&&day(task.due_on)&&task.due_on<nowDate&&!['completed','not_applicable'].includes(task.status)});
    mapped.push(item);taskRows.push(item);
   }
  }
  serviceRows.push(Object.freeze({id:aggregate.id,project_id:project.id,firm_key:aggregate.firm_key,title:text(detail?.title)||FIRMS[aggregate.firm_key],total_tasks:aggregate.total_tasks,completed_tasks:aggregate.completed_tasks,overdue_count:aggregate.overdue_count,percent:aggregate.percent,stage_count:aggregate.stage_count??null,completed_stage_count:aggregate.completed_stage_count??null,start_on:day(detail?.start_on)?detail.start_on:null,end_on:day(detail?.end_on)?detail.end_on:null,detail_available:Boolean(detail),tasks:Object.freeze(mapped)}));
 }
 const total=serviceRows.reduce((n,s)=>n+s.total_tasks,0),complete=serviceRows.reduce((n,s)=>n+s.completed_tasks,0),overdue=serviceRows.reduce((n,s)=>n+s.overdue_count,0);
 return Object.freeze({project:Object.freeze({id:project.id,title:text(project.title)}),services:Object.freeze(serviceRows),tasks:Object.freeze(taskRows),details_available:detailProvided,nowDate,summary:Object.freeze({services:serviceRows.length,companies:new Set(serviceRows.map(s=>s.firm_key)).size,total_tasks:total,completed_tasks:complete,pending_tasks:total-complete,overdue_count:overdue,percent:total?Math.round(complete*100/total):null})});
}
export function overviewGanttRows(model){
 const candidates=[];
 for(const s of model.services){
  if(s.start_on&&s.end_on&&s.end_on>=s.start_on)candidates.push(Object.freeze({key:'service:'+s.id,firm_key:s.firm_key,title:s.title,kind:'service',start:s.start_on,end:s.end_on,percent:s.percent}));
  for(const t of s.tasks)if(t.starts_on&&t.due_on&&t.due_on>=t.starts_on)candidates.push(Object.freeze({key:'task:'+t.id,firm_key:s.firm_key,title:t.title,kind:'task',start:t.starts_on,end:t.due_on,percent:t.status==='completed'?100:t.status==='not_applicable'?null:0}));
 }
 return Object.freeze(candidates);
}
