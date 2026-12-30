import {development} from './development.mjs?v=1.3.12.5';
import {renderAmplifyNavigation} from './amplify-navigation.mjs?v=1.4.0-f7d48cad694c';
import {renderAmplifyWorkspace,AMPLIFY_GROUPS} from './amplify-workspace.mjs?v=1.4.0-f7d48cad694c';
import {amplifyDesk} from './amplify-desk.mjs?v=1.3.11.6';
import {createAmplifyDailyLogsController} from '../1.5.27/am-daily-logs-controller.mjs';
import {siteBoard} from './site-board.mjs?v=1.3.12.3';
import {createProjectFilesHost} from './project-files-controller.mjs?v=1.3.11.8';
import {createProjectNotesWorkspace} from './project-notes-workspace.mjs?v=1.3.10';
import {createOperationalWorkspace} from './operational-workspace.mjs';
import {createCompanyServicesController} from './company-services-controller.mjs?v=1.3.11.7';
import {createCompanyServicesData} from './company-services-data.mjs';
import {createCompanyAdminController} from './company-admin-controller.mjs';
import {createCompanyAdminData} from './company-admin-data.mjs';
import {createCompanyOperationsController} from './company-operations-controller.mjs?v=1.3.12.5';
import {createCompanyOperationsData} from './company-operations-data.mjs?v=1.3.12.3';
import {createDirectory,directoryCompanies} from './staff-directory.mjs?v=1.3.11.9';
import {createCompanyRecordsController} from './company-records-controller.mjs?v=1.3.12.5';
import {createCompanyRecordsData,companyRecordsManifestKey} from './company-records-data.mjs?v=1.3.12.3';
import {createCompanyNavigation} from '../1.5.15/company-navigation.mjs';
import {mountCompanyMenu} from './company-menu.mjs?v=1.4.0-f7d48cad694c';
import {createTeamV2Data,mergeTeamV2Workspaces,teamV2AccessFingerprint} from './team-v2-data.mjs';
import {createPortalShell} from './portal-shell.mjs?v=1.4.0-f7d48cad694c';
import {renderSettingsCompanyFolders} from './company-folders.mjs';
import {createHeaderCompanyLogo} from './company-header-logo.mjs';
import {FIRMS,STATUSES,progress} from '../1.5.43/model.mjs';
import {renderAdminHome} from './admin-home.mjs?v=1.3.12.2';
import {renderProjectOverview} from './project-overview.mjs?v=1.3.12.2';
import {HOME_TABS} from './home-summary.mjs?v=1.3.11.6';
import {renderContextNavigation} from './context-navigation.mjs';
import {renderProjectGallery} from './project-gallery.mjs?v=1.3.11.6';
import {renderProjectServices} from './project-services.mjs?v=1.3.11.7';
import {renderProjectTaskWorkspace} from './project-task-workspace.mjs?v=1.3.12.2';
import {renderProjectHome} from './project-home.mjs?v=1.3.12.2';

// Separate host for scoped members and the empty authenticated shell. It never
// invokes a legacy loader, client preview, legacy document reader, or global Admin API.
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
 let companyAdmin=null,companyOperations=null,companyRecords=null,companyServices=null,operationalWorkspace=null,projectFilesHost=null,projectNotesWorkspace=null,resourceLoadScheduled=false,adminPanel='catalog';
 let pending=null,storageFault=false,section='home',requestedFirm=null,companyNavigation=null,companyMenu=null,homeTab='overview',homeTaskView={firm:'all',due:'all'},overviewTab='summary';
 let pendingCreateKind=null,companyMode=false,companyContinuityReload=null,projectHeading=null,instanceContext=null,companyReturn=null;
 let servicePage=null,serviceNotice=null;
 let accountPaused=false,accountResumeRead=null;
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
 const notify=()=>{if(renderPass)renderPass.data=null;if(current())onChange();};
 // A read can replace the entire scoped shell between press and click.
 // Keep the native button alive for that interaction, never replay a click.
 let accountPress=null;
 function deferAccountRender(){
  if(!accountPress||!current(accountPress.entry)||accountNavigationBusy()||!uiShell?.isAccountOpen())return false;
  accountPress.pending=true;
  return true;
 }
 function watchAccountPress(event){
  const key=event.type==='keydown';
  if(key?(event.key!==' '||event.repeat):(event.button!==0||!event.isPrimary))return;
  if(!event.target.closest?.('.unara-account-panel button:enabled')||!current()||accountNavigationBusy())return;
  accountPress?.cancel();
  const doc=event.target.ownerDocument,controller=new AbortController();
  const options={capture:true,signal:controller.signal};
  let timer;
  const press=accountPress={entry,pending:false,cancel(){
   controller.abort();
   clearTimeout(timer);
   if(accountPress===press)accountPress=null;
  }};
  function flush(){
   press.cancel();
   if(press.pending&&current(press.entry))notify();
  }
  function finish(e){
   if(e.type==='keyup'&&e.key!==' ')return;
   if(e.type.startsWith('pointer')&&e.pointerId!==event.pointerId)return;
   // Allow the browser to dispatch click before handling a cancelled gesture.
   clearTimeout(timer);
   timer=setTimeout(flush,0);
  }
  doc.addEventListener(key?'keyup':'pointerup',finish,options);
  doc.addEventListener('pointercancel',finish,options);
  doc.defaultView.addEventListener('blur',finish,options);
  timer=setTimeout(flush,3000);
 }
 const clearUI=()=>{accountPress?.cancel();companyMenu?.dispose();companyMenu=null;companyNavigation?.dispose();companyNavigation=null;uiShell?.dispose();uiShell=null;};
 let developmentView={}
 function reset(){directory.reset();developmentView={};
  daily.reset(true);consoleActor=null;amSection='summary';dailyBusy=false;
  servicePage=null;serviceNotice=null;savedNotice=null;accountPaused=false;accountResumeRead=null;companyMode=false;companyContinuityReload=null;projectHeading=null;instanceContext=null;companyReturn=null;resourceLoadScheduled=false;projectFilesHost?.reset();projectNotesWorkspace?.reset();operationalWorkspace?.reset();resetCompanySurfaces();++read;entry=null;status='idle';snapshot=null;message='';busy=false;blocked=false;pending=null;storageFault=false;projectId=null;firmKey=null;section='home';requestedFirm=null;homeTab='overview';homeTaskView={firm:'all',due:'all'};overviewTab='summary';pendingCreateKind=null;galleryView={query:'',company:'all',page:1};serviceViews.clear();taskViews.clear();drafts.clear();overviewViews.clear();clearUI();
 }
 function adopt(self){directory.reset();
  const c=context();
  if(disposed||!self||!['scoped','no_access'].includes(self.kind)||self.user_id!==c.owner||c.allowed!==true||!Number.isSafeInteger(c.epoch))
   throw new TypeError('Falta un acceso confirmado para este portal.');
  const keep=entry?.owner===c.owner?{projectId,firmKey,section,requestedFirm,homeTab,homeTaskView,overviewTab,adminPanel,companyMode,instanceContext,companyReturn}:null;
  projectFilesHost?.reset();projectNotesWorkspace?.reset();resourceLoadScheduled=false;resetCompanySurfaces();++read;overviewViews.clear();projectHeading=null;pendingCreateKind=null;galleryView={query:'',company:'all',page:1};servicePage=null;serviceNotice=null;serviceViews.clear();taskViews.clear();entry={owner:c.owner,epoch:c.epoch,self};snapshot=null;status=self.kind==='no_access'?'ready':'idle';
  restorePending(c.owner);message=pending?pendingMessage:storageFault?'Las actualizaciones de tareas no están disponibles en esta pestaña.':'';
  busy=false;companyMode=keep?.companyMode===true;instanceContext=keep?.instanceContext||null;companyReturn=keep?.companyReturn||null;blocked=Boolean(pending)||storageFault;drafts.clear();projectId=keep?.projectId||null;firmKey=keep?.firmKey||null;section=keep?.section||'home';requestedFirm=keep?.requestedFirm||null;homeTab=keep?.homeTab||'overview';homeTaskView=keep?.homeTaskView||{firm:'all',due:'all'};overviewTab=keep?.overviewTab||'summary';adminPanel=keep?.adminPanel||'catalog';clearUI();notify();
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
  try{if(typeof storage?.getItem!=='function')return true;return Object.entries(journalPrefixes).some(([kind,prefix])=>kind!==except&&storage.getItem(prefix+entry.owner)!==null)||except!=='records'&&['vision_accounts','legalkey','northreach','amplify','umber','smartketing'].some(firm=>storage.getItem('company-archive:'+entry.owner+':'+firm)!==null||storage.getItem('company-merge:'+firm+':unara-crm-merge-v2:'+entry.owner)!==null);}catch{return true;}
 }
 const activeCompanyController=()=>adminPanel==='services'?companyServices:adminPanel==='catalog'?companyAdmin:adminPanel==='operations'?companyOperations:companyRecords;
 const companySurfaceBusy=()=>section==='company_admin'&&activeCompanyController()?.getState().busy===true;
 function rememberCompany(key){
  if(!current()||!visibleFirms().includes(key))return;
  try{storage?.setItem('unara:last-company:'+entry.owner,key);}catch{}
 }
 function recentCompany(keys){
  let key;
  try{key=storage?.getItem('unara:last-company:'+entry.owner);}catch{}
  return keys.includes(key)?key:keys[0];
 }
 const directory=createDirectory({client,companies:FIRMS,notify,authorize:(owner,isCurrent)=>typeof waitForAuthorization==='function'?waitForAuthorization(owner,entry?.epoch,isCurrent):true});
 function showDirectory(){
  if(!current()||navigationBusy()||!directoryCompanies(entry.self).length)return;
  closeOperational();leaveInstance();resetCompanySurfaces();directory.reset();companyMode=false;projectId=null;requestedFirm=null;firmKey=null;section='directory';notify();
 }
 function openCompanyAdmin(key=adminFirms()[0],panel=adminPanel,createKind=null,record=null){
  if(!current()||navigationBusy()||companySurfaceBusy()||!adminFirms().includes(key)||!adminModules.some(([kind])=>kind===panel))return;
  rememberCompany(key);closeOperational();instanceContext=null;companyReturn=null;resetCompanySurfaces();projectId=null;requestedFirm=null;firmKey=key;adminPanel=panel;section='company_admin';const controller=activeCompanyController();if(record&&panel==='crm')void controller.openRecord(record.kind,record.id);else if(createKind&&typeof controller.openCreate==='function')void controller.openCreate(createKind);else controller.open();notify();
 }
 function companyContext(panel){return {allowed:current()&&section==='company_admin'&&(panel==='records'?['crm','documents','billing'].includes(adminPanel):adminPanel===panel),owner:entry?.owner,epoch:entry?.epoch,firmKey,adminCandidate:adminFirms().includes(firmKey),accessRevisionKey:entry?teamV2AccessFingerprint(entry.self):'',busy:context().busy===true||busy,blocked:blocked===true||administrativePending(panelJournal(adminPanel)),panel:adminPanel,projectId:instanceContext?.projectId||null};}
 const closeCompanyAdmin=()=>{if(current()){if(instanceContext){returnFromInstance();return;}resetCompanySurfaces();section='home';firmKey=null;notify();onRefreshAccess();}};
 let savedNotice=null;
 function recordSaved(change){
  if(!current()||change.firmKey!==firmKey||!adminFirms().includes(firmKey))return;
  const stamp={owner:entry.owner,firm:firmKey,until:Date.now()+4500};
  savedNotice=stamp;
  notify();
  setTimeout(()=>{
   if(savedNotice!==stamp||disposed)return;
   savedNotice=null;uiShell?.content?.querySelector('[data-uf-saved]')?.remove();
  },4550);
 }
 const companyOptions={client,storage,onSaved:recordSaved,onChange:notify,onClose:closeCompanyAdmin,onDenied:()=>{if(current()){if(instanceContext)notify();else onRefreshAccess();}},waitForAuthorization:(owner,isCurrent)=>typeof waitForAuthorization==='function'?waitForAuthorization(owner,entry?.epoch,isCurrent):true};
 companyAdmin=createCompanyAdminController({...companyOptions,getContext:()=>companyContext('catalog')});
 companyServices=createCompanyServicesController({...companyOptions,onVerified:serviceVerified,getContext:()=>companyContext('services'),onTasks:()=>{if(instanceContext?.serviceId)openServiceTasks(instanceContext.serviceId);}});
 companyOperations=createCompanyOperationsController({...companyOptions,getContext:()=>companyContext('operations')});
 companyRecords=createCompanyRecordsController({...companyOptions,getContext:()=>companyContext('records'),onOpenProject:id=>selectProject(id),onResumeFirm:firm=>openCompanyAdmin(firm,'crm')});
 // Independent tasks have their own reader, canonical controller and journal.
 // Their actor/epoch and company proof never broaden the legacy capability set.
 operationalWorkspace=createOperationalWorkspace({client,storage,
  getContext:()=>({allowed:current()&&entry.self.kind==='scoped',owner:entry?.owner,epoch:entry?.epoch,busy:busy||context().busy===true||companySurfaceBusy(),blocked:blocked||Boolean(pending)||storageFault||administrativePending(),firmKeys:visibleFirms(),accessRevisionKey:entry?teamV2AccessFingerprint(entry.self):''}),
  onChange:notify,onDenied:()=>{if(current())notify();},
  waitForAuthorization:(owner,isCurrent)=>typeof waitForAuthorization==='function'?waitForAuthorization(owner,entry?.epoch,isCurrent):true});
 projectFilesHost=createProjectFilesHost({client,storage,
  getContext:()=>({allowed:resourceAllowed(),owner:entry?.owner,epoch:entry?.epoch,projectId,projectTitle:resourceProjectTitle(),accessRevisionKey:entry?teamV2AccessFingerprint(entry.self):'',firmKeys:visibleFirms(),busy:busy||context().busy===true||companySurfaceBusy(),blocked:blocked||Boolean(pending)||storageFault||administrativePending()}),
  onChange:notify,onDenied:notify,waitForAuthorization:(owner,isCurrent)=>typeof waitForAuthorization==='function'?waitForAuthorization(owner,entry?.epoch,isCurrent):true});
 projectNotesWorkspace=createProjectNotesWorkspace({client,storage,
  getContext:()=>({allowed:resourceAllowed(),owner:entry?.owner,epoch:entry?.epoch,projectId,firmKeys:resourceFirmKeys(),activeFirm:companyMode?firmKey:null,accessRevisionKey:entry?teamV2AccessFingerprint(entry.self):'',busy:busy||context().busy===true||companySurfaceBusy(),blocked:blocked||Boolean(pending)||storageFault||administrativePending()}),
  onChange:notify,onConvertTask:value=>{if(!resourceAllowed()||navigationBusy()||value?.projectId!==projectId||!resourceFirmKeys().includes(value?.firmKey)||typeof value.title!=='string')return;const state=operationalData().states[value.firmKey];if(state?.canManage!==true||!state.snapshot?.projects.some(p=>p.id===projectId))return;void operationalWorkspace.openCreate({projectId,firmKey:value.firmKey,prefill:{title:value.title.slice(0,500)}});},
  waitForAuthorization:(owner,isCurrent)=>typeof waitForAuthorization==='function'?waitForAuthorization(owner,entry?.epoch,isCurrent):true});
 function resourceFirmKeys(){return projectId?firmsForProject(projectId).map(w=>w.firm_key).filter(f=>visibleFirms().includes(f)):[];}
 function resourceAllowed(){return current()&&entry.self.kind==='scoped'&&status==='ready'&&Boolean(projectId)&&resourceFirmKeys().length>0;}
 function resourceProjectTitle(){return visibleProjects().find(p=>p.id===projectId)?.title||'';}
 function filesAvailable(){if(!resourceAllowed())return false;const state=projectFilesHost.getState();if(state.projectId!==projectId)return false;return state.scope?.general?.can_read===true||state.scope?.companies?.some(c=>c.can_read===true)===true;}
 function notesAvailable(){return resourceAllowed();}
 function resourceBusy(){if(!current())return false;return (section==='files'||section==='overview'&&overviewTab==='files')&&projectFilesHost?.getState().busy===true||(section==='notes'||section==='overview'&&overviewTab==='notes')&&projectNotesWorkspace?.getState().busy===true;}
 function warmProjectFiles(){if(!resourceAllowed()||context().busy||busy||resourceLoadScheduled||projectFilesHost.getState().phase!=='idle')return;const captured=entry,id=projectId;resourceLoadScheduled=true;queueMicrotask(()=>{resourceLoadScheduled=false;if(current(captured)&&projectId===id&&!context().busy&&!busy&&projectFilesHost.getState().phase==='idle')void projectFilesHost.open();});}
 function filesPanel(document){const slot=document.createElement('section');slot.setAttribute('aria-label','Carpetas del proyecto');if(!resourceAllowed()){slot.textContent='No se confirmó el acceso a los archivos de este proyecto.';return slot;}slot.append(projectFilesHost.render(document));if(projectFilesHost.getState().phase==='idle')warmProjectFiles();return slot;}
 // Resource widgets request the same frozen task snapshot many times. Share it
 // only during synchronous rendering, never between events or access epochs.
 let renderPass=null;
 function operationalData(){
  const pass=renderPass;
  if(!pass||!current(pass.entry))return operationalWorkspace.datasets();
  return pass.data??=operationalWorkspace.datasets();
 }
 const operationalBusy=()=>operationalWorkspace?.getState().busy===true;
 const navigationBusy=()=>dailyBusy||busy||context().busy||companySurfaceBusy()||operationalBusy()||resourceBusy();
 // Background reads must not block a user's own Settings. Writes and uncertain
 // receipts keep their original navigation guard, including unknown phases.
 const writeBusy=s=>s?.busy===true&&(s.phase??s.status)!=='loading';
 function accountNavigationBusy(){
  const operations=operationalWorkspace.getState(),files=projectFilesHost?.getState(),notes=projectNotesWorkspace?.getState(),company=section==='company_admin'?activeCompanyController()?.getState():null;
  // Idle operations inherit the workspace's busy flag on the first read.
  // Only that read is safe to ignore. Retain all write and pending guards.
  const inheritedRead=busy&&status==='loading'&&!companySurfaceBusy()&&!operations.hasPending;
  const operationBlocks=s=>writeBusy(s)&&!(inheritedRead&&s.phase==='idle'&&!s.pending);
  return context().busy||busy&&status!=='loading'||Object.values(operations.states||{}).some(operationBlocks)||writeBusy(files)||Object.values(notes?.states||{}).some(writeBusy)||writeBusy(company);
 }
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
 const adminProbe=createCompanyAdminData(client),operationsProbe=createCompanyOperationsData(client),recordsProbe=createCompanyRecordsData(client),servicesProbe=createCompanyServicesData(client);
 async function verifyCompanyAdminContinuity(parentCurrent){
  if(!current()||typeof parentCurrent!=='function'||!parentCurrent())return false;
  // The outer host still proves identity, MFA/session and the complete self-access fingerprint.
  // Hidden module metadata is re-read before it can be rendered on return.
  if(section==='services')servicePage=null;
  if(accountPaused||section!=='company_admin')return true;
  if(['documents','billing'].includes(adminPanel))return false; // Signed object metadata is never certified by an unrelated epoch.
  const previous=activeCompanyController().getState();if(!previous.authorized)return true;
  const captured=entry,firm=firmKey,panel=adminPanel,live=()=>current(captured)&&parentCurrent()&&section==='company_admin'&&firmKey===firm&&adminPanel===panel&&adminFirms().includes(firm);
  if(!live())return false;
  try{const probe=panel==='catalog'?adminProbe:panel==='operations'?operationsProbe:panel==='services'?servicesProbe:recordsProbe;const fresh=await probe.self(captured.owner,firm,live);const proof=['crm','documents','billing'].includes(panel)?companyRecordsManifestKey(fresh):fresh.permission_fingerprint;if(!live()||proof!==previous.permissionFingerprint)return false;
   if(['operations','services'].includes(panel)){await (panel==='services'?servicesProbe:operationsProbe).read(fresh,live);if(!live())return false;companyContinuityReload={entry:captured,firm,panel};}return true;}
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
 function rememberCompanyReturn(){return {owner:entry.owner,projectId,section,firmKey,companyMode};}
 // The operational workspace contains only active services. Read contracted
 // and undecided instances exclusively through each authorized company API.
 const directoryApi=createCompanyServicesData(client,{waitForAuthorization:companyOptions.waitForAuthorization});
 function projectDirectory(id,admins){
  if(servicePage?.entry===entry&&servicePage.id===id)return servicePage;
  const page=servicePage={entry,id,rows:[],pending:new Set(admins),failed:new Set(),attach:new Set()};
  for(const firm of admins)queueMicrotask(async()=>{
   const live=()=>servicePage===page&&current(page.entry)&&section==='services'&&projectId===id&&adminFirms().includes(firm);
   if(!live())return;
   try{
    const scope=await directoryApi.self(page.entry.owner,firm,live);
    const data=await directoryApi.read(scope,live);
    if(!live())return;
    const p=data.projects.find(p=>p.id===id);
    if(p?.can_attach&&scope.can_manage_services)page.attach.add(firm);
    if(p)for(const s of data.services.filter(s=>s.project_id===id)){
     const t=data.templates.find(t=>t.id===s.template_id&&t.revision===s.template_revision);
     page.rows.push({...s,service_id:s.id,firm_key:firm,active:s.state==='active',
      planned:t?{stages:t.stage_count,tasks:t.task_count}:null});
    }
   }catch{if(live())page.failed.add(firm);}
   finally{if(live()){
    page.pending.delete(firm);
    // A late response from a different company must not replace the button
    // between pointerdown and click in the currently selected company.
    const selected=serviceViews.get(id)?.firm||(companyMode?firmKey:'all');
    if(selected===firm||(selected==='all'&&!page.pending.size))notify();
   }}
  });
  return page;
 }
 function openProjectService(id,firm){
  if(!current()||navigationBusy()||section!=='services'||!project()||projectId!==id||
     !adminFirms().includes(firm)||!servicePage?.attach.has(firm)||servicePage.id!==id)return;
  const back=rememberCompanyReturn();closeOperational();resetCompanySurfaces();
  companyReturn=back;instanceContext={kind:'create_service',projectId:id};
  firmKey=firm;companyMode=true;requestedFirm=null;section='company_admin';adminPanel='services';
  void companyServices.openProject({projectId:id});notify();
 }
 function serviceVerified(saved){
  if(!current()||section!=='company_admin'||adminPanel!=='services'||saved.firmKey!==firmKey||
     saved.projectId!==instanceContext?.projectId||!adminFirms().includes(firmKey))return;
  serviceNotice={...saved,owner:entry.owner};
  serviceViews.set(saved.projectId,{firm:saved.firmKey});
  returnFromInstance();
 }
 function canonicalService(id){return (section==='services'&&servicePage?.entry===entry&&servicePage.id===projectId&&
   servicePage.rows.find(s=>s.id===id&&s.project_id===projectId&&adminFirms().includes(s.firm_key)))|| (snapshot?.workspaces||[]).filter(w=>visibleFirms().includes(w.firm_key)).flatMap(w=>w.services).find(service=>service.id===id&&service.project_id===projectId)||null;}
 function leaveInstance(){if(instanceContext){resetCompanySurfaces();instanceContext=null;companyReturn=null;}}
 function returnFromInstance(){
  if(!current()||navigationBusy())return;
  const back=companyReturn;resetCompanySurfaces();instanceContext=null;companyReturn=null;
  if(back?.owner===entry.owner&&visibleProjects().some(p=>p.id===back.projectId)){
   projectId=back.projectId;section=['services','tasks','project_home'].includes(back.section)?back.section:'services';firmKey=visibleFirms().includes(back.firmKey)?back.firmKey:null;companyMode=back.companyMode===true&&Boolean(firmKey);
  }else{projectId=null;firmKey=null;companyMode=false;section='projects';}
  notify();void load();
 }
 function openServiceInstance(service){
  if(!current()||navigationBusy()||typeof companyServices.openInstance!=='function')return;
  const row=canonicalService(service?.id);if(!row||row.firm_key!==service.firm_key||!adminFirms().includes(row.firm_key))return;
  const back=rememberCompanyReturn();closeOperational();resetCompanySurfaces();companyReturn=back;instanceContext={kind:'service',projectId:row.project_id,serviceId:row.id};
  projectId=row.project_id;firmKey=row.firm_key;companyMode=true;requestedFirm=null;section='company_admin';adminPanel='services';
  void companyServices.openInstance({projectId:row.project_id,serviceId:row.id});notify();
 }
 function openServiceTaskEditor(task,service){
  if(!current()||navigationBusy()||typeof companyOperations.openEdit!=='function')return;
  const w=(snapshot?.workspaces||[]).find(w=>visibleFirms().includes(w.firm_key)&&w.tasks.some(row=>row.id===task?.id&&row.stage_id===task.stage_id));
  const row=w?.tasks.find(row=>row.id===task.id&&row.stage_id===task.stage_id),stage=w?.stages.find(stage=>stage.id===row?.stage_id),owned=w?.services.find(s=>s.id===stage?.service_id&&s.project_id===projectId);
  if(!row||!owned||row.revision!==task.revision||row.status!==task.status||service&&service.id!==owned.id||!adminFirms().includes(w.firm_key))return;
  const back=rememberCompanyReturn();closeOperational();resetCompanySurfaces();companyReturn=back;instanceContext={kind:'task',projectId:owned.project_id,serviceId:owned.id,taskId:row.id};
  projectId=owned.project_id;firmKey=owned.firm_key;companyMode=true;requestedFirm=null;section='company_admin';adminPanel='operations';
  void companyOperations.openEdit('task',row.id,{projectId:owned.project_id,serviceId:owned.id});notify();
 }
 function openServiceTasks(id){
  if(!current()||navigationBusy())return;
  const row=canonicalService(id);if(!row)return;
  closeOperational();leaveInstance();projectId=row.project_id;firmKey=row.firm_key;companyMode=true;requestedFirm=null;section='tasks';
  const view=taskViews.get(projectId)||{};taskViews.set(projectId,{...view,source:'services',expandedGroups:{...(view.expandedGroups||{}),['service:'+row.id]:true}});notify();void load();
 }
 function navigateProjectSection(key){
  if(!current()||navigationBusy()||!['project_home','services','tasks','files','notes'].includes(key)||!project()||key==='files'&&!filesAvailable()||key==='notes'&&!notesAvailable())return;
  closeOperational();leaveInstance();section=key;notify();
 }

 function firmsForProject(id=projectId,data=operationalData()){
  const allowed=new Set(visibleFirms()),keys=new Set((snapshot?.workspaces||[]).filter(w=>allowed.has(w.firm_key)&&w.projects.some(v=>v.id===id)).map(w=>w.firm_key));
  for(const p of data.projects)if(p.id===id)for(const key of p.firms||[])if(allowed.has(key))keys.add(key);
  return [...keys].map(firm_key=>({firm_key}));
 }
 function visibleProjects(){
  const data=operationalData();
  const directory=new Map((snapshot?.projects||[]).filter(p=>p.status==='active').map(p=>[p.id,{id:p.id,title:p.title,status:'active'}]));
  for(const p of data.projects)if(p.status==='active'&&Array.isArray(p.firms)&&p.firms.some(key=>visibleFirms().includes(key)))directory.set(p.id,{id:p.id,title:p.title,status:'active'});
  return [...directory.values()].map(p=>({...p,firms:firmsForProject(p.id,data).map(w=>w.firm_key)})).filter(p=>p.firms.length>0);
 }
 function project(){const value=visibleProjects().find(v=>v.id===projectId)||null;if(value&&entry)projectHeading={owner:entry.owner,epoch:entry.epoch,id:value.id,title:value.title};return value;}
 function projectFirmKeys(){return new Map(visibleProjects().map(p=>[p.id,p.firms]));}
 function awaitingOperationalProjects(){const states=operationalData().states;return visibleFirms().some(firm=>!states[firm]||['idle','loading','saving'].includes(states[firm].phase));}
 function reconcile(){
  const firms=visibleFirms();if(!firms.includes(requestedFirm))requestedFirm=null;
  if(section==='company_admin'){requestedFirm=null;if(!adminFirms().includes(firmKey)||instanceContext&&!visibleProjects().some(p=>p.id===instanceContext.projectId)){resetCompanySurfaces();instanceContext=null;companyReturn=null;projectId=null;section='home';firmKey=null;}else projectId=instanceContext?.projectId||null;return;}
  if(section==='directory'&&!directoryCompanies(entry.self).length)section='home';
  if(section==='directory'||section==='home'||section==='projects'){projectId=null;firmKey=null;companyMode=false;return;}
  if(!visibleProjects().some(v=>v.id===projectId)){if(projectId&&awaitingOperationalProjects())return;projectId=null;firmKey=null;return;}
  if(section==='overview'){firmKey=null;companyMode=false;return;}
  if(section==='project_home'){if(firmKey&&!firms.includes(firmKey))firmKey=null;return;}
  if(['files','notes'].includes(section)){if(companyMode&&(!firmKey||!firmsForProject().some(w=>w.firm_key===firmKey))){companyMode=false;firmKey=null;section='project_home';}else if(!companyMode)firmKey=null;return;}
  if(!firms.includes(firmKey))firmKey=firmsForProject()[0]?.firm_key||firms[0]||null;
 }
 async function load(){
  if(!current()||context().busy||busy||entry.self.kind!=='scoped')return;
  const captured=entry,ticket=++read,isCurrent=()=>current(captured)&&ticket===read;
  busy=true;status='loading';message='';notify();
  try{
   const [next,grant]=await Promise.all([api.loadScoped(captured.self,isCurrent),adminFirms().includes('amplify')?
    Promise.resolve().then(()=>client.rpc('unara_v1311_am_access',{})).catch(()=>null):null]);
   if(!isCurrent())return;
   consoleActor=grant?.data===true&&!grant.error?captured:null;
   snapshot=next;status='ready';restorePending(captured.owner);resolvePending(next.workspaces);blocked=Boolean(pending)||storageFault;
   message=pending?pendingMessage:storageFault?'Las actualizaciones de tareas no están disponibles en esta pestaña.':'';drafts.clear();
  }catch(e){if(!isCurrent())return;snapshot=null;status='error';blocked=true;projectId=null;firmKey=null;message=e.message||'No se pudo consultar tu espacio.';}
  finally{if(isCurrent()){busy=false;if(status==='ready')reconcile();notify();}}
 }
 let consoleActor=null,amSection='summary',dailyBusy=false;
 const hasConsole=()=>current()&&entry===consoleActor&&status==='ready'&&companyMode&&firmKey==='amplify'&&adminFirms().includes('amplify')&&
  workspace()?.services.some(s=>s.project_id===projectId&&s.firm_key==='amplify'&&s.active===true);
 const daily=createAmplifyDailyLogsController({
  client:{rpc:(name,args)=>client.rpc(name.replace('unara_v1_am_','unara_v1311_am_'),args)},storage,
  getContext:()=>({owner:entry?.owner,epoch:entry?.epoch,context:entry,allowed:hasConsole()&&section==='project_home'&&amSection==='daily_logs',
   project:project(),services:workspace()?.services||[],busy:navigationBusy(),canEdit:!blocked&&!pending&&!storageFault&&!administrativePending()}),
  onChange:()=>{if(hasConsole()&&amSection==='daily_logs')notify();},
  beginMutation:c=>{
   if(!hasConsole()||c.context!==entry||c.project?.id!==projectId||navigationBusy()||blocked||pending||storageFault||administrativePending())return;
   dailyBusy=true;return ()=>{if(c.context===entry)dailyBusy=false;};
  },onFiles:()=>navigateProjectSection('files')
 });
 function openAmplify(key){
  if(!hasConsole()||navigationBusy()||!AMPLIFY_GROUPS.some(g=>g.items.some(i=>i.key===key)))return;
  if(key!==amSection)daily.reset();
  closeOperational();leaveInstance();amSection=key;section='project_home';notify();
 }
 function renderConsole(document,content,details,selectedProject,selectedClient,surfaceBusy){
  const origin=entry,id=projectId,tab=amSection,service=workspace().services.find(s=>s.project_id===id&&s.firm_key==='amplify'&&s.active);
  const valid=()=>current(origin)&&hasConsole()&&projectId===id&&section==='project_home'&&tab===amSection&&!navigationBusy();
  const slot=document.createElement('div');slot.dataset.amPanel=tab;content.append(slot);
  if(surfaceBusy){slot.textContent='Consultando la obra…';return;}
  if(['invoices','client_updates','notification_history','plans_specs','videos','subs_vendors','internal_users'].includes(tab)){
   slot.append(amplifyDesk({client,owner:origin.owner,project:selectedProject,service,current:valid,initial:tab}));return;
  }
  if(tab==='daily_logs'){slot.append(daily.render(document));return;}
  const files=projectFilesHost.getState();
  const documents=files.projectId===id&&files.canRead?files.visibleDocuments.filter(d=>d.project_id===id&&['general','amplify'].includes(d.folder_key))
    .map(d=>({...d,active:true,shared_with_client:d.client_visible,service_id:d.folder_key==='general'?null:service.id})):null;
  let metadata={},cardClient=selectedClient,cardContacts=[];
  const display=(clientRow=cardClient,contacts=cardContacts)=>{
   cardClient=clientRow;cardContacts=contacts;
   const target={...selectedProject,...metadata,client_id:clientRow?.id||null};
   if(!target.contact_id&&contacts.length===1)target.contact_id=contacts[0].id;
   slot.replaceChildren(renderAmplifyWorkspace({document,section:tab,data:{...details,projects:[target],documents},
    workspaceInfo:{clients:clientRow?[clientRow]:[],contacts},view:{projectId:id},busy:surfaceBusy,
    onChangeProject:()=>{if(valid())content.querySelector('.amp-picker select')?.focus();},
    onSection:key=>{if(valid())openAmplify(key);},onOpenProject:()=>{if(valid())showOverview();},
    onOpenTasks:()=>{if(valid())navigateProjectSection('tasks');},onOpenFiles:()=>{if(valid())navigateProjectSection('files');}}));
  };
  display();
  if(tab==='job_details')void operationsProbe.self(origin.owner,'amplify',valid)
   .then(scope=>operationsProbe.read(scope,valid)).then(result=>{
    if(!valid()||!slot.isConnected)return;
    const row=result.projects.find(p=>p.id===id);
    if(row){metadata={development_route:row.development_route,disposition:row.disposition,created_at:row.created_at,contact_id:row.contact_id};display();}
   }).catch(()=>{if(slot.isConnected&&valid())slot.append('No se pudo completar la ficha de obra.');});
  if(tab==='client_contacts'||tab==='job_details'){
   const directory=document.createElement('button');directory.type='button';directory.textContent='Directorio de Amplify';
   directory.onclick=()=>{if(valid())openCompanyAdmin('amplify','crm');};content.append(directory);
   if(selectedClient)void recordsProbe.read({owner:origin.owner,firmKey:'amplify',panel:'crm'},valid).then(result=>{
    if(!valid()||!slot.isConnected)return;
    const row=result.clients.find(c=>c.id===selectedClient.id);if(!row)return;
    const contacts=result.links.filter(link=>link.client_id===row.id).flatMap(link=>{
     const person=result.people.find(r=>r.id===link.person_id);
     return person?[{...person.profile,id:person.id,display_name:person.display_name,role_label:link.role_label,client_id:row.id}]:[];
    });
    display({...row.profile,id:row.id,display_name:row.display_name},contacts);
   }).catch(()=>{if(slot.isConnected&&valid())slot.append('No se pudieron actualizar los contactos. Consulta el directorio.');});
  }
 }
 function selectProject(id){
  if(!current()||navigationBusy()||!visibleProjects().some(v=>v.id===id))return;
  if(projectId!==id)developmentView={}
  closeOperational();leaveInstance();projectId=id;firmKey=visibleFirms().includes(requestedFirm)&&firmsForProject(id).some(w=>w.firm_key===requestedFirm)?requestedFirm:null;companyMode=Boolean(firmKey);section=companyMode?'project_home':'overview';overviewTab='summary';requestedFirm=null;reconcile();notify();
 }
 function beginCreate(kind){
  if(!current()||navigationBusy()||!['project','client','task'].includes(kind))return;
  if(kind==='task'){const firm=companyMode&&firmKey?firmKey:null;if(!canCreateIndependent(firm))return;void operationalWorkspace.openCreate({...(firm?{firmKey:firm}:{}),...(projectId?{projectId}:{})});return;}
  if(!adminFirms().length)return;if(firmKey){if(!adminFirms().includes(firmKey))return;openCompanyAdmin(firmKey,kind==='client'?'crm':'operations',kind);return;}pendingCreateKind=kind;section='create_company';notify();
 }
 function showProjects(){
  if(!current()||navigationBusy())return;closeOperational();leaveInstance();projectId=null;firmKey=null;requestedFirm=null;section='projects';notify();
 }
 function showHome(tab=homeTab){
  if(!current()||navigationBusy())return;closeOperational();leaveInstance();homeTab=HOME_TABS.some(([key])=>key===tab)?tab:'overview';projectId=null;firmKey=null;requestedFirm=null;section='home';notify();
 }
 function getFeed(){
  if(!current()||status!=='ready'||!snapshot||context().busy)return null;
  const today=new Intl.DateTimeFormat('sv-SE',{timeZone:'America/Mexico_City',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date());
  const firms=visibleFirms().filter(key=>!companyMode||!firmKey||key===firmKey);
  const permitted={workspaces:snapshot.workspaces.filter(w=>firms.includes(w.firm_key))};
  return {readIndependent(f,p){return client.rpc('unara_v1311_operational_history',{owner_id:this.owner,f,p})},readEvents(f,p){return client.rpc('unara_v139_operations',{owner_id:this.owner,f,p,op:'read',arg:{},request:crypto.randomUUID()})},today,data:homeData(),operationalTasks:operationalRows(),allowedFirms:firms,owner:entry.owner,email:context().email,
   clientFor:id=>scopedClientForProject(permitted,entry.self,id)?.display_name,
   openProject:selectProject,openIndependent,openTask:(task,target)=>{
    if(!current()||navigationBusy()||!visibleFirms().includes(target.firmKey))return;
    const prev=taskViews.get(target.projectId)||{},group='service:'+target.serviceId;
    taskViews.set(target.projectId,{...prev,query:'',source:'all',tab:['completed','not_applicable'].includes(task.status)?'completed':'active',
     expandedGroups:{...prev.expandedGroups,[group]:true},expandedStages:{...prev.expandedStages,[group+':stage:'+task.stage_id]:true}});
    openHomeTask(task,target);
   }};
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
  amSection='summary';daily.reset();
  rememberCompany(key);closeOperational();leaveInstance();if(!project()||!firmsForProject().some(w=>w.firm_key===key)){requestedFirm=key;projectId=null;firmKey=null;section='projects';galleryView={...galleryView,company:key,page:1};notify();return;}
  firmKey=key;companyMode=true;requestedFirm=null;section='project_home';notify();
 }
 function showOverview(){if(!current()||navigationBusy())return;closeOperational();leaveInstance();section='overview';firmKey=null;requestedFirm=null;notify();}
 function showTasks(){if(!current()||navigationBusy()||!project())return;closeOperational();leaveInstance();section='tasks';firmKey=visibleFirms().includes(firmKey)?firmKey:firmsForProject()[0]?.firm_key||visibleFirms()[0]||null;notify();}
 function railSection(key){if(key==='clients')return showDirectory();if(key==='documents'){if(project()&&filesAvailable())navigateProjectSection('files');else if(!project()&&adminFirms().length)openCompanyAdmin(recentCompany(adminFirms()),'documents');return;}if(key==='overview'){showOverview();return;}if(key==='home'){showHome();return;}if(key==='projects')showProjects();}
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
   drafts.delete(task.id);const view=taskViews.get(chosenProject);if(view){const next=structuredClone(view);if(next.drafts)delete next.drafts[task.id];if(next.draftMeta)delete next.draftMeta[task.id];if(next.statusDrafts)delete next.statusDrafts['service:'+task.id];taskViews.set(chosenProject,next);}message=blocked?pendingMessage:'Estado actualizado.';reconcile();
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
 function pauseForAccount(){directory.reset();servicePage=null;accountPaused=true;clearUI();}
 async function readAccountSurface(held){
  if(accountResumeRead!==held||!current(held.entry)||section!=='company_admin'||firmKey!==held.firm||adminPanel!==held.panel)return;
  const controller=activeCompanyController();
  if(context().busy||controller.getState().busy){held.phase='blocked';notify();return;}
  held.phase='loading';notify();
  let confirmed=false;
  try{confirmed=await controller.load()===true;}catch{confirmed=false;}
  finally{
   if(accountResumeRead!==held||!current(held.entry)||section!=='company_admin'||firmKey!==held.firm||adminPanel!==held.panel)return;
   // A skipped or failed read must never reveal the old hidden metadata.
   if(confirmed&&!controller.getState().busy)accountResumeRead=null;
   else held.phase='blocked';
   notify();
  }
 }
 function resumeAccountSurface(){
  if(!accountPaused)return;
  accountPaused=false;
  if(!current()||section!=='company_admin')return;
  const held={entry,firm:firmKey,panel:adminPanel,phase:'loading'};accountResumeRead=held;
  queueMicrotask(()=>void readAccountSurface(held));
 }
 function render(document){if(section!=='directory')directory.reset();
  if(section!=='services'||servicePage?.id!==projectId)servicePage=null;
  if(section!=='services'&&section!=='company_admin')serviceNotice=null;
  const previous=renderPass;
  renderPass={entry,data:null};
  try{return renderPage(document);}
  finally{renderPass=previous;if(previous)previous.data=null;}
 }
 function renderPage(document){
  resumeAccountSurface();
  if(accountResumeRead&&(!current(accountResumeRead.entry)||section!=='company_admin'||firmKey!==accountResumeRead.firm||adminPanel!==accountResumeRead.panel))accountResumeRead=null;
  if(!document?.createElement)throw new TypeError('Falta el documento.');
  const focused=document.activeElement,held=focused?.getAttribute?.('data-focus-key'),range=held&&typeof focused.selectionStart==='number'?[focused.selectionStart,focused.selectionEnd]:null;
  const restoreAccount=uiShell?.isAccountOpen()===true;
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
  const selectedProject=project();if(selectedProject&&status==='ready')warmProjectFiles();const surfaceBusy=dailyBusy||busy||c.busy||operationalBusy()||resourceBusy()||accountResumeRead?.phase==='loading',projectTitle=selectedProject?.title||(operationalWorkspace.isOpen()&&projectHeading?.owner===entry.owner&&projectHeading.epoch===entry.epoch&&projectHeading.id===projectId?projectHeading.title:null);
  const admins=adminFirms(),createInContext=admins.length>0&&(!firmKey||admins.includes(firmKey)),scoped=self.kind==='scoped',roleLabel=admins.length?'Admin':self.memberships?.some(m=>m.capabilities.includes('tasks.status.write'))?'Coordinator':'View only';
  const accountActions=[{key:'refresh',label:'Actualizar acceso',enabled:scoped,onSelect:refreshAccess}];
  if(admins.length)accountActions.push({key:'company',label:'Administración de empresas',enabled:true,onSelect:()=>openCompanyAdmin(admins[0],'operations')});
  if(scoped&&self.memberships.some(m=>m.capabilities.includes('members.assign'))&&typeof onManageTeam==='function')accountActions.push({key:'teams',label:'Equipo',enabled:true,onSelect:()=>{if(current()&&!busy&&!context().busy)onManageTeam();}});
  uiShell=createPortalShell({root,admin:false,workspace:true,userEmail:typeof c.email==='string'?c.email:'',
   userFirstName:typeof c.firstName==='string'?c.firstName:'',userLastName:typeof c.lastName==='string'?c.lastName:'',userPhotoUrl:typeof c.photoUrl==='string'?c.photoUrl:'',
   createAvailability:{project:createInContext,client:createInContext,task:canCreateIndependent(companyMode?firmKey:null),document:false,progress:scoped&&self.memberships.some(m=>m.capabilities.includes('tasks.status.write'))},accountActions,
   onCreate:key=>{if(!current()||navigationBusy())return;if(key==='progress'){showHome('tasks');return;}beginCreate(key);},
   searchable:scoped&&section!=='company_admin'&&section!=='create_company',getFeed,onAccountNavigate:()=>{if(!current()||accountNavigationBusy())return false;if(typeof onSettings==='function')return onSettings();return onSecurity?.()??false;},onNavigate:scoped?railSection:undefined,onSignOut:()=>{if(current())onSignOut();}});
  uiShell.setState({admin:false,workspace:true,staff:true,readOnlyOverview:section==='overview',accountRoleLabel:scoped?roleLabel:'Mi cuenta',busy:surfaceBusy,accountBusy:accountNavigationBusy(),
   active:section==='home'?'home':section==='overview'&&selectedProject?'overview':'projects',userEmail:typeof c.email==='string'?c.email:'',title:projectTitle||(section==='home'?'Home':section==='directory'?'Clientes':section==='company_admin'?(adminPanel==='crm'?'Clientes':adminPanel==='documents'?'Archivos':'Settings'):section==='create_company'?'Crear':section==='overview'?'Overview':'Proyectos'),contextCompany:selectedProject&&companyMode&&(['project_home','services','tasks','files','notes'].includes(section)||section==='company_admin'&&instanceContext)?firmKey:null,canManageCompany:false,canNavigateCompanies:true,clientPreviewControlVisible:Boolean(selectedProject),clientPreviewAvailable:false});
  root.addEventListener('pointerdown',watchAccountPress,true);
  root.addEventListener('keydown',watchAccountPress,true);
  if(restoreAccount){
   uiShell.openAccount();
   // The shell is still detached at this point, so restore keyboard focus after mounting.
   const label=focused?.closest?.('.unara-account-panel button')?.getAttribute('aria-label');
   if(label)queueMicrotask(()=>{
    if(!root.isConnected||!uiShell?.isAccountOpen())return;
    const match=[...root.querySelectorAll('.unara-account-panel button:enabled')].find(b=>b.getAttribute('aria-label')===label);
    match?.focus({preventScroll:true});
   });
  }
  uiShell.setCompanyNavigation(true,surfaceBusy,false);uiShell.setContextNavigation(true,surfaceBusy);
  if(scoped&&section==='company_admin'&&instanceContext)renderContextNavigation({root:uiShell.contextSlot,label:'Secciones de '+FIRMS[firmKey],kind:'company',items:[['project_home','Home'],['services','Servicios'],['tasks','Tareas'],['files','Archivos'],['notes','Notas']].map(([key,label])=>({key,label,active:key==='services'&&instanceContext.kind!=='task'||key==='tasks'&&instanceContext.kind==='task',enabled:!surfaceBusy&&(key==='files'?filesAvailable():key==='notes'?notesAvailable():true)})),onNavigate:navigateProjectSection});
  else if(scoped&&section==='company_admin')uiShell.contextSlot.append(renderSettingsCompanyFolders({document,companies:Object.entries(FIRMS).filter(([key])=>key!=='casa_norte').map(([key,label])=>({key,label,disabled:!admins.includes(key)})),selectedKey:firmKey,busy:busy||context().busy||companySurfaceBusy(),onSelect:key=>openCompanyAdmin(key)}));
  else if(section==='home')renderContextNavigation({root:uiShell.contextSlot,label:'Menú 2 · Home',kind:'home',items:[...HOME_TABS,...(directoryCompanies(self).length?[['clients','Clientes']]:[])].map(([key,label])=>({key,label,active:key===homeTab,enabled:scoped&&!surfaceBusy})),onNavigate:key=>key==='clients'?showDirectory():showHome(key),date:new Intl.DateTimeFormat('sv-SE',{timeZone:'America/Mexico_City',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date())});
  else if(scoped&&selectedProject&&hasConsole()&&['project_home','services','tasks','files','notes'].includes(section)){
   renderAmplifyNavigation({root:uiShell.contextSlot,section:section==='project_home'?amSection:null,busy:surfaceBusy,onNavigate:openAmplify});
  }
  else if(scoped&&selectedProject&&section!=='overview'&&companyMode&&firmKey)renderContextNavigation({root:uiShell.contextSlot,label:'Secciones de '+FIRMS[firmKey],kind:'company',items:[['project_home','Home'],['services','Servicios'],['files','Files'],['tasks','Tasks'],['notes','Notes']].map(([key,label])=>({key,label,active:section===key,enabled:!surfaceBusy&&(key==='files'?filesAvailable():key==='notes'?notesAvailable():true),hint:key==='files'&&!filesAvailable()?'El acceso a archivos se comprueba con los permisos de este proyecto':label})),onNavigate:navigateProjectSection});
  else if(scoped&&selectedProject&&section!=='overview')renderContextNavigation({root:uiShell.contextSlot,label:'Secciones del proyecto',kind:'project',items:[['project_home','Home'],['services','Servicios'],['tasks','Tareas'],['files','Archivos'],['notes','Notas']].map(([key,label])=>({key,label,active:section===key,enabled:!surfaceBusy&&(key==='files'?filesAvailable():key==='notes'?notesAvailable():true),hint:key==='files'&&!filesAvailable()?'El acceso a archivos se comprueba con los permisos de este proyecto':label})),onNavigate:navigateProjectSection});
  else if(scoped&&section!=='overview'&&section!=='projects'&&section!=='directory')renderContextNavigation({root:uiShell.contextSlot,label:'Secciones de proyectos',kind:'projects',items:[{key:'projects',label:'Proyectos',active:true,enabled:true}],onNavigate:showProjects});
  else uiShell.setContextNavigation(false);
  {
   const handlers={};for(const key of ['portfolio',...visibleFirms()])handlers[key]={home:scoped?showHome:undefined,projects:scoped?showProjects:undefined,overview:scoped?showOverview:undefined,documents:selectedProject?(filesAvailable()?()=>navigateProjectSection('files'):undefined):admins.length?()=>openCompanyAdmin(admins.includes(key)?key:admins[0],'documents'):undefined};
   companyNavigation=createCompanyNavigation({companyKeys:visibleFirms(),showPortfolio:true,handlers});
   if(selectedProject&&companyMode&&(['project_home','tasks','services','files','notes'].includes(section)||section==='company_admin'&&instanceContext)&&visibleFirms().includes(firmKey))companyNavigation.selectCompany(firmKey);
   companyNavigation.markSection(section==='home'?'home':selectedProject&&section==='overview'?'overview':'projects');
   const presentation={getState:companyNavigation.getState,getMenu:companyNavigation.getMenu,getRailMenu:()=>companyNavigation.getRailMenu().filter(item=>['home','projects','overview','documents'].includes(item.key)),subscribe:companyNavigation.subscribe};
   companyMenu=mountCompanyMenu({root:uiShell.companySlot,navigation:presentation,onCompanySelect:selectFirm,onSectionSelect:railSection,showClients:true,isClientsActive:()=>section==='directory'||section==='company_admin'&&adminPanel==='crm',clientsEnabled:directoryCompanies(self).length>0,onOpenClients:showDirectory});
  }
  const content=uiShell.content;
  if(savedNotice&&savedNotice.owner===entry.owner&&savedNotice.firm===firmKey&&section==='company_admin'&&savedNotice.until>Date.now()){
   content.append(el('p',{'data-uf-saved':'',role:'status',text:'✓ Cambios guardados',style:'position:fixed;right:16px;bottom:24px;z-index:50;padding:12px 18px;border-radius:10px;background:#105348;color:white;pointer-events:none'}));
  }
  content.setAttribute('aria-busy',String(surfaceBusy));
  if(accountResumeRead){const held=accountResumeRead;content.append(el('p',{role:'status',text:held.phase==='loading'?'Actualizando la sección antes de continuar…':'Falta confirmar la lectura de esta sección. Tus cambios pendientes se conservan.'}));if(held.phase==='blocked')content.append(el('button',{type:'button',text:'Reintentar lectura',onclick:()=>void readAccountSurface(held)}));return root;}
  if(section!=='company_admin'&&hasCompanyCatalogPending())content.append(el('p',{class:'notice',role:'status',text:admins.length?'Hay un guardado administrativo pendiente de confirmar. Abre Administración de empresas desde tu cuenta para consultar su resultado.':'Hay una operación administrativa pendiente de confirmar. Solicita su revisión antes de guardar otro cambio.'}));
  if(scoped&&selectedProject&&companyMode&&firmKey==='amplify'&&['project_home','files','tasks','services','notes'].includes(section)){
   const permitted=()=>visibleProjects().filter(p=>p.firms.includes('amplify'));
   const picker=el('select',{'aria-label':'Obra de Amplify',disabled:surfaceBusy},permitted().map(p=>el('option',{value:p.id,text:p.title})));
   picker.value=selectedProject.id;
   picker.addEventListener('change',()=>{
    if(!current()||navigationBusy()||root.querySelector('.ops310[data-uf-dirty]')||firmKey!=='amplify'||!permitted().some(p=>p.id===picker.value)){picker.value=selectedProject.id;return;}
    requestedFirm='amplify';selectProject(picker.value);
   });
   const bar=el('div',{class:'amp-picker'},el('strong',{text:'Amplify · Obra'}),picker);
   const quick=el('select',{'aria-label':'Accesos de obra',class:'amp-quick',disabled:surfaceBusy},el('option',{value:'',text:'Más…'}));
   if(hasConsole())for(const [key,title] of [['services','Servicios'],['tasks','Todas las tareas'],['files','Archivos de obra'],['notes','Notas']]){
    quick.append(el('option',{value:key,text:title,disabled:key==='files'&&!filesAvailable()}));
    const action=button(title,()=>navigateProjectSection(key));action.disabled=surfaceBusy||key==='files'&&!filesAvailable();bar.append(action);
   }
   if(hasConsole()){quick.onchange=()=>{const key=quick.value;quick.value='';if(key)navigateProjectSection(key);};bar.append(quick);}
   content.append(bar);
  }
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
  if(section==='directory'){
   const origin=entry;
   content.append(directory.render({document,access:self,live:()=>current(origin)&&section==='directory'&&!accountPaused,admins,open:(key,target)=>openCompanyAdmin(key,'crm',null,target),busy:surfaceBusy}));
   return root;
  }
  if(operationalWorkspace.isOpen()){content.append(operationalWorkspace.render(document,{projectId:selectedProject?.id||null,firmKey:companyMode?firmKey:null}));return root;}
  // Recovery remains reachable even when a pending receipt temporarily removes
  // an operational-only project from the ready-only directory. Never replay here.
  if(section!=='tasks'&&(operationalWorkspace.getState().hasPending||Object.values(operationalData().states).some(state=>['error','disabled','unknown','pending_other','applied_stale','project_unavailable'].includes(state?.phase))))content.append(operationalWorkspace.renderLists(document,{projectId:null,firmKey:null}));
  if(section==='create_company'){
   const panel=el('section',{class:'ps-add-panel'},el('h2',{text:'Selecciona la empresa'}),el('p',{class:'ps-muted',text:'El nuevo registro se creará únicamente dentro de la empresa que selecciones.'}));
   for(const key of admins)panel.append(button(FIRMS[key],()=>{if(!current()||busy||context().busy||!adminFirms().includes(key))return;const kind=pendingCreateKind;pendingCreateKind=null;if(['project','client','task'].includes(kind))openCompanyAdmin(key,kind==='client'?'crm':'operations',kind);}));panel.append(button('Cancelar',()=>{pendingCreateKind=null;showHome();}));content.append(panel);return root;
  }
  if(section==='company_admin'&&instanceContext){const controller=activeCompanyController();if(instanceContext.kind==='task')content.append(button('Volver al proyecto',returnFromInstance));content.append(controller.render(document));const state=controller.getState();if(state.phase==='idle')void (instanceContext.kind==='create_service'?controller.openProject({projectId:instanceContext.projectId}):instanceContext.kind==='service'?controller.openInstance({projectId:instanceContext.projectId,serviceId:instanceContext.serviceId}):controller.openEdit('task',instanceContext.taskId,{projectId:instanceContext.projectId,serviceId:instanceContext.serviceId}));return root;}
  if(section==='company_admin'){
   const menu=el('nav',{class:'row unara-company-admin-modules','aria-label':'Menú 2 · Company administration'});
   for(const [key,label]of adminModules){const item=button(label,()=>openCompanyAdmin(firmKey,key));item.disabled=busy||context().busy||companySurfaceBusy()||key==='billing'&&firmKey!=='vision_accounts';item.setAttribute('aria-current',key===adminPanel?'page':'false');menu.append(item);}menu.append(button('Volver a Home',()=>{if(!companySurfaceBusy()&&!busy&&!context().busy)closeCompanyAdmin();}));content.append(menu);
   const controller=activeCompanyController(),surface=controller.render(document);content.append(surface);if(adminPanel==='crm'){menu.remove();if(directoryCompanies(self).length&&!controller.getState().editor)surface.before(button('Todas las empresas',showDirectory));const folders=surface.querySelector('[data-menu2=clients]');if(folders){uiShell.contextSlot.replaceChildren(folders);uiShell.setContextNavigation(true,busy||context().busy||companySurfaceBusy());if(admins.length>1){const choose=el('select',{class:'scope-firm-picker','aria-label':'Empresa del directorio',disabled:busy||context().busy||companySurfaceBusy()},admins.map(key=>el('option',{value:key,text:FIRMS[key]})));choose.value=firmKey;choose.addEventListener('change',()=>openCompanyAdmin(choose.value,'crm'));uiShell.contextSlot.append(choose);}}}const state=controller.getState();if(state.phase==='idle'||state.status==='idle')void controller.load();return root;
  }
  if(section==='home'){
   const today=new Intl.DateTimeFormat('sv-SE',{timeZone:'America/Mexico_City',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date());
   content.append(renderAdminHome({document,data:homeData(),operationalTasks:operationalRows(),onOperationalTask:openIndependent,nowDate:today,busy:surfaceBusy,allowedFirms:visibleFirms(),tab:homeTab,showNavigation:false,onNewTask:canCreateIndependent(companyMode?firmKey:null)?()=>beginCreate('task'):undefined,onTabChange:showHome,taskView:homeTaskView,onTaskViewChange:next=>{homeTaskView={...next};},onOpenProject:selectProject,onAllProjects:showProjects,onTask:openHomeTask}));return root;
  }
  if(!selectedProject&&projectId&&awaitingOperationalProjects()){content.append(el('section',{class:'card',role:'status'},el('h2',{text:'Confirmando el proyecto'}),el('p',{text:'Consultando su alcance autorizado antes de mostrar el contenido…'})));return root;}
  if(!selectedProject){
   const details=homeData();
   content.append(renderProjectGallery({document,...details,projectFirmKeys:projectFirmKeys(),operationalTasks:operationalRows(),view:galleryView,busy:surfaceBusy,allowedFirmKeys:visibleFirms(),showDisabledCoverControls:true,
    clientLabelForProject:p=>scopedClientForProject(snapshot,self,p.id)?.display_name||'Cliente no disponible',onViewChange:next=>{galleryView={...next};},onOpenProject:selectProject}));return root;
  }
  const details=homeData(),today=new Intl.DateTimeFormat('sv-SE',{timeZone:'America/Mexico_City',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date());
  const inConsole=hasConsole()&&section==='project_home';
  if(inConsole){
   renderConsole(document,content,details,selectedProject,selectedClient,surfaceBusy);
   if(!['tasks','schedule'].includes(amSection))return root;
  }
  if(['project_home','tasks','overview','services'].includes(section)&&admins.length){
   const origin=entry,id=selectedProject.id,view=section;
   const capturedFirm=firmKey,capturedTab=amSection;
   const live=()=>current(origin)&&projectId===id&&section===view&&firmKey===capturedFirm&&(!inConsole||hasConsole()&&amSection===capturedTab)&&!navigationBusy();
   content.append(siteBoard({initialMode:inConsole?(amSection==='tasks'?'Tareas':'Gantt'):undefined,client,owner:origin.owner,project:selectedProject,services:details.services.filter(s=>admins.includes(s.firm_key)&&(!companyMode||!firmKey||s.firm_key===firmKey)),current:live,
    onStatus:async(task,next)=>{
     const w=snapshot?.workspaces.find(w=>w.firm_key===task.firm_key);
     const row=w?.tasks.find(r=>r.id===task.id&&r.stage_id===task.stage_id&&r.status===task.status&&r.revision===task.revision);
     const service=w?.services.find(r=>r.id===task.service_id&&r.project_id===id);
     if(!live()||!row||!service||!w.stages.some(g=>g.id===row.stage_id&&g.service_id===service.id)||!canEdit(w))throw Error('Actualiza el proyecto antes de cambiar el estado.');
     return saveTask(row,next,w);
    },onRefresh:()=>{if(live())void load()}}));
  }
  if(inConsole)return root;
  if(section==='project_home'&&companyMode&&consoleActor===entry&&self.memberships.some(m=>m.firm_key===firmKey&&m.level==='view_only'&&m.capabilities.includes('clients.read'))){
   const origin=entry,f=firmKey,p=selectedProject.id,rows=el('div',{}),readOnly=el('details',{class:'card'},el('summary',{text:'Solo lectura · Contactos'+(f==='vision_accounts'?' y facturación':'')}),rows);
   const live=()=>current(origin)&&readOnly.isConnected&&section==='project_home'&&companyMode&&firmKey===f&&projectId===p;
   readOnly.addEventListener('toggle',async()=>{
    if(!readOnly.open||!live())return;
    rows.textContent='Consultando…';
    try{
     const {data,error}=await client.rpc('unara_v1311_project_consult',{f,p});
     if(!live())return;
     if(error||data?.owner!==origin.owner||data?.firm!==f||data?.project!==p)throw Error();
     rows.replaceChildren();
     for(const c of data.contacts)rows.append(el('p',{text:[c.name,c.role].filter(Boolean).join(' · ')}));
     if(!data.contacts.length)rows.append(el('p',{text:'Sin contactos vinculados.'}));
     for(const b of data.billing)rows.append(el('p',{text:[b.service,b.status,b.reference,b.notes].filter(Boolean).join(' · ')}));
     if(f==='vision_accounts'&&!data.billing.length)rows.append(el('p',{text:'Sin facturación registrada.'}));
    }catch{if(live())rows.textContent='No se pudo confirmar la consulta. Vuelve a abrir este panel.';}
   });
   content.append(readOnly);
  }
  if(section==='project_home'){
   try{
   const view=renderProjectHome({document,project:selectedProject,client:selectedClient,services:details.services,stages:details.stages,tasks:details.tasks,operationalTasks:operationalRows(),allowedFirmKeys:visibleFirms(),onOperationalTask:openIndependent,nowDate:today,busy:surfaceBusy,restrictedData:true,navigationAvailability:{services:true,tasks:true,files:filesAvailable(),billing:false,notes:notesAvailable()},
    onOpenProject:selectProject,onNavigate:key=>{if(!current()||navigationBusy())return;closeOperational();if(['services','tasks','notes'].includes(key)||key==='files'&&filesAvailable()){section=key;notify();}}});
    content.append(view);
   }catch{
    content.append(el('section',{class:'card',role:'alert'},el('h2',{text:'No se pudo mostrar el resumen del proyecto'}),button('Volver a consultar',()=>void load())));
   }
   return root;
  }
  if(section==='files'){content.append(filesPanel(document));return root;}
  if(section==='notes'){content.append(projectNotesWorkspace.render({document}));return root;}
  if(section==='services'){
   const chosen=selectedProject.id,view=serviceViews.get(chosen)||{firm:companyMode?firmKey:'all'};
   const activeFirm=view.firm==='all'?null:view.firm;
   const directory=projectDirectory(chosen,admins);
   const merged=new Map(details.services.filter(s=>s.project_id===chosen).map(s=>[s.id,s]));
   for(const row of directory.rows)merged.set(row.id,row);
   const relevant=key=>!activeFirm||key===activeFirm;
   const loading=[...directory.pending].some(relevant),failed=[...directory.failed].some(relevant);
   const saved=serviceNotice?.owner===entry.owner&&serviceNotice.projectId===chosen&&relevant(serviceNotice.firmKey)?serviceNotice:null;
   const confirmed=saved&&directory.rows.find(s=>s.id===saved.id&&s.firm_key===saved.firmKey);
   const feedback=confirmed?(saved.changed?'Servicio guardado en ':'Sin cambios en ')+selectedProject.title+' · '+confirmed.title:
    saved&&!loading?'No se pudo verificar la ficha actual. Actualiza antes de repetir la operación.':
    loading?'Consultando los servicios contratados…':failed?'No se pudieron consultar todos los servicios.':
    !activeFirm&&admins.length?'Selecciona una empresa para agregar un servicio.':'';
   if(failed||saved&&!loading&&!confirmed)content.append(button('Actualizar servicios',()=>{servicePage=null;notify();}));
   const managementFirm=activeFirm?(admins.includes(activeFirm)?activeFirm:null):firmsForProject().map(w=>w.firm_key).find(key=>admins.includes(key));
   content.append(renderProjectServices({document,project:selectedProject,...details,services:[...merged.values()],instances:directory.rows,allowedFirmKeys:visibleFirms(),view,busy:surfaceBusy,incomplete:loading||failed,
    message:feedback,
    onViewChange:next=>{serviceViews.set(projectId,next);notify();},onTasks:openServiceTasks,
    onCatalog:managementFirm?()=>openCompanyAdmin(managementFirm,'catalog'):undefined,onRequestAdd:activeFirm&&directory.attach.has(activeFirm)?()=>openProjectService(chosen,activeFirm):undefined,
    canManageService:service=>admins.includes(service.firm_key),onEditProject:managementFirm?()=>openCompanyAdmin(managementFirm,'operations'):undefined,onManageService:openServiceInstance}));return root;
  }
  if(section==='tasks'){
   const captured=entry,chosenProject=selectedProject.id,chosenFirm=firmKey,chosenMode=companyMode;
   const taskCurrent=()=>current(captured)&&section==='tasks'&&projectId===chosenProject&&firmKey===chosenFirm&&companyMode===chosenMode;
   const serviceCanonical=task=>{
    if(!task||task.task_kind==='operational')return null;
    const w=snapshot.workspaces.find(w=>visibleFirms().includes(w.firm_key)&&(!companyMode||!firmKey||w.firm_key===firmKey)&&w.tasks.some(row=>row.id===task.id&&row.stage_id===task.stage_id));
    const row=w?.tasks.find(row=>row.id===task.id&&row.stage_id===task.stage_id),stage=w?.stages.find(stage=>stage.id===row?.stage_id),service=w?.services.find(service=>service.id===stage?.service_id&&service.project_id===chosenProject);
    return row&&service&&row.revision===task.revision&&row.status===task.status?{w,row,service}:null;
   };
   // A matching newer canonical status retires only the local selection. It
   // never changes a task or retries a write, and preserves conflicting drafts.
   const view=structuredClone(taskViews.get(chosenProject)||{}),operational=operationalRows();
   for(const [key,draft]of Object.entries(view.statusDrafts||{}))if(key.startsWith('operational:')){const row=operational.find(task=>'operational:'+task.firm_key+':'+task.id===key);if(row&&row.revision>draft.revision&&row.status===draft.status)delete view.statusDrafts[key];}
   taskViews.set(chosenProject,view);
   content.append(renderProjectTaskWorkspace({document,project:selectedProject,...details,operationalTasks:operational,view,busy:surfaceBusy,blocked:blocked||storageFault||administrativePending(),pending:Boolean(pending)||operationalWorkspace.getState().hasPending,message,firmKey:companyMode?firmKey:null,allowedFirmKeys:visibleFirms(),nowDate:today,isCurrent:taskCurrent,
    onRefresh:async()=>{if(!taskCurrent()||navigationBusy())return;await load();if(taskCurrent()&&!context().busy)await operationalWorkspace.refresh();},
    onViewChange:next=>{if(taskCurrent())taskViews.set(chosenProject,structuredClone(next));},
    canCreate:canCreateIndependent(companyMode?firmKey:null),onCreate:()=>{if(taskCurrent())beginCreate('task');},
    canChangeServiceStatus:task=>{const found=serviceCanonical(task);return taskCurrent()&&Boolean(found&&canEdit(found.w));},
    onSaveServiceStatus:(task,next)=>{if(!taskCurrent())return;const found=serviceCanonical(task);if(found&&canEdit(found.w))return saveTask(task,next,found.w);},
    canChangeOperationalStatus:task=>taskCurrent()&&operationalWorkspace.canChangeStatus(task),
    onSaveOperationalStatus:(task,next)=>{if(taskCurrent()&&!navigationBusy())return operationalWorkspace.setStatus(task,next);},
    canEditServiceTask:task=>{const found=serviceCanonical(task);return taskCurrent()&&Boolean(found&&adminFirms().includes(found.w.firm_key)&&typeof companyOperations.openEdit==='function');},
    onEditServiceTask:(task,service)=>{if(taskCurrent())openServiceTaskEditor(task,service);},
    canEditOperationalTask:task=>taskCurrent()&&operationalData().states[task.firm_key]?.canManage===true,
    onEditOperationalTask:task=>{if(taskCurrent())openIndependent(task,{taskId:task.id,firmKey:task.firm_key});}}));return root;
  }
  if(section==='overview'){
   const overviewEntry=entry,overviewProjectId=selectedProject.id;
   if(directoryCompanies(self).length)content.append(button('Directorio de clientes',showDirectory));
   const overviewCurrent=()=>current(overviewEntry)&&section==='overview'&&project()?.id===overviewProjectId;
   const workspaces=snapshot.workspaces.filter(w=>visibleFirms().includes(w.firm_key)),details={services:workspaces.flatMap(w=>w.services),stages:workspaces.flatMap(w=>w.stages),tasks:workspaces.flatMap(w=>w.tasks)},today=new Intl.DateTimeFormat('sv-SE',{timeZone:'America/Mexico_City',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date());
   const services=details.services.filter(service=>service.project_id===selectedProject.id).map(service=>{
    const stages=details.stages.filter(stage=>stage.service_id===service.id),ids=new Set(stages.map(stage=>stage.id)),tasks=details.tasks.filter(task=>ids.has(task.stage_id)),counts=progress(tasks);
    return {id:service.id,project_id:service.project_id,firm_key:service.firm_key,total_tasks:counts.total,completed_tasks:counts.completed,percent:counts.percent,overdue_count:tasks.filter(task=>task.dependency_blocked!==true&&!['completed','not_applicable'].includes(task.status)&&task.due_on&&task.due_on<today).length,stage_count:stages.length,completed_stage_count:stages.filter(stage=>{const p=progress(tasks.filter(task=>task.stage_id===stage.id));return p.total>0&&p.total===p.completed;}).length};
   });
   content.append(renderProjectOverview({development:mode=>development(document,client,selectedProject,mode,developmentView),onOpenFirm:selectFirm,document,project:selectedProject,services,loadState:{status:'ready'},busy:surfaceBusy,onRefresh:refreshAccess,onChangeProject:showProjects,details,operationalTasks:operationalData().tasks,onOperationalTask:openIndependent,allowedFirmKeys:visibleFirms(),nowDate:today,activeTab:overviewTab,
    onTabChange:key=>{if(!overviewCurrent()||context().busy||busy)return;if(key==='services'&&admins.length){navigateProjectSection(key);return;}overviewTab=key;},
    getView:id=>overviewCurrent()&&id===overviewProjectId?overviewViews.get(id)||null:null,
    onViewChange:next=>{if(!overviewCurrent()||context().busy||busy||next?.projectId!==overviewProjectId)return;overviewViews.set(overviewProjectId,structuredClone(next));},
    permissions:{billing:false,notes:notesAvailable(),files:filesAvailable()},panels:{notes:()=>projectNotesWorkspace.render({document}),files:()=>filesPanel(document)}}));return root;
  }
  return root;
 }
 return Object.freeze({adopt,load,render,reset,deferAccountRender,verifyCompanyAdminContinuity,resumeCompanyAfterContinuity,getFeed,pauseUI:pauseForAccount,navigate:railSection,selectCompany:selectFirm,manageCompany:openCompanyAdmin,getState:()=>({mode:entry?.self.kind||null,status,busy:busy||operationalBusy()||resourceBusy(),blocked,files:projectFilesHost?.getState(),notes:projectNotesWorkspace?.getState(),operationalOpen:operationalWorkspace.isOpen(),hasPending:Boolean(pending)||storageFault||hasCompanyCatalogPending()||operationalWorkspace.getState().hasPending||projectFilesHost?.getState().pending||projectNotesWorkspace?.getState().pending,projectId,firmKey,section,requestedFirm,homeTab,overviewTab,adminPanel,instanceContext:instanceContext?{...instanceContext}:null}),
  dispose(){if(disposed)return;daily.dispose();companyAdmin?.dispose();companyOperations?.dispose();companyRecords?.dispose();companyServices?.dispose();operationalWorkspace?.dispose();projectFilesHost?.dispose();projectNotesWorkspace?.dispose();reset();disposed=true;}});
}
