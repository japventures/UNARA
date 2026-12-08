// Presentation model. The caller supplies only its already-authorized workspace.
export const HOME_FIRMS=Object.freeze(['vision_accounts','legalkey','smartketing','northreach','umber','amplify']);
export const HOME_TABS=Object.freeze([['overview','Panorama General'],['tasks','Tareas del Equipo'],['gantt','Gantt UNARA']].map(Object.freeze));
export function calendarDate(value){
 if(typeof value!=='string'||!/^\d{4}-\d{2}-\d{2}$/.test(value))return null;
 const stamp=Date.parse(value+'T12:00:00Z');return Number.isFinite(stamp)&&new Date(stamp).toISOString().slice(0,10)===value?value:null;
}
const addDays=(day,n)=>new Date(Date.parse(day+'T12:00:00Z')+n*86400000).toISOString().slice(0,10);
export function buildHomeSummary(data,{today,firmScope='all',allowedFirms=HOME_FIRMS}={}){
 if(!calendarDate(today))throw new TypeError('Falta la fecha del panorama general.');
 if(!['projects','services','stages','tasks'].every(key=>Array.isArray(data?.[key])))throw new TypeError('Falta la lectura del panorama general.');
 const allowed=new Set(Array.isArray(allowedFirms)?allowedFirms.filter(key=>HOME_FIRMS.includes(key)):[]);
 const firms=HOME_FIRMS.filter(key=>allowed.has(key)&&(firmScope==='all'||firmScope===key)),firmSet=new Set(firms);
 const activeProjects=new Map(data.projects.filter(p=>p.status==='active').map(p=>[p.id,p]));
 const services=data.services.filter(s=>s.active===true&&firmSet.has(s.firm_key)&&activeProjects.has(s.project_id));
 const projectIds=new Set(services.map(s=>s.project_id));
 // Unconfigured projects are meaningful to the global authorized directory.
 // A project linked only to an excluded company must never leak into its summary.
 if(firmScope==='all'&&firms.length)for(const p of activeProjects.values()){
  if(!data.services.some(s=>s.project_id===p.id&&s.active===true))projectIds.add(p.id);
 }
 const projects=[...activeProjects.values()].filter(p=>projectIds.has(p.id)),projectMap=new Map(projects.map(p=>[p.id,p]));
 const serviceMap=new Map(services.map(s=>[s.id,s])),stages=data.stages.filter(g=>serviceMap.has(g.service_id)),stageMap=new Map(stages.map(g=>[g.id,g]));
 const tasks=data.tasks.filter(t=>stageMap.has(t.stage_id)),pending=tasks.filter(t=>!['completed','not_applicable'].includes(t.status)),taskTargets=new Map();
 for(const t of tasks){const s=serviceMap.get(stageMap.get(t.stage_id)?.service_id);taskTargets.set(t.id,{projectId:s.project_id,serviceId:s.id,firmKey:s.firm_key});}
 const end=addDays(today,7),overdue=pending.filter(t=>t.dependency_blocked!==true&&calendarDate(t.due_on)&&t.due_on<today),upcoming=pending.filter(t=>t.dependency_blocked!==true&&calendarDate(t.due_on)&&t.due_on>=today&&t.due_on<end);
 const lateProjects=new Set(overdue.map(t=>taskTargets.get(t.id).projectId));
 const teams=firms.map(key=>{
  const serviceIds=new Set(services.filter(s=>s.firm_key===key).map(s=>s.id)),inTeam=t=>serviceIds.has(taskTargets.get(t.id)?.serviceId),rows=pending.filter(inTeam),late=overdue.filter(inTeam);
  return {key,projects:new Set(services.filter(s=>s.firm_key===key).map(s=>s.project_id)).size,services:serviceIds.size,total:tasks.filter(inTeam).filter(t=>t.status!=='not_applicable').length,pending:rows.length,overdue:late.length,lateProjects:new Set(late.map(t=>taskTargets.get(t.id).projectId)).size};
 });
 return {today,firms,projects,services,stages,tasks,pending,overdue,upcoming,lateProjects:lateProjects.size,teams,projectMap,serviceMap,stageMap,taskTargets};
}
export function homeGanttModel(summary){
 const rows=summary.services.map(service=>({service,project:summary.projectMap.get(service.project_id),start:calendarDate(service.start_on),end:calendarDate(service.end_on)}));
 const valid=rows.filter(row=>row.start&&row.end&&row.end>=row.start),start=valid.length?valid.map(row=>row.start).sort()[0]:null,end=valid.length?valid.map(row=>row.end).sort().at(-1):null;
 const span=start&&end?Math.max(1,Date.parse(end+'T12:00:00Z')-Date.parse(start+'T12:00:00Z')+86400000):null;
 return {start,end,rows:rows.map(row=>{const dated=Boolean(start&&row.start&&row.end&&row.end>=row.start);return {...row,dated,left:dated?(Date.parse(row.start+'T12:00:00Z')-Date.parse(start+'T12:00:00Z'))/span*100:null,width:dated?(Date.parse(row.end+'T12:00:00Z')-Date.parse(row.start+'T12:00:00Z')+86400000)/span*100:null};})};
}
