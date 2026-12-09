import {deriveCatalogSchedule} from '../1.5.46/catalog-schedule.mjs';
import {assigneeChoices,assigneeAllowed,createAssigneeSelect} from '../1.5.45/assignee-options.mjs';
import {FIRMS} from '../1.3.0/model.mjs';
import {MAX_SERVICE_WEEKS,formatServiceDuration} from '../1.5.35/duration-weeks.mjs';

let catalogSequence=0;
const text=value=>typeof value==='string'?value:'';
const copy=value=>structuredClone(value);
const cleanText=value=>typeof value==='string'&&value.trim().length>0&&!/[\u0000-\u001f\u007f]/.test(value);
const day=value=>value===null||(Number.isInteger(value)&&value>=0&&value<=3650);
const firms=Object.entries(FIRMS);
const short={vision_accounts:'VA',legalkey:'LK',northreach:'NR',amplify:'AM',smartketing:'SM',umber:'UMBER',casa_norte:'Casa Norte'};
function editable(source){
 return {id:source?.id??null,firm_key:text(source?.firm_key),code:text(source?.code),title:text(source?.title),duration_days:source?.duration_days??null,revision:source?.revision??0,active:source?.active!==false,published:source?.published===true,
  stages:(Array.isArray(source?.stages)?source.stages:[]).map(stage=>({key:text(stage?.key),title:text(stage?.title),offset_days:stage?.offset_days??null,duration_days:stage?.duration_days??null,tasks:(Array.isArray(stage?.tasks)?stage.tasks:[]).map(task=>({key:text(task?.key),title:text(task?.title),starts_after_days:task?.starts_after_days??null,due_after_days:task?.due_after_days??null,depends_on_task_key:task?.depends_on_task_key??null,assignee_label:text(task?.assignee_label),optional:task?.optional===true}))}))};
}
function validate(model,assigneeOptions,initial){
 const choices=assigneeChoices(assigneeOptions,model.firm_key),prior=new Map(initial?.firm_key===model.firm_key?initial.stages.flatMap(stage=>stage.tasks.map(task=>[task.key,task.assignee_label])):[]);
 const errors=[];
 const add=(path,message)=>errors.push({path,message});
 if(!Object.hasOwn(FIRMS,model.firm_key))add('firm_key','Selecciona la empresa del servicio.');
 if(!cleanText(model.code)||model.code.trim().length>60)add('code','El código debe tener entre 1 y 60 caracteres, sin saltos de línea.');
 if(!cleanText(model.title)||model.title.trim().length>240)add('title','El nombre del servicio debe tener entre 1 y 240 caracteres.');
 if(!(model.duration_days===null||Number.isInteger(model.duration_days)&&model.duration_days>=1&&model.duration_days<=3650))add('duration_days','Selecciona una duración en semanas o deja Por configurar.');
 if(model.stages.length>50)add('stages','El servicio admite hasta 50 etapas.');
 if(model.published&&!model.stages.length)add('stages','Agrega al menos una etapa antes de publicar el servicio.');
 const keys=new Set(),earlierTasks=new Set();let taskCount=0;
 for(const [i,stage]of model.stages.entries()){
  const p='stage.'+i;
  if(!stage.key||stage.key.length>80||keys.has(stage.key))add(p+'.key','Las etapas y tareas necesitan claves únicas.');keys.add(stage.key);
  if(!cleanText(stage.title)||stage.title.trim().length>240)add(p+'.title','Escribe un nombre de etapa de hasta 240 caracteres.');
  if(!day(stage.offset_days))add(p+'.offset_days','El inicio de la etapa debe ser de 0 a 3650 días, o quedar vacío.');
  if(!day(stage.duration_days))add(p+'.duration_days','La duración de la etapa debe ser de 0 a 3650 días, o quedar vacía.');
  if(Number.isInteger(model.duration_days)&&Number.isInteger(stage.offset_days)&&Number.isInteger(stage.duration_days)&&stage.offset_days+Math.max(stage.duration_days,1)>model.duration_days)add(p+'.duration_days','La etapa termina después de la duración del servicio.');
  if(model.published&&!stage.tasks.length)add(p+'.tasks','Agrega al menos una tarea a esta etapa antes de publicar.');
  taskCount+=stage.tasks.length;
  for(const [j,task]of stage.tasks.entries()){
   const q=p+'.task.'+j;
   if(!task.key||task.key.length>80||keys.has(task.key))add(q+'.key','Las etapas y tareas necesitan claves únicas.');keys.add(task.key);
   if(!cleanText(task.title)||task.title.trim().length>240)add(q+'.title','Escribe un nombre de tarea de hasta 240 caracteres.');
   if(!day(task.starts_after_days))add(q+'.starts_after_days','El inicio de la tarea debe ser de 0 a 3650 días, o quedar vacío.');
   if(!day(task.due_after_days))add(q+'.due_after_days','El vencimiento debe ser de 0 a 3650 días, o quedar vacío.');
   if(Number.isInteger(task.starts_after_days)&&Number.isInteger(task.due_after_days)&&task.due_after_days<task.starts_after_days)add(q+'.due_after_days','El vencimiento no puede ser anterior al inicio de la tarea.');
   if(task.depends_on_task_key!==null&&(typeof task.depends_on_task_key!=='string'||!earlierTasks.has(task.depends_on_task_key)))add(q+'.depends_on_task_key','Selecciona una tarea anterior de este servicio. Una tarea no puede depender de sí misma ni de una tarea posterior.');
   if(task.depends_on_task_key===null&&Number.isInteger(stage.duration_days)){
    if(Number.isInteger(task.starts_after_days)&&task.starts_after_days>Math.max(stage.duration_days-1,0))add(q+'.starts_after_days','La tarea comienza después del final de la etapa.');
    if(Number.isInteger(task.due_after_days)&&task.due_after_days>Math.max(stage.duration_days-1,0))add(q+'.due_after_days','La tarea vence después del final de la etapa.');
   }
   if(!assigneeAllowed(task.assignee_label,choices,prior.get(task.key)))add(q+'.assignee_label','Selecciona un usuario activo de esta empresa, Cliente o Sin asignar.');
   earlierTasks.add(task.key);
  }
 }
 if(taskCount>500)add('stages','El servicio admite hasta 500 tareas en total.');
 return errors;
}
function normalized(model){
 const result=copy(model);result.code=result.code.trim();result.title=result.title.trim();
 for(const stage of result.stages){stage.title=stage.title.trim();for(const task of stage.tasks){task.title=task.title.trim();task.assignee_label=task.assignee_label||null;}}
 return result;
}

/** Presentation only. The host owns access, immutable revisions, persistence,
 * selected template and draft. Mounting does not read or write a data source.
 */
export function renderCatalogSettings({document,templates=[],draft=null,selectedId=null,firmKey=null,assigneeOptions=[],mode='browse',busy=false,message='',onSelect,onDraft,onSave,onClose,onNew,onBrowse,onDiscard}={}){
 if(!document?.createElement)throw new TypeError('Falta el documento del catálogo.');
 const lockedFirm=typeof firmKey==='string'&&Object.hasOwn(FIRMS,firmKey)?firmKey:null;
 if(firmKey!==null&&firmKey!==undefined&&firmKey!==''&&!lockedFirm)throw new TypeError('Empresa del catálogo no válida.');
 if(lockedFirm){
  // The host owns scope. Keep a second presentation boundary when switching between folders.
  templates=(Array.isArray(templates)?templates:[]).filter(row=>row?.firm_key===lockedFirm);
  if(draft?.firm_key!==lockedFirm)draft=null;
 }
 const selectedTemplate=typeof selectedId==='string'?templates.find(template=>template?.id===selectedId):null;
 const source=mode==='new'&&draft?.id===null&&(!lockedFirm||draft.firm_key===lockedFirm)?draft:mode==='edit'&&selectedTemplate?(draft?.id===selectedId&&draft.firm_key===selectedTemplate.firm_key?draft:selectedTemplate):null;
 const doc=document,prefix='catalog-'+(++catalogSequence);
 const el=(tag,props={},...children)=>{const n=doc.createElement(tag);for(const[k,v]of Object.entries(props)){if(k==='text')n.textContent=String(v??'');else if(k==='class')n.className=v;else if(k in n)n[k]=v;else n.setAttribute(k,String(v));}for(const child of children.flat())if(child!=null)n.append(child.nodeType?child:doc.createTextNode(String(child)));return n;};
 const button=(label,action,props={})=>{const n=el('button',{type:'button',text:label,...props,disabled:busy||typeof action!=='function'});n.addEventListener('click',()=>{if(!n.disabled)action();});return n;};
 const root=el('section',{class:'unara-catalog-settings','aria-label':'Catálogo de servicios','aria-busy':busy?'true':'false','data-catalog-mode':source?mode:'browse'});
 const header=el('header',{class:'cs-header'},el('div',{},el('h1',{text:'Catálogo de servicios',tabIndex:-1}),el('p',{class:'cs-muted',text:'Administra los servicios, sus etapas y sus tareas por empresa.'})),el('div',{class:'cs-header-actions'},source?button('Ver catálogo',onBrowse,{class:'cs-secondary'}):null,button('Nuevo servicio',onNew,{class:'cs-primary'}),button('Cerrar',onClose,{class:'cs-secondary'})));
 root.append(header);if(message)root.append(el('p',{class:'cs-message',role:'status',text:message}));
 const layout=el('div',{class:'cs-layout'}),sidebar=el('aside',{class:'cs-sidebar','aria-label':'Servicios del catálogo'});
 const search=el('input',{type:'search',placeholder:'Buscar servicio','aria-label':'Buscar servicio en el catálogo',disabled:busy});
 const templateList=el('div',{class:'cs-template-list'}),empty=el('p',{class:'cs-empty',text:'No hay servicios que coincidan.',hidden:true});
 sidebar.append(search,templateList,empty);layout.append(sidebar);root.append(layout);
 const rows=[];
 for(const template of Array.isArray(templates)?templates:[]){
  if(!template||typeof template.id!=='string')continue;
  const n=button('',()=>onSelect?.(template.id),{class:'cs-template','aria-label':'Editar servicio · '+(template.title||template.code||'Servicio')+' · '+(FIRMS[template.firm_key]||'Empresa por definir')});
  n.disabled=busy||typeof onSelect!=='function';if(source&&mode==='edit'&&template.id===selectedId)n.setAttribute('aria-current','true');
  n.append(el('span',{class:'cs-template-firm',text:short[template.firm_key]||FIRMS[template.firm_key]||'Empresa'}),el('strong',{text:template.title||template.code||'Servicio sin nombre'}),el('small',{text:(template.code||'Sin código')+' · '+(template.published&&template.active!==false?'Publicado':'Borrador')}));
  n.append(el('span',{class:'cs-template-edit'},el('span',{'aria-hidden':'true',text:'✎'}),' Editar servicio'));
  templateList.append(n);rows.push({node:n,haystack:[template.code,template.title,FIRMS[template.firm_key],short[template.firm_key]].join(' ').toLocaleLowerCase('es')});
 }
 const filter=()=>{const term=search.value.trim().toLocaleLowerCase('es');let count=0;for(const row of rows){row.node.hidden=!row.haystack.includes(term);if(!row.node.hidden)count++;}empty.textContent=rows.length?'No hay servicios que coincidan con la búsqueda.':'Todavía no hay servicios en esta empresa. Agrega uno con Nuevo servicio.';empty.hidden=count!==0;};search.addEventListener('input',filter);filter();
 if(!source){layout.classList.add('cs-layout--browse');return root;}
 const model=editable(source),canonical=templates.find(template=>template?.id===model.id),initial=canonical?editable(canonical):null;
 const templateKey=String(model.id??'new'),previous=doc.querySelector('.unara-catalog-settings[data-template-id]'),samePrevious=previous?.getAttribute('data-template-id')===templateKey,active=doc.activeElement,hadFocus=Boolean(samePrevious&&previous.contains(active));
 const snapshot=samePrevious?{open:[...previous.querySelectorAll('details[open][data-stage-key]')].map(n=>n.getAttribute('data-stage-key')),focus:hadFocus?{name:active.name,action:active.getAttribute('data-cs-action'),heading:active.tagName==='H1',start:active.selectionStart,end:active.selectionEnd}:null}:null;
 root.setAttribute('data-template-id',templateKey);
 const form=el('form',{class:'cs-editor'});form.noValidate=true;layout.append(form);
 const errorsId=prefix+'-errors',validation=el('div',{class:'cs-validation',id:errorsId,role:'alert',hidden:true}),summary=el('p',{class:'cs-count',role:'status'}),hint=el('p',{class:'cs-date-hint'});
 const bindings=new Map(),scheduleBindings={tasks:new Map(),stages:new Map()};
 const accumulated=value=>Number.isSafeInteger(value)&&value>=0?'Día '+value:'Pendiente de calcular';
 function calculatedField(label,path){
  const id=prefix+'-'+path.replaceAll('.','-'),labelId=id+'-label',output=el('output',{id,class:'cs-computed-value','aria-labelledby':labelId,'aria-live':'off',title:'Se calcula automáticamente con los plazos de las tareas.',text:'Pendiente de calcular'});
  return {node:output,field:el('div',{class:'cs-field cs-field--computed'},el('span',{id:labelId,text:label}),output)};
 }
 function stageBaseReview(stage){
  return {invalid:!day(stage.offset_days),exceeds:Number.isInteger(model.duration_days)&&Number.isInteger(stage.offset_days)&&Number.isInteger(stage.duration_days)&&stage.offset_days+Math.max(stage.duration_days,1)>model.duration_days};
 }

 function inputField(label,path,value,onValue,{kind='text',maxLength=240,min=0}={}){
  const id=prefix+'-'+path.replaceAll('.','-');
  const n=el('input',{type:kind,name:path,id,value:value??'',disabled:busy,'aria-describedby':errorsId,maxLength});
  if(kind==='number'){n.min=String(min);n.max='3650';n.step='1';n.placeholder='Por configurar';}
  n.addEventListener('input',()=>{if(busy)return;const raw=n.value;onValue(kind==='number'?(n.validity.badInput?'invalid':raw===''?null:Number.isInteger(Number(raw))?Number(raw):raw):raw);notify();});bindings.set(path,n);
  return el('label',{class:'cs-field',htmlFor:id},el('span',{text:label}),n);
 }
 function assigneeField(task,path){
  const id=prefix+'-'+path.replaceAll('.','-'),prior=initial?.firm_key===model.firm_key?initial.stages.flatMap(stage=>stage.tasks).find(row=>row.key===task.key)?.assignee_label:undefined;
  const select=createAssigneeSelect({document:doc,choices:assigneeChoices(assigneeOptions,model.firm_key),value:task.assignee_label,original:prior,disabled:busy,id,name:path,describedBy:errorsId,ariaLabel:'Responsable · opcional',onChange:value=>{task.assignee_label=value;notify();}});
  bindings.set(path,select);return el('label',{class:'cs-field',htmlFor:id},el('span',{text:'Responsable · opcional'}),select);
 }
 function serviceDurationField(value){
  const path='duration_days',id=prefix+'-duration-weeks';
  const select=el('select',{name:path,id,disabled:busy,'aria-describedby':errorsId},
   el('option',{value:'',text:'Por configurar'}));
  const exactWeeks=Number.isInteger(value)&&value>=7&&value%7===0&&value/7<=MAX_SERVICE_WEEKS;
  const preserveCurrent=value!==null&&!exactWeeks;
  if(preserveCurrent)select.append(el('option',{value:'current',text:formatServiceDuration(value)+' · duración actual'}));
  for(let weeks=1;weeks<=MAX_SERVICE_WEEKS;weeks++)select.append(el('option',{value:String(weeks),text:weeks+(weeks===1?' semana':' semanas')}));
  select.value=value===null?'':exactWeeks?String(value/7):'current';
  select.addEventListener('change',()=>{
   if(busy)return;
   const raw=select.value;
   if(raw==='')model.duration_days=null;
   else if(raw==='current'&&preserveCurrent)model.duration_days=value;
   else{
    const weeks=Number(raw);
    if(!Number.isInteger(weeks)||weeks<1||weeks>MAX_SERVICE_WEEKS)return;
    model.duration_days=weeks*7;
   }
   notify();
  });
  bindings.set(path,select);
  return el('label',{class:'cs-field',htmlFor:id},el('span',{text:'Duración · semanas'}),select);
 }
 const firmOptions=lockedFirm?firms.filter(([key])=>key===lockedFirm):firms;
 const company=el('select',{name:'firm_key',id:prefix+'-firm',disabled:busy||Boolean(lockedFirm),'aria-describedby':errorsId},lockedFirm?null:el('option',{value:'',text:'Selecciona una empresa'}),firmOptions.map(([key,name])=>el('option',{value:key,text:name})));company.value=model.firm_key;bindings.set('firm_key',company);
 if(!lockedFirm)company.addEventListener('change',()=>{if(!busy){model.firm_key=company.value;notify();renderStages();}});
 const titleField=inputField('Nombre del servicio','title',model.title,v=>model.title=v);titleField.classList.add('cs-field--wide');
 const basics=el('section',{class:'cs-card'},el('div',{class:'cs-card-heading'},el('h2',{'data-catalog-editor-heading':'',tabIndex:-1,text:mode==='edit'?'Editar servicio · '+(selectedTemplate.title||selectedTemplate.code):'Información del servicio'}),lockedFirm?el('p',{class:'cs-firm-note',text:FIRMS[lockedFirm]}):null),el('div',{class:'cs-basics'},titleField,lockedFirm?null:el('label',{class:'cs-field',htmlFor:company.id},el('span',{text:'Empresa'}),company),inputField('Código del servicio','code',model.code,v=>model.code=v,{maxLength:60}),serviceDurationField(model.duration_days)));
 const publish=el('input',{type:'checkbox',name:'published',checked:model.published,disabled:busy});
 publish.addEventListener('change',()=>{if(!busy){model.published=publish.checked;notify();}});
 basics.append(el('label',{class:'cs-publish'},publish,el('span',{},el('strong',{text:'Listo para usar en proyectos'}),el('small',{text:'Publícalo cuando sus etapas y tareas estén listas.'}))),hint);
 const calculatedDuration=el('output',{class:'cs-schedule-total-value','aria-label':'Duración acumulada de las tareas, calculada automáticamente','aria-live':'off',text:'Pendiente de calcular'}),calculatedEnd=el('p',{class:'cs-schedule-help'}),horizonWarning=el('p',{class:'cs-schedule-warning',role:'status',hidden:true});
 basics.append(el('section',{class:'cs-schedule-summary','aria-label':'Calendario acumulado'},el('div',{},el('h3',{text:'Calendario acumulado'}),el('p',{class:'cs-schedule-help',text:'Edita el inicio base y los plazos de las tareas para mover el calendario. Los acumulados se calculan automáticamente. En proyectos, las tareas concatenadas parten de la finalización real de la anterior.'})),el('div',{class:'cs-schedule-total'},el('span',{text:'Duración calculada de las tareas'}),calculatedDuration),calculatedEnd,horizonWarning));
 form.append(basics,validation);
 const stagesBox=el('section',{class:'cs-stages','aria-label':'Etapas y tareas de la plantilla'}),stageHeader=el('div',{class:'cs-section-heading'},el('div',{},el('h2',{text:'Etapas y tareas'}),summary));
 const addStage=button('Agregar etapa',()=>{if(model.stages.length>=50)return;const stage={key:crypto.randomUUID(),title:'',offset_days:null,duration_days:null,tasks:[]};model.stages.push(stage);notify();renderStages(new Set([stage.key]),'stage.'+(model.stages.length-1)+'.title');},{class:'cs-secondary'});
 stageHeader.append(addStage);const stageList=el('div',{class:'cs-stage-list'});stagesBox.append(stageHeader,stageList);form.append(stagesBox);
 let attempted=false,structuralError='';
 const status=el('p',{class:'cs-save-status',role:'status'}),save=el('button',{type:'submit',class:'cs-primary','data-cs-action':'save',text:busy?'Guardando…':'Guardar servicio',disabled:busy});
 const discard=typeof onDiscard==='function'?button('Descartar borrador',onDiscard,{class:'cs-secondary','data-cs-action':'discard'}):null;
 form.append(el('footer',{class:'cs-actions'},status,el('div',{class:'cs-save-actions'},discard,save)));
 const dirty=()=>!initial||JSON.stringify(normalized(model))!==JSON.stringify(normalized(initial));
 function update(){
  const errors=validate(model,assigneeOptions,initial);for(const binding of bindings.values())binding.removeAttribute('aria-invalid');
  for(const error of errors)bindings.get(error.path)?.setAttribute('aria-invalid','true');
  validation.replaceChildren(...(structuralError?[el('p',{text:structuralError})]:[]),...errors.map(error=>el('p',{text:error.message})));validation.hidden=!attempted||(!structuralError&&!errors.length);
  const tasks=model.stages.reduce((n,stage)=>n+stage.tasks.length,0),optional=model.stages.reduce((n,stage)=>n+stage.tasks.filter(task=>task.optional).length,0);
  summary.textContent=model.stages.length+' etapas · '+tasks+' tareas'+(optional?' · '+optional+' opcionales':'');
  hint.textContent=model.duration_days===null?'Los campos vacíos no generan fechas. Agrega los plazos para programar las tareas.':'La duración del servicio se elige en semanas. Los plazos de etapas y tareas se indican en días naturales.';
  status.textContent=busy?'Guardando y confirmando…':structuralError|| (errors.length?errors[0].message:dirty()?'Cambios sin guardar.':'Sin cambios pendientes.');
  save.disabled=busy||errors.length>0||!dirty()||typeof onSave!=='function';
  if(discard)discard.hidden=!dirty()&&!draft;
  addStage.disabled=busy||model.stages.length>=50;
  const schedule=deriveCatalogSchedule(model);
  for(const [key,fields]of scheduleBindings.tasks){
   const timing=schedule.tasks.get(key);fields.start.textContent=accumulated(timing?.startDay);fields.due.textContent=accumulated(timing?.dueDay);
   const reason={predecessor_due_missing:'Configura primero el vencimiento de la tarea anterior.',stage_start_missing:'Configura el inicio base de esta etapa.',task_start_missing:'Configura el inicio de esta tarea.',task_due_missing:'Configura el vencimiento de esta tarea.',invalid_dependency:'Revisa la tarea anterior seleccionada.',invalid_task_key:'Revisa las tareas de la plantilla.',invalid_stage_key:'Revisa las etapas de la plantilla.',invalid_window:'El vencimiento no puede ser anterior al inicio.'};
   fields.help.textContent=reason[timing?.reason]||'';fields.help.hidden=!fields.help.textContent;
  }
  for(const [key,fields]of scheduleBindings.stages){
   const timing=schedule.stages.get(key);fields.start.textContent=accumulated(timing?.startDay);fields.due.textContent=accumulated(timing?.dueDay);
   fields.incomplete.textContent=!timing?.taskCount?'Agrega tareas para calcular los acumulados.':!timing.completeStart||!timing.completeDue?timing.hasIndependent&&!Number.isInteger(fields.stage.offset_days)?'Configura el inicio base de esta etapa y los plazos de sus tareas para calcular los acumulados.':'Completa el inicio y vencimiento de las tareas. Si están concatenadas, revisa también el vencimiento de la tarea anterior.':'';fields.incomplete.hidden=!fields.incomplete.textContent;
   if(fields.repair){
    const base=stageBaseReview(fields.stage),needed=base.invalid||base.exceeds;
    fields.repair.hidden=!needed&&!fields.repair.contains(doc.activeElement);
    fields.repairHelp.textContent=needed?(base.invalid?'Este valor previo no es válido.':'Este valor previo excede la duración del servicio.')+' Ajústalo o déjalo sin configurar; las tareas concatenadas usan el inicio calculado.':'Inicio base ajustado. Las tareas concatenadas usan el inicio calculado.';
   }
  }
  calculatedDuration.textContent=Number.isSafeInteger(schedule.totalDays)&&schedule.totalDays>0?schedule.totalDays+(schedule.totalDays===1?' día natural':' días naturales'):'Pendiente de calcular';
  calculatedEnd.textContent=schedule.lastKnownDueDay===null?'Configura el inicio base de las etapas independientes y el inicio y vencimiento de sus tareas para calcular el total.':schedule.totalDays===null?'Último vencimiento calculable: día '+schedule.lastKnownDueDay+'. El calendario está incompleto.':'Último vencimiento: día '+schedule.lastKnownDueDay+' desde el inicio del servicio.';
  const exceeds=Number.isInteger(model.duration_days)&&model.duration_days>0&&Number.isSafeInteger(schedule.lastKnownDueDay)&&schedule.lastKnownDueDay>=model.duration_days;
  const warnings=exceeds?['El vencimiento acumulado llega al día '+schedule.lastKnownDueDay+', fuera de la duración configurada de '+model.duration_days+' días. Revisa la duración del servicio o los plazos.']:[],baseIssues=[];
  for(const [index,stage]of model.stages.entries())if(schedule.stages.get(stage.key)?.allLinked===true){const base=stageBaseReview(stage);if(base.invalid||base.exceeds)baseIssues.push('«'+(stage.title.trim()||'Etapa '+(index+1))+'»');}
  if(baseIssues.length)warnings.push('Inicio base anterior por revisar: '+baseIssues.join(', ')+'. Revisa el inicio base anterior en '+(baseIssues.length===1?'esa etapa.':'esas etapas.'));
  horizonWarning.hidden=!warnings.length;horizonWarning.textContent=warnings.join(' ');
 }
 function notify(){if(busy)return;structuralError='';onDraft?.(copy(model));update();}
 function referencesOutside(removedKeys){
  for(const stage of model.stages)for(const task of stage.tasks)if(!removedKeys.has(task.key)&&removedKeys.has(task.depends_on_task_key))return task;
  return null;
 }
 function blockRemoval(message){structuralError=message;attempted=true;update();validation.tabIndex=-1;validation.focus();}
 function earlierChoices(target){
  const choices=[];
  for(const [stageIndex,stage]of model.stages.entries())for(const [taskIndex,task]of stage.tasks.entries()){
   if(task===target)return choices;
   choices.push({key:task.key,label:(stage.title||'Etapa '+(stageIndex+1))+' · '+(task.title||'Tarea '+(taskIndex+1))});
  }
  return choices;
 }
 function timingFields(stage,task,taskPath){
  const linked=task.depends_on_task_key!==null,modePath=taskPath+'.dependency_mode',path=taskPath+'.depends_on_task_key';
  let hasEarlier=false;outer:for(const row of model.stages)for(const item of row.tasks){if(item===task)break outer;hasEarlier=true;break outer;}
  const mode=el('select',{name:modePath,id:prefix+'-'+modePath.replaceAll('.','-'),disabled:busy,'aria-describedby':errorsId},
   el('option',{value:'stage_start',text:'Desde el inicio de la etapa'}),el('option',{value:'after_task',text:'Al completar otra tarea',disabled:!hasEarlier&&!linked}));
  mode.value=linked?'after_task':'stage_start';bindings.set(modePath,mode);
  const predecessor=el('select',{name:path,id:prefix+'-'+path.replaceAll('.','-'),disabled:busy||!linked,'aria-describedby':errorsId});bindings.set(path,predecessor);
  const placeholder=()=>el('option',{value:'',text:'Selecciona la tarea anterior'});
  function selectedChoice(){
   for(const [stageIndex,row]of model.stages.entries())for(const [taskIndex,item]of row.tasks.entries()){
    if(item===task)return null;
    if(item.key===task.depends_on_task_key)return {key:item.key,label:(row.title||'Etapa '+(stageIndex+1))+' · '+(item.title||'Tarea '+(taskIndex+1))};
   }
   return null;
  }
  function compactOptions(){const choice=linked?selectedChoice():null;predecessor.replaceChildren(placeholder(),...(choice?[el('option',{value:choice.key,text:choice.label})]:[]));predecessor.value=choice?.key||'';}
  compactOptions();
  // Build the full predecessor list only for the focused picker; a 500-task template stays bounded in DOM size.
  predecessor.addEventListener('focus',()=>{if(busy||!linked)return;predecessor.replaceChildren(placeholder(),...earlierChoices(task).map(choice=>el('option',{value:choice.key,text:choice.label})));predecessor.value=task.depends_on_task_key||'';});
  predecessor.addEventListener('blur',compactOptions);
  mode.addEventListener('change',()=>{
   if(busy)return;
   if(mode.value==='stage_start')task.depends_on_task_key=null;
   else if(mode.value==='after_task'){const choices=earlierChoices(task);if(!choices.length)return;task.depends_on_task_key=choices.some(choice=>choice.key===task.depends_on_task_key)?task.depends_on_task_key:choices.at(-1).key;task.starts_after_days=0;}
   else return;
   notify();renderStages(new Set([stage.key]),mode.value==='after_task'?path:modePath);
  });
  predecessor.addEventListener('change',()=>{if(!busy&&linked){task.depends_on_task_key=predecessor.value||'';notify();}});
  return el('div',{class:'cs-task-fields cs-dependency-fields'},el('label',{class:'cs-field',htmlFor:mode.id},el('span',{text:'Inicio de la tarea'}),mode),
   el('label',{class:'cs-field',htmlFor:predecessor.id,hidden:!linked},el('span',{text:'Depende de'}),predecessor));
 }
 function currentOpen(){return new Set([...stageList.querySelectorAll('details[open][data-stage-key]')].map(n=>n.getAttribute('data-stage-key')));}
 function renderStages(extraOpen=new Set(),focusPath=null){
  const open=new Set([...currentOpen(),...extraOpen]);for(const key of [...bindings.keys()])if(key.startsWith('stage.'))bindings.delete(key);
  const nodes=[],schedule=deriveCatalogSchedule(model);scheduleBindings.tasks.clear();scheduleBindings.stages.clear();
  for(const [i,stage]of model.stages.entries()){
   const path='stage.'+i,details=el('details',{class:'cs-stage',open:open.has(stage.key),'data-stage-key':stage.key});
   const label=el('summary',{'data-cs-action':'stage-'+stage.key},el('span',{class:'cs-stage-number',text:i+1}),el('strong',{text:stage.title||'Nueva etapa'}),el('span',{class:'cs-stage-count',text:stage.tasks.length+' tareas'}));
   details.append(label);
   const timing=schedule.stages.get(stage.key),allLinked=timing?.allLinked===true,stageStart=calculatedField('Inicio acumulado · día del servicio',path+'.calculated_start'),stageDue=calculatedField('Vencimiento acumulado · día del servicio',path+'.calculated_due'),incomplete=el('p',{class:'cs-schedule-help',hidden:true});
   const stageBinding={start:stageStart.node,due:stageDue.node,incomplete,stage};scheduleBindings.stages.set(stage.key,stageBinding);
   const body=el('div',{class:'cs-stage-body'}),fields=el('div',{class:'cs-stage-fields'},
    inputField('Nombre de la etapa',path+'.title',stage.title,v=>{stage.title=v;label.querySelector('strong').textContent=v||'Nueva etapa';}),
    allLinked?stageStart.field:inputField('Inicio base · días desde el servicio',path+'.offset_days',stage.offset_days,v=>stage.offset_days=v,{kind:'number'}),
    inputField('Duración de la etapa · días',path+'.duration_days',stage.duration_days,v=>stage.duration_days=v,{kind:'number'}));
   const removeStage=button('Eliminar etapa',()=>{const dependent=referencesOutside(new Set(stage.tasks.map(task=>task.key)));if(dependent){blockRemoval('No puedes eliminar esta etapa: «'+(dependent.title||'Otra tarea')+'» depende de una de sus tareas. Cambia primero esa dependencia.');return;}model.stages.splice(i,1);notify();renderStages();addStage.focus();},{class:'cs-remove','aria-label':'Eliminar etapa '+(stage.title||String(i+1))});
   fields.append(removeStage);body.append(fields,el('p',{class:'cs-offset-hint',text:allLinked?'Para mover el inicio, ajusta los plazos o la dependencia de las tareas de esta etapa. Los acumulados se calculan automáticamente.':'Puedes editar el inicio base y la duración aquí, y los plazos de cada tarea más abajo. Día 0 es el inicio; una duración de 1 día termina ese mismo día.'}));
   const stageSchedule=el('div',{class:'cs-stage-schedule','aria-label':'Acumulados de la etapa'},...(allLinked?[]:[stageStart.field]),stageDue.field);body.append(stageSchedule,incomplete);
   if(allLinked){
    const repairHelpId=prefix+'-'+path.replaceAll('.','-')+'-base-review-help',repairField=inputField('Inicio base anterior · días desde el servicio',path+'.offset_days',stage.offset_days,value=>stage.offset_days=value,{kind:'number'}),repairHelp=el('p',{id:repairHelpId,class:'cs-schedule-help'}),repair=el('section',{class:'cs-base-review','aria-label':'Revisar inicio base anterior',hidden:true},el('strong',{class:'cs-base-review-title',text:'Revisar inicio base anterior'}),repairHelp,repairField),repairInput=bindings.get(path+'.offset_days');
    repairInput.setAttribute('aria-describedby',errorsId+' '+repairHelpId);repairInput.addEventListener('blur',update);stageBinding.repair=repair;stageBinding.repairHelp=repairHelp;body.append(repair);
   }
   const tasks=el('div',{class:'cs-tasks'});
   for(const[j,task]of stage.tasks.entries()){
    const taskPath=path+'.task.'+j,taskBox=el('fieldset',{class:'cs-task'}),taskStart=calculatedField('Inicio acumulado · día del servicio',taskPath+'.calculated_start'),taskDue=calculatedField('Vencimiento acumulado · día del servicio',taskPath+'.calculated_due'),taskHelp=el('p',{class:'cs-schedule-help',hidden:true});
    scheduleBindings.tasks.set(task.key,{start:taskStart.node,due:taskDue.node,help:taskHelp});
    const taskLegend=el('legend',{text:'Tarea '+(j+1)}),taskHeader=el('div',{class:'cs-task-heading'},button('Quitar',()=>{const dependent=referencesOutside(new Set([task.key]));if(dependent){blockRemoval('No puedes quitar esta tarea: «'+(dependent.title||'Otra tarea')+'» depende de ella. Cambia primero esa dependencia.');return;}stage.tasks.splice(j,1);notify();renderStages(new Set([stage.key]));[...stageList.querySelectorAll('summary[data-cs-action]')].find(n=>n.getAttribute('data-cs-action')==='stage-'+stage.key)?.focus();},{class:'cs-remove','aria-label':'Quitar tarea '+(task.title||String(j+1))+' de '+(stage.title||'etapa '+(i+1))}));
    const optionalInput=el('input',{type:'checkbox',name:taskPath+'.optional',checked:task.optional,disabled:busy});optionalInput.addEventListener('change',()=>{if(!busy){task.optional=optionalInput.checked;notify();}});
    taskBox.append(taskLegend,taskHeader,inputField('Nombre de la tarea',taskPath+'.title',task.title,v=>task.title=v),timingFields(stage,task,taskPath),task.depends_on_task_key!==null?el('p',{class:'cs-offset-hint',text:'La tarea espera a que termine la seleccionada. Día 0 es el día en que se completa; si dejas vacío el inicio, es inmediato. Las fechas se calculan al desbloquearla.'}):'',el('div',{class:'cs-task-fields'},
     inputField(task.depends_on_task_key===null?'Inicio · días desde el inicio de la etapa':'Inicio · días después de completar la tarea anterior',taskPath+'.starts_after_days',task.starts_after_days,v=>task.starts_after_days=v,{kind:'number'}),
     inputField(task.depends_on_task_key===null?'Vencimiento · días desde el inicio de la etapa':'Vencimiento · días después de completar la tarea anterior',taskPath+'.due_after_days',task.due_after_days,v=>task.due_after_days=v,{kind:'number'}),
     assigneeField(task,taskPath+'.assignee_label')),
     el('div',{class:'cs-task-schedule','aria-label':'Acumulados de la tarea'},taskStart.field,taskDue.field),taskHelp,
     el('label',{class:'cs-optional'},optionalInput,el('span',{text:'Tarea opcional'})));tasks.append(taskBox);
   }
   if(!stage.tasks.length)tasks.append(el('p',{class:'cs-empty',text:'Todavía no hay tareas en esta etapa.'}));
   const total=model.stages.reduce((n,row)=>n+row.tasks.length,0),addTask=button('Agregar tarea',()=>{if(model.stages.reduce((n,row)=>n+row.tasks.length,0)>=500)return;stage.tasks.push({key:crypto.randomUUID(),title:'',starts_after_days:null,due_after_days:null,depends_on_task_key:null,assignee_label:'',optional:false});notify();renderStages(new Set([stage.key]),path+'.task.'+(stage.tasks.length-1)+'.title');},{class:'cs-add-task'});
   addTask.disabled=busy||total>=500;body.append(tasks,addTask);details.append(body);nodes.push(details);
  }
  if(!model.stages.length)nodes.push(el('div',{class:'cs-empty-stages'},el('strong',{text:'Comienza con la primera etapa'}),el('p',{text:'Agrega las etapas en el orden en que se trabaja el servicio.'})));
  stageList.replaceChildren(...nodes);update();if(focusPath)bindings.get(focusPath)?.focus();
 }
 form.addEventListener('submit',event=>{event.preventDefault();if(busy||typeof onSave!=='function')return;attempted=true;update();const errors=validate(model,assigneeOptions,initial);if(errors.length){bindings.get(errors[0].path)?.focus();return;}if(!dirty()||(lockedFirm&&model.firm_key!==lockedFirm))return;onSave(normalized(model));});
 renderStages(new Set(snapshot?.open||[]));
 if(snapshot?.focus)queueMicrotask(()=>{
  if(!root.isConnected)return;const saved=snapshot.focus;
  let target=saved.name?[...root.querySelectorAll('[name]')].find(n=>n.name===saved.name):saved.action?[...root.querySelectorAll('[data-cs-action]')].find(n=>n.getAttribute('data-cs-action')===saved.action):saved.heading?root.querySelector('h1'):null;
  if(target?.disabled)target=root.querySelector('h1');if(!target)return;
  if(target.tagName==='H1')target.tabIndex=-1;target.focus();if(target.type==='text'&&Number.isInteger(saved.start))target.setSelectionRange(saved.start,saved.end);
 });
 return root;
}
