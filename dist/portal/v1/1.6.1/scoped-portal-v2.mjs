import {createCompanyServicesController} from './company-services-controller.mjs';
import {createCompanyAdminController} from './company-admin-controller.mjs';
import {createCompanyAdminData} from './company-admin-data.mjs';
import {createCompanyOperationsController} from './company-operations-controller.mjs';
import {createCompanyOperationsData} from './company-operations-data.mjs';
import {createCompanyRecordsController} from './company-records-controller.mjs';
import {createCompanyRecordsData,companyRecordsManifestKey} from './company-records-data.mjs';
import {createCompanyNavigation} from '../1.5.15/company-navigation.mjs';
import {mountCompanyMenu} from '../1.5.15/company-menu.mjs';
import {createTeamV2Data,mergeTeamV2Workspaces,teamV2AccessFingerprint} from './team-v2-data.mjs';
import {createPortalShell} from './portal-shell.mjs';
import {renderSettingsCompanyFolders} from '../1.5.14/company-folders.mjs';
import {createHeaderCompanyLogo} from './company-header-logo.mjs';
import {FIRMS,STATUSES,progress} from '../1.5.43/model.mjs';
import {renderAdminHome} from './admin-home.mjs';
import {renderProjectOverview} from './project-overview.mjs';
import {HOME_TABS} from './home-summary.mjs';
import {renderContextNavigation} from './context-navigation.mjs';

// Separate host for scoped members and the empty authenticated shell. It never
// invokes a legacy loader, client preview, document reader, or global Admin API.
// Canonical labels come only from the scoped server reader. IDs remain the
// original project/client IDs; this surface never resolves a global CRM alias.
export function scopedClientForProject(snapshot,self,projectId){
 if(self?.kind!=='scoped'||!Array.isArray(self.memberships)||!Array.isArray(snapshot?.workspaces))return null;
 const allowed=new Set(self.memberships.filter(row=>row.firm_key!=='casa_norte'&&row.capabilities?.includes('operations.read')&&row.capabilities.includes('clients.read')).map(row=>row.firm_key));
 let selected=null;
 for(const workspace of snapshot.workspaces){
  if(!allowed.has(workspace.firm_key))continue;
  const project=workspace.projects?.find(row=>row.id===projectId),client=project?.client_id?workspace.clients?.find(row=>row.id===project.client_id):null;
  if(!client)continue;
  if(selected&&(selected.id!==client.id||selected.display_name!==client.display_name||selected.kind!==client.kind))return null;
  selected={id:client.id,display_name:client.display_name,kind:client.kind};
 }
 return selected?Object.freeze(selected):null;
}
export function createTeamV2PortalController({client,storage=null,getContext,onChange,onSignOut,onRefreshAccess,onManageTeam,onSecurity,waitForAuthorization}={}){
 if(typeof getContext!=='function'||typeof onChange!=='function'||typeof onSignOut!=='function'||typeof onRefreshAccess!=='function')
  throw new TypeError('Falta el contexto del portal.');
 const api=createTeamV2Data(client,{waitForAuthorization:(owner,current)=>typeof waitForAuthorization==='function'?waitForAuthorization(owner,entry?.epoch,current):true}),drafts=new Map(),overviewViews=new Map();
 let disposed=false,entry=null,read=0,status='idle',snapshot=null,message='',busy=false,blocked=false,projectId=null,firmKey=null,uiShell=null;
 let companyAdmin=null,companyOperations=null,companyRecords=null,companyServices=null,adminPanel='catalog';
 let pending=null,storageFault=false,section='home',requestedFirm=null,companyNavigation=null,companyMenu=null,homeTab='overview',homeTaskView={firm:'all',due:'all'},overviewTab='summary';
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
 const clearUI=()=>{companyMenu?.dispose();companyMenu=null;companyNavigation?.dispose();companyNavigation=null;uiShell?.dispose();uiShell=null;};
 function reset(){
  resetCompanySurfaces();++read;entry=null;status='idle';snapshot=null;message='';busy=false;blocked=false;pending=null;storageFault=false;projectId=null;firmKey=null;section='home';requestedFirm=null;homeTab='overview';homeTaskView={firm:'all',due:'all'};overviewTab='summary';drafts.clear();overviewViews.clear();clearUI();
 }
 function adopt(self){
  const c=context();
  if(disposed||!self||!['scoped','no_access'].includes(self.kind)||self.user_id!==c.owner||c.allowed!==true||!Number.isSafeInteger(c.epoch))
   throw new TypeError('Falta un acceso confirmado para este portal.');
  const keep=entry?.owner===c.owner?{projectId,firmKey,section,requestedFirm,homeTab,homeTaskView,overviewTab,adminPanel}:null;
  resetCompanySurfaces();++read;overviewViews.clear();entry={owner:c.owner,epoch:c.epoch,self};snapshot=null;status=self.kind==='no_access'?'ready':'idle';
  restorePending(c.owner);message=pending?pendingMessage:storageFault?'Las actualizaciones de tareas no están disponibles en esta pestaña.':'';
  busy=false;blocked=Boolean(pending)||storageFault;drafts.clear();projectId=keep?.projectId||null;firmKey=keep?.firmKey||null;section=keep?.section||'home';requestedFirm=keep?.requestedFirm||null;homeTab=keep?.homeTab||'overview';homeTaskView=keep?.homeTaskView||{firm:'all',due:'all'};overviewTab=keep?.overviewTab||'summary';adminPanel=keep?.adminPanel||'catalog';clearUI();notify();
 }
 const authorizedFirms=()=>entry?.self.kind==='scoped'?entry.self.memberships.filter(m=>m.capabilities.includes('operations.read')).map(m=>m.firm_key):[];
 // Temporary presentation policy only; underlying memberships and readers are unchanged.
 const visibleFirms=()=>authorizedFirms().filter(key=>key!=='casa_norte');
 const adminFirms=()=>entry?.self.kind==='scoped'&&entry.self.activation_ready===true?entry.self.memberships.filter(m=>m.firm_key!=='casa_norte'&&m.level==='company_admin'&&m.capabilities.includes('operations.read')).map(m=>m.firm_key):[];
 const adminModules=[['catalog','Service catalog'],['services','Services'],['operations','Projects and tasks'],['crm','Clients and contacts'],['documents','Documents'],['billing','Billing']];
 const journalPrefixes={catalog:'unara-company-catalog-v1:',operations:'unara-company-operations-v1:',records:'unara-company-records-v1:',services:'unara-company-services-v1:'};
 const panelJournal=panel=>['crm','documents','billing'].includes(panel)?'records':panel;
 function resetCompanySurfaces(){companyAdmin?.reset();companyOperations?.reset();companyRecords?.reset();companyServices?.reset();}
 function administrativePending(except=null){
  if(!entry?.owner)return false;
  try{if(typeof storage?.getItem!=='function')return true;return Object.entries(journalPrefixes).some(([kind,prefix])=>kind!==except&&storage.getItem(prefix+entry.owner)!==null);}catch{return true;}
 }
 const activeCompanyController=()=>adminPanel==='services'?companyServices:adminPanel==='catalog'?companyAdmin:adminPanel==='operations'?companyOperations:companyRecords;
 const companySurfaceBusy=()=>section==='company_admin'&&activeCompanyController()?.getState().busy===true;
 function openCompanyAdmin(key=adminFirms()[0],panel=adminPanel){
  if(!current()||busy||context().busy||companySurfaceBusy()||!adminFirms().includes(key)||!adminModules.some(([kind])=>kind===panel))return;
  resetCompanySurfaces();projectId=null;requestedFirm=null;firmKey=key;adminPanel=panel;section='company_admin';notify();activeCompanyController().open();
 }
 function companyContext(panel){return {allowed:current()&&section==='company_admin'&&(panel==='records'?['crm','documents','billing'].includes(adminPanel):adminPanel===panel),owner:entry?.owner,epoch:entry?.epoch,firmKey,adminCandidate:adminFirms().includes(firmKey),accessRevisionKey:entry?teamV2AccessFingerprint(entry.self):'',busy:context().busy===true||busy,blocked:blocked===true||administrativePending(panelJournal(adminPanel)),panel:adminPanel,projectId:null};}
 const closeCompanyAdmin=()=>{if(current()){resetCompanySurfaces();section='home';firmKey=null;notify();onRefreshAccess();}};
 const companyOptions={client,storage,onChange:notify,onClose:closeCompanyAdmin,onDenied:()=>{if(current())onRefreshAccess();},waitForAuthorization:(owner,isCurrent)=>typeof waitForAuthorization==='function'?waitForAuthorization(owner,entry?.epoch,isCurrent):true};
 companyAdmin=createCompanyAdminController({...companyOptions,getContext:()=>companyContext('catalog')});
 companyServices=createCompanyServicesController({...companyOptions,getContext:()=>companyContext('services')});
 companyOperations=createCompanyOperationsController({...companyOptions,getContext:()=>companyContext('operations')});
 companyRecords=createCompanyRecordsController({...companyOptions,getContext:()=>companyContext('records')});
 // Focus proof must not wait on the outer mask that is currently awaiting it.
 // Ordinary SDK actor verification and each dedicated server guard still apply.
 const adminProbe=createCompanyAdminData(client),operationsProbe=createCompanyOperationsData(client),recordsProbe=createCompanyRecordsData(client);
 async function verifyCompanyAdminContinuity(parentCurrent){
  if(!current()||typeof parentCurrent!=='function'||!parentCurrent())return false;
  if(section!=='company_admin')return true;
  if(['services','operations','documents','billing'].includes(adminPanel))return false; // Re-read metadata after focus; CRM epochs do not certify object bindings.
  const previous=activeCompanyController().getState();if(!previous.authorized)return true;
  const captured=entry,firm=firmKey,panel=adminPanel,live=()=>current(captured)&&parentCurrent()&&section==='company_admin'&&firmKey===firm&&adminPanel===panel&&adminFirms().includes(firm);
  if(!live())return false;
  try{const probe=panel==='catalog'?adminProbe:panel==='operations'?operationsProbe:recordsProbe;const fresh=await probe.self(captured.owner,firm,live);const proof=['crm','documents','billing'].includes(panel)?companyRecordsManifestKey(fresh):fresh.permission_fingerprint;return live()&&proof===previous.permissionFingerprint;}
  catch{return false;}
 }
 function workspace(){return snapshot?.workspaces.find(v=>v.firm_key===firmKey)||null;}
 const visibleProjects=()=>snapshot?.projects.filter(p=>firmsForProject(p.id).length>0)||[];
 function project(){return visibleProjects().find(v=>v.id===projectId)||null;}
 function firmsForProject(id=projectId){
  return (snapshot?.workspaces||[]).filter(w=>visibleFirms().includes(w.firm_key)&&w.projects.some(v=>v.id===id)&&w.services.some(v=>v.project_id===id));
 }
 function reconcile(){
  const firms=visibleFirms();if(!firms.includes(requestedFirm))requestedFirm=null;
  if(section==='company_admin'){projectId=null;requestedFirm=null;if(!adminFirms().includes(firmKey)){resetCompanySurfaces();section='home';firmKey=null;}return;}
  if(section==='home'||section==='projects'){projectId=null;firmKey=null;return;}
  if(!visibleProjects().some(v=>v.id===projectId)){projectId=null;firmKey=null;return;}
  if(section==='overview'){firmKey=null;return;}
  if(!firms.includes(firmKey))firmKey=firmsForProject()[0]?.firm_key||firms[0]||null;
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
  if(!current()||context().busy||busy||!visibleProjects().some(v=>v.id===id))return;
  projectId=id;firmKey=visibleFirms().includes(requestedFirm)?requestedFirm:null;section=firmKey?'tasks':'overview';overviewTab='summary';requestedFirm=null;reconcile();notify();
 }
 function showProjects(){
  if(!current()||context().busy||busy)return;projectId=null;firmKey=null;requestedFirm=null;section='projects';notify();
 }
 function showHome(tab=homeTab){
  if(!current()||context().busy||busy)return;homeTab=HOME_TABS.some(([key])=>key===tab)?tab:'overview';projectId=null;firmKey=null;requestedFirm=null;section='home';notify();
 }
 function homeData(){
  const workspaces=(snapshot?.workspaces||[]).filter(w=>visibleFirms().includes(w.firm_key));
  return {projects:visibleProjects(),services:workspaces.flatMap(w=>w.services),stages:workspaces.flatMap(w=>w.stages),tasks:workspaces.flatMap(w=>w.tasks)};
 }
 function openHomeTask(task,target){
  if(!current()||context().busy||busy||!visibleFirms().includes(target?.firmKey))return;
  const w=snapshot?.workspaces.find(w=>w.firm_key===target.firmKey);
  if(!w?.tasks.some(row=>row.id===task.id)||!w.projects.some(p=>p.id===target.projectId))return;
  projectId=target.projectId;firmKey=target.firmKey;requestedFirm=null;section='tasks';reconcile();notify();
 }
 function selectFirm(key){
  if(!current()||context().busy||busy||!visibleFirms().includes(key))return;
  if(!project()){requestedFirm=key;projectId=null;firmKey=null;section='tasks';notify();return;}
  firmKey=key;requestedFirm=null;section='tasks';notify();
 }
 function showOverview(){if(!current()||context().busy||busy)return;section='overview';firmKey=null;requestedFirm=null;notify();}
 function showTasks(){if(!current()||context().busy||busy||!project())return;section='tasks';firmKey=visibleFirms().includes(firmKey)?firmKey:firmsForProject()[0]?.firm_key||visibleFirms()[0]||null;notify();}
 function railSection(key){if(key==='overview'){showOverview();return;}if(key==='home'){showHome();return;}if(key==='projects')showProjects();}
 function hasCompanyCatalogPending(){return administrativePending();}
 function canEdit(w=workspace()){
  return current()&&!context().busy&&!busy&&!blocked&&!pending&&!storageFault&&!hasCompanyCatalogPending()&&status==='ready'&&entry.self.kind==='scoped'&&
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
  const button=(label,action,secondary=true)=>el('button',{type:'button',text:label,class:secondary?'secondary':'',disabled:busy||context().busy,onclick:action});
  const root=el('div',{class:'unara-scoped-root'});
  if(!current()){root.append(el('p',{role:'status',text:'Actualizando tu acceso…'}));return root;}
  const c=context(),self=entry.self,selectedProject=project();
  uiShell=createPortalShell({root,admin:false,userEmail:typeof c.email==='string'?c.email:'',
   userFirstName:typeof c.firstName==='string'?c.firstName:'',userLastName:typeof c.lastName==='string'?c.lastName:'',
   onNavigate:self.kind==='scoped'?railSection:undefined,onSignOut:()=>{if(current())onSignOut();}});
  uiShell.setState({admin:false,staff:true,busy:busy||context().busy,active:section==='home'?'home':section==='overview'&&selectedProject?'overview':'projects',userEmail:typeof c.email==='string'?c.email:'',
   title:selectedProject?.title||(section==='home'?'Home':'UNARA'),contextCompany:selectedProject&&section==='tasks'?firmKey:null,canManageCompany:false,canNavigateCompanies:self.kind==='scoped',clientPreviewAvailable:false});
  uiShell.setCompanyNavigation(self.kind==='scoped',busy||context().busy,false);uiShell.setContextNavigation(self.kind==='scoped'&&['home','company_admin'].includes(section),busy||context().busy);
  if(self.kind==='scoped'&&section==='company_admin')uiShell.contextSlot.append(renderSettingsCompanyFolders({document,companies:adminFirms().map(key=>({key,label:FIRMS[key]})),selectedKey:firmKey,busy:busy||context().busy||companySurfaceBusy(),onSelect:key=>openCompanyAdmin(key)}));
  if(self.kind==='scoped'&&section==='home')renderContextNavigation({root:uiShell.contextSlot,label:'Menú 2 · Home',kind:'home',items:HOME_TABS.map(([key,label])=>({key,label,active:key===homeTab,enabled:!busy&&!context().busy})),onNavigate:showHome,date:new Intl.DateTimeFormat('sv-SE',{timeZone:'America/Mexico_City',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date())});
  if(self.kind==='scoped'){
   const handlers={};for(const key of ['portfolio',...visibleFirms()])handlers[key]={home:showHome,projects:showProjects,overview:showOverview};
   companyNavigation=createCompanyNavigation({companyKeys:visibleFirms(),showPortfolio:true,handlers});
   if(selectedProject&&section==='tasks'&&visibleFirms().includes(firmKey))companyNavigation.selectCompany(firmKey);
   companyNavigation.markSection(section==='home'?'home':selectedProject&&section==='overview'?'overview':'projects');
   const presentation={getState:companyNavigation.getState,getMenu:companyNavigation.getMenu,getRailMenu:()=>companyNavigation.getRailMenu().filter(item=>['home','projects','overview'].includes(item.key)),subscribe:companyNavigation.subscribe};
   companyMenu=mountCompanyMenu({root:uiShell.companySlot,navigation:presentation,onCompanySelect:selectFirm,onSectionSelect:railSection});
  }
  const content=uiShell.content;content.setAttribute('aria-busy',String(busy));
  const controls=el('div',{class:'row'},el('p',{class:'muted',text:typeof c.email==='string'?c.email:''}),button('Actualizar acceso',refreshAccess));
  if(self.kind==='scoped'&&self.memberships.some(m=>m.capabilities.includes('members.assign'))&&typeof onManageTeam==='function')controls.append(button('Team',()=>{if(current()&&!busy&&!context().busy)onManageTeam();}));
  if(typeof onSecurity==='function')controls.append(button('Security',()=>{if(current()&&!busy&&!context().busy)onSecurity();}));
  if(adminFirms().length)controls.append(button('Administrar empresa',()=>openCompanyAdmin()));
  content.append(controls);
  if(section!=='company_admin'&&hasCompanyCatalogPending())content.append(el('p',{class:'notice',role:'status',text:adminFirms().length?'Hay un guardado administrativo pendiente de confirmar. Abre Administrar empresa para consultar su resultado antes de guardar otro cambio.':'Hay una operación administrativa pendiente de confirmar. Solicita su revisión antes de guardar otro cambio.'}));
  const selectedClient=selectedProject?scopedClientForProject(snapshot,self,selectedProject.id):null;
  if(selectedClient)content.append(el('p',{class:'muted unara-scoped-client',text:'Cliente · '+selectedClient.display_name}));
  if(self.kind==='no_access'){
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
  if(section==='company_admin'){
   const menu=el('nav',{class:'row unara-company-admin-modules','aria-label':'Menú 2 · Company administration'});
   for(const [key,label]of adminModules){if(key==='billing'&&firmKey!=='vision_accounts')continue;const item=button(label,()=>openCompanyAdmin(firmKey,key));item.disabled=busy||context().busy||companySurfaceBusy();item.setAttribute('aria-current',key===adminPanel?'page':'false');menu.append(item);}menu.append(button('Volver a Home',()=>{if(!companySurfaceBusy()&&!busy&&!context().busy)closeCompanyAdmin();}));content.append(menu);
   const controller=activeCompanyController();content.append(controller.render(document));const state=controller.getState();if(state.phase==='idle'||state.status==='idle')void controller.load();return root;
  }
  if(section==='home'){
   const today=new Intl.DateTimeFormat('sv-SE',{timeZone:'America/Mexico_City',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date());
   content.append(renderAdminHome({document,data:homeData(),nowDate:today,busy:busy||context().busy,allowedFirms:visibleFirms(),tab:homeTab,showNavigation:false,onTabChange:showHome,taskView:homeTaskView,onTaskViewChange:next=>{homeTaskView={...next};},onOpenProject:selectProject,onAllProjects:showProjects,onTask:openHomeTask}));return root;
  }
  if(!selectedProject){
   const firms=visibleFirms(),availableProjects=requestedFirm?visibleProjects().filter(p=>firmsForProject(p.id).some(w=>w.firm_key===requestedFirm)):visibleProjects();
   content.append(el('h2',{text:'Proyectos'}),el('p',{class:'muted',text:firms.length?'Hay '+firms.length+' empresa(s) disponibles en esta vista. Selecciona un proyecto para trabajar.':'No hay empresas disponibles en esta vista.'}));
   const chooser=renderSettingsCompanyFolders({document,companies:firms.map(key=>({key,label:FIRMS[key]})),selectedKey:null,busy:busy||context().busy,onSelect:selectFirm});chooser.setAttribute('aria-label','Empresas autorizadas · selecciona primero un proyecto');content.append(chooser);
   if(requestedFirm)content.append(el('p',{class:'notice',role:'status',text:'Selecciona un proyecto con servicios activos de '+FIRMS[requestedFirm]+'.'}),button('Ver todos los proyectos',showProjects));
   if(!availableProjects.length)content.append(el('section',{class:'card'},el('h3',{text:requestedFirm?'No hay proyectos con servicios activos de esta empresa':'No hay proyectos con servicios activos disponibles'}),el('p',{text:'Tu membresía está habilitada. Aquí se muestran proyectos con servicios activos de las empresas disponibles; los servicios por definir o contratados sin activar todavía no aparecen.'})));
   for(const p of availableProjects){
    const companies=firmsForProject(p.id).map(w=>FIRMS[w.firm_key]);
    const client=scopedClientForProject(snapshot,self,p.id);
    content.append(el('section',{class:'card'},el('h3',{text:p.title}),...(client?[el('p',{class:'muted unara-scoped-client',text:'Cliente · '+client.display_name})]:[]),el('p',{class:'muted',text:companies.join(' · ')}),button('Abrir proyecto',()=>selectProject(p.id))));
   }
   return root;
  }
  if(section==='overview'){
   const overviewEntry=entry,overviewProjectId=selectedProject.id;
   const overviewCurrent=()=>current(overviewEntry)&&section==='overview'&&project()?.id===overviewProjectId;
   const workspaces=snapshot.workspaces.filter(w=>visibleFirms().includes(w.firm_key)),details={services:workspaces.flatMap(w=>w.services),stages:workspaces.flatMap(w=>w.stages),tasks:workspaces.flatMap(w=>w.tasks)},today=new Intl.DateTimeFormat('sv-SE',{timeZone:'America/Mexico_City',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date());
   const services=details.services.filter(service=>service.project_id===selectedProject.id).map(service=>{
    const stages=details.stages.filter(stage=>stage.service_id===service.id),ids=new Set(stages.map(stage=>stage.id)),tasks=details.tasks.filter(task=>ids.has(task.stage_id)),counts=progress(tasks);
    return {id:service.id,project_id:service.project_id,firm_key:service.firm_key,total_tasks:counts.total,completed_tasks:counts.completed,percent:counts.percent,overdue_count:tasks.filter(task=>task.dependency_blocked!==true&&!['completed','not_applicable'].includes(task.status)&&task.due_on&&task.due_on<today).length,stage_count:stages.length,completed_stage_count:stages.filter(stage=>{const p=progress(tasks.filter(task=>task.stage_id===stage.id));return p.total>0&&p.total===p.completed;}).length};
   });
   content.append(renderProjectOverview({document,project:selectedProject,services,loadState:{status:'ready'},busy:busy||context().busy,onRefresh:refreshAccess,onChangeProject:showProjects,details,allowedFirmKeys:visibleFirms(),nowDate:today,activeTab:overviewTab,
    onTabChange:key=>{if(!overviewCurrent()||context().busy||busy)return;overviewTab=key;},
    getView:id=>overviewCurrent()&&id===overviewProjectId?overviewViews.get(id)||null:null,
    onViewChange:next=>{if(!overviewCurrent()||context().busy||busy||next?.projectId!==overviewProjectId)return;overviewViews.set(overviewProjectId,structuredClone(next));},
    permissions:{billing:false,notes:false,files:false},panels:{}}));return root;
  }
  const projectTabs=el('nav',{class:'row','aria-label':'Secciones del proyecto'});
  for(const [key,label,action]of [['overview','Overview',showOverview],['tasks','Servicios y tareas',showTasks]]){const tab=button(label,action);tab.setAttribute('aria-current',section===key?'page':'false');projectTabs.append(tab);}
  content.append(button('Cambiar proyecto',showProjects),projectTabs);
  const available=visibleFirms();
  const folders=renderSettingsCompanyFolders({document,companies:available.map(key=>({key,label:FIRMS[key]})),selectedKey:firmKey,busy:busy||context().busy,onSelect:selectFirm});folders.setAttribute('aria-label','Empresas autorizadas del espacio de trabajo');content.append(folders);
  const w=workspace();
  if(!w||!w.services.some(service=>service.project_id===selectedProject.id)){const brand=createHeaderCompanyLogo(document,firmKey);if(brand)content.append(brand);content.append(el('section',{class:'card'},el('h2',{text:'No hay servicios activos de esta empresa en el proyecto'}),el('p',{text:'Tu acceso a esta empresa está habilitado. Los servicios por definir o contratados sin activar todavía no aparecen en esta vista.'})));return root;}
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
 return Object.freeze({adopt,load,render,reset,verifyCompanyAdminContinuity,pauseUI:clearUI,getState:()=>({mode:entry?.self.kind||null,status,busy,blocked,hasPending:Boolean(pending)||storageFault||hasCompanyCatalogPending(),projectId,firmKey,section,requestedFirm,homeTab,overviewTab,adminPanel}),
  dispose(){if(disposed)return;companyAdmin?.dispose();companyOperations?.dispose();companyRecords?.dispose();companyServices?.dispose();reset();disposed=true;}});
}
