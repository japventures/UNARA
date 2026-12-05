/** LegalKey presentation model. Existing authorized project, task and document
 * rows are the only state; title prefixes are human labels, not permissions. */
const steps=[
 ['01','1er entrevista'],['02','Contrato'],['03','Pago'],['04','Checklist'],
 ['05','Entrega de documentos'],['06','Business Plan'],['07','Biométricos / CAS'],
 ['08','Traducciones'],['09','Envío de paquete'],['10','En espera'],
 ['11','Evidencia adicional'],['12','Entrevista'],['13','Aprobación'],['14','Entrega']
];
export const LK_STEPS=Object.freeze(steps.map(([key,label])=>Object.freeze({key,label,optional:key==='11'})));
const STEP_KEYS=new Set(LK_STEPS.map(step=>step.key));
const TASK_MARKER=/^LK · (0[1-9]|1[0-4]) · (.+)$/;

export function parseLkTaskTitle(title){
 const match=typeof title==='string'?TASK_MARKER.exec(title):null;
 return match?{stepKey:match[1],label:match[2]}:null;
}
function visibleTitle(value){
 if(typeof value!=='string'||/[\u0000-\u001f\u007f\u2028\u2029]/.test(value))throw new Error('Escribe un título válido en una sola línea.');
 const result=value.trim();if(!result)throw new Error('Escribe un título válido.');
 return result;
}
export function formatLkTaskTitle(stepKey,title){
 if(!STEP_KEYS.has(stepKey))throw new Error('Selecciona un paso válido de LegalKey.');
 const label=visibleTitle(title);
 if(parseLkTaskTitle(label))throw new Error('Usa el título visible, sin el prefijo del paso.');
 const result='LK · '+stepKey+' · '+label;
 if(result.length>500)throw new Error('El título completo de la tarea no puede superar 500 caracteres.');
 return result;
}
export function unlinkLkTaskTitle(title){return parseLkTaskTitle(title)?.label??title;}

const documentTypes=[
 ['general','General',null],['questionnaire','Cuestionario','Cuestionario'],
 ['business_plan','Business Plan','Business Plan'],['translation','Traducción','Traducción']
];
export const LK_DOCUMENT_TYPES=Object.freeze(documentTypes.map(([key,label,prefix])=>Object.freeze({key,label,prefix})));
const DOCUMENT_MARKER=/^LK · (Cuestionario|Business Plan|Traducción) · (.+)$/;
export function parseLkDocumentTitle(title){
 const match=typeof title==='string'?DOCUMENT_MARKER.exec(title):null;
 const type=match&&LK_DOCUMENT_TYPES.find(row=>row.prefix===match[1]);
 return type?{typeKey:type.key,label:match[2]}:null;
}
export function formatLkDocumentTitle(typeKey,title){
 const type=LK_DOCUMENT_TYPES.find(row=>row.key===typeKey);
 if(!type)throw new Error('Selecciona un tipo de documento válido.');
 const label=visibleTitle(title);
 if(parseLkDocumentTitle(label))throw new Error('Usa el título visible, sin un prefijo de documento.');
 const result=type.prefix?'LK · '+type.prefix+' · '+label:label;
 if(result.length>240)throw new Error('El título completo del documento no puede superar 240 caracteres.');
 return result;
}

/** Strict existing active project and active LegalKey service; null
 * service_id means project-general. Preserve original authorized rows. */
export function lkProjectScope(data,projectId){
 const scope={project:null,service:null,stages:[],tasks:[],documents:[],issues:[]};
 if(typeof projectId!=='string'||!projectId||!Array.isArray(data?.projects)){
  scope.issues.push('No hay un proyecto disponible en la lectura actual.');return scope;
 }
 const projects=data.projects.filter(row=>row?.id===projectId);
 if(projects.length!==1||projects[0].status!=='active'){
  scope.issues.push('Este proyecto no está disponible como proyecto activo.');return scope;
 }
 scope.project=projects[0];
 if(!Array.isArray(data.services)){
  scope.issues.push('La información de servicios no está disponible.');return scope;
 }
 const candidates=data.services.filter(row=>row?.project_id===projectId&&row.firm_key==='legalkey'&&row.active===true);
 const e2Ids=new Set((data.workspace?.instances||[]).filter(row=>row.snapshot?.code==='E2').map(row=>row.service_id));
 const e2=candidates.filter(row=>e2Ids.has(row.id));
 const legal=e2.length===1?e2:candidates;
 if(legal.length!==1||typeof legal[0]?.id!=='string'||!legal[0].id){
  scope.issues.push(legal.length>1?'Hay más de un servicio activo de LegalKey en este proyecto. Resuelve la duplicidad antes de usar el flujo.':'No hay un servicio activo de LegalKey identificado para este proyecto.');return scope;
 }
 scope.service=legal[0];
 if(!Array.isArray(data.stages)||!Array.isArray(data.tasks))scope.issues.push('Las etapas y tareas de LegalKey no están disponibles en esta lectura.');
 else{
  scope.stages=data.stages.filter(row=>row?.service_id===scope.service.id&&typeof row.id==='string'&&row.id);
  const stageIds=new Set(scope.stages.map(row=>row.id));
  scope.tasks=data.tasks.filter(row=>row&&stageIds.has(row.stage_id));
 }
 const documentSource=data.sharing==null?data.documents:data.sharing.documents;
 if(!Array.isArray(documentSource))scope.issues.push('La fuente de documentos no está disponible en esta lectura.');
 else scope.documents=documentSource.filter(row=>row?.active===true&&row.project_id===projectId&&(row.service_id===scope.service.id||row.service_id===null));
 return scope;
}

/** One explicitly tagged existing task per tracker step. Duplicate matches
 * remain conflicts; a missing tag is not a completed or pending backend row. */
export function lkTracker(scope){
 const candidates=new Map(LK_STEPS.map(step=>[step.key,[]]));
 if(scope?.project&&scope?.service&&Array.isArray(scope.tasks))for(const task of scope.tasks){
  const marker=parseLkTaskTitle(task?.title);if(marker)candidates.get(marker.stepKey).push(task);
 }
 let registered=0,unregistered=0,conflicts=0,completed=0,total=LK_STEPS.length;
 const rows=LK_STEPS.map(step=>{
  const matches=candidates.get(step.key),task=matches.length===1?matches[0]:null;
  if(matches.length>1){conflicts++;return {...step,task:null,status:'conflict',needsAttention:true};}
  if(!task){unregistered++;return {...step,task:null,status:'unregistered',needsAttention:false};}
  registered++;
  if(task.status==='completed')completed++;
  if(step.optional&&task.status==='not_applicable')total--;
  return {...step,task,status:task.status,needsAttention:!step.optional&&task.status==='not_applicable'};
 });
 const optional=rows.find(step=>step.optional);
 const optionalPending=optional.status!=='completed'&&optional.status!=='not_applicable';
 const percent=registered===0||conflicts>0?null:Math.round(completed*100/total);
 return {steps:rows,completed,total,percent,registered,unregistered,conflicts,optionalPending};
}
