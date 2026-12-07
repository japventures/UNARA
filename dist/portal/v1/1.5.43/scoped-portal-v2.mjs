import {createTeamV2Data,mergeTeamV2Workspaces} from './team-v2-data.mjs';
import {createPortalShell} from '../1.5.17/portal-shell.mjs';
import {renderSettingsCompanyFolders} from '../1.5.14/company-folders.mjs';
import {createHeaderCompanyLogo} from '../1.5.17/company-header-logo.mjs';
import {FIRMS,STATUSES,progress} from './model.mjs';

// Separate host for scoped members and the empty authenticated shell. It never
// invokes a legacy loader, client preview, document reader, or global Admin API.
export function createTeamV2PortalController({client,storage=null,getContext,onChange,onSignOut,onRefreshAccess,onManageTeam,onSecurity,waitForAuthorization}={}){
 if(typeof getContext!=='function'||typeof onChange!=='function'||typeof onSignOut!=='function'||typeof onRefreshAccess!=='function')
  throw new TypeError('Falta el contexto del portal.');
 const api=createTeamV2Data(client,{waitForAuthorization:(owner,current)=>typeof waitForAuthorization==='function'?waitForAuthorization(owner,entry?.epoch,current):true}),drafts=new Map();
 let disposed=false,entry=null,read=0,status='idle',snapshot=null,message='',busy=false,blocked=false,projectId=null,firmKey=null,uiShell=null;
 let pending=null,storageFault=false;
 const UUID=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
 const pendingKey=owner=>'unara-team-v2-task:'+owner;
 const pendingMessage='Hay un cambio de tarea pendiente de confirmar. Actualiza el acceso; si sigue pendiente, solicita revisión al administrador.';
 function validPending(v,owner){
  return v&&typeof v==='object'&&!Array.isArray(v)&&Object.keys(v).length===8&&
   v.version===1&&UUID.test(v.request_id)&&v.owner_id===owner&&UUID.test(v.task_id)&&UUID.test(v.stage_id)&&Object.hasOwn(FIRMS,v.firm_key)&&
   Number.isSafeInteger(v.expected_revision)&&v.expected_revision>=1&&v.expected_revision<2147483647&&Object.hasOwn(STATUSES,v.target_status);
 }
 function restorePending(owner){
  pending=null;storageFault=false;
  if(typeof storage?.getItem!=='function'||typeof storage?.setItem!=='function'||typeof storage?.removeItem!=='function'){storageFault=true;return;}
  try{
   const raw=storage.getItem(pendingKey(owner));if(raw===null)return;
   if(typeof raw!=='string'||raw.length>2048)throw Error();
   const value=JSON.parse(raw);if(!validPending(value,owner))throw Error();pending=Object.freeze(value);
  }catch{storageFault=true;}
 }
 function savePending(value){
  if(!validPending(value,entry?.owner)||typeof storage?.setItem!=='function')throw Error('storage');
  const raw=JSON.stringify(value);storage.setItem(pendingKey(value.owner_id),raw);
  if(storage.getItem(pendingKey(value.owner_id))!==raw)throw Error('storage');
  pending=Object.freeze(value);blocked=true;
 }
 function retirePending(){
  if(!pending)return !storageFault;
  const owner=pending.owner_id;
  try{storage.removeItem(pendingKey(owner));if(storage.getItem(pendingKey(owner))!==null)throw Error();pending=null;storageFault=false;return true;}
  catch{storageFault=true;return false;}
 }
 function resolvePending(workspaces){
  if(!pending)return;
  const canonical=workspaces.flatMap(v=>v.tasks).find(v=>v.id===pending.task_id);
  // Equal revision or a missing task cannot prove that an earlier CAS stopped.
  if(canonical&&canonical.revision>pending.expected_revision)retirePending();
 }
 const context=()=>{try{return getContext()||{};}catch{return {};}};
 const current=(captured=entry)=>{const c=context();return !disposed&&captured!==null&&entry===captured&&c.allowed===true&&c.owner===captured.owner&&c.epoch===captured.epoch;};
 const notify=()=>{if(current())onChange();};
 const clearUI=()=>{uiShell?.dispose();uiShell=null;};
 function reset(){
  ++read;entry=null;status='idle';snapshot=null;message='';busy=false;blocked=false;pending=null;storageFault=false;projectId=null;firmKey=null;drafts.clear();clearUI();
 }
 function adopt(self){
  const c=context();
  if(disposed||!self||!['scoped','no_access'].includes(self.kind)||self.user_id!==c.owner||c.allowed!==true||!Number.isSafeInteger(c.epoch))
   throw new TypeError('Falta un acceso confirmado para este portal.');
  const keep=entry?.owner===c.owner?{projectId,firmKey}:null;
  ++read;entry={owner:c.owner,epoch:c.epoch,self};snapshot=null;status=self.kind==='no_access'?'ready':'idle';
  restorePending(c.owner);message=pending?pendingMessage:storageFault?'Las actualizaciones de tareas no están disponibles en esta pestaña.':'';
  busy=false;blocked=Boolean(pending)||storageFault;drafts.clear();projectId=keep?.projectId||null;firmKey=keep?.firmKey||null;clearUI();notify();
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
  if(!current()||context().busy||busy||entry.self.kind!=='scoped')return;
  const captured=entry,ticket=++read,isCurrent=()=>current(captured)&&ticket===read;
  busy=true;status='loading';message='';notify();
  try{
   const next=await api.loadScoped(captured.self,isCurrent);if(!isCurrent())return;
   snapshot=next;status='ready';restorePending(captured.owner);resolvePending(next.workspaces);blocked=Boolean(pending)||storageFault;reconcile();
   message=pending?pendingMessage:storageFault?'Las actualizaciones de tareas no están disponibles en esta pestaña.':'';drafts.clear();
  }catch(e){if(!isCurrent())return;snapshot=null;status='error';blocked=true;projectId=null;firmKey=null;message=e.message||'No se pudo consultar tu espacio.';}
  finally{if(isCurrent()){busy=false;notify();}}
 }
 function selectProject(id){
  if(!current()||context().busy||busy||!snapshot?.projects.some(v=>v.id===id))return;
  projectId=id;firmKey=null;reconcile();notify();
 }
 function showProjects(){
  if(!current()||context().busy||busy)return;projectId=null;firmKey=null;notify();
 }
 function selectFirm(key){
  if(!current()||context().busy||busy||!firmsForProject().some(v=>v.firm_key===key))return;
  firmKey=key;notify();
 }
 function canEdit(w=workspace()){
  return current()&&!context().busy&&!busy&&!blocked&&!pending&&!storageFault&&status==='ready'&&entry.self.kind==='scoped'&&
   entry.self.memberships.some(v=>v.firm_key===w?.firm_key&&v.capabilities.includes('tasks.status.write'))&&project()?.status==='active';
 }
 async function saveTask(task,selected){
  if(!canEdit()||selected===task.status||task.dependency_blocked===true&&['in_progress','completed','not_applicable'].includes(selected))return;
  const captured=entry,w=workspace(),firm=w.firm_key,chosenProject=projectId,ticket=++read;
  const intent={version:1,request_id:globalThis.crypto.randomUUID(),owner_id:captured.owner,task_id:task.id,stage_id:task.stage_id,firm_key:firm,expected_revision:task.revision,target_status:selected};
  try{savePending(intent);}catch{restorePending(captured.owner);blocked=true;storageFault=true;message='No se pudo preparar el cambio en esta pestaña. Actualiza el acceso antes de editar.';notify();return;}
  const isCurrent=()=>current(captured)&&ticket===read&&projectId===chosenProject&&firmKey===firm;
  let acknowledged=false;busy=true;message='Guardando el estado…';notify();
  try{
   const refreshed=await api.writeScopedTask({self:captured.self,firmKey:firm,task,status:selected,requestId:intent.request_id,isCurrent});
   if(!isCurrent())return;acknowledged=true;
   snapshot=mergeTeamV2Workspaces(snapshot.workspaces.map(v=>v.firm_key===firm?refreshed:v));
   resolvePending([refreshed]);blocked=Boolean(pending)||storageFault;
   drafts.delete(task.id);message=blocked?pendingMessage:'Estado actualizado.';reconcile();
  }catch(e){
   if(!isCurrent()){if(e.notAttempted===true||e.confirmedRejection===true){try{const key=pendingKey(captured.owner),raw=storage?.getItem(key),saved=raw?JSON.parse(raw):null;if(saved?.owner_id===captured.owner&&saved.request_id===intent.request_id)storage.removeItem(key);}catch{}}return;}
   if(e.notAttempted===true||e.confirmedRejection===true)retirePending();
   blocked=Boolean(pending)||storageFault||acknowledged||e.uncertain===true||e.denied===true||e.code==='scoped_conflict';
   message=pending?pendingMessage:acknowledged?'El cambio se guardó, pero falta actualizar la vista. Actualiza el acceso antes de editar otra vez.':e.message||'No se pudo confirmar el cambio.';
   if(e.denied){snapshot=null;status='error';projectId=null;firmKey=null;}
  }finally{if(isCurrent()){busy=false;notify();}else if(current(captured)&&ticket===read){busy=false;notify();}}
 }
 function refreshAccess(){if(!current()||context().busy||busy)return;onRefreshAccess();}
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
   onNavigate:self.kind==='scoped'?showProjects:undefined,onSignOut:()=>{if(current())onSignOut();}});
  uiShell.setState({admin:false,staff:true,busy:false,userEmail:typeof c.email==='string'?c.email:'',
   title:selectedProject?.title||'UNARA',canManageCompany:false,canNavigateCompanies:false,clientPreviewAvailable:false});
  uiShell.setCompanyNavigation(false,false,false);uiShell.setContextNavigation(false,false);
  const content=uiShell.content;content.setAttribute('aria-busy',String(busy));
  const controls=el('div',{class:'row'},el('p',{class:'muted',text:typeof c.email==='string'?c.email:''}),button('Actualizar acceso',refreshAccess));
  if(self.kind==='scoped'&&self.memberships.some(m=>m.capabilities.includes('members.assign'))&&typeof onManageTeam==='function')controls.append(button('Team',()=>{if(current()&&!busy&&!context().busy)onManageTeam();}));
  if(typeof onSecurity==='function')controls.append(button('Security',()=>{if(current()&&!busy&&!context().busy)onSecurity();}));
  content.append(controls);
  if(self.kind==='no_access'){
   content.append(el('section',{class:'card'},el('h2',{text:'Bienvenido a UNARA'}),el('p',{text:'Tu cuenta todavía no tiene un espacio de trabajo habilitado. El equipo de administración puede revisar tu asignación de equipo y rol.'})));
   return root;
  }
  if(snapshot)for(const w of snapshot.workspaces){if(!self.memberships.find(m=>m.firm_key===w.firm_key)?.capabilities.includes('clients.read'))continue;if(w.clients.length){const clientsCard=el('section',{class:'card'},el('h2',{text:FIRMS[w.firm_key]+' · Clients'}));for(const client of w.clients)clientsCard.append(el('p',{text:client.display_name}));content.append(clientsCard);}}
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
     if(task.dependency_blocked===true)taskBox.append(el('p',{class:'notice',text:'Waiting for predecessor'}));
     else if(task.predecessor_id){const predecessor=tasks.find(v=>v.id===task.predecessor_id);if(predecessor)taskBox.append(el('p',{class:'muted',text:'Starts after: '+predecessor.title}));}
     if(!canEdit(w)){taskBox.append(el('p',{text:task.dependency_blocked===true?'Waiting for predecessor':STATUSES[task.status]}));card.append(taskBox);continue;}
     const draft=drafts.get(task.id),stale=Boolean(draft&&draft.revision!==task.revision);
     const form=el('form',{class:'row'}),select=el('select',{'aria-label':'Estado de '+task.title,disabled:busy||blocked||stale});
     const statusAllowed=value=>!(task.dependency_blocked===true&&['in_progress','completed','not_applicable'].includes(value));
     for(const[key,label]of Object.entries(STATUSES))if(key!=='not_applicable'||task.optional||task.status==='not_applicable')select.append(el('option',{value:key,text:label,disabled:!statusAllowed(key)}));
     select.value=draft?.status||task.status;
     const save=el('button',{type:'submit',text:'Guardar estado',disabled:busy||blocked||stale||select.value===task.status||!statusAllowed(select.value)});
     select.addEventListener('change',()=>{drafts.set(task.id,{status:select.value,revision:task.revision});save.disabled=!canEdit(w)||stale||select.value===task.status||!statusAllowed(select.value);});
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
 return Object.freeze({adopt,load,render,reset,pauseUI:clearUI,getState:()=>({mode:entry?.self.kind||null,status,busy,blocked,hasPending:Boolean(pending)||storageFault,projectId,firmKey}),
  dispose(){if(disposed)return;reset();disposed=true;}});
}
