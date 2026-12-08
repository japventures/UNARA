import {visibleCatalogCompanies} from '../1.5.51/catalog-visibility.mjs';
import {createClientDirectoryController} from './client-directory-controller.mjs';
import {createInvitationWeekPanel} from '../1.5.42/invitation-week-panel.mjs';
import {createSelfSecurityController} from '../1.5.39/self-security.mjs';
import {renderIntegrationsHub} from '../1.5.33/integrations-hub.mjs';
import {createTeamV2Data,teamV2AccessFingerprint,teamV2CanManage} from '../1.5.43/team-v2-data.mjs';
import {createTeamV2WorkspaceController} from '../1.5.42/team-v2-controller.mjs';
import {createTeamV2PortalController} from './scoped-portal-v2.mjs';
import {createTeamSecurityController} from '../1.5.36/team-security-controller.mjs';
import {clientScopeFingerprint,createContinuityMask} from '../1.5.31/auth-continuity.mjs';
import {createMercuryNorthreachSetup} from '../1.5.29/mercury-nr-setup.mjs';
import {createTeamInvitesData} from '../1.5.20/team-invites-data.mjs';
import {createTeamActivationData} from '../1.5.26/team-activation-data.mjs';
import {renderTeamActivationPanel} from '../1.5.27/team-activation-panel.mjs';
import {createTeamReissueController} from '../1.5.27/team-reissue-controller.mjs';
import {renderTeamReissuePanel} from '../1.5.41/team-reissue-panel.mjs';
import {createAmplifyDailyLogsController} from '../1.5.27/am-daily-logs-controller.mjs';
import {bindDocumentTitleSuggestion} from '../1.5.27/document-naming-ui.mjs';
import {createMercuryVaStatus} from '../1.5.28/mercury-va-status.mjs';
import {createOverviewData} from '../1.5.13/overview-data.mjs';
import {renderProjectOverview,renderOverviewProjectPicker} from './project-overview.mjs';
import {createAuth} from '../1.5.31/auth.mjs';
import {createData} from '../1.5.45/data.mjs';
import {FIRMS,STATUSES,progress,projectTasks,serviceTasks,nextTask,checkService,plannedWindow} from '../1.5.43/model.mjs';
import {saveAndRefresh} from '../1.3.0/operations.mjs';
import {createClientData} from '../1.5.43/client-data.mjs';
import {createClientAdministration} from '../1.5.27/client-admin.mjs';
import {renderClientView} from '../1.5.43/client-view.mjs';
import {openClientPortal} from '../1.5.43/client-portal-broker.mjs';
import {createClientPreviewData} from '../1.5.43/client-preview-data.mjs';
import {createReadLifecycle} from '../1.3.0/read-lifecycle.mjs';
import {renderTimeline} from '../1.3.0/timeline.mjs';
import {mountProjectWorkRelease} from '../1.3.0/work/project-work-release.mjs';
import {createPortalShell} from '../1.5.17/portal-shell.mjs';
import {renderBillingOverview} from '../1.3.0/global-views.mjs';
import {renderFileHub} from '../1.5.14/file-hub.mjs';
import {renderAdminHome} from './admin-home.mjs';
import {renderProjectCreate} from '../1.5.47/project-create.mjs';
import {renderClientRegistration} from '../1.5.53/client-registration.mjs';
import {COMPANIES,createCompanyNavigation} from '../1.5.15/company-navigation.mjs';
import {mountCompanyMenu} from '../1.5.53/company-menu.mjs';
import {renderContextNavigation} from '../1.5.14/context-navigation.mjs';
import {readOwnProfile,updateOwnProfile,profileValues,normalizeProfileInput,sameProfileValues,renderProfileSettings,renderCompanySettings} from '../1.5.15/account-settings.mjs';
import {renderSettingsWorkspace} from '../1.5.32/settings-workspace.mjs';
import {renderSettingsCompanyFolders} from '../1.5.14/company-folders.mjs';
import {createSettingsData} from '../1.5.27/settings-data.mjs';
import {createProfilePhotoData,prepareProfilePhoto} from '../1.5.14/profile-photo-data.mjs';
import {renderProfilePhotoControls} from '../1.5.14/profile-photo.mjs';
import {renderCompanyPreferences,renderDocumentPreferences,renderNotificationPreferences,renderGoogleConnections,renderTeamSettings} from '../1.5.27/settings-panels.mjs';
import {renderVisionHome} from '../1.5.27/vision-home.mjs';
import {createVisionData,normalizeVisionProfile,normalizeVisionBilling} from '../1.5.12/vision-data.mjs';
import {renderWorkspaceHome,renderNotesUnavailable} from '../1.4.2/workspace-home.mjs';
import {LK_SECTIONS,renderLkWorkspace} from '../1.5.0/lk-workspace.mjs';
import {LK_STEPS,lkProjectScope,lkTracker,parseLkTaskTitle,formatLkTaskTitle,unlinkLkTaskTitle,formatLkDocumentTitle} from '../1.5.0/lk-workflow.mjs';
import {signatureDocuments} from '../1.4.6/signature-entry.mjs';
import {mountSignatureWizard} from '../1.5.2/signature-wizard.mjs';
import {createSignatureData} from '../1.5.2/signature-data.mjs';
import {renderProjectEditor} from '../1.5.47/project-editor.mjs';
import {createWorkspaceData} from '../1.5.54/workspace-data.mjs';
import {createServiceWriteGuard} from '../1.5.54/service-write-guard.mjs';
import {renderCatalogSettings} from '../1.5.51/catalog-settings.mjs';
import {renderProjectHome} from '../1.5.43/project-home.mjs';
import {renderProjectServices} from '../1.5.35/project-services.mjs';
import {renderProjectGallery} from '../1.5.8/project-gallery.mjs';
import {createProjectCovers,validateCoverFile} from '../1.5.8/project-covers-data.mjs';
import {renderProjectTasks} from '../1.5.45/project-tasks.mjs';
import {projectCompanySnapshot} from '../1.3.0/company-snapshot.mjs';
import {AMPLIFY_GROUPS,renderAmplifyWorkspace} from '../1.5.18/amplify-workspace.mjs';
import {renderAmplifyNavigation} from '../1.5.18/amplify-navigation.mjs';

/** UI instance using an ordinary Supabase client supplied by its caller. */
export function mountPortal({root:outerRoot,client,bindAuthRequest}) {
 let root=outerRoot;
 if(!root?.ownerDocument||typeof root.ownerDocument.createElement!=='function'||typeof root.replaceChildren!=='function')throw new TypeError('Falta el contenedor del portal.');
 if(typeof client?.from!=='function'||!client.auth)throw new TypeError('Falta el cliente de aplicación.');
const el=(tag,props={},...children)=>{const n=root.ownerDocument.createElement(tag);for(const[k,v]of Object.entries(props)){if(k.startsWith('on'))n.addEventListener(k.slice(2),v);else if(k==='class')n.className=v;else if(k==='text')n.textContent=v;else if(k in n)n[k]=v;else n.setAttribute(k,v);}for(const c of children.flat())if(c!=null)n.append(c.nodeType?c:root.ownerDocument.createTextNode(String(c)));return n;};
const button=(text,action,secondary=false)=>el('button',{type:'button',text,onclick:action,class:secondary?'secondary':''});
function field(label,name,type='text',options,maxLength=240){const input=options?el('select',{name},options.map(([value,text])=>el('option',{value,text}))):el('input',{name,type,required:name==='title',maxLength});if(type==='number'){input.min='0';input.max='36';input.step='any';}return el('label',{},label,input);}
const notice=(text,error=false)=>el('p',{class:'notice'+(error?' error':''),role:error?'alert':'status',text});
const format=p=>p.percent===null?'Sin tareas aplicables':p.percent+'% · '+p.completed+'/'+p.total+' completadas';
let auth,api,clientRead,clientAdmin,access=null,state={status:'loading'},data=null,projectId=null,serviceId=null,message='',busy=false,epoch=0;
let selfSecurity,scopedSecurityShell=null;
let invitationWeek,teamV2Api,teamV2Controller,teamV2Portal,teamSecurity,selfAccessSnapshot=null,scopedTeamHost=null,teamSecurityResumeConfirm=null;
let authChecking=false,authCheckRead=0,authRenderDeferred=false,authMask=null,onPortalAuthState;
const authContinuityWaiters=new Set(),authContinuityPublications=new Map();
function authContextCurrent(ticket,owner){return !disposed&&ticket===epoch&&state.status==='ready'&&state.user?.id===owner;}
function waitForAuthContinuity(ticket=epoch,owner=state.user?.id){
 if(!authContextCurrent(ticket,owner))return Promise.resolve(false);
 if(!authChecking)return Promise.resolve(true);
 return new Promise(resolve=>authContinuityWaiters.add({ticket,owner,resolve}));
}
function publishAfterAuthContinuity(key,publish){
 if(!authChecking){publish();return;}
 authContinuityPublications.set(key,{ticket:epoch,owner:state.user?.id,publish});
}
function settleAuthContinuity(allowed){
 for(const item of authContinuityWaiters)item.resolve(allowed&&authContextCurrent(item.ticket,item.owner));
 authContinuityWaiters.clear();
 const queued=[...authContinuityPublications.values()];authContinuityPublications.clear();
 if(allowed)for(const item of queued)if(authContextCurrent(item.ticket,item.owner))try{item.publish();}catch{}
}
function stopAuthContinuity(restoreFocus=false){
 ++authCheckRead;authChecking=false;authRenderDeferred=false;settleAuthContinuity(false);authMask?.hide(restoreFocus);
}
function beginAuthContinuity(){
 ++authCheckRead;authChecking=true;authMask?.show();
}
async function finishAuthContinuity(next){
 if(disposed||state.status!=='ready'||state.user?.id!==next.user?.id)return;
 if(!authChecking)beginAuthContinuity();
 const owner=state.user.id,ticket=epoch,priorAccess=access,read=++authCheckRead;let scope=null;
 const current=()=>!disposed&&authChecking&&read===authCheckRead&&ticket===epoch&&state.status==='ready'&&state.user?.id===owner;
 let timer;
 const timeout=new Promise((_,reject)=>{timer=setTimeout(()=>reject(Error('Access verification timed out.')),30000);});
 const work=async()=>{
  const before=await client.auth.getUser();if(!current())return null;
  if(before?.error||before.data?.user?.id!==owner||before.data.user.is_anonymous===true)throw Error('Identity changed.');
  const freshAccess=await teamV2Api.self(owner,current);if(!current())return null;
  const samePermission=selfAccessSnapshot?.user_id===owner&&teamV2AccessFingerprint(freshAccess)===teamV2AccessFingerprint(selfAccessSnapshot);
  const admin=['scoped','no_access'].includes(priorAccess)?false:await api.isAdmin(owner);if(!current())return null;
  let same=false;
  if(['scoped','no_access'].includes(priorAccess))same=samePermission&&freshAccess.kind===priorAccess;
  else
  if(priorAccess==='admin')same=admin===true;
  else if(admin===false){
   const staff=await overviewApi.resolveAccess(owner,current);if(!current())return null;
   if(priorAccess==='staff')same=staff===true;
   else if(priorAccess==='client'&&staff===false){
    // Use a separate reader: the mounted client's approved download map and
    // in-flight downloads must remain untouched during a benign focus check.
    const probe=createClientData(client);
    try{const fresh=await probe.load(owner);if(!current())return null;same=clientScopeFingerprint(fresh)===scope;}
    finally{probe.clear();}
   }
  }
  const after=await client.auth.getUser();if(!current())return null;
  if(after?.error||after.data?.user?.id!==owner||after.data.user.is_anonymous===true)throw Error('Identity changed.');
  if(!await auth.confirmContinuity())throw Error('Session continuity is unconfirmed.');
  if(!current())return null;
  return same&&samePermission&&access===priorAccess;
 };
 try{
  if(priorAccess==='client')scope=clientScopeFingerprint(sourceData);
  const same=await Promise.race([work(),timeout]);if(!current()||same===null)return;
  if(!same){onPortalAuthState({...next,revalidated:false,revalidating:false,contextReset:true});return;}
  state={...next};delete state.revalidating;delete state.revalidated;
  const deferred=authRenderDeferred;authRenderDeferred=false;authChecking=false;authMask?.hide(true);
  settleAuthContinuity(true);if(deferred)render();
  if(access==='scoped'&&teamV2Portal?.getState().status==='idle')void teamV2Portal.load();
  if(accountView==='teams'&&teamV2Controller?.getState().status==='idle')void teamV2Controller.load();
 }catch{
  if(current())onPortalAuthState({status:'error',contextReset:true,message:'No se pudo confirmar la sesión o el acceso. Vuelve a iniciar sesión para continuar.'});
 }finally{clearTimeout(timer);}
}

let clientView={projectId:null,serviceId:null,section:'overview'},downloadState={};
let clientPreview=null;
const clientPortalWindows=new Set();
let projectCoversApi,gallerySession=null,galleryElement=null,galleryView={query:'',company:'all',page:1},galleryCovers=[],galleryCoversStatus='idle',galleryPhotoState={},galleryVisibleIds=[],galleryPhotoQueue=[],galleryPhotoRunning=0,galleryPhotoGeneration=0,galleryCoverRead=0,galleryMessage='',coverDialog=null,coverWriteOwner=null;
let adminSection='overview',taskFilter='all';
let workspaceOpen=false,workspace=null,workspaceGeneration=0;
let shell=null,globalSection='projects',documentsView={},createSelection=null,createTaskProjectId=null,pendingCreateTarget=null;
let adminHomeView='home',adminHomeTab='overview',sharedOverviewTab='summary',projectCreateOpen=false,projectCreatePending=null;
let adminTaskView={firm:'all',due:'all'},workspaceInitialFilters={};
let clientRegistrationFlow=null,clientRegistrationWriteOwner=null,clientDirectory=null,clientDirectoryNavActive=false;
let createFlow=null,requestTaskId=null,signatureView={projectId:null,documentId:null};
let signatureApi,signatureEditor=null,signatureHost=null,signatureReadNotice=null,signatureEditorKey=null,signatureReadTicket=0,signatureProviderReadTicket=0,signatureBusyOwner=null,signatureInitialDraft=null,signatureRequests=[],signatureProviderStatus={ready:false,mode:null,message:'Comprobando conexión de firma…'};
let visionApi,visionSession=null,visionRead=0,visionRows={profiles:[],billing:[]},visionLoadState={status:'idle'},visionWriteOwner=null,visionRefreshing=false;
let projectContextId=null,pendingCompanyKey=null,pendingProjectSection=null,staffContextConfirmed=false,overviewApi,overviewSession=null,overviewRead=0,overviewState={status:'idle',snapshot:null};
let sourceData=null,companyKey='portfolio',companyNavigation=null,companyMenu=null,companyContextRevision=0,adminContextConfirmed=false;
let lkSection='home',lkView={projectId:null,bindChoices:{}};
let amSection='summary',amView={projectId:null};
let accountView=null,accountCompanyKey=null,accountOwnerId=null,profileReadGeneration=0;
let integrationsView={owner:null,provider:null,firmKey:null};
let accountPhotoApi,accountPhotoSession=null,accountPhotoRead=0,accountPhotoDraftRead=0,accountPhotoState={status:'idle',record:null},accountPhotoUrl='',accountPhotoDraft=null,accountPhotoPreparing=false,accountPhotoWriteOwner=null,accountPhotoPending=false,accountPhotoMessage='';
let teamReissueController,amDailyController,mercuryVaStatus,mercuryNrSetup;
let teamInvitesApi,teamInviteRead=0,teamInviteState={status:'idle',ready:false,owner:null,requestId:null,request:null,email:null,message:''};
const teamInviteAttempts=new Map();
let teamActivationApi,teamActivationRead=0,teamActivationState={status:'idle',owner:null,rows:[],message:''};
const teamActivationOperations=new Map();
let settingsApi,settingsWriteOwner=null,settingsRead=0,settingsLookupRead=0,settingsState={status:'idle',key:null},settingsLookup={status:'idle',user:null},settingsMessage='';
const settingsDrafts=new Map(),settingsPending=new Set();
const settingsAdminViews=new Set(['company','documents','teams','catalog']);
function clearSettingsPanel(){invitationWeek?.reset();selfSecurity?.reset();teamSecurityResumeConfirm=null;teamV2Controller?.reset();teamSecurity?.reset();mercuryNrSetup?.reset();mercuryVaStatus?.reset();teamReissueController?.reset();++teamActivationRead;teamActivationState={status:'idle',owner:null,rows:[],message:''};++settingsRead;++settingsLookupRead;++teamInviteRead;teamInviteState={status:'idle',ready:false,owner:null,requestId:null,request:null,email:null,message:''};settingsState={status:'idle',key:null};settingsLookup={status:'idle',user:null};settingsMessage='';}
let profileState={status:'idle'},profileDraft=null,profileMessage='',profileError=false,profileSaving=false,pendingProfile=null;
const canManageCompany=()=>state.status==='ready'&&access==='admin'&&selfAccessSnapshot?.kind==='super_admin'&&adminContextConfirmed&&Boolean(sourceData)&&Boolean(data);
const canManageTeam=()=>state.status==='ready'&&selfAccessSnapshot?.user_id===state.user?.id&&teamV2CanManage(selfAccessSnapshot);
const canOpenSettings=view=>view==='teams'?canManageTeam():!settingsAdminViews.has(view)||canManageCompany();
function resetAccountSettings(){integrationsView={owner:null,provider:null,firmKey:null};settingsWriteOwner=null;clearSettingsPanel();settingsDrafts.clear();settingsPending.clear();catalogFirmKey=null;catalogSelectedId=null;catalogMode='browse';accountView=null;accountCompanyKey=null;accountOwnerId=null;++profileReadGeneration;profileState={status:'idle'};profileDraft=null;profileMessage='';profileError=false;profileSaving=false;pendingProfile=null;}
function accountCompanies(){return canManageCompany()?(companyNavigation?.getState().companies||[]).filter(company=>company.key!=='portfolio').map(company=>({...company,label:FIRMS[company.key]||company.label})):[];}
function openAccountSettings(view){
 if(authChecking||busy||profileSaving||projectCreatePending||state.status!=='ready'||!data&&!['teams','security'].includes(view)||!['profile','company','security','catalog','documents','teams','integrations'].includes(view)||!canOpenSettings(view))return;
 clearClientPreview();
 if(accountOwnerId!==state.user.id){resetAccountSettings();accountOwnerId=state.user.id;}
 shell?.closeCreate(false);shell?.closeAccount(false);closeWorkspace();if(createFlow==='signature_request')createFlow=null;createSelection=null;signatureView={projectId:null,documentId:null};projectCreateOpen=false;
 if(accountView!==view){clearSettingsPanel();if(view==='integrations')integrationsView={owner:state.user.id,provider:null,firmKey:null};}accountView=view;
 if(view==='catalog'){openCatalog(null,'company');return;}
 const companies=accountCompanies();if(!companies.some(company=>company.key===accountCompanyKey))accountCompanyKey=companies.some(company=>company.key===companyKey)?companyKey:companies[0]?.key||null;
 render();focusHeading();
}
function closeAccountSettings(){if(profileSaving)return;clearSettingsPanel();accountView=null;render();focusHeading();}
function loadAccountProfile(){
 const owner=state.user?.id,ticket=++profileReadGeneration;
 if(!owner||state.status!=='ready')return;
 profileState={status:'loading',ownerId:owner};
 const current=()=>!disposed&&ticket===profileReadGeneration&&state.status==='ready'&&state.user?.id===owner;
 void readOwnProfile(client,owner,current).then(profile=>{
  if(!current())return;profileState={status:'ready',ownerId:owner,profile};if(profileDraft===null)profileDraft={...profileValues(profile)};
  if(pendingProfile?.ownerId===owner&&pendingProfile.acknowledged===true){
   if(sameProfileValues(profile,pendingProfile.values)){profileMessage='Perfil guardado.';profileError=false;profileDraft={...profileValues(profile)};}
   else{profileMessage='No se pudieron confirmar todos los datos guardados. Actualiza el perfil antes de intentarlo de nuevo.';profileError=true;}
   pendingProfile=null;profileSaving=false;
  }
  if(accountView==='profile')render();
 }).catch(()=>{if(!current())return;profileState={status:'error',ownerId:owner};if(pendingProfile?.ownerId===owner&&pendingProfile.acknowledged===true){pendingProfile=null;profileSaving=false;profileMessage='El guardado no quedó confirmado. Actualiza el perfil antes de intentarlo de nuevo.';profileError=true;}if(accountView==='profile')render();});
}
async function saveAccountProfile(input){
 if(authChecking||busy||profileSaving||state.status!=='ready'||profileState.status!=='ready'||!state.user?.id)return;
 let values;try{values=normalizeProfileInput(input);}catch(error){profileMessage=error.message;profileError=true;render();return;}
 if(sameProfileValues(profileState.profile,values)){profileMessage='Sin cambios por guardar.';profileError=false;render();return;}
 const owner=state.user.id,pending={ownerId:owner,values:Object.freeze({...values}),acknowledged:false};
 pendingProfile=pending;profileSaving=true;profileMessage='';profileError=false;render();
 try{
  const result=await updateOwnProfile(client,owner,values,()=>!disposed&&state.status==='ready'&&state.user?.id===owner);
  if(pendingProfile!==pending)return;
  profileState={status:'idle'};
  if(result.unchanged){pendingProfile=null;profileSaving=false;profileMessage='Sin cambios por guardar.';}
  else{pending.acknowledged=true;profileMessage='Confirmando el perfil guardado…';}
  if(state.status==='ready'&&state.user?.id===owner&&data)render();
 }catch(error){if(pendingProfile!==pending)return;pendingProfile=null;profileSaving=false;profileMessage=error.message||'No se pudo guardar el perfil.';profileError=true;if(state.status==='ready'&&state.user?.id===owner&&data)render();}
}
function configureCompanyProject(firm,id){
 if(!canManageCompany()||busy||profileSaving||!accountCompanies().some(company=>company.key===firm)||!sourceData.projects.some(project=>project.id===id)||!sourceData.services.some(service=>service.active===true&&service.project_id===id&&service.firm_key===firm))return;
 openProcessSetup(id);
}
function settingsPanelKey(){return accountView==='notifications'?'notifications':accountView==='teams'?'teams':accountView+':'+accountCompanyKey;}
function settingsCurrent(owner,ticket,key,view){return !disposed&&ticket===epoch&&state.status==='ready'&&state.user?.id===owner&&accountOwnerId===owner&&accountView===view&&settingsPanelKey()===key&&(!settingsAdminViews.has(view)||canManageCompany());}
function settingsAccessDenied(){
 closeClientPortalWindows();clearClientRegistration();clearAccountPhoto();clearSettingsPanel();settingsDrafts.clear();catalogDrafts.clear();adminContextConfirmed=false;staffContextConfirmed=false;sourceData=null;data=null;access=null;disposeCompanyNavigation();ensureShell();root.replaceChildren(notice('Confirmando de nuevo los permisos del portal…'));void reload(epoch);
}
function loadSettingsPanel(){
 const owner=state.user?.id,ticket=epoch,key=settingsPanelKey(),view=accountView,read=++settingsRead;
 if(!owner||!settingsCurrent(owner,ticket,key,view))return;
 const scope=view==='documents'?'documents':view==='company'?'company':view;
 const firm=['company','documents'].includes(view)?accountCompanyKey:null;
 settingsState={status:'loading',key};
 const current=()=>read===settingsRead&&settingsCurrent(owner,ticket,key,view);
 void settingsApi.load(scope,firm,owner,current).then(record=>{
  if(!current())return;settingsState=record.scope==='teams'?{status:'ready',key,rows:record.rows}:{status:'ready',key,record};settingsPending.delete(key);
  render();
 }).catch(error=>{if(!current())return;if(error.denied){settingsAccessDenied();return;}settingsState={status:'error',key};settingsMessage=error.message||'No se pudo consultar esta configuración.';render();});
}
function reloadSettingsPanel(){if(authChecking||busy||profileSaving)return;clearSettingsPanel();render();}
function changeSettingsFirm(key){
 if(authChecking||busy||profileSaving||!canManageCompany()||!accountCompanies().some(c=>c.key===key))return;
 clearSettingsPanel();accountCompanyKey=key;render();root.querySelector('[data-settings-company="'+key+'"]')?.focus();
}
async function saveSettingsPanel(input){
 if(authChecking||busy||profileSaving||settingsState.status!=='ready'||!settingsState.record)return;
 const owner=state.user?.id,ticket=epoch,key=settingsPanelKey(),view=accountView,record=settingsState.record;
 if(!settingsCurrent(owner,ticket,key,view)||settingsPending.has(key)||record.scope!==view||input.expectedRevision!==(settingsDrafts.get(key)?.expectedRevision??record.revision))return;
 const current=()=>settingsCurrent(owner,ticket,key,view);
 const write={owner,ticket,key};settingsWriteOwner=write;profileSaving=true;settingsPending.add(key);settingsMessage='Guardando y confirmando…';render();
 let acknowledged=false;
 try{
  const saved=await settingsApi.save(record.scope,record.firm_key,input.expectedRevision,input.values,owner,current);acknowledged=true;if(!current())return;
  const confirmed=await settingsApi.load(record.scope,record.firm_key,owner,current);if(!current())return;
  if(confirmed.revision!==saved.revision||JSON.stringify(confirmed.values)!==JSON.stringify(saved.values))throw Error('El guardado no quedó confirmado.');
  settingsState={status:'ready',key,record:confirmed};settingsDrafts.delete(key);settingsPending.delete(key);settingsMessage='Configuración guardada.';
 }catch(error){if(!current())return;if(error.denied){settingsAccessDenied();return;}if(error.confirmedRejection)settingsPending.delete(key);settingsMessage=settingsPending.has(key)?(acknowledged?'El cambio fue recibido, pero falta confirmar la lectura.':'No se confirmó el resultado del guardado.')+' Actualiza esta sección antes de volver a guardar.':error.message||'No se pudo guardar.';}
 finally{if(settingsWriteOwner===write){settingsWriteOwner=null;profileSaving=false;if(state.status==='ready'&&data)render();}}
}
function teamReissueBlocked(){
 const r=teamReissueController?.getState();
 return r?.owner===state.user?.id&&Boolean(r.blocked||r.requestId&&r.request?.state!=='sent');
}
function portalSessionStorage(){try{return root.ownerDocument.defaultView.sessionStorage;}catch{return null;}}
function beginAuxiliaryMutation(scope){
 if(authChecking||busy||profileSaving||!canManageCompany()||state.user.id!==scope.owner||epoch!==scope.epoch)return null;
 const write={owner:scope.owner,epoch:scope.epoch};settingsWriteOwner=write;profileSaving=true;
 return ()=>{if(settingsWriteOwner===write){settingsWriteOwner=null;profileSaving=false;if(state.status==='ready'&&data)render();}};
}
function teamInviteStorageKey(owner){return 'unara-team-invite-v1:'+owner;}
function teamInviteReference(owner){
 if(teamInviteAttempts.has(owner))return teamInviteAttempts.get(owner);
 try{const value=root.ownerDocument.defaultView.sessionStorage.getItem(teamInviteStorageKey(owner));if(typeof value==='string'&&/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(value)){teamInviteAttempts.set(owner,value.toLowerCase());return value.toLowerCase();}}catch{}
 return null;
}
function rememberTeamInviteReference(owner,requestId){
 // Keep only an opaque request UUID in this tab; no email, credential or role.
 const storage=root.ownerDocument.defaultView.sessionStorage;
 storage.setItem(teamInviteStorageKey(owner),requestId);
 if(storage.getItem(teamInviteStorageKey(owner))!==requestId)throw Error('No se pudo preparar la invitación en esta pestaña.');
 teamInviteAttempts.set(owner,requestId);
}
function clearTeamInviteReference(owner){
 teamInviteAttempts.delete(owner);
 try{root.ownerDocument.defaultView.sessionStorage.removeItem(teamInviteStorageKey(owner));}catch{}
}
function teamInviteResponse(owner,result){
 const request=result.request;
 const status=request?.state==='sent'?'sent':request?'uncertain':'ready';
 teamInviteState={owner,status,ready:result.ready===true,requestId:request?.request_id||null,request,email:request?.email||null,message:result.message};
 if(request){
  teamInviteAttempts.set(owner,request.request_id);
  const draft=settingsDrafts.get('teams')||{};
  if(!draft.lookupEmail)settingsDrafts.set('teams',{...draft,lookupEmail:request.email,inviteEmail:request.email,addOpen:true});
 }
}
async function loadTeamInviteStatus(force=false){
 if(authChecking||busy||profileSaving||!canManageCompany()||accountView!=='teams'||teamInviteState.status==='loading'&&!force)return;
 const owner=state.user.id,ticket=epoch,key=settingsPanelKey(),view=accountView,read=++teamInviteRead,requestId=teamInviteReference(owner);
 const current=()=>read===teamInviteRead&&settingsCurrent(owner,ticket,key,view);
 teamInviteState={...teamInviteState,owner,status:'loading',ready:false,requestId,message:'Consultando invitaciones…'};
 try{
  const result=await teamInvitesApi.status(requestId,owner,current);if(!current())return;
  if(requestId&&!result.request){
   teamInviteState={...teamInviteState,owner,status:'uncertain',ready:result.ready===true,requestId,request:null,message:'Todavía no hay un registro confirmado para esta solicitud. Conserva la referencia y consulta el estado; no envíes otra invitación.'};
  }else teamInviteResponse(owner,result);
 }catch(error){
  if(!current())return;
  if(error.denied){settingsAccessDenied();return;}
  teamInviteState={...teamInviteState,owner,status:requestId?'uncertain':'error',ready:false,requestId,message:requestId?'No se confirmó el envío. Consulta el estado antes de invitar de nuevo.':error.message||'No se pudo consultar el servicio de invitaciones.'};
 }finally{if(current()&&data)render();}
}
async function inviteTeamAccount(input){
 if(authChecking||busy||profileSaving||!canManageCompany()||accountView!=='teams'||settingsState.status!=='ready'||(settingsPending.has(settingsPanelKey())||pendingTeamActivation(state.user.id)||teamReissueBlocked())||teamInviteState.ready!==true||teamInviteState.requestId||teamInviteState.status!=='ready'||input?.role!=='overview'||typeof input.email!=='string')return;
 const email=input.email.trim().toLowerCase(),owner=state.user.id,ticket=epoch,key=settingsPanelKey(),view=accountView;
 const draft=settingsDrafts.get(key);
 if(settingsLookup.status!=='ready'||settingsLookup.user||settingsLookup.email!==email||draft?.lookupEmail?.trim().toLowerCase()!==email||teamInviteReference(owner))return;
 const current=()=>settingsCurrent(owner,ticket,key,view),write={owner,ticket,key};
 settingsWriteOwner=write;profileSaving=true;settingsMessage='';teamInviteState={...teamInviteState,status:'sending',email,message:'Confirmando la cuenta y preparando la invitación…'};render();
 let requestId=null,attempted=false;
 try{
  // Recheck absence immediately before creating this explicit invitation intent.
  const found=await settingsApi.lookupTeam(email,owner,current);if(!current())return;
  if(found.user){settingsLookup={status:'ready',user:found.user,email};teamInviteState={...teamInviteState,status:'ready',email:null,message:'La cuenta ya existe. Revisa su acceso en el equipo.'};return;}
  if(!await waitForAuthContinuity(ticket,owner)||!current())return;
  requestId=globalThis.crypto.randomUUID();rememberTeamInviteReference(owner,requestId);
  teamInviteState={...teamInviteState,status:'sending',requestId,email,message:'Solicitando el correo de invitación…'};
  attempted=true;
  const result=await teamInvitesApi.invite(requestId,email,owner,current);if(!current())return;
  teamInviteResponse(owner,result);
  if(result.request?.state==='sent'){
   ++teamActivationRead;teamActivationState={status:'idle',owner,rows:[],message:''};
   try{const confirmed=await settingsApi.load('teams',null,owner,current);if(!current())return;settingsState={status:'ready',key,rows:confirmed.rows};settingsLookup={status:'idle',user:null};}
   catch(error){if(!current())return;if(error.denied){settingsAccessDenied();return;}settingsMessage='El servicio aceptó la invitación. Actualiza la lista para consultar la cuenta.';}
  }
 }catch(error){
  if(!current())return;
  if(error.denied){settingsAccessDenied();return;}
  if(!attempted){if(requestId)clearTeamInviteReference(owner);teamInviteState={...teamInviteState,status:'ready',requestId:null,request:null,email:null,message:error.message||'No se pudo preparar la invitación.'};return;}
  // A failed response never causes another email attempt. Recover the same UUID.
  teamInviteState={...teamInviteState,status:'uncertain',requestId,email,request:error.request||null,message:'No se confirmó el envío. Consulta su estado antes de continuar.'};
  if(error.confirmedRejection){
   try{
    const result=await teamInvitesApi.status(requestId,owner,current);if(!current())return;
    if(!result.request){clearTeamInviteReference(owner);teamInviteResponse(owner,result);teamInviteState.message=error.message;}
    else teamInviteResponse(owner,result);
   }catch(statusError){if(current()&&statusError.denied)settingsAccessDenied();}
  }
 }finally{
  if(settingsWriteOwner===write){settingsWriteOwner=null;profileSaving=false;if(state.status==='ready'&&data)render();}
 }
}

function pendingTeamActivation(owner){
 if(teamActivationOperations.has(owner))return teamActivationOperations.get(owner);
 try{
  const raw=root.ownerDocument.defaultView.sessionStorage.getItem('unara-team-activation-operation-v1:'+owner);
  if(!raw||raw.length>2048)return null;const value=JSON.parse(raw),input=value.input;
  if(value.owner!==owner||!/^[0-9a-f-]{36}$/i.test(value.requestId)||typeof value.apply!=='boolean'||!input||
    typeof input.email!=='string'||input.email.length>254||!/^\S+@\S+\.\S+$/.test(input.email)||
    !Number.isSafeInteger(input.expectedRevision)||input.expectedRevision<0||
    !value.apply&&(!['admin','overview'].includes(input.role)||typeof input.approved!=='boolean'))return null;
  teamActivationOperations.set(owner,value);return value;
 }catch{return null;}
}
function rememberTeamActivation(operation){
 const storage=root.ownerDocument.defaultView.sessionStorage,key='unara-team-activation-operation-v1:'+operation.owner;
 const value=JSON.stringify(operation);storage.setItem(key,value);
 if(storage.getItem(key)!==value)throw Error('No se pudo conservar la referencia del cambio.');
 teamActivationOperations.set(operation.owner,operation);
}
function clearTeamActivation(owner){
 teamActivationOperations.delete(owner);
 try{root.ownerDocument.defaultView.sessionStorage.removeItem('unara-team-activation-operation-v1:'+owner);}catch{}
}
async function loadTeamActivation(force=false){
 if(authChecking||busy||profileSaving||!canManageCompany()||accountView!=='teams'||teamActivationState.status==='loading'&&!force)return;
 const owner=state.user.id,ticket=epoch,key=settingsPanelKey(),view=accountView,read=++teamActivationRead;
 const current=()=>read===teamActivationRead&&settingsCurrent(owner,ticket,key,view);
 teamActivationState={...teamActivationState,status:'loading',owner,message:''};
 try{
  const result=await teamActivationApi.list(owner,current);if(!current())return;
  let rows=result.rows,message='';const pending=pendingTeamActivation(owner);
  if(pending){
   const receipt=await teamActivationApi.requestStatus(pending.requestId,owner,current);if(!current())return;
   if(receipt.found){
    if(receipt.email!==pending.input.email||receipt.action!==(pending.apply?'intent_apply':'intent_set'))throw Error('La referencia no corresponde al cambio pendiente.');
    rows=[...rows.filter(row=>row.email!==receipt.email),receipt.current].sort((a,b)=>a.email.localeCompare(b.email));
    clearTeamActivation(owner);settingsPending.delete(key);
    const draft=settingsDrafts.get(key)||{},activation=draft.activation||{},draftRows={...(activation.rows||{})};delete draftRows[pending.input.email];
    settingsDrafts.set(key,{...draft,activation:{...activation,rows:draftRows}});
    message='El cambio pendiente quedó confirmado. Se muestra el acceso actual.';
   }else{
    settingsPending.add(key);message='El servidor aún no confirma el cambio anterior. Puedes confirmar el mismo cambio con su referencia original.';
   }
  }
  teamActivationState={status:'ready',owner,rows,message};
 }catch(error){
  if(!current())return;
  if(error.denied){settingsAccessDenied();return;}
  teamActivationState={...teamActivationState,status:'error',owner,message:error.message||'No se pudo consultar el alta.'};
 }finally{if(current()&&data)render();}
}
async function saveTeamActivation(input,apply=false,recovery=null){
 if(authChecking||busy||profileSaving||!canManageCompany()||accountView!=='teams'||teamActivationState.status!=='ready'||(settingsPending.has('teams')||pendingTeamActivation(state.user.id)||teamReissueBlocked())&&!recovery)return;
 const owner=state.user.id,ticket=epoch,key=settingsPanelKey(),view=accountView,email=String(input?.email||'').trim().toLowerCase();
 const row=teamActivationState.rows.find(item=>item.email===email),expected=row?.intent?.revision??0;
 if(recovery){
  if(recovery!==pendingTeamActivation(owner)||recovery.owner!==owner||recovery.apply!==apply||JSON.stringify(recovery.input)!==JSON.stringify(input))return;
 }else if(input?.expectedRevision!==expected||apply&&!row)return;
 const current=()=>settingsCurrent(owner,ticket,key,view),write={owner,ticket,key},requestId=recovery?.requestId||globalThis.crypto.randomUUID();
 const operation=recovery||{owner,requestId,apply,input:{email,expectedRevision:input.expectedRevision,...(!apply?{role:input.role,approved:input.approved}:{})}};
 try{rememberTeamActivation(operation);}catch{teamActivationState={...teamActivationState,message:'No se pudo conservar la referencia. El cambio no se solicitó.'};render();return;}
 ++teamActivationRead;settingsWriteOwner=write;profileSaving=true;settingsPending.add(key);teamActivationState={...teamActivationState,message:apply?'Habilitando y confirmando el acceso…':'Guardando y confirmando el permiso…'};render();
 try{
  const saved=await teamActivationApi[apply?'applyIntent':'setIntent']({...input,email,requestId},owner,current);if(!current())return;
  const updated=teamActivationState.rows.filter(item=>item.email!==saved.email);updated.push(saved);updated.sort((a,b)=>a.email.localeCompare(b.email));
  teamActivationState={status:'ready',owner,rows:updated,message:apply?'Acceso habilitado y confirmado.':'Permiso guardado. La cuenta no se activa ni se envía un correo con esta acción.'};
  const draft=settingsDrafts.get(key)||{},activation=draft.activation||{},rows={...(activation.rows||{})};delete rows[email];
  const prepared=String(activation.prepareEmail||'').trim().toLowerCase()===email;
  settingsDrafts.set(key,{...draft,...(!apply&&input.approved===true?{lookupEmail:email,inviteEmail:email,addOpen:true}:{}),activation:{...activation,rows,...(prepared?{prepareEmail:'',prepareRole:'overview',prepareOpen:false}:{})}});
  clearTeamActivation(owner);settingsPending.delete(key);
  if(apply){settingsState={status:'idle',key};settingsLookup={status:'idle',user:null};}
 }catch(error){
  if(!current())return;
  if(error.confirmedRejection){clearTeamActivation(owner);settingsPending.delete(key);}
  if(error.denied){settingsAccessDenied();return;}
  teamActivationState={...teamActivationState,message:settingsPending.has(key)?'El resultado no quedó confirmado. Actualiza las altas para consultar su referencia antes de continuar.':error.message||'No se pudo guardar el permiso.'};
 }finally{if(settingsWriteOwner===write){settingsWriteOwner=null;profileSaving=false;if(state.status==='ready'&&data)render();}}
}
async function lookupTeamAccount(email){
 if(authChecking||busy||profileSaving||!canManageCompany()||accountView!=='teams'||settingsLookup.status==='loading')return;
 const owner=state.user.id,ticket=epoch,key=settingsPanelKey(),read=++settingsLookupRead,view=accountView;
 const current=()=>read===settingsLookupRead&&settingsCurrent(owner,ticket,key,view);
 const normalized=email.trim().toLowerCase();
 if(teamInviteState.status==='sent'&&teamInviteState.email!==normalized){clearTeamInviteReference(owner);teamInviteState={status:'idle',ready:false,owner:null,requestId:null,request:null,email:null,message:''};}
 settingsLookup={status:'loading',user:null,email:normalized};settingsMessage='';render();
 try{const result=await settingsApi.lookupTeam(email,owner,current);if(!current())return;settingsLookup={status:'ready',user:result.user,email:normalized};}
 catch(error){if(!current())return;if(error.denied){settingsAccessDenied();return;}settingsLookup={status:'error',user:null,email:normalized};settingsMessage=error.message||'No se pudo buscar la cuenta.';}
 finally{if(current()&&data)render();}
}
async function saveTeamAccess(input){
 if(authChecking||busy||profileSaving||!canManageCompany()||accountView!=='teams'||settingsState.status!=='ready'||pendingTeamActivation(state.user.id)||teamReissueBlocked())return;
 const owner=state.user.id,ticket=epoch,key=settingsPanelKey(),view=accountView;
 const row=settingsState.rows?.find(r=>r.user_id===input.user_id)||settingsLookup.user;
 if(!row||row.user_id!==input.user_id||!row.can_change||row.revision!==input.expectedRevision||settingsPending.has(key))return;
 const current=()=>settingsCurrent(owner,ticket,key,view),write={owner,ticket,key};settingsWriteOwner=write;profileSaving=true;settingsPending.add(key);settingsMessage='Guardando y confirmando el acceso…';render();let acknowledged=false;
 try{
  const saved=await settingsApi.setTeam(row.user_id,input.role,input.active,input.expectedRevision,owner,current);acknowledged=true;if(!current())return;
  const confirmed=await settingsApi.load('teams',null,owner,current);if(!current())return;
  if(!confirmed.rows.some(r=>r.user_id===saved.user_id&&r.revision===saved.revision&&r.role===saved.role&&r.active===saved.active))throw Error('Falta confirmar el acceso guardado.');
  settingsState={status:'ready',key,rows:confirmed.rows};settingsDrafts.delete(key);settingsLookup={status:'idle',user:null};settingsPending.delete(key);settingsMessage='Acceso guardado.';++teamActivationRead;teamActivationState={status:'idle',owner,rows:[],message:''};
 }catch(error){if(!current())return;if(error.denied){settingsAccessDenied();return;}if(error.confirmedRejection)settingsPending.delete(key);settingsMessage=settingsPending.has(key)?(acknowledged?'El acceso fue recibido, pero falta confirmar la lectura.':'No se confirmó el resultado del cambio de acceso.')+' Actualiza esta sección antes de volver a guardar.':error.message||'No se pudo guardar el acceso.';}
 finally{if(settingsWriteOwner===write){settingsWriteOwner=null;profileSaving=false;if(state.status==='ready'&&data)render();}}
}

function beginSelfSecurityMutation(scope){
 if(authChecking||busy||profileSaving||state.status!=='ready'||accountView!=='security'||state.user?.id!==scope.owner||epoch!==scope.epoch)return null;
 const write={owner:scope.owner,epoch:scope.epoch};settingsWriteOwner=write;profileSaving=true;
 return ()=>{if(settingsWriteOwner===write){settingsWriteOwner=null;profileSaving=false;if(state.status==='ready')render();}};
}
function disposeScopedSecurityShell(){scopedSecurityShell?.dispose();scopedSecurityShell=null;}
function placeSelfSecurity(slot){const node=selfSecurity.render(outerRoot.ownerDocument);if(slot.childNodes.length!==1||slot.firstChild!==node)slot.replaceChildren(node);}
function renderScopedSecurity(){
 teamV2Portal?.pauseUI();
 if(!scopedSecurityShell){scopedSecurityShell=createPortalShell({root:outerRoot,admin:false,userEmail:state.user?.email||'',...accountAvatarNames(),onNavigate:closeAccountSettings,onSignOut:()=>auth.signOut(),onAccountNavigate:()=>openAccountSettings('security')});}
 scopedSecurityShell.setState({admin:false,staff:true,busy:authChecking||busy||profileSaving,title:'Settings',userEmail:state.user?.email||'',...accountAvatarNames(),canManageCompany:false,canNavigateCompanies:false,clientPreviewAvailable:false});
 scopedSecurityShell.setCompanyNavigation(false,false,false);scopedSecurityShell.setContextNavigation(false,false);
 placeSelfSecurity(scopedSecurityShell.content);
}
function beginTeamV2Mutation(scope){
 if(authChecking||busy||profileSaving||!canManageTeam()||state.user.id!==scope.owner||epoch!==scope.epoch)return null;
 const write={owner:scope.owner,epoch:scope.epoch};settingsWriteOwner=write;profileSaving=true;
 return ()=>{if(settingsWriteOwner===write){settingsWriteOwner=null;profileSaving=false;if(state.status==='ready')render();}};
}
function teamV2Denied(){
 teamV2Controller?.reset();teamSecurity?.reset();teamV2Portal?.reset();selfAccessSnapshot=null;stopAuthContinuity(false);
 closeClientPortalWindows();clearClientRegistration();resetAccountSettings();sourceData=null;data=null;access=null;adminContextConfirmed=false;staffContextConfirmed=false;
 renderPortalLoading('Confirmando tus permisos…');void reload(epoch);
}
async function inviteTeamV2Account({email}){
 if(authChecking||busy||profileSaving||accountView!=='teams'||selfAccessSnapshot?.kind!=='super_admin'||!canManageTeam()||typeof email!=='string')return;
 email=email.trim().toLowerCase();if(!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)||email.length>254)return;
 const owner=state.user.id,ticket=epoch,current=()=>!disposed&&state.status==='ready'&&state.user?.id===owner&&ticket===epoch&&accountView==='teams'&&selfAccessSnapshot?.kind==='super_admin';
 const release=beginTeamV2Mutation({owner,epoch:ticket});if(!release)return;let requestId=null,attempted=false;
 try{
  const prior=teamInviteReference(owner),service=await teamInvitesApi.status(prior,owner,current);if(!current())return;
  if(!service.ready||prior&&(!service.request||service.request.state!=='sent')){teamInviteResponse(owner,service);settingsMessage='Confirma la invitación anterior antes de iniciar otra.';return;}
  if(prior)clearTeamInviteReference(owner);
  const found=await teamV2Api.lookup({email,firmKey:null},owner,current);if(!current())return;
  if(found.user){settingsMessage='La cuenta ya existe. Revisa sus equipos y permisos.';teamV2Controller.selectEmailAfterReload(email);return;}
  requestId=globalThis.crypto.randomUUID();rememberTeamInviteReference(owner,requestId);
  teamInviteState={...teamInviteState,owner,status:'sending',requestId,email,message:'Solicitando el correo de activación…'};attempted=true;
  const result=await teamInvitesApi.invite(requestId,email,owner,current);if(!current())return;teamInviteResponse(owner,result);
  settingsMessage=result.request?.state==='sent'?'Invitación enviada. La cuenta inicia sin acceso a datos.':result.message;
  if(result.request?.state==='sent')teamV2Controller.selectEmailAfterReload(email);
 }catch(error){if(!current())return;if(error.denied){teamV2Denied();return;}if(!attempted&&requestId)clearTeamInviteReference(owner);teamInviteState={...teamInviteState,owner,status:attempted?'uncertain':'error',requestId,message:attempted?'Consulta el estado de esta misma invitación antes de continuar.':error.message||'La invitación no pudo prepararse.'};}
 finally{release();if(current()){void teamV2Controller.load();render();}}
}
function renderTeamV2(slot){
 const document=outerRoot.ownerDocument,active=document.activeElement,held=active&&slot.contains(active)?{field:active.getAttribute('data-settings-field'),action:active.getAttribute('data-settings-action'),start:active.selectionStart,end:active.selectionEnd}:null;
 const superAdmin=selfAccessSnapshot?.kind==='super_admin';
 if(superAdmin&&(teamInviteState.status==='idle'||teamInviteState.owner!==state.user?.id))void loadTeamInviteStatus();
 if(superAdmin&&(teamActivationState.status==='idle'||teamActivationState.owner!==state.user?.id))void loadTeamActivation();
 const slots={},receipt=el('div',{});
 if(superAdmin){
  if(teamInviteState.message||settingsMessage)receipt.append(el('p',{class:'sp-status',role:'status',text:settingsMessage||teamInviteState.message}));
  if(teamInviteState.requestId)receipt.append(button('Check invitation status',()=>{if(!authChecking&&!busy&&!profileSaving)void loadTeamInviteStatus(true);},true));
  slots.inviteReceipt=receipt;
  const selected=teamV2Controller.selected(),row=selected&&teamActivationState.rows.find(r=>r.user_id===selected.user_id&&r.email===selected.email);
  const actions=el('div',{});if(selected?.user_id){const windowPanel=invitationWeek?.render(document,selected.user_id);if(windowPanel)slots.invitationWindow=windowPanel;}slots.userActions=actions;
  if(row){teamReissueController?.restore();const reissue=teamReissueController?.getState()||{};actions.append(renderTeamReissuePanel({document,rows:[row],eligibilityByUserId:reissue.checks||{},requestState:reissue,busy:authChecking||busy||profileSaving,blocked:settingsPending.has('teams')||Boolean(pendingTeamActivation(state.user.id)),onCheck:input=>teamReissueController?.check(input),onReissue:input=>teamReissueController?.send(input),onStatus:()=>teamReissueController?.status()}));}
 }
 const security=teamSecurity?.getState()||{};
 if(security.pending){
  const receipt=el('div',{},el('p',{class:'sp-status',role:'status',text:security.message||'Confirma el resultado de la acción de seguridad.'}),button('Check security action',()=>{if(!authChecking&&!busy&&!profileSaving)void teamSecurity.status();},true));
  const selected=teamV2Controller.selected(),resume=security.canResume===true&&security.resume&&selected?.user_id===security.resume.userId?security.resume:null;
  if(!resume)teamSecurityResumeConfirm=null;
  if(resume){
   const requestId=security.pending.requestId;
   receipt.append(button('Continue same security action',()=>{if(!authChecking&&!busy&&!profileSaving){teamSecurityResumeConfirm={owner:state.user.id,requestId,userId:resume.userId,operation:resume.operation};render();}},true));
   if(teamSecurityResumeConfirm?.owner===state.user.id&&teamSecurityResumeConfirm.requestId===requestId&&teamSecurityResumeConfirm.userId===resume.userId&&teamSecurityResumeConfirm.operation===resume.operation){
    receipt.append(el('p',{text:resume.operation==='reset_password'?'Send the same prepared recovery email to '+(selected.email||'this recipient')+'?':'Continue resetting the authenticator for '+(selected.email||'this account')+'? Access will be held during the reset and until the recipient completes the required checks.'}),
     button('Confirm continuation',()=>{if(authChecking||busy||profileSaving)return;const actual=teamSecurity.getState();if(actual.canResume&&actual.resume?.userId===resume.userId&&actual.resume.operation===resume.operation){teamSecurityResumeConfirm=null;void teamSecurity.send(actual.resume);}}),
     button('Cancel',()=>{if(!authChecking&&!busy&&!profileSaving){teamSecurityResumeConfirm=null;render();}},true));
   }
  }slots.securityReceipt=receipt;
 }else teamSecurityResumeConfirm=null;
 const node=teamV2Controller.render(document,{slots,securityState:security,onSecurityAction:input=>{const selected=teamV2Controller.selected();if(superAdmin&&selected?.user_id===input.userKey)return teamSecurity.send({userId:selected.user_id,operation:input.action,expectedRevision:input.expectedRevision});}});
 slot.replaceChildren(node);
 if(held){const target=held.field?[...slot.querySelectorAll('[data-settings-field]')].find(n=>n.getAttribute('data-settings-field')===held.field):held.action?[...slot.querySelectorAll('[data-settings-action]')].find(n=>n.getAttribute('data-settings-action')===held.action):null;if(target&&!target.disabled){try{target.focus({preventScroll:true});if(Number.isInteger(held.start)&&Number.isInteger(held.end)&&typeof target.setSelectionRange==='function')target.setSelectionRange(held.start,held.end);}catch{}}}
}

function renderManagedSettings(slot){
 const active=root.ownerDocument.activeElement,hadFocus=active&&slot.contains(active),savedFocus=hadFocus?{field:active.getAttribute('data-settings-field'),action:active.getAttribute('data-settings-action'),heading:active.tagName==='H1',start:active.selectionStart,end:active.selectionEnd}:null;
 const restore=()=>{if(!savedFocus)return;const target=savedFocus.field?[...slot.querySelectorAll('[data-settings-field]')].find(n=>n.getAttribute('data-settings-field')===savedFocus.field):savedFocus.action?[...slot.querySelectorAll('[data-settings-action]')].find(n=>n.getAttribute('data-settings-action')===savedFocus.action):savedFocus.heading?slot.querySelector('h1'):null;const focus=target&&!target.disabled?target:slot.querySelector('h1');if(!focus)return;focus.focus();if(focus.type==='text'&&Number.isInteger(savedFocus.start))focus.setSelectionRange(savedFocus.start,savedFocus.end);};
 const key=settingsPanelKey();if(settingsState.key!==key){++settingsRead;settingsState={status:'idle',key};}
 if(settingsState.status==='idle')loadSettingsPanel();
 const captured=settingsDrafts.get(key),isTeam=accountView==='teams';
 const props={document:root.ownerDocument,currentUserId:state.user?.id,firmKey:accountCompanyKey,record:settingsState.record||null,draft:isTeam?captured||null:captured?.values||null,draftExpectedRevision:isTeam?null:captured?.expectedRevision??null,status:settingsState.status,busy:authChecking||busy||profileSaving,saveBlocked:settingsPending.has(key)||isTeam&&(Boolean(pendingTeamActivation(state.user.id))||teamReissueBlocked()),message:settingsMessage,onDraft:values=>{if(!busy&&!profileSaving){if(isTeam)settingsDrafts.set(key,{...structuredClone(values),activation:settingsDrafts.get(key)?.activation||{}});else if(settingsState.record)settingsDrafts.set(key,{values:structuredClone(values),expectedRevision:settingsDrafts.get(key)?.expectedRevision??settingsState.record.revision});}},onDiscard:()=>{if(authChecking||busy||profileSaving)return;settingsDrafts.delete(key);settingsMessage='Borrador descartado.';render();},onSave:saveSettingsPanel,onClose:closeAccountSettings,onReload:reloadSettingsPanel};
 if(accountView==='teams'){
  if(teamInviteState.status==='idle'||teamInviteState.owner!==state.user?.id)void loadTeamInviteStatus();
  if(teamActivationState.status==='idle'||teamActivationState.owner!==state.user?.id)void loadTeamActivation();
  const managed=teamActivationState.rows.filter(row=>row.intent||row.invitation),byUser=new Map(managed.filter(row=>row.user_id).map(row=>[row.user_id,row]));
  const legacyRows=teamActivationState.status==='ready'?(settingsState.rows||[]).filter(row=>!byUser.has(row.user_id)||byUser.get(row.user_id).access.active||byUser.get(row.user_id).intent?.state==='applied'):(settingsState.rows||[]);
  const team=renderTeamSettings({...props,rows:legacyRows,lookupState:settingsLookup,inviteStatus:teamInviteState,onLookup:lookupTeamAccount,onSave:saveTeamAccess,onInvite:inviteTeamAccount,onInviteStatus:()=>loadTeamInviteStatus(true)});
  const panel=renderTeamActivationPanel({document:root.ownerDocument,status:teamActivationState.status,rows:managed,busy:authChecking||busy||profileSaving,writeBlocked:settingsPending.has(key)||Boolean(pendingTeamActivation(state.user.id))||teamReissueBlocked(),message:teamActivationState.message,currentUserId:state.user?.id,drafts:captured?.activation||{},onDraft:value=>{if(!busy&&!profileSaving)settingsDrafts.set(key,{...(settingsDrafts.get(key)||{}),activation:structuredClone(value)});},onSetIntent:input=>saveTeamActivation(input,false),onApply:input=>saveTeamActivation(input,true),onReload:()=>loadTeamActivation(true)});
  const pending=pendingTeamActivation(state.user.id);
  if(pending){
   const confirm=el('button',{type:'button',class:'sp-secondary',text:'Confirmar el mismo cambio',disabled:busy||profileSaving||teamActivationState.status!=='ready',onclick:()=>saveTeamActivation(pending.input,pending.apply,pending)});
   confirm.setAttribute('data-settings-action','activation-confirm-pending');
   panel.append(el('p',{class:'sp-help',text:'Esta acción retoma la misma decisión y su referencia; no crea otra solicitud ni envía correos.'}),confirm);
  }
  team.insertBefore(panel,team.querySelector('.st-team-card'));
  teamReissueController?.restore();const reissue=teamReissueController?.getState()||{};
  const reissuePanel=renderTeamReissuePanel({document:root.ownerDocument,rows:managed,eligibilityByUserId:reissue.checks||{},requestState:reissue,busy:authChecking||busy||profileSaving,blocked:settingsPending.has(key)||Boolean(pendingTeamActivation(state.user.id)),onCheck:input=>teamReissueController?.check(input),onReissue:input=>teamReissueController?.send(input),onStatus:()=>teamReissueController?.status()});
  team.insertBefore(reissuePanel,team.querySelector('.st-team-card'));
  slot.replaceChildren(team);restore();return;
 }
 if(accountView==='notifications'){slot.replaceChildren(renderNotificationPreferences(props));restore();return;}
 const folders=renderSettingsCompanyFolders({document:root.ownerDocument,companies:accountCompanies(),selectedKey:accountCompanyKey,busy:authChecking||busy||profileSaving,onSelect:changeSettingsFirm});
 slot.replaceChildren(folders,accountView==='company'?renderCompanyPreferences(props):renderDocumentPreferences(props));if(accountView==='company'&&accountCompanyKey==='vision_accounts'){const mercuryCard=mercuryVaStatus?.render(root.ownerDocument);if(mercuryCard)slot.append(mercuryCard);}if(accountView==='company'&&accountCompanyKey==='northreach'){const mercuryCard=mercuryNrSetup?.render(root.ownerDocument);if(mercuryCard)slot.append(mercuryCard);}restore();
}
function revokeAccountPhotoUrl(){if(accountPhotoUrl){URL.revokeObjectURL(accountPhotoUrl);accountPhotoUrl='';}}
function discardAccountPhotoDraft(){++accountPhotoDraftRead;if(accountPhotoDraft?.url)URL.revokeObjectURL(accountPhotoDraft.url);accountPhotoDraft=null;accountPhotoPreparing=false;}
function clearAccountPhoto(){
 ++accountPhotoRead;discardAccountPhotoDraft();revokeAccountPhotoUrl();accountPhotoSession=null;accountPhotoState={status:'idle',record:null};accountPhotoPending=false;accountPhotoMessage='';
 if(accountPhotoWriteOwner){accountPhotoWriteOwner=null;profileSaving=false;}
}
function accountPhotoCurrent(session){return !disposed&&session===accountPhotoSession&&state.status==='ready'&&state.user?.id===session?.owner&&epoch===session?.epoch&&Boolean(data)&&Boolean(sourceData)&&['admin','staff','client'].includes(access);}
function currentAccountPhotoUrl(){return accountPhotoCurrent(accountPhotoSession)&&accountPhotoState.status==='ready'&&accountPhotoState.record?.owner_id===state.user?.id?accountPhotoUrl:'';}
function updateAccountPhotoDisplay(){if(authChecking){publishAfterAuthContinuity('account-photo-display',updateAccountPhotoDisplay);return;}if(state.status!=='ready'||!data)return;if(accountView==='profile')render();else shell?.setState({userPhotoUrl:currentAccountPhotoUrl()});}
async function installAccountPhoto(record,session,current){
 if(!current()||record.owner_id!==session.owner||!await waitForAuthContinuity(session.epoch,session.owner))return false;
 const blob=record.object_path?await accountPhotoApi.download(record,session.owner,current):null;if(!current()||!await waitForAuthContinuity(session.epoch,session.owner)||!current())return false;
 const url=blob?URL.createObjectURL(blob):'';if(!current()){if(url)URL.revokeObjectURL(url);return false;}
 revokeAccountPhotoUrl();accountPhotoUrl=url;accountPhotoState={status:'ready',record};return true;
}
function loadAccountPhoto(session=accountPhotoSession){
 if(authChecking){publishAfterAuthContinuity('account-photo-load',()=>loadAccountPhoto(session));return;}
 if(!accountPhotoCurrent(session))return;
 const read=++accountPhotoRead,current=()=>read===accountPhotoRead&&accountPhotoCurrent(session);accountPhotoState={status:'loading',record:null};revokeAccountPhotoUrl();
 void accountPhotoApi.load(session.owner,current).then(record=>installAccountPhoto(record,session,current)).then(installed=>{
  if(!current()||!installed)return;accountPhotoPending=false;accountPhotoMessage='';updateAccountPhotoDisplay();
 }).catch(error=>{if(!current())return;revokeAccountPhotoUrl();accountPhotoState={status:'error',record:null};accountPhotoMessage=error.message||'No se pudo consultar tu foto.';updateAccountPhotoDisplay();});
}
function ensureAccountPhoto(){
 if(state.status!=='ready'||!state.user?.id||!data||!sourceData||!['admin','staff','client'].includes(access))return;
 if(accountPhotoSession?.owner!==state.user.id||accountPhotoSession?.epoch!==epoch){clearAccountPhoto();accountPhotoSession={owner:state.user.id,epoch};}
 if(accountPhotoState.status==='idle')loadAccountPhoto();
}
function refreshAccountPhoto(){if(profileSaving||busy||accountPhotoPreparing||!accountPhotoCurrent(accountPhotoSession))return;accountPhotoMessage='';loadAccountPhoto();updateAccountPhotoDisplay();}
async function pickAccountPhoto(file){
 const session=accountPhotoSession;if(authChecking||busy||profileSaving||accountPhotoPending||!accountPhotoCurrent(session)||accountPhotoState.status!=='ready')return;
 const revision=accountPhotoState.record.revision;discardAccountPhotoDraft();const read=++accountPhotoDraftRead,current=()=>read===accountPhotoDraftRead&&accountPhotoCurrent(session);
 accountPhotoPreparing=true;accountPhotoMessage='Preparando vista previa…';updateAccountPhotoDisplay();
 try{
  const blob=await prepareProfilePhoto(file,current);if(!current())return;
  const url=URL.createObjectURL(blob);if(!current()){URL.revokeObjectURL(url);return;}
  accountPhotoDraft={owner:session.owner,file,url,expectedRevision:revision};accountPhotoMessage='Vista previa lista. Guarda la foto para aplicarla.';
 }catch(error){if(current())accountPhotoMessage=error.message||'No se pudo preparar esta imagen.';}
 finally{if(current()){accountPhotoPreparing=false;updateAccountPhotoDisplay();}}
}
async function writeAccountPhoto(remove=false){
 const session=accountPhotoSession,record=accountPhotoState.record,draft=accountPhotoDraft;
 if(authChecking||busy||profileSaving||accountPhotoPreparing||accountPhotoPending||!accountPhotoCurrent(session)||accountPhotoState.status!=='ready'||!record)return;
 if(remove?!record.object_path:!draft||draft.owner!==session.owner)return;
 const expected=remove?record.revision:draft.expectedRevision;
 if(expected!==record.revision){accountPhotoMessage='Tu foto cambió después de esta selección. Descártala o elige otra imagen antes de guardar.';updateAccountPhotoDisplay();return;}
 const write={owner:session.owner,epoch:session.epoch};accountPhotoWriteOwner=write;profileSaving=true;accountPhotoPending=true;accountPhotoMessage=remove?'Quitando foto…':'Guardando foto…';
 const current=()=>accountPhotoWriteOwner===write&&accountPhotoCurrent(session);updateAccountPhotoDisplay();let acknowledged=false;
 try{
  const saved=remove?await accountPhotoApi.remove(expected,session.owner,current):await accountPhotoApi.save(draft.file,expected,session.owner,current);acknowledged=true;if(!current())return;
  const confirmed=await accountPhotoApi.load(session.owner,current);if(!current())return;
  if(confirmed.revision!==saved.revision||confirmed.object_path!==saved.object_path)throw Error('Falta confirmar la foto guardada.');
  if(!await installAccountPhoto(confirmed,session,current)||!current())return;
  discardAccountPhotoDraft();accountPhotoPending=false;accountPhotoMessage=remove?'Foto quitada. Se muestran tus iniciales.':'Foto guardada.';
 }catch(error){
  if(!current())return;if(error.denied){revokeAccountPhotoUrl();accountPhotoState={status:'error',record:null};}
  if(error.confirmedRejection){accountPhotoPending=false;if(error.conflict)accountPhotoState={status:'error',record:null};accountPhotoMessage=error.message||'No se pudo guardar tu foto.';}
  else accountPhotoMessage=(acknowledged?'El cambio fue recibido, pero falta confirmar la foto.':'No se confirmó el resultado del cambio de foto.')+' Actualiza la foto antes de volver a intentarlo.';
 }finally{if(accountPhotoWriteOwner===write){accountPhotoWriteOwner=null;profileSaving=false;updateAccountPhotoDisplay();}}
}
function renderAccountPhotoControls(){
 const session=accountPhotoSession,record=accountPhotoState.record,current=accountPhotoCurrent(session),draft=current?accountPhotoDraft:null;
 const stale=Boolean(draft&&record&&draft.expectedRevision!==record.revision);
 return renderProfilePhotoControls({document:root.ownerDocument,status:current?accountPhotoState.status:'loading',record:current?record:null,draftFile:draft?.file||null,photoUrl:currentAccountPhotoUrl(),draftUrl:draft?.url||null,selectedName:draft?.file?.name||'',busy:authChecking||busy||profileSaving,preparing:accountPhotoPreparing,saveBlocked:accountPhotoPending,draftStale:stale,message:stale?'Tu foto cambió después de esta selección. Descártala o elige otra imagen para continuar.':accountPhotoMessage,
 onPick:pickAccountPhoto,onSave:()=>writeAccountPhoto(false),onRemove:()=>writeAccountPhoto(true),onReload:refreshAccountPhoto,onDiscard:()=>{if(authChecking||busy||profileSaving||accountPhotoPending)return;discardAccountPhotoDraft();accountPhotoMessage='Selección descartada.';updateAccountPhotoDisplay();}});
}
function mercurySettingsScope(firmKey){
 if(accountOwnerId!==state.user?.id)return false;
 return accountView==='company'&&accountCompanyKey===firmKey||
  accountView==='integrations'&&integrationsView.owner===state.user?.id&&integrationsView.provider==='mercury'&&integrationsView.firmKey===firmKey;
}
function resetMercuryDetail(){mercuryNrSetup?.reset();mercuryVaStatus?.reset();}
function selectIntegrationProvider(provider){
 if(authChecking||busy||profileSaving||accountView!=='integrations'||accountOwnerId!==state.user?.id||integrationsView.owner!==state.user?.id)return;
 if(provider!==null&&!['gmail','drive','mercury','openai'].includes(provider)||['mercury','openai'].includes(provider)&&!canManageCompany())return;
 if(integrationsView.provider===provider)return;
 resetMercuryDetail();integrationsView={owner:state.user.id,provider,firmKey:null};render();focusHeading();
}
function selectIntegrationCompany(firmKey){
 if(authChecking||busy||profileSaving||!canManageCompany()||accountView!=='integrations'||integrationsView.owner!==state.user?.id||integrationsView.provider!=='mercury')return;
 if(firmKey!==null&&!accountCompanies().some(company=>company.key===firmKey)||firmKey===integrationsView.firmKey)return;
 resetMercuryDetail();integrationsView={...integrationsView,firmKey};render();root.querySelector('[data-settings-field="integrations-company"]')?.focus({preventScroll:true});
}
function renderIntegrationsSettings(slot){
 const active=root.ownerDocument.activeElement,held=active&&slot.contains(active)?{field:active.getAttribute('data-settings-field'),action:active.getAttribute('data-settings-action'),start:active.selectionStart,end:active.selectionEnd}:null;
 if(integrationsView.owner!==state.user?.id){resetMercuryDetail();integrationsView={owner:state.user.id,provider:null,firmKey:null};}
 if(['mercury','openai'].includes(integrationsView.provider)&&!canManageCompany()){resetMercuryDetail();integrationsView={owner:state.user.id,provider:null,firmKey:null};}
 const companies=accountCompanies();
 if(integrationsView.firmKey&&!companies.some(company=>company.key===integrationsView.firmKey)){resetMercuryDetail();integrationsView={...integrationsView,firmKey:null};}
 let detailNode=null;
 if(integrationsView.provider==='mercury'&&canManageCompany()){
  if(integrationsView.firmKey==='northreach')detailNode=mercuryNrSetup?.render(root.ownerDocument);
  else if(integrationsView.firmKey==='vision_accounts')detailNode=mercuryVaStatus?.render(root.ownerDocument);
 }
 slot.replaceChildren(renderIntegrationsHub({document:root.ownerDocument,view:integrationsView,userEmail:state.user?.email||'',canManageCompany:canManageCompany(),companies,busy:authChecking||busy||profileSaving,detailNode,onSelectProvider:selectIntegrationProvider,onSelectCompany:selectIntegrationCompany,onBack:()=>selectIntegrationProvider(null),onClose:closeAccountSettings}));
 if(held){const target=held.field?[...slot.querySelectorAll('[data-settings-field]')].find(n=>n.getAttribute('data-settings-field')===held.field):held.action?[...slot.querySelectorAll('[data-settings-action]')].find(n=>n.getAttribute('data-settings-action')===held.action):null;if(target&&!target.disabled){try{target.focus({preventScroll:true});if(Number.isInteger(held.start)&&Number.isInteger(held.end)&&typeof target.setSelectionRange==='function')target.setSelectionRange(held.start,held.end);}catch{}}}

}

function renderAccountSettings(){
 if(['calendar','notifications'].includes(accountView))accountView='profile';
 if(settingsAdminViews.has(accountView)&&!canOpenSettings(accountView)){clearSettingsPanel();accountView='profile';}
 const slot=renderSettingsWorkspace({root,selected:accountView,canManageCompany:canManageCompany(),busy:authChecking||busy||profileSaving,onNavigate:openAccountSettings});
 if(accountView==='teams'){renderTeamV2(slot);return;}
 if(accountView==='catalog'){renderCatalog(slot);return;}
 if(accountView==='integrations'){renderIntegrationsSettings(slot);return;}
 if(['company','documents','notifications','teams'].includes(accountView)){renderManagedSettings(slot);return;}
 if(accountView==='calendar'){slot.replaceChildren(renderGoogleConnections({document:root.ownerDocument,onClose:closeAccountSettings}));return;}
 if(accountView==='security'){placeSelfSecurity(slot);return;}
 if(profileState.ownerId!==state.user.id&&profileState.status!=='idle')profileState={status:'idle'};
 if(profileState.status==='idle')loadAccountProfile();
 renderProfileSettings({root:slot,user:state.user,access,profileState,photoUrl:currentAccountPhotoUrl(),photoControls:renderAccountPhotoControls(),draft:profileDraft,busy:profileSaving,message:profileMessage,error:profileError,onDraft:value=>{profileDraft={...value};},onSave:value=>{void saveAccountProfile(value);},onReload:()=>{if(profileSaving)return;profileState={status:'idle'};profileMessage='';profileError=false;render();},onDiscard:()=>{if(profileSaving||profileState.status!=='ready')return;profileDraft={...profileValues(profileState.profile)};profileMessage='Cambios descartados.';profileError=false;render();},onClose:closeAccountSettings,onSecurity:()=>openAccountSettings('security')});
}
function lkSelectedProject(){
 const ids=new Set((data?.services||[]).filter(s=>s.firm_key==='legalkey'&&s.active===true).map(s=>s.project_id));
 const projects=(data?.projects||[]).filter(p=>p.status==='active'&&ids.has(p.id));
 if(projectId&&projects.some(p=>p.id===projectId))return projectId;
 if(lkView.projectId&&projects.some(p=>p.id===lkView.projectId))return lkView.projectId;
 return projects.length===1?projects[0].id:null;
}
function lkCurrentSection(){if(globalSection==='lk')return lkSection;if(globalSection==='timeline')return 'tracker';if(projectId)return adminSection==='processes'?'checklist':adminSection==='timeline'?'tracker':adminSection==='documents'?'documents':'home';return 'home';}
function openLkSection(section,id=lkSelectedProject()){
 if(authChecking||busy||profileSaving||projectCreatePending||!canManageCompany()||companyKey!=='legalkey'||!LK_SECTIONS.some(([key])=>key===section))return;
 if(id!==null&&!data.projects.some(p=>p.id===id&&p.status==='active'))return;
 accountView=null;shell?.closeCreate(false);closeWorkspace();workspaceOpen=false;createSelection=null;projectCreateOpen=false;createFlow=null;pendingCreateTarget=null;projectId=null;serviceId=null;
 lkSection=section;lkView={...lkView,projectId:id};globalSection='lk';message='';render();focusHeading();
}
function lkTaskChange(id,taskId,revision,operation){
 if(authChecking||busy||profileSaving||!canManageCompany()||companyKey!=='legalkey'||id!==lkSelectedProject())return;
 const scope=lkProjectScope(data,id),task=scope.tasks.find(row=>row.id===taskId);
 if(!scope.service||!task||task.revision!==revision){message='La tarea cambió. Actualiza el expediente antes de guardar.';render();return;}
 const context=companyContextRevision;
 void save(isCurrent=>{
  if(!isCurrent()||companyKey!=='legalkey'||context!==companyContextRevision||id!==lkSelectedProject())throw Error('El contexto cambió. Actualiza antes de guardar.');
  return operation(task,scope);
 });
}
function bindLkTask(id,key,taskId,revision){
 lkTaskChange(id,taskId,revision,(task,scope)=>{
  const step=lkTracker(scope).steps.find(s=>s.key===key);if(!step||step.status!=='unregistered'||parseLkTaskTitle(task.title))throw Error('Selecciona una tarea sin vínculo y un paso disponible.');
  if(!step.optional&&task.status==='not_applicable')throw Error('Esta tarea está marcada No aplica. Cambia su estado o selecciona otra tarea.');
  return api.updateTaskDetails(task,{title:formatLkTaskTitle(key,task.title),due_on:task.due_on,assignee_label:task.assignee_label});
 });
}
function unbindLkTask(id,key,taskId,revision){
 lkTaskChange(id,taskId,revision,task=>{if(parseLkTaskTitle(task.title)?.stepKey!==key)throw Error('El vínculo cambió. Actualiza antes de continuar.');return api.updateTaskDetails(task,{title:unlinkLkTaskTitle(task.title),due_on:task.due_on,assignee_label:task.assignee_label});});
}
function updateLkStatus(id,taskId,revision,status){
 lkTaskChange(id,taskId,revision,task=>{const key=parseLkTaskTitle(task.title)?.stepKey;if(status==='not_applicable'&&key&&key!=='11')throw Error('No aplica está disponible para Evidencia adicional.');if(!Object.hasOwn(STATUSES,status))throw Error('Selecciona un estado válido.');return api.updateTask(task,status);});
}
function renderCurrentLk(){
 const selected=lkSelectedProject();
 renderLkWorkspace({root,data,section:lkCurrentSection(),projectId:selected,view:lkView,busy,message,
  onSection:openLkSection,onProject:id=>{if(authChecking||busy||id!==projectContextId)return;lkView={projectId:id,bindChoices:{}};projectId=null;message='';render();root.querySelector('[aria-label="Proyecto de LegalKey"]')?.focus();},
  onView:next=>{if(!busy)lkView={...lkView,...next};},onBind:bindLkTask,onUnbind:unbindLkTask,onStatus:updateLkStatus,
  onCreateTask:id=>{if(authChecking||busy||!canManageCompany()||companyKey!=='legalkey'||id!==lkSelectedProject())return;projectId=id;beginCreate('task');},
  onUpload:(id,type,title,file)=>{if(authChecking||busy||!canManageCompany()||companyKey!=='legalkey'||id!==lkSelectedProject())return;const scope=lkProjectScope(data,id),context=companyContextRevision;if(!scope.service)return;void save(isCurrent=>{if(!isCurrent()||companyKey!=='legalkey'||context!==companyContextRevision||id!==lkSelectedProject())throw Error('El contexto cambió.');return clientAdmin.uploadDocument(id,scope.service.id,file,{title:formatLkDocumentTitle(type,title),shared_with_client:false},()=>isCurrent()&&companyKey==='legalkey'&&context===companyContextRevision);});},
  onProjectDocuments:id=>{if(authChecking||busy||!canManageCompany()||companyKey!=='legalkey'||id!==lkSelectedProject())return;globalSection='projects';projectId=id;serviceId=null;adminSection='documents';createFlow=null;message='';render();focusHeading();}
 });
}
const companyDrafts=new Map();
const recentDocuments=new Map();
function fileHistory(){return [...recentDocuments.values()].reverse();}
function rememberDocument(document,action='details'){
 const original=access==='admin'?data?.sharing?.documents:data?.documents;
 if(state.status!=='ready'||!state.user?.id||!Array.isArray(original)||!original.includes(document)||document.active!==true||!data.projects.some(p=>p.id===document.project_id)||(access!=='admin'&&document.shared_with_client!==true))return fileHistory();
 if(!['details','download'].includes(action))return fileHistory();
 recentDocuments.delete(document.id);recentDocuments.set(document.id,{documentId:document.id,seenAt:new Date().toISOString(),action});
 while(recentDocuments.size>50)recentDocuments.delete(recentDocuments.keys().next().value);
 return fileHistory();
}
function disposeCompanyNavigation(){companyMenu?.dispose();companyMenu=null;companyNavigation?.dispose();companyNavigation=null;}

function clearClientPreview(){clientPreview=null;}
function closeClientPortalWindows(){for(const handle of [...clientPortalWindows])handle.close();clientPortalWindows.clear();}
function canPreviewProject(){
 const project=selectedProject();
 return canManageCompany()&&globalSection!=='overview'&&Boolean(project)&&!busy&&!profileSaving&&!workspaceOpen&&!accountView&&!projectCreateOpen&&!projectCreatePending&&!createSelection&&!createFlow&&!pendingCreateTarget&&!processEditProject&&sourceData.projects.some(p=>p.id===project.id&&p.status==='active');
}
function toggleClientPreview(){
 if(!canPreviewProject())return;
 const owner=state.user.id,ticket=epoch,id=selectedProject().id;
 const current=()=>!disposed&&ticket===epoch&&state.status==='ready'&&state.user?.id===owner&&canManageCompany()&&sourceData.projects.some(p=>p.id===id&&p.status==='active');
 const reader=createClientPreviewData(client);
 const handle=openClientPortal({window:root.ownerDocument.defaultView,projectId:id,isCurrent:current,reader,authorize:async()=>current()&&await api.isAdmin(owner)===true&&current(),onBlocked:()=>{message='El navegador bloqueó la pestaña nueva. Permite abrir ventanas para UNARA y vuelve a pulsar Vista del cliente.';render();if(!root.querySelector('[role="alert"]'))root.prepend(notice(message,true));},onClosed:value=>clientPortalWindows.delete(value)});
 if(handle)clientPortalWindows.add(handle);
}

function projectWorkspaceSnapshot(source,firm='portfolio'){
 const scoped=projectCompanySnapshot(source,firm);if(!projectContextId)return scoped;
 const projects=scoped.projects.filter(p=>p.id===projectContextId&&p.status==='active'),services=scoped.services.filter(v=>v.project_id===projectContextId),serviceIds=new Set(services.map(v=>v.id)),stages=scoped.stages.filter(v=>serviceIds.has(v.service_id)),stageIds=new Set(stages.map(v=>v.id)),tasks=scoped.tasks.filter(v=>stageIds.has(v.stage_id)),taskIds=new Set(tasks.map(v=>v.id));
 const sharing=scoped.sharing?{...scoped.sharing,documents:scoped.sharing.documents.filter(v=>v.project_id===projectContextId),client_task_shares:scoped.sharing.client_task_shares.filter(v=>taskIds.has(v.task_id)),project_members:scoped.sharing.project_members?.filter(v=>v.project_id===projectContextId)}:undefined;
 return {...scoped,projects,services,stages,tasks,...(sharing?{sharing}:{})};
}
function selectedProject(){return ['admin','staff'].includes(access)&&state.status==='ready'&&sourceData?.projects?.find(p=>p.id===projectContextId&&(access==='staff'||p.status==='active'))||null;}
function clearOverviewRead(){++overviewRead;overviewSession=null;overviewState={status:'idle',snapshot:null};}
function resetVisionProjectView(){if(!state.user?.id)return;const key='vision-home:'+state.user.id,view=drafts.get(key);if(view&&view.projectId!==projectContextId)drafts.set(key,{...view,projectId:projectContextId,profileEditing:false,billingEditingServiceId:null,einVisible:false});}
function setProjectContext(id){if(projectContextId===id)return;sharedOverviewTab='summary';clearVisionHome();clearProjectGallery();clearClientPreview();closeSignatureWizard();signatureInitialDraft=null;closeWorkspace();workspaceOpen=false;clearOverviewRead();projectContextId=id;resetVisionProjectView();++companyContextRevision;if(access==='admin'&&sourceData)data=projectWorkspaceSnapshot(sourceData,companyKey);}
function canNavigateProjectCompanies(){return state.status==='ready'&&Boolean(sourceData)&&Boolean(data)&&(canManageCompany()||access==='staff'&&staffContextConfirmed);}
function projectPicker({company=null,section=null,home=false}={}){
 if(authChecking||busy||profileSaving||!canNavigateProjectCompanies())return;
 setProjectContext(null);pendingCompanyKey=company;pendingProjectSection=section;
 if(companyNavigation?.getState().companyKey!=='portfolio')companyNavigation?.selectCompany('portfolio');companyKey='portfolio';
 if(access==='admin')data=projectWorkspaceSnapshot(sourceData,'portfolio');
 accountView=null;clearClientPreview();clearVisionHome();clearOverviewRead();closeWorkspace();workspaceOpen=false;closeSignatureWizard();signatureInitialDraft=null;
 globalSection='projects';projectId=null;serviceId=null;adminSection='overview';adminHomeView=home?'home':'projects';projectCreateOpen=false;projectCreatePending=null;createSelection=null;createFlow=null;pendingCreateTarget=null;requestTaskId=null;message=company?'Selecciona el proyecto en el que quieres trabajar con '+FIRMS[company]+'.':'';
 render();focusHeading();
}
function requestProjectCompany(key){
 if(authChecking||busy||profileSaving||!canNavigateProjectCompanies()||!COMPANIES.some(c=>c.key===key))return;
 if(!selectedProject()){projectPicker({company:key});return;}
 pendingCompanyKey=null;pendingProjectSection=null;
 if(companyNavigation?.getState().companyKey!==key){companyNavigation?.selectCompany(key);return;}
 companyKey=key;if(access==='admin')data=projectWorkspaceSnapshot(sourceData,key);companyRoute('home');
}
function openSharedOverview(){
 if(authChecking||busy||profileSaving||!canNavigateProjectCompanies())return;
 if(!selectedProject()){projectPicker({section:'overview'});return;}
 if(companyNavigation?.getState().companyKey!=='portfolio')companyNavigation?.selectCompany('portfolio');companyKey='portfolio';if(access==='admin')data=projectWorkspaceSnapshot(sourceData,'portfolio');
 accountView=null;clearVisionHome();clearClientPreview();clearOverviewRead();closeWorkspace();workspaceOpen=false;projectId=null;serviceId=null;createSelection=null;createFlow=null;pendingCreateTarget=null;projectCreateOpen=false;globalSection='overview';message='';render();focusHeading();
}
function projectRailSection(section){
 if(section==='home'){projectPicker({home:true});return;}if(section==='projects'){projectPicker();return;}if(section==='overview'){openSharedOverview();return;}
 if(section==='documents'){if(access!=='admin')return;if(!selectedProject()){projectPicker({section:'documents'});return;}openFilesHub();}
}
function selectStaffProject(id){if(authChecking||busy||profileSaving||access!=='staff'||!staffContextConfirmed||!sourceData.projects.some(p=>p.id===id))return;const firm=pendingCompanyKey;setProjectContext(id);pendingCompanyKey=null;pendingProjectSection=null;if(firm)requestProjectCompany(firm);else openSharedOverview();}
function overviewContextCurrent(session){return !disposed&&overviewSession===session&&state.status==='ready'&&['admin','staff'].includes(access)&&canNavigateProjectCompanies()&&session.owner===state.user?.id&&session.epoch===epoch&&session.project===projectContextId&&session.company===companyKey&&session.context===companyContextRevision&&globalSection==='overview'&&!accountView&&!clientPreview&&Boolean(selectedProject());}
async function loadSharedOverview(session=overviewSession){
 if(!session||!overviewContextCurrent(session))return;const read=++overviewRead,current=()=>overviewContextCurrent(session)&&overviewRead===read;overviewState={status:'loading',snapshot:null};
 try{const result=await overviewApi.loadProject(session.project,current);if(!current())return;overviewState={status:'ready',snapshot:result};}catch(error){if(!current())return;overviewState={status:'error',snapshot:null,message:error?.message||'No se pudo consultar la sección Overview.'};if(error?.denied===true){adminContextConfirmed=false;staffContextConfirmed=false;clearOverviewRead();clearVisionHome();clearProjectGallery();clearClientPreview();sourceData=null;data=null;disposeCompanyNavigation();ensureShell();root.replaceChildren(notice('Actualizando el acceso del portal…'));void reload();return;}}
 if(current())render();
}
function renderOverviewFilesPanel(project){
 const panel=el('section',{class:'card'},el('h3',{text:'Archivos del proyecto'}));
 if(!project)return panel;
 const allowed=new Set(sourceData.services.filter(row=>row.project_id===project.id&&row.firm_key!=='casa_norte').map(row=>row.id));
 const documents=(sourceData.sharing?.documents||[]).filter(row=>row.project_id===project.id&&row.active===true&&(!row.service_id||allowed.has(row.service_id)));
 for(const row of documents)panel.append(el('article',{},el('strong',{text:row.title||row.file_name||'Documento'}),el('p',{class:'muted',text:row.shared_with_client?'Compartido con el cliente':'Interno'})));
 if(!documents.length)panel.append(el('p',{class:'muted',text:'No hay archivos disponibles en esta vista del proyecto.'}));
 return panel;
}
function renderSharedOverview(){
 if(!selectedProject()){projectPicker({section:'overview'});return;}
 if(!overviewSession)overviewSession={owner:state.user.id,epoch,project:projectContextId,company:companyKey,context:companyContextRevision};const session=overviewSession;
 const snapshot=overviewState.snapshot,project=snapshot?.projects.find(p=>p.id===projectContextId)||null,services=(snapshot?.services||[]).filter(v=>companyKey==='portfolio'||v.firm_key===companyKey);
 root.replaceChildren(renderProjectOverview({document:root.ownerDocument,project,services,loadState:overviewState,busy:authChecking||busy||profileSaving,
   activeTab:sharedOverviewTab,onTabChange:tab=>{if(!authChecking&&!busy&&overviewContextCurrent(session))sharedOverviewTab=tab;},
   allowedFirmKeys:Object.keys(FIRMS).filter(key=>key!=='casa_norte'&&(companyKey==='portfolio'||key===companyKey)),nowDate:today(),
   details:access==='admin'?{services:sourceData.services.filter(row=>row.project_id===projectContextId&&row.active&&row.firm_key!=='casa_norte'),stages:sourceData.stages,tasks:sourceData.tasks}:null,
   permissions:{billing:access==='admin',notes:access==='admin',files:access==='admin'},
   panels:access==='admin'?{billing:()=>{const slot=el('section');renderBillingOverview({root:slot});return slot;},notes:()=>{const slot=el('section');if(project)renderProjectNotes(project,slot);return slot;},files:()=>renderOverviewFilesPanel(project)}:{},
   onRefresh:()=>{if(overviewContextCurrent(session)){overviewState={status:'idle',snapshot:null};render();}},onChangeProject:()=>projectPicker({company:companyKey==='portfolio'?null:companyKey,section:'overview'})}));
 if(companyKey!=='portfolio')root.prepend(el('p',{class:'unara-project-context-note',text:FIRMS[companyKey]+' · Solo lectura'}));
 if(overviewState.status==='idle')void loadSharedOverview(session);
}
function renderStaffPortal(){
 if(accountView){renderAccountSettings();return;}
 if(!selectedProject()||globalSection!=='overview'){globalSection='projects';root.replaceChildren(renderOverviewProjectPicker({document:root.ownerDocument,projects:sourceData.projects,busy:authChecking||busy||profileSaving,message:message||(pendingCompanyKey?'Selecciona un proyecto para consultar '+FIRMS[pendingCompanyKey]+'.':''),requestedCompany:pendingCompanyKey,onSelectProject:selectStaffProject}));return;}
 renderSharedOverview();
}
function lockCompanyProjectPicker(){if(!projectContextId)return;for(const picker of root.querySelectorAll('select[name=vision_project],select[aria-label="Proyecto de LegalKey"],select[aria-label="Proyecto de Amplify"]')){picker.value=projectContextId;picker.disabled=true;picker.setAttribute('aria-disabled','true');}}
function renderUncontractedCompany(){
 const project=selectedProject();root.replaceChildren(el('section',{class:'card'},el('h2',{text:FIRMS[companyKey]}),notice('Este proyecto no tiene servicios activos de esta empresa.'),button('Ver servicios del proyecto',()=>{if(authChecking||busy||!project)return;openAdminProject(project.id);adminSection='services';render();},true)));
}

const VISION_PROFILE_FIELDS=['legal_name','company_code','entity_type','tax_classification','ein','formation_date','registration_state','country','assigned_accountant_name','assigned_accountant_email','owners','preferred_contact'];
const VISION_BILLING_FIELDS=['status','invoice_reference','notes'];
function isVisionHomeRoute(){return canManageCompany()&&companyKey==='vision_accounts'&&globalSection==='projects'&&!projectId&&adminHomeView==='home'&&!clientPreview&&!accountView&&!workspaceOpen&&!projectCreateOpen&&!projectCreatePending&&!createSelection&&!createFlow&&!pendingCreateTarget;}
function useVisionHeader(){return !projectContextId&&canManageCompany()&&companyKey==='vision_accounts'&&!projectId&&!clientPreview&&!accountView&&!workspaceOpen&&!projectCreateOpen&&!projectCreatePending&&!createSelection&&!createFlow&&!pendingCreateTarget;}
function visionProjectIds(){const active=new Set(data.projects.filter(p=>p.status==='active').map(p=>p.id));return [...new Set(data.services.filter(s=>s.active===true&&s.firm_key==='vision_accounts'&&active.has(s.project_id)).map(s=>s.project_id))].sort();}
function visionViewKey(){return 'vision-home:'+state.user.id;}
function visionPendingKey(){return 'vision-pending:'+state.user.id;}
function currentVisionView(){return drafts.get(visionViewKey())||{};}
function currentVisionPending(){return state.user?.id?drafts.get(visionPendingKey()):null;}
function resetVisionData(){++visionRead;visionRows={profiles:[],billing:[]};visionLoadState={status:'idle'};}
function clearVisionHome(){resetVisionData();visionSession=null;visionRefreshing=false;}
function visionContextCurrent(session){return !disposed&&visionSession===session&&isVisionHomeRoute()&&state.user?.id===session.owner&&epoch===session.epoch&&companyContextRevision===session.context;}
function visionInputFromRow(kind,row){const keys=kind==='profile'?VISION_PROFILE_FIELDS:VISION_BILLING_FIELDS;return Object.fromEntries(keys.map(key=>[key,row[key]]));}
function visionRowConfirms(attempt,row){if(!row||row.project_id!==attempt.projectId||attempt.kind==='billing'&&row.service_id!==attempt.serviceId||row.revision!==attempt.expectedRevision+1)return false;try{const normalize=attempt.kind==='profile'?normalizeVisionProfile:normalizeVisionBilling;return equalValue(normalize(visionInputFromRow(attempt.kind,row)),attempt.input);}catch{return false;}}
function clearVisionEdit(attempt){const view=currentVisionView(),next={...view};if(attempt.kind==='profile'){next.profileDrafts={...(view.profileDrafts||{})};delete next.profileDrafts[attempt.projectId];next.profileEditing=false;}else{next.billingDrafts={...(view.billingDrafts||{})};delete next.billingDrafts[attempt.serviceId];next.billingEditingServiceId=null;}drafts.set(visionViewKey(),next);}
async function loadVisionHome(session=visionSession){
 if(!session||!visionContextCurrent(session))return false;
 const read=++visionRead,current=()=>visionContextCurrent(session)&&visionRead===read;visionLoadState={status:'loading',uncertain:Boolean(currentVisionPending())};
 try{
  const ids=visionProjectIds(),rows=await visionApi.load(ids,current);if(!current())return false;
  visionRows=rows;visionLoadState={status:'ready'};
  const attempt=currentVisionPending();
  if(attempt){const row=attempt.kind==='profile'?rows.profiles.find(r=>r.project_id===attempt.projectId):rows.billing.find(r=>r.service_id===attempt.serviceId&&r.project_id===attempt.projectId);if(visionRowConfirms(attempt,row)){drafts.delete(visionPendingKey());clearVisionEdit(attempt);visionLoadState.message=attempt.kind==='profile'?'Ficha guardada y confirmada.':'Estado de cobro guardado y confirmado.';}else{visionLoadState.uncertain=true;visionLoadState.canDiscardPending=true;visionLoadState.message='No se confirmó el guardado anterior. El borrador se conserva; puedes actualizar de nuevo o descartar el intento y cargar los datos actuales.';}}
 }catch(error){if(!current())return false;visionRows={profiles:[],billing:[]};visionLoadState={status:'error',message:error?.message||'No se pudo consultar la ficha de Vision Accounts.',uncertain:Boolean(currentVisionPending())};}
 if(current())render();return visionLoadState.status==='ready';
}
async function refreshVisionHome(){
 if(authChecking||busy||profileSaving||visionRefreshing||!visionSession||!visionContextCurrent(visionSession))return;
 const session=visionSession;visionRefreshing=true;visionLoadState={status:'loading',uncertain:Boolean(currentVisionPending())};render();
 try{if(!await reload()||!visionContextCurrent(session))return;await loadVisionHome(session);}finally{if(visionSession===session){visionRefreshing=false;if(visionContextCurrent(session))render();}}
}
function discardVisionPending(){if(authChecking||busy||profileSaving||visionRefreshing||!visionSession||!visionContextCurrent(visionSession)||visionLoadState.status!=='ready'||!visionLoadState.canDiscardPending)return;const attempt=currentVisionPending();if(!attempt)return;clearVisionEdit(attempt);drafts.delete(visionPendingKey());visionLoadState={status:'ready',message:'Intento descartado. Se muestran los datos actuales; puedes volver a editar.'};render();}
async function saveVisionValue(kind,id,sid,input,meta={}){
 if(authChecking||busy||profileSaving||visionRefreshing||visionWriteOwner||currentVisionPending()||!visionSession||!visionContextCurrent(visionSession)||visionLoadState.status!=='ready'||!visionProjectIds().includes(id))return;
 if(kind==='billing'&&!data.services.some(s=>s.id===sid&&s.project_id===id&&s.firm_key==='vision_accounts'&&s.active===true))return;
 const expectedRevision=meta.expectedRevision,row=kind==='profile'?visionRows.profiles.find(r=>r.project_id===id):visionRows.billing.find(r=>r.project_id===id&&r.service_id===sid);
 if(!Number.isSafeInteger(expectedRevision)||expectedRevision<0||expectedRevision!==(row?.revision||0)){visionLoadState={status:'ready',message:'La ficha cambió desde que abriste el borrador. Actualiza la lectura y vuelve a revisar los datos.'};render();return;}
 let canonical;try{canonical=(kind==='profile'?normalizeVisionProfile:normalizeVisionBilling)(input);}catch(error){visionLoadState={status:'ready',message:error?.message||'Revisa los campos del formulario.'};render();return;}
 if(row&&equalValue((kind==='profile'?normalizeVisionProfile:normalizeVisionBilling)(visionInputFromRow(kind,row)),canonical)){clearVisionEdit({kind,projectId:id,serviceId:sid});visionLoadState={status:'ready',message:'Sin cambios por guardar.'};render();return;}
 let refreshCore=false;
 const session=visionSession,owner=Symbol('vision-write'),pendingKey=visionPendingKey(),attempt={kind,projectId:id,serviceId:sid||null,input:structuredClone(canonical),expectedRevision,phase:'sending'};
 drafts.set(pendingKey,attempt);visionWriteOwner=owner;busy=true;++visionRead;visionLoadState={status:'ready',message:'Guardando…'};
 const current=()=>visionWriteOwner===owner&&visionContextCurrent(session);render();
 try{
  const saved=kind==='profile'?await visionApi.saveProfile(id,canonical,expectedRevision,current):await visionApi.saveBilling(id,sid,canonical,expectedRevision,current);if(!current())return;
  if(kind==='profile')visionRows={...visionRows,profiles:[...visionRows.profiles.filter(r=>r.project_id!==id),saved]};else visionRows={...visionRows,billing:[...visionRows.billing.filter(r=>r.service_id!==sid),saved]};
  drafts.delete(pendingKey);clearVisionEdit(attempt);visionLoadState={status:'ready',message:kind==='profile'?'Ficha guardada.':'Estado de cobro guardado. Registro manual.'};
 }catch(error){if(!current())return;if(error?.confirmedRejection===true){drafts.delete(pendingKey);refreshCore=['vision_access','vision_unavailable'].includes(error.code);if(refreshCore)visionRows={profiles:[],billing:[]};visionLoadState={status:refreshCore?'error':'ready',message:error.message||'No se guardó el cambio. Revisa la ficha.'};}else{attempt.phase='uncertain';visionLoadState={status:'ready',uncertain:true,message:error?.message||'No se pudo confirmar el guardado. Actualiza la lectura antes de volver a guardar.'};}}
 finally{if(drafts.get(pendingKey)===attempt)attempt.phase='uncertain';if(visionWriteOwner===owner){visionWriteOwner=null;busy=false;if(state.status==='ready'&&data){if(refreshCore&&visionContextCurrent(session))void refreshVisionHome();else render();}}}
}
function renderCurrentVision(){
 if(!visionSession)visionSession={owner:state.user.id,epoch,context:companyContextRevision};const session=visionSession;
 root.replaceChildren(renderVisionHome({document:root.ownerDocument,data,workspaceInfo:workspaceInfo(),profiles:visionRows.profiles,billing:visionRows.billing,loadState:{...visionLoadState,uncertain:Boolean(currentVisionPending())&&(!busy||visionLoadState.uncertain===true)},view:currentVisionView(),busy:authChecking||busy||profileSaving||visionRefreshing,nowDate:today(),
 onViewChange:next=>{if(visionContextCurrent(session)&&!busy&&!profileSaving&&!visionRefreshing)drafts.set(visionViewKey(),next);},
 onSaveProfile:(id,input,meta)=>saveVisionValue('profile',id,null,input,meta),onSaveBilling:(id,sid,input,meta)=>saveVisionValue('billing',id,sid,input,meta),
 onRefresh:()=>refreshVisionHome(),onDiscardPending:discardVisionPending,
 onAllProjects:()=>projectPicker(),
 onOpenProject:openAdminProject,onTask:openHomeTask,onAllTasks:id=>{if(busy)return;openWorkspace({firm:'vision_accounts',...(typeof id==='string'&&visionProjectIds().includes(id)?{projectId:id}:{})});},
 onFiles:id=>{if(busy)return;if(typeof id==='string'&&visionProjectIds().includes(id))openDocumentProject(id);else goGlobal('documents');}
 }));
 if(visionLoadState.status==='idle'&&!visionRefreshing)void loadVisionHome(session);
}

async function coverTimed(promise){let timer;try{return await Promise.race([promise,new Promise((_,reject)=>{timer=setTimeout(()=>reject(Error('La operación no se confirmó. Actualiza los archivos antes de volver a intentar.')),45000);})]);}finally{clearTimeout(timer);}}
function isProjectGalleryRoute(){
 return canManageCompany()&&globalSection==='projects'&&!projectId&&adminHomeView==='projects'&&!clientPreview&&!accountView&&!workspaceOpen&&!projectCreateOpen&&!projectCreatePending&&!createSelection;
}
function galleryContextCurrent(session){
 return !disposed&&gallerySession===session&&isProjectGalleryRoute()&&state.user?.id===session.owner&&epoch===session.epoch&&companyKey===session.company&&companyContextRevision===session.context;
}
function galleryCore(){return {projects:data?.projects||[],services:sourceData?.services||[],documents:sourceData?.sharing?.documents||[]};}
function clearGalleryPhoto(id){
 const row=galleryPhotoState[id];if(row?.url)URL.revokeObjectURL(row.url);delete galleryPhotoState[id];
}
function resetProjectGalleryData(){
 ++galleryCoverRead;++galleryPhotoGeneration;
 for(const id of Object.keys(galleryPhotoState))clearGalleryPhoto(id);
 galleryCovers=[];galleryCoversStatus='idle';galleryPhotoQueue=[];galleryVisibleIds=[];
}
function closeCoverDialog(restoreFocus=true){
 const id=coverDialog?.projectId;coverDialog=null;
 const modal=root.querySelector?.('dialog.pg-photo-dialog');if(modal?.open)modal.close();modal?.remove();
 if(restoreFocus&&id)galleryElement?.querySelector('[data-project-id="'+id+'"] .pg-cover-button')?.focus();
}
function clearProjectGallery(){
 resetProjectGalleryData();closeCoverDialog(false);galleryElement=null;gallerySession=null;galleryMessage='';
}
function coverRow(id){return galleryCovers.find(row=>row.project_id===id)||{project_id:id,document_id:null,revision:0};}
function coverDialogCurrent(dialog){
 return coverDialog===dialog&&galleryContextCurrent(dialog.session)&&state.user?.id===dialog.owner&&epoch===dialog.epoch&&data.projects.some(p=>p.id===dialog.projectId&&p.status==='active');
}
function rememberCoverDraft(dialog){
 drafts.set('gallery-cover:'+dialog.owner+':'+dialog.projectId,{file:dialog.file||null,selectedId:dialog.selectedId||null,uploadedDocument:dialog.uploadedDocument||null,revision:dialog.revision,pendingDocumentId:dialog.pendingDocumentId||null,uncertain:dialog.uncertain===true,uploadUncertain:dialog.uploadUncertain===true,uploadReviewed:dialog.uploadReviewed===true});
}
async function loadGalleryCovers(session=gallerySession){
 if(!session||!galleryContextCurrent(session)||!await waitForAuthContinuity(session.epoch,session.owner))return;
 const read=++galleryCoverRead;galleryCoversStatus='loading';
 const current=()=>galleryContextCurrent(session)&&galleryCoverRead===read;
 try{
  if(!await coverTimed(api.isAdmin(session.owner))){if(current()){clearProjectGallery();void reload();}return;}
  if(!current()||!await waitForAuthContinuity(session.epoch,session.owner)||!current())return;
  const ids=data.projects.filter(p=>p.status==='active').map(p=>p.id),rows=await projectCoversApi.list(ids);
  if(!current()||!await waitForAuthContinuity(session.epoch,session.owner)||!current())return;
  ++galleryPhotoGeneration;galleryPhotoQueue=[];for(const id of Object.keys(galleryPhotoState))clearGalleryPhoto(id);
  galleryCovers=rows;galleryCoversStatus='ready';
  if(coverDialogCurrent(coverDialog||{})&&coverDialog.revision===null)coverDialog.revision=coverRow(coverDialog.projectId).revision;
 }catch{if(current()){galleryCovers=[];galleryCoversStatus='error';galleryMessage='No se pudieron consultar las portadas. Puedes seguir abriendo los proyectos y actualizar la lectura.';}}
 if(current())render();
}
function coverPhotoKey(row,document){return row.document_id+'|'+row.revision+'|'+JSON.stringify(document);}
function publishGalleryPhotos(){
 const session=gallerySession;
 publishAfterAuthContinuity('gallery-photos',()=>{if(session&&galleryContextCurrent(session))galleryElement?.updatePhotos?.();});
}
function queueGalleryPhotos(ids,session){
 if(authChecking){publishAfterAuthContinuity('gallery-queue',()=>queueGalleryPhotos(ids,session));return;}
 if(!galleryContextCurrent(session)||galleryCoversStatus!=='ready')return;
 galleryVisibleIds=ids.filter(id=>data.projects.some(p=>p.id===id&&p.status==='active'));
 const wanted=new Set(galleryVisibleIds);for(const id of Object.keys(galleryPhotoState))if(!wanted.has(id))clearGalleryPhoto(id);
 const core=galleryCore();
 for(const id of galleryVisibleIds){
  const row=coverRow(id),document=projectCoversApi.eligibleImages(id,core).find(d=>d.id===row.document_id);
  if(!row.document_id||!document){clearGalleryPhoto(id);galleryPhotoState[id]={status:'empty'};continue;}
  const key=coverPhotoKey(row,document);
  if(galleryPhotoState[id]?.key===key)continue;
  const attempt=Symbol('cover-photo');clearGalleryPhoto(id);galleryPhotoState[id]={status:'loading',key,attempt};
  galleryPhotoQueue.push({id,row,document,key,attempt,core,session,generation:galleryPhotoGeneration});
 }
 publishGalleryPhotos();pumpGalleryPhotos();
}
function pumpGalleryPhotos(){
 if(authChecking){publishAfterAuthContinuity('gallery-pump',pumpGalleryPhotos);return;}
 while(galleryPhotoRunning<4&&galleryPhotoQueue.length){
  const task=galleryPhotoQueue.shift();const current=()=>galleryContextCurrent(task.session)&&galleryPhotoGeneration===task.generation&&galleryVisibleIds.includes(task.id)&&galleryPhotoState[task.id]?.key===task.key&&galleryPhotoState[task.id]?.attempt===task.attempt&&coverRow(task.id).document_id===task.row.document_id&&coverRow(task.id).revision===task.row.revision;
  if(!current())continue;galleryPhotoRunning++;
  void projectCoversApi.loadPhoto(task.row,task.core,current).then(blob=>{
   if(!current())return;const url=URL.createObjectURL(blob);if(!current()){URL.revokeObjectURL(url);return;}galleryPhotoState[task.id]={status:'ready',key:task.key,attempt:task.attempt,url};publishGalleryPhotos();
  },error=>{if(current()){galleryPhotoState[task.id]={status:error?.code==='cover_unavailable'?'empty':'error',key:task.key,attempt:task.attempt};publishGalleryPhotos();}}).finally(()=>{galleryPhotoRunning--;pumpGalleryPhotos();});
 }
}
function cacheCoverDocument(row){
 if(!row||!sourceData?.sharing||!data?.projects.some(p=>p.id===row.project_id))return;
 const documents=sourceData.sharing.documents||[];
 sourceData={...sourceData,sharing:{...sourceData.sharing,documents:[...documents.filter(d=>d.id!==row.id),row]}};data=projectWorkspaceSnapshot(sourceData,companyKey);
}
function openCoverDialog(project,clear=false){
 if(authChecking||busy||profileSaving||coverWriteOwner||!gallerySession||!galleryContextCurrent(gallerySession)||!data.projects.some(p=>p.id===project.id&&p.status==='active'))return;
 const owner=state.user.id,key='gallery-cover:'+owner+':'+project.id,draft=clear?{}:drafts.get(key)||{};
 coverDialog={projectId:project.id,title:project.title,owner,epoch,session:gallerySession,file:draft.file||null,selectedId:draft.selectedId||null,uploadedDocument:draft.uploadedDocument||null,revision:draft.revision??(galleryCoversStatus==='ready'?coverRow(project.id).revision:null),pendingDocumentId:draft.pendingDocumentId||null,uncertain:draft.uncertain===true,uploadUncertain:draft.uploadUncertain===true,uploadReviewed:draft.uploadReviewed===true,clear,busy:false,message:'',error:false};
 render();root.querySelector('dialog.pg-photo-dialog input,dialog.pg-photo-dialog select,dialog.pg-photo-dialog button')?.focus();
 if(clear&&galleryCoversStatus==='ready')void saveCoverDialog(coverDialog);
}
async function refreshCoverDialog(dialog){
 if(!coverDialogCurrent(dialog)||dialog.busy)return;
 const refreshed=await reload();if(!refreshed||!coverDialogCurrent(dialog))return;
 await loadGalleryCovers(dialog.session);if(!coverDialogCurrent(dialog)||galleryCoversStatus!=='ready')return;
 const row=coverRow(dialog.projectId);
 if(dialog.pendingDocumentId&&row.document_id===dialog.pendingDocumentId){
  if(dialog.uploadedDocument)cacheCoverDocument(dialog.uploadedDocument);drafts.delete('gallery-cover:'+dialog.owner+':'+dialog.projectId);galleryMessage='Portada confirmada.';closeCoverDialog(false);resetProjectGalleryData();render();return;
 }
 dialog.revision=row.revision;dialog.uncertain=dialog.uploadUncertain===true;dialog.uploadReviewed=dialog.uploadUncertain===true;dialog.pendingDocumentId=null;dialog.message=dialog.uploadUncertain?'Archivos actualizados. Selecciona la foto guardada; si no aparece, puedes iniciar una carga nueva.':'Lectura actualizada. Revisa tu selección antes de guardar.';dialog.error=false;rememberCoverDraft(dialog);render();
}
async function saveCoverDialog(dialog){
 if(!coverDialogCurrent(dialog)||busy||profileSaving||coverWriteOwner||dialog.busy||dialog.uncertain||dialog.uploadUncertain||galleryCoversStatus!=='ready'||!Number.isSafeInteger(dialog.revision))return;
 if(!dialog.clear&&!dialog.file&&!dialog.selectedId&&!dialog.uploadedDocument)return;
 const owner=Symbol('cover-write'),ticket=epoch;coverWriteOwner=owner;busy=true;dialog.busy=true;dialog.message=dialog.clear?'Quitando portada…':'Guardando portada…';dialog.error=false;++galleryCoverRead;
 const current=()=>coverWriteOwner===owner&&coverDialogCurrent(dialog)&&ticket===epoch;render();
 try{
  if(!await coverTimed(api.isAdmin(dialog.owner)))throw Error('No se pudo confirmar el acceso para cambiar la portada.');if(!current())return;
  let documentId=dialog.clear?null:dialog.uploadedDocument?.id||dialog.selectedId;
  if(!dialog.clear&&dialog.file&&!dialog.uploadedDocument){
   await validateCoverFile(dialog.file);if(!current())return;
   dialog.uploadUncertain=true;dialog.uploadReviewed=false;dialog.uncertain=true;rememberCoverDraft(dialog);
   const document=await coverTimed(clientAdmin.uploadDocument(dialog.projectId,null,dialog.file,{title:'Portada · '+Array.from(dialog.title).slice(0,220).join(''),shared_with_client:false},current));
   if(!current())return;dialog.uploadUncertain=false;dialog.uploadReviewed=false;dialog.uploadedDocument=document;dialog.selectedId=document.id;documentId=document.id;rememberCoverDraft(dialog);
  }
  if(!dialog.clear&&!documentId)throw Error('Selecciona una foto del proyecto.');
  dialog.pendingDocumentId=documentId;dialog.uncertain=true;rememberCoverDraft(dialog);
  const result=await projectCoversApi.save(dialog.projectId,documentId,dialog.revision,current);if(!current())return;
  if(dialog.uploadedDocument)cacheCoverDocument(dialog.uploadedDocument);
  galleryCovers=[...galleryCovers.filter(c=>c.project_id!==dialog.projectId),result];galleryCoversStatus='ready';
  drafts.delete('gallery-cover:'+dialog.owner+':'+dialog.projectId);galleryMessage=dialog.clear?'Portada quitada. La foto sigue en los archivos del proyecto.':'Portada guardada.';closeCoverDialog(false);resetProjectGalleryData();
 }catch(error){
  if(current()){
   if(dialog.uploadedDocument)cacheCoverDocument(dialog.uploadedDocument);
   dialog.error=true;dialog.message=error?.message||'No se pudo confirmar la portada. Actualiza su estado antes de volver a intentar.';dialog.uncertain=dialog.uploadUncertain===true||dialog.pendingDocumentId!==null&&!error?.confirmedRejection;rememberCoverDraft(dialog);
  }
 }finally{
  if(coverWriteOwner===owner){coverWriteOwner=null;busy=false;if(coverDialog===dialog)dialog.busy=false;if(state.status==='ready'&&data)render();}
 }
}
function renderCoverDialog(){
 const dialog=coverDialog;if(!dialog||!coverDialogCurrent(dialog))return;
 const existing=root.querySelector('dialog.pg-photo-dialog');if(existing?.open)existing.close();existing?.remove();
 const modal=el('dialog',{class:'pg-photo-dialog','aria-labelledby':'gallery-cover-title'}),heading=el('h2',{id:'gallery-cover-title',text:dialog.clear?'Quitar portada':'Foto de portada'});
 const close=button('Cerrar',()=>{if(!dialog.busy)closeCoverDialog();},true);close.className='pg-button';close.disabled=dialog.busy;
 modal.append(el('div',{class:'pg-photo-dialog-header'},el('div',{},heading,el('p',{class:'pg-photo-message',text:dialog.title})),close));
 const form=el('form',{class:'pg-photo-dialog-body'});form.addEventListener('submit',event=>{event.preventDefault();void saveCoverDialog(dialog);});
 const images=projectCoversApi.eligibleImages(dialog.projectId,galleryCore());
 if(!dialog.clear){
  const file=el('input',{name:'cover_file',type:'file',accept:'.png,.jpg,.jpeg',disabled:dialog.busy||dialog.uploadUncertain});
  file.addEventListener('change',()=>{if(!coverDialogCurrent(dialog)||dialog.busy)return;dialog.file=file.files?.[0]||null;dialog.uploadedDocument=null;dialog.selectedId=null;dialog.pendingDocumentId=null;dialog.uncertain=false;dialog.error=false;rememberCoverDraft(dialog);render();});
  const selected=el('select',{name:'cover_document',disabled:dialog.busy||dialog.uploadUncertain&&!dialog.uploadReviewed},el('option',{value:'',text:'Selecciona una imagen del proyecto'}),...images.map(d=>el('option',{value:d.id,text:d.title+' · '+d.file_name})));selected.value=images.some(d=>d.id===dialog.selectedId)?dialog.selectedId:'';
  selected.addEventListener('change',()=>{if(!coverDialogCurrent(dialog)||dialog.busy)return;dialog.selectedId=selected.value||null;dialog.file=null;dialog.uploadedDocument=null;dialog.pendingDocumentId=null;if(dialog.selectedId){dialog.uploadUncertain=false;dialog.uploadReviewed=false;}dialog.uncertain=dialog.uploadUncertain===true;dialog.error=false;rememberCoverDraft(dialog);render();});
  form.append(el('label',{class:'pg-photo-file-field'},'Subir foto PNG o JPEG · hasta 10 MB',file));
  if(dialog.file)form.append(el('p',{class:'pg-photo-message',text:'Archivo seleccionado: '+dialog.file.name}));
  form.append(el('label',{class:'pg-photo-file-field'},'O usar una imagen de los archivos del proyecto',selected));
  if(dialog.uploadedDocument)form.append(el('p',{class:'pg-photo-message',text:'Foto cargada: '+dialog.uploadedDocument.file_name+'. Puedes actualizar su estado antes de volver a guardar.'}));
 }else form.append(el('p',{class:'pg-photo-message',text:'Se quitará la portada de la tarjeta. La imagen se conserva en los archivos del proyecto.'}));
 if(dialog.uploadUncertain){form.append(el('p',{class:'pg-photo-message',role:'alert',text:'La carga anterior no se confirmó. Actualiza los archivos antes de volver a subir la foto.'}));if(dialog.uploadReviewed){const restart=button('Iniciar una carga nueva',()=>{if(!coverDialogCurrent(dialog)||dialog.busy)return;dialog.file=null;dialog.selectedId=null;dialog.uploadedDocument=null;dialog.uploadUncertain=false;dialog.uploadReviewed=false;dialog.uncertain=false;dialog.pendingDocumentId=null;dialog.message='Selecciona la foto que quieres cargar.';dialog.error=false;rememberCoverDraft(dialog);render();},true);restart.className='pg-button';form.append(restart);}}
 if(dialog.message)form.append(el('p',{class:'pg-photo-message',role:dialog.error?'alert':'status',text:dialog.message}));
 if(galleryCoversStatus!=='ready')form.append(el('p',{class:'pg-photo-message',role:'status',text:galleryCoversStatus==='error'?'No se pudo consultar la portada actual. Actualiza antes de guardar.':'Consultando la portada actual…'}));
 const refresh=button('Actualizar estado',()=>{void refreshCoverDialog(dialog);},true);refresh.className='pg-button';refresh.disabled=dialog.busy;
 const submit=el('button',{type:'submit',class:'pg-button pg-button--primary',text:dialog.busy?'Guardando…':dialog.clear?'Quitar portada':'Guardar portada',disabled:dialog.busy||dialog.uncertain||dialog.uploadUncertain||galleryCoversStatus!=='ready'||!Number.isSafeInteger(dialog.revision)||(!dialog.clear&&!dialog.file&&!dialog.selectedId&&!dialog.uploadedDocument)});
 form.append(el('div',{class:'pg-photo-dialog-actions'},refresh,submit));modal.append(form);
 modal.addEventListener('cancel',event=>{event.preventDefault();if(!dialog.busy)closeCoverDialog();});
 (galleryElement?.isConnected?galleryElement:root).append(modal);modal.showModal();
}
function renderAdminProjectGallery(){
 const active=root.ownerDocument.activeElement,card=active?.closest?.('[data-project-id]');
 const focusName=active?.name||null,focusProject=card?.getAttribute('data-project-id')||null,focusClass=active?.classList?.contains('pg-cover-button--remove')?'pg-cover-button--remove':active?.classList?.contains('pg-cover-button')?'pg-cover-button':active?.classList?.contains('pg-title-button')?'pg-title-button':active?.classList?.contains('pg-project-cover')?'pg-project-cover':null;
 let focusRange=null;try{if(Number.isInteger(active?.selectionStart))focusRange=[active.selectionStart,active.selectionEnd];}catch{}
 if(!gallerySession){gallerySession={owner:state.user.id,epoch,company:companyKey,context:companyContextRevision};}
 const session=gallerySession;
 const oldModal=root.querySelector('dialog.pg-photo-dialog');if(oldModal?.open)oldModal.close();
 galleryElement=renderProjectGallery({document:root.ownerDocument,projects:data.projects,clients:workspaceInfo().clients,services:sourceData.services,stages:sourceData.stages,tasks:sourceData.tasks,covers:galleryCovers,photoState:galleryPhotoState,view:galleryView,busy:authChecking||busy||profileSaving,
 onViewChange:view=>{if(galleryContextCurrent(session))galleryView={...view};},
 onOpenProject:openAdminProject,onCreateProject:()=>beginCreate('project'),onCoverRequest:project=>openCoverDialog(project),onRemoveCover:project=>openCoverDialog(project,true),
 onBack:()=>projectPicker({home:true}),onVisibleProjects:ids=>queueGalleryPhotos(ids,session)});
 root.replaceChildren(galleryElement);
 if(pendingCompanyKey||pendingProjectSection)root.prepend(notice(pendingCompanyKey?'Selecciona un proyecto para trabajar con '+FIRMS[pendingCompanyKey]+'.':'Selecciona un proyecto para abrir '+(pendingProjectSection==='overview'?'Overview':'sus archivos')+'.'));
 if(galleryMessage)root.append(el('p',{class:'pg-photo-message',role:'status',text:galleryMessage}));
 if(galleryCoversStatus==='error'){const retry=button('Actualizar portadas',()=>{void loadGalleryCovers(session);},true);retry.className='pg-button';root.append(retry);}
 if(coverDialog)renderCoverDialog();
 const focusTarget=focusName?root.querySelector('[name="'+focusName+'"]'):focusProject&&focusClass?root.querySelector('[data-project-id="'+focusProject+'"] .'+focusClass):null;
 if(focusTarget&&!focusTarget.disabled){focusTarget.focus();if(focusRange)try{focusTarget.setSelectionRange(...focusRange);}catch{}}
 if(galleryCoversStatus==='idle')void loadGalleryCovers(session);
}

function disposeShell(keepChrome=false){clearOverviewRead();clearVisionHome();clearProjectGallery();clearClientPreview();closeSignatureWizard();disposeCompanyNavigation();if(keepChrome&&shell){shell.closeCreate(false);shell.closeAccount(false);shell.companySlot.replaceChildren();shell.setCompanyNavigation(false,true);shell.contextSlot.replaceChildren();shell.setContextNavigation(false,true);shell.content.replaceChildren();root=shell.content;return;}shell?.dispose();shell=null;root=outerRoot;}
function switchCompany(event){
 if(!event.resetProject||busy||profileSaving||projectCreatePending||!canNavigateProjectCompanies())return;
 clearOverviewRead();clearVisionHome();clearProjectGallery();galleryView={query:'',company:'all',page:1};clearClientPreview();signatureInitialDraft=null;closeSignatureWizard();
 accountView=null;lkSection='home';lkView={projectId:projectContextId,bindChoices:{}};amSection='summary';amView={projectId:projectContextId};signatureView={projectId:null,documentId:null};
 companyDrafts.set(companyKey,new Map(drafts));drafts.clear();companyKey=event.companyKey;for(const[key,value]of companyDrafts.get(companyKey)||[])drafts.set(key,value);resetVisionProjectView();
 ++companyContextRevision;shell?.closeCreate(false);closeWorkspace();workspaceOpen=false;
 globalSection=access==='staff'&&projectContextId?'overview':'projects';projectId=null;serviceId=null;adminSection='overview';taskFilter='all';adminHomeView='home';
 createSelection=null;createTaskProjectId=null;pendingCreateTarget=null;projectCreateOpen=false;createFlow=null;requestTaskId=null;documentsView=defaultFilesView();recentDocuments.clear();
 adminTaskView={firm:companyKey==='portfolio'?'all':companyKey,due:'all'};workspaceInitialFilters={};message='';
 if(access==='admin')data=projectWorkspaceSnapshot(sourceData,companyKey);render();focusHeading();
}
function companyRoute(section){
 if(authChecking||busy||profileSaving||!canNavigateProjectCompanies())return;
 if(section==='overview'){openSharedOverview();return;}if(section==='projects'){projectPicker();return;}
 if(!selectedProject()){projectPicker({company:companyKey==='portfolio'?null:companyKey,section:section==='documents'?'documents':null});return;}
 if(access==='staff'){globalSection='overview';projectId=null;accountView=null;clearOverviewRead();render();focusHeading();return;}
 accountView=null;
 if(section==='home'){if(companyKey==='legalkey'){lkView={...lkView,projectId:projectContextId};openLkSection('home');return;}if(companyKey==='amplify'){amView={...amView,projectId:projectContextId};openAmplifySection('summary');return;}closeWorkspace();workspaceOpen=false;projectId=null;serviceId=null;globalSection='projects';adminHomeView='home';createSelection=null;createFlow=null;pendingCreateTarget=null;message='';render();focusHeading();return;}
 if(section==='notes'){shell?.closeCreate(false);closeWorkspace();workspaceOpen=false;globalSection='notes';projectId=null;serviceId=null;createSelection=null;projectCreateOpen=false;createFlow=null;message='';render();focusHeading();return;}
 if(section==='tasks'){openWorkspace({firm:companyKey==='portfolio'?'all':companyKey,projectId:projectContextId});return;}
 if(section==='documents'){openFilesHub();return;}
 if(section==='schedule'||section==='progress'){goGlobal('timeline');return;}
}
function syncCompanyNavigation(){
 if(clientPreview){shell?.setCompanyNavigation(false,false,false);return;}
 const available=canNavigateProjectCompanies();
 if(!available){disposeCompanyNavigation();shell?.setCompanyNavigation(false,false,access==='client'&&state.status==='ready'&&Boolean(data)&&Boolean(sourceData));return;}
 if(!companyNavigation){
  const handlers={};for(const key of ['portfolio',...COMPANIES.map(c=>c.key)])handlers[key]=Object.fromEntries((access==='staff'?['home','projects','overview']:['home','projects','overview','tasks','documents','schedule','progress']).map(section=>[section,()=>companyRoute(section)]));
  let initializing=true;
  companyNavigation=createCompanyNavigation({companyKeys:COMPANIES.map(c=>c.key),showPortfolio:true,handlers,onChange:event=>{if(!initializing)switchCompany(event);}});
  if(companyKey!=='portfolio')companyNavigation.selectCompany(companyKey);
  initializing=false;companyMenu=mountCompanyMenu({root:shell.companySlot,navigation:companyNavigation,onCompanySelect:requestProjectCompany,onSectionSelect:projectRailSection,onOpenClients:access==='admin'?()=>openClientsDirectory():undefined,isClientsActive:()=>globalSection==='clients'});
 }
 shell.setCompanyNavigation(true,busy||profileSaving||Boolean(projectCreatePending));
 const navSection=globalSection==='overview'?'overview':globalSection==='documents'?'documents':globalSection==='billing'?'billing':globalSection==='timeline'?(companyKey==='amplify'?'schedule':'progress'):workspaceOpen?'tasks':projectId?(adminSection==='documents'?'documents':adminSection==='timeline'?(companyKey==='amplify'?'schedule':'progress'):adminSection==='processes'?'tasks':'projects'):adminHomeView==='projects'?'projects':'home';
 companyNavigation.markSection(navSection);
 const directoryActive=globalSection==='clients';if(directoryActive!==clientDirectoryNavActive){clientDirectoryNavActive=directoryActive;companyMenu?.refresh?.();}
}
function defaultFilesView(category='all'){return {screen:category==='projects'?'projects':'files',category,projectId:'all',folderKey:'all',query:'',indexQuery:'',documentId:null,page:1};}
function syncContextNavigation(){
 const visible=!['overview','clients'].includes(globalSection)&&!clientPreview&&access==='admin'&&adminContextConfirmed&&Boolean(data)&&Boolean(sourceData)&&!accountView&&!projectCreateOpen&&!projectCreatePending&&!createSelection&&!(projectId&&adminSection==='settings');
 shell?.setContextNavigation(visible,busy||profileSaving);
 if(!visible||!shell?.contextSlot)return;
 const entry=(key,label,active=false,enabled=true,hint)=>({key,label,active,enabled,hint});
 let kind='overview',label='Home de UNARA',items=[];
 if(globalSection==='documents'){
  kind='files';label='Carpetas de archivos';
  const category=documentsView.category==='clients'?'projects':['all','projects','internal'].includes(documentsView.category)?documentsView.category:'all';
  items=[entry('files:all','Todos los archivos',category==='all'),entry('files:projects','Archivos de proyectos',category==='projects'),entry('files:internal','Archivos internos',category==='internal',access==='admin')];
 }else if(companyKey==='legalkey'&&!projectId){kind='legalkey';label='Secciones de LegalKey';items=LK_SECTIONS.map(([key,name])=>entry('lk:'+key,name,lkCurrentSection()===key));
 }else if(globalSection==='projects'&&!workspaceOpen&&projectId&&data.projects.some(project=>project.id===projectId)){
  kind='project';label='Secciones del proyecto';
  items=[entry('project:overview','Home',['overview','timeline'].includes(adminSection)),entry('project:services','Servicios',adminSection==='services'),entry('project:processes','Tareas',adminSection==='processes'),entry('project:documents','Archivos',adminSection==='documents'),entry('project:notes','Notas',adminSection==='notes')];
 }else if(companyKey==='amplify'){
  renderAmplifyNavigation({root:shell.contextSlot,section:amCurrentSection(),busy:authChecking||busy||profileSaving,onNavigate:openAmplifySection});return;
 }else if(companyKey!=='portfolio'){
  kind='company';label='Secciones de '+FIRMS[companyKey];
  items=[entry('company:home','Home',!workspaceOpen&&!['documents','billing','notes'].includes(globalSection)),entry('company:documents','Files',globalSection==='documents'),entry('company:tasks','Tasks',workspaceOpen),entry('company:notes','Notes',globalSection==='notes')];
 }else if(globalSection==='billing'){
  kind='billing';label='Secciones de Billing';items=[entry('billing:summary','Resumen',true),entry('billing:invoices','Facturas',false,false,'Facturación todavía no conectada'),entry('billing:payments','Pagos',false,false,'Pagos todavía no conectados')];
 }else if(globalSection==='timeline'){
  kind='timeline';label='Secciones del cronograma';items=[entry('company:'+ (companyKey==='amplify'?'schedule':'progress'),'Gantt',true)];
 }else if(workspaceOpen){
  kind='work';label='Secciones de tareas';items=[entry('company:tasks','Tareas',true)];
 }else if(adminHomeView==='projects'){
  kind='projects';label='Secciones de proyectos';items=[entry('company:projects','Proyectos',true)];
 }else items=[entry('home:overview','Panorama General',adminHomeTab==='overview'),entry('home:tasks','Tareas del Equipo',adminHomeTab==='tasks'),entry('home:gantt','Gantt UNARA',adminHomeTab==='gantt')];
 renderContextNavigation({root:shell.contextSlot,label,kind,items,onNavigate:openContextSection});
}
function openContextSection(key){
 if(key.startsWith('account:')){openAccountSettings(key.slice(8));return;}
 if(authChecking||busy||state.status!=='ready'||access!=='admin'||!data||!adminContextConfirmed)return;
 if(key.startsWith('home:')){const tab=key.slice(5);if(!['overview','tasks','gantt'].includes(tab)||companyKey!=='portfolio'||projectId||adminHomeView!=='home')return;closeWorkspace();workspaceOpen=false;globalSection='projects';adminHomeTab=tab;render();focusHeading();return;}
 if(key.startsWith('lk:')){openLkSection(key.slice(3));return;}
 if(key.startsWith('project:')){
  if(globalSection!=='projects'||workspaceOpen||!projectId||!data.projects.some(project=>project.id===projectId))return;
  const target=key.slice(8),section=target==='contracts'?'documents':target;
  if(!['overview','services','processes','documents','timeline','settings','notes'].includes(section))return;
  createFlow=target==='contracts'?'contract':null;adminGo(section);return;
 }
 if(key.startsWith('files:')){
  if(globalSection!=='documents')return;
  const category=key.slice(6);if(profileSaving||!['all','projects','internal'].includes(category)||category==='internal'&&access!=='admin')return;
  documentsView=defaultFilesView(category);render();focusHeading();return;
 }
 if(key==='billing:summary'){goGlobal('billing');return;}
 if(key==='company:notes'){companyRoute('notes');return;}
 if(key.startsWith('company:'))companyNavigation?.openSection(key.slice(8));
}
function amCurrentSection(){
 if(globalSection==='amplify')return amSection;
 if(workspaceOpen)return 'tasks';
 if(globalSection==='documents')return 'documents';
 if(globalSection==='timeline')return 'schedule';
 if(globalSection==='billing')return 'invoices';
 return 'summary';
}
function openAmplifySection(section){
 if(authChecking||busy||profileSaving||!canManageCompany()||companyKey!=='amplify'||!AMPLIFY_GROUPS.some(group=>group.items.some(item=>item.key===section)))return;
 accountView=null;shell?.closeCreate(false);closeWorkspace();workspaceOpen=false;globalSection='amplify';projectId=null;serviceId=null;createSelection=null;createTaskProjectId=null;pendingCreateTarget=null;projectCreateOpen=false;createFlow=null;requestTaskId=null;
 amSection=section;message='';render();focusHeading();
}
function renderCurrentAmplify(){
 if(amCurrentSection()==='daily_logs'){root.replaceChildren(amDailyController.render(root.ownerDocument));return;}
 if(amView.projectId&&!data.projects.some(project=>project.id===amView.projectId))amView={projectId:null};
 root.replaceChildren(renderAmplifyWorkspace({document:root.ownerDocument,section:amCurrentSection(),data,workspaceInfo:workspaceInfo(),view:amView,busy:authChecking||busy||profileSaving,
 onProjectSelect:id=>{if(authChecking||busy||profileSaving||id!==projectContextId)return;if(id&&!data.projects.some(project=>project.id===id))return;amView={projectId:id||null};render();focusHeading();},
 onOpenProject:openAdminProject,
 onOpenFiles:id=>{if(authChecking||busy||profileSaving)return;if(id){openDocumentProject(id);return;}goGlobal('documents');},
 onOpenTasks:id=>{if(authChecking||busy||profileSaving)return;openWorkspace({firm:'amplify',...(id?{projectId:id}:{})});}
 }));
}
function renderCompanyTimeline(){
 root.replaceChildren(el('h1',{text:companyKey==='portfolio'?'Cronograma general':'Cronograma · '+FIRMS[companyKey]}),notice('Avance de coordinación calculado con tareas. El avance físico de obra aún no está conectado.'));
 let count=0;for(const project of data.projects){const services=data.services.filter(s=>s.project_id===project.id&&s.active===true);if(!services.length)continue;const section=el('section',{class:'unara-company-timeline'},el('h2',{text:project.title}));section.append(renderTimeline({document:root.ownerDocument,services,getProgress:s=>progress(serviceTasks(data,s.id)),onSelectService:s=>{setProjectContext(project.id);globalSection='projects';projectId=project.id;adminGo('processes',s.id);}}));root.append(section);count++;}
 if(!count)root.append(notice('No hay procesos con cronograma en esta empresa.'));
}

function accountAvatarNames(){
 const user=state.status==='ready'?state.user:null;
 if(!user)return {userFirstName:'',userLastName:''};
 const profile=profileState.status==='ready'&&profileState.ownerId===user.id&&profileState.profile?.ownerId===user.id?profileState.profile:null;
 return {userFirstName:profile?profile.firstName:typeof user.firstName==='string'?user.firstName:'',userLastName:profile?profile.lastName:typeof user.lastName==='string'?user.lastName:''};
}
function ensureShell(){
 ensureAccountPhoto();
 if(!shell){root=outerRoot;shell=createPortalShell({root:outerRoot,admin:access==='admin',userEmail:state.user?.email||'',...accountAvatarNames(),userPhotoUrl:currentAccountPhotoUrl(),createAvailability:{client:true,contract:true,signature_request:true,charge:false,progress:true,client_request:true},onNavigate:section=>['projects','overview','documents'].includes(section)&&access!=='client'?projectRailSection(section):goGlobal(section),onCreate:beginCreate,onRefresh:refreshCurrent,onSignOut:()=>auth.signOut(),onAccountNavigate:openAccountSettings,onClientPreviewToggle:toggleClientPreview});}
 root=shell.content;root.setAttribute('data-access',access||'loading');root.setAttribute('data-company',['admin','staff'].includes(access)?companyKey:'client');if(projectContextId)root.setAttribute('data-project-context',projectContextId);else root.removeAttribute('data-project-context');
 shell.setState({canNavigateCompanies:canNavigateProjectCompanies(),staff:access==='staff',readOnlyOverview:globalSection==='overview',contextCompany:selectedProject()&&!accountView&&!clientPreview?companyKey:null,visionBrand:useVisionHeader(),active:globalSection,admin:access==='admin',userEmail:state.user?.email||'',...accountAvatarNames(),userPhotoUrl:currentAccountPhotoUrl(),busy:authChecking||busy||profileSaving||!data||(globalSection==='clients'&&clientDirectory?.getState().busy),canManageCompany:canManageCompany(),accountBlocked:Boolean(projectCreatePending),clientPreviewAvailable:canPreviewProject(),clientPreviewActive:false,title:globalSection==='clients'?'Clientes':createSelection==='client-register'?(clientRegistrationFlow?.contactsOnly?'Contact persons':clientRegistrationFlow?.phase==='form'?'Nuevo cliente':'Cliente registrado'):selectedProject()&&!accountView&&!projectCreateOpen&&!clientPreview?selectedProject().title:clientPreview?clientPreview.title:!data||!sourceData?'UNARA':createFlow==='signature_request'&&createSelection?'Solicitar firmas':accountView?'Settings':(access==='admin'&&companyKey!=='portfolio'?FIRMS[companyKey]+' · ':'')+(globalSection==='amplify'?(AMPLIFY_GROUPS.flatMap(group=>group.items).find(item=>item.key===amSection)?.label||'Summary'):globalSection==='lk'?(LK_SECTIONS.find(([key])=>key===lkSection)?.[1]||'Home'):globalSection==='notes'?'Notes':globalSection==='documents'?'Documentos':globalSection==='billing'?'Billing':globalSection==='timeline'?'Cronograma':projectId&&globalSection==='projects'&&!workspaceOpen&&!createSelection?data.projects.find(p=>p.id===projectId)?.title||'Proyecto':projectCreateOpen?'Crear proyecto':workspaceOpen?'Tareas':access==='admin'&&!projectId&&adminHomeView==='home'?(companyKey==='amplify'?'Summary':'Home'):'Proyectos')});
 syncCompanyNavigation();
 syncContextNavigation();
}
async function refreshCurrent(){
 if(authChecking||busy||profileSaving||state.status!=='ready')return false;
 if(globalSection==='clients'&&canManageCompany())return clientDirectory.load();
 if(['company','documents','teams','notifications'].includes(accountView)){reloadSettingsPanel();return true;}
 if(accountView==='profile'){profileState={status:'idle'};profileMessage='';profileError=false;render();return true;}
 if(signatureEditor&&createSelection==='signature-document'){const id=signatureView.projectId;const result=await reload();if(result&&signatureEditor)await readSignatureContext(id);return result;}
 if(!workspaceOpen||!workspace)return reload();
 const target=workspace,ticket=epoch; shell?.setState({busy:true});
 try{
  const result=await target.reload();
  if(ticket!==epoch||workspace!==target||state.status!=='ready')return false;
  if(result){const fresh=target.getState().data;data={...data,...Object.fromEntries(['projects','services','stages','tasks'].map(key=>[key,fresh[key]]))};}
  return result;
 }finally{if(ticket===epoch&&workspace===target&&state.status==='ready')shell?.setState({busy:busy||!data});}
}
function openClientsDirectory({clientId,tab='details'}={}){
 if(authChecking||busy||profileSaving||projectCreatePending||clientDirectory?.getState().busy||!canManageCompany())return;
 clearClientPreview();closeSignatureWizard();signatureInitialDraft=null;shell?.closeCreate(false);shell?.closeAccount(false);closeWorkspace();workspaceOpen=false;accountView=null;
 if(companyNavigation&&companyNavigation.getState().companyKey!=='portfolio')companyNavigation.selectCompany('portfolio');
 setProjectContext(null);projectId=null;serviceId=null;globalSection='clients';createSelection=null;createFlow=null;pendingCreateTarget=null;projectCreateOpen=false;message='';
 render();clientDirectory.open(clientId?{selectedClientId:clientId,tab}:{});focusHeading();
}
function openDirectoryContact(clientId){
 if(authChecking||busy||profileSaving||!canManageCompany()||!workspaceInfo().clients.some(row=>row.id===clientId))return;
 if(clientRegistrationFlow){root.append(notice('Hay un alta de cliente pendiente. Termínala o cancélala antes de agregar otro contacto.',true));return;}
 openClientRegistration({originKey:'directory'});
 const flow=clientRegistrationFlow;if(!registrationCurrent(flow)||flow.request||flow.contactRequest)return;
 flow.clientId=clientId;flow.phase='saved';flow.contactsOnly=true;flow.contactDraft={mode:'new_contact',contactClientId:clientId};flow.message='Agrega a la persona de contacto de este cliente.';render();focusHeading();
}
function goGlobal(section){
 if(section==='clients'){openClientsDirectory();return;}
 if(section==='overview'){openSharedOverview();return;}
 if(access==='staff'){if(section==='projects')projectPicker();return;}
 if(authChecking||busy||profileSaving||state.status!=='ready'||!data||!['projects','overview','documents',...(access==='admin'?['timeline']:[])].includes(section))return;
 clearClientPreview();accountView=null;signatureView={projectId:null,documentId:null};
 const leavingWork=workspaceOpen&&Boolean(workspace);
 shell?.closeCreate(false);closeWorkspace();workspaceOpen=false;globalSection=section;createSelection=null;createTaskProjectId=null;pendingCreateTarget=null;projectCreateOpen=false;adminHomeView='home';createFlow=null;requestTaskId=null;if(section==='documents')documentsView=defaultFilesView();
 if(section==='projects'){projectId=null;serviceId=null;adminSection='overview';clientView={projectId:null,serviceId:null,section:'overview'};}
 if(leavingWork){root.replaceChildren(notice('Consultando proyectos…'));shell?.setState({active:section,busy:true});void reload();return;}
 render();focusHeading();
}
function beginCreate(kind){
 if(globalSection==='overview'||clientPreview||busy||profileSaving||state.status!=='ready'||access!=='admin'||!data||!['project','client','task','document','contract','signature_request','progress','client_request'].includes(kind))return;
 if(projectCreatePending){globalSection='projects';render();return;}
 if(kind==='signature_request'&&!canManageCompany())return;
 if(kind==='client'){openClientRegistration();return;}
 accountView=null;
 if(kind==='project'){setProjectContext(null);pendingCompanyKey=null;pendingProjectSection=null;}
 const globalProject=kind==='project'&&companyKey!=='portfolio';if(globalProject)companyNavigation?.selectCompany('portfolio');
 shell?.closeCreate(false);closeWorkspace();workspaceOpen=false;globalSection='projects';message='';pendingCreateTarget=null;createSelection=null;createTaskProjectId=null;projectCreateOpen=false;createFlow=kind;requestTaskId=null;signatureView={projectId:null,documentId:null};
 if(kind==='project'){projectId=null;serviceId=null;adminSection='overview';projectCreateOpen=true;if(globalProject)message='Los proyectos se crean desde Todas las empresas. Después podrás agregar los servicios de cada empresa.';render();return;}
 if(projectId&&data.projects.some(p=>p.id===projectId&&p.status==='active')){chooseCreateProject(projectId,kind);return;}
 createSelection=kind;render();
}
function chooseCreateProject(id,kind=createSelection){
 if(kind==='signature_request'&&!canManageCompany())return;
 if(authChecking||busy||state.status!=='ready'||access!=='admin'||!data.projects.some(p=>p.id===id&&p.status==='active'))return;
 setProjectContext(id);createSelection=null;projectId=id;serviceId=null;taskFilter='all';globalSection='projects';workspaceOpen=false;
 if(kind==='signature_request'){createSelection='signature-document';signatureView={projectId:id,documentId:null};pendingCreateTarget=null;}
 else if(kind==='document'||kind==='contract'){adminSection='documents';pendingCreateTarget='project:'+id+':'+(kind==='contract'?'contract':'document');}
 else if(kind==='progress'){adminSection='processes';pendingCreateTarget=null;}
 else if(kind==='client_request'){createSelection='client-request-task';createTaskProjectId=id;pendingCreateTarget=null;}
 else{createSelection='task-stage';createTaskProjectId=id;pendingCreateTarget=null;}

 render();focusHeading();
}
function chooseTaskStage(serviceKey,stageKey){
 if(authChecking||busy||state.status!=='ready'||access!=='admin')return;
 const service=data.services.find(row=>row.id===serviceKey&&row.project_id===createTaskProjectId&&row.active===true);
 const stage=service&&data.stages.find(row=>row.id===stageKey&&row.service_id===service.id);
 if(!stage)return;
 projectId=createTaskProjectId;serviceId=service.id;createSelection=null;createTaskProjectId=null;
 adminSection='processes';taskFilter='all';pendingCreateTarget='stage:'+stage.id+':task';render();
}
function renderTaskStageSelection(){
 const project=data.projects.find(row=>row.id===createTaskProjectId);
 root.replaceChildren(el('div',{class:'portal-heading'},el('div',{},el('p',{class:'eyebrow',text:project?.title||'Proyecto'}),el('h1',{text:'Selecciona la etapa de la tarea'})),button('Cancelar',()=>{createSelection=null;createTaskProjectId=null;render();},true)));
 const list=el('div',{class:'project-list'});let count=0;
 for(const service of data.services.filter(row=>row.project_id===createTaskProjectId&&row.active===true)){
  for(const stage of data.stages.filter(row=>row.service_id===service.id).sort((a,b)=>a.position-b.position)){
   const pick=button('Usar etapa',()=>chooseTaskStage(service.id,stage.id));
   pick.setAttribute('aria-label','Crear tarea en: '+service.title+' · '+stage.title);
   list.append(el('article',{class:'card'},el('p',{class:'eyebrow',text:FIRMS[service.firm_key]||service.firm_key}),el('h2',{text:stage.title}),el('p',{class:'muted',text:service.title}),pick));count++;
  }
 }
 if(!count)list.append(notice('Este proyecto todavía no tiene etapas para agregar tareas.'),button('Configurar etapas',()=>{const service=data.services.find(row=>row.project_id===createTaskProjectId&&row.active===true);projectId=createTaskProjectId;serviceId=service?.id||null;adminSection=service?'processes':'settings';createSelection=null;createTaskProjectId=null;render();}));
 root.append(list);
}
function renderCreateSelection(){
 if(createSelection==='client-register'){renderClientRegistrationView();return;}
 if(createSelection==='signature-document'){renderSignatureSelection();return;}
 if(createSelection==='task-stage'){renderTaskStageSelection();return;}
 if(createSelection==='client-request-task'||createSelection==='client-request-publish'){renderClientRequest();return;}
 const title=({signature_request:'Solicitar firmas · selecciona un proyecto',document:'Selecciona un proyecto para el documento',contract:'Selecciona un proyecto para el contrato',progress:'Selecciona un proyecto para actualizar su avance',client_request:'Selecciona un proyecto para la solicitud al cliente'})[createSelection]||'Selecciona un proyecto para la tarea';
 root.replaceChildren(el('div',{class:'portal-heading'},el('h1',{text:title}),button('Cancelar',()=>{if(createSelection==='signature_request'){createFlow=null;signatureView={projectId:null,documentId:null};}createSelection=null;render();focusHeading();},true)));
 const list=el('div',{class:'project-list'});
 for(const project of data.projects.filter(p=>p.status==='active')){
  const select=button('Usar proyecto',()=>chooseCreateProject(project.id));select.setAttribute('aria-label','Seleccionar proyecto: '+project.title);
  list.append(el('article',{class:'card'},el('h2',{text:project.title}),select));
 }
 if(!list.children.length)list.append(notice('Crea un proyecto para poder agregar tareas o documentos.'),button('Nuevo proyecto',()=>beginCreate('project')));
 root.append(list);
}
function closeSignatureWizard(){
 ++signatureReadTicket;++signatureProviderReadTicket;signatureEditor?.dispose();signatureEditor=null;signatureHost=null;signatureReadNotice=null;signatureEditorKey=null;signatureRequests=[];signatureProviderStatus={ready:false,mode:null,message:'Comprobando conexión de firma…'};
}
function signatureContextCurrent(key,ticket=epoch){return key===signatureEditorKey&&ticket===epoch&&state.status==='ready'&&canManageCompany()&&createSelection==='signature-document'&&Boolean(signatureHost&&root.contains(signatureHost));}
function signatureEditorProps(id){
 const scope=signatureDocuments(data,id);
 return {project:scope.project,services:(data.services||[]).filter(s=>s.project_id===id&&s.active),documents:scope.documents,busy:authChecking||busy||profileSaving,providerStatus:signatureProviderStatus,savedRequests:signatureRequests};
}
function cacheSignatureDocument(row){
 if(!row||!sourceData?.sharing||!data?.projects.some(p=>p.id===row.project_id))return;
 const rows=sourceData.sharing.documents||[];
 sourceData={...sourceData,sharing:{...sourceData.sharing,documents:[...rows.filter(d=>d.id!==row.id),row]}};
 data=projectWorkspaceSnapshot(sourceData,companyKey);
}
async function readSignatureContext(id,key=signatureEditorKey){
 const owner=state.user?.id,ticket=epoch;if(!await waitForAuthContinuity(ticket,owner)||!signatureContextCurrent(key,ticket))return;
 const read=++signatureReadTicket,providerRead=++signatureProviderReadTicket;
 let notice='';const sync=()=>publishAfterAuthContinuity('signature-context:'+key,()=>{if(!signatureContextCurrent(key,ticket)||read!==signatureReadTicket||providerRead!==signatureProviderReadTicket)return;if(signatureReadNotice){signatureReadNotice.textContent=notice;signatureReadNotice.hidden=!notice;}signatureEditor?.setState(signatureEditorProps(id));});
 await Promise.allSettled([
  signatureApi.status().then(value=>{if(providerRead!==signatureProviderReadTicket||!signatureContextCurrent(key,ticket))return;signatureProviderStatus=value;sync();},()=>{if(providerRead!==signatureProviderReadTicket||!signatureContextCurrent(key,ticket))return;signatureProviderStatus={ready:false,mode:null,message:'No se pudo comprobar la conexión de firma. Puedes conservar la preparación y actualizar.'};sync();}),
  signatureApi.list(id).then(rows=>{if(read!==signatureReadTicket||!signatureContextCurrent(key,ticket))return;signatureRequests=rows;notice='';sync();},()=>{if(read!==signatureReadTicket||!signatureContextCurrent(key,ticket))return;signatureRequests=[];notice='No se pudieron consultar los borradores del proyecto. Actualiza antes de guardar o enviar.';sync();})
 ]);
}
async function signatureOperation(id,key,operation,mutating=true){
 if(authChecking||busy||profileSaving||!signatureContextCurrent(key))throw Error('La sesión o el proyecto cambió. Vuelve a consultar la solicitud.');
 const ticket=epoch,actor=state.user?.id,current=()=>signatureContextCurrent(key,ticket)&&signatureView.projectId===id,owner=Symbol('signature operation');
 if(mutating)++signatureReadTicket;signatureBusyOwner=owner;
 busy=true;shell?.setState({busy:true});signatureEditor?.setState({busy:true});
 try{
  const result=await operation(current);if(!await waitForAuthContinuity(ticket,actor)||!current())throw Error('La sesión cambió. Actualiza la solicitud antes de continuar.');
  return result;
 }catch(error){
  if(!await waitForAuthContinuity(ticket,actor)||!current())throw Error('La sesión cambió. Actualiza la solicitud antes de continuar.');
  if(current()&&error?.uploadedDocument)cacheSignatureDocument(error.uploadedDocument);
  throw error;
 }finally{
  if(signatureBusyOwner===owner){signatureBusyOwner=null;busy=false;if(state.status==='ready'&&data)render();}
 }
}
function renderSignatureSelection(){
 if(!canManageCompany())return;
 const id=signatureView.projectId,scope=signatureDocuments(data,id),key=state.user.id+':'+companyContextRevision+':'+id;
 if(signatureEditor&&signatureEditorKey===key&&signatureHost&&root.contains(signatureHost)){signatureEditor.setState(signatureEditorProps(id));return;}
 closeSignatureWizard();signatureEditorKey=key;signatureReadNotice=el('p',{class:'notice error',role:'alert',hidden:true});const slot=el('div');signatureHost=el('div',{},signatureReadNotice,slot);root.replaceChildren(signatureHost);
 const initialDraft=signatureInitialDraft?.project_id===id?signatureInitialDraft:null;signatureInitialDraft=null;
 const close=()=>{if(authChecking||busy||profileSaving)return;closeSignatureWizard();signatureInitialDraft=null;createSelection=null;createFlow=null;signatureView={projectId:null,documentId:null};projectId=scope.project?.id||null;serviceId=null;adminSection='overview';message='';render();focusHeading();};
 const remember=(row,rows)=>{if(row)signatureRequests=rows||[row,...signatureRequests.filter(r=>r.id!==row.id)];};
 signatureEditor=mountSignatureWizard({root:slot,...signatureEditorProps(id),initialDraft,
  onChangeProject:()=>{if(authChecking||busy||profileSaving||!canManageCompany())return;setProjectContext(null);if(companyKey!=='portfolio')companyNavigation?.selectCompany('portfolio');data=projectWorkspaceSnapshot(sourceData,companyKey);closeSignatureWizard();signatureInitialDraft=null;projectId=null;serviceId=null;signatureView={projectId:null,documentId:null};createSelection='signature_request';render();focusHeading();},
  onClose:close,
  onLoadDocument:row=>signatureOperation(id,key,current=>{const document=signatureDocuments(data,id).documents.find(d=>d.id===row.id);if(!document)throw Error('El PDF ya no está disponible en este proyecto.');return signatureApi.loadDocument(document,current);},false),
  onUploadAndSaveDraft:(file,input,meta)=>signatureOperation(id,key,async current=>{const result=await signatureApi.uploadAndSaveDraft(id,file,input,meta,current);if(!current())throw Error('La sesión cambió. Actualiza antes de continuar.');cacheSignatureDocument(result.document);remember(result.request,result.requests);return result.request;}),
  onSaveExistingDraft:(input,meta)=>signatureOperation(id,key,async current=>{if(!signatureDocuments(data,id).documents.some(d=>d.id===input.source_document_id))throw Error('El PDF ya no está disponible en este proyecto.');const result=await signatureApi.saveDraft(id,input,meta,current);remember(result.request,result.requests);return result.request;}),
  onSend:row=>signatureOperation(id,key,async current=>{if(row.project_id!==id)throw Error('Selecciona una solicitud de este proyecto.');const result=await signatureApi.send(row);if(!current())throw Error('Actualiza para confirmar el estado del envío.');remember(result);return result;}),
  onRefreshRequest:row=>signatureOperation(id,key,async current=>{
   const rows=await signatureApi.list(id);if(!current())throw Error('La sesión cambió.');signatureRequests=rows;const stored=rows.find(r=>r.id===row.id);if(!stored)return null;
   const result=await signatureApi.refresh(stored);if(!current())throw Error('La sesión cambió.');remember(result);
   if(result.state==='archived'){try{const sharing=await clientAdmin.load();if(current()){sourceData={...sourceData,sharing};data=projectWorkspaceSnapshot(sourceData,companyKey);}}catch{/* The archive receipt is confirmed; a normal refresh can recover its listing. */}}
   return result;
  })
 });
 if(scope.project)void readSignatureContext(id,key);
}
function renderClientRequest(){
 const project=data.projects.find(p=>p.id===createTaskProjectId&&p.status==='active');
 const close=button('Cancelar',()=>{if(busy)return;createSelection=null;createTaskProjectId=null;requestTaskId=null;createFlow=null;render();},true);close.disabled=busy;
 root.replaceChildren(el('div',{class:'portal-heading'},el('div',{},el('p',{class:'eyebrow',text:project?.title||'Proyecto'}),el('h1',{text:'Solicitud al cliente'})),close));
 if(message)root.append(notice(message,message!=='Guardado.'&&message!=='Guardando…'));
 if(!project){root.append(notice('El proyecto ya no está disponible para publicar solicitudes.'));return;}
 if(createSelection==='client-request-task'){
  root.append(el('p',{class:'muted',text:'Selecciona una tarea pendiente para pedir acción a los clientes con acceso a este proyecto.'}));
  const list=el('div',{class:'project-list'}),tasks=projectTasks(data,project.id).filter(t=>!['completed','not_applicable'].includes(t.status));
  for(const task of tasks){
   const stage=data.stages.find(row=>row.id===task.stage_id),service=data.services.find(row=>row.id===stage?.service_id&&row.project_id===project.id&&row.active);
   if(!service)continue;
   const pick=button('Usar tarea',()=>{if(busy)return;requestTaskId=task.id;createSelection='client-request-publish';message='';render();focusHeading();});pick.disabled=busy;pick.setAttribute('aria-label','Solicitar acción en: '+task.title);
   list.append(el('article',{class:'card'},el('p',{class:'eyebrow',text:FIRMS[service.firm_key]}),el('h2',{text:task.title}),el('p',{class:'muted',text:(task.due_on||'Sin fecha')+' · '+(task.assignee_label||'Sin responsable')}),pick));
  }
  root.append(list);
  if(!list.children.length)root.append(notice('Todavía no hay tareas pendientes para solicitar al cliente.'));
  const add=button('Crear una tarea primero',()=>{if(busy)return;createSelection=null;beginCreate('task');});add.disabled=busy;
  root.append(el('p',{class:'field-help',text:'Si necesitas un pendiente nuevo, crea la tarea y después selecciónala en Client request.'}),add);return;
 }
 const task=projectTasks(data,project.id).find(t=>t.id===requestTaskId),stage=task&&data.stages.find(row=>row.id===task.stage_id),service=stage&&data.services.find(row=>row.id===stage.service_id&&row.project_id===project.id&&row.active);
 if(!task||!stage||!service){root.append(notice('La tarea ya no está disponible. Elige otra tarea.'));return;}
 const shared=data.sharing.client_task_shares.find(row=>row.task_id===task.id&&row.project_id===project.id),published=shared?.active===true&&shared.requires_client_action===true&&shared.stage_id===stage.id&&shared.service_id===service.id;
 const panel=el('section',{class:'card'},el('p',{class:'eyebrow',text:FIRMS[service.firm_key]}),el('h2',{text:task.title}),el('p',{class:'muted',text:(task.due_on||'Sin fecha')+' · '+(task.assignee_label||'Sin responsable')}),el('p',{text:'La solicitud será visible para todos los clientes con acceso a este proyecto, en su lista de pendientes del portal.'}),el('p',{class:'field-help',text:'Esta acción publica el pendiente en el portal; no envía correo ni habilita un canal de respuesta.'}));
 if(published)panel.append(notice('Solicitud visible en el portal del cliente.'));
 else{
  const publish=button('Publicar solicitud en el portal',()=>{if(busy)return;void save(async()=>{
   const row=await clientAdmin.shareTask(project.id,task.id,{stage_id:stage.id,service_id:service.id,active:true,requires_client_action:true});
   if(!row||row.task_id!==task.id||row.project_id!==project.id||row.stage_id!==stage.id||row.service_id!==service.id||row.active!==true||row.requires_client_action!==true)throw new Error('No se pudo confirmar la publicación. Actualiza la lectura antes de reintentar.');
   return row;
  });});publish.disabled=busy||['completed','not_applicable'].includes(task.status);panel.append(publish);
 }
 const refresh=button('Actualizar lectura',()=>{if(!busy)void reload();},true);refresh.disabled=busy;
 const choose=button('Elegir otra tarea',()=>{if(busy)return;requestTaskId=null;createSelection='client-request-task';message='';render();},true);choose.disabled=busy;
 panel.append(refresh,choose);root.append(panel);
}
function openFilesHub(){
 if(authChecking||busy||profileSaving||projectCreatePending||!canManageCompany())return;
 if(!selectedProject()){projectPicker({company:companyKey==='portfolio'?null:companyKey,section:'documents'});return;}
 projectId=null;serviceId=null;goGlobal('documents');
}
function openDocumentProject(id){
 if(authChecking||busy||state.status!=='ready'||!data.projects.some(p=>p.id===id))return;
 if(access==='admin')setProjectContext(id);
 closeWorkspace();workspaceOpen=false;globalSection='projects';createSelection=null;
 if(access==='admin'){projectId=id;serviceId=null;adminSection='documents';}
 else{clientView={projectId:id,serviceId:null,section:'documents'};}
 render();focusHeading();
}
function closeWorkspace(){++workspaceGeneration;workspace?.dispose();workspace=null;}
function openWorkspace(initialFilters){if(authChecking||busy||state.status!=='ready'||!data)return;const firm=access==='admin'&&initialFilters?.firm;workspaceInitialFilters=access==='admin'&&companyKey!=='portfolio'?{firm:companyKey}:typeof firm==='string'&&(firm==='all'||Object.hasOwn(FIRMS,firm))?{firm}:{};if(initialFilters?.projectId&&data.projects.some(project=>project.id===initialFilters.projectId))workspaceInitialFilters.projectId=initialFilters.projectId;projectCreateOpen=false;globalSection='projects';createSelection=null;workspaceOpen=true;render();}
function leaveWorkspace(){if(state.status!=='ready')return;closeWorkspace();workspaceOpen=false;void reload();}
const downloadUrls=new Set();
const readLifecycle=createReadLifecycle();
const today=()=>new Intl.DateTimeFormat('sv-SE',{timeZone:'America/Mexico_City',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date());
function clearClientState(){readLifecycle.clear();clientRead?.clear();clientView={projectId:null,serviceId:null,section:'overview'};downloadState={};for(const url of downloadUrls)URL.revokeObjectURL(url);downloadUrls.clear();}
async function downloadDocument(document){if(authChecking||access!=='client'||state.status!=='ready'||downloadState[document.id]?.status==='opening')return;const ticket=epoch,owner=state.user.id;downloadState[document.id]={status:'opening'};render();try{const blob=await clientRead.downloadDocument(document);if(!await waitForAuthContinuity(ticket,owner)||ticket!==epoch||state.status!=='ready'||access!=='client')return;const url=URL.createObjectURL(blob);downloadUrls.add(url);const link=el('a',{href:url,download:document.file_name});documentRoot().append(link);link.click();link.remove();setTimeout(()=>{URL.revokeObjectURL(url);downloadUrls.delete(url);},30000);downloadState[document.id]={status:'ready'};rememberDocument(document,'download');}catch{if(ticket===epoch)downloadState[document.id]={status:'error'};}finally{if(ticket===epoch&&state.status==='ready')render();}}
const documentRoot=()=>root.ownerDocument.body;
const drafts=new Map(); // Sólo memoria de esta sesión; nunca contraseñas ni datos entre cuentas.
let draftOwnerId=null;
const processDrafts=new Map();
let processEditProject=false,processFocusProjectId=null;
// Client records and catalog drafts never imply portal access or invitations.
let workspaceApi,serviceView={},projectTaskView={},catalogSelectedId=null,catalogFirmKey=null,catalogMode='browse',catalogSelections=new Map(),catalogReturn='company',authResumeContext=null;
const catalogDrafts=new Map(),workspaceRequests=new Map();
const workspaceInfo=()=>sourceData?.workspace||{clients:[],contacts:[],templates:[],instances:[],notes:[]};
let serviceBusyOwner=null,servicePending=null;
const serviceGuard=createServiceWriteGuard({
 storage:{getItem:key=>outerRoot.ownerDocument.defaultView.sessionStorage.getItem(key),setItem:(key,value)=>outerRoot.ownerDocument.defaultView.sessionStorage.setItem(key,value),removeItem:key=>outerRoot.ownerDocument.defaultView.sessionStorage.removeItem(key)},
 getContext:()=>({owner:state.user?.id,epoch,allowed:!disposed&&canManageCompany(),busy:authChecking||busy||profileSaving}),
 write:async(p,signal,live)=>{const ticket=epoch;if(!await waitForAuthContinuity(ticket,p.owner)||!live())throw Error('No se confirmó la sesión antes del envío.');const result=await client.auth.getUser();if(result?.error||result?.data?.user?.id!==p.owner||result.data.user.is_anonymous===true||!live())throw Error('No se confirmó la cuenta antes del envío.');return workspaceApi.setService(p.id,p.projectId,{id:p.templateId,revision:p.templateRevision},{state:p.state,start_on:p.startOn},p.expectedRevision,{signal});},
 refresh:({gate})=>reload(epoch,gate),
 getSnapshot:()=>({services:sourceData?.services||[],instances:workspaceInfo().instances,stages:sourceData?.stages||[],tasks:sourceData?.tasks||[]}),
 onBusy:(value,token)=>{if(value){serviceBusyOwner=token;busy=true;}else if(serviceBusyOwner===token){serviceBusyOwner=null;busy=false;}},
 onChange:()=>{
  const next=serviceGuard.getState();
  if(servicePending&&!next.blocked){
   workspaceRequests.delete('service:'+servicePending.projectId+':'+servicePending.templateId);
   if(next.message==='Servicio confirmado.'){
    const view=serviceView[servicePending.projectId]||{};
    if(servicePending.expectedRevision===0){view.addOpen=false;view.draft={};}
    if(view.edits)delete view.edits[servicePending.id];
    serviceView[servicePending.projectId]=view;
   }
  }
  servicePending=next.pending;
  if(!disposed&&state.status==='ready'&&data&&canManageCompany())render();
 }
});

const stableValue=value=>Array.isArray(value)?value.map(stableValue):value&&typeof value==='object'?Object.fromEntries(Object.keys(value).sort().map(key=>[key,stableValue(value[key])])):value;
const equalValue=(a,b)=>JSON.stringify(stableValue(a))===JSON.stringify(stableValue(b));
function requestId(key,input){const prior=workspaceRequests.get(key);if(prior&&!equalValue(prior.input,input))throw Error('Hay una operación pendiente de confirmar. Actualiza y revisa el registro antes de crear otro.');if(prior)return prior.id;const id=crypto.randomUUID();workspaceRequests.set(key,{id,input:structuredClone(input)});return id;}
async function writeWorkspace(operation,confirm,after,requestKey=null){
 if(authChecking||clientPreview||busy||profileSaving||!canManageCompany())return;
 const ticket=epoch,owner=state.user.id,context=companyContextRevision;
 const current=()=>!disposed&&ticket===epoch&&state.status==='ready'&&state.user?.id===owner&&access==='admin'&&adminContextConfirmed&&context===companyContextRevision;
 busy=true;message='Guardando…';render();let acknowledged=false;
 try{const result=await operation();acknowledged=true;if(!current())return;if(await reload(ticket)!==true||!current())return;if(!confirm(result))throw Error('Falta confirmar la lectura guardada.');after?.(result);message='Guardado.';}
 catch(error){if(!acknowledged&&error.confirmedRejection&&requestKey)workspaceRequests.delete(requestKey);if(current())message=acknowledged?'La operación fue recibida, pero falta confirmar todos sus datos. Actualiza y revisa antes de volver a guardar.':error.message||'No se confirmó el guardado. Actualiza antes de reintentar.';}
 finally{busy=false;if(current()&&data){render();focusHeading();}}
}
// Client intake is independent from projects. Only the explicit Assign action
// updates a project; saving or returning to the portal never does so.
function clearClientRegistration(){
 if(clientRegistrationWriteOwner){clientRegistrationWriteOwner=null;busy=false;}
 clientRegistrationFlow=null;
 if(createSelection==='client-register'){createSelection=null;createFlow=null;}
}
function registrationCurrent(flow){return Boolean(flow)&&!disposed&&clientRegistrationFlow===flow&&state.status==='ready'&&state.user?.id===flow.owner&&canManageCompany();}
function registeredClient(flow){return workspaceInfo().clients.find(row=>row.id===flow.clientId&&row.active!==false&&row.status!=='archived')||null;}
function registeredContact(flow){return flow.contactId?workspaceInfo().contacts.find(row=>row.id===flow.contactId&&row.client_id===flow.clientId&&row.active!==false&&row.status!=='archived')||null:null;}
function registrationContactReady(flow){return !flow.contactId||Boolean(registeredContact(flow));}
function contactMatches(row,input,clientId){return Boolean(row)&&row.client_id===clientId&&row.active!==false&&row.status!=='archived'&&row.display_name===input.display_name&&(row.email||'')===input.email&&(row.phone||'')===input.phone&&(row.role_label||'')===input.role_label;}
function clientMatches(row,input){return Boolean(row)&&row.display_name===input.display_name&&row.kind===input.kind&&row.email===input.email&&row.phone===input.phone&&(row.address||'')===input.address;}
function registrationProject(flow){return flow.selectedProject&&sourceData.projects.find(row=>row.id===flow.selectedProject.id&&row.status==='active');}
function registrationAssignmentMatches(project,assignment,clientId){return Boolean(project)&&project.client_id===clientId&&project.contact_id===assignment.input.contact_id&&project.title===assignment.input.title&&project.development_route===assignment.input.development_route&&project.disposition===assignment.input.disposition&&Number.isSafeInteger(project.revision)&&project.revision>assignment.project.revision;}
function reconcileClientRegistration(flow){
 if(!registrationCurrent(flow))return;
 if(flow.request){
  const row=workspaceInfo().clients.find(row=>row.id===flow.request.id);
  if(clientMatches(row,flow.request.input)){flow.clientId=row.id;flow.request=null;flow.phase='saved';flow.uncertain=false;flow.message='Cliente guardado.';}
  else if(row){flow.uncertain=true;flow.message='La referencia del cliente tiene datos distintos. Actualiza y revisa antes de continuar.';}
 }
 if(flow.contactRequest){
  const row=workspaceInfo().contacts.find(contact=>contact.id===flow.contactRequest.id);
  if(contactMatches(row,flow.contactRequest.input,flow.contactRequest.clientId)){flow.contactId=row.id;flow.contactRequest=null;flow.contactDraft={mode:'select',contactClientId:flow.clientId};flow.uncertain=false;flow.message='Contacto guardado y vinculado al cliente.';}
  else if(row){flow.uncertain=true;flow.message='La referencia del contacto tiene datos distintos. Actualiza y revisa antes de continuar.';}
 }
 if(flow.assignment){
  const row=sourceData.projects.find(project=>project.id===flow.assignment.project.id&&project.status==='active');
  if(registrationAssignmentMatches(row,flow.assignment,flow.clientId)){flow.assignedProjectId=row.id;flow.assignment=null;flow.phase='assigned';flow.uncertain=false;}
  else if(!row||row.revision!==flow.assignment.project.revision||row.client_id!==flow.assignment.project.client_id){flow.assignment=null;flow.selectedProject=null;flow.uncertain=false;flow.message='El proyecto cambió. Revisa la selección y vuelve a elegirlo antes de asignar al cliente.';}
 }
}
function openClientRegistration({originKey=null,initialDraft=null}={}){
 if(authChecking||clientPreview||busy||profileSaving||projectCreatePending||!canManageCompany()||globalSection==='overview')return;
 if(!clientRegistrationFlow||clientRegistrationFlow.owner!==state.user.id){
  const draft=initialDraft||drafts.get(originKey+':picker')?.client||{};
  clientRegistrationFlow={owner:state.user.id,origin:{company:companyKey,contextRevision:companyContextRevision,projectContextId,projectId,serviceId,adminSection,globalSection,adminHomeView,adminHomeTab,sharedOverviewTab,projectCreateOpen,processEditProject,createSelection,createFlow,pendingCompanyKey,pendingProjectSection},originKey,originProjectId:projectContextId,phase:'form',draft:structuredClone(draft),clientId:null,contactId:null,contactDraft:{},request:null,contactRequest:null,assignment:null,selectedProject:null,uncertain:false,message:''};
 }
 shell?.closeCreate(false);shell?.closeAccount(false);accountView=null;closeWorkspace();workspaceOpen=false;closeSignatureWizard();signatureInitialDraft=null;
 projectCreateOpen=false;createSelection='client-register';createFlow='client';pendingCreateTarget=null;globalSection='projects';message='';render();focusHeading();
}
function returnFromClientRegistration(flow,{cancel=false}={}){
 if(authChecking||busy||profileSaving||!registrationCurrent(flow)||flow.uncertain||flow.request||flow.contactRequest||flow.assignment||flow.contactDraft?.mode==='new_contact')return;
 const origin=flow.origin,originProjectId=flow.originProjectId,directoryClientId=flow.clientId,directoryTab=flow.contactsOnly?'contacts':'details';
 clearClientRegistration();pendingCompanyKey=null;pendingProjectSection=null;projectCreateOpen=false;processEditProject=false;
 if(origin.globalSection==='clients'){openClientsDirectory(directoryClientId?{clientId:directoryClientId,tab:directoryTab}:{});return;}
 if(cancel&&origin.company===companyKey&&origin.contextRevision===companyContextRevision){
  ({projectContextId,projectId,serviceId,adminSection,globalSection,adminHomeView,adminHomeTab,sharedOverviewTab,projectCreateOpen,processEditProject,createSelection,createFlow,pendingCompanyKey,pendingProjectSection}=origin);
  data=projectWorkspaceSnapshot(sourceData,companyKey);message='';render();focusHeading();return;
 }
 if(originProjectId&&sourceData.projects.some(project=>project.id===originProjectId&&project.status==='active')){openAdminProject(originProjectId);return;}
 projectPicker({home:true});
}
async function registrationWrite(flow,operation){
 if(authChecking||busy||profileSaving||!registrationCurrent(flow))return;
 const write={flow,owner:flow.owner,ticket:epoch};clientRegistrationWriteOwner=write;busy=true;flow.message='Guardando y confirmando…';render();
 const current=()=>clientRegistrationWriteOwner===write&&write.ticket===epoch&&registrationCurrent(flow);
 let acknowledged=false;
 try{
  await operation();acknowledged=true;
  if(clientRegistrationFlow===flow){flow.uncertain=Boolean(flow.request||flow.contactRequest||flow.assignment);flow.message='Guardado recibido. Confirmando los datos…';}
  if(!current())return;
  const loaded=await reload(write.ticket);if(!current())return;
  if(loaded!==true){flow.uncertain=Boolean(flow.request||flow.contactRequest||flow.assignment);flow.message='El servidor recibió la operación, pero falta confirmar el resultado. Actualiza la consulta antes de continuar.';return;}
  reconcileClientRegistration(flow);
  if(flow.request||flow.contactRequest||flow.assignment){flow.uncertain=true;flow.message='El guardado fue recibido, pero falta confirmar sus datos. Actualiza la consulta antes de continuar.';}
 }catch(error){
  if(!current())return;
  if(error.denied){settingsAccessDenied();return;}
  // A definite rejection did not perform this attempt. An earlier attempt may
  // still need UUID/CAS reconciliation, so retain its frozen request if unsure.
  if(error.confirmedRejection&&!acknowledged&&!flow.uncertain){
   if(flow.request)flow.request=null;
   if(flow.contactRequest)flow.contactRequest=null;
   if(flow.assignment){flow.assignment=null;flow.selectedProject=null;}
   flow.message=error.message||'Revisa los datos antes de guardar.';
  }else{flow.uncertain=true;flow.message='No se pudo confirmar el resultado. Los datos se conservaron para actualizar o reintentar el mismo guardado.';}
 }finally{
  if(clientRegistrationWriteOwner===write){clientRegistrationWriteOwner=null;busy=false;if(registrationCurrent(flow)&&data){render();focusHeading();}}
 }
}
async function saveRegisteredClient(input){
 const flow=clientRegistrationFlow;if(authChecking||busy||profileSaving||!registrationCurrent(flow)||flow.phase!=='form'||flow.uncertain||flow.request)return;
 const values={display_name:String(input.display_name||'').trim(),kind:input.kind,email:String(input.email||'').trim(),phone:String(input.phone||'').trim(),address:String(input.address||'').trim()};
 flow.draft={...flow.draft,...values};flow.request={id:crypto.randomUUID(),input:Object.freeze({...values})};
 const request=flow.request;await registrationWrite(flow,()=>workspaceApi.createClient(request.id,request.input));
}
async function saveRegisteredContact(flow,input){
 if(authChecking||busy||profileSaving||!registrationCurrent(flow)||flow.phase!=='saved'||flow.uncertain||flow.request||flow.contactRequest||!registeredClient(flow))return;
 const values={display_name:String(input.display_name||'').trim(),email:String(input.email||'').trim(),phone:String(input.phone||'').trim(),role_label:String(input.role_label||'').trim()};
 flow.contactRequest={id:crypto.randomUUID(),clientId:flow.clientId,input:Object.freeze({...values})};
 const request=flow.contactRequest;await registrationWrite(flow,()=>workspaceApi.createContact(request.id,request.clientId,request.input));
}
function selectRegisteredContact(flow,id){
 if(authChecking||busy||profileSaving||!registrationCurrent(flow)||flow.phase!=='saved'||flow.uncertain||flow.contactRequest)return;
 if(id!==null&&!workspaceInfo().contacts.some(row=>row.id===id&&row.client_id===flow.clientId&&row.active!==false&&row.status!=='archived'))return;
 flow.contactId=id;flow.message='';render();
}
async function refreshClientRegistration(flow){
 if(authChecking||busy||profileSaving||!registrationCurrent(flow))return;
 const write={flow,owner:flow.owner,ticket:epoch};clientRegistrationWriteOwner=write;busy=true;flow.uncertain=Boolean(flow.request||flow.contactRequest||flow.assignment)||flow.uncertain;flow.message='Actualizando la consulta…';render();
 try{
  const loaded=await reload(write.ticket);
  if(clientRegistrationWriteOwner!==write||write.ticket!==epoch||!registrationCurrent(flow))return;
  if(loaded!==true){flow.uncertain=Boolean(flow.request||flow.contactRequest||flow.assignment);flow.message='No se pudo actualizar la consulta. Los datos del guardado pendiente se conservaron.';return;}
  reconcileClientRegistration(flow);
  if(flow.request||flow.contactRequest||flow.assignment){flow.uncertain=true;flow.message='El guardado sigue sin confirmarse. Puedes reintentar explícitamente la misma operación.';}
  else if(flow.phase!=='assigned')flow.message='Consulta actualizada.';
 }finally{if(clientRegistrationWriteOwner===write){clientRegistrationWriteOwner=null;busy=false;if(registrationCurrent(flow)&&data){render();focusHeading();}}}
}
function selectRegistrationProject(flow,id){
 if(authChecking||busy||profileSaving||!registrationCurrent(flow)||flow.phase!=='projects'||flow.uncertain||!registeredClient(flow))return;
 const row=sourceData.projects.find(project=>project.id===id&&project.status==='active');
 if(!row||!(row.client_id===null||row.client_id===flow.clientId)||!Number.isSafeInteger(row.revision))return;
 flow.selectedProject=Object.freeze({...row});flow.message='';
}
async function assignRegisteredClient(flow,id){
 if(authChecking||busy||profileSaving||!registrationCurrent(flow)||flow.phase!=='projects'||flow.uncertain||!registeredClient(flow)||flow.selectedProject?.id!==id)return;
 const project=registrationProject(flow),captured=flow.selectedProject;
 if(!project||project.revision!==captured.revision||project.client_id!==captured.client_id||!(project.client_id===null||project.client_id===flow.clientId)){
  flow.selectedProject=null;flow.message='El proyecto cambió. Actualiza y vuelve a elegirlo antes de asignar al cliente.';render();return;
 }
 if(!registrationContactReady(flow)){flow.message='El contacto seleccionado ya no está disponible. Actualiza y revisa el cliente antes de asignarlo.';render();return;}
 const contactId=flow.contactId??(project.client_id===flow.clientId?project.contact_id:null);
 if(project.client_id===flow.clientId&&project.contact_id===contactId){flow.assignedProjectId=project.id;flow.phase='assigned';render();return;}
 if(project.client_id===flow.clientId&&project.contact_id!==null){flow.message='Este proyecto ya tiene un contacto asignado. Revísalo en el proyecto antes de sustituirlo.';render();return;}
 flow.assignment={project:captured,input:Object.freeze({title:captured.title,development_route:captured.development_route||null,disposition:captured.disposition||'undecided',client_id:flow.clientId,contact_id:contactId})};
 const assignment=flow.assignment;
 await registrationWrite(flow,()=>api.updateProject(assignment.project,assignment.input));
}
async function retryClientRegistration(flow){
 if(authChecking||busy||profileSaving||!registrationCurrent(flow)||!flow.uncertain)return;
 // Retain the original UUID/payload or captured project revision. No automatic
 // retry and no rebasing of an unconfirmed assignment to a newer project.
 if(flow.request){const request=flow.request;return registrationWrite(flow,()=>workspaceApi.createClient(request.id,request.input));}
 if(flow.contactRequest){const request=flow.contactRequest;return registrationWrite(flow,()=>workspaceApi.createContact(request.id,request.clientId,request.input));}
 if(flow.assignment){const assignment=flow.assignment;return registrationWrite(flow,()=>api.updateProject(assignment.project,assignment.input));}
 return refreshClientRegistration(flow);
}
function createProjectForRegisteredClient(flow){
 if(authChecking||busy||profileSaving||!registrationCurrent(flow)||flow.uncertain||!registeredClient(flow))return;
 if(!registrationContactReady(flow)){flow.message='El contacto seleccionado ya no está disponible. Actualiza antes de crear el proyecto.';render();return;}
 const id=flow.clientId,contactId=flow.contactId;clearClientRegistration();pendingCompanyKey=null;pendingProjectSection=null;beginCreate('project');
 if(!projectCreateOpen)return;
 const base=drafts.get('project:new')||{};drafts.set('project:new',{...base,values:{...base.values,client_id:id,contact_id:contactId},step:'project',open:true});drafts.set('project:new:picker',{query:'',mode:'select'});render();focusHeading();
}
function renderClientRegistrationView(){
 const flow=clientRegistrationFlow;
 if(!flow||!registrationCurrent(flow)){clearClientRegistration();render();return;}
 reconcileClientRegistration(flow);
 if(flow.phase==='assigned'&&!busy){const id=flow.assignedProjectId;clearClientRegistration();pendingCompanyKey=null;pendingProjectSection=null;openAdminProject(id);return;}
 const phase=flow.phase==='assigned'?'projects':flow.phase;
 root.replaceChildren(renderClientRegistration({document:root.ownerDocument,phase,contactsOnly:flow.contactsOnly===true,client:registeredClient(flow),contacts:workspaceInfo().contacts,contactId:flow.contactId,contactDraft:flow.contactDraft,projects:sourceData.projects,draft:flow.draft,selectedProjectId:flow.selectedProject?.id||null,busy:authChecking||busy||profileSaving,uncertain:flow.uncertain,message:flow.message,originProjectId:flow.originProjectId,
  onDraft:value=>{if(registrationCurrent(flow)&&!busy&&!profileSaving&&!flow.uncertain)flow.draft=structuredClone(value);},
  onContactDraft:value=>{if(registrationCurrent(flow)&&!busy&&!profileSaving&&!flow.uncertain){const changedMode=flow.contactDraft?.mode!==value.mode;flow.contactDraft=structuredClone(value);if(changedMode)render();}},
  onContactChange:id=>selectRegisteredContact(flow,id),onCreateContact:input=>saveRegisteredContact(flow,input),
  onSave:input=>saveRegisteredClient(input),onCancel:()=>returnFromClientRegistration(flow,{cancel:true}),
  onNow:()=>{if(!authChecking&&!busy&&!profileSaving&&registrationCurrent(flow)&&!flow.uncertain&&!flow.contactRequest&&flow.contactDraft?.mode!=='new_contact'&&registeredClient(flow)&&registrationContactReady(flow)){flow.phase='projects';flow.selectedProject=null;flow.message='';render();focusHeading();}},
  onLater:()=>returnFromClientRegistration(flow),onProjectSelect:id=>selectRegistrationProject(flow,id),onAssign:id=>assignRegisteredClient(flow,id),onCreateProject:()=>createProjectForRegisteredClient(flow),onRefresh:()=>refreshClientRegistration(flow),onRetry:()=>retryClientRegistration(flow)
 }));
}

function pickerOptions(key){return {
 clients:workspaceInfo().clients,contacts:workspaceInfo().contacts,clientDraft:drafts.get(key+':picker')||{},
 onClientDraft:value=>{if(!busy)drafts.set(key+':picker',structuredClone(value));},
 onStartCreateClient:()=>openClientRegistration({originKey:key}),
 onCreateClient:input=>{if(busy)return;openClientRegistration({originKey:key,initialDraft:input});return saveRegisteredClient(input);},
 onCreateContact:(clientId,input)=>{if(busy)return;let id;const requestKey=key+':new-contact:'+clientId;try{id=requestId(requestKey,input);}catch(error){message=error.message;render();return;}void writeWorkspace(()=>workspaceApi.createContact(id,clientId,input),row=>workspaceInfo().contacts.some(x=>x.id===row.id&&x.client_id===clientId&&x.display_name===row.display_name&&x.email===row.email&&x.phone===row.phone),row=>{const base=drafts.get(key)||{};drafts.set(key,{...base,values:{...base.values,client_id:clientId,contact_id:row.id}});drafts.set(key+':picker',{query:'',mode:'select'});workspaceRequests.delete(requestKey);},requestKey);}
 };}
const catalogCompanies=()=>visibleCatalogCompanies(accountCompanies());
function catalogTemplates(){return workspaceInfo().templates.filter(t=>t.firm_key===catalogFirmKey);}
function setCatalogFirm(key){
 if(authChecking||busy||profileSaving||!canManageCompany()||!catalogCompanies().some(c=>c.key===key))return;
 catalogSelections.set(catalogFirmKey,catalogSelectedId);catalogFirmKey=key;catalogSelectedId=null;catalogMode='browse';message='';render();root.querySelector('[data-settings-company="'+key+'"]')?.focus();
}
function openCatalog(id=null,returnTo='company'){
 if(authChecking||busy||profileSaving||!canManageCompany())return;
 const template=id?workspaceInfo().templates.find(t=>t.id===id):null,companies=catalogCompanies();
 const preferred=template?.firm_key||(returnTo==='project'&&companyKey!=='portfolio'?companyKey:accountCompanyKey)||catalogFirmKey;
 catalogFirmKey=companies.some(c=>c.key===preferred)?preferred:companies[0]?.key||null;
 catalogSelectedId=template?.firm_key===catalogFirmKey?template.id:null;
 catalogMode=catalogSelectedId?'edit':'browse';
 catalogReturn=returnTo;accountView='catalog';message='';render();focusHeading();
}
function renderCatalog(slot){
 const companies=catalogCompanies();
 if(!companies.some(c=>c.key===catalogFirmKey)){catalogFirmKey=companies[0]?.key||null;catalogSelectedId=null;catalogMode='browse';}
 const templates=catalogTemplates();
 if(catalogMode==='edit'&&!templates.some(t=>t.id===catalogSelectedId)||catalogMode==='new'&&!catalogDrafts.has('new:'+catalogFirmKey)){catalogSelectedId=null;catalogMode='browse';}
 if(catalogMode==='browse')catalogSelectedId=null;
 const firm=catalogFirmKey,mode=catalogMode,selection=catalogSelectedId,owner=state.user?.id,ticket=epoch;
 const key=mode==='edit'?selection:mode==='new'?'new:'+firm:null;
 const current=()=>state.user?.id===owner&&epoch===ticket&&canManageCompany()&&accountView==='catalog'&&catalogFirmKey===firm&&catalogMode===mode&&catalogSelectedId===selection;
 const available=()=>current()&&!busy&&!profileSaving;
 const browse=()=>{if(!available())return;catalogSelectedId=null;catalogMode='browse';message='';render();focusHeading();};
 const discard=()=>{if(!available()||!key||workspaceRequests.has('template:'+key))return;catalogDrafts.delete(key);if(mode==='new'){catalogSelectedId=null;catalogMode='browse';}message='Borrador descartado.';render();focusHeading();};
 const folders=renderSettingsCompanyFolders({document:root.ownerDocument,companies,selectedKey:firm,busy:authChecking||busy||profileSaving,onSelect:setCatalogFirm});
 const editor=renderCatalogSettings({document:root.ownerDocument,templates,assigneeOptions:workspaceInfo().assignee_options||[],firmKey:firm,mode,selectedId:selection,draft:key?catalogDrafts.get(key)||null:null,busy:authChecking||busy||profileSaving,message,
 onSelect:id=>{if(!available()||!templates.some(t=>t.id===id))return;catalogSelectedId=id;catalogMode='edit';catalogSelections.set(firm,id);message='';render();focusHeading();},
 onDraft:key?value=>{if(available()&&value.firm_key===firm&&(mode==='edit'?value.id===selection:value.id===null))catalogDrafts.set(key,structuredClone(value));}:undefined,
 onNew:()=>{if(!available()||!firm)return;catalogSelectedId=null;catalogMode='new';catalogSelections.set(firm,null);if(!catalogDrafts.has('new:'+firm))catalogDrafts.set('new:'+firm,{id:null,firm_key:firm,code:'',title:'',duration_days:null,revision:0,active:true,published:false,stages:[]});message='';render();focusHeading();},
 onBrowse:browse,onDiscard:key&&!workspaceRequests.has('template:'+key)?discard:undefined,
 onClose:()=>{if(!available())return;catalogSelectedId=null;catalogMode='browse';accountView=catalogReturn==='project'?null:'company';message='';render();focusHeading();},
 onSave:key?input=>{if(!available()||input.firm_key!==firm||(mode==='edit'?input.id!==selection||!templates.some(t=>t.id===input.id):input.id!==null||input.revision!==0))return;
 let id;const requestKey='template:'+key;try{id=input.id||requestId(requestKey,input);}catch(error){message=error.message;render();return;}
 void writeWorkspace(()=>workspaceApi.saveTemplate(id,input.revision||0,input),row=>workspaceInfo().templates.some(x=>x.id===row.id&&x.firm_key===row.firm_key&&x.revision===row.revision&&equalValue(x.stages,row.stages)&&x.title===row.title&&x.duration_days===row.duration_days&&x.published===row.published),row=>{catalogDrafts.delete(key);catalogSelectedId=row.id;catalogMode='edit';catalogSelections.set(firm,row.id);workspaceRequests.delete(requestKey);},requestKey);}:undefined
 });
 slot.replaceChildren(el('div',{class:'unara-catalog-panel'},folders,editor));
}
function assignProjectClient(project){
 if(authChecking||busy||profileSaving||projectCreatePending||!canManageCompany()||selectedProject()?.id!==project.id)return;
 const current=sourceData.projects.find(p=>p.id===project.id&&p.status==='active');if(!current)return;
 const key='project:'+current.id+':edit:picker';drafts.set(key,{...(drafts.get(key)||{}),mode:'select'});editProject(current);
 queueMicrotask(()=>{if(state.status==='ready'&&canManageCompany()&&!busy&&!profileSaving&&projectId===current.id&&adminSection==='settings'&&drafts.get(key)?.mode==='select')root.querySelector('.unara-client-picker .cp-search input[type="search"]')?.focus();});
}
function addProjectClient(project){
 if(authChecking||busy||profileSaving||projectCreatePending||!canManageCompany()||selectedProject()?.id!==project.id)return;
 const current=sourceData.projects.find(p=>p.id===project.id&&p.status==='active');if(!current||current.client_id)return;
 openClientRegistration({originKey:'project:'+current.id+':edit'});
}
function editProject(project){if(authChecking||busy||profileSaving||!canManageCompany())return;setProjectContext(project.id);projectId=project.id;adminSection='settings';processEditProject=true;message='';render();focusHeading();}
function serviceConfirmed(dto){
 const service=sourceData.services.find(s=>s.id===dto.service.id),instance=workspaceInfo().instances.find(x=>x.service_id===dto.service.id);
 if(!service||!instance||service.project_id!==dto.service.project_id||service.revision!==dto.service.revision||service.active!==dto.service.active||instance.state!==dto.instance.state||instance.template_revision!==dto.instance.template_revision)return false;
 if(instance.state==='active'){
  if(!instance.materialized)return false;
  for(const spec of instance.snapshot.stages){const matched=sourceData.stages.filter(s=>s.service_id===service.id&&s.template_key===spec.key);if(matched.length!==1)return false;for(const task of spec.tasks){if(sourceData.tasks.filter(t=>t.stage_id===matched[0].id&&t.template_key===task.key).length!==1)return false;}}
 }
 return true;
}
function renderServices(project){
 serviceGuard.restore();const serviceState=serviceGuard.getState();servicePending=serviceState.pending;
 const info=workspaceInfo(),view=serviceView[project.id]||{};
 root.replaceChildren(renderProjectServices({document:root.ownerDocument,project,templates:info.templates,instances:info.instances,services:sourceData.services,stages:sourceData.stages,tasks:sourceData.tasks,view,busy:authChecking||busy||profileSaving||serviceState.blocked,message:serviceState.message||message,
 onViewChange:value=>{if(!busy)serviceView[project.id]=value;},onEditProject:()=>editProject(project),onCatalog:id=>openCatalog(id,'project'),onTasks:id=>{projectTaskView[project.id]={...(projectTaskView[project.id]||{}),service:id};adminGo('processes',id);},
 onAdd:(template,input)=>{if(busy||serviceGuard.getState().blocked)return;const key='service:'+project.id+':'+template.id;let id;try{id=requestId(key,{template_id:template.id,...input});}catch(error){message=error.message;render();return;}serviceGuard.start({id,projectId:project.id,template,selection:input,expectedRevision:0});},
 onUpdate:(service,template,input)=>{if(busy||serviceGuard.getState().blocked)return;serviceGuard.start({id:service.id,projectId:project.id,template,selection:input,expectedRevision:service.revision});}
 }));
 if(serviceState.blocked){const query=button('Consultar resultado',()=>{void serviceGuard.query();},true);query.disabled=authChecking||busy||profileSaving||!serviceState.pending;root.append(el('section',{class:'card'},notice(serviceState.message||'Hay un servicio pendiente de confirmar.'),query));}
}
function renderTasks(project){
 const current=projectTaskView[project.id]||{};if(pendingCreateTarget?.startsWith('stage:')){current.addOpen=true;current.newTask={...current.newTask,stage_id:pendingCreateTarget.split(':')[1]};pendingCreateTarget=null;projectTaskView[project.id]=current;}
 root.replaceChildren(renderProjectTasks({document:root.ownerDocument,project,services:sourceData.services,stages:sourceData.stages,tasks:sourceData.tasks,assigneeOptions:workspaceInfo().assignee_options||[],clientAssignable:project.status==='active'&&workspaceInfo().clients.some(c=>c.id===project.client_id&&c.active!==false&&c.status!=='archived'),view:current,busy,nowDate:today(),onViewChange:value=>{if(!busy)projectTaskView[project.id]=value;},onServices:()=>adminGo('services'),
 onSave:(task,input)=>{if(busy)return;void writeWorkspace(()=>api.updateTaskWithDetails(task,input),row=>sourceData.tasks.some(t=>t.id===row.id&&t.revision===row.revision&&t.status===row.status&&t.title===row.title&&t.starts_on===row.starts_on&&t.due_on===row.due_on&&t.assignee_label===row.assignee_label&&row.assignee_label===(input.assignee_label||null)),()=>{delete projectTaskView[project.id]?.drafts?.[task.id];});},
 onAdd:input=>{if(busy)return;const key='task:'+project.id+':'+input.stage_id;let id;try{id=requestId(key,input);}catch(error){message=error.message;render();return;}const stage=sourceData.stages.find(s=>s.id===input.stage_id);if(!stage)return;void writeWorkspace(()=>api.createTask({...input,id,position:sourceData.tasks.filter(t=>t.stage_id===stage.id).length+1}),row=>sourceData.tasks.some(t=>t.id===row.id&&t.stage_id===stage.id&&t.title===row.title&&t.assignee_label===row.assignee_label&&row.assignee_label===(input.assignee_label||null)),()=>{projectTaskView[project.id]={...(projectTaskView[project.id]||{}),addOpen:false,newTask:{}};workspaceRequests.delete(key);},key);}
 }));if(message)root.prepend(notice(message,message!=='Guardado.'&&message!=='Guardando…'));
}
function renderProjectNotes(project,target=root){
 const key='notes:'+project.id,section=el('section',{class:'unara-project-notes'},el('h2',{text:'Notas'}),el('p',{class:'ps-muted',text:'Notas internas del equipo para este proyecto.'}));
 if(message)section.append(notice(message));
 const draft=drafts.get(key)||'',form=el('form',{}),text=el('textarea',{'aria-label':'Nueva nota interna',maxLength:10000,value:draft,disabled:busy});text.addEventListener('input',()=>drafts.set(key,text.value));form.append(text,el('button',{type:'submit',class:'ps-primary',text:'Agregar nota',disabled:busy}));
 form.onsubmit=event=>{event.preventDefault();if(authChecking||busy||!text.value.trim())return;const body=text.value.trim();let id;try{id=requestId(key,body);}catch(error){message=error.message;render();return;}void writeWorkspace(()=>workspaceApi.createNote(id,project.id,body),row=>workspaceInfo().notes.some(n=>n.id===row.id&&n.body===body&&n.project_id===project.id),()=>{drafts.delete(key);workspaceRequests.delete(key);},key);};section.append(form);
 const notes=workspaceInfo().notes.filter(n=>n.project_id===project.id).sort((a,b)=>b.created_at.localeCompare(a.created_at));for(const note of notes)section.append(el('article',{},el('p',{text:note.body}),el('small',{text:new Intl.DateTimeFormat('es-MX',{dateStyle:'medium',timeStyle:'short',timeZone:'America/Mexico_City'}).format(new Date(note.created_at))})));if(!notes.length)section.append(el('p',{class:'ps-muted',text:'Todavía no hay notas en este proyecto.'}));target.replaceChildren(section);
}

// Session checks keep neutral portal chrome. They never imply access or expose data.
function renderPortalLoading(copy='Actualizando la sesión…'){
 if(!shell)ensureShell();
 shell.setState({busy:true,admin:false,staff:false,title:'UNARA',contextCompany:null,visionBrand:false,userEmail:'',userFirstName:'',userLastName:'',userPhotoUrl:'',canManageCompany:false,canNavigateCompanies:false,clientPreviewAvailable:false,clientPreviewActive:false});
 shell.setCompanyNavigation(false,true);shell.setContextNavigation(false,true);
 root=shell.content;root.setAttribute('data-access','loading');root.removeAttribute('data-company');root.removeAttribute('data-project-context');
 root.replaceChildren(el('section',{class:'unara-session-loading',role:'status','aria-live':'polite'},el('span',{class:'unara-session-indicator','aria-hidden':'true'}),el('h2',{text:'Cargando tu portal'}),el('p',{text:copy})));
}
function renderAuth(){
 if(state.status==='loading'){renderPortalLoading();return;}
 root=outerRoot;
 root.replaceChildren();const card=el('section',{class:'card auth'},el('h1',{text:'Acceso UNARA'}));root.append(card);
 if(state.message)card.append(notice(state.message,state.status==='error'));
 if(state.status==='needs_mfa'){
   card.append(el('p',{text:'Confirma el segundo factor de tu cuenta.'}));
   if(!state.factors.length){card.append(el('p',{class:'muted',text:'Si recibiste tu primera invitación, completa tu alta. Si Admin restableció tu 2FA, recupera tu autenticador.'}),button('Completar mi alta',()=>{if(state.status==='needs_mfa'&&!state.factors.length)root.ownerDocument.defaultView.location.assign('./activate.html');}),button('Recuperar mi autenticador',()=>{if(state.status==='needs_mfa'&&!state.factors.length)root.ownerDocument.defaultView.location.assign('./mfa-setup.html');},true));}
   if(state.factors.length){const f=el('form',{},field('Autenticador','factor','text',state.factors.map(x=>[x.id,x.friendly_name])),field('Código de seis dígitos','code'),el('button',{text:'Verificar',type:'submit'}));f.elements.code.inputMode='numeric';f.elements.code.autocomplete='one-time-code';f.onsubmit=e=>{e.preventDefault();void auth.verify(f.elements.factor.value,f.elements.code.value);f.elements.code.value='';};card.append(f);}
   card.append(button('Cerrar sesión',()=>auth.signOut(),true));return;
 }
 const f=el('form',{},field('Correo','email','email'),field('Contraseña','password','password'),el('button',{text:'Entrar',type:'submit'}));
 f.elements.email.required=true;f.elements.email.autocomplete='username';f.elements.password.required=true;f.elements.password.autocomplete='current-password';
 f.onsubmit=e=>{e.preventDefault();const email=f.elements.email.value,password=f.elements.password.value;f.elements.password.value='';void auth.signIn(email,password);};card.append(f);
}
async function reload(ticket=epoch,gate=()=>true){
 const requestedOwner=state.user?.id;if(!gate()||!await waitForAuthContinuity(ticket,requestedOwner)||!gate())return false;
 const isCurrent=readLifecycle.begin(()=>gate()&&ticket===epoch&&state.status==='ready'),userId=state.user?.id,priorAccess=access;
 try{
  const freshAccess=await teamV2Api.self(userId,isCurrent);if(!isCurrent()||!await waitForAuthContinuity(ticket,userId)||!isCurrent())return false;
  if(['scoped','no_access'].includes(freshAccess.kind)){
   closeClientPortalWindows();clearClientRegistration();clearSettingsPanel();settingsDrafts.clear();clearAccountPhoto();clearOverviewRead();clearVisionHome();clearProjectGallery();clearClientPreview();closeSignatureWizard();signatureInitialDraft=null;closeWorkspace();workspaceOpen=false;disposeCompanyNavigation();
   drafts.clear();companyDrafts.clear();recentDocuments.clear();processDrafts.clear();catalogDrafts.clear();catalogSelections.clear();workspaceRequests.clear();
   adminContextConfirmed=false;staffContextConfirmed=false;sourceData=null;data=null;projectContextId=null;projectId=null;serviceId=null;pendingCompanyKey=null;pendingProjectSection=null;companyKey='portfolio';accountView=null;accountOwnerId=null;
   access=freshAccess.kind;selfAccessSnapshot=freshAccess;disposeShell();root=outerRoot;
   teamV2Portal.adopt(freshAccess);if(freshAccess.kind==='scoped')void teamV2Portal.load();render();return true;
  }
  teamV2Portal.reset();selfAccessSnapshot=freshAccess;
  const isAdmin=await api.isAdmin(userId);if(!isCurrent()||!await waitForAuthContinuity(ticket,userId)||!isCurrent())return false;
  if((freshAccess.kind==='super_admin')!==(isAdmin===true))throw Error('No se confirmó el alcance del portal.');let result,kind;
  if(isAdmin===true){const[core,sharing,workspace]=await Promise.all([api.load(),clientAdmin.load(),workspaceApi.load()]);if(!isCurrent()||!await waitForAuthContinuity(ticket,userId)||!isCurrent())return false;result={...core,sharing,workspace};kind='admin';}
  else if(isAdmin===false){
   closeClientPortalWindows();clearClientRegistration();
   clearSettingsPanel();settingsDrafts.clear();adminContextConfirmed=false;staffContextConfirmed=false;access=null;clearOverviewRead();clearVisionHome();clearProjectGallery();clearClientPreview();closeSignatureWizard();signatureInitialDraft=null;closeWorkspace();workspaceOpen=false;disposeCompanyNavigation();
   if(priorAccess==='admin'){drafts.clear();companyDrafts.clear();recentDocuments.clear();processDrafts.clear();catalogDrafts.clear();catalogSelections.clear();workspaceRequests.clear();}
   sourceData=null;data=null;ensureShell();root.replaceChildren(notice('Confirmando el acceso del portal…'));
   const eligible=await overviewApi.resolveAccess(userId,isCurrent);if(!isCurrent()||!await waitForAuthContinuity(ticket,userId)||!isCurrent())return false;if(eligible===true&&freshAccess.kind==='legacy_overview'){result=await overviewApi.load(isCurrent);kind='staff';}else if(eligible===false&&freshAccess.kind==='client'){result=await clientRead.load(userId);kind='client';}else throw Error('No se confirmó el acceso del portal.');}
  else throw Error('No se confirmó el acceso del portal.');
  if(!isCurrent()||!await waitForAuthContinuity(ticket,userId)||!isCurrent())return false;
  if(kind!=='admin'){
   if(accountView&&settingsAdminViews.has(accountView)){clearSettingsPanel();settingsDrafts.clear();accountView=null;}
   clearVisionHome();clearProjectGallery();clearClientPreview();closeSignatureWizard();signatureInitialDraft=null;
   drafts.clear();companyDrafts.clear();recentDocuments.clear();processDrafts.clear();catalogDrafts.clear();catalogSelections.clear();workspaceRequests.clear();serviceView={};projectTaskView={};documentsView=defaultFilesView();
   createSelection=null;createTaskProjectId=null;pendingCreateTarget=null;requestTaskId=null;createFlow=null;projectCreateOpen=false;projectCreatePending=null;workspaceOpen=false;closeWorkspace();adminTaskView={firm:'all',due:'all'};adminHomeTab='overview';sharedOverviewTab='summary';workspaceInitialFilters={};
  }
  if(priorAccess!==kind)disposeCompanyNavigation();access=kind;adminContextConfirmed=kind==='admin';staffContextConfirmed=kind==='staff';sourceData=result;
  if(kind==='client'){globalSection='projects';projectId=null;serviceId=null;projectContextId=null;pendingCompanyKey=null;pendingProjectSection=null;companyKey='portfolio';disposeCompanyNavigation();companyDrafts.clear();}
  else if(projectContextId&&!result.projects.some(p=>p.id===projectContextId&&(kind==='staff'||p.status==='active'))){projectContextId=null;pendingCompanyKey=null;pendingProjectSection=null;companyKey='portfolio';projectId=null;serviceId=null;globalSection='projects';adminHomeView='projects';disposeCompanyNavigation();}
  if(!projectContextId&&companyKey!=='portfolio'){companyKey='portfolio';disposeCompanyNavigation();}
  data=kind==='admin'?projectWorkspaceSnapshot(result,companyKey):result;
  if(!data.projects.some(p=>p.id===projectId)){projectId=null;serviceId=null;}
  if(gallerySession)resetProjectGalleryData();if(visionSession)resetVisionData();clearOverviewRead();
  if(kind==='staff'){globalSection=projectContextId?'overview':'projects';projectId=null;serviceId=null;adminHomeView='projects';}
  render();return true;
 }catch{if(await waitForAuthContinuity(ticket,userId)&&isCurrent()){clearAccountPhoto();clearOverviewRead();clearVisionHome();clearProjectGallery();clearClientPreview();data=null;sourceData=null;adminContextConfirmed=false;staffContextConfirmed=false;disposeCompanyNavigation();ensureShell();shell.setState({busy:false});root.replaceChildren(el('section',{class:'card'},el('h1',{text:'No se pudo consultar el entorno'}),notice('No se pudo confirmar el acceso o la lectura. Actualiza para volver a consultar.',true),button('Reintentar consulta',()=>reload()),button('Cerrar sesión',()=>auth.signOut(),true)));}return false;}
}
async function save(operation){if(authChecking||clientPreview||busy||state.status!=='ready'||access!=='admin')return;const ticket=epoch;busy=true;message='Guardando…';render();return saveAndRefresh({write:()=>operation(()=>ticket===epoch&&state.status==='ready'&&access==='admin'),refresh:()=>reload(ticket),isCurrent:()=>ticket===epoch&&state.status==='ready',onSaved:()=>{message='Guardado.';render();},onError:e=>{message=e.message||'No se pudo confirmar el guardado.';render();},onFinally:()=>{busy=false;if(state.status==='ready'&&data)render();}});}
function addForm(key,label,fields,action,defaults={},context={}){
 const stored=drafts.get(key),values=stored?.values||defaults,base=stored?.context||context;
 const reveal=pendingCreateTarget===key;
 const details=el('details',{open:stored?.open||reveal||false},el('summary',{text:label}));
 if(reveal)pendingCreateTarget=null;
 const form=el('form',{class:'grid'},...fields,el('button',{type:'submit',text:'Guardar',disabled:busy}));
 for(const input of form.elements){if(input.name&&input.type!=='file'&&Object.hasOwn(values,input.name))input.value=values[input.name]??'';input.disabled=busy;}
 const previousFiles=stored?.files||{};
 for(const input of form.elements){if(input.type==='file'&&previousFiles[input.name]){input.required=false;input.after(el('small',{class:'field-help',text:'Archivo seleccionado: '+previousFiles[input.name].name}));}}
 const remember=()=>{const entries=[...new FormData(form)],files={...drafts.get(key)?.files};for(const [name,value] of entries)if(value instanceof Blob&&value.size)files[name]=value;drafts.set(key,{values:Object.fromEntries(entries.filter(([,value])=>!(value instanceof Blob))),files,context:base,open:details.open});};
 form.addEventListener('input',remember);form.addEventListener('change',remember);
 details.addEventListener('toggle',()=>{if(details.isConnected&&!busy)remember();});
 form.onsubmit=e=>{e.preventDefault();if(busy)return;remember();const input=Object.fromEntries(new FormData(form));for(const [name,file]of Object.entries(drafts.get(key)?.files||{}))if(!input[name]?.size)input[name]=file;void save(async isCurrent=>{const result=await action(input,base,isCurrent);drafts.delete(key);return result;});};
 const discard=button('Descartar cambios',()=>{drafts.delete(key);render();},true);discard.disabled=busy;form.append(discard);
 details.append(form);if(reveal)queueMicrotask(()=>{if(details.isConnected)form.querySelector('input')?.focus();});return details;
}
function openProcessSetup(id){
 if(authChecking||busy||profileSaving||!canManageCompany()||!sourceData.projects.some(row=>row.id===id&&row.status==='active'))return;
 setProjectContext(id);if(companyKey!=='portfolio')companyNavigation?.selectCompany('portfolio');
 accountView=null;shell?.closeCreate(false);closeWorkspace();workspaceOpen=false;globalSection='projects';projectId=id;serviceId=null;createSelection=null;projectCreateOpen=false;createFlow=null;adminSection='services';processEditProject=false;message='';render();focusHeading();
}
function renderProcessConfiguration(project){
 if(!canManageCompany())return;
  const key='project:'+project.id+':edit',active=root.ownerDocument.activeElement,previous=root.querySelector('.unara-project-editor'),inside=Boolean(previous?.contains(active));
  const savedFocus=inside?{name:active.name,value:active.value,action:active.getAttribute('data-pe-action'),heading:active.tagName==='H1',start:active.selectionStart,end:active.selectionEnd}:null;
  root.replaceChildren(renderProjectEditor({document:root.ownerDocument,project,values:drafts.get(key)?.values||{},busy:authChecking||busy||profileSaving,message,...pickerOptions(key),
   onDraft:values=>{if(!busy&&!profileSaving&&projectId===project.id)drafts.set(key,{values:{...values},context:drafts.get(key)?.context||{revision:project.revision},open:true});},
   onBack:()=>{if(authChecking||busy||profileSaving)return;processEditProject=false;adminSection='services';message='';render();focusHeading();},
   onDiscard:()=>{if(authChecking||busy||profileSaving)return;drafts.delete(key);message='Cambios descartados.';render();focusHeading();},
   onSubmit:input=>{if(authChecking||busy||profileSaving||!canManageCompany()||projectId!==project.id)return;void writeWorkspace(()=>api.updateProject({...project,revision:drafts.get(key)?.context?.revision||project.revision},input),row=>sourceData.projects.some(p=>p.id===row.id&&p.revision===row.revision&&p.title===input.title&&p.development_route===(input.development_route||null)&&p.disposition===input.disposition&&p.client_id===(input.client_id||null)&&p.contact_id===(input.contact_id||null)),()=>{drafts.delete(key);});}
  }));
  if(savedFocus){let target=savedFocus.name?[...root.querySelectorAll('[name]')].find(node=>node.name===savedFocus.name&&(node.type!=='radio'||node.value===savedFocus.value)):savedFocus.action?root.querySelector('[data-pe-action=\"'+savedFocus.action+'\"]'):savedFocus.heading?root.querySelector('h1'):null;if(target?.disabled)target=root.querySelector('h1');if(target){target.tabIndex=target.tagName==='H1'?-1:target.tabIndex;target.focus();if(target.type==='text'&&Number.isInteger(savedFocus.start))target.setSelectionRange(savedFocus.start,savedFocus.end);}}
}

function saveNewProject(input,intent,existingAttempt=null){
 if(authChecking||busy||state.status!=='ready'||access!=='admin')return;
 const attempt=existingAttempt||{id:crypto.randomUUID(),input:{...input},intent,acknowledged:false};
 projectCreatePending=attempt;
 void save(async isCurrent=>{
  const result=await api.createProject(attempt.input,{id:attempt.id});
  if(!isCurrent())return;
  if(!result||result.id!==attempt.id)throw new Error('No se pudo confirmar el proyecto. Actualiza antes de intentarlo otra vez.');
  attempt.acknowledged=true;
 });
}
function focusHeading(){const heading=root.querySelector('h1,h2');if(heading){heading.tabIndex=-1;heading.focus();}}
const ADMIN_SECTIONS=[['overview','Home'],['services','Servicios'],['processes','Tareas'],['documents','Archivos'],['notes','Notas']];
function adminGo(section,id=serviceId){if(authChecking||clientPreview||busy)return;adminSection=section;serviceId=id;message='';render();focusHeading();}
function openAdminProject(id){
 if(authChecking||busy||profileSaving||!canManageCompany()||!sourceData.projects.some(p=>p.id===id&&p.status==='active'))return;
 const firm=pendingCompanyKey,section=pendingProjectSection;setProjectContext(id);pendingCompanyKey=null;pendingProjectSection=null;
 if(firm){requestProjectCompany(firm);if(section==='documents')openFilesHub();return;}
 if(section==='overview'){openSharedOverview();return;}
 if(section==='documents'){openFilesHub();return;}
 if(companyKey!=='portfolio')companyNavigation?.selectCompany('portfolio');data=projectWorkspaceSnapshot(sourceData,companyKey);
 processEditProject=false;projectCreateOpen=false;projectId=id;serviceId=null;globalSection='projects';adminSection='overview';taskFilter='all';message='';render();focusHeading();
}
function taskService(task){return data.stages.find(s=>s.id===task.stage_id)?.service_id||null;}
function metric(label,value){return el('article',{class:'summary-card'},el('p',{class:'metric-label',text:label}),el('strong',{class:'metric-value',text:String(value)}));}
function serviceCard(s){const p=progress(serviceTasks(data,s.id));const b=el('button',{type:'button',class:'company-card','data-firm':s.firm_key,disabled:busy,onclick:()=>adminGo('processes',s.id)},el('p',{class:'eyebrow',text:FIRMS[s.firm_key]||s.firm_key}),el('h3',{text:s.title}),el('div',{class:'company-meta'},el('span',{text:p.percent===100?'Completado':'En seguimiento'}),el('strong',{text:p.percent===null?'Sin tareas':p.percent+'%'})));return b;}
function openHomeTask(task,scope){
 if(authChecking||busy||profileSaving||state.status!=='ready'||access!=='admin'||!data||!task||!scope)return;
 const current=data.tasks.find(row=>row.id===task.id),stage=current&&data.stages.find(row=>row.id===current.stage_id),service=stage&&data.services.find(row=>row.id===stage.service_id&&row.active===true),project=service&&data.projects.find(row=>row.id===service.project_id&&row.status==='active');
 if(!project||project.id!==scope.projectId||service.id!==scope.serviceId)return;
 setProjectContext(project.id);accountView=null;closeWorkspace();workspaceOpen=false;globalSection='projects';projectId=project.id;serviceId=service.id;adminSection='processes';taskFilter='all';message='';render();focusHeading();
}
function renderAdminOverview(project,services){
 const info=workspaceInfo(),client=info.clients.find(c=>c.id===project.client_id)||null;
 root.replaceChildren(renderProjectHome({document:root.ownerDocument,project,client,contacts:info.contacts.filter(c=>c.client_id===project.client_id).map(c=>({...c,is_primary:c.id===project.contact_id})),otherProjects:sourceData.projects.filter(p=>p.client_id&&p.client_id===project.client_id&&p.id!==project.id),services:sourceData.services,stages:sourceData.stages,tasks:sourceData.tasks,documents:sourceData.sharing.documents,nowDate:today(),busy:authChecking||busy||profileSaving,onAssignClient:()=>assignProjectClient(project),onAddClient:()=>addProjectClient(project),onOpenProject:openAdminProject,onNavigate:(section,context={})=>{if(section==='billing'){openSharedOverview();return;}if(section==='tasks'){projectTaskView[project.id]={...(projectTaskView[project.id]||{}),service:context.serviceId||'all'};adminGo('processes',context.serviceId||null);return;}adminGo(section==='files'?'documents':'services',context.serviceId||null);}}));root.querySelector('.uph-billing')?.remove();root.querySelector('.uph-bottom')?.classList.add('project-billing-hidden');
}

function renderWorkspace(){
 if(workspace)return;
 const ticket=epoch,owner=state.user.id,kind=access,generation=++workspaceGeneration,company=companyKey,companyRevision=companyContextRevision;
 const current=()=>!disposed&&workspaceOpen&&ticket===epoch&&generation===workspaceGeneration&&companyRevision===companyContextRevision&&company===companyKey&&state.status==='ready'&&state.user?.id===owner&&access===kind;
 const initial=data;let initialAvailable=true;
 const loadWorkCore=async()=>{
  if(!await waitForAuthContinuity(ticket,owner)||!current())throw Error('La sesión cambió.');
  if(initialAvailable){initialAvailable=false;return structuredClone(initial);}
  const admin=await api.isAdmin(owner);if(!await waitForAuthContinuity(ticket,owner)||!current())throw Error('La sesión cambió.');
  if(admin!==(kind==='admin')){
   closeWorkspace();workspaceOpen=false;void reload(ticket);
   throw Error('El acceso cambió. Actualiza el portal.');
  }
  const result=admin?await api.load():await clientRead.load(owner);
  if(!await waitForAuthContinuity(ticket,owner)||!current())throw Error('La sesión cambió.');
  if(admin){sourceData={...sourceData,...result};data=projectWorkspaceSnapshot(sourceData,company);return projectWorkspaceSnapshot(result,company);}
  return result;
 };
 const slot=el('section',{class:'project-work-slot'});
 root.replaceChildren(slot);
 try{
  workspace=mountProjectWorkRelease({root:slot,loadCore:loadWorkCore,context:{userId:owner,aal:'aal2',admin:kind==='admin'},isCurrent:current,
   taskUpdatesEnabled:false,firmScope:kind==='admin'&&company!=='portfolio'?company:'all',initialView:{section:'work',workFilters:workspaceInitialFilters},asOf:today()});
  void workspace.ready;
 }catch{
  closeWorkspace();workspaceOpen=false;
  render();root.append(notice('No se pudo abrir Work. Puedes continuar en el portal.',true));
 }
}
function render(){
 if(authChecking){authRenderDeferred=true;return;}
 if(state.status!=='ready')return;
 if(['scoped','no_access'].includes(access)){
  disposeShell();root=outerRoot;
  if(accountView==='security'){scopedTeamHost=null;renderScopedSecurity();return;}
  disposeScopedSecurityShell();
  if(accountView==='teams'&&canManageTeam()){
   if(!scopedTeamHost||scopedTeamHost.parentNode!==outerRoot){const container=el('section',{class:'unara-team-scoped-settings'}),slot=el('div',{'data-team-v2-slot':'true'});container.append(button('Back to workspace',()=>{if(!authChecking&&!profileSaving){clearSettingsPanel();accountView=null;render();}},true),slot);outerRoot.replaceChildren(container);scopedTeamHost=container;}renderTeamV2(scopedTeamHost.querySelector('[data-team-v2-slot]'));
  }else outerRoot.replaceChildren(teamV2Portal.render(outerRoot.ownerDocument));
  return;
 }
 disposeScopedSecurityShell();
 if(!data)return;
 if(globalSection!=='clients'&&['admin','staff'].includes(access)&&companyKey!=='portfolio'&&!projectContextId&&accountView!=='security'){projectPicker({company:companyKey});return;}
 if(gallerySession&&!isProjectGalleryRoute())clearProjectGallery();
 if(visionSession&&!isVisionHomeRoute())clearVisionHome();
 if(overviewSession&&!overviewContextCurrent(overviewSession))clearOverviewRead();
 if(createSelection!=='signature-document'||!canManageCompany()){closeSignatureWizard();signatureInitialDraft=null;}
 ensureShell();
 if(accountView){renderAccountSettings();return;}
 if(globalSection==='clients'&&canManageCompany()){closeWorkspace();workspaceOpen=false;root.replaceChildren(clientDirectory.render(root.ownerDocument));if(clientDirectory.getState().status==='idle')void clientDirectory.load();return;}
 if(access==='staff'){renderStaffPortal();return;}
 if(globalSection==='overview'&&access==='admin'){renderSharedOverview();return;}
 if(projectContextId&&companyKey!=='portfolio'&&!workspaceOpen&&!projectCreateOpen&&!projectCreatePending&&!createSelection&&!createFlow&&!sourceData.services.some(v=>v.project_id===projectContextId&&v.firm_key===companyKey&&v.active)){renderUncontractedCompany();return;}
 if(createSelection){closeWorkspace();renderCreateSelection();return;}
 if(access==='admin'&&companyKey==='legalkey'&&!workspaceOpen&&!projectCreateOpen&&!projectCreatePending&&!createFlow&&!pendingCreateTarget&&(globalSection==='lk'||globalSection==='timeline'||globalSection==='projects'&&(projectId?['overview','processes','timeline'].includes(adminSection):adminHomeView==='home'))){closeWorkspace();renderCurrentLk();lockCompanyProjectPicker();return;}
 if(access==='admin'&&companyKey==='amplify'&&!workspaceOpen&&!projectCreateOpen&&!projectCreatePending&&!createFlow&&!pendingCreateTarget&&(globalSection==='amplify'||globalSection==='projects'&&!projectId&&adminHomeView==='home')){closeWorkspace();renderCurrentAmplify();lockCompanyProjectPicker();return;}
 if(globalSection==='documents'){
  closeWorkspace();workspaceOpen=false;
  renderFileHub({root,data,admin:access==='admin',view:documentsView,downloadState,onDownload:access==='client'?downloadDocument:undefined,onOpenProject:openDocumentProject,onInspect:document=>rememberDocument(document,'details'),recentViews:fileHistory(),clientDirectory:access==='admin'&&Array.isArray(data.clients)&&Array.isArray(data.clientProjects)?{clients:data.clients,clientProjects:data.clientProjects}:null,onChangeView:next=>{documentsView={...next};syncContextNavigation();},onRefresh:()=>reload(),onClose:()=>goGlobal('projects')});return;
 }
 if(globalSection==='notes'&&access==='admin'){closeWorkspace();workspaceOpen=false;root.replaceChildren(renderNotesUnavailable({document:root.ownerDocument,companyLabel:FIRMS[companyKey]||'UNARA',onBack:()=>goGlobal('projects')}));return;}
 if(globalSection==='billing'){projectPicker();return;}
 if(globalSection==='timeline'&&access==='admin'){closeWorkspace();workspaceOpen=false;renderCompanyTimeline();return;}
 if(workspaceOpen){renderWorkspace();return;}
 closeWorkspace();
 if(access==='client'){renderClientView({root,data,view:clientView,onNavigate:next=>{clientView=next;render();focusHeading();},onRefresh:()=>reload(),onSignOut:()=>auth.signOut(),onDownload:downloadDocument,downloadState,nowDate:today()});const content=[...root.children];root.replaceChildren(el('div',{class:'row'},button('Todas las tareas',openWorkspace,true)),...content);return;}
 root.replaceChildren();
 if(projectCreatePending){
  const confirmed=data.projects.find(p=>p.id===projectCreatePending.id);
  if(confirmed&&confirmed.title===projectCreatePending.input.title&&confirmed.development_route===(projectCreatePending.input.development_route||null)&&confirmed.disposition===(projectCreatePending.input.disposition||'undecided')&&confirmed.client_id===projectCreatePending.input.client_id&&confirmed.contact_id===(projectCreatePending.input.contact_id||null)){
   setProjectContext(confirmed.id);const intent=projectCreatePending.intent;projectCreatePending=null;projectCreateOpen=false;drafts.delete('project:new');
   projectId=confirmed.id;serviceId=null;adminSection='services';processEditProject=false;processFocusProjectId=confirmed.id;
  }else{
   const attempt=projectCreatePending;
   root.append(el('h1',{text:busy?'Creando proyecto…':'Confirmar alta del proyecto'}),notice(busy?'Guardando el proyecto.':attempt.acknowledged?'El proyecto fue creado. Falta confirmar su lectura; actualiza antes de crear otro.':'No se pudo confirmar el alta. Conservamos tu borrador; actualiza la lectura antes de crear otro.'));
   if(!busy){root.append(button('Actualizar lectura',()=>{void reload();},true));if(!confirmed)root.append(button('Reintentar alta',()=>saveNewProject(attempt.input,attempt.intent,attempt),true));}
   return;
  }
 }
 syncContextNavigation();
 if(projectCreateOpen){
  if(message)root.append(notice(message,message!=='Guardado.'&&message!=='Guardando…'));
  const stored=drafts.get('project:new');
  root.append(renderProjectCreate({document:root.ownerDocument,values:stored?.values||{},step:stored?.step||'project',busy,...pickerOptions('project:new'),
   onChange:(values,step)=>drafts.set('project:new',{values,step,open:true}),
   onCancel:()=>{if(busy)return;projectCreateOpen=false;message='';render();},
   onDiscard:()=>{if(busy)return;drafts.delete('project:new');projectCreateOpen=false;message='';render();},
   onSubmit:(input,{intent})=>{if(authChecking||busy||projectCreatePending)return;saveNewProject(input,intent);}
  }));return;
 }
 if(!projectId){if(message)root.append(notice(message,message!=='Guardado.'&&message!=='Guardando…'));}
 const topTitle=el('div',{},el('p',{class:'eyebrow',text:'Administración'}),el('h1',{text:projectId?'Detalle del proyecto':'Proyectos'}));
 const top=el('div',{class:'portal-heading'},topTitle,el('div',{class:'row'},button('Todas las tareas',openWorkspace,true)));if(projectId&&adminSection==='documents'&&message)root.append(notice(message,message!=='Guardado.'&&message!=='Guardando…'));
 if(!projectId){
  const active=data.projects.filter(p=>p.status==='active');
  if(adminHomeView==='home'){
   if(companyKey==='vision_accounts'){renderCurrentVision();lockCompanyProjectPicker();return;}
   if(companyKey!=='portfolio'){
    root.append(renderWorkspaceHome({document:root.ownerDocument,data,companyLabel:FIRMS[companyKey],nowDate:today(),busy,onOpenProject:openAdminProject,onTask:openHomeTask,onAllTasks:()=>openWorkspace({firm:companyKey}),onProgress:()=>goGlobal('timeline'),onFiles:()=>goGlobal('documents')}));return;
   }
   root.append(renderAdminHome({document:root.ownerDocument,data,nowDate:today(),busy,firmScope:companyKey==='portfolio'?'all':companyKey,scopeLabel:companyKey==='portfolio'?null:FIRMS[companyKey],
    tab:adminHomeTab,showNavigation:false,onTabChange:next=>{if(!authChecking&&!busy&&['overview','tasks','gantt'].includes(next)){adminHomeTab=next;render();focusHeading();}},
     taskView:adminTaskView,onTaskViewChange:next=>{adminTaskView={...next};},
    onCreateProject:()=>beginCreate('project'),
    onOpenProject:openAdminProject,
    onTask:openHomeTask,
    onAllTasks:()=>{if(authChecking||busy)return;adminHomeTab='tasks';render();focusHeading();},
    onAllProjects:()=>projectPicker(),
    onProjectDocuments:openDocumentProject
   }));return;
  }
  renderAdminProjectGallery();return;
 }
 const project=data.projects.find(p=>p.id===projectId),services=data.services.filter(s=>s.project_id===projectId&&s.active);if(!project)return;
 if(adminSection==='services'){renderServices(project);return;}
 if(adminSection==='processes'){renderTasks(project);return;}
 if(adminSection==='notes'){renderProjectNotes(project);return;}
 if(adminSection==='billing'){openSharedOverview();return;}
 if(createFlow==='progress'&&adminSection==='processes')root.append(notice('Actualiza el estado de las tareas para registrar su avance. El porcentaje se calcula con las tareas completadas.'));
 root.append(button('← Proyectos',()=>projectPicker(),true));root.lastElementChild.classList.add('project-back-link');
 if(adminSection==='overview'){renderAdminOverview(project,services);return;}
 if(adminSection==='notes'){root.append(renderNotesUnavailable({document:root.ownerDocument,companyLabel:companyKey==='portfolio'?null:FIRMS[companyKey],projectTitle:project.title,onBack:()=>adminGo('overview')}));return;}
 root.append(el('h2',{text:project.title}));
 if(adminSection==='documents'){
 const sharedDocuments=data.sharing.documents.filter(d=>d.project_id===project.id);
 const documentsBox=el('section',{class:'card'},el('h2',{text:'Documentos del expediente'}),el('p',{class:'muted',text:'Los documentos nuevos son internos hasta que elijas compartirlos.'}));
 const contractMode=createFlow==='contract';
  if(contractMode)documentsBox.append(el('p',{class:'field-help',text:'El contrato se registra como archivo PDF privado. La firma electrónica y los estados contractuales requieren su integración posterior.'}));
  const uploadFile=field(contractMode?'Contrato PDF · hasta 10 MB':'Archivo PDF, PNG o JPEG · hasta 10 MB','file','file');uploadFile.querySelector('input').accept=contractMode?'.pdf':'.pdf,.png,.jpg,.jpeg';uploadFile.querySelector('input').required=true;
 const uploadKey='project:'+project.id+':'+(contractMode?'contract':'document'),namingOwner=state.user.id,namingEpoch=epoch;
 const uploadDetails=addForm(uploadKey,contractMode?'Registrar contrato PDF':'Agregar documento privado',[field('Título del documento','title'),field('Servicio','service_id','text',[['','General del expediente'],...services.map(s=>[s.id,s.title])]),uploadFile,field('Visibilidad','shared_with_client','text',[['false','Interno'],['true','Compartido con el cliente']])],(input,base,isCurrent)=>{if(contractMode&&input.file?.type!=='application/pdf')throw new Error('Selecciona un contrato en formato PDF.');return clientAdmin.uploadDocument(project.id,input.service_id||null,input.file,{title:input.title,title_mode:input.title_mode||'manual',title_date:input.title_date||null,shared_with_client:input.shared_with_client==='true'},isCurrent);});
 documentsBox.append(uploadDetails);
 bindDocumentTitleSuggestion({form:uploadDetails.querySelector('form'),project,services,selectedFile:drafts.get(uploadKey)?.files?.file||null,values:drafts.get(uploadKey)?.values||{},isCurrent:()=>!disposed&&state.status==='ready'&&state.user?.id===namingOwner&&epoch===namingEpoch&&canManageCompany()&&projectId===project.id});
 for(const document of sharedDocuments){documentsBox.append(el('p',{text:document.title+' · '+(document.active?(document.shared_with_client?'Compartido':'Interno'):'Retirado')}));documentsBox.append(addForm('document:'+document.id+':sharing','Visibilidad: '+document.title,[field('Visibilidad','visibility','text',[['private','Interno'],['shared','Compartido con el cliente'],['inactive','Retirado']])],input=>clientAdmin.setDocumentSharing(document,{active:input.visibility!=='inactive',shared_with_client:input.visibility==='shared'}),{visibility:!document.active?'inactive':document.shared_with_client?'shared':'private'}));}
 root.append(documentsBox);

 return;}
 if(adminSection==='timeline'){
 root.append(renderTimeline({document:root.ownerDocument,services,getProgress:s=>progress(serviceTasks(data,s.id)),onSelectService:s=>adminGo('processes',s.id),scopeNote:'Avance de coordinación calculado con tareas; no representa avance físico de obra.'}));return;
 }
 if(adminSection==='settings'){renderProcessConfiguration(project);return;}


}

 api=createData(client);workspaceApi=createWorkspaceData(client);clientRead=createClientData(client);clientAdmin=createClientAdministration(client);signatureApi=createSignatureData(client);projectCoversApi=createProjectCovers(client);visionApi=createVisionData(client);overviewApi=createOverviewData(client);settingsApi=createSettingsData(client);teamInvitesApi=createTeamInvitesData(client);teamActivationApi=createTeamActivationData(client);accountPhotoApi=createProfilePhotoData(client);
 mercuryNrSetup=createMercuryNorthreachSetup({client,storage:portalSessionStorage(),
  getContext:()=>({owner:state.user?.id,epoch,allowed:!disposed&&canManageCompany()&&mercurySettingsScope('northreach'),busy:authChecking||busy||profileSaving}),
  onChange:()=>{if(state.status==='ready'&&data&&canManageCompany()&&mercurySettingsScope('northreach'))render();},beginMutation:beginAuxiliaryMutation
 });
 mercuryVaStatus=createMercuryVaStatus({client,
  getContext:()=>({owner:state.user?.id,epoch,allowed:!disposed&&canManageCompany()&&mercurySettingsScope('vision_accounts'),busy:authChecking||busy||profileSaving}),
  onChange:()=>{if(state.status==='ready'&&data&&canManageCompany()&&mercurySettingsScope('vision_accounts'))render();}
 });
 teamReissueController=createTeamReissueController({client,storage:portalSessionStorage(),
  getContext:()=>({owner:state.user?.id,epoch,allowed:!disposed&&canManageCompany()&&accountView==='teams',busy:authChecking||busy||profileSaving,blocked:settingsPending.has('teams')||Boolean(state.user?.id&&pendingTeamActivation(state.user.id))||['sending','uncertain','prepared','needs_review'].includes(teamInviteState.status)}),
  onChange:()=>{if(state.status==='ready'&&data&&accountView==='teams')render();},beginMutation:beginAuxiliaryMutation,onSent:()=>{invitationWeek?.reset();void loadTeamActivation(true);}
 });
 amDailyController=createAmplifyDailyLogsController({client,storage:portalSessionStorage(),
  getContext:()=>({owner:state.user?.id,epoch,context:companyContextRevision,allowed:!disposed&&canManageCompany()&&companyKey==='amplify'&&amCurrentSection()==='daily_logs',project:selectedProject(),services:data?.services||[],busy:authChecking||busy||profileSaving,canEdit:canManageCompany()}),
  onChange:()=>{if(state.status==='ready'&&data&&companyKey==='amplify'&&amCurrentSection()==='daily_logs')render();},beginMutation:beginAuxiliaryMutation,onFiles:id=>openDocumentProject(id)
 });

 selfSecurity=createSelfSecurityController({client,storage:portalSessionStorage(),bindAuthRequest,
  getContext:()=>({owner:state.user?.id,epoch,allowed:!disposed&&state.status==='ready'&&accountView==='security'&&selfAccessSnapshot?.user_id===state.user?.id&&selfAccessSnapshot.activation_ready===true,sessionExpiresAt:state.sessionExpiresAt,busy:authChecking||busy||profileSaving}),
  onChange:()=>{if(state.status==='ready'&&accountView==='security')render();},beginMutation:beginSelfSecurityMutation,
  waitForAuthorization:(owner,ticket,current)=>waitForAuthContinuity(ticket,owner).then(ok=>ok&&current()),
  onSessionCheck:()=>auth.confirmContinuity(),onClose:closeAccountSettings});
 invitationWeek=createInvitationWeekPanel({client,
  getContext:()=>({owner:state.user?.id,epoch,selectedUserId:teamV2Controller?.selected()?.user_id,allowed:!disposed&&state.status==='ready'&&selfAccessSnapshot?.kind==='super_admin'&&canManageTeam()&&accountView==='teams',busy:authChecking||busy||profileSaving}),
  onChange:()=>{if(state.status==='ready'&&accountView==='teams')render();}});
 teamV2Api=createTeamV2Data(client);
 teamSecurity=createTeamSecurityController({client,storage:portalSessionStorage(),
  getContext:()=>({owner:state.user?.id,epoch,allowed:!disposed&&selfAccessSnapshot?.kind==='super_admin'&&canManageTeam()&&accountView==='teams',busy:authChecking||busy||profileSaving}),
  onChange:()=>{if(state.status==='ready'&&accountView==='teams')render();},beginMutation:beginTeamV2Mutation,onDenied:teamV2Denied,waitForAuthorization:(owner,ticket,current)=>waitForAuthContinuity(ticket,owner).then(ok=>ok&&current())});
 teamV2Controller=createTeamV2WorkspaceController({client,storage:portalSessionStorage(),
  getContext:()=>({owner:state.user?.id,epoch,allowed:!disposed&&canManageTeam()&&accountView==='teams',busy:authChecking||busy||profileSaving,blocked:Boolean(teamSecurity?.getState().pending)||Boolean(state.user?.id&&pendingTeamActivation(state.user.id))||teamReissueBlocked()}),
  onChange:()=>{if(state.status==='ready'&&accountView==='teams')render();},beginMutation:beginTeamV2Mutation,onDenied:teamV2Denied,onInvite:inviteTeamV2Account,
  waitForAuthorization:(owner,ticket,current)=>waitForAuthContinuity(ticket,owner).then(ok=>ok&&current()),
  onSelectUser:user=>{if(selfAccessSnapshot?.kind==='super_admin'&&user?.user_id)void teamSecurity.select(user.user_id);else teamSecurity.reset();},
  onRefresh:()=>{invitationWeek?.reset();if(selfAccessSnapshot?.kind==='super_admin'){void loadTeamInviteStatus(true);void loadTeamActivation(true);const selected=teamV2Controller.selected();if(selected?.user_id)void teamSecurity.select(selected.user_id);}}});
 teamV2Portal=createTeamV2PortalController({client,storage:portalSessionStorage(),
  getContext:()=>({owner:state.user?.id,epoch,allowed:!disposed&&state.status==='ready'&&['scoped','no_access'].includes(access)&&selfAccessSnapshot?.user_id===state.user.id&&selfAccessSnapshot.kind===access,email:state.user?.email||'',firstName:state.user?.firstName||'',lastName:state.user?.lastName||'',busy:authChecking||busy||profileSaving}),
  onChange:()=>{if(state.status==='ready'&&['scoped','no_access'].includes(access))render();},onSignOut:()=>auth.signOut(),
  waitForAuthorization:(owner,ticket,current)=>waitForAuthContinuity(ticket,owner).then(ok=>ok&&current()),
  onRefreshAccess:()=>{if(authChecking)return;teamV2Portal.reset();selfAccessSnapshot=null;renderPortalLoading('Confirmando tus permisos…');void reload();},onManageTeam:()=>openAccountSettings('teams'),onSecurity:()=>openAccountSettings('security')});

 clientDirectory=createClientDirectoryController({client,storage:portalSessionStorage(),
  getContext:()=>({owner:state.user?.id,epoch,allowed:!disposed&&canManageCompany()&&globalSection==='clients'&&!accountView&&!createSelection,busy:authChecking||busy||profileSaving,projects:sourceData?.projects||[]}),
  waitForAuthorization:(owner,current)=>waitForAuthContinuity(epoch,owner).then(ok=>ok&&current()),
  onChange:()=>{if(state.status==='ready'&&globalSection==='clients'&&canManageCompany())render();},
  onSnapshot:snapshot=>{if(canManageCompany()&&globalSection==='clients'&&sourceData?.workspace){sourceData={...sourceData,workspace:{...sourceData.workspace,clients:snapshot.clients,contacts:snapshot.contacts,contact_people:snapshot.people}};data=projectWorkspaceSnapshot(sourceData,companyKey);}},
  onDenied:()=>{clientDirectory?.reset();settingsAccessDenied();},onCreateClient:()=>openClientRegistration(),onCreateContact:openDirectoryContact,onOpenProject:openAdminProject});
 authMask=createContinuityMask(outerRoot);
 auth=createAuth(client,onPortalAuthState=next=>{
 if(next.status==='ready'&&next.revalidating===true&&next.sessionChanged!==true&&state.status==='ready'&&state.user?.id===next.user?.id){beginAuthContinuity();return;}
 if(next.status==='ready'&&next.revalidated===true&&next.sessionChanged!==true&&state.status==='ready'&&state.user?.id===next.user?.id){void finishAuthContinuity(next);return;}
 serviceGuard.interrupt();serviceBusyOwner=null;servicePending=null;
 clientDirectory?.reset();invitationWeek?.reset();selfSecurity?.reset();disposeScopedSecurityShell();teamV2Controller?.reset();teamSecurity?.reset();teamV2Portal?.reset();selfAccessSnapshot=null;scopedTeamHost=null;
 const contextReset=next.sessionChanged===true||next.contextReset===true||next.status==='needs_mfa'||Boolean(state.user?.id&&next.user?.id&&state.user.id!==next.user.id);
 stopAuthContinuity(false);
 if(contextReset){
  signatureInitialDraft=null;projectContextId=null;pendingCompanyKey=null;pendingProjectSection=null;staffContextConfirmed=false;galleryView={query:'',company:'all',page:1};clearClientRegistration();resetAccountSettings();amDailyController?.reset(true);lkSection='home';lkView={projectId:null,bindChoices:{}};amSection='summary';amView={projectId:null};drafts.clear();processDrafts.clear();catalogDrafts.clear();catalogSelections.clear();workspaceRequests.clear();serviceView={};projectTaskView={};authResumeContext=null;processFocusProjectId=null;recentDocuments.clear();companyDrafts.clear();companyKey='portfolio';++companyContextRevision;draftOwnerId=null;projectCreatePending=null;adminTaskView={firm:'all',due:'all'};adminHomeTab='overview';sharedOverviewTab='summary';workspaceInitialFilters={};
 }
 closeClientPortalWindows();
 if(clientRegistrationWriteOwner){clientRegistrationWriteOwner=null;busy=false;if(clientRegistrationFlow&&(clientRegistrationFlow.request||clientRegistrationFlow.contactRequest||clientRegistrationFlow.assignment))clientRegistrationFlow.uncertain=true;}
 clearAccountPhoto();
 if(!contextReset&&next.status==='loading'&&state.status==='ready'&&state.user?.id)authResumeContext={owner:state.user.id,projectContextId,pendingCompanyKey,pendingProjectSection,projectId,serviceId,adminSection,globalSection,adminHomeView,adminHomeTab,sharedOverviewTab,projectCreateOpen,projectCreatePending,workspaceOpen,accountView,createSelection,createFlow,documentsView:{...documentsView},clientView:{...clientView},taskFilter,processEditProject,createTaskProjectId,pendingCreateTarget,signatureView:{...signatureView},signatureDraft:signatureEditor?.getDraftState()||signatureInitialDraft};
 signatureView={projectId:null,documentId:null};processEditProject=false;clearSettingsPanel();++profileReadGeneration;profileState={status:'idle'};closeWorkspace();disposeShell(!contextReset&&(next.status==='loading'||next.status==='ready'));adminContextConfirmed=false;staffContextConfirmed=false;sourceData=null;globalSection='projects';documentsView={};createSelection=null;createTaskProjectId=null;pendingCreateTarget=null;adminHomeView='home';projectCreateOpen=false;createFlow=null;requestTaskId=null;
 if(next.status!=='ready'){access=null;clearClientState();}
 if(next.status!=='loading'){
  const confirmedId=next.user?.id??null;
  if(next.status==='signedout'||next.status==='error'||!confirmedId||(draftOwnerId!==null&&confirmedId!==draftOwnerId)){
   signatureInitialDraft=null;projectContextId=null;pendingCompanyKey=null;pendingProjectSection=null;staffContextConfirmed=false;galleryView={query:'',company:'all',page:1};clearClientRegistration();resetAccountSettings();amDailyController?.reset(true);lkSection='home';lkView={projectId:null,bindChoices:{}};amSection='summary';amView={projectId:null};drafts.clear();processDrafts.clear();catalogDrafts.clear();catalogSelections.clear();workspaceRequests.clear();serviceView={};projectTaskView={};authResumeContext=null;processFocusProjectId=null;recentDocuments.clear();companyDrafts.clear();companyKey='portfolio';++companyContextRevision;draftOwnerId=null;projectCreatePending=null;adminTaskView={firm:'all',due:'all'};adminHomeTab='overview';sharedOverviewTab='summary';workspaceInitialFilters={};
  }
  if(next.status==='ready')draftOwnerId=confirmedId;
 }
 state={...next};delete state.revalidating;delete state.revalidated;delete state.contextReset;const ticket=++epoch;
 if(next.status==='ready'){
  const resume=authResumeContext?.owner===next.user.id?authResumeContext:null;authResumeContext=null;
  if(resume){({projectContextId,pendingCompanyKey,pendingProjectSection,projectId,serviceId,adminSection,globalSection,adminHomeView,adminHomeTab,sharedOverviewTab,projectCreateOpen,projectCreatePending,workspaceOpen,accountView,createSelection,createFlow,documentsView,clientView,taskFilter,processEditProject,createTaskProjectId,pendingCreateTarget,signatureView}=resume);signatureInitialDraft=resume.signatureDraft||null;}else{workspaceOpen=false;signatureInitialDraft=null;}
  message='';renderPortalLoading('Cargando tu información…');void reload(ticket);
 }else{data=null;projectId=null;serviceId=null;adminSection='overview';taskFilter='all';renderAuth();}
 });
 let disposed=false;
 const ready=auth.start();
 return Object.freeze({ready,dispose(){if(disposed)return;serviceGuard.interrupt();stopAuthContinuity(false);authMask?.dispose();clientDirectory?.dispose();invitationWeek?.dispose();selfSecurity?.dispose();disposeScopedSecurityShell();teamV2Controller?.dispose();teamSecurity?.dispose();teamV2Portal?.dispose();selfAccessSnapshot=null;mercuryNrSetup?.dispose();mercuryVaStatus?.dispose();teamReissueController?.dispose();amDailyController?.dispose();closeClientPortalWindows();clearClientRegistration();clearAccountPhoto();signatureView={projectId:null,documentId:null};signatureInitialDraft=null;resetAccountSettings();amSection='summary';amView={projectId:null};closeWorkspace();disposeShell();root=outerRoot;disposed=true;++epoch;access=null;state={status:'disposed'};auth.dispose();clearClientState();drafts.clear();processDrafts.clear();catalogDrafts.clear();catalogSelections.clear();workspaceRequests.clear();serviceView={};projectTaskView={};authResumeContext=null;recentDocuments.clear();companyDrafts.clear();companyKey='portfolio';projectContextId=null;pendingCompanyKey=null;pendingProjectSection=null;staffContextConfirmed=false;clearOverviewRead();sourceData=null;adminContextConfirmed=false;draftOwnerId=null;data=null;projectId=null;serviceId=null;root.replaceChildren();}});
}
