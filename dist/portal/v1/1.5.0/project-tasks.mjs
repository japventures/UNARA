import {FIRMS,STATUSES} from '../1.3.0/model.mjs';
export function taskPhase(task,today){
 if(task.status==='completed')return {key:'completed',label:'Completada'};
 if(task.status==='not_applicable')return {key:'not_applicable',label:'No aplica'};
 if(task.status==='blocked')return {key:'blocked',label:'Bloqueada'};
 if(task.due_on&&task.due_on<today)return {key:'late',label:'Atrasada'};
 if(task.status==='in_progress'||task.starts_on&&task.starts_on<=today)return {key:'progress',label:'En curso'};
 return {key:'upcoming',label:'Por iniciar'};
}
export function renderProjectTasks({document,project,services=[],stages=[],tasks=[],view={},busy=false,nowDate,onViewChange,onSave,onAdd,onServices}={}){
 const el=(tag,props={},...children)=>{const n=document.createElement(tag);for(const[k,v]of Object.entries(props)){if(k==='text')n.textContent=String(v??'');else if(k==='class')n.className=v;else if(k in n)n[k]=v;else n.setAttribute(k,String(v));}for(const c of children.flat())if(c!=null)n.append(c.nodeType?c:document.createTextNode(String(c)));return n;};
 const button=(text,fn,cls='ps-secondary')=>{const n=el('button',{type:'button',text,class:cls,disabled:busy||typeof fn!=='function'});n.addEventListener('click',()=>{if(!n.disabled)fn();});return n;};
 const own=services.filter(x=>x.project_id===project.id&&x.active),ids=new Set(own.map(x=>x.id)),stageRows=stages.filter(x=>ids.has(x.service_id)),stageMap=new Map(stageRows.map(x=>[x.id,x])),serviceMap=new Map(own.map(x=>[x.id,x])),ownTasks=tasks.filter(x=>stageMap.has(x.stage_id));
 const local={service:view.service||'all',phase:view.phase||'pending',drafts:structuredClone(view.drafts||{}),addOpen:view.addOpen===true,newTask:{stage_id:'',title:'',starts_on:'',due_on:'',assignee_label:'',...view.newTask}};
 const remember=()=>onViewChange?.(structuredClone(local));
 const root=el('section',{class:'unara-project-tasks','aria-label':'Tareas del proyecto'}),list=el('div');
 root.append(el('header',{class:'ps-header'},el('div',{},el('h2',{text:'Tareas'}),el('p',{class:'ps-muted',text:'Por iniciar, en curso y atrasadas según sus fechas y seguimiento.'})),button('Agregar tarea',()=>{local.addOpen=!local.addOpen;addForm.hidden=!local.addOpen;remember();},'ps-primary')));
 const filters=el('nav',{class:'pt-filters','aria-label':'Filtros de tareas'}),svc=el('select',{'aria-label':'Servicio de las tareas',disabled:busy},el('option',{value:'all',text:'Todos los servicios'}),...own.map(s=>el('option',{value:s.id,text:FIRMS[s.firm_key]+' · '+s.title}))),phase=el('select',{'aria-label':'Estado de las tareas',disabled:busy},...Object.entries({pending:'Pendientes',all:'Todas',upcoming:'Por iniciar',progress:'En curso',late:'Atrasadas',blocked:'Bloqueadas',completed:'Completadas'}).map(([value,text])=>el('option',{value,text})));svc.value=local.service;phase.value=local.phase;
 for(const n of [svc,phase])n.addEventListener('change',()=>{local.service=svc.value;local.phase=phase.value;remember();renderList();});filters.append(svc,phase);root.append(filters);
 const addForm=el('form',{class:'ps-add-panel',hidden:!local.addOpen}),addFeedback=el('p',{class:'ps-error',role:'alert',hidden:true});
 const stageSelect=el('select',{'aria-label':'Etapa de la tarea',disabled:busy},el('option',{value:'',text:'Selecciona una etapa'}),...stageRows.map(s=>el('option',{value:s.id,text:serviceMap.get(s.service_id).title+' · '+s.title})));stageSelect.value=local.newTask.stage_id;
 const field=(label,node)=>el('label',{class:'ps-field'},el('span',{text:label}),node);
 const inputs={};for(const[key,type]of [['title','text'],['starts_on','date'],['due_on','date'],['assignee_label','text']]){const n=el('input',{type,value:local.newTask[key],maxLength:key==='title'?500:240,disabled:busy});n.addEventListener('input',()=>{local.newTask[key]=n.value;remember();});inputs[key]=n;}
 stageSelect.addEventListener('change',()=>{local.newTask.stage_id=stageSelect.value;remember();});
 addForm.append(el('h3',{text:'Nueva tarea'}),field('Etapa',stageSelect),field('Tarea',inputs.title),el('div',{class:'ps-form-grid'},field('Inicio',inputs.starts_on),field('Vencimiento',inputs.due_on),field('Responsable',inputs.assignee_label)),addFeedback,el('button',{type:'submit',class:'ps-primary',text:'Guardar tarea',disabled:busy||!stageRows.length}));
 addForm.addEventListener('submit',event=>{event.preventDefault();if(busy)return;const x={...local.newTask};if(!stageMap.has(x.stage_id)||!x.title.trim()||(x.starts_on&&x.due_on&&x.due_on<x.starts_on)){addFeedback.textContent='Selecciona una etapa, escribe la tarea y revisa las fechas.';addFeedback.hidden=false;return;}onAdd?.({...x,title:x.title.trim()});});
 if(!stageRows.length)addForm.append(el('p',{class:'ps-muted',text:'Activa un servicio con su plantilla para cargar las etapas.'}),button('Ver servicios',onServices));root.append(addForm,list);
 function renderList(){list.replaceChildren();const rows=ownTasks.filter(t=>{const s=stageMap.get(t.stage_id);if(local.service!=='all'&&s.service_id!==local.service)return false;const p=taskPhase(t,nowDate).key;return local.phase==='all'||local.phase==='pending'?!['completed','not_applicable'].includes(p)||local.phase==='all':p===local.phase;}).sort((a,b)=>(a.due_on||'9999').localeCompare(b.due_on||'9999')||stageMap.get(a.stage_id).position-stageMap.get(b.stage_id).position||a.position-b.position);
  if(!rows.length){list.append(el('div',{class:'ps-empty'},el('h3',{text:ownTasks.length?'No hay tareas en este filtro':'Todavía no hay tareas registradas'}),el('p',{text:ownTasks.length?'Prueba otro estado o servicio.':'Al activar un servicio se cargarán las etapas y tareas de su plantilla.'})));return;}
  for(const task of rows){const stage=stageMap.get(task.stage_id),service=serviceMap.get(stage.service_id),p=taskPhase(task,nowDate),draft=local.drafts[task.id]||{revision:task.revision,status:task.status,title:task.title,starts_on:task.starts_on||'',due_on:task.due_on||'',assignee_label:task.assignee_label||''};local.drafts[task.id]=draft;
   const row=el('article',{class:'pt-row'},el('div',{},el('strong',{text:task.title}),el('small',{text:FIRMS[service.firm_key]+' · '+service.title+' · '+stage.title}),el('small',{text:(task.starts_on?'Inicio '+task.starts_on+' · ':'')+(task.due_on?'Vence '+task.due_on:'Sin vencimiento')})),el('span',{class:'pt-state','data-phase':p.key,text:p.label}));
   const status=el('select',{'aria-label':'Seguimiento de '+task.title,disabled:busy},...Object.entries({...STATUSES,pending:'Por iniciar',in_progress:'En curso'}).map(([value,text])=>el('option',{value,text})));status.value=draft.status;status.addEventListener('change',()=>{draft.status=status.value;remember();});row.append(status);
   const details=el('details',{},el('summary',{text:'Editar tarea y guardar seguimiento'})),form=el('form',{class:'pt-edit'}),fields={};
   for(const[key,label,type]of [['title','Tarea','text'],['starts_on','Inicio','date'],['due_on','Vencimiento','date'],['assignee_label','Responsable','text']]){const input=el('input',{type,value:draft[key],maxLength:key==='title'?500:240,disabled:busy});input.addEventListener('input',()=>{draft[key]=input.value;remember();});fields[key]=input;form.append(field(label,input));}
   const error=el('p',{class:'ps-error',role:'alert',hidden:true});form.append(el('button',{type:'submit',class:'ps-primary',text:'Guardar tarea',disabled:busy}),error);
   form.addEventListener('submit',event=>{event.preventDefault();if(busy)return;if(!draft.title.trim()||(draft.starts_on&&draft.due_on&&draft.due_on<draft.starts_on)){error.textContent='Revisa el nombre y las fechas de la tarea.';error.hidden=false;return;}onSave?.({...task,revision:draft.revision},{...draft,title:draft.title.trim()});});details.append(form);row.append(details);list.append(row);
  }
 }
 renderList();return root;
}
