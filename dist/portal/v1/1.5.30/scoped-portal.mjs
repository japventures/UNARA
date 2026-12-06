import {createScopedData,mergeScopedWorkspaces} from './scoped-data.mjs';
import {createPortalShell} from '../1.5.17/portal-shell.mjs';
import {renderSettingsCompanyFolders} from '../1.5.14/company-folders.mjs';
import {createHeaderCompanyLogo} from '../1.5.17/company-header-logo.mjs';
import {FIRMS,STATUSES,progress} from '../1.3.0/model.mjs';

// Separate host for scoped members and the empty authenticated shell. It never
// invokes a legacy loader, client preview, document reader, or global Admin API.
export function createScopedPortalController({client,getContext,onChange,onSignOut,onRefreshAccess}={}){
 if(typeof getContext!=='function'||typeof onChange!=='function'||typeof onSignOut!=='function'||typeof onRefreshAccess!=='function')
  throw new TypeError('Falta el contexto del portal.');
 const api=createScopedData(client),drafts=new Map();
 let disposed=false,entry=null,read=0,status='idle',snapshot=null,message='',busy=false,blocked=false,projectId=null,firmKey=null,uiShell=null;
 const context=()=>{try{return getContext()||{};}catch{return {};}};
 const current=(captured=entry)=>{const c=context();return !disposed&&captured!==null&&entry===captured&&c.allowed===true&&c.owner===captured.owner&&c.epoch===captured.epoch;};
 const notify=()=>{if(current())onChange();};
 const clearUI=()=>{uiShell?.dispose();uiShell=null;};
 function reset(){
  ++read;entry=null;status='idle';snapshot=null;message='';busy=false;blocked=false;projectId=null;firmKey=null;drafts.clear();clearUI();
 }
 function adopt(self){
  const c=context();
  if(disposed||!self||!['scoped','shell'].includes(self.mode)||self.owner_id!==c.owner||c.allowed!==true||!Number.isSafeInteger(c.epoch))
   throw new TypeError('Falta un acceso confirmado para este portal.');
  const keep=entry?.owner===c.owner?{projectId,firmKey}:null;
  ++read;entry={owner:c.owner,epoch:c.epoch,self};snapshot=null;status=self.mode==='shell'?'ready':'idle';
  message='';busy=false;blocked=false;drafts.clear();projectId=keep?.projectId||null;firmKey=keep?.firmKey||null;clearUI();notify();
 }
 function workspace(){return snapshot?.workspaces.find(v=>v.firm_key===firmKey)||null;}
 function project(){return snapshot?.projects.find(v=>v.id===projectId)||null;}
 function firmsForProject(id=projectId){
  return (snapshot?.workspaces||[]).filter(w=>w.projects.some(v=>v.id===id)&&w.services.some(v=>v.project_id===id));
 }
 function reconcile(){
  if(!snapshot?.projects.some(v=>v.id===projectId)){projectId=null;firmKey=null;return;}
  const firms=firmsForProject();if(!firms.some(v=>v.firm_key===firmKey))firmKey=firms[0]?.firm_key||null;
 }
 async function load(){
  if(!current()||busy||entry.self.mode!=='scoped')return;
  const captured=entry,ticket=++read,isCurrent=()=>current(captured)&&ticket===read;
  busy=true;status='loading';message='';notify();
  try{
   const next=await api.load(captured.self,isCurrent);if(!isCurrent())return;
   snapshot=next;status='ready';blocked=false;reconcile();message='';drafts.clear();
  }catch(e){if(!isCurrent())return;snapshot=null;status='error';blocked=true;projectId=null;firmKey=null;message=e.message||'No se pudo consultar tu espacio.';}
  finally{if(isCurrent()){busy=false;notify();}}
 }
 function selectProject(id){
  if(!current()||busy||blocked||!snapshot?.projects.some(v=>v.id===id))return;
  projectId=id;firmKey=null;reconcile();notify();
 }
 function showProjects(){
  if(!current()||busy)return;projectId=null;firmKey=null;notify();
 }
 function selectFirm(key){
  if(!current()||busy||blocked||!firmsForProject().some(v=>v.firm_key===key))return;
  firmKey=key;notify();
 }
 function canEdit(w=workspace()){
  return current()&&!busy&&!blocked&&status==='ready'&&entry.self.mode==='scoped'&&
   entry.self.capabilities.can_edit_tasks===true&&w?.can_edit_tasks===true&&
   entry.self.memberships.some(v=>v.firm_key===w.firm_key&&v.role_key==='operator')&&project()?.status==='active';
 }
 async function saveTask(task,selected){
  if(!canEdit()||selected===task.status)return;
  const captured=entry,w=workspace(),firm=w.firm_key,chosenProject=projectId,ticket=++read;
  const isCurrent=()=>current(captured)&&ticket===read&&projectId===chosenProject&&firmKey===firm;
  let acknowledged=false;busy=true;message='Guardando el estado…';notify();
  try{
   const refreshed=await api.setTaskStatus({self:captured.self,firmKey:firm,task,status:selected,isCurrent});
   if(!isCurrent())return;acknowledged=true;
   snapshot=mergeScopedWorkspaces(snapshot.workspaces.map(v=>v.firm_key===firm?refreshed:v));
   drafts.delete(task.id);message='Estado actualizado.';reconcile();
  }catch(e){
   if(!isCurrent())return;
   blocked=acknowledged||e.uncertain===true||e.denied===true||e.code==='scoped_conflict';
   message=acknowledged?'El cambio se guardó, pero falta actualizar la vista. Actualiza el acceso antes de editar otra vez.':e.message||'No se pudo confirmar el cambio.';
   if(e.denied){snapshot=null;status='error';projectId=null;firmKey=null;}
  }finally{if(isCurrent()){busy=false;notify();}else if(current(captured)&&ticket===read){busy=false;notify();}}
 }
 function refreshAccess(){if(!current()||busy)return;onRefreshAccess();}
 function render(document){
  if(!document?.createElement)throw new TypeError('Falta el documento.');
  clearUI();
  const el=(tag,props={},...children)=>{
   const n=document.createElement(tag);for(const[k,v]of Object.entries(props)){
    if(k==='text')n.textContent=v;else if(k==='class')n.className=v;else if(k.startsWith('on'))n.addEventListener(k.slice(2),v);
    else if(k in n)n[k]=v;else n.setAttribute(k,String(v));
   }
   for(const c of children.flat())if(c!=null)n.append(c.nodeType?c:document.createTextNode(String(c)));return n;
  };
  const button=(label,action,secondary=true)=>el('button',{type:'button',text:label,class:secondary?'secondary':'',disabled:busy,onclick:action});
  const root=el('div',{class:'unara-scoped-root'});
  if(!current()){root.append(el('p',{role:'status',text:'Actualizando tu acceso…'}));return root;}
  const c=context(),self=entry.self,selectedProject=project();
  uiShell=createPortalShell({root,admin:false,userEmail:typeof c.email==='string'?c.email:'',
   userFirstName:typeof c.firstName==='string'?c.firstName:'',userLastName:typeof c.lastName==='string'?c.lastName:'',
   onNavigate:self.mode==='scoped'?showProjects:undefined,onSignOut:()=>{if(current())onSignOut();}});
  uiShell.setState({admin:false,staff:true,busy:false,userEmail:typeof c.email==='string'?c.email:'',
   title:selectedProject?.title||'UNARA',canManageCompany:false,canNavigateCompanies:false,clientPreviewAvailable:false});
  uiShell.setCompanyNavigation(false,false,false);uiShell.setContextNavigation(false,false);
  const content=uiShell.content;content.setAttribute('aria-busy',String(busy));
  const controls=el('div',{class:'row'},el('p',{class:'muted',text:typeof c.email==='string'?c.email:''}),button('Actualizar acceso',refreshAccess));
  content.append(controls);
  if(self.mode==='shell'){
   content.append(el('section',{class:'card'},el('h2',{text:'Bienvenido a UNARA'}),el('p',{text:'Tu cuenta todavía no tiene un espacio de trabajo habilitado. El equipo de administración puede revisar tu asignación de equipo y rol.'})));
   return root;
  }
  if(message)content.append(el('p',{class:blocked?'notice error':'notice',role:blocked?'alert':'status',text:message}));
  if(status==='idle'||status==='loading'){
   content.append(el('section',{class:'card',role:'status'},el('h2',{text:'Cargando tu espacio'}),el('p',{text:'Consultando tus proyectos y servicios…'})));return root;
  }
  if(status==='error'||!snapshot){
   content.append(el('section',{class:'card'},el('h2',{text:'Actualiza tu acceso'}),el('p',{text:'Vuelve a actualizar para consultar tu espacio.'})));return root;
  }
  if(!selectedProject){
   content.append(el('h2',{text:'Proyectos'}),el('p',{class:'muted',text:'Selecciona el proyecto en el que quieres trabajar.'}));
   if(!snapshot.projects.length)content.append(el('section',{class:'card'},el('h3',{text:'Todavía no hay proyectos disponibles'}),el('p',{text:'Aquí aparecerán los proyectos de las empresas asignadas a tu cuenta.'})));
   for(const p of snapshot.projects){
    const companies=firmsForProject(p.id).map(w=>FIRMS[w.firm_key]);
    content.append(el('section',{class:'card'},el('h3',{text:p.title}),el('p',{class:'muted',text:companies.join(' · ')}),
     button('Abrir proyecto',()=>selectProject(p.id))));
   }
   return root;
  }
  content.append(button('Cambiar proyecto',showProjects));
  const available=firmsForProject();
  const folders=renderSettingsCompanyFolders({document,companies:available.map(w=>({key:w.firm_key,label:FIRMS[w.firm_key]})),
   selectedKey:firmKey,busy,onSelect:selectFirm});folders.setAttribute('aria-label','Empresas del proyecto');content.append(folders);
  const w=workspace();
  if(!w){content.append(el('p',{role:'status',text:'No hay servicios disponibles en este proyecto.'}));return root;}
  const heading=el('div',{class:'row'}),brand=createHeaderCompanyLogo(document,firmKey);if(brand)heading.append(brand);
  heading.append(el('h2',{text:'Servicios y tareas'}));content.append(heading,el('p',{class:'muted',text:canEdit(w)?'Puedes actualizar el estado de las tareas de esta empresa.':'Esta empresa está disponible en modo de solo lectura.'}));
  const dateText=value=>value?new Intl.DateTimeFormat('es-MX',{dateStyle:'medium',timeZone:'UTC'}).format(new Date(value+'T00:00:00Z')):'Sin fecha';
  for(const service of w.services.filter(v=>v.project_id===selectedProject.id)){
   const stages=w.stages.filter(v=>v.service_id===service.id).sort((a,b)=>a.position-b.position),
    ids=new Set(stages.map(v=>v.id)),tasks=w.tasks.filter(v=>ids.has(v.stage_id)),p=progress(tasks);
   const card=el('section',{class:'card'},el('h3',{text:service.title}),el('p',{class:'muted',
    text:p.total?p.completed+'/'+p.total+' tareas completadas · '+p.percent+'%':'Todavía no hay tareas aplicables.'}));
   if(p.percent!==null)card.append(el('progress',{value:p.percent,max:100,'aria-label':'Avance de '+service.title}));
   if(!stages.length)card.append(el('p',{text:'Todavía no hay etapas configuradas.'}));
   for(const stage of stages){
    card.append(el('h4',{text:stage.title}));
    if(stage.start_on||stage.end_on)card.append(el('p',{class:'muted',text:'Inicio: '+dateText(stage.start_on)+' · Entrega: '+dateText(stage.end_on)}));
    const stageTasks=tasks.filter(v=>v.stage_id===stage.id).sort((a,b)=>a.position-b.position);
    if(!stageTasks.length)card.append(el('p',{class:'muted',text:'Esta etapa todavía no tiene tareas.'}));
    for(const task of stageTasks){
     const taskBox=el('article',{class:'card'},el('strong',{text:task.title}),
      el('p',{class:'muted',text:'Inicio: '+dateText(task.starts_on)+' · Entrega: '+dateText(task.due_on)}));
     if(!canEdit(w)){taskBox.append(el('p',{text:STATUSES[task.status]}));card.append(taskBox);continue;}
     const draft=drafts.get(task.id),stale=Boolean(draft&&draft.revision!==task.revision);
     const form=el('form',{class:'row'}),select=el('select',{'aria-label':'Estado de '+task.title,disabled:busy||blocked||stale});
     for(const[key,label]of Object.entries(STATUSES))select.append(el('option',{value:key,text:label}));
     select.value=draft?.status||task.status;
     const save=el('button',{type:'submit',text:'Guardar estado',disabled:busy||blocked||stale||select.value===task.status});
     select.addEventListener('change',()=>{drafts.set(task.id,{status:select.value,revision:task.revision});save.disabled=!canEdit(w)||select.value===task.status;});
     form.addEventListener('submit',event=>{event.preventDefault();if(!save.disabled)void saveTask(task,select.value);});
     form.append(select,save);taskBox.append(form);
     if(stale)taskBox.append(el('p',{role:'status',text:'La tarea cambió. Actualiza antes de guardar.'}));
     card.append(taskBox);
    }
   }
   content.append(card);
  }
  if(blocked)content.append(el('p',{class:'notice',role:'status',text:'Actualiza el acceso para confirmar la información antes de editar otra vez.'}));
  return root;
 }
 return Object.freeze({adopt,load,render,reset,getState:()=>({mode:entry?.self.mode||null,status,busy,blocked,projectId,firmKey}),
  dispose(){if(disposed)return;reset();disposed=true;}});
}
