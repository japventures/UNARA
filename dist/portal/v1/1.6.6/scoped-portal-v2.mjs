import {createOperationalWorkspace} from './operational-workspace.mjs';
import {createCompanyServicesController} from './company-services-controller.mjs';
import {createCompanyAdminController} from './company-admin-controller.mjs';
import {createCompanyAdminData} from './company-admin-data.mjs';
import {createCompanyOperationsController} from './company-operations-controller.mjs';
import {createCompanyOperationsData} from './company-operations-data.mjs';
import {createCompanyRecordsController} from './company-records-controller.mjs';
import {createCompanyRecordsData,companyRecordsManifestKey} from './company-records-data.mjs';
import {createCompanyNavigation} from '../1.5.15/company-navigation.mjs';
import {mountCompanyMenu} from './company-menu.mjs';
import {createTeamV2Data,mergeTeamV2Workspaces,teamV2AccessFingerprint} from './team-v2-data.mjs';
import {createPortalShell} from './portal-shell.mjs';
import {renderSettingsCompanyFolders} from './company-folders.mjs';
import {createHeaderCompanyLogo} from './company-header-logo.mjs';
import {FIRMS,STATUSES,progress} from '../1.5.43/model.mjs';
import {renderAdminHome} from './admin-home.mjs';
import {renderProjectOverview} from './project-overview.mjs';
import {HOME_TABS} from './home-summary.mjs';
import {renderContextNavigation} from './context-navigation.mjs';
import {renderProjectGallery} from './project-gallery.mjs';
import {renderProjectServices} from './project-services.mjs';
import {renderProjectTasks} from './project-tasks.mjs';
import {renderProjectHome} from './project-home.mjs';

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
export function createTeamV2PortalController({client,storage=null,getContext,onChange,onSignOut,onRefreshAccess,onManageTeam,onSecurity,onSettings,waitForAuthorization}={}){
 if(typeof getContext!=='function'||typeof onChange!=='function'||typeof onSignOut!=='function'||typeof onRefreshAccess!=='function')
  throw new TypeError('Falta el contexto del portal.');
 const api=createTeamV2Data(client,{waitForAuthorization:(owner,current)=>typeof waitForAuthorization==='function'?waitForAuthorization(owner,entry?.epoch,current):true}),drafts=new Map(),overviewViews=new Map();
 let disposed=false,entry=null,read=0,status='idle',snapshot=null,message='',busy=false,blocked=false,projectId=null,firmKey=null,uiShell=null;
 let companyAdmin=null,companyOperations=null,companyRecords=null,companyServices=null,operationalWorkspace=null,adminPanel='catalog';
 let pending=null,storageFault=false,section='home',requestedFirm=null,companyNavigation=null,companyMenu=null,homeTab='overview',homeTaskView={firm:'all',due:'all'},overviewTab='summary';
 let pendingCreateKind=null,companyMode=false,companyContinuityReload=null,projectHeading=null;
 let galleryView={query:'',company:'all',page:1};const serviceViews=new Map(),taskViews=new Map();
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
  companyMode=false;companyContinuityReload=null;projectHeading=null;operationalWorkspace?.reset();resetCompanySurfaces();++read;entry=null;status='idle';snapshot=null;message='';busy=false;blocked=false;pending=null;storageFault=false;projectId=null;firmKey=null;section='home';requestedFirm=null;homeTab='overview';homeTaskView={firm:'all',due:'all'};overviewTab='summary';pendingCreateKind=null;galleryView={query:'',company:'all',page:1};serviceViews.clear();taskViews.clear();drafts.clear();overviewViews.clear();clearUI();
 }
 function adopt(self){
  const c=context();
  if(disposed||!self||!['scoped','no_access'].includes(self.kind)||self.user_id!==c.owner||c.allowed!==true||!Number.isSafeInteger(c.epoch))
   throw new TypeError('Falta un acceso confirmado para este portal.');
  const keep=entry?.owner===c.owner?{projectId,firmKey,section,requestedFirm,homeTab,homeTaskView,overviewTab,adminPanel,companyMode}:null;
  resetCompanySurfaces();++read;overviewViews.clear();projectHeading=null;pendingCreateKind=null;galleryView={query:'',company:'all',page:1};serviceViews.clear();taskViews.clear();entry={owner:c.owner,epoch:c.epoch,self};snapshot=null;status=self.kind==='no_access'?'ready':'idle';
  restorePending(c.owner);message=pending?pendingMessage:storageFault?'Las actualizaciones de tareas no están disponibles en esta pestaña.':'';
  busy=false;companyMode=keep?.companyMode===true;blocked=Boolean(pending)||storageFault;drafts.clear();projectId=keep?.projectId||null;firmKey=keep?.firmKey||null;section=keep?.section||'home';requestedFirm=keep?.requestedFirm||null;homeTab=keep?.homeTab||'overview';homeTaskView=keep?.homeTaskView||{firm:'all',due:'all'};overviewTab=keep?.overviewTab||'summary';adminPanel=keep?.adminPanel||'catalog';clearUI();notify();
 }
 const authorizedFirms=()=>entry?.self.kind==='scoped'?entry.self.memberships.filter(m=>m.capabilities.includes('operations.read')).map(m=>m.firm_key):[];
 // Temporary presentation policy only; underlying memberships and readers are unchanged.
 const visibleFirms=()=>authorizedFirms().filter(key=>key!=='casa_norte');
 const adminFirms=()=>entry?.self.kind==='scoped'&&entry.self.activation_ready===true?entry.self.memberships.filter(m=>m.firm_key!=='casa_norte'&&m.level==='company_admin'&&m.capabilities.includes('operations.read')).map(m=>m.firm_key):[];
 const adminModules=[['catalog','Catálogo de servicios'],['services','Servicios'],['operations','Proyectos y tareas'],['crm','Clientes y contactos'],['documents','Archivos'],['billing','Billing']];
 const journalPrefixes={catalog:'unara-company-catalog-v1:',operations:'unara-company-operations-v1:',records:'unara-company-records-v1:',services:'unara-company-services-v1:'};
 const panelJournal=panel=>['crm','documents','billing'].includes(panel)?'records':panel;
 function resetCompanySurfaces(){companyAdmin?.reset();companyOperations?.reset();companyRecords?.reset();companyServices?.reset();}
 function administrativePending(except=null){
  if(!entry?.owner)return false;
  try{if(typeof storage?.getItem!=='function')return true;return Object.entries(journalPrefixes).some(([kind,prefix])=>kind!==except&&storage.getItem(prefix+entry.owner)!==null);}catch{return true;}
 }
 const activeCompanyController=()=>adminPanel==='services'?companyServices:adminPanel==='catalog'?companyAdmin:adminPanel==='operations'?companyOperations:companyRecords;
 const companySurfaceBusy=()=>section==='company_admin'&&activeCompanyController()?.getState().busy===true;
 function openCompanyAdmin(key=adminFirms()[0],panel=adminPanel,createKind=null){
  if(!current()||navigationBusy()||companySurfaceBusy()||!adminFirms().includes(key)||!adminModules.some(([kind])=>kind===panel))return;
  closeOperational();resetCompanySurfaces();projectId=null;requestedFirm=null;firmKey=key;adminPanel=panel;section='company_admin';const controller=activeCompanyController();if(createKind&&typeof controller.openCreate==='function')void controller.openCreate(createKind);else controller.open();notify();
 }
 function companyContext(panel){return {allowed:current()&&section==='company_admin'&&(panel==='records'?['crm','documents','billing'].includes(adminPanel):adminPanel===panel),owner:entry?.owner,epoch:entry?.epoch,firmKey,adminCandidate:adminFirms().includes(firmKey),accessRevisionKey:entry?teamV2AccessFingerprint(entry.self):'',busy:context().busy===true||busy,blocked:blocked===true||administrativePending(panelJournal(adminPanel)),panel:adminPanel,projectId:null};}
 const closeCompanyAdmin=()=>{if(current()){resetCompanySurfaces();section='home';firmKey=null;notify();onRefreshAccess();}};
 const companyOptions={client,storage,onChange:notify,onClose:closeCompanyAdmin,onDenied:()=>{if(current())onRefreshAccess();},waitForAuthorization:(owner,isCurrent)=>typeof waitForAuthorization==='function'?waitForAuthorization(owner,entry?.epoch,isCurrent):true};
 companyAdmin=createCompanyAdminController({...companyOptions,getContext:()=>companyContext('catalog')});
 companyServices=createCompanyServicesController({...companyOptions,getContext:()=>companyContext('services')});
 companyOperations=createCompanyOperationsController({...companyOptions,getContext:()=>companyContext('operations')});
 companyRecords=createCompanyRecordsController({...companyOptions,getContext:()=>companyContext('records')});
 // Independent tasks have their own reader, canonical controller and journal.
 // Their actor/epoch and company proof never broaden the legacy capability set.
 operationalWorkspace=createOperationalWorkspace({client,storage,
  getContext:()=>({allowed:current()&&entry.self.kind==='scoped',owner:entry?.owner,epoch:entry?.epoch,busy:busy||context().busy===true||companySurfaceBusy(),blocked:blocked||Boolean(pending)||storageFault||administrativePending(),firmKeys:visibleFirms(),accessRevisionKey:entry?teamV2AccessFingerprint(entry.self):''}),
  onChange:notify,onDenied:()=>{if(current())notify();},
  waitForAuthorization:(owner,isCurrent)=>typeof waitForAuthorization==='function'?waitForAuthorization(owner,entry?.epoch,isCurrent):true});
 const operationalData=()=>operationalWorkspace.datasets();
 const operationalBusy=()=>operationalWorkspace?.getState().busy===true;
 const navigationBusy=()=>busy||context().busy||companySurfaceBusy()||operationalBusy();
 const closeOperational=()=>{if(operationalWorkspace.isOpen())operationalWorkspace.close();};
 function canCreateIndependent(key=null){
  if(!current()||navigationBusy()||blocked||pending||storageFault||administrativePending())return false;
  return Object.entries(operationalData().states||{}).some(([firm,state])=>(!key||key===firm)&&visibleFirms().includes(firm)&&state.canManage===true&&(!projectId||state.snapshot?.projects.some(p=>p.id===projectId)));
 }
 function operationalRows(){return operationalData().tasks.filter(t=>visibleFirms().includes(t.firm_key)&&(!companyMode||!firmKey||t.firm_key===firmKey));}
 function openIndependent(task,target={}){
  if(!current()||navigationBusy())return;
  const id=target.taskId||task?.id,firm=target.firmKey||task?.firm_key;
  const canonical=operationalData().tasks.find(row=>row.id===id&&row.firm_key===firm&&visibleFirms().includes(firm));
  if(!canonical||!visibleProjects().some(p=>p.id===canonical.project_id))return;
  void operationalWorkspace.openTask(canonical.id,firm);
 }

 // Focus proof must not wait on the outer mask that is currently awaiting it.
 // Ordinary SDK actor verification and each dedicated server guard still apply.
 const adminProbe=createCompanyAdminData(client),operationsProbe=createCompanyOperationsData(client),recordsProbe=createCompanyRecordsData(client);
 async function verifyCompanyAdminContinuity(parentCurrent){
  if(!current()||typeof parentCurrent!=='function'||!parentCurrent())return false;
  if(section!=='company_admin')return true;
  if(['services','documents','billing'].includes(adminPanel))return false; // Re-read metadata after focus; CRM epochs do not certify object bindings.
  const previous=activeCompanyController().getState();if(!previous.authorized)return true;
  const captured=entry,firm=firmKey,panel=adminPanel,live=()=>current(captured)&&parentCurrent()&&section==='company_admin'&&firmKey===firm&&adminPanel===panel&&adminFirms().includes(firm);
  if(!live())return false;
  try{const probe=panel==='catalog'?adminProbe:panel==='operations'?operationsProbe:recordsProbe;const fresh=await probe.self(captured.owner,firm,live);const proof=['crm','documents','billing'].includes(panel)?companyRecordsManifestKey(fresh):fresh.permission_fingerprint;if(!live()||proof!==previous.permissionFingerprint)return false;
   if(panel==='operations'){await operationsProbe.read(fresh,live);if(!live())return false;companyContinuityReload={entry:captured,firm,panel};}return true;}
  catch{return false;}
 }
 function resumeCompanyAfterContinuity(){
  const held=companyContinuityReload;companyContinuityReload=null;
  if(!held||!current(held.entry)||context().busy||busy||section!=='company_admin'||firmKey!==held.firm||adminPanel!==held.panel||!adminFirms().includes(held.firm))return;
  // A normal read preserves the controller's route, draft revision and journal.
  // It starts only after the parent's identity mask releases authorization.
  const controller=activeCompanyController();if(!controller.getState().busy)void controller.load();
 }
 function workspace(){return snapshot?.workspaces.find(v=>v.firm_key===firmKey)||null;}
 function firmsForProject(id=projectId){
  const allowed=new Set(visibleFirms()),keys=new Set((snapshot?.workspaces||[]).filter(w=>allowed.has(w.firm_key)&&w.projects.some(v=>v.id===id)).map(w=>w.firm_key));
  for(const p of operationalData().projects)if(p.id===id)for(const key of p.firms||[])if(allowed.has(key))keys.add(key);
  return [...keys].map(firm_key=>({firm_key}));
 }
 function visibleProjects(){
  const directory=new Map((snapshot?.projects||[]).filter(p=>p.status==='active').map(p=>[p.id,{id:p.id,title:p.title,status:'active'}]));
  for(const p of operationalData().projects)if(p.status==='active'&&Array.isArray(p.firms)&&p.firms.some(key=>visibleFirms().includes(key)))directory.set(p.id,{id:p.id,title:p.title,status:'active'});
  return [...directory.values()].map(p=>({...p,firms:firmsForProject(p.id).map(w=>w.firm_key)})).filter(p=>p.firms.length>0);
 }
 function project(){const value=visibleProjects().find(v=>v.id===projectId)||null;if(value&&entry)projectHeading={owner:entry.owner,epoch:entry.epoch,id:value.id,title:value.title};return value;}
 function projectFirmKeys(){return new Map(visibleProjects().map(p=>[p.id,firmsForProject(p.id).map(w=>w.firm_key)]));}
 function reconcile(){
  const firms=visibleFirms();if(!firms.includes(requestedFirm))requestedFirm=null;
  if(section==='company_admin'){projectId=null;requestedFirm=null;if(!adminFirms().includes(firmKey)){resetCompanySurfaces();section='home';firmKey=null;}return;}
  if(section==='home'||section==='projects'){projectId=null;firmKey=null;companyMode=false;return;}
  if(!visibleProjects().some(v=>v.id===projectId)){projectId=null;firmKey=null;return;}
  if(section==='overview'){firmKey=null;companyMode=false;return;}
  if(section==='project_home'){if(firmKey&&!firms.includes(firmKey))firmKey=null;return;}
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
  if(!current()||navigationBusy()||!visibleProjects().some(v=>v.id===id))return;
  closeOperational();projectId=id;firmKey=visibleFirms().includes(requestedFirm)&&firmsForProject(id).some(w=>w.firm_key===requestedFirm)?requestedFirm:null;companyMode=Boolean(firmKey);section='project_home';overviewTab='summary';requestedFirm=null;reconcile();notify();
 }
 function beginCreate(kind){
  if(!current()||navigationBusy()||!['project','client','task'].includes(kind))return;
  if(kind==='task'){const firm=companyMode&&firmKey?firmKey:null;if(!canCreateIndependent(firm))return;void operationalWorkspace.openCreate({...(firm?{firmKey:firm}:{}),...(projectId?{projectId}:{})});return;}
  if(!adminFirms().length)return;if(firmKey){if(!adminFirms().includes(firmKey))return;openCompanyAdmin(firmKey,kind==='client'?'crm':'operations',kind);return;}pendingCreateKind=kind;section='create_company';notify();
 }
 function showProjects(){
  if(!current()||navigationBusy())return;closeOperational();projectId=null;firmKey=null;requestedFirm=null;section='projects';notify();
 }
 function showHome(tab=homeTab){
  if(!current()||navigationBusy())return;closeOperational();homeTab=HOME_TABS.some(([key])=>key===tab)?tab:'overview';projectId=null;firmKey=null;requestedFirm=null;section='home';notify();
 }
 function homeData(){
  const workspaces=(snapshot?.workspaces||[]).filter(w=>visibleFirms().includes(w.firm_key)&&(!companyMode||!firmKey||w.firm_key===firmKey));
  return {projects:visibleProjects().filter(p=>!companyMode||!firmKey||firmsForProject(p.id).some(w=>w.firm_key===firmKey)),services:workspaces.flatMap(w=>w.services),stages:workspaces.flatMap(w=>w.stages),tasks:workspaces.flatMap(w=>w.tasks)};
 }
 function openHomeTask(task,target){
  if(!current()||navigationBusy()||!visibleFirms().includes(target?.firmKey))return;
  closeOperational();
  const w=snapshot?.workspaces.find(w=>w.firm_key===target.firmKey);
  if(!w?.tasks.some(row=>row.id===task.id)||!w.projects.some(p=>p.id===target.projectId))return;
  projectId=target.projectId;firmKey=target.firmKey;requestedFirm=null;section='tasks';reconcile();notify();
 }
 function selectFirm(key){
  if(!current()||navigationBusy()||!visibleFirms().includes(key))return;
  closeOperational();if(!project()||!firmsForProject().some(w=>w.firm_key===key)){requestedFirm=key;projectId=null;firmKey=null;section='projects';galleryView={...galleryView,company:key,page:1};notify();return;}
  firmKey=key;companyMode=true;requestedFirm=null;section='project_home';notify();
 }
 function showOverview(){if(!current()||navigationBusy())return;closeOperational();section='overview';firmKey=null;requestedFirm=null;notify();}
 function showTasks(){if(!current()||navigationBusy()||!project())return;closeOperational();section='tasks';firmKey=visibleFirms().includes(firmKey)?firmKey:firmsForProject()[0]?.firm_key||visibleFirms()[0]||null;notify();}
 function railSection(key){if(key==='documents'){if(adminFirms().length)openCompanyAdmin(adminFirms()[0],'documents');return;}if(key==='overview'){showOverview();return;}if(key==='home'){showHome();return;}if(key==='projects')showProjects();}
 function hasCompanyCatalogPending(){return administrativePending();}
 function canEdit(w=workspace()){
  return current()&&!context().busy&&!busy&&!operationalBusy()&&!operationalWorkspace.getState().hasPending&&!blocked&&!pending&&!storageFault&&!hasCompanyCatalogPending()&&status==='ready'&&entry.self.kind==='scoped'&&
   entry.self.memberships.some(v=>v.firm_key===w?.firm_key&&v.capabilities.includes('tasks.status.write'))&&project()?.status==='active';
 }
 async function saveTask(task,selected,w=workspace()){
  if(!canEdit(w)||selected===task.status||task.dependency_blocked===true&&['in_progress','completed','not_applicable'].includes(selected))return;
  const captured=entry,firm=w.firm_key,chosenFirm=firmKey,chosenProject=projectId,ticket=++read;
  const intent={version:1,request_id:globalThis.crypto.randomUUID(),owner_id:captured.owner,task_id:task.id,stage_id:task.stage_id,firm_key:firm,expected_revision:task.revision,target_status:selected};
  try{savePending(intent);}catch{restorePending(captured.owner);blocked=true;storageFault=true;message='No se pudo preparar el cambio en esta pestaña. Actualiza el acceso antes de editar.';notify();return;}
  const isCurrent=()=>current(captured)&&ticket===read&&projectId===chosenProject&&firmKey===chosenFirm;
  let acknowledged=false;busy=true;message='Guardando el estado…';notify();
  try{
   const refreshed=await api.writeScopedTask({self:captured.self,firmKey:firm,task,status:selected,requestId:intent.request_id,isCurrent});
   if(!isCurrent())return;acknowledged=true;
   snapshot=mergeTeamV2Workspaces(snapshot.workspaces.map(v=>v.firm_key===firm?refreshed:v));
   resolvePending([refreshed]);blocked=Boolean(pending)||storageFault;
   drafts.delete(task.id);const view=taskViews.get(chosenProject);if(view?.drafts){const next=structuredClone(view);delete next.drafts[task.id];if(next.draftMeta)delete next.draftMeta[task.id];taskViews.set(chosenProject,next);}message=blocked?pendingMessage:'Estado actualizado.';reconcile();
  }catch(e){
   if(!isCurrent()){if(e.notAttempted===true||e.confirmedRejection===true){try{const key=pendingKey(captured.owner),raw=storage?.getItem(key),saved=raw?JSON.parse(raw):null;if(saved?.owner_id===captured.owner&&saved.request_id===intent.request_id)storage.removeItem(key);}catch{}}return;}
   if(e.notAttempted===true||e.confirmedRejection===true)retirePending();
   blocked=Boolean(pending)||storageFault||acknowledged||e.uncertain===true||e.denied===true||e.code==='conflict';
   message=pending?pendingMessage:acknowledged?'El cambio se guardó, pero falta actualizar la vista. Actualiza el acceso antes de editar otra vez.':e.message||'No se pudo confirmar el cambio.';
   if(e.denied){snapshot=null;status='error';projectId=null;firmKey=null;}
   else if(e.code==='conflict'&&!pending){
    message='La tarea cambió. Consultando la versión actual sin reenviar el cambio…';
    try{const fresh=await api.loadScoped(captured.self,isCurrent);if(!isCurrent())return;snapshot=fresh;status='ready';blocked=storageFault||Boolean(pending);message='La tarea cambió. Revisa la versión actual; tus cambios sin guardar se conservan.';reconcile();}
    catch{if(isCurrent()){blocked=true;message='La tarea cambió y falta actualizar su lectura. Actualiza el acceso antes de guardar.';}}
   }
  }finally{if(isCurrent()){busy=false;notify();}else if(current(captured)&&ticket===read){busy=false;notify();}}
 }
 function refreshAccess(){if(!current()||navigationBusy())return;onRefreshAccess();}
 function render(document){
  if(!document?.createElement)throw new TypeError('Falta el documento.');
  const focused=document.activeElement,held=focused?.getAttribute?.('data-focus-key'),range=held&&typeof focused.selectionStart==='number'?[focused.selectionStart,focused.selectionEnd]:null;
  clearUI();
  if(held)queueMicrotask(()=>{if(!current())return;const target=[...document.querySelectorAll('.unara-scoped-root [data-focus-key]')].find(n=>n.getAttribute('data-focus-key')===held);if(target&&!target.disabled){target.focus({preventScroll:true});if(range)try{target.setSelectionRange(...range);}catch{}}});
  const el=(tag,props={},...children)=>{
   const n=document.createElement(tag);for(const[k,v]of Object.entries(props)){
    if(k==='text')n.textContent=v;else if(k==='class')n.className=v;else if(k.startsWith('on'))n.addEventListener(k.slice(2),v);
    else if(k in n)n[k]=v;else n.setAttribute(k,String(v));
   }
   for(const c of children.flat())if(c!=null)n.append(c.nodeType?c:document.createTextNode(String(c)));return n;
  };
  const button=(label,action,secondary=true)=>{const node=el('button',{type:'button',text:label,class:secondary?'secondary':'',disabled:navigationBusy()||typeof action!=='function'});node.addEventListener('click',()=>{if(!node.disabled&&typeof action==='function')action();});return node;};
  const root=el('div',{class:'unara-scoped-root'});
  if(!current()){root.append(el('p',{role:'status',text:'Actualizando tu acceso…'}));return root;}
  const c=context(),self=entry.self;
  if(self.kind==='scoped'&&status==='ready'&&!busy&&!c.busy)void operationalWorkspace.ensureLoaded();
  const selectedProject=project(),surfaceBusy=busy||c.busy||operationalBusy(),projectTitle=selectedProject?.title||(operationalWorkspace.isOpen()&&projectHeading?.owner===entry.owner&&projectHeading.epoch===entry.epoch&&projectHeading.id===projectId?projectHeading.title:null);
  const admins=adminFirms(),createInContext=admins.length>0&&(!firmKey||admins.includes(firmKey)),scoped=self.kind==='scoped',roleLabel=admins.length?'Admin':self.memberships?.some(m=>m.capabilities.includes('tasks.status.write'))?'Coordinator':'View only';
  const accountActions=[{key:'refresh',label:'Actualizar acceso',enabled:scoped,onSelect:refreshAccess}];
  if(admins.length)accountActions.push({key:'company',label:'Administración de empresas',enabled:true,onSelect:()=>openCompanyAdmin(admins[0],'catalog')});
  if(scoped&&self.memberships.some(m=>m.capabilities.includes('members.assign'))&&typeof onManageTeam==='function')accountActions.push({key:'teams',label:'Equipo',enabled:true,onSelect:()=>{if(current()&&!busy&&!context().busy)onManageTeam();}});
  uiShell=createPortalShell({root,admin:false,workspace:true,userEmail:typeof c.email==='string'?c.email:'',
   userFirstName:typeof c.firstName==='string'?c.firstName:'',userLastName:typeof c.lastName==='string'?c.lastName:'',userPhotoUrl:typeof c.photoUrl==='string'?c.photoUrl:'',
   createAvailability:{project:createInContext,client:createInContext,task:canCreateIndependent(companyMode?firmKey:null),document:false,progress:scoped&&self.memberships.some(m=>m.capabilities.includes('tasks.status.write'))},accountActions,
   onCreate:key=>{if(!current()||navigationBusy())return;if(key==='progress'){showHome('tasks');return;}beginCreate(key);},
   onAccountNavigate:()=>{if(current()&&!busy&&!context().busy){if(typeof onSettings==='function')onSettings();else if(typeof onSecurity==='function')onSecurity();}},onNavigate:scoped?railSection:undefined,onSignOut:()=>{if(current())onSignOut();}});
  uiShell.setState({admin:false,workspace:true,staff:true,readOnlyOverview:section==='overview',accountRoleLabel:scoped?roleLabel:'Mi cuenta',busy:surfaceBusy,
   active:section==='home'?'home':section==='overview'&&selectedProject?'overview':'projects',userEmail:typeof c.email==='string'?c.email:'',title:projectTitle||(section==='home'?'Home':section==='company_admin'?(adminPanel==='crm'?'Clientes':adminPanel==='documents'?'Archivos':'Settings'):section==='create_company'?'Crear':section==='overview'?'Overview':'Proyectos'),contextCompany:selectedProject&&companyMode&&['project_home','services','tasks'].includes(section)?firmKey:null,canManageCompany:false,canNavigateCompanies:true,clientPreviewControlVisible:Boolean(selectedProject),clientPreviewAvailable:false});
  uiShell.setCompanyNavigation(true,surfaceBusy,false);uiShell.setContextNavigation(true,surfaceBusy);
  if(scoped&&section==='company_admin')uiShell.contextSlot.append(renderSettingsCompanyFolders({document,companies:Object.entries(FIRMS).filter(([key])=>key!=='casa_norte').map(([key,label])=>({key,label,disabled:!admins.includes(key)})),selectedKey:firmKey,busy:busy||context().busy||companySurfaceBusy(),onSelect:key=>openCompanyAdmin(key)}));
  else if(section==='home')renderContextNavigation({root:uiShell.contextSlot,label:'Menú 2 · Home',kind:'home',items:HOME_TABS.map(([key,label])=>({key,label,active:key===homeTab,enabled:scoped&&!surfaceBusy})),onNavigate:showHome,date:new Intl.DateTimeFormat('sv-SE',{timeZone:'America/Mexico_City',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date())});
  else if(scoped&&selectedProject&&section!=='overview'&&companyMode&&firmKey)renderContextNavigation({root:uiShell.contextSlot,label:'Secciones de '+FIRMS[firmKey],kind:'company',items:[['project_home','Home'],['files','Files'],['tasks','Tasks'],['notes','Notes']].map(([key,label])=>({key,label,active:section===key,enabled:['project_home','tasks'].includes(key),hint:['files','notes'].includes(key)?'No disponible para este proyecto con el acceso actual':label})),onNavigate:key=>{if(!current()||navigationBusy()||!['project_home','tasks'].includes(key))return;closeOperational();section=key;notify();}});
  else if(scoped&&selectedProject&&section!=='overview')renderContextNavigation({root:uiShell.contextSlot,label:'Secciones del proyecto',kind:'project',items:[['project_home','Home'],['services','Servicios'],['tasks','Tareas'],['files','Archivos'],['notes','Notas']].map(([key,label])=>({key,label,active:section===key,enabled:['project_home','services','tasks'].includes(key),hint:['files','notes'].includes(key)?'Esta operación no está habilitada para este acceso':label})),onNavigate:key=>{if(!current()||navigationBusy()||!['project_home','services','tasks'].includes(key))return;closeOperational();section=key;notify();}});
  else if(scoped&&section!=='overview')renderContextNavigation({root:uiShell.contextSlot,label:'Secciones de proyectos',kind:'projects',items:[{key:'projects',label:'Proyectos',active:true,enabled:true}],onNavigate:showProjects});
  else uiShell.setContextNavigation(false);
  {
   const handlers={};for(const key of ['portfolio',...visibleFirms()])handlers[key]={home:scoped?showHome:undefined,projects:scoped?showProjects:undefined,overview:scoped?showOverview:undefined,documents:admins.length?()=>openCompanyAdmin(admins.includes(key)?key:admins[0],'documents'):undefined};
   companyNavigation=createCompanyNavigation({companyKeys:visibleFirms(),showPortfolio:true,handlers});
   if(selectedProject&&companyMode&&['project_home','tasks','services'].includes(section)&&visibleFirms().includes(firmKey))companyNavigation.selectCompany(firmKey);
   companyNavigation.markSection(section==='home'?'home':selectedProject&&section==='overview'?'overview':'projects');
   const presentation={getState:companyNavigation.getState,getMenu:companyNavigation.getMenu,getRailMenu:()=>companyNavigation.getRailMenu().filter(item=>['home','projects','overview','documents'].includes(item.key)),subscribe:companyNavigation.subscribe};
   companyMenu=mountCompanyMenu({root:uiShell.companySlot,navigation:presentation,onCompanySelect:selectFirm,onSectionSelect:railSection,showClients:true,isClientsActive:()=>section==='company_admin'&&adminPanel==='crm',clientsEnabled:admins.length>0,onOpenClients:()=>{if(admins.length)openCompanyAdmin(admins[0],'crm');}});
  }
  const content=uiShell.content;content.setAttribute('aria-busy',String(surfaceBusy));
  if(section!=='company_admin'&&hasCompanyCatalogPending())content.append(el('p',{class:'notice',role:'status',text:admins.length?'Hay un guardado administrativo pendiente de confirmar. Abre Administración de empresas desde tu cuenta para consultar su resultado.':'Hay una operación administrativa pendiente de confirmar. Solicita su revisión antes de guardar otro cambio.'}));
  const selectedClient=selectedProject?scopedClientForProject(snapshot,self,selectedProject.id):null;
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
  if(operationalWorkspace.isOpen()){content.append(operationalWorkspace.render(document,{projectId:selectedProject?.id||null,firmKey:companyMode?firmKey:null}));return root;}
  // Recovery remains reachable even when a pending receipt temporarily removes
  // an operational-only project from the ready-only directory. Never replay here.
  if(section!=='tasks'&&(operationalWorkspace.getState().hasPending||Object.values(operationalData().states).some(state=>['error','disabled','unknown','pending_other','applied_stale','project_unavailable'].includes(state?.phase))))content.append(operationalWorkspace.renderLists(document,{projectId:null,firmKey:null}));
  if(section==='create_company'){
   const panel=el('section',{class:'ps-add-panel'},el('h2',{text:'Selecciona la empresa'}),el('p',{class:'ps-muted',text:'El nuevo registro se creará únicamente dentro de la empresa que selecciones.'}));
   for(const key of admins)panel.append(button(FIRMS[key],()=>{if(!current()||busy||context().busy||!adminFirms().includes(key))return;const kind=pendingCreateKind;pendingCreateKind=null;if(['project','client','task'].includes(kind))openCompanyAdmin(key,kind==='client'?'crm':'operations',kind);}));panel.append(button('Cancelar',()=>{pendingCreateKind=null;showHome();}));content.append(panel);return root;
  }
  if(section==='company_admin'){
   const menu=el('nav',{class:'row unara-company-admin-modules','aria-label':'Menú 2 · Company administration'});
   for(const [key,label]of adminModules){const item=button(label,()=>openCompanyAdmin(firmKey,key));item.disabled=busy||context().busy||companySurfaceBusy()||key==='billing'&&firmKey!=='vision_accounts';item.setAttribute('aria-current',key===adminPanel?'page':'false');menu.append(item);}menu.append(button('Volver a Home',()=>{if(!companySurfaceBusy()&&!busy&&!context().busy)closeCompanyAdmin();}));content.append(menu);
   const controller=activeCompanyController(),surface=controller.render(document);content.append(surface);if(adminPanel==='crm'){menu.remove();const folders=surface.querySelector('[data-menu2=clients]');if(folders){uiShell.contextSlot.replaceChildren(folders);uiShell.setContextNavigation(true,busy||context().busy||companySurfaceBusy());if(admins.length>1){const choose=el('select',{class:'scope-firm-picker','aria-label':'Empresa del directorio',disabled:busy||context().busy||companySurfaceBusy()},admins.map(key=>el('option',{value:key,text:FIRMS[key]})));choose.value=firmKey;choose.addEventListener('change',()=>openCompanyAdmin(choose.value,'crm'));uiShell.contextSlot.append(choose);}}}const state=controller.getState();if(state.phase==='idle'||state.status==='idle')void controller.load();return root;
  }
  if(section==='home'){
   const today=new Intl.DateTimeFormat('sv-SE',{timeZone:'America/Mexico_City',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date());
   content.append(renderAdminHome({document,data:homeData(),operationalTasks:operationalRows(),onOperationalTask:openIndependent,nowDate:today,busy:surfaceBusy,allowedFirms:visibleFirms(),tab:homeTab,showNavigation:false,onTabChange:showHome,taskView:homeTaskView,onTaskViewChange:next=>{homeTaskView={...next};},onOpenProject:selectProject,onAllProjects:showProjects,onTask:openHomeTask}));return root;
  }
  if(!selectedProject){
   const details=homeData();
   content.append(renderProjectGallery({document,...details,projectFirmKeys:projectFirmKeys(),operationalTasks:operationalRows(),view:galleryView,busy:surfaceBusy,allowedFirmKeys:visibleFirms(),showDisabledCoverControls:true,
    clientLabelForProject:p=>scopedClientForProject(snapshot,self,p.id)?.display_name||'Cliente no disponible',onViewChange:next=>{galleryView={...next};},onOpenProject:selectProject}));return root;
  }
  const details=homeData(),today=new Intl.DateTimeFormat('sv-SE',{timeZone:'America/Mexico_City',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date());
  if(section==='project_home'){
   const view=renderProjectHome({document,project:selectedProject,client:selectedClient,services:details.services,stages:details.stages,tasks:details.tasks,operationalTasks:operationalRows(),allowedFirmKeys:visibleFirms(),onOperationalTask:openIndependent,nowDate:today,busy:surfaceBusy,restrictedData:true,navigationAvailability:{services:true,tasks:true,files:false,billing:false,notes:false},
    onOpenProject:selectProject,onNavigate:key=>{if(!current()||navigationBusy())return;closeOperational();if(['services','tasks'].includes(key)){section=key;notify();}}});
   content.append(view);return root;
  }
  if(section==='services'){
   const activeFirm=serviceViews.get(projectId)?.firm&&serviceViews.get(projectId).firm!=='all'?serviceViews.get(projectId).firm:firmKey;const managementFirm=activeFirm?(admins.includes(activeFirm)?activeFirm:null):firmsForProject().map(w=>w.firm_key).find(key=>admins.includes(key));
   content.append(renderProjectServices({document,project:selectedProject,...details,allowedFirmKeys:visibleFirms(),view:serviceViews.get(projectId)||{},busy:surfaceBusy,
    onViewChange:next=>{serviceViews.set(projectId,next);notify();},onTasks:id=>{taskViews.set(projectId,{...(taskViews.get(projectId)||{}),service:id});section='tasks';notify();},
    onCatalog:managementFirm?()=>openCompanyAdmin(managementFirm,'catalog'):undefined,onRequestAdd:managementFirm?()=>openCompanyAdmin(managementFirm,'services'):undefined,
    canManageService:service=>admins.includes(service.firm_key),onEditProject:managementFirm?()=>openCompanyAdmin(managementFirm,'operations'):undefined,onManageService:managementFirm?service=>{if(admins.includes(service.firm_key))openCompanyAdmin(service.firm_key,'services');}:undefined}));return root;
  }
  if(section==='tasks'){
   const taskWorkspace=task=>snapshot.workspaces.find(w=>visibleFirms().includes(w.firm_key)&&w.tasks.some(row=>row.id===task.id&&row.stage_id===task.stage_id));
   content.append(renderProjectTasks({document,project:selectedProject,...details,view:taskViews.get(projectId)||{},busy:surfaceBusy,nowDate:today,
    onViewChange:next=>taskViews.set(projectId,next),onRequestAdd:canCreateIndependent(companyMode?firmKey:null)?()=>beginCreate('task'):undefined,canChangeStatus:task=>{const w=taskWorkspace(task);return Boolean(w&&canEdit(w));},onSaveStatus:(task,status)=>{const w=taskWorkspace(task);if(w&&canEdit(w))void saveTask(task,status,w);}}));content.append(operationalWorkspace.renderLists(document,{projectId:selectedProject.id,firmKey:companyMode?firmKey:null,onCreate:canCreateIndependent(companyMode?firmKey:null)?()=>beginCreate('task'):undefined}));return root;
  }
  if(section==='overview'){
   const overviewEntry=entry,overviewProjectId=selectedProject.id;
   const overviewCurrent=()=>current(overviewEntry)&&section==='overview'&&project()?.id===overviewProjectId;
   const workspaces=snapshot.workspaces.filter(w=>visibleFirms().includes(w.firm_key)),details={services:workspaces.flatMap(w=>w.services),stages:workspaces.flatMap(w=>w.stages),tasks:workspaces.flatMap(w=>w.tasks)},today=new Intl.DateTimeFormat('sv-SE',{timeZone:'America/Mexico_City',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date());
   const services=details.services.filter(service=>service.project_id===selectedProject.id).map(service=>{
    const stages=details.stages.filter(stage=>stage.service_id===service.id),ids=new Set(stages.map(stage=>stage.id)),tasks=details.tasks.filter(task=>ids.has(task.stage_id)),counts=progress(tasks);
    return {id:service.id,project_id:service.project_id,firm_key:service.firm_key,total_tasks:counts.total,completed_tasks:counts.completed,percent:counts.percent,overdue_count:tasks.filter(task=>task.dependency_blocked!==true&&!['completed','not_applicable'].includes(task.status)&&task.due_on&&task.due_on<today).length,stage_count:stages.length,completed_stage_count:stages.filter(stage=>{const p=progress(tasks.filter(task=>task.stage_id===stage.id));return p.total>0&&p.total===p.completed;}).length};
   });
   content.append(renderProjectOverview({document,project:selectedProject,services,loadState:{status:'ready'},busy:surfaceBusy,onRefresh:refreshAccess,onChangeProject:showProjects,details,operationalTasks:operationalData().tasks,onOperationalTask:openIndependent,allowedFirmKeys:visibleFirms(),nowDate:today,activeTab:overviewTab,
    onTabChange:key=>{if(!overviewCurrent()||context().busy||busy)return;overviewTab=key;},
    getView:id=>overviewCurrent()&&id===overviewProjectId?overviewViews.get(id)||null:null,
    onViewChange:next=>{if(!overviewCurrent()||context().busy||busy||next?.projectId!==overviewProjectId)return;overviewViews.set(overviewProjectId,structuredClone(next));},
    permissions:{billing:false,notes:false,files:false},panels:{}}));return root;
  }
  return root;
 }
 return Object.freeze({adopt,load,render,reset,verifyCompanyAdminContinuity,resumeCompanyAfterContinuity,pauseUI:clearUI,navigate:railSection,selectCompany:selectFirm,manageCompany:openCompanyAdmin,getState:()=>({mode:entry?.self.kind||null,status,busy:busy||operationalBusy(),blocked,operationalOpen:operationalWorkspace.isOpen(),hasPending:Boolean(pending)||storageFault||hasCompanyCatalogPending()||operationalWorkspace.getState().hasPending,projectId,firmKey,section,requestedFirm,homeTab,overviewTab,adminPanel}),
  dispose(){if(disposed)return;companyAdmin?.dispose();companyOperations?.dispose();companyRecords?.dispose();companyServices?.dispose();operationalWorkspace?.dispose();reset();disposed=true;}});
}
