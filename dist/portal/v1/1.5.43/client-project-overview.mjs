import {FIRMS,progress,projectTasks,serviceTasks} from './model.mjs';

const list=value=>Array.isArray(value)?value:[];
const pending=task=>!['completed','not_applicable'].includes(task.status);
const text=(value,fallback)=>typeof value==='string'&&value.trim()?value.trim():fallback;
function calendar(value){
 if(typeof value!=='string')return null;
 const day=value.trim();if(!/^\d{4}-\d{2}-\d{2}$/.test(day))return null;
 const stamp=Date.parse(day+'T12:00:00Z');
 if(!Number.isFinite(stamp)||new Date(stamp).getUTCFullYear()<1||new Date(stamp).toISOString().slice(0,10)!==day)return null;
 return day;
}
const dateLabel=day=>new Intl.DateTimeFormat('es-MX',{day:'numeric',month:'short',year:'numeric',timeZone:'UTC'}).format(new Date(day+'T12:00:00Z'));
function dueDate(value,today){
 const day=calendar(value);
 if(!day)return {day:null,state:'unknown',label:value==null||value===''?'Sin fecha definida':'Fecha por corregir'};
 const state=!today?'upcoming':day<today?'overdue':day===today?'today':'upcoming';
 return {day,state,label:(state==='overdue'?'Vencida · ':state==='today'?'Hoy · ':'')+dateLabel(day)};
}
function publication(value){
 if(typeof value!=='string'||!calendar(value.slice(0,10)))return {stamp:null,label:'Sin fecha de publicación'};
 const stamp=Date.parse(value);return Number.isFinite(stamp)?{stamp,label:dateLabel(value.slice(0,10))}:{stamp:null,label:'Sin fecha de publicación'};
}
function taskOrder(today){
 return (a,b)=>{const ad=dueDate(a.due_on,today).day,bd=dueDate(b.due_on,today).day;
  if(Boolean(ad)!==Boolean(bd))return ad?-1:1;
  return (ad||'').localeCompare(bd||'')||(Number.isFinite(a.position)?a.position:0)-(Number.isFinite(b.position)?b.position:0)||String(a.id||'').localeCompare(String(b.id||''));
 };
}

/** Presentation over one already-authorized project snapshot. No data/session
 * requests, writes, inferred clients or provider status. Document callbacks get
 * the original approved metadata record, never a reduced reference object.
 */
export function renderProjectOverview({document,data={},projectId,role='client',nowDate,onService,onTask,onDocuments,onTimeline,onDocument,downloadState={}}={}){
 if(!document?.createElement||!['admin','client'].includes(role))throw new TypeError('Falta el contexto de la ficha del proyecto.');
 const el=(tag,props={},...children)=>{const n=document.createElement(tag);for(const[k,v]of Object.entries(props)){if(k==='text')n.textContent=String(v??'');else if(k==='class')n.className=v;else if(k in n)n[k]=v;else n.setAttribute(k,String(v));}for(const child of children.flat())if(child!=null)n.append(child.nodeType?child:document.createTextNode(String(child)));return n;};
 const button=(label,callback,props={})=>{const n=el('button',{type:'button',class:'secondary',text:label,...props,disabled:typeof callback!=='function'||props.disabled===true});n.addEventListener('click',()=>{if(!n.disabled)callback();});return n;};
 const core={projects:list(data.projects),services:list(data.services),stages:list(data.stages),tasks:list(data.tasks)},project=core.projects.find(p=>p.id===projectId);
 const root=el('section',{class:'unara-project-overview','aria-label':'Resumen del proyecto'});
 if(!project){root.append(el('p',{class:'pov-empty',role:'status',text:'Este proyecto no está disponible en la lectura actual.'}));return root;}
 const today=calendar(nowDate)||calendar(new Intl.DateTimeFormat('sv-SE',{timeZone:'America/Mexico_City',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date()));
 const services=core.services.filter(s=>s.project_id===projectId&&s.active===true),tasks=projectTasks(core,projectId),ratio=progress(tasks),open=tasks.filter(pending);
 const serviceProgress=new Map(services.map(service=>[service.id,progress(serviceTasks(core,service.id))]));
 const completeServices=services.filter(service=>serviceProgress.get(service.id).total>0&&serviceProgress.get(service.id).percent===100).length;
 const stageMap=new Map(core.stages.map(stage=>[stage.id,stage])),serviceMap=new Map(services.map(service=>[service.id,service]));
 const scopeFor=task=>({projectId,serviceId:stageMap.get(task.stage_id)?.service_id||null});
 const explicitShares=list(data.taskShares??data.sharing?.client_task_shares);
 const actionIds=new Set(explicitShares.filter(s=>s.active===true&&s.requires_client_action===true&&s.project_id===projectId).map(s=>s.task_id));
 const available=open.filter(task=>task.dependency_blocked!==true),candidates=(role==='client'?available.filter(task=>actionIds.has(task.id)):available).slice().sort(taskOrder(today)),next=candidates[0]||null;
 const summary=el('section',{class:'pov-panel pov-summary'},el('div',{class:'pov-summary-top'},el('div',{},el('h2',{text:role==='client'?'Avance de tareas compartidas':'Avance del proyecto'}),el('p',{class:'pov-muted',text:role==='client'?'Sólo las tareas compartidas contigo.':'Coordinación de los servicios activos.'})),el('strong',{class:'pov-progress-value',text:ratio.percent===null?'—':ratio.percent+'%'})));
 if(ratio.percent!==null)summary.append(el('progress',{max:100,value:ratio.percent,'aria-label':ratio.completed+' de '+ratio.total+' tareas aplicables completadas'}));
 const totals=el('div',{class:'pov-totals'});
 for(const [label,value]of [['Tareas completadas',ratio.completed+'/'+ratio.total],['Tareas pendientes',open.length],['Procesos activos',services.length-completeServices],['Procesos completados',completeServices]])totals.append(el('div',{class:'pov-stat'},el('strong',{text:value}),el('span',{text:label})));
 summary.append(totals,el('p',{class:'pov-scope-note',text:ratio.total?'Avance por tareas aplicables; no representa avance físico de obra.':'Todavía no hay tareas aplicables para calcular el avance.'}));

 const nextPanel=el('section',{class:'pov-panel pov-next'},el('h2',{text:'Próximo paso'}));
 if(next){
  const due=dueDate(next.due_on,today),scope=scopeFor(next),service=serviceMap.get(scope.serviceId);
  nextPanel.append(el('p',{class:'pov-firm',text:FIRMS[service?.firm_key]||service?.title||'Proyecto'}),el('h3',{text:text(next.title,'Tarea sin título')}),el('span',{class:'pov-date','data-state':due.state,text:due.label}),
   el('dl',{class:'pov-detail-list'},el('dt',{text:'Responsable'}),el('dd',{text:text(next.assignee_label,'Responsable por asignar')})),
   button('Abrir tarea',typeof onTask==='function'?()=>onTask(next,scope):undefined));
  if(candidates.length>1)nextPanel.append(el('p',{class:'pov-muted',text:(candidates.length-1)+' '+(role==='client'?'acciones más pendientes de tu parte.':'tareas más por atender.')}));
 }else nextPanel.append(el('h3',{text:role==='client'?'Sin acciones pendientes de tu parte':tasks.length?'Sin tareas pendientes':'Prepara el seguimiento'}),el('p',{class:'pov-muted',text:role==='client'?'El equipo publicará aquí los siguientes pasos que requieran tu participación.':tasks.length?'Las tareas registradas no requieren seguimiento ahora.':'Este proyecto todavía no tiene tareas registradas.'}));

 const processes=el('section',{class:'pov-processes'},el('div',{class:'pov-section-head'},el('h2',{text:'Empresas y procesos'})));
 const grid=el('div',{class:'pov-service-grid'});
 for(const service of services){
  const own=serviceTasks(core,service.id),p=serviceProgress.get(service.id),blocked=own.some(task=>task.status==='blocked'),label=p.total&&p.percent===100?'Completado':blocked?'Requiere atención':p.total?'En seguimiento':'Sin tareas registradas';
  const card=el('article',{class:'pov-panel pov-service','data-service-id':service.id},el('p',{class:'pov-firm',text:FIRMS[service.firm_key]||service.firm_key||'Empresa'}),el('h3',{class:'pov-service-title',text:text(service.title,'Proceso sin título')}),el('div',{class:'pov-service-status'},el('span',{text:label}),el('strong',{text:p.percent===null?'—':p.percent+'%'})));
  if(p.percent!==null)card.append(el('progress',{max:100,value:p.percent,'aria-label':p.completed+' de '+p.total+' tareas aplicables de '+service.title}));
  card.append(el('p',{class:'pov-service-meta',text:p.total?p.completed+'/'+p.total+' tareas completadas':'Sin tareas aplicables'}),button('Ver proceso',typeof onService==='function'?()=>onService(service):undefined,{'aria-label':'Ver proceso: '+service.title}));grid.append(card);
 }
 if(!services.length)grid.append(el('p',{class:'pov-empty',text:'Este proyecto todavía no tiene servicios activos.'}));processes.append(grid);

 const documents=el('section',{class:'pov-panel pov-documents'},el('div',{class:'pov-section-head'},el('h2',{text:'Documentos recientes'}),button('Ver documentos',onDocuments)));
 const originalDocs=role==='admin'?data.sharing?.documents:data.documents;
 if(!Array.isArray(originalDocs))documents.append(el('p',{class:'pov-empty',text:'La fuente de documentos no está disponible en esta lectura.'}));
 else{
  const recent=originalDocs.filter(d=>d.project_id===projectId&&d.active===true).slice().sort((a,b)=>{const ad=publication(a.created_at).stamp,bd=publication(b.created_at).stamp;if((ad!==null)!==(bd!==null))return ad!==null?-1:1;return (bd??0)-(ad??0)||String(a.id||'').localeCompare(String(b.id||''));}).slice(0,3);
  const listNode=el('ul',{class:'pov-doc-list'});
  for(const doc of recent){
   const pub=publication(doc.created_at),state=downloadState[doc.id]||{},callback=role==='client'?typeof onDocument==='function'?()=>onDocument(doc):undefined:onDocuments;
   const label=role==='client'?(state.status==='opening'?'Preparando…':'Descargar'):'Ver documento';
   const copy=el('span',{},el('strong',{text:text(doc.title,text(doc.file_name,'Documento'))}),el('small',{class:'pov-muted',text:pub.label+(role==='admin'?' · '+(doc.shared_with_client===true?'Compartido':'Interno'):'')}));
   const item=el('li',{class:'pov-document','data-document-id':doc.id},copy);
   const action=button(label,callback,{disabled:role==='client'&&state.status==='opening','aria-label':(role==='client'?'Descargar documento: ':'Ver documento: ')+(doc.title||doc.file_name||'Documento')});
   item.append(action);
   if(role==='client'&&state.status==='error')item.append(el('p',{class:'pov-document-error',role:'alert',text:'No se pudo descargar. Vuelve a intentarlo.'}));
   if(role==='client'&&state.status==='ready')item.append(el('p',{class:'pov-muted',role:'status',text:'Documento preparado.'}));
   listNode.append(item);
  }
  if(!recent.length)listNode.append(el('li',{class:'pov-empty',text:role==='client'?'Todavía no hay documentos compartidos en este proyecto.':'Todavía no hay documentos activos en este proyecto.'}));documents.append(listNode);
 }
 documents.append(el('div',{class:'pov-shortcuts'},button('Ver Gantt',onTimeline)));
 root.append(el('div',{class:'pov-layout'},summary,nextPanel,processes,documents));return root;
}
