/** Presentation projection of already-authorized operational tasks. No reader,
 * service/stage synthesis, permission change, or client/contact lookup. */
export const OPERATIONAL_FIRMS=Object.freeze(['vision_accounts','legalkey','smartketing','northreach','umber','amplify']);
export const operationalTaskKey=id=>'operational:'+id;
const statuses=new Set(['pending','in_progress','blocked','completed']);
const text=v=>typeof v==='string'&&v.trim()&&!/[\u0000-\u001f\u007f]/.test(v);
export function operationalDate(v){
 if(typeof v!=='string'||!/^\d{4}-\d{2}-\d{2}$/.test(v))return null;
 const n=Date.parse(v+'T12:00:00Z');return Number.isFinite(n)&&new Date(n).toISOString().slice(0,10)===v?v:null;
}
export function operationalSummaryRows(source=[],{projectIds=null,projectId=null,allowedFirms=OPERATIONAL_FIRMS}={}){
 if(!Array.isArray(source))throw TypeError('No se pudieron confirmar las tareas independientes.');
 const firms=new Set((Array.isArray(allowedFirms)?allowedFirms:[]).filter(f=>OPERATIONAL_FIRMS.includes(f))),projects=projectIds instanceof Set?projectIds:null,seen=new Set(),out=[];
 for(const row of source){
  // Reject an out-of-scope row before reading labels, dates or assignment.
  if(!row||!firms.has(row.firm_key)||(projectId!==null&&row.project_id!==projectId)||(projects&&!projects.has(row.project_id)))continue;
  if(row.task_kind!=='operational'||!text(row.id)||!text(row.project_id)||!text(row.title)||!statuses.has(row.status)||!Number.isSafeInteger(row.revision)||row.revision<1||seen.has(row.id))throw TypeError('No se pudieron confirmar las tareas independientes.');
  const start=row.starts_on==null?null:operationalDate(row.starts_on),due=row.due_on==null?null:operationalDate(row.due_on);
  if(row.starts_on!=null&&!start||row.due_on!=null&&!due||start&&due&&start>due||row.optional!==false)throw TypeError('Revisa las fechas y el tipo de la tarea independiente.');
  const label=row.assignment?.label;
  if(label!=null&&(typeof label!=='string'||/[\u0000-\u001f\u007f]/.test(label)))throw TypeError('No se pudo confirmar el responsable de la tarea.');
  seen.add(row.id);out.push(Object.freeze({id:row.id,key:operationalTaskKey(row.id),task_kind:'operational',source:'operational',project_id:row.project_id,firm_key:row.firm_key,title:row.title.trim(),status:row.status,starts_on:start,due_on:due,assignee_label:typeof label==='string'&&label.trim()?label.trim():null,optional:false,revision:row.revision,dependency_blocked:false,predecessor_id:null}));
 }
 return Object.freeze(out);
}
export function operationalProgress(tasks=[]){const total=tasks.length,completed=tasks.filter(t=>t.status==='completed').length;return Object.freeze({total,completed,percent:total?Math.round(completed*100/total):null});}
