import {renderWorkView} from './work-view.mjs';
import {FIRMS,progress,projectTasks,serviceTasks} from './model.mjs';

const list=value=>Array.isArray(value)?value:[];
const ratio=result=>result.percent===null?'Sin tareas aplicables':result.percent+'% · '+result.completed+'/'+result.total+' completadas';
function slicedProject(data,project){
 const services=list(data.services).filter(row=>row.project_id===project.id),serviceIds=new Set(services.map(row=>row.id)),stages=list(data.stages).filter(row=>serviceIds.has(row.service_id)),stageIds=new Set(stages.map(row=>row.id));
 return {projects:[project],services,stages,tasks:list(data.tasks).filter(row=>stageIds.has(row.stage_id))};
}

/** Presentation over an already-authorized snapshot. It creates no session,
 * assignment, master client, backend operation or alternate data source.
 */
export function renderProjectWorkView({document,data={},view={},sourceState,taskState,draftStore=new Map(),asOf,canEditTask,onUpdateTask,onNavigate,onRefresh,onBack,readOnly=true}={}){
 if(!document?.createElement)throw new TypeError('Falta el documento de proyectos.');
 const el=(tag,props={},...children)=>{const node=document.createElement(tag);for(const[key,value]of Object.entries(props)){if(key==='text')node.textContent=String(value??'');else if(key==='class')node.className=value;else if(key in node)node[key]=value;else node.setAttribute(key,String(value));}for(const child of children.flat())if(child!=null)node.append(child.nodeType?child:document.createTextNode(String(child)));return node;};
 const core={...data,projects:list(data.projects),services:list(data.services),stages:list(data.stages),tasks:list(data.tasks)},today=asOf||new Intl.DateTimeFormat('sv-SE',{timeZone:'America/Mexico_City',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date());
 let current={section:'projects',projectId:null,projectTab:'overview',workFilters:{},...view,workFilters:{...(view.workFilters||{})}},refreshing=false,feedback='',refreshError=false;
 if(!['projects','work','project'].includes(current.section))current.section='projects';if(!['overview','tasks'].includes(current.projectTab))current.projectTab='overview';
 const root=el('section',{class:'project-work-view','aria-label':'Proyectos y trabajo'}),blocked=()=>refreshing||['loading','saving'].includes(sourceState?.status)||['loading','saving'].includes(taskState?.status);
 const button=(label,action,props={})=>{const node=el('button',{type:'button',class:'secondary',text:label,...props,disabled:Boolean(blocked()||props.disabled)});node.addEventListener('click',()=>{if(!node.disabled)action();});return node;};
 const currentControl=name=>document.querySelector?.('[name="'+name+'"]')||document.root?.querySelector?.('[name="'+name+'"]');
 function focusAfter(name,start,end){const node=name?currentControl(name):(document.querySelector?.('.project-work-heading')||document.root?.querySelector?.('.project-work-heading')||root.querySelector('.project-work-heading'));node?.focus?.();if(name&&typeof node?.setSelectionRange==='function'&&Number.isInteger(start))try{node.setSelectionRange(start,end);}catch{}}
 function go(patch,{focusName=null,start,end}={}){if(blocked())return;const next={...current,...patch,workFilters:{...(patch.workFilters||current.workFilters)}};if(typeof onNavigate==='function'){const result=onNavigate(next);if(result===false)return;}else{current=next;render();}focusAfter(focusName,start,end);}
 const projectLabel=project=>project.title||'Proyecto sin título';
 const openProject=project=>go({section:'project',projectId:project.id,projectTab:'overview'});
 function refreshButton(){if(typeof onRefresh!=='function')return null;return button(sourceState?.status==='error'||refreshError?'Reintentar':'Actualizar',async()=>{if(blocked())return;refreshing=true;refreshError=false;feedback='Consultando proyectos…';render();try{const result=await onRefresh();if(result===false||result?.status==='error'||result?.error)throw Error('unavailable');feedback='Actualización solicitada. Consulta la lectura disponible.';}catch{refreshError=true;feedback='No se pudo confirmar la actualización. Puedes reintentar.';}finally{refreshing=false;render();}});}
 function work(target,project=null){
  const snapshot=project?slicedProject(core,project):core,originalFilters={...current.workFilters},filters={...originalFilters,...(project?{projectId:project.id}:{})};
  if(!Array.isArray(snapshot.clients)||!Array.isArray(snapshot.clientProjects))filters.clientId='all';
  const child=renderWorkView({document,data:snapshot,view:{workFilters:filters},draftStore,asOf:today,taskState,busy:blocked(),onRefresh,canEditTask:readOnly?undefined:canEditTask,onUpdateTask:readOnly?undefined:onUpdateTask,onOpenProject:id=>{const selected=snapshot.projects.find(row=>row.id===id);if(selected)openProject(selected);},onChangeView:(next,meta={})=>{
   const updated={...(next.workFilters||{})};if(project){if(Object.hasOwn(originalFilters,'projectId'))updated.projectId=originalFilters.projectId;else delete updated.projectId;}
   if(!Array.isArray(snapshot.clients)||!Array.isArray(snapshot.clientProjects)){if(Object.hasOwn(originalFilters,'clientId'))updated.clientId=originalFilters.clientId;else delete updated.clientId;}
   const active=document.activeElement,name=meta.reason==='filters'&&active?.name?.startsWith('work_')?active.name:null;go({workFilters:updated},{focusName:name,start:active?.selectionStart,end:active?.selectionEnd});
  }});
  if(readOnly){child.setAttribute('aria-label','Tareas visibles');const heading=child.querySelector('h2');if(heading)heading.textContent='Tareas visibles';}
  if(project){const projectField=child.querySelector('[name="work_projectId"]');if(projectField){projectField.value=project.id;projectField.disabled=true;projectField.setAttribute('aria-label','Proyecto fijado a '+projectLabel(project));}}
  if(!Array.isArray(snapshot.clients)||!Array.isArray(snapshot.clientProjects)){
   const clientFilter=child.querySelector('[name="work_clientId"]');if(clientFilter?.parentNode)clientFilter.parentNode.hidden=true;
   for(const node of child.querySelectorAll('p'))if(node.textContent==='Directorio de clientes no conectado. El filtro de cliente no está disponible.')node.hidden=true;
   for(const row of child.querySelectorAll('tr'))if(row.children.length===7)row.children[1].hidden=true;
  }
  target.append(child);
 }
 function projectOverview(target,project){
  const snapshot=slicedProject(core,project),result=progress(projectTasks(snapshot,project.id)),summary=el('section',{class:'card project-work-summary'},el('h3',{text:readOnly?'Avance de tareas visibles':'Avance de tareas'}),el('strong',{text:ratio(result)}),el('p',{class:'field-help',text:'Tareas completadas sobre tareas aplicables de servicios activos. No mide avance físico.'}));if(result.percent!==null)summary.append(el('progress',{max:100,value:result.percent,'aria-label':result.completed+' de '+result.total+' tareas aplicables completadas'}));target.append(summary);
  const services=el('section',{class:'project-work-services'},el('h3',{text:'Procesos y etapas'}));
  for(const service of snapshot.services){const tasks=serviceTasks(snapshot,service.id),serviceProgress=progress(tasks),panel=el('article',{class:'card project-work-service','data-service-id':service.id},el('h4',{text:(FIRMS[service.firm_key]||service.firm_key||'Empresa no informada')+' · '+(service.title||'Proceso sin título')}),el('p',{class:'field-help',text:service.active===true?'Servicio activo':'Servicio inactivo · consulta'}),el('p',{text:ratio(serviceProgress)})),stages=el('ul');for(const stage of snapshot.stages.filter(row=>row.service_id===service.id)){const rows=snapshot.tasks.filter(row=>row.stage_id===stage.id),p=progress(rows);stages.append(el('li',{'data-stage-id':stage.id},el('strong',{text:stage.title||'Etapa sin título'}),el('span',{text:' · '+ratio(p)})));}if(!stages.children.length)stages.append(el('li',{class:'field-help',text:'Este proceso aún no tiene etapas registradas.'}));panel.append(stages);services.append(panel);}if(!snapshot.services.length)services.append(el('p',{class:'admin-empty',text:'Este proyecto aún no tiene servicios registrados.'}));target.append(services,button('Ver tareas del proyecto',()=>go({section:'project',projectId:project.id,projectTab:'tasks'})));
 }
 function projectDetail(target){const project=core.projects.find(row=>row.id===current.projectId);target.append(button('Volver a proyectos',()=>go({section:'projects',projectId:null,projectTab:'overview'})));if(!project){target.append(el('p',{class:'notice error',role:'alert',text:'El proyecto seleccionado no está disponible en esta lectura.'}));return;}target.append(el('h2',{class:'project-work-heading',tabindex:-1,text:projectLabel(project)}),el('p',{class:'field-help',text:project.status==='archived'?'Proyecto archivado · consulta':'Proyecto del alcance autorizado'}));const tabs=el('nav',{'aria-label':'Secciones del proyecto',class:'project-work-tabs'});for(const[id,label]of [['overview','Resumen'],['tasks','Tareas']])tabs.append(button(label,()=>go({projectTab:id}),{'aria-current':current.projectTab===id?'page':'false'}));target.append(tabs);if(current.projectTab==='tasks')work(target,project);else projectOverview(target,project);}
 function render(){
  root.replaceChildren();const nav=el('nav',{class:'project-work-nav','aria-label':'Navegación de proyectos'});nav.append(button('Proyectos',()=>go({section:'projects',projectId:null,projectTab:'overview'}),{'aria-current':current.section==='projects'||current.section==='project'?'page':'false'}),button('Work',()=>go({section:'work',projectId:null,projectTab:'overview'}),{'aria-current':current.section==='work'?'page':'false'}));if(typeof onBack==='function')nav.append(button('Volver al portal',()=>onBack()));root.append(nav);if(current.section!=='project')root.append(el('h2',{class:'project-work-heading',tabindex:-1,text:current.section==='work'?'Work':'Proyectos'}));const refresh=refreshButton();if(refresh)root.append(refresh);
  if(sourceState?.status==='loading'||taskState?.status==='loading')root.append(el('p',{class:'notice',role:'status',text:'Cargando proyectos…'}));if(sourceState?.status==='saving'||taskState?.status==='saving')root.append(el('p',{class:'notice',role:'status',text:'Guardando tarea…'}));if(sourceState?.status==='error')root.append(el('p',{class:'notice error',role:'alert',text:'No se pudo confirmar la lectura actual. Los datos ya cargados pueden estar incompletos.'}));if(feedback)root.append(el('p',{class:'field-help',role:refreshError?'alert':'status',text:feedback}));
  if(sourceState?.loaded===false){if(sourceState.status!=='loading')root.append(el('p',{class:'admin-empty',text:'Todavía no hay una lectura de proyectos disponible.'}));return;}
  const target=el('div',{class:'project-work-content'});root.append(target);if(current.section==='project'){projectDetail(target);return;}if(current.section==='work'){work(target);return;}
  const cards=el('div',{class:'project-work-list'});for(const project of core.projects){const result=progress(projectTasks(core,project.id)),card=el('article',{class:'card project-work-project','data-project-id':project.id},el('h3',{text:projectLabel(project)}),el('p',{class:'field-help',text:project.status==='archived'?'Archivado':'Activo'}),el('p',{text:(readOnly?'Avance de tareas visibles: ':'Avance de tareas: ')+ratio(result)}),button('Abrir proyecto',()=>openProject(project),{'aria-label':'Abrir proyecto: '+projectLabel(project)}));cards.append(card);}if(!core.projects.length)cards.append(el('p',{class:'admin-empty',text:'No hay proyectos en esta lectura autorizada.'}));target.append(cards);
 }
 render();return root;
}
