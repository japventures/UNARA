import {operationalSummaryRows} from './operational-summary.mjs';
// Presentation model. The caller supplies only its already-authorized workspace.
export const HOME_FIRMS=Object.freeze(['vision_accounts','legalkey','smartketing','northreach','umber','amplify']);
export const HOME_TABS=Object.freeze([['overview','Panorama General'],['tasks','Tareas del Equipo'],['gantt','Gantt UNARA']].map(Object.freeze));
export function calendarDate(value){
 if(typeof value!=='string'||!/^\d{4}-\d{2}-\d{2}$/.test(value))return null;
 const stamp=Date.parse(value+'T12:00:00Z');return Number.isFinite(stamp)&&new Date(stamp).toISOString().slice(0,10)===value?value:null;
}
const addDays=(day,n)=>new Date(Date.parse(day+'T12:00:00Z')+n*86400000).toISOString().slice(0,10),key=t=>t.task_kind==='operational'?t.key:t.id;
export function buildHomeSummary(data,{today,firmScope='all',allowedFirms=HOME_FIRMS,operationalTasks=[]}={}){
 if(!calendarDate(today))throw new TypeError('Falta la fecha del panorama general.');
 if(!['projects','services','stages','tasks'].every(k=>Array.isArray(data?.[k])))throw new TypeError('Falta la lectura del panorama general.');
 const available=allowedFirms?.includes?.('casa_norte')&&data.projects.some(p=>p.disposition==='retain')?[...HOME_FIRMS,'casa_norte']:HOME_FIRMS
 const allowed=new Set(Array.isArray(allowedFirms)?allowedFirms.filter(k=>available.includes(k)):[]),firms=available.filter(k=>allowed.has(k)&&(firmScope==='all'||firmScope===k)),firmSet=new Set(firms);
 const activeProjects=new Map(data.projects.filter(p=>p.status==='active').map(p=>[p.id,p])),operational=operationalSummaryRows(operationalTasks,{projectIds:new Set(activeProjects.keys()),allowedFirms:firms});
 const services=data.services.filter(s=>s.active===true&&firmSet.has(s.firm_key)&&activeProjects.has(s.project_id)&&(s.firm_key!=='casa_norte'||activeProjects.get(s.project_id).disposition==='retain')),projectIds=new Set([...services.map(s=>s.project_id),...operational.map(t=>t.project_id)]);
 for(const p of activeProjects.values())if(Array.isArray(p.firms)&&p.firms.some(k=>firmSet.has(k)))projectIds.add(p.id);
 // An unconfigured project is meaningful only inside the supplied authorized directory.
 if(firmScope==='all'&&firms.length)for(const p of activeProjects.values())if(!data.services.some(s=>s.project_id===p.id&&s.active===true)&&!operationalTasks.some(t=>t?.project_id===p.id))projectIds.add(p.id);
 const projects=[...activeProjects.values()].filter(p=>projectIds.has(p.id)),projectMap=new Map(projects.map(p=>[p.id,p])),serviceMap=new Map(services.map(s=>[s.id,s])),stages=data.stages.filter(g=>serviceMap.has(g.service_id)),stageMap=new Map(stages.map(g=>[g.id,g]));
 const serviceTasks=data.tasks.filter(t=>stageMap.has(t.stage_id)),tasks=[...serviceTasks,...operational],pending=tasks.filter(t=>!['completed','not_applicable'].includes(t.status)),taskTargets=new Map();
 for(const t of serviceTasks){const s=serviceMap.get(stageMap.get(t.stage_id)?.service_id);taskTargets.set(t.id,{taskKind:'service',taskId:t.id,key:'task:'+t.id,projectId:s.project_id,serviceId:s.id,firmKey:s.firm_key});}
 for(const t of operational)taskTargets.set(t.key,{taskKind:'operational',taskId:t.id,key:t.key,projectId:t.project_id,serviceId:null,firmKey:t.firm_key});
 const end=addDays(today,7),overdue=pending.filter(t=>t.dependency_blocked!==true&&calendarDate(t.due_on)&&t.due_on<today),upcoming=pending.filter(t=>t.dependency_blocked!==true&&calendarDate(t.due_on)&&t.due_on>=today&&t.due_on<end),target=t=>taskTargets.get(key(t));
 const lateProjects=new Set(overdue.map(t=>target(t).projectId)),teams=firms.map(firm=>{
  const serviceIds=new Set(services.filter(s=>s.firm_key===firm).map(s=>s.id)),inTeam=t=>target(t)?.firmKey===firm,rows=pending.filter(inTeam),late=overdue.filter(inTeam),teamProjects=new Set([...services.filter(s=>s.firm_key===firm).map(s=>s.project_id),...operational.filter(t=>t.firm_key===firm).map(t=>t.project_id)]);
  for(const p of projects)if(Array.isArray(p.firms)&&p.firms.includes(firm))teamProjects.add(p.id);
  return {key:firm,projects:teamProjects.size,services:serviceIds.size,total:tasks.filter(inTeam).filter(t=>t.status!=='not_applicable').length,pending:rows.length,overdue:late.length,lateProjects:new Set(late.map(t=>target(t).projectId)).size};
 });
 return {today,firms,projects,services,stages,tasks,serviceTasks,operationalTasks:operational,pending,overdue,upcoming,lateProjects:lateProjects.size,teams,projectMap,serviceMap,stageMap,taskTargets};
}
export function homeGanttModel(summary){
 const rows=[...summary.services.map(service=>({kind:'service',key:'service:'+service.id,service,project:summary.projectMap.get(service.project_id),start:calendarDate(service.start_on),end:calendarDate(service.end_on)})),...(summary.operationalTasks||[]).map(task=>({kind:'operational',key:task.key,task,project:summary.projectMap.get(task.project_id),start:calendarDate(task.starts_on),end:calendarDate(task.due_on)}))];
 const valid=rows.filter(r=>r.start&&r.end&&r.end>=r.start),start=valid.length?valid.map(r=>r.start).sort()[0]:null,end=valid.length?valid.map(r=>r.end).sort().at(-1):null,span=start&&end?Math.max(1,Date.parse(end+'T12:00:00Z')-Date.parse(start+'T12:00:00Z')+86400000):null;
 return {start,end,rows:rows.map(r=>{const dated=Boolean(start&&r.start&&r.end&&r.end>=r.start);return {...r,dated,left:dated?(Date.parse(r.start+'T12:00:00Z')-Date.parse(start+'T12:00:00Z'))/span*100:null,width:dated?(Date.parse(r.end+'T12:00:00Z')-Date.parse(r.start+'T12:00:00Z')+86400000)/span*100:null};})};
}
