import {STATUSES} from '../1.3.0/model.mjs';
import {renderWorkspaceHome} from '../1.4.2/workspace-home.mjs';
import {LK_STEPS,LK_DOCUMENT_TYPES,lkProjectScope,lkTracker,parseLkTaskTitle,parseLkDocumentTitle} from './lk-workflow.mjs';

export const LK_SECTIONS=Object.freeze([['home','Home'],['questionnaires','Cuestionarios'],['checklist','Checklist'],['documents','Documentos'],['tracker','Progress tracker / Avance'],['business_plan','Business Plan'],['translations','Traducciones']]);
const label=(value,fallback='')=>typeof value==='string'&&value.trim()?value.trim():fallback;
const date=value=>typeof value==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(value)?value:'Sin fecha';
const taskName=task=>parseLkTaskTitle(task.title)?.label||task.title;
const statusName=status=>({unregistered:'Sin registrar',conflict:'Revisar vínculo'})[status]||STATUSES[status]||'Estado por revisar';
export function renderLkWorkspace({root,data={},section='home',projectId=null,view={},busy=false,message='',onSection,onProject,onView,onBind,onUnbind,onStatus,onCreateTask,onUpload,onProjectDocuments}={}){
 const doc=root.ownerDocument,el=(tag,text,props={},...children)=>{const n=doc.createElement(tag);if(text!=null)n.textContent=text;for(const[k,v]of Object.entries(props)){if(k==='class')n.className=v;else if(k in n)n[k]=v;else n.setAttribute(k,String(v));}for(const child of children.flat())if(child!=null)n.append(child.nodeType?child:doc.createTextNode(String(child)));return n;};
 const button=(text,action,props={})=>{const b=el('button',text,{type:'button',...props,disabled:busy||typeof action!=='function'});b.addEventListener('click',()=>{if(!b.disabled)action();});return b;};
 const title=LK_SECTIONS.find(([key])=>key===section)?.[1]||'Home',shell=el('section',null,{class:'unara-lk-workspace','aria-label':'LegalKey · '+title});
 const projectIDs=new Set((data.services||[]).filter(s=>s.firm_key==='legalkey'&&s.active===true).map(s=>s.project_id));
 const projects=(data.projects||[]).filter(p=>p.status==='active'&&projectIDs.has(p.id));
 const selected=projects.some(p=>p.id===projectId)?projectId:projects.length===1?projects[0].id:null;
 const heading=el('header',null,{class:'ulk-heading'},el('div',null,{},el('h1',title,{tabIndex:-1}),el('p','LegalKey',{class:'ulk-muted'})));
 const pick=el('select',null,{'aria-label':'Proyecto de LegalKey',disabled:busy});pick.append(el('option','Selecciona un proyecto',{value:''}));for(const p of projects)pick.append(el('option',p.title,{value:p.id,selected:p.id===selected}));pick.value=selected||'';
 pick.addEventListener('change',()=>{if(!busy)onProject?.(pick.value||null);});heading.append(el('label','Proyecto',{},pick));shell.append(heading);
 if(message)shell.append(el('p',message,{class:'notice',role:'status'}));
 const scope=lkProjectScope(data,selected),tracker=lkTracker(scope);
 for(const issue of scope.issues||[])shell.append(el('p',issue,{class:'notice',role:'status'}));
 if(!selected||!scope.project||!scope.service){if(!selected)shell.append(el('p','Selecciona el proyecto para consultar sus documentos y seguimiento.',{class:'ulk-muted'}));root.replaceChildren(shell);return;}
 const shortStatus=(task,key)=>{
  const select=el('select',null,{'aria-label':'Estado de '+(key?LK_STEPS.find(s=>s.key===key)?.label:taskName(task)),disabled:busy});
  for(const[value,text]of Object.entries(STATUSES)){if(value==='not_applicable'&&key&&key!=='11'&&task.status!==value)continue;select.append(el('option',text,{value,selected:task.status===value}));}select.value=task.status;
  select.addEventListener('change',()=>{if(!busy)onStatus?.(scope.project.id,task.id,task.revision,select.value);});return select;
 };
 const summary=()=>{
  const panel=el('section',null,{class:'ulk-panel ulk-summary','aria-label':'Avance del tracker LK'});
  panel.append(el('h2','Progress'),el('strong',tracker.percent===null?'Sin medición':tracker.percent+'%'),el('p',tracker.completed+' de '+tracker.total+' pasos completados',{class:'ulk-muted'}));
  if(tracker.percent!==null)panel.append(el('progress',null,{value:tracker.percent,max:100,'aria-label':'Avance del tracker LK'}));
  panel.append(el('p',tracker.registered+' registrados · '+tracker.unregistered+' sin registrar',{class:'ulk-muted'}));
  if(tracker.optionalPending)panel.append(el('p','Evidencia adicional: por definir si aplica.',{class:'ulk-muted'}));
  if(tracker.conflicts)panel.append(el('p','Hay vínculos duplicados que requieren revisión.',{role:'status',class:'notice'}));
  return panel;
 };
 if(section==='home'){
  const home=renderWorkspaceHome({document:doc,data,projectId:scope.project.id,companyLabel:'LegalKey',busy,
   onTask:()=>onSection?.('checklist',scope.project.id),onAllTasks:()=>onSection?.('checklist',scope.project.id),onFiles:()=>onSection?.('documents',scope.project.id),onProgress:()=>onSection?.('tracker',scope.project.id)});
  home.querySelector('.uwh-heading')?.remove();const old=home.querySelector('.uwh-progress'),card=summary();card.classList.add('uwh-card','uwh-progress');card.append(button('Ver tracker',()=>onSection?.('tracker',scope.project.id)));old?.replaceWith(card);shell.append(home);
 }else if(section==='tracker'){
  shell.append(summary(),el('p','El avance se calcula con los estados de las tareas vinculadas. Los pasos sin registrar no se consideran completados.',{class:'ulk-muted'}));
  const list=el('ol',null,{class:'ulk-list','aria-label':'Pasos del progress tracker de LegalKey'}),unbound=scope.tasks.filter(task=>!parseLkTaskTitle(task.title));
  for(const step of tracker.steps){
   const copy=el('div',null,{class:'ulk-step-copy'},el('h2',step.label),el('span',statusName(step.status),{class:'ulk-state','data-status':step.status}));
   if(step.optional)copy.append(el('small','Si aplica',{class:'ulk-muted'}));
   if(step.needsAttention&&step.status!=='conflict')copy.append(el('p','Este paso requiere un estado aplicable. Revísalo antes de cerrar el seguimiento.',{class:'ulk-muted'}));
   if(step.task)copy.append(el('p',taskName(step.task),{class:'ulk-muted'}),el('small',date(step.task.due_on)+' · '+label(step.task.assignee_label,'Responsable por asignar'),{class:'ulk-muted'}));
   const actions=el('div',null,{class:'ulk-step-actions'});
   if(step.task){actions.append(shortStatus(step.task,step.key),button('Quitar vínculo',()=>onUnbind?.(scope.project.id,step.key,step.task.id,step.task.revision),{'aria-label':'Quitar vínculo de '+step.label}));}
   else if(step.status==='conflict')actions.append(el('p','Hay varias tareas vinculadas a este paso. Revisa Checklist para quitar los vínculos duplicados.',{class:'ulk-muted'}));
   else{
    const choose=el('select',null,{'aria-label':'Tarea para '+step.label,disabled:busy||!unbound.length});choose.append(el('option','Selecciona una tarea',{value:''}));for(const task of unbound)choose.append(el('option',task.title,{value:task.id,selected:view.bindChoices?.[step.key]===task.id}));choose.value=view.bindChoices?.[step.key]||'';
    const bind=button('Vincular',()=>{const task=scope.tasks.find(t=>t.id===choose.value);if(task)onBind?.(scope.project.id,step.key,task.id,task.revision);},{'aria-label':'Vincular tarea a '+step.label});bind.disabled=busy||!choose.value;
    choose.addEventListener('change',()=>{bind.disabled=busy||!choose.value;onView?.({bindChoices:{...view.bindChoices,[step.key]:choose.value}});});actions.append(choose,bind);
   }
   list.append(el('li',null,{class:'ulk-step'},el('span',step.key,{class:'ulk-step-number','aria-hidden':'true'}),copy,actions));
  }
  shell.append(list,button('Crear tarea para vincular',()=>onCreateTask?.(scope.project.id)));
 }else if(section==='checklist'){
  const panel=el('section',null,{class:'ulk-panel'},el('h2','Checklist del expediente'),el('p','Tareas de LegalKey, incluidas las vinculadas al tracker.',{class:'ulk-muted'})),wrap=el('div',null,{class:'ulk-table-wrap'}),table=el('table',null,{'aria-label':'Checklist de LegalKey'});
  table.append(el('thead',null,{},el('tr',null,{},...['Tarea','Paso LK','Fecha','Responsable','Estado','Acciones'].map(text=>el('th',text,{scope:'col'})))));const body=el('tbody',null);
  for(const task of scope.tasks){const linked=parseLkTaskTitle(task.title),step=linked&&LK_STEPS.find(s=>s.key===linked.stepKey);body.append(el('tr',null,{},el('td',taskName(task)),el('td',step?step.label:'Sin vincular'),el('td',date(task.due_on)),el('td',label(task.assignee_label,'Por asignar')),el('td',null,{},shortStatus(task,step?.key)),el('td',null,{},linked?button('Quitar vínculo',()=>onUnbind?.(scope.project.id,linked.stepKey,task.id,task.revision),{'aria-label':'Quitar vínculo de tarea: '+taskName(task)}):null)));}
  table.append(body);wrap.append(table);panel.append(wrap);if(!scope.tasks.length)panel.append(el('p','No hay tareas registradas.',{class:'ulk-muted'}));panel.append(button('Crear tarea',()=>onCreateTask?.(scope.project.id)));shell.append(panel);
 }else{
  const type=section==='questionnaires'?'questionnaire':section==='business_plan'?'business_plan':section==='translations'?'translation':null;
  const typed=scope.documents.filter(d=>d.service_id===scope.service.id&&parseLkDocumentTitle(d.title)?.typeKey===type),files=type?typed:scope.documents;
  const panel=el('section',null,{class:'ulk-panel'},el('h2',title));
  if(type)panel.append(el('p','Archivos clasificados expresamente para esta sección. Los documentos sin clasificación permanecen en Documentos.',{class:'ulk-muted'}));
  if(section==='questionnaires')panel.append(el('p','Los cuestionarios se gestionan aquí como archivos. Las respuestas en línea aún no están conectadas.',{class:'ulk-muted'}));
  const filesList=el('ul',null,{class:'ulk-file-list'});for(const file of files){const parsed=parseLkDocumentTitle(file.title);filesList.append(el('li',null,{},el('strong',parsed?.label||file.title),el('p',file.file_name+' · '+(file.service_id===null?'General del proyecto':'LegalKey')+' · '+(file.shared_with_client?'Compartido con el cliente':'Interno'),{class:'ulk-muted'})));}if(!files.length)filesList.append(el('li','No hay archivos en esta selección.',{class:'ulk-muted'}));panel.append(filesList,button('Administrar documentos del expediente',()=>onProjectDocuments?.(scope.project.id)));shell.append(panel);
  const form=el('form',null,{class:'ulk-panel ulk-form'},el('h2','Agregar archivo privado'));
  const name=el('input',null,{name:'document_title',type:'text',maxLength:200,required:true,disabled:busy}),file=el('input',null,{name:'document_file',type:'file',accept:'.pdf,.png,.jpg,.jpeg',required:true,disabled:busy}),kind=el('select',null,{name:'document_type','aria-label':'Tipo de documento',disabled:busy||Boolean(type)});
  for(const item of LK_DOCUMENT_TYPES)kind.append(el('option',item.label,{value:item.key,selected:item.key===(type||'general')}));kind.value=type||'general';form.append(el('label','Título',{},name),el('label','Tipo de documento',{},kind),el('label','Archivo PDF, PNG o JPEG · hasta 10 MB',{},file),el('p','El archivo se vincula al servicio LegalKey del proyecto seleccionado y comienza como interno.',{class:'ulk-muted'}));
  const upload=el('button',busy?'Guardando…':'Agregar archivo privado',{type:'submit',disabled:busy||typeof onUpload!=='function'});form.append(upload);form.addEventListener('submit',event=>{event.preventDefault();if(!upload.disabled&&file.files?.[0])onUpload(scope.project.id,kind.value,name.value,file.files[0]);});shell.append(form);
 }
 root.replaceChildren(shell);
}
