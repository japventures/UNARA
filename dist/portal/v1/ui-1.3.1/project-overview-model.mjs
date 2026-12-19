import {demoCoordinator} from './demo-coordinator.mjs';
import {operationalSummaryRows} from './operational-summary.mjs';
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
export function projectOverviewModel({project,services=[],details=null,operationalTasks=[],allowedFirmKeys=null,nowDate=overviewToday()}={}){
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
    const item=Object.freeze({id:task.id,service_id:aggregate.id,firm_key:aggregate.firm_key,service_title:text(detail?.title)||FIRMS[aggregate.firm_key],stage_title:text(stage.title)||'Etapa',title:text(task.title),status:task.status,starts_on:day(task.starts_on)?task.starts_on:null,due_on:day(task.due_on)?task.due_on:null,assignee_label:text(task.assignee_label)||demoCoordinator(task,project.id,aggregate.id,aggregate.firm_key)||null,dependency_blocked:task.dependency_blocked===true,predecessor_id:typeof task.predecessor_id==='string'?task.predecessor_id:null,overdue:task.dependency_blocked!==true&&day(task.due_on)&&task.due_on<nowDate&&!['completed','not_applicable'].includes(task.status)});
    mapped.push(item);taskRows.push(item);
   }
  }
  serviceRows.push(Object.freeze({id:aggregate.id,project_id:project.id,firm_key:aggregate.firm_key,title:text(detail?.title)||FIRMS[aggregate.firm_key],total_tasks:aggregate.total_tasks,completed_tasks:aggregate.completed_tasks,overdue_count:aggregate.overdue_count,percent:aggregate.total_tasks?Math.round(aggregate.completed_tasks*100/aggregate.total_tasks):null,stage_count:aggregate.stage_count??null,completed_stage_count:aggregate.completed_stage_count??null,start_on:day(detail?.start_on)?detail.start_on:null,end_on:day(detail?.end_on)?detail.end_on:null,detail_available:Boolean(detail),tasks:Object.freeze(mapped)}));
 }
 const operational=operationalSummaryRows(operationalTasks,{projectId:project.id,allowedFirms:[...firms]}),independentRows=operational.map(task=>Object.freeze({id:task.id,key:task.key,task_kind:'operational',project_id:task.project_id,service_id:null,firm_key:task.firm_key,service_title:'Tarea independiente',stage_title:'Sin servicio',title:task.title,status:task.status,starts_on:task.starts_on,due_on:task.due_on,assignee_label:task.assignee_label,dependency_blocked:false,predecessor_id:null,overdue:day(task.due_on)&&task.due_on<nowDate&&task.status!=='completed'}));
 const total=serviceRows.reduce((n,s)=>n+s.total_tasks,0)+independentRows.length,complete=serviceRows.reduce((n,s)=>n+s.completed_tasks,0)+independentRows.filter(t=>t.status==='completed').length,overdue=serviceRows.reduce((n,s)=>n+s.overdue_count,0)+independentRows.filter(t=>t.overdue).length;
 return Object.freeze({project:Object.freeze({id:project.id,title:text(project.title)}),services:Object.freeze(serviceRows),tasks:Object.freeze([...taskRows,...independentRows]),operational_tasks:Object.freeze(independentRows),details_available:detailProvided||independentRows.length>0,service_details_available:detailProvided,nowDate,summary:Object.freeze({services:serviceRows.length,companies:new Set([...serviceRows.map(s=>s.firm_key),...independentRows.map(t=>t.firm_key)]).size,total_tasks:total,completed_tasks:complete,pending_tasks:total-complete,overdue_count:overdue,percent:total?Math.round(complete*100/total):null})});
}
/** Gantt rows remain within the validated Overview model. Incomplete windows
 * are represented as unprogrammed rows, never guessed from task dates,
 * month offsets, today's date or a neighboring service. */
const scheduleState=(start,end)=>start&&end?(start<=end?'scheduled':'invalid_order'):start||end?'partial':'unscheduled';
export function overviewGanttRows(model,{compact=false,includeUndated=false}={}){
 const candidates=[];
 for(const s of model.services){
  const serviceSchedule=scheduleState(s.start_on,s.end_on);
  if(includeUndated||serviceSchedule==='scheduled')candidates.push(Object.freeze({key:'service:'+s.id,service_id:s.id,firm_key:s.firm_key,service_title:s.title,title:s.title,kind:'service',start:s.start_on,end:s.end_on,schedule_state:serviceSchedule,percent:s.percent,assignee_label:null,status:null,dependency_blocked:false,detail_available:s.detail_available}));
  if(!compact)for(const t of s.tasks){
   const taskSchedule=scheduleState(t.starts_on,t.due_on);
   if(includeUndated||taskSchedule==='scheduled')candidates.push(Object.freeze({key:'task:'+t.id,service_id:s.id,firm_key:s.firm_key,service_title:s.title,stage_title:t.stage_title,title:t.title,kind:'task',start:t.starts_on,end:t.due_on,schedule_state:taskSchedule,percent:t.status==='completed'?100:t.status==='not_applicable'?null:0,assignee_label:t.assignee_label,status:t.status,dependency_blocked:t.dependency_blocked,overdue:t.overdue}));
  }
 }
 for(const task of model.operational_tasks||[]){
  const state=scheduleState(task.starts_on,task.due_on);
  if(includeUndated||state==='scheduled')candidates.push(Object.freeze({key:task.key,task_id:task.id,service_id:null,firm_key:task.firm_key,service_title:'Tarea independiente',stage_title:'Sin servicio',title:task.title,kind:'operational',start:task.starts_on,end:task.due_on,schedule_state:state,percent:task.status==='completed'?100:0,assignee_label:task.assignee_label,status:task.status,dependency_blocked:false,overdue:task.overdue}));
 }
 return Object.freeze(candidates);
}
export function overviewGanttAssignees(model){
 const labels=[...new Set(model.tasks.map(t=>t.assignee_label).filter(Boolean))].sort((a,b)=>a.localeCompare(b,'es'));
 return Object.freeze([{value:'all',label:'Todos los responsables'},...(model.tasks.some(t=>!t.assignee_label)?[{value:'unassigned',label:'Sin responsable'}]:[]),...labels.map(label=>({value:'label:'+label,label}))].map(Object.freeze));
}
/** Per-project filter state. A stale project or unavailable selection always
 * resets locally; only authorized model labels/IDs can become options. */
export function normalizeOverviewGanttView(model,raw=null){
 const source=raw?.projectId===model.project.id&&raw.gantt&&typeof raw.gantt==='object'?raw.gantt:{},serviceId=source.serviceId==='operational'&&model.operational_tasks?.length?'operational':model.services.some(s=>s.id===source.serviceId)?source.serviceId:'all';
 const assignee=overviewGanttAssignees(model).some(option=>option.value===source.assignee)?source.assignee:'all';
 return Object.freeze({projectId:model.project.id,gantt:Object.freeze({serviceId,from:day(source.from)?source.from:'',to:day(source.to)?source.to:'',assignee})});
}
/** Filters match complete date windows by inclusive overlap. Undated rows
 * remain visible unless an explicit calendar filter prevents comparison. */
export function filteredOverviewGantt(model,raw=null,{compact=false}={}){
 const view=compact?normalizeOverviewGanttView(model):normalizeOverviewGanttView(model,raw),f=view.gantt,invalidRange=Boolean(f.from&&f.to&&f.from>f.to);
 const base=overviewGanttRows(model,{compact,includeUndated:true}).filter(row=>(f.serviceId==='all'||row.service_id===f.serviceId||f.serviceId==='operational'&&row.kind==='operational')&&(f.assignee==='all'||['task','operational'].includes(row.kind)&&(f.assignee==='unassigned'?row.assignee_label===null:'label:'+row.assignee_label===f.assignee)));
 const hasDateFilter=Boolean(f.from||f.to),excludedUndated=hasDateFilter?base.filter(row=>row.schedule_state!=='scheduled').length:0;
 const visible=invalidRange?[]:base.filter(row=>!hasDateFilter||row.schedule_state==='scheduled'&&(!f.from||row.end>=f.from)&&(!f.to||row.start<=f.to));
 return Object.freeze({view,invalidRange,excludedUndated,rows:Object.freeze(visible),availableCount:base.length});
}
const DAY=86400000;
const dateMs=value=>Date.parse(value+'T00:00:00Z');
export function overviewGanttRange(rows,{from='',to=''}={}){
 const dated=rows.filter(row=>row.schedule_state==='scheduled');
 if(!dated.length)return null;
 const min=day(from)?dateMs(from):dated.reduce((n,row)=>Math.min(n,dateMs(row.start)),Infinity),max=day(to)?dateMs(to):dated.reduce((n,row)=>Math.max(n,dateMs(row.end)),-Infinity);
 if(!Number.isFinite(min)||!Number.isFinite(max)||min>max)return null;
 const days=Math.round((max-min)/DAY)+1;
 return Object.freeze({min,max,span:days*DAY,days,from:new Date(min).toISOString().slice(0,10),to:new Date(max).toISOString().slice(0,10)});
}
/** Clip the plan and the progress overlay separately, so a narrowed calendar
 * window never changes the completion percentage or stretches its fill. */
export function overviewGanttGeometry(row,range){
 if(row.schedule_state!=='scheduled'||!range)return null;
 const start=dateMs(row.start),end=dateMs(row.end)+DAY,clipStart=Math.max(start,range.min),clipEnd=Math.min(end,range.max+DAY);
 if(clipEnd<=clipStart)return null;
 const x=(clipStart-range.min)*1000/range.span,width=(clipEnd-clipStart)*1000/range.span;
 const completedEnd=row.percent===null?start:start+(end-start)*Math.max(0,Math.min(100,row.percent))/100;
 const completeWidth=Math.max(0,Math.min(completedEnd,clipEnd)-clipStart)*1000/range.span;
 return Object.freeze({x,width,completeWidth});
}
