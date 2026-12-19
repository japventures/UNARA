import {previewFor} from './demo-coordinator.mjs';
import {buildProjectTaskModel,groupProjectTaskRows,projectTaskCounts,reconcileProjectStatusDraft,PROJECT_TASK_STATUSES,PROJECT_TASK_FIRMS} from './project-task-model.mjs';

/** Shared, presentation-only project task list. No RPC, storage or parent writes.
 * Props: document,project,services,stages,tasks,operationalTasks,firmKey=null,
 * allowedFirmKeys=null,nowDate,busy=false,blocked=false,pending=false,message,
 * view={tab:'active'|'completed',source:'all'|'services'|'independent',query,
 * showSubtasks:boolean,expandedGroups:{[key]:bool},expandedStages:{[key]:bool},
 * statusDrafts:{[typedKey]:{revision,status,baseStatus}}}, onViewChange,
 * canCreate=false,onCreate,onRefresh,isCurrent,
 * canChangeServiceStatus(task,service),canChangeOperationalStatus(task),
 * canEditServiceTask(task,service),canEditOperationalTask(task),
 * onSaveServiceStatus(task,next),onSaveOperationalStatus(task,next),
 * onEditServiceTask(task,service),onEditOperationalTask(task).
 * can* callbacks must explicitly return true; omitted means disabled.
 * Status saves are explicit and carry the draft's ORIGINAL revision/base status.
 * Detail editors and status guards remain the canonical host's responsibility.
 * A terminal No aplica row appears under Completadas, separately counted/labeled;
 * it never becomes a completed task or inflates completion percentages.
 */
let workspaceSerial=0;
export function renderProjectTaskWorkspace({document:doc,project,services=[],stages=[],tasks=[],operationalTasks=[],firmKey=null,allowedFirmKeys=null,nowDate,view={},busy=false,blocked=false,pending=false,message='',canCreate=false,onCreate,onRefresh,isCurrent,onViewChange,canChangeServiceStatus,canChangeOperationalStatus,canEditServiceTask,canEditOperationalTask,onSaveServiceStatus,onSaveOperationalStatus,onEditServiceTask,onEditOperationalTask}={}){
 if(!doc?.createElement)throw TypeError('Falta el documento para mostrar las tareas del proyecto.');
 const el=(tag,props={},...children)=>{const node=doc.createElement(tag);for(const[key,value]of Object.entries(props)){if(key==='text')node.textContent=String(value??'');else if(key==='class')node.className=value;else if(key in node)node[key]=value;else node.setAttribute(key,String(value));}for(const child of children.flat())if(child!==null&&child!==undefined)node.append(child.nodeType?child:doc.createTextNode(String(child)));return node;};
 const root=el('section',{class:'project-task-workspace ptw','aria-label':'Tareas del proyecto','data-project-task-workspace':project?.id||'','aria-busy':String(busy)});
 const live=()=>{if(!root.isConnected)return false;try{return typeof isCurrent!=='function'||isCurrent()===true;}catch{return false;}};
 const locked=busy||blocked||Boolean(pending)||!project?.id;
 const permit=(fn,...args)=>{try{return typeof fn==='function'&&fn(...args)===true;}catch{return false;}};
 const button=(label,fn,{disabled=false,key='',className=''}={})=>{const b=el('button',{type:'button',class:'ptw-button'+(className?' '+className:''),disabled:disabled||typeof fn!=='function','aria-disabled':String(disabled||typeof fn!=='function'),text:label,...(key?{'data-focus-key':key}:{})});b.addEventListener('click',()=>{if(!b.disabled&&live())fn();});return b;};
 const idPrefix='ptw-'+(++workspaceSerial)+'-';
 const icon=open=>el('span',{class:'ptw-sign','aria-hidden':'true',text:open?'−':'+'});
 const clone=value=>structuredClone(value);
 const local={tab:view.tab==='completed'?'completed':'active',source:['all','services','independent'].includes(view.source)?view.source:'all',query:typeof view.query==='string'?view.query:'',showSubtasks:view.showSubtasks!==false,expandedGroups:{...view.expandedGroups},expandedStages:{...view.expandedStages},statusDrafts:clone(view.statusDrafts||{})};
 const remember=()=>{if(typeof onViewChange==='function'&&live())onViewChange(clone(local));};
 const model=buildProjectTaskModel({project,services,stages,tasks,operationalTasks,firmKey,allowedFirmKeys,nowDate});
 root.append(el('header',{class:'ptw-heading'},el('div',{},el('h2',{text:'Tareas'}),el('p',{text:'Las actividades del proyecto, en un solo lugar.'})),el('div',{class:'ptw-heading-actions'},button('Actualizar',onRefresh,{disabled:busy,key:'project-tasks:refresh'}),button('Nueva tarea',onCreate,{disabled:locked||canCreate!==true,className:'ptw-button--primary',key:'project-tasks:create'}))));
 if(message)root.append(el('p',{class:'ptw-notice',role:'status',text:message}));
 if(pending)root.append(el('p',{class:'ptw-notice',role:'status',text:'Hay un guardado pendiente de confirmar. No se enviarán otros cambios hasta consultar su resultado.'}));
 const folders=el('nav',{class:'ptw-folders','aria-label':'Estado de las tareas'}),tabButtons=new Map();
 for(const[key,label]of [['active','Activas'],['completed','Completadas']]){const b=button(label,()=>{local.tab=key;paint();remember();},{disabled:busy,key:'project-tasks:tab:'+key});b.setAttribute('data-task-tab',key);tabButtons.set(key,b);folders.append(b);}root.append(folders);
 const search=el('input',{type:'search',name:'project_task_query',value:local.query,maxLength:240,placeholder:'Buscar tarea, servicio o responsable','aria-label':'Buscar tareas',disabled:busy,'data-focus-key':'project-tasks:query'});
 const sources=el('nav',{class:'ptw-sources','aria-label':'Origen de las tareas'}),sourceButtons=new Map();
 for(const[key,label]of [['all','Todas'],['services','De servicios'],['independent','Independientes']]){const b=button(label,()=>{local.source=key;paint();remember();},{disabled:busy,key:'project-tasks:source:'+key});b.setAttribute('data-task-source',key);sourceButtons.set(key,b);sources.append(b);}
 const toggleAll=button('',()=>{local.showSubtasks=toggleAll.getAttribute('aria-expanded')!=='true';local.expandedGroups={};local.expandedStages={};paint();remember();},{disabled:busy,key:'project-tasks:subtasks:all'});toggleAll.setAttribute('data-subtasks-toggle','all');
 root.append(el('div',{class:'ptw-toolbar'},sources,el('label',{class:'ptw-search'},el('span',{class:'ptw-visually-hidden',text:'Buscar tareas'}),search),toggleAll));
 const count=el('p',{class:'ptw-count',role:'status','aria-live':'polite'}),list=el('div',{class:'ptw-groups'});root.append(count,list);
 const expandedGroup=key=>Object.hasOwn(local.expandedGroups,key)?local.expandedGroups[key]===true:local.showSubtasks;
 const expandedStage=key=>Object.hasOwn(local.expandedStages,key)?local.expandedStages[key]===true:local.showSubtasks;
 const fold=value=>String(value??'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLocaleLowerCase('es').trim();
 function filtered(){const query=fold(local.query);return model.rows.filter(row=>(local.source==='all'||(local.source==='services'?row.domain==='service':row.domain==='operational'))&&(!query||fold([row.task.title,row.origin,row.stage?.title,row.service?.title,row.task.assignee_label||previewFor(row.task,row.service),row.task.assignment?.label,PROJECT_TASK_FIRMS[row.firmKey]].filter(Boolean).join(' ')).includes(query)));}
 function paint(){
  const focused=root.contains(doc.activeElement)?doc.activeElement.getAttribute?.('data-focus-key'):null;
  const rows=filtered(),counts=projectTaskCounts(rows),selected=rows.filter(row=>local.tab==='active'?!['completed','not_applicable'].includes(row.task.status):['completed','not_applicable'].includes(row.task.status));
  for(const[key,b]of tabButtons){b.setAttribute('aria-current',local.tab===key?'page':'false');b.textContent=key==='active'?'Activas ('+counts.active+')':'Completadas ('+counts.completed+')';if(key==='completed')b.title=counts.completed+' completadas · '+counts.notApplicable+' no aplica';}
  for(const[key,b]of sourceButtons)b.setAttribute('aria-pressed',String(local.source===key));
  const groups=groupProjectTaskRows(selected),servicesShown=groups.filter(g=>g.domain==='service');
  const allOpen=servicesShown.length>0&&servicesShown.every(g=>expandedGroup(g.key)&&g.stages.every(s=>expandedStage(s.key)));
  toggleAll.hidden=busy||!servicesShown.length;
  toggleAll.replaceChildren(icon(allOpen),doc.createTextNode(allOpen?'Ocultar todas las subtareas':'Mostrar todas las subtareas'));
  toggleAll.setAttribute('aria-expanded',String(allOpen));
  count.textContent=local.tab==='active'?counts.active+' activas · '+counts.completed+' completadas · '+counts.notApplicable+' no aplica':counts.completed+' completadas · '+counts.notApplicable+' no aplica';
  list.replaceChildren();
  if(busy){list.append(el('p',{class:'ptw-empty',role:'status',text:'Actualizando las tareas autorizadas…'}));return;}
  if(!selected.length){list.append(el('div',{class:'ptw-empty'},el('h3',{text:local.tab==='active'?'No hay tareas activas en esta selección':'No hay tareas cerradas en esta selección'}),el('p',{text:'Puedes cambiar el origen o la búsqueda.'})));return;}
  const allGroups=new Map(groupProjectTaskRows(rows).map(group=>[group.key,group]));
  let panelIndex=0;
  for(const group of groups){
   const full=allGroups.get(group.key),wrapper=el('section',{class:'ptw-group','data-task-group':group.key}),heading=el('header',{class:'ptw-group-heading'},el('div',{},el('span',{class:'ptw-origin',text:group.domain==='service'?group.origin:'Independientes'}),el('h3',{text:group.label}),el('p',{text:full.counts.active+' activas · '+full.counts.completed+' completadas · '+full.counts.notApplicable+' no aplica'})));
   const body=el('div',{class:'ptw-group-body'});
   if(group.domain==='service'){
    wrapper.setAttribute('data-service-group',group.service.id);
    const expanded=expandedGroup(group.key);
    body.id=idPrefix+(++panelIndex);
    const toggle=button('',()=>{
     local.expandedGroups[group.key]=!expanded;
     // Preserve individual stage choices when opening a service again.
     if(!expanded&&!local.showSubtasks)for(const stage of full.stages){
      if(!Object.hasOwn(local.expandedStages,stage.key))local.expandedStages[stage.key]=true;
     }
     paint();remember();
    },{key:'project-tasks:group:'+group.key,className:'ptw-service-toggle'});
    toggle.append(icon(expanded));
    const action=(expanded?'Cerrar':'Abrir')+' etapas de '+group.label;
    toggle.setAttribute('aria-label',action);toggle.title=action;
    toggle.setAttribute('aria-controls',body.id);toggle.setAttribute('aria-expanded',String(expanded));
    toggle.setAttribute('data-subtasks-toggle',group.key);heading.prepend(toggle);body.hidden=!expanded;
    for(const stage of group.stages){
     const stageRoot=el('section',{class:'ptw-stage','data-stage-group':stage.id}),stageBody=el('div',{class:'ptw-stage-tasks'}),opened=expandedStage(stage.key);
     stageBody.id=idPrefix+(++panelIndex);
     const stageToggle=button('',()=>{
      local.expandedStages[stage.key]=!opened;
      paint();remember();
     },{className:'ptw-stage-toggle',key:'project-tasks:stage:'+stage.key});
     const amount=stage.rows.length;
     stageToggle.append(icon(opened),el('span',{class:'ptw-stage-name',text:stage.title}),
      el('span',{class:'ptw-stage-count',text:amount+(amount===1?' subtarea':' subtareas')}));
     stageToggle.setAttribute('aria-expanded',String(opened));stageToggle.setAttribute('aria-controls',stageBody.id);
     stageBody.hidden=!opened;
     for(const row of stage.rows)stageBody.append(renderRow(row));stageRoot.append(stageToggle,stageBody);body.append(stageRoot);
    }
   }else for(const row of group.rows)body.append(renderRow(row));
   wrapper.append(heading,body);list.append(wrapper);
  }
  if(focused&&root.isConnected&&doc.activeElement!==search){const target=[...root.querySelectorAll('[data-focus-key]')].find(node=>node.getAttribute('data-focus-key')===focused);if(target&&!target.disabled)target.focus();}
 }
 function renderRow(row){
  const task=row.task,service=row.service,legacy=row.domain==='service',reconciled=reconcileProjectStatusDraft(task,local.statusDrafts[row.key]),draft=reconciled.draft;local.statusDrafts[row.key]=draft;
  const canStatus=permit(legacy?canChangeServiceStatus:canChangeOperationalStatus,task,service),canEdit=permit(legacy?canEditServiceTask:canEditOperationalTask,task,service),saveCallback=legacy?onSaveServiceStatus:onSaveOperationalStatus,editCallback=legacy?onEditServiceTask:onEditOperationalTask;
  const waiting=legacy&&task.dependency_blocked===true;
  const allowedStatuses=Object.entries(PROJECT_TASK_STATUSES).filter(([key])=>key!=='not_applicable'||legacy&&(task.optional===true||task.status==='not_applicable'));
  const targetAllowed=()=>allowedStatuses.some(([key])=>key===draft.status)&&(!waiting||['pending','blocked'].includes(draft.status));
  const disabled=()=>locked||!canStatus||typeof saveCallback!=='function'||reconciled.stale||!targetAllowed()||draft.status===draft.baseStatus;
  const dates=row.phase.key==='waiting'
   ? ['Fechas pendientes de la tarea anterior']
   : [task.starts_on?'Inicio '+task.starts_on:null,task.due_on?'Vence '+task.due_on:'Sin vencimiento'];
  const article=el('article',{class:'ptw-task','data-task-domain':row.domain,'data-task-key':row.key,'data-task-id':task.id},el('div',{class:'ptw-task-copy'},el('span',{class:'ptw-origin',text:legacy?'Subtarea':row.origin}),el('h4',{text:task.title}),el('p',{class:'ptw-task-meta',text:[...dates,task.assignee_label||task.assignment?.label||previewFor(task,row.service)||(task.assignment?.kind==='client'?'Cliente':'Sin asignar')].filter(Boolean).join(' · ')})),el('span',{class:'ptw-state','data-phase':row.phase.key,text:row.phase.label}));
  const select=el('select',{'aria-label':'Estado de '+task.title,'data-focus-key':'project-tasks:'+row.key+':status',disabled:locked||!canStatus||typeof saveCallback!=='function'||reconciled.stale},allowedStatuses.map(([value,label])=>el('option',{value,text:label,disabled:waiting&&!['pending','blocked'].includes(value)})));select.value=draft.status;
  select.dataset.ufDirty=String(draft.status!==draft.baseStatus);
  let committing=false;
  const save=button('Guardar',()=>{if(disabled()||!live()||committing)return;const original={...task,revision:draft.revision,status:draft.baseStatus};committing=true;save.disabled=true;
   const reset=()=>{committing=false;if(live())save.disabled=disabled();};
   const uncertain=()=>{
    if(!live())return;
    select.disabled=true;save.disabled=true;
    article.append(el('p',{role:'alert',text:'No se confirmó el cambio. Actualiza las tareas antes de volver a guardar.'}));
   };
   try{Promise.resolve(saveCallback(original,draft.status)).then(reset,uncertain);}
   catch{uncertain();}},{disabled:disabled(),key:'project-tasks:'+row.key+':save'});
  select.addEventListener('change',()=>{if(select.disabled||!live())return;draft.status=select.value;select.dataset.ufDirty=String(draft.status!==draft.baseStatus);local.statusDrafts[row.key]={...draft};save.disabled=disabled();save.setAttribute('aria-disabled',String(save.disabled));remember();});
  article.append(el('div',{class:'ptw-task-actions'},select,save,button('Editar',typeof editCallback==='function'?()=>editCallback(task,service):null,{disabled:locked||!canEdit,key:'project-tasks:'+row.key+':edit'})));
  if(legacy&&task.predecessor_id){const predecessor=model.rows.find(value=>value.domain==='service'&&value.service.id===service.id&&value.task.id===task.predecessor_id);article.append(el('p',{class:'ptw-task-note',text:'Inicia después de: '+(predecessor?.task.title||'Tarea anterior')+(waiting?' · Debe completarse antes de iniciar o completar esta tarea.':task.starts_on||task.due_on?' · Fechas calculadas desde su finalización.':' · Sin fechas asignadas.')}));}
  if(reconciled.stale)article.append(el('div',{class:'ptw-stale'},el('p',{role:'status',text:'La tarea cambió. Conservamos el estado elegido y su revisión original.'}),button('Descartar estado y usar versión actual',()=>{delete local.statusDrafts[row.key];paint();remember();},{disabled:locked,key:'project-tasks:'+row.key+':discard'})));
  return article;
 }
 search.addEventListener('input',()=>{if(search.disabled||!live())return;local.query=search.value;paint();remember();});
 paint();return root;
}
