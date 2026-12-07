export const FIRMS = Object.freeze({
  vision_accounts: 'Vision Accounts', legalkey: 'LegalKey', northreach: 'Northreach',
  amplify: 'Amplify', umber: 'UMBER', smartketing: 'Smartketing', casa_norte: 'Casa Norte'
});
export const STATUSES = Object.freeze({pending:'En espera',in_progress:'En proceso',blocked:'Bloqueada',completed:'Completada',not_applicable:'No aplica'});
export function title(value, max=200) {
  const result=typeof value==='string'?value.trim():'';
  if(!result || result.length>max) throw new Error('Escribe un título válido.');
  return result;
}
export function progress(tasks) {
  const applicable=tasks.filter(t=>t.status!=='not_applicable');
  const completed=applicable.filter(t=>t.status==='completed').length;
  return {completed,total:applicable.length,percent:applicable.length?Math.round(completed*100/applicable.length):null};
}
export function serviceTasks(data, serviceId) {
  const stages=new Set(data.stages.filter(s=>s.service_id===serviceId).map(s=>s.id));
  return data.tasks.filter(t=>stages.has(t.stage_id));
}
export function projectTasks(data, projectId) {
  const serviceIds=new Set(data.services.filter(s=>s.project_id===projectId&&s.active).map(s=>s.id));
  const stages=new Set(data.stages.filter(s=>serviceIds.has(s.service_id)).map(s=>s.id));
  return data.tasks.filter(t=>stages.has(t.stage_id));
}
export function nextTask(tasks) {
  return tasks.filter(t=>t.dependency_blocked!==true&&!['completed','not_applicable'].includes(t.status))
    .sort((a,b)=>(a.due_on||'9999-12-31').localeCompare(b.due_on||'9999-12-31')||a.position-b.position)[0]||null;
}
export function checkService(project, services, firmKey) {
  if(!Object.hasOwn(FIRMS,firmKey)) throw new Error('Selecciona una empresa.');
  if(services.some(s=>s.project_id===project.id&&s.firm_key===firmKey)) throw new Error('Esta empresa ya está en el expediente.');
  if(firmKey==='northreach'&&!['shovel_ready','from_scratch'].includes(project.development_route)) throw new Error('Define una sola modalidad de Northreach en el expediente.');
  if(firmKey==='casa_norte'&&project.disposition!=='retain') throw new Error('Casa Norte sólo aplica cuando se decide conservar el inmueble.');
}
export function windowFor(firmKey) {
  return firmKey==='vision_accounts'?{start_month:0,end_month:2}:firmKey==='northreach'?{start_month:1.5,end_month:null}:{start_month:null,end_month:null};
}
export function plannedWindow(firmKey,start,end) {
  const defaults=windowFor(firmKey);
  const parse=(value,fallback)=>{if(value===''||value==null)return fallback;const n=Number(value);if(!Number.isFinite(n)||n<0||n>36)throw new Error('Los meses deben estar entre 0 y 36.');return n;};
  const result={start_month:parse(start,defaults.start_month),end_month:parse(end,defaults.end_month)};
  if(result.start_month!==null&&result.end_month!==null&&result.end_month<result.start_month)throw new Error('El cierre no puede ser anterior al inicio.');
  return result;
}
