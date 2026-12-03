import {readPublicConfiguration} from './configuration.mjs';
import {createAuth} from './auth.mjs';
import {createData} from './data.mjs';
import {FIRMS,STATUSES,progress,projectTasks,serviceTasks,nextTask,checkService,plannedWindow} from './model.mjs';
import {saveAndRefresh} from './operations.mjs';
const root=document.querySelector('#app');
const el=(tag,props={},...children)=>{const n=document.createElement(tag);for(const[k,v]of Object.entries(props)){if(k.startsWith('on'))n.addEventListener(k.slice(2),v);else if(k==='class')n.className=v;else if(k==='text')n.textContent=v;else if(k in n)n[k]=v;else n.setAttribute(k,v);}for(const c of children.flat())if(c!=null)n.append(c.nodeType?c:document.createTextNode(String(c)));return n;};
const button=(text,action,secondary=false)=>el('button',{type:'button',text,onclick:action,class:secondary?'secondary':''});
function field(label,name,type='text',options,maxLength=240){const input=options?el('select',{name},options.map(([value,text])=>el('option',{value,text}))):el('input',{name,type,required:name==='title',maxLength});if(type==='number'){input.min='0';input.max='36';input.step='any';}return el('label',{},label,input);}
const notice=(text,error=false)=>el('p',{class:'notice'+(error?' error':''),role:error?'alert':'status',text});
const format=p=>p.percent===null?'Sin tareas aplicables':p.percent+'% · '+p.completed+'/'+p.total+' completadas';
let auth,api,state={status:'loading'},data=null,projectId=null,serviceId=null,message='',busy=false,epoch=0;
const drafts=new Map(); // Sólo memoria de esta sesión; nunca contraseñas ni datos entre cuentas.
let draftOwnerId=null;
function renderAuth(){
 root.replaceChildren();const card=el('section',{class:'card auth'},el('h1',{text:'Acceso UNARA'}));root.append(card);
 if(state.status==='loading'){card.append(el('p',{text:'Verificando acceso…'}));return;}
 if(state.message)card.append(notice(state.message,state.status==='error'));
 if(state.status==='needs_mfa'){
   card.append(el('p',{text:'Confirma el segundo factor de tu cuenta.'}));
   if(state.factors.length){const f=el('form',{},field('Autenticador','factor','text',state.factors.map(x=>[x.id,x.friendly_name])),field('Código de seis dígitos','code'),el('button',{text:'Verificar',type:'submit'}));f.elements.code.inputMode='numeric';f.elements.code.autocomplete='one-time-code';f.onsubmit=e=>{e.preventDefault();void auth.verify(f.elements.factor.value,f.elements.code.value);f.elements.code.value='';};card.append(f);}
   card.append(button('Cerrar sesión',()=>auth.signOut(),true));return;
 }
 const f=el('form',{},field('Correo','email','email'),field('Contraseña','password','password'),el('button',{text:'Entrar',type:'submit'}));
 f.elements.email.required=true;f.elements.email.autocomplete='username';f.elements.password.required=true;f.elements.password.autocomplete='current-password';
 f.onsubmit=e=>{e.preventDefault();const email=f.elements.email.value,password=f.elements.password.value;f.elements.password.value='';void auth.signIn(email,password);};card.append(f);
}
async function reload(ticket=epoch){
 try{if(!await api.isAdmin(state.user.id)){if(ticket===epoch){data=null;root.replaceChildren(el('section',{class:'card'},el('h1',{text:'Cuenta verificada'}),notice('Tu cuenta no tiene acceso administrativo a este entorno.'),button('Cerrar sesión',()=>auth.signOut())));}return false;}
 const result=await api.load();if(ticket!==epoch||state.status!=='ready')return false;data=result;
 if(!data.projects.some(p=>p.id===projectId)){projectId=null;serviceId=null;}render();return true;
 }catch{if(ticket===epoch){data=null;root.replaceChildren(el('section',{class:'card'},el('h1',{text:'No se pudo consultar el entorno'}),notice('Comprueba la configuración y la instalación aprobada de la base.',true),button('Reintentar consulta',()=>reload()),button('Cerrar sesión',()=>auth.signOut(),true)));}return false;}
}
async function save(operation){if(busy||state.status!=='ready')return;const ticket=epoch;busy=true;message='Guardando…';render();return saveAndRefresh({write:operation,refresh:()=>reload(ticket),isCurrent:()=>ticket===epoch&&state.status==='ready',onSaved:()=>{message='Guardado.';render();},onError:e=>{message=e.message||'No se pudo confirmar el guardado.';render();},onFinally:()=>{busy=false;if(state.status==='ready'&&data)render();}});}
function addForm(key,label,fields,action,defaults={},context={}){
 const stored=drafts.get(key),values=stored?.values||defaults,base=stored?.context||context;
 const details=el('details',{open:stored?.open||false},el('summary',{text:label}));
 const form=el('form',{class:'grid'},...fields,el('button',{type:'submit',text:'Guardar',disabled:busy}));
 for(const input of form.elements){if(input.name&&Object.hasOwn(values,input.name))input.value=values[input.name]??'';input.disabled=busy;}
 const remember=()=>drafts.set(key,{values:Object.fromEntries(new FormData(form)),context:base,open:details.open});
 form.addEventListener('input',remember);form.addEventListener('change',remember);
 details.addEventListener('toggle',()=>{if(details.isConnected&&!busy)remember();});
 form.onsubmit=e=>{e.preventDefault();if(busy)return;remember();const input=Object.fromEntries(new FormData(form));void save(async()=>{const result=await action(input,base);drafts.delete(key);return result;});};
 const discard=button('Descartar cambios',()=>{drafts.delete(key);render();},true);discard.disabled=busy;form.append(discard);
 details.append(form);return details;
}
function render(){if(state.status!=='ready'||!data)return;root.replaceChildren();
 const top=el('div',{class:'toolbar'},el('div',{},el('p',{class:'muted',text:'Administración interna'}),el('h1',{text:projectId?'Expediente':'Expedientes'})),el('div',{class:'row'},button('Actualizar',()=>reload(),true),button('Cerrar sesión',()=>auth.signOut(),true)));root.append(top);if(message)root.append(notice(message));
 if(!projectId){
  root.append(addForm('project:new','Crear expediente',[field('Nombre del proyecto','title'),field('Modalidad Northreach','development_route','text',[['','Por definir'],['shovel_ready','Shovel Ready'],['from_scratch','Desde cero']]),field('Destino del inmueble','disposition','text',[['undecided','Por decidir'],['sell','Vender'],['retain','Conservar']])],input=>api.createProject(input)));
  const list=el('div',{class:'project-list'});for(const p of data.projects.filter(p=>p.status==='active')){const tasks=projectTasks(data,p.id),n=nextTask(tasks);list.append(el('article',{class:'card'},el('h2',{text:p.title}),el('p',{class:'badge',text:format(progress(tasks))}),el('p',{text:n?'Siguiente: '+n.title:'Sin tareas pendientes registradas.'}),button('Abrir expediente',()=>{projectId=p.id;serviceId=null;message='';render();})));}
  root.append(list);if(!list.children.length)root.append(notice('Todavía no hay expedientes activos. Crea el primero.'));return;
 }
 const project=data.projects.find(p=>p.id===projectId),services=data.services.filter(s=>s.project_id===projectId&&s.active);if(!project)return;
 root.append(button('Todos los expedientes',()=>{projectId=null;serviceId=null;message='';render();},true),el('h2',{text:project.title}));
 const edit=addForm('project:'+project.id+':edit','Datos del expediente',[field('Nombre del proyecto','title'),field('Modalidad Northreach','development_route','text',[['','Por definir'],['shovel_ready','Shovel Ready'],['from_scratch','Desde cero']]),field('Destino del inmueble','disposition','text',[['undecided','Por decidir'],['sell','Vender'],['retain','Conservar']])],input=>api.updateProject(project,input),project);root.append(edit);
 const next=nextTask(projectTasks(data,projectId));if(next)root.append(el('section',{class:'card'},el('strong',{text:'Próxima tarea'}),el('p',{text:next.title}),el('p',{class:'muted',text:(next.due_on||'Sin fecha')+' · '+(next.assignee_label||'Sin responsable')})));
 if(services.length){const horizon=Math.min(36,Math.max(12,...services.map(s=>Math.ceil(Number(s.end_month)||0))));const timeline=el('section',{class:'card timeline'},el('h2',{text:'Cronograma por meses'}),el('p',{class:'muted',text:'Plazos previstos; el relleno indica tareas completadas. Sin plazo, no se dibuja duración.'}));timeline.append(el('div',{class:'timeline-row'},el('span',{text:'Servicio'}),el('div',{class:'months'},Array.from({length:horizon+1},(_,i)=>el('span',{text:'M'+i}))),el('span',{text:'Avance'})));
 for(const s of services){const p=progress(serviceTasks(data,s.id)),track=el('div',{class:'track'});track.style.backgroundImage='linear-gradient(90deg,var(--line) 1px,transparent 1px)';track.style.backgroundSize=(100/horizon)+'% 100%';if(Number.isFinite(Number(s.start_month))&&Number.isFinite(Number(s.end_month))&&s.start_month!==null&&s.end_month!==null){const start=Math.min(horizon,Number(s.start_month)),end=Math.min(horizon,Number(s.end_month)),bar=el('div',{class:'bar',title:'Tramo previsto; avance por tareas'});bar.style.left=(start/horizon*100)+'%';bar.style.width=(Math.max(0,end-start)/horizon*100)+'%';const fill=el('div',{class:'bar-fill'});fill.style.width=(p.percent??0)+'%';bar.append(fill);track.append(bar);}else track.append(el('span',{class:'muted',text:'Plazo por definir'}));timeline.append(el('div',{class:'timeline-row'},el('span',{text:s.title}),track,el('span',{text:p.percent===null?'—':p.percent+'%'})));}for(const row of timeline.querySelectorAll('.timeline-row'))row.style.gridTemplateColumns=`180px minmax(${horizon*48}px,1fr) 80px`;root.append(timeline);}
 root.append(addForm('project:'+project.id+':service','Agregar servicio',[field('Empresa','firm_key','text',Object.entries(FIRMS).filter(([key])=>key!=='casa_norte')),field('Nombre del servicio','title'),field('Mes inicial · opcional','start_month','number'),field('Mes de cierre · opcional','end_month','number')],input=>{checkService(project,data.services,input.firm_key);return api.createService({...input,project_id:project.id,...plannedWindow(input.firm_key,input.start_month,input.end_month)});}));
 if(!services.some(s=>s.id===serviceId))serviceId=services[0]?.id||null;
 const folders=el('nav',{class:'folders','aria-label':'Servicios del expediente'});for(const s of services){const b=button(FIRMS[s.firm_key]+' · '+s.title,()=>{serviceId=s.id;render();});b.setAttribute('aria-pressed',String(serviceId===s.id));b.append(el('small',{text:format(progress(serviceTasks(data,s.id)))}));folders.append(b);}root.append(folders);
 if(!services.length){root.append(notice('Agrega los servicios contratados y después sus etapas.'));return;}if(!services.some(s=>s.id===serviceId))serviceId=services[0].id;
 const service=services.find(s=>s.id===serviceId);const box=el('section',{class:'card'},el('h2',{text:service.title}),el('p',{class:'muted',text:format(progress(serviceTasks(data,service.id)))}));
 box.append(addForm('service:'+service.id+':stage','Agregar etapa',[field('Nombre de la etapa','title')],input=>api.createStage({...input,service_id:service.id,position:data.stages.filter(s=>s.service_id===service.id).length+1})));
 for(const stage of data.stages.filter(s=>s.service_id===service.id)){box.append(el('h3',{text:stage.title}));for(const task of data.tasks.filter(t=>t.stage_id===stage.id)){const select=el('select',{'aria-label':'Estado de '+task.title,disabled:busy},Object.entries(STATUSES).map(([value,text])=>el('option',{value,text,selected:value===task.status})));select.onchange=()=>void save(()=>api.updateTask(task,select.value));box.append(el('div',{class:'task'},el('div',{},el('strong',{text:task.title}),el('p',{class:'muted',text:(task.due_on||'Sin fecha')+' · '+(task.assignee_label||'Sin responsable')})),select));
 box.append(addForm('task:'+task.id+':edit','Editar tarea: '+task.title,[field('Tarea','title','text',undefined,500),field('Fecha objetivo','due_on','date'),field('Responsable','assignee_label')],(input,base)=>api.updateTaskDetails({...task,revision:base.revision},input),task,{revision:task.revision}));}
 box.append(addForm('stage:'+stage.id+':task','Agregar tarea a '+stage.title,[field('Tarea','title','text',undefined,500),field('Fecha objetivo','due_on','date'),field('Responsable','assignee_label')],input=>api.createTask({...input,stage_id:stage.id,position:data.tasks.filter(t=>t.stage_id===stage.id).length+1})));}root.append(box);
}
async function boot(){
 try{const result=await fetch('app-config.json',{cache:'no-store'});if(!result.ok)throw Error();const cfg=readPublicConfiguration(await result.json());
 const {createClient}=await import('./vendor/supabase-js-2.119.2.mjs');
 const client=createClient(cfg.supabaseUrl,cfg.publishableKey,{auth:{persistSession:true,autoRefreshToken:true,detectSessionInUrl:false}});api=createData(client);
 auth=createAuth(client,next=>{if(next.status!=='loading'){const confirmedId=next.user?.id??null;if(next.status==='signedout'||next.status==='error'||!confirmedId||(draftOwnerId!==null&&confirmedId!==draftOwnerId)){drafts.clear();draftOwnerId=null;}if(next.status==='ready')draftOwnerId=confirmedId;}state=next;const ticket=++epoch;if(next.status==='ready'){message='';root.replaceChildren(notice('Consultando expedientes…'));void reload(ticket);}else{data=null;projectId=null;serviceId=null;renderAuth();}});await auth.start();
 }catch{root.replaceChildren(el('section',{class:'card auth'},el('h1',{text:'UNARA · Portal interno'}),notice('El portal no está disponible en este momento. No se cargaron datos.'),el('p',{class:'muted',text:'Vuelve a intentarlo en unos minutos. Si continúa, contacta a UNARA.'})));}
}
void boot();
