import {development} from './development.mjs?v=1.3.12.5';
import {amplifyDesk} from './amplify-desk.mjs?v=1.3.11.6';
import {siteBoard} from './site-board.mjs?v=1.3.12.3';
import {loadRequests,receiveUpload,openSignature} from './client-requests.mjs?v=1.3.10';
import {createProjectFilesHost} from './project-files-controller.mjs?v=1.3.10';
import {createProjectNotesWorkspace} from './project-notes-workspace.mjs?v=1.3.10';
import {renderServiceInstanceView} from './service-instance-view.mjs?v=1.3.11.7';
import {renderProjectTaskWorkspace} from './project-task-workspace.mjs?v=1.3.12.2';
import {createOperationalWorkspace} from './operational-workspace.mjs';
import {ownProfileIdentity} from './own-profile-identity.mjs';
import {archiveStateFor} from './archive-data.mjs';
import {visibleCatalogCompanies} from '../1.5.51/catalog-visibility.mjs';
import {createCrmDirectoryHost} from './crm-directory-host.mjs?v=1.3.12.5';
import {createCanonicalProjectController} from './project-canonical-controller.mjs?v=1.3.12.3';
import {renderCanonicalProjectBinding} from './project-binding-selector.mjs?v=1.3.12.3';
import {createInvitationWeekPanel} from '../1.5.42/invitation-week-panel.mjs';
import {createSelfSecurityController} from '../1.5.39/self-security.mjs';
import {renderIntegrationsHub} from '../1.5.33/integrations-hub.mjs';
import {createTeamV2Data,teamV2AccessFingerprint,teamV2CanManage} from './team-v2-data.mjs';
import {createTeamV2WorkspaceController} from '../1.5.42/team-v2-controller.mjs';
import {createTeamV2PortalController} from './scoped-portal-v2.mjs?v=1.4.0-f7d48cad694c';
import {createTeamSecurityController} from '../1.5.36/team-security-controller.mjs';
import {clientScopeFingerprint} from '../1.5.31/auth-continuity.mjs';
import {navigationMask} from './navigation-mask.mjs?v=1.3.11.6';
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
import {renderProjectOverview,renderOverviewProjectPicker} from './project-overview.mjs?v=1.3.12.2';
import {createAuth} from '../1.5.31/auth.mjs';
import {createData} from '../1.5.45/data.mjs';
import {FIRMS,STATUSES,progress,projectTasks,serviceTasks,nextTask,checkService,plannedWindow} from '../1.5.43/model.mjs';
import {saveAndRefresh} from '../1.3.0/operations.mjs';
import {createClientData} from '../1.5.43/client-data.mjs?v=1.3.10';
import {createClientAdministration} from '../1.5.27/client-admin.mjs?v=1.3.10';
import {renderClientView} from './client-view.mjs?v=1.3.10';
import {openClientPortal} from './client-portal-broker.mjs?v=1.3.10';
import {createClientPreviewData} from '../1.5.43/client-preview-data.mjs';
import {createReadLifecycle} from '../1.3.0/read-lifecycle.mjs';
import {renderTimeline} from '../1.3.0/timeline.mjs?v=1.3.11.6';
import {mountProjectWorkRelease} from '../1.3.0/work/project-work-release.mjs';
import {createPortalShell} from './portal-shell.mjs?v=1.4.0-f7d48cad694c';
import {renderBillingOverview} from '../1.3.0/global-views.mjs';
import {renderFileHub} from './file-hub.mjs?v=1.4.0-f7d48cad694c';
import {renderAdminHome} from './admin-home.mjs?v=1.3.12.2';
import {renderProjectCreate} from './project-create.mjs';
import {COMPANIES,createCompanyNavigation} from '../1.5.15/company-navigation.mjs';
import {mountCompanyMenu} from './company-menu.mjs?v=1.4.0-f7d48cad694c';
import {renderContextNavigation} from './context-navigation.mjs';
import {readOwnProfile,updateOwnProfile,profileValues,normalizeProfileInput,sameProfileValues,renderProfileSettings,renderCompanySettings} from './account-settings.mjs';
import {renderSettingsWorkspace} from './settings-workspace.mjs?v=1.3.10';
import {renderSettingsCompanyFolders} from './company-folders.mjs';
import {createSettingsData} from '../1.5.27/settings-data.mjs';
import {createProfilePhotoData,prepareProfilePhoto} from '../1.5.14/profile-photo-data.mjs';
import {renderProfilePhotoControls} from './profile-photo.mjs';
import {renderCompanyPreferences,renderDocumentPreferences,renderNotificationPreferences,renderGoogleConnections,renderTeamSettings} from '../1.5.27/settings-panels.mjs';
import {renderVisionHome} from '../1.5.27/vision-home.mjs';
import {createVisionData,normalizeVisionProfile,normalizeVisionBilling} from '../1.5.12/vision-data.mjs';
import {renderWorkspaceHome,renderNotesUnavailable} from '../1.4.2/workspace-home.mjs';
import {LK_SECTIONS,renderLkWorkspace} from '../1.5.0/lk-workspace.mjs';
import {LK_STEPS,lkProjectScope,lkTracker,parseLkTaskTitle,formatLkTaskTitle,unlinkLkTaskTitle,formatLkDocumentTitle} from '../1.5.0/lk-workflow.mjs';
import {signatureDocuments} from '../1.4.6/signature-entry.mjs';
import {mountSignatureWizard} from '../1.5.2/signature-wizard.mjs';
import {createSignatureData} from '../1.5.2/signature-data.mjs';
import {renderProjectEditor} from './project-editor.mjs';
import {createWorkspaceData} from './workspace-data.mjs';
import {createServiceWriteGuard} from '../1.5.54/service-write-guard.mjs';
import {renderCatalogSettings} from './catalog-settings.mjs';
import {renderProjectHome} from './project-home.mjs?v=1.3.12.2';
import {renderProjectServices} from './project-services.mjs?v=1.3.11.7';
import {renderProjectGallery} from './project-gallery.mjs?v=1.3.11.6';
import {createProjectCovers,validateCoverFile} from '../1.5.8/project-covers-data.mjs';
import {renderProjectTasks} from './project-tasks.mjs?v=1.3.12.2';
import {projectCompanySnapshot} from '../1.3.0/company-snapshot.mjs';
import {AMPLIFY_GROUPS,renderAmplifyWorkspace} from './amplify-workspace.mjs?v=1.4.0-f7d48cad694c';
import {renderAmplifyNavigation} from './amplify-navigation.mjs?v=1.4.0-f7d48cad694c';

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
let selfSecurity,scopedSecurityShell=null,scopedAccountMenu=null,scopedAccountNavigation=null;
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
  if(same&&samePermission&&priorAccess==='scoped'&&typeof teamV2Portal?.verifyCompanyAdminContinuity==='function'){same=await teamV2Portal.verifyCompanyAdminContinuity(current);if(!current())return null;}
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
  const deferred=authRenderDeferred;authRenderDeferred=false;authChecking=false;
  if(access==='scoped')teamV2Portal?.resumeCompanyAfterContinuity?.();
  authMask?.hide(true);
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
const sharedOverviewViews=new Map(),projectFileViews=new Map();
let adminHomeView='home',adminHomeTab='overview',sharedOverviewTab='summary',projectCreateOpen=false,projectCreatePending=null;
let adminTaskView={firm:'all',due:'all'},workspaceInitialFilters={};
let operationalWorkspace=null,serviceEditContext=null,serviceTaskEditContext=null,projectNotesWorkspace=null,projectFilesHost=null,taskNoteOrigin=null;
let clientDirectory=null,canonicalProject=null,clientDirectoryNavActive=false,canonicalReloading=false,canonicalRenderQueued=false,crmReturnProject=null,canonicalProjectWork=null;
const projectBindingDrafts=new Map();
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
const canOpenSettings=view=>view==='teams'?canManageTeam():['catalog','company'].includes(view)&&scopedSettingsFirms().length>0||!settingsAdminViews.has(view)||canManageCompany();
function ownAccountReady(){return state.status==='ready'&&Boolean(state.user?.id)&&(['scoped','no_access'].includes(access)?selfAccessSnapshot?.user_id===state.user.id&&selfAccessSnapshot.kind===access:Boolean(data)&&Boolean(sourceData)&&['admin','staff','client'].includes(access));}
function scopedSettingsFirms(){return ownAccountReady()&&access==='scoped'?selfAccessSnapshot.memberships.filter(m=>m.firm_key!=='casa_norte'&&m.level==='company_admin'&&m.capabilities.includes('operations.read')).map(m=>m.firm_key):[];}
function resetAccountSettings(){integrationsView={owner:null,provider:null,firmKey:null};settingsWriteOwner=null;clearSettingsPanel();settingsDrafts.clear();settingsPending.clear();catalogFirmKey=null;catalogSelectedId=null;catalogMode='browse';accountView=null;accountCompanyKey=null;accountOwnerId=null;++profileReadGeneration;profileState={status:'idle'};profileDraft=null;profileMessage='';profileError=false;profileSaving=false;pendingProfile=null;}
function accountCompanies(){return canManageCompany()?(companyNavigation?.getState().companies||[]).filter(company=>company.key!=='portfolio').map(company=>({...company,label:FIRMS[company.key]||company.label})):[];}
function openAccountSettings(view){
 serviceEditContext=null;serviceTaskEditContext=null;
 if(operationalWorkspace?.isOpen())operationalWorkspace.close();
 if(authChecking||busy||profileSaving||projectCreatePending||state.status!=='ready'||!data&&!(['profile','teams','security'].includes(view)||['catalog','company'].includes(view)&&scopedSettingsFirms().length>0)||!['profile','company','security','catalog','documents','teams','integrations'].includes(view)||!canOpenSettings(view))return false;
 clearClientPreview();
 if(accountOwnerId!==state.user.id){resetAccountSettings();accountOwnerId=state.user.id;}
 shell?.closeCreate(false);shell?.closeAccount(false);closeWorkspace();if(createFlow==='signature_request')createFlow=null;createSelection=null;signatureView={projectId:null,documentId:null};projectCreateOpen=false;
 if(accountView!==view){clearSettingsPanel();if(view==='integrations')integrationsView={owner:state.user.id,provider:null,firmKey:null};}accountView=view;
 // An explicit visit to Profile retries a failed own-profile read once.
 // Keep the draft and all uncertain-write state; never replay an update.
 if(view==='profile'&&profileState.status==='error'&&!profileSaving){profileState={status:'idle'};profileMessage='';profileError=false;}
 if(view==='catalog'&&!['scoped','no_access'].includes(access)){openCatalog(null,'company');return;}
 const companies=accountCompanies();if(!companies.some(company=>company.key===accountCompanyKey))accountCompanyKey=companies.some(company=>company.key===companyKey)?companyKey:companies[0]?.key||null;
 render();
 // Focus the profile itself on entry. The shell has earlier headings and
 // the previous page may have left the viewport far below the profile.
 const heading=view==='profile'&&accountView==='profile'&&outerRoot.querySelector('.unara-settings-heading h1');
 if(heading){
  heading.focus({preventScroll:true});
  const win=heading.ownerDocument.defaultView;
  win?.scrollTo?.({top:0,behavior:'instant'});
  if(win&&heading.getBoundingClientRect().bottom>win.innerHeight-48){
   heading.scrollIntoView({block:'center',behavior:'instant'});
  }
 }else focusHeading();
}
function navigateSettings(view){
 if(view==='accessrefresh'){void refreshAccountAccess();return;}
 openAccountSettings(view);
}
async function refreshAccountAccess(){
 if(authChecking||busy||profileSaving||!ownAccountReady())return;
 const owner=state.user.id,view=['profile','security'].includes(accountView)?accountView:'profile',draft=profileDraft?structuredClone(profileDraft):null;
 const refreshed=await reload();
 if(!refreshed||state.user?.id!==owner||!ownAccountReady())return;
 accountOwnerId=owner;accountView=view;profileDraft=draft;profileState={status:'idle'};
 profileMessage='Acceso actualizado.';profileError=false;render();focusHeading();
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
  if(accountView==='profile'||['scoped','no_access'].includes(access))render();
 }).catch(()=>{if(!current())return;profileState={status:'error',ownerId:owner};if(pendingProfile?.ownerId===owner&&pendingProfile.acknowledged===true){pendingProfile=null;profileSaving=false;profileMessage='El guardado no quedó confirmado. Actualiza el perfil antes de intentarlo de nuevo.';profileError=true;}if(accountView==='profile'||['scoped','no_access'].includes(access))render();});
}
async function saveAccountProfile(input){
 if(authChecking||busy||profileSaving||!ownAccountReady()||accountView!=='profile'||profileState.status!=='ready'||profileState.ownerId!==state.user?.id)return;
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
  if(state.status==='ready'&&state.user?.id===owner&&ownAccountReady())render();
 }catch(error){if(pendingProfile!==pending)return;pendingProfile=null;profileSaving=false;profileMessage=error.message||'No se pudo guardar el perfil.';profileError=true;if(state.status==='ready'&&state.user?.id===owner&&ownAccountReady())render();}
}
function configureCompanyProject(firm,id){
 if(!canManageCompany()||busy||profileSaving||!accountCompanies().some(company=>company.key===firm)||!sourceData.projects.some(project=>project.id===id)||!sourceData.services.some(service=>service.active===true&&service.project_id===id&&service.firm_key===firm))return;
 openProcessSetup(id);
}
function settingsPanelKey(){return accountView==='notifications'?'notifications':accountView==='teams'?'teams':accountView+':'+accountCompanyKey;}
function settingsCurrent(owner,ticket,key,view){return !disposed&&ticket===epoch&&state.status==='ready'&&state.user?.id===owner&&accountOwnerId===owner&&accountView===view&&settingsPanelKey()===key&&(!settingsAdminViews.has(view)||canManageCompany());}
function directoryAccessDenied(){
 readLifecycle.clear();
 settingsAccessDenied(false);
 const owner=state.user?.id,ticket=epoch;
 disposeShell();
 root.replaceChildren(el('section',{class:'card'},
  el('h1',{text:'No se pudo confirmar el acceso al directorio'}),
  notice('Revisa tus permisos con el administrador y vuelve a intentarlo.',true),
  button('Reintentar consulta',event=>{
   if(disposed||ticket!==epoch||state.status!=='ready'||state.user?.id!==owner)return;
   const retry=event?.currentTarget;if(retry)retry.disabled=true;
   void reload(ticket).finally(()=>{if(retry?.isConnected)retry.disabled=false;});
  }),button('Cerrar sesión',()=>auth.signOut(),true)));
}
function settingsAccessDenied(refresh=true){
 canonicalProject?.reset();clientDirectory?.reset();projectBindingDrafts.clear();closeClientPortalWindows();clearClientRegistration();clearAccountPhoto();clearSettingsPanel();settingsDrafts.clear();catalogDrafts.clear();adminContextConfirmed=false;staffContextConfirmed=false;sourceData=null;data=null;access=null;disposeCompanyNavigation();if(!refresh)return;ensureShell();root.replaceChildren(notice('Confirmando de nuevo los permisos del portal…'));void reload(epoch);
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
function disposeScopedSecurityShell(){scopedAccountMenu?.dispose();scopedAccountMenu=null;scopedAccountNavigation?.dispose();scopedAccountNavigation=null;scopedSecurityShell?.dispose();scopedSecurityShell=null;}
function placeSelfSecurity(slot){const node=selfSecurity.render(outerRoot.ownerDocument);if(slot.childNodes.length!==1||slot.firstChild!==node)slot.replaceChildren(node);}
function renderScopedSecurity(){
 teamV2Portal?.pauseUI();
 const available=selfAccessSnapshot?.kind==='scoped',firms=available?selfAccessSnapshot.memberships.filter(m=>m.firm_key!=='casa_norte'&&m.capabilities.includes('operations.read')).map(m=>m.firm_key):[],admins=available?selfAccessSnapshot.memberships.filter(m=>m.firm_key!=='casa_norte'&&m.level==='company_admin'&&m.capabilities.includes('operations.read')).map(m=>m.firm_key):[];
 const navigate=key=>{if(authChecking||busy||profileSaving||!available)return;closeAccountSettings();teamV2Portal?.navigate(key);};
 if(!scopedSecurityShell){
  scopedSecurityShell=createPortalShell({root:outerRoot,admin:false,workspace:true,userEmail:state.user?.email||'',...accountAvatarNames(),userPhotoUrl:currentAccountPhotoUrl(),createAvailability:{project:false,client:false,task:false,document:false},onNavigate:available?navigate:undefined,onSignOut:()=>auth.signOut(),getFeed:available?teamV2Portal?.getFeed:undefined,onAccountNavigate:view=>openAccountSettings(view==='profile'?'profile':'security'),accountActions:[{key:'refresh',label:'Actualizar acceso',enabled:true,onSelect:refreshCurrent},{key:'company',label:'Administración de empresas',enabled:admins.length>0,onSelect:()=>{if(authChecking||busy||profileSaving)return;closeAccountSettings();teamV2Portal?.manageCompany(admins[0],'operations');}},{key:'teams',label:'Equipo',enabled:canManageTeam(),onSelect:()=>openAccountSettings('teams')}]});
  const handlers={};for(const key of ['portfolio',...firms])handlers[key]={home:available?()=>navigate('home'):undefined,projects:available?()=>navigate('projects'):undefined,overview:available?()=>navigate('overview'):undefined,documents:admins.length?()=>navigate('documents'):undefined};
  scopedAccountNavigation=createCompanyNavigation({companyKeys:firms,showPortfolio:true,handlers});scopedAccountMenu=mountCompanyMenu({root:scopedSecurityShell.companySlot,navigation:scopedAccountNavigation,onSectionSelect:navigate,onCompanySelect:key=>{if(authChecking||busy||profileSaving||!firms.includes(key))return;closeAccountSettings();teamV2Portal?.selectCompany(key);},showClients:true,clientsEnabled:available&&selfAccessSnapshot.activation_ready&&selfAccessSnapshot.memberships.some(m=>firms.includes(m.firm_key)&&['company_admin','view_only'].includes(m.level)&&m.capabilities.includes('clients.read')),onOpenClients:()=>navigate('clients')});
 }
 scopedSecurityShell.setState({admin:false,workspace:true,staff:true,accountRoleLabel:admins.length?'Admin':available&&selfAccessSnapshot.memberships.some(m=>m.capabilities.includes('tasks.status.write'))?'Coordinator':available?'View only':'Mi cuenta',busy:authChecking||busy||profileSaving,title:'Settings',userEmail:state.user?.email||'',...accountAvatarNames(),userPhotoUrl:currentAccountPhotoUrl(),canManageCompany:false,canNavigateCompanies:true,clientPreviewAvailable:false});
 scopedSecurityShell.setCompanyNavigation(true,authChecking||busy||profileSaving,false);scopedSecurityShell.setContextNavigation(false,false);
 const enabled=['profile','security','accessrefresh',...(admins.length?['company','catalog']:[]),...(canManageTeam()?['teams']:[])],slot=renderSettingsWorkspace({root:scopedSecurityShell.content,onFeed:available?scopedSecurityShell.openFeed:undefined,selected:accountView,canManageCompany:false,availableSections:enabled,busy:authChecking||busy||profileSaving,onNavigate:view=>{if(enabled.includes(view))navigateSettings(view);}});
 if(accountView==='profile'){renderOwnProfileSettings(slot);return;}
 if(['catalog','company'].includes(accountView)&&admins.length){
  const picker=el('select',{'aria-label':'Empresa del catálogo',disabled:authChecking||busy||profileSaving},el('option',{value:'',text:'Selecciona una empresa'}),admins.map(key=>el('option',{value:key,text:FIRMS[key]})));
  const open=button(accountView==='company'?'Abrir administración de empresa':'Abrir catálogo',()=>{const key=picker.value;if(authChecking||busy||profileSaving||!scopedSettingsFirms().includes(key))return;const panel=accountView==='company'?'operations':'catalog';closeAccountSettings();teamV2Portal?.manageCompany(key,panel);});open.disabled=true;
  picker.addEventListener('change',()=>{open.disabled=authChecking||busy||profileSaving||!scopedSettingsFirms().includes(picker.value);});
  slot.replaceChildren(el('section',{class:'card'},el('h2',{text:accountView==='company'?'Administración de empresas':'Catálogo de servicios'}),el('p',{class:'muted',text:accountView==='company'?'Selecciona una de tus empresas para administrar proyectos y tareas. El catálogo de servicios tiene su propia sección.':'Selecciona la empresa cuyo catálogo quieres administrar.'}),picker,open));return;
 }
 if(accountView==='teams'&&canManageTeam())renderTeamV2(slot);else placeSelfSecurity(slot);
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
function accountPhotoCurrent(session){return !disposed&&session===accountPhotoSession&&state.status==='ready'&&state.user?.id===session?.owner&&epoch===session?.epoch&&ownAccountReady();}
function currentAccountPhotoUrl(){return accountPhotoCurrent(accountPhotoSession)&&accountPhotoState.status==='ready'&&accountPhotoState.record?.owner_id===state.user?.id?accountPhotoUrl:'';}
function updateAccountPhotoDisplay(){if(authChecking){publishAfterAuthContinuity('account-photo-display',updateAccountPhotoDisplay);return;}if(!ownAccountReady())return;if(accountView==='profile'||['scoped','no_access'].includes(access))render();else shell?.setState({userPhotoUrl:currentAccountPhotoUrl()});}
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
 if(!ownAccountReady())return;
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
 const slot=renderSettingsWorkspace({root,onFeed:access==='admin'||access==='staff'?shell?.openFeed:undefined,selected:accountView,canManageCompany:canManageCompany(),busy:authChecking||busy||profileSaving,onNavigate:navigateSettings});
 if(accountView==='teams'){renderTeamV2(slot);return;}
 if(accountView==='catalog'){renderCatalog(slot);return;}
 if(accountView==='integrations'){renderIntegrationsSettings(slot);return;}
 if(['company','documents','notifications','teams'].includes(accountView)){renderManagedSettings(slot);return;}
 if(accountView==='calendar'){slot.replaceChildren(renderGoogleConnections({document:root.ownerDocument,onClose:closeAccountSettings}));return;}
 if(accountView==='security'){placeSelfSecurity(slot);return;}
 renderOwnProfileSettings(slot);
}
function renderOwnProfileSettings(slot){
 if(profileState.ownerId!==state.user.id&&profileState.status!=='idle')profileState={status:'idle'};
 if(profileState.status==='idle')loadAccountProfile();
 renderProfileSettings({root:slot,user:state.user,access,accessLabel:access==='scoped'?'Permisos por empresa':access==='no_access'?'Sin acceso a empresas':undefined,profileState,photoUrl:currentAccountPhotoUrl(),photoControls:renderAccountPhotoControls(),draft:profileDraft,busy:profileSaving,message:profileMessage,error:profileError,onDraft:value=>{profileDraft={...value};},onSave:value=>{void saveAccountProfile(value);},onReload:()=>{if(profileSaving)return;profileState={status:'idle'};profileMessage='';profileError=false;render();},onDiscard:()=>{if(profileSaving||profileState.status!=='ready')return;profileDraft={...profileValues(profileState.profile)};profileMessage='Cambios descartados.';profileError=false;render();},onClose:closeAccountSettings,onSecurity:()=>openAccountSettings('security')});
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
function validServiceRoute(route){return route&&route.owner===state.user?.id&&route.epoch===epoch&&route.projectId===projectContextId&&route.firmKey===companyKey&&canManageCompany();}
function openCompanyService(service,{taskId=null}={}){
 if(authChecking||busy||profileSaving||!canManageCompany())return;
 const current=sourceData.services.find(row=>row.id===service?.id&&row.project_id===projectContextId&&row.firm_key!=='casa_norte');if(!current)return;
 const back={projectId:projectContextId,companyKey,globalSection,adminSection,serviceId,serviceView:structuredClone(serviceView[projectContextId]||{})};
 if(companyKey!==current.firm_key)companyNavigation?.selectCompany(current.firm_key);
 companyKey=current.firm_key;data=projectWorkspaceSnapshot(sourceData,companyKey);projectId=current.project_id;serviceId=current.id;globalSection='projects';adminSection=taskId?'processes':'services';accountView=null;createFlow=null;createSelection=null;workspaceOpen=false;closeWorkspace();
 const route={owner:state.user.id,epoch,projectId:current.project_id,serviceId:current.id,firmKey:current.firm_key,back};
 if(taskId){serviceEditContext=null;serviceTaskEditContext={...route,taskId};}else{serviceTaskEditContext=null;serviceEditContext=route;}
 render();focusHeading();
}
function returnFromCompanyService(){
 const route=serviceEditContext||serviceTaskEditContext;if(!validServiceRoute(route)||authChecking||busy)return;
 const back=route.back;serviceEditContext=null;serviceTaskEditContext=null;
 if(companyKey!==back.companyKey)companyNavigation?.selectCompany(back.companyKey);
 companyKey=back.companyKey;projectContextId=back.projectId;data=projectWorkspaceSnapshot(sourceData,companyKey);projectId=back.projectId;serviceId=back.serviceId;globalSection=back.globalSection;adminSection=back.adminSection;serviceView[projectId]=structuredClone(back.serviceView);render();focusHeading();
}
function openCompanyServiceTasks(service){
 if(authChecking||busy||profileSaving||!canManageCompany())return;
 const row=sourceData.services.find(s=>s.id===service?.id&&s.project_id===projectContextId&&s.firm_key!=='casa_norte');if(!row)return;
 serviceEditContext=null;serviceTaskEditContext=null;
 if(companyKey!==row.firm_key)companyNavigation?.selectCompany(row.firm_key);
 companyKey=row.firm_key;projectId=row.project_id;serviceId=row.id;data=projectWorkspaceSnapshot(sourceData,companyKey);adminSection='processes';globalSection='projects';accountView=null;createFlow=null;createSelection=null;
 projectTaskView[projectId]={...(projectTaskView[projectId]||{}),source:'services',serviceId:row.id,tab:'active',showSubtasks:true};render();focusHeading();
}
function renderCompanyServiceEditor(){
 const route=serviceEditContext,project=sourceData.projects.find(p=>p.id===route.projectId),service=sourceData.services.find(v=>v.id===route.serviceId&&v.project_id===route.projectId&&v.firm_key===route.firmKey),instance=workspaceInfo().instances.find(i=>i.service_id===service?.id);
 serviceGuard.restore();const guard=serviceGuard.getState();
 if(route.started&&!guard.pending&&!guard.busy&&service?.revision>route.started.revision&&instance?.state===route.started.state&&(service.start_on||'')===route.started.start_on){route.draft=null;route.started=null;}
 let draft=route.draft;if(service&&instance&&!draft){draft={id:service.id,state:instance.state,start_on:service.start_on||'',revision:service.revision,instance_revision:instance.revision,template_revision:instance.template_revision};route.draft=draft;}
 const stale=Boolean(draft&&service&&(draft.revision!==service.revision||draft.instance_revision!==instance?.revision||draft.template_revision!==instance?.template_revision));
 const active=()=>validServiceRoute(route)&&serviceEditContext===route;
 root.replaceChildren(renderServiceInstanceView({document:root.ownerDocument,firmLabel:FIRMS[route.firmKey],projectTitle:project?.title||'',service:service&&instance?{...service,materialized:instance.materialized,stage_count:sourceData.stages.filter(t=>t.service_id===service.id).length,task_count:sourceData.tasks.filter(t=>sourceData.stages.some(g=>g.id===t.stage_id&&g.service_id===service.id)).length}:null,draft,busy:authChecking||busy||profileSaving||guard.busy,canEdit:canManageCompany()&&!guard.blocked,stale,message:stale?'El servicio cambió. Conservamos tu borrador; descártalo para usar la versión actual.':guard.message||message,isCurrent:active,
 onBack:returnFromCompanyService,onTasks:()=>openCompanyServiceTasks(service),onRefresh:()=>{if(active()&&!busy)void reload();},onDiscard:()=>{if(active()&&!busy&&!guard.blocked){route.draft=null;render();}},
 onDraft:value=>{if(active()&&!busy&&!stale&&value.id===service?.id&&value.revision===draft?.revision)route.draft=structuredClone(value);},
 onSave:value=>{if(!active()||authChecking||busy||stale||guard.blocked||!service||!instance||value.id!==service.id||value.revision!==service.revision)return;if(serviceGuard.start({id:service.id,projectId:project.id,template:{...instance.snapshot,id:instance.template_id,revision:instance.template_revision},selection:{state:value.state,start_on:value.start_on||null},expectedRevision:value.revision}))route.started={revision:value.revision,state:value.state,start_on:value.start_on||''};}
 }));
 if(guard.pending){const q=button('Consultar resultado',()=>void serviceGuard.query(),true);q.disabled=authChecking||busy;root.append(q);}
}
function renderServiceTaskEditor(){
 const route=serviceTaskEditContext,project=sourceData.projects.find(p=>p.id===route.projectId),row=sourceData.tasks.find(t=>t.id===route.taskId&&sourceData.stages.some(g=>g.id===t.stage_id&&g.service_id===route.serviceId));
 if(!project||!row){root.replaceChildren(notice('La tarea ya no está disponible en este servicio.',true),button('Volver al proyecto',returnFromCompanyService,true));return;}
 root.replaceChildren(button('Volver al proyecto',returnFromCompanyService,true),renderProjectTasks({document:root.ownerDocument,project,services:sourceData.services.filter(s=>s.id===route.serviceId),stages:sourceData.stages,tasks:sourceData.tasks,focusedTaskId:row.id,assigneeOptions:workspaceInfo().assignee_options||[],clientAssignable:workspaceInfo().clients.some(c=>c.id===project.client_id&&c.active!==false&&c.status!=='archived'),view:route.view||{phase:'all'},busy:authChecking||busy||profileSaving,nowDate:today(),onViewChange:value=>{if(validServiceRoute(route))route.view=value;},onSave:(task,input)=>{if(!validServiceRoute(route)||busy)return;void writeWorkspace(()=>api.updateTaskWithDetails(task,input),r=>sourceData.tasks.some(t=>t.id===r.id&&t.revision===r.revision&&t.status===r.status),()=>{route.view={phase:'all'};});}}));
 if(message)root.prepend(notice(message));
}
function operationalData(base=data,{projectKey=projectContextId,firm=companyKey}={}){
 const empty={projects:base?.projects||[],tasks:[]};
 if(!canManageCompany()||!operationalWorkspace)return empty;
 const snapshot=operationalWorkspace.datasets(),keys=Object.keys(FIRMS).filter(k=>k!=='casa_norte'),allowed=firm==='portfolio'?keys:[firm];
 const operationalTasks=snapshot.tasks.filter(t=>allowed.includes(t.firm_key)&&(!projectKey||t.project_id===projectKey));
 const projects=new Map((base?.projects||[]).map(row=>[row.id,row]));
 for(const row of snapshot.projects)if(row.firms.some(k=>allowed.includes(k))&&(!projectKey||row.id===projectKey))projects.set(row.id,{...row,...projects.get(row.id),firms:row.firms.filter(k=>allowed.includes(k))});
 return {projects:[...projects.values()],tasks:operationalTasks};
}
function openOperationalTask(task,target={}){
 taskNoteOrigin=null;
 if(authChecking||busy||profileSaving||!canManageCompany())return;
 const id=target.taskId||task?.id,firm=target.firmKey||task?.firm_key;
 shell?.closeCreate(false);accountView=null;clearClientPreview();closeWorkspace();workspaceOpen=false;
 operationalWorkspace.openTask(id,firm);render();
}
function openOperationalCreate(){
 taskNoteOrigin=null;
 if(authChecking||busy||profileSaving||!canManageCompany())return;
 shell?.closeCreate(false);accountView=null;clearClientPreview();closeWorkspace();workspaceOpen=false;
 operationalWorkspace.openCreate({projectId:projectContextId||projectId||null,...(companyKey!=='portfolio'?{firmKey:companyKey}:{})});render();
}
function selectedProject(){return ['admin','staff'].includes(access)&&state.status==='ready'&&sourceData?.projects?.find(p=>p.id===projectContextId&&(access==='staff'||p.status==='active'))||null;}
function clearOverviewRead(){++overviewRead;overviewSession=null;overviewState={status:'idle',snapshot:null};}
function resetVisionProjectView(){if(!state.user?.id)return;const key='vision-home:'+state.user.id,view=drafts.get(key);if(view&&view.projectId!==projectContextId)drafts.set(key,{...view,projectId:projectContextId,profileEditing:false,billingEditingServiceId:null,einVisible:false});}
function setProjectContext(id){if(projectContextId===id)return;sharedOverviewTab='summary';clearVisionHome();clearProjectGallery();clearClientPreview();closeSignatureWizard();signatureInitialDraft=null;closeWorkspace();workspaceOpen=false;clearOverviewRead();projectContextId=id;resetVisionProjectView();++companyContextRevision;if(access==='admin'&&sourceData)data=projectWorkspaceSnapshot(sourceData,companyKey);}
function canNavigateProjectCompanies(){return state.status==='ready'&&Boolean(sourceData)&&Boolean(data)&&(canManageCompany()||access==='staff'&&staffContextConfirmed);}
function projectPicker({company=null,section=null,home=false}={}){
 serviceEditContext=null;serviceTaskEditContext=null;
 if(operationalWorkspace?.isOpen())operationalWorkspace.close();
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
 if(section==='documents'){if(access!=='admin')return;openFilesHub();}
}
function selectStaffProject(id){if(authChecking||busy||profileSaving||access!=='staff'||!staffContextConfirmed||!sourceData.projects.some(p=>p.id===id))return;const firm=pendingCompanyKey;setProjectContext(id);pendingCompanyKey=null;pendingProjectSection=null;if(firm)requestProjectCompany(firm);else openSharedOverview();}
function overviewContextCurrent(session){return !disposed&&overviewSession===session&&state.status==='ready'&&['admin','staff'].includes(access)&&canNavigateProjectCompanies()&&session.owner===state.user?.id&&session.epoch===epoch&&session.project===projectContextId&&session.company===companyKey&&session.context===companyContextRevision&&globalSection==='overview'&&!accountView&&!clientPreview&&Boolean(selectedProject());}
async function loadSharedOverview(session=overviewSession){
 if(!session||!overviewContextCurrent(session))return;const read=++overviewRead,current=()=>overviewContextCurrent(session)&&overviewRead===read;overviewState={status:'loading',snapshot:null};
 try{const result=await overviewApi.loadProject(session.project,current);if(!current())return;overviewState={status:'ready',snapshot:result};}catch(error){if(!current())return;overviewState={status:'error',snapshot:null,message:error?.message||'No se pudo consultar la sección Overview.'};if(error?.denied===true){adminContextConfirmed=false;staffContextConfirmed=false;clearOverviewRead();clearVisionHome();clearProjectGallery();clearClientPreview();sourceData=null;data=null;disposeCompanyNavigation();ensureShell();root.replaceChildren(notice('Actualizando el acceso del portal…'));void reload();return;}}
 if(current())render();
}
function visibleFilesData(snapshot){
 if(!snapshot)return snapshot;
 const paused=new Set((snapshot.services||[]).filter(row=>row.firm_key==='casa_norte').map(row=>row.id));
 return {...snapshot,services:(snapshot.services||[]).filter(row=>row.firm_key!=='casa_norte'),sharing:{...snapshot.sharing,documents:(snapshot.sharing?.documents||[]).filter(row=>!paused.has(row.service_id))}};
}
function fileClientDirectory(snapshot){
 if(!canManageCompany()||!Array.isArray(snapshot?.projects))return null;
 const projection=canonicalProject?.getProjection(),rawClients=new Map((workspaceInfo().clients||[]).map(row=>[row.id,row]));
 const clients=new Map(),clientProjects=[];
 for(const project of snapshot.projects){
  let key=project.client_id,name=rawClients.get(key)?.full_name||rawClients.get(key)?.display_name||rawClients.get(key)?.name;
  if(projection){try{key=canonicalProject.pickerValues(project).client_id;name=projection.clients.find(row=>row.id===key)?.full_name||projection.clients.find(row=>row.id===key)?.display_name;}catch{continue;}}
  if(typeof key!=='string'||typeof name!=='string'||!name.trim())continue;
  clients.set(key,{id:key,display_name:name});clientProjects.push({project_id:project.id,client_id:key});
 }
 return {clients:[...clients.values()],clientProjects};
}
function projectFilesExplorer(project,{overview=false}={}){
 const slot=el('section',{'aria-label':'Carpetas del proyecto'});
 if(!canManageCompany()||project.id!==projectContextId){slot.append(notice('No se confirmó el acceso a los archivos de este proyecto.',true));return slot;}
 slot.append(projectFilesHost.render(root.ownerDocument));if(projectFilesHost.getState().phase==='idle')void projectFilesHost.open();return slot;
}

function renderOverviewFilesPanel(project){
 const panel=el('section',{'aria-label':'Archivos del proyecto'});
 if(project&&canManageCompany())panel.append(projectFilesExplorer(project,{overview:true}));
 return panel;
}
function renderSharedOverview(){
 if(!selectedProject()){projectPicker({section:'overview'});return;}
 if(!overviewSession)overviewSession={owner:state.user.id,epoch,project:projectContextId,company:companyKey,context:companyContextRevision};const session=overviewSession;
 const snapshot=overviewState.snapshot,project=snapshot?.projects.find(p=>p.id===projectContextId)||null,services=(snapshot?.services||[]).filter(v=>companyKey==='portfolio'||v.firm_key===companyKey);
 root.replaceChildren(renderProjectOverview({development:mode=>development(root.ownerDocument,client,project,mode,session),onOpenFirm:requestProjectCompany,document:root.ownerDocument,project,services,loadState:overviewState,busy:authChecking||busy||profileSaving,operationalTasks:operationalData(sourceData).tasks,onOperationalTask:openOperationalTask,
   getView:()=>project?sharedOverviewViews.get(project.id):null,
   onViewChange:next=>{if(!authChecking&&!busy&&overviewContextCurrent(session)&&project&&next?.projectId===project.id)sharedOverviewViews.set(project.id,structuredClone(next));},
   activeTab:sharedOverviewTab,onTabChange:tab=>{if(!authChecking&&!busy&&overviewContextCurrent(session))sharedOverviewTab=tab;},
   allowedFirmKeys:Object.keys(FIRMS).filter(key=>key!=='casa_norte'&&(companyKey==='portfolio'||key===companyKey)),nowDate:today(),
   details:access==='admin'?{services:sourceData.services.filter(row=>row.project_id===projectContextId&&row.active&&row.firm_key!=='casa_norte'),stages:sourceData.stages,tasks:sourceData.tasks}:null,
   permissions:{billing:access==='admin',notes:access==='admin',files:access==='admin'},
   panels:access==='admin'?{billing:()=>{const slot=el('section');renderBillingOverview({root:slot});return slot;},notes:()=>{const slot=el('section');if(project)renderProjectNotes(project,slot);return slot;},files:()=>renderOverviewFilesPanel(project)}:{},
   onRefresh:()=>{if(overviewContextCurrent(session)){overviewState={status:'idle',snapshot:null};render();}},onChangeProject:()=>projectPicker({company:companyKey==='portfolio'?null:companyKey,section:'overview'})}));
 if(companyKey!=='portfolio')root.prepend(el('p',{class:'unara-project-context-note',text:FIRMS[companyKey]+' · Solo lectura'}));
 if(overviewState.status==='idle')void loadSharedOverview(session);
 appendBoard(project);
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
 galleryElement=renderProjectGallery({document:root.ownerDocument,projects:operationalData(data).projects,projectFirmKeys:new Map(operationalWorkspace.datasets().projects.map(p=>[p.id,p.firms])),operationalTasks:operationalData(data).tasks,clients:workspaceInfo().clients,services:sourceData.services,stages:sourceData.stages,tasks:sourceData.tasks,covers:galleryCovers,photoState:galleryPhotoState,view:galleryView,busy:authChecking||busy||profileSaving,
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
 serviceEditContext=null;serviceTaskEditContext=null;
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
 serviceEditContext=null;serviceTaskEditContext=null;
 if(section==='overview'){openSharedOverview();return;}if(section==='projects'){projectPicker();return;}
 if(!selectedProject()){projectPicker({company:companyKey==='portfolio'?null:companyKey,section:section==='documents'?'documents':null});return;}
 if(access==='staff'){globalSection='overview';projectId=null;accountView=null;clearOverviewRead();render();focusHeading();return;}
 accountView=null;
 if(section==='home'){if(companyKey==='legalkey'){lkView={...lkView,projectId:projectContextId};openLkSection('home');return;}if(companyKey==='amplify'){amView={...amView,projectId:projectContextId};openAmplifySection('summary');return;}closeWorkspace();workspaceOpen=false;projectId=null;serviceId=null;globalSection='projects';adminHomeView='home';createSelection=null;createFlow=null;pendingCreateTarget=null;message='';render();focusHeading();return;}
 if(section==='notes'){shell?.closeCreate(false);closeWorkspace();workspaceOpen=false;globalSection='notes';projectId=null;serviceId=null;createSelection=null;projectCreateOpen=false;createFlow=null;message='';render();focusHeading();return;}
 if(section==='tasks'){closeWorkspace();workspaceOpen=false;globalSection='projects';projectId=projectContextId;serviceId=null;adminSection='processes';createSelection=null;createFlow=null;render();focusHeading();return;}
 if(section==='documents'){openProjectFilesInContext();return;}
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
function defaultFilesView(category='clients'){return {screen:category==='clients'?'clients':category==='projects'?'projects':'files',category,clientId:null,projectId:'all',folderKey:'all',query:'',indexQuery:'',documentId:null,page:1,sort:category==='recent'?'date':'name',direction:category==='recent'?'desc':'asc'};}
function syncContextNavigation(){
 const visible=!['overview','clients'].includes(globalSection)&&!clientPreview&&access==='admin'&&adminContextConfirmed&&Boolean(data)&&Boolean(sourceData)&&!accountView&&!projectCreateOpen&&!projectCreatePending&&!createSelection&&!(projectId&&adminSection==='settings');
 shell?.setContextNavigation(visible,busy||profileSaving);
 if(!visible||!shell?.contextSlot)return;
 const entry=(key,label,active=false,enabled=true,hint)=>({key,label,active,enabled,hint});
 let kind='overview',label='Home de UNARA',items=[];
 if(globalSection==='documents'){
  kind='files';label='Carpetas de archivos';
  const category=['clients','projects','all','internal','recent'].includes(documentsView.category)?documentsView.category:'clients';
  items=[entry('files:clients','Clientes',category==='clients'||category==='projects'),entry('files:all','Todos los archivos',category==='all'),entry('files:internal','Internos',category==='internal',access==='admin'),entry('files:recent','Recientes',category==='recent')];
 }else if(companyKey==='legalkey'&&!projectId){kind='legalkey';label='Secciones de LegalKey';items=LK_SECTIONS.map(([key,name])=>entry('lk:'+key,name,lkCurrentSection()===key));
 }else if(globalSection==='projects'&&companyKey==='portfolio'&&!workspaceOpen&&projectId&&data.projects.some(project=>project.id===projectId)){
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
  shell.contextSlot.replaceChildren();shell.setContextNavigation(false);return;
 }else items=[entry('home:overview','Panorama General',adminHomeTab==='overview'),entry('home:tasks','Tareas del Equipo',adminHomeTab==='tasks'),entry('home:gantt','Gantt UNARA',adminHomeTab==='gantt')];
 renderContextNavigation({root:shell.contextSlot,label,kind,items,onNavigate:openContextSection,date:items.some(item=>item.key==='home:overview')?today():null});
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
  const category=key.slice(6);if(profileSaving||!['clients','all','projects','internal','recent'].includes(category)||category==='internal'&&access!=='admin')return;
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
 const section=amCurrentSection();
 if(['internal_users','subs_vendors','invoices','notification_history','client_updates','plans_specs','videos'].includes(section)){
  const project=selectedProject(),user=state.user.id,ticket=epoch;
  const service=sourceData.services.find(s=>s.project_id===project?.id&&s.active&&s.firm_key==='amplify');
  const current=()=>authContextCurrent(ticket,user)&&!authChecking&&canManageCompany()&&companyKey==='amplify'&&project?.id===projectContextId&&section===amCurrentSection();
  root.replaceChildren(button((project?.title||'Elegir obra')+' ▾',()=>projectPicker({company:'amplify'})));
  if(!service||!current()){root.append(notice('Selecciona una obra con el servicio de Amplify activo.'));return;}
  root.append(amplifyDesk({client,project,service,owner:user,current,initial:section}));
  return;
 }
 if(amCurrentSection()==='daily_logs'){root.replaceChildren(button((selectedProject()?.title||'Elegir obra')+' ▾',()=>projectPicker({company:'amplify'})),amDailyController.render(root.ownerDocument));return;}
 if(amView.projectId&&!data.projects.some(project=>project.id===amView.projectId))amView={projectId:null};
 root.replaceChildren(renderAmplifyWorkspace({document:root.ownerDocument,section:amCurrentSection(),onSection:openAmplifySection,onChangeProject:()=>projectPicker({company:'amplify'}),data,workspaceInfo:workspaceInfo(),view:amView,busy:authChecking||busy||profileSaving,
 onProjectSelect:id=>{if(authChecking||busy||profileSaving||id!==projectContextId)return;if(id&&!data.projects.some(project=>project.id===id))return;amView={projectId:id||null};render();focusHeading();},
 onOpenProject:openAdminProject,
 onOpenFiles:id=>{if(authChecking||busy||profileSaving)return;if(id){openDocumentProject(id);return;}goGlobal('documents');},
 onOpenTasks:id=>{if(authChecking||busy||profileSaving)return;openWorkspace({firm:'amplify',...(id?{projectId:id}:{})});}
 }));
 if(['tasks','schedule'].includes(section)&&selectedProject())appendBoard(selectedProject(),section==='tasks'?'Tareas':'Gantt');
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
 return ownProfileIdentity({user,profile});
}
function ensureShell(){
 ensureAccountPhoto();
 if(!shell){root=outerRoot;shell=createPortalShell({root:outerRoot,admin:access==='admin',userEmail:state.user?.email||'',...accountAvatarNames(),userPhotoUrl:currentAccountPhotoUrl(),createAvailability:{client:true,contract:true,signature_request:true,charge:false,progress:true,client_request:true},onNavigate:section=>['projects','overview','documents'].includes(section)&&access!=='client'?projectRailSection(section):goGlobal(section),onCreate:beginCreate,onRefresh:refreshCurrent,onSignOut:()=>auth.signOut(),searchable:access==='admin',getFeed:()=>{if(clientPreview||!ownAccountReady()||authChecking||!['admin','staff'].includes(access))return null;
 const op=operationalData(data);
 return {readIndependent(f,p){return client.rpc('unara_v1311_operational_history',{owner_id:this.owner,f,p})},readEvents(f,p){return client.rpc('unara_v139_operations',{owner_id:this.owner,f,p,op:'read',arg:{},request:crypto.randomUUID()})},today:today(),data:{...data,projects:op.projects},owner:state.user.id,email:state.user.email,
  openProject:openAdminProject,openTask:openHomeTask,openIndependent:openOperationalTask,
  clientFor:id=>{const cid=data.projects.find(p=>p.id===id)?.client_id;return cid&&data.clients?.find(c=>c.id===cid)?.display_name;},
  operationalTasks:op.tasks,firmScope:companyKey==='portfolio'?'all':companyKey};
 },onAccountNavigate:openAccountSettings,onClientPreviewToggle:toggleClientPreview});}
 root=shell.content;root.setAttribute('data-access',access||'loading');root.setAttribute('data-company',['admin','staff'].includes(access)?companyKey:'client');if(projectContextId)root.setAttribute('data-project-context',projectContextId);else root.removeAttribute('data-project-context');
 shell.setState({canNavigateCompanies:canNavigateProjectCompanies(),staff:access==='staff',readOnlyOverview:globalSection==='overview',contextCompany:selectedProject()&&!accountView&&!clientPreview?companyKey:null,visionBrand:useVisionHeader(),active:access==='client'&&['files','documents'].includes(clientView.section)?'documents':globalSection,admin:access==='admin',userEmail:state.user?.email||'',...accountAvatarNames(),userPhotoUrl:currentAccountPhotoUrl(),busy:authChecking||busy||profileSaving||!data||(globalSection==='clients'&&clientDirectory?.getState().busy),canManageCompany:canManageCompany(),accountBlocked:Boolean(projectCreatePending),clientPreviewControlVisible:Boolean(selectedProject()&&!accountView&&!projectCreateOpen&&!clientPreview),clientPreviewAvailable:canPreviewProject(),clientPreviewActive:false,title:globalSection==='clients'?'Clientes':selectedProject()&&!accountView&&!projectCreateOpen&&!clientPreview?selectedProject().title:clientPreview?clientPreview.title:!data||!sourceData?'UNARA':createFlow==='signature_request'&&createSelection?'Solicitar firmas':accountView?'Settings':(access==='admin'&&companyKey!=='portfolio'?FIRMS[companyKey]+' · ':'')+(globalSection==='amplify'?(AMPLIFY_GROUPS.flatMap(group=>group.items).find(item=>item.key===amSection)?.label||'Summary'):globalSection==='lk'?(LK_SECTIONS.find(([key])=>key===lkSection)?.[1]||'Home'):globalSection==='notes'?'Notes':globalSection==='documents'?'Documentos':globalSection==='billing'?'Billing':globalSection==='timeline'?'Cronograma':projectId&&globalSection==='projects'&&!workspaceOpen&&!createSelection?data.projects.find(p=>p.id===projectId)?.title||'Proyecto':projectCreateOpen?'Crear proyecto':workspaceOpen?'Tareas':access==='admin'&&!projectId&&adminHomeView==='home'?(companyKey==='amplify'?'Summary':'Home'):'Proyectos')});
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
function openClientsDirectory({clientId,tab='details',createKind=null}={}){
 if(authChecking||busy||profileSaving||projectCreatePending||clientDirectory?.getState().busy||!canManageCompany())return;
 clearClientPreview();closeSignatureWizard();signatureInitialDraft=null;shell?.closeCreate(false);shell?.closeAccount(false);closeWorkspace();workspaceOpen=false;accountView=null;
 if(companyNavigation&&companyNavigation.getState().companyKey!=='portfolio')companyNavigation.selectCompany('portfolio');
 setProjectContext(null);projectId=null;serviceId=null;globalSection='clients';createSelection=null;createFlow=null;pendingCreateTarget=null;projectCreateOpen=false;message='';
 if(createKind==='client')void clientDirectory.openCreateClient();
 else if(createKind==='person')void clientDirectory.openCreateContact(clientId);
 else clientDirectory.open(clientId?{selectedClientId:clientId,tab}:{});
 render();focusHeading();return true;
}
function openDirectoryContact(clientId,key=null){
 if(authChecking||busy||profileSaving||!canManageCompany()||!canonicalProject?.getProjection()?.clients.some(row=>row.id===clientId))return;
 crmReturnProject=key?{key,projectId:key==='project:new'?null:projectId,owner:state.user.id,epoch}:null;
 openClientsDirectory({clientId,tab:'contacts',createKind:'person'});
}
function returnToProjectFromDirectory(){
 const back=crmReturnProject;
 if(!back||authChecking||busy||profileSaving||clientDirectory?.getState().busy||clientDirectory?.getState().pending||!canManageCompany()||back.owner!==state.user.id||back.epoch!==epoch)return;
 crmReturnProject=null;
 if(back.key==='project:new'){beginCreate('project');return;}
 const project=sourceData.projects.find(r=>r.id===back.projectId&&r.status==='active');
 if(project){openAdminProject(project.id);editProject(project);}
}
function goGlobal(section){
 serviceEditContext=null;serviceTaskEditContext=null;
 if(operationalWorkspace?.isOpen())operationalWorkspace.close();
 if(access==='client'){
  if(authChecking||busy||profileSaving||state.status!=='ready'||!data||!['projects','overview','documents'].includes(section))return;
  clearClientPreview();accountView=null;signatureView={projectId:null,documentId:null};
  const leavingWork=workspaceOpen&&Boolean(workspace);
  shell?.closeCreate(false);closeWorkspace();workspaceOpen=false;globalSection='projects';createSelection=null;createTaskProjectId=null;pendingCreateTarget=null;projectCreateOpen=false;adminHomeView='home';createFlow=null;requestTaskId=null;
  clientView={projectId:null,serviceId:null,section:section==='documents'?'files':section==='overview'?'overview':'projects'};
  if(leavingWork){root.replaceChildren(notice('Consultando proyectos…'));shell?.setState({active:section,busy:true});void reload();return;}
  render();focusHeading();return;
 }
 if(section==='clients'){crmReturnProject=null;openClientsDirectory();return;}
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
 if(kind==='task'){openOperationalCreate();return;}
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
 if(createSelection==='client-register'){createSelection=null;createFlow=null;openClientsDirectory();return;}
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
function openProjectFilesInContext(id=projectContextId){
 if(authChecking||busy||profileSaving||projectCreatePending||!canManageCompany()||id!==projectContextId||!data?.projects.some(p=>p.id===id))return;
 closeWorkspace();workspaceOpen=false;globalSection='projects';projectId=id;serviceId=null;adminSection='documents';accountView=null;createSelection=null;projectCreateOpen=false;createFlow=null;message='';render();focusHeading();
}
function openFilesHub(){
 if(authChecking||busy||profileSaving||projectCreatePending||!canManageCompany())return;
 setProjectContext(null);companyKey='portfolio';pendingCompanyKey=null;pendingProjectSection=null;
 if(companyNavigation?.getState().companyKey!=='portfolio')companyNavigation?.selectCompany('portfolio');
 data=projectWorkspaceSnapshot(sourceData,'portfolio');projectId=null;serviceId=null;goGlobal('documents');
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
// All CRM creation/link/profile mutations are routed through the V2 directory.
// Legacy portal V1 journal receipts are read-only inside createCrmDirectoryHost.
function clearClientRegistration(){crmReturnProject=null;if(createSelection==='client-register'){createSelection=null;createFlow=null;}}
function openClientRegistration({originKey=null}={}){
 if(authChecking||clientPreview||busy||profileSaving||projectCreatePending||!canManageCompany())return;
 crmReturnProject=originKey?{key:originKey,projectId:originKey==='project:new'?null:projectId,owner:state.user.id,epoch}:null;
 openClientsDirectory({createKind:'client'});
}
function requestCanonicalRender(){
 if(disposed||canonicalReloading||canonicalRenderQueued||!canManageCompany())return;
 const owner=state.user.id,ticket=epoch;canonicalRenderQueued=true;
 queueMicrotask(()=>{canonicalRenderQueued=false;if(!disposed&&!canonicalReloading&&authContextCurrent(ticket,owner)&&canManageCompany())render();});
}
function crmProjectMutationBlocked(){
 const state=canonicalProject?.getState();return Boolean(state&&(state.pending||state.busy||state.blocked&&state.hasProjection));
}
function projectWritesReady(){
 const p=canonicalProject?.getState(),d=clientDirectory?.getState();
 return canManageCompany()&&Boolean(p&&!p.blocked&&d?.canWriteProjects&&!d.busy&&!d.pending);
}
function sameProjectSelection(a,b){return (a?.client_id||null)===(b?.client_id||null)&&(a?.contact_id||null)===(b?.contact_id||null);}
function archiveRootActive(kind,id){return archiveStateFor(clientDirectory?.getArchiveState(state.user?.id),kind,id)?.archived===false;}
function pickerOptions(key,rawProject=null){
 const projection=canonicalProject?.getProjection();let previous=null;
 if(rawProject&&projection){try{previous=canonicalProject.pickerValues(rawProject);}catch{}}
 const visibleClients=(projection?.clients||[]).filter(row=>archiveRootActive('client',row.id)||row.id===previous?.client_id);
 const visibleContacts=(projection?.contacts||[]).filter(row=>(archiveRootActive('client',row.client_id)&&archiveRootActive('person',row.canonical_person_id))||row.client_id===previous?.client_id&&row.id===previous?.contact_id);
 return {
 clients:visibleClients,contacts:visibleContacts,clientDraft:drafts.get(key+':picker')||{},
 onClientDraft:value=>{if(!busy&&!profileSaving&&!authChecking)drafts.set(key+':picker',structuredClone(value));},
 onStartCreateClient:()=>openClientRegistration({originKey:key}),
 onCreateClient:()=>openClientRegistration({originKey:key}),
 onCanonicalSelectionChange:values=>{const previous=projectBindingDrafts.get(key);if(previous&&!sameProjectSelection(previous,values))projectBindingDrafts.delete(key);},
 renderBinding:({document,values,busy:fieldBusy})=>{
  if(!projection)return notice('Actualiza el directorio antes de elegir un contacto.');
  const previousDraft=projectBindingDrafts.get(key);if(previousDraft&&!sameProjectSelection(previousDraft,values))projectBindingDrafts.delete(key);
  const selected=projection.contacts.find(row=>row.id===values.contact_id),archived=Boolean(values.client_id&&!archiveRootActive('client',values.client_id)||selected&&!archiveRootActive('person',selected.canonical_person_id));
  const section=el('div',{},renderCanonicalProjectBinding({document,projection,values,project:rawProject,rawContactId:projectBindingDrafts.get(key)?.rawContactId,busy:fieldBusy||archived,onChange:rawContactId=>{if(!busy&&!profileSaving&&!authChecking&&!archived)projectBindingDrafts.set(key,{...values,rawContactId});}}));
  if(archived)section.append(notice('Esta asignación es histórica y está archivada. Puedes conservarla o elegir registros activos.'));
  if(values.client_id&&visibleClients.some(row=>row.id===values.client_id)&&archiveRootActive('client',values.client_id)){const add=button('Agregar contacto en Clientes',()=>openDirectoryContact(values.client_id,key),true);add.disabled=fieldBusy;section.append(add);}
  return section;
 }
 };}
function assertProjectArchiveSelection(rawProject,input,key){
 const projection=canonicalProject?.getProjection(),index=clientDirectory?.getArchiveState(state.user?.id);
 if(!projection||index?.complete!==true)throw Error('Actualiza el directorio antes de guardar.');
 const selected=projection.contacts.find(row=>row.id===input.contact_id),clientArchived=Boolean(input.client_id&&!archiveRootActive('client',input.client_id)),personArchived=Boolean(selected&&!archiveRootActive('person',selected.canonical_person_id));
 if(!clientArchived&&!personArchived)return;
 const previous=rawProject?canonicalProject.pickerValues(rawProject):null,binding=projectBindingDrafts.get(key)?.rawContactId;
 if(!previous||!sameProjectSelection(previous,input)||binding!==undefined&&binding!==rawProject.contact_id)throw Error('Elige un cliente y contacto activos. Las asignaciones archivadas solo pueden conservarse sin cambios.');
}
function stateOwnerForQuery(){return state.user?.id;}
function projectRecoveryNotice({visibleWhenBlocked=false}={}){
 if(!canManageCompany())return null;const state=canonicalProject?.getState(),directory=clientDirectory?.getState();if(!state||(!state.pending&&!(visibleWhenBlocked&&(state.blocked||directory?.pending||directory?.busy))))return null;
 const section=el('section',{class:'card','data-canonical-project-recovery':'true'},notice(state.message||'Actualiza el directorio para continuar.'));
 if(state.pending){const query=button('Consultar resultado',()=>void recoverCanonicalProject(),true);query.disabled=authChecking||busy||profileSaving||state.busy||!clientDirectory.getCapabilities(stateOwnerForQuery())?.can_project_select;const refresh=button('Actualizar lectura',()=>void reload(),true);refresh.disabled=authChecking||busy||profileSaving||state.busy;section.append(query,refresh);}
 else if(directory?.pending){section.append(notice('Hay una operación de Clientes pendiente de confirmar.'),button('Abrir Clientes',()=>openClientsDirectory(),true));}
 else{const refresh=button('Actualizar lectura',()=>void reload(),true);refresh.disabled=authChecking||busy||profileSaving||state.busy||Boolean(directory?.busy);section.append(refresh);}
 return section;
}
function projectReceiptReadback(row){
 if(!row)return 'unknown';
 try{return canonicalProject.readback(row);}catch{return 'unknown';}
}
function finishCanonicalProjectReceipt(receipt,{openCreated=false}={}){
 const row=sourceData?.projects?.find(p=>p.id===receipt.record.id);
 const proof=projectReceiptReadback(row);
 if(receipt.operation==='create'){
  // A terminal ledger receipt proves creation even if a later refresh sees a
  // different canonical group. Never expose another submit for that draft.
  drafts.delete('project:new');drafts.delete('project:new:picker');projectBindingDrafts.delete('project:new');projectCreateOpen=false;projectCreatePending=null;
  if(openCreated&&row?.status==='active'){setProjectContext(row.id);projectId=row.id;serviceId=null;globalSection='projects';createSelection=null;createFlow=null;accountView=null;adminSection='services';processEditProject=false;processFocusProjectId=row.id;}
 }else{
  const key='project:'+receipt.record.id+':edit';drafts.delete(key);drafts.delete(key+':picker');projectBindingDrafts.delete(key);
 }
 message=proof==='confirmed'?'Guardado.':proof==='later_revision'?'Se confirmó el guardado; el proyecto tiene una revisión posterior. Se muestran los datos actuales.':'Se confirmó el recibo de guardado; falta conciliar la ficha actual. Actualiza antes de editar.';
}
async function recoverCanonicalProject(){
 if(authChecking||busy||profileSaving||!canManageCompany()||!canonicalProject?.getState().pending)return;
 const owner=state.user.id,ticket=epoch,work={owner,ticket};canonicalProjectWork=work;const current=()=>canonicalProjectWork===work&&authContextCurrent(ticket,owner)&&canManageCompany();busy=true;
 try{render();const status=await canonicalProject.queryPending();if(!current()||!status?.found)return;finishCanonicalProjectReceipt(status.result);
  if(await reload(ticket)!==true||!current())return;finishCanonicalProjectReceipt(status.result,{openCreated:status.result.operation==='create'});
 }catch(error){if(current())message=error?.message||'No se pudo confirmar el resultado. Se conserva la referencia.';}
 finally{if(canonicalProjectWork===work){const repaint=current();canonicalProjectWork=null;busy=false;if(repaint&&data)render();}}
}
async function saveCanonicalProject(rawProject,input,{intent='manage',key}={}){
 if(authChecking||busy||profileSaving||!projectWritesReady())return;
 try{assertProjectArchiveSelection(rawProject,input,key);}catch(error){message=error.message;render();return;}
 const owner=state.user.id,ticket=epoch,work={owner,ticket};canonicalProjectWork=work;const current=()=>canonicalProjectWork===work&&authContextCurrent(ticket,owner)&&canManageCompany();let receipt=null;
 const attempt=rawProject?null:{id:crypto.randomUUID(),input:{...input},intent,acknowledged:false};
 if(attempt)projectCreatePending=attempt;
 busy=true;message='Guardando…';
 try{
  render();const row=rawProject?await canonicalProject.updateProject(rawProject,input,{bindingKey:key}):await canonicalProject.createProject(input,{id:attempt.id,bindingKey:key});
  if(!current())return;
  receipt=canonicalProject.receiptForProject(row.id)?.receipt||null;
  if(!receipt)throw Error('Falta el recibo confirmado del proyecto.');
  // A terminal receipt retires the original draft before any fallible refresh.
  // A failed refresh is not a new save attempt.
  finishCanonicalProjectReceipt(receipt);
  if(await reload(ticket)!==true||!current())return;
  finishCanonicalProjectReceipt(receipt,{openCreated:receipt.operation==='create'});
 }catch(error){
  if(current())message=receipt?'El servidor confirmó el guardado. Actualiza para consultar la ficha.':error?.message||'No se confirmó el guardado. Conserva la referencia.';
 }finally{
  if(canonicalProjectWork===work){const repaint=current();canonicalProjectWork=null;busy=false;if(projectCreatePending===attempt)projectCreatePending=null;if(repaint&&data){render();focusHeading();}}
 }
}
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
 onSelect:id=>{if(!available()||!templates.some(t=>t.id===id))return;catalogSelectedId=id;catalogMode='edit';catalogSelections.set(firm,id);message='';render();root.querySelector('[data-catalog-editor-heading]')?.focus();},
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
 onViewChange:value=>{if(!busy)serviceView[project.id]=value;},onEditProject:()=>editProject(project),onCatalog:id=>openCatalog(id,'project'),onManageService:service=>openCompanyService(service),canManageService:()=>canManageCompany(),onTasks:id=>{const service=sourceData.services.find(s=>s.id===id&&s.project_id===project.id);if(service)openCompanyServiceTasks(service);},
 onAdd:(template,input)=>{if(busy||serviceGuard.getState().blocked)return;const key='service:'+project.id+':'+template.id;let id;try{id=requestId(key,{template_id:template.id,...input});}catch(error){message=error.message;render();return;}serviceGuard.start({id,projectId:project.id,template,selection:input,expectedRevision:0});},
 onUpdate:(service,template,input)=>{if(busy||serviceGuard.getState().blocked)return;serviceGuard.start({id:service.id,projectId:project.id,template,selection:input,expectedRevision:service.revision});}
 }));
 if(serviceState.blocked){const query=button('Consultar resultado',()=>{void serviceGuard.query();},true);query.disabled=authChecking||busy||profileSaving||!serviceState.pending;root.append(el('section',{class:'card'},notice(serviceState.message||'Hay un servicio pendiente de confirmar.'),query));}
}
function appendBoard(project,initialMode){
 if(!project||!canManageCompany()||clientPreview||access!=='admin')return;
 const user=state.user.id,ticket=epoch,firm=companyKey;
 const current=()=>authContextCurrent(ticket,user)&&!authChecking&&!busy&&!profileSaving&&canManageCompany()&&!clientPreview&&project.id===projectContextId&&companyKey===firm;
 const board=siteBoard({initialMode,client,owner:user,project,services:sourceData.services.filter(s=>firm==='portfolio'||s.firm_key===firm),current,
 onStatus:async(t,next)=>{if(!current())throw Error('Confirma tu acceso.');return api.updateTask(t,next)},
 onRefresh:async()=>{if(current()){await reload();if(current())render()}}});
 if(initialMode&&root.firstElementChild?.firstElementChild){
  const frame=root.firstElementChild;
  frame.replaceChildren(frame.firstElementChild,board);
 }else root.prepend(board);
}
function renderTasks(project){
 const view=projectTaskView[project.id]||{},canonical=task=>sourceData.tasks.find(t=>t.id===task.id&&t.stage_id===task.stage_id&&t.revision===task.revision&&t.status===task.status&&sourceData.stages.some(g=>g.id===t.stage_id&&sourceData.services.some(v=>v.id===g.service_id&&v.project_id===project.id&&(companyKey==='portfolio'||v.firm_key===companyKey))));
 root.replaceChildren(renderProjectTaskWorkspace({document:root.ownerDocument,project,services:data.services,stages:data.stages,tasks:data.tasks,operationalTasks:operationalData(data).tasks,view,busy:authChecking||busy||profileSaving||operationalWorkspace.getState().busy,pending:operationalWorkspace.getState().hasPending,canCreate:!authChecking&&!busy&&!operationalWorkspace.getState().hasPending&&Object.entries(operationalWorkspace.datasets().states).some(([firm,st])=>(companyKey==='portfolio'||companyKey===firm)&&st.canManage===true&&st.snapshot?.projects.some(p=>p.id===project.id)),nowDate:today(),isCurrent:()=>!authChecking&&canManageCompany()&&project.id===projectContextId,onRefresh:async()=>{if(!authChecking&&!busy){await Promise.all([reload(),operationalWorkspace.refresh()]);render();}},
 onViewChange:value=>{if(!authChecking&&!busy)projectTaskView[project.id]=value;},onCreate:openOperationalCreate,
 canChangeServiceStatus:task=>canManageCompany()&&Boolean(canonical(task)),canEditServiceTask:()=>canManageCompany(),onEditServiceTask:task=>{const row=canonical(task),stage=row&&sourceData.stages.find(g=>g.id===row.stage_id),service=stage&&sourceData.services.find(s=>s.id===stage.service_id);if(service)openCompanyService(service,{taskId:row.id});},
 onSaveServiceStatus:(task,status)=>{if(authChecking||busy||!canManageCompany())return;const row=canonical(task);if(!row){message='La tarea cambió. Actualiza y revisa el borrador antes de guardar.';render();return;}return writeWorkspace(()=>api.updateTask(task,status),receipt=>sourceData.tasks.some(t=>t.id===receipt.id&&t.status===status&&t.revision===receipt.revision),()=>{delete projectTaskView[project.id]?.statusDrafts?.['service:'+task.id];});},
 canChangeOperationalStatus:task=>operationalWorkspace.canChangeStatus(task),canEditOperationalTask:task=>operationalWorkspace.datasets().states?.[task.firm_key]?.canManage===true,onEditOperationalTask:openOperationalTask,
 onSaveOperationalStatus:async(task,status)=>{const owner=state.user?.id,ticket=epoch,result=await operationalWorkspace.setStatus(task,status);if(result&&authContextCurrent(ticket,owner)&&canManageCompany()){const current=operationalWorkspace.datasets().tasks.find(t=>t.id===task.id&&t.firm_key===task.firm_key);if(current?.status===status&&current.revision>task.revision)delete projectTaskView[project.id]?.statusDrafts?.['operational:'+task.firm_key+':'+task.id];render();}}
 }));if(message)root.prepend(notice(message,message!=='Guardado.'&&message!=='Guardando…'));
 appendBoard(project);
}

function renderProjectNotes(project,target=root){
 if(!canManageCompany()||project.id!==projectContextId){target.replaceChildren(notice('No se confirmó el acceso a las notas de este proyecto.',true));return;}
 target.replaceChildren(projectNotesWorkspace.render({document:root.ownerDocument,legacyNotes:workspaceInfo().notes.filter(note=>note.project_id===project.id)}));
}
function projectNoteFirms(){
 if(!canManageCompany()||!projectContextId)return [];
 const firms=new Set(sourceData.services.filter(s=>s.project_id===projectContextId&&s.firm_key!=='casa_norte').map(s=>s.firm_key));
 for(const p of operationalWorkspace.datasets().projects)if(p.id===projectContextId)for(const key of p.firms)firms.add(key);
 return Object.keys(FIRMS).filter(key=>key!=='casa_norte'&&firms.has(key));
}
function noteAgreementToTask(value){
 if(authChecking||busy||profileSaving||!canManageCompany()||value?.projectId!==projectContextId||!projectNoteFirms().includes(value.firmKey)||typeof value.title!=='string')return;
 taskNoteOrigin={owner:state.user.id,epoch,projectId:value.projectId,firmKey:value.firmKey,title:value.title.slice(0,500),body:typeof value.body==='string'?value.body.slice(0,400):''};
 operationalWorkspace.openCreate({firmKey:value.firmKey,projectId:value.projectId,prefill:{title:value.title.slice(0,500)}});render();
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
   if(state.factors.length)card.append(el('details',{},el('summary',{text:'¿Cambiaste de celular?'}),el('p',{text:'Si conservas otro autenticador registrado, selecciónalo para entrar y configura el nuevo desde Settings. Si perdiste todos, solicita al administrador que verifique tu identidad y restablezca el segundo factor. Después vuelve a iniciar sesión para vincular el nuevo dispositivo. Nunca compartas códigos.'})));
   if(!state.factors.length){card.append(el('p',{class:'muted',text:'Si recibiste tu primera invitación, completa tu alta. Si Admin restableció tu 2FA, recupera tu autenticador.'}),button('Completar mi alta',()=>{if(state.status==='needs_mfa'&&!state.factors.length)root.ownerDocument.defaultView.location.assign('./activate.html');}),button('Recuperar mi autenticador',()=>{if(state.status==='needs_mfa'&&!state.factors.length)root.ownerDocument.defaultView.location.assign('./mfa-setup.html');},true));}
   if(state.factors.length){const f=el('form',{},field('Autenticador','factor','text',state.factors.map(x=>[x.id,x.friendly_name])),field('Código de seis dígitos','code'),el('button',{text:'Verificar',type:'submit'}));f.elements.code.inputMode='numeric';f.elements.code.autocomplete='one-time-code';f.onsubmit=e=>{e.preventDefault();void auth.verify(f.elements.factor.value,f.elements.code.value);f.elements.code.value='';};card.append(f);}
   card.append(button('Cerrar sesión',()=>auth.signOut(),true));return;
 }
 const f=el('form',{},field('Correo','email','email'),field('Contraseña','password','password'),el('button',{text:'Entrar',type:'submit'}));
 f.elements.email.required=true;f.elements.email.autocomplete='username';f.elements.password.required=true;f.elements.password.autocomplete='current-password';
 const enter=f.querySelector('button[type=submit]');
 f.onsubmit=e=>{
  e.preventDefault();if(enter.disabled)return;
  const email=f.elements.email.value,password=f.elements.password.value;
  f.elements.password.value='';enter.disabled=true;enter.textContent='Verificando…';
  Promise.resolve(auth.signIn(email,password)).finally(()=>{enter.disabled=false;enter.textContent='Entrar';});
 };
 card.append(f);
 if(state.message?.includes('Tu sesión finalizó')){
  card.append(el('p',{text:'Ingresa con la misma cuenta para retomar tu trabajo. Revisa tus borradores antes de volver a guardar.'}));
  f.elements.email.focus();
 }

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
   canonicalProject?.reset();clientDirectory?.reset();projectBindingDrafts.clear();teamV2Portal.adopt(freshAccess);if(freshAccess.kind==='scoped')void teamV2Portal.load();render();return true;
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
   const eligible=await overviewApi.resolveAccess(userId,isCurrent);if(!isCurrent()||!await waitForAuthContinuity(ticket,userId)||!isCurrent())return false;if(eligible===true&&freshAccess.kind==='legacy_overview'){result=await overviewApi.load(isCurrent);kind='staff';}else if(eligible===false&&freshAccess.kind==='client'){result=await clientRead.load(userId);kind='client';
    if(!isCurrent()||!await waitForAuthContinuity(ticket,userId)||!isCurrent())return false;
    try{result.clientRequests=await loadRequests(client,result,userId);}
    catch{result.clientRequests=[];result.requestsUnavailable=true;}
   }else throw Error('No se confirmó el acceso del portal.');}
  else throw Error('No se confirmó el acceso del portal.');
  if(!isCurrent()||!await waitForAuthContinuity(ticket,userId)||!isCurrent())return false;
  if(kind!=='admin'){
   if(accountView&&settingsAdminViews.has(accountView)){clearSettingsPanel();settingsDrafts.clear();accountView=null;}
   clearVisionHome();clearProjectGallery();clearClientPreview();closeSignatureWizard();signatureInitialDraft=null;
   drafts.clear();companyDrafts.clear();recentDocuments.clear();processDrafts.clear();catalogDrafts.clear();catalogSelections.clear();workspaceRequests.clear();serviceView={};projectTaskView={};documentsView=defaultFilesView();
   createSelection=null;createTaskProjectId=null;pendingCreateTarget=null;requestTaskId=null;createFlow=null;projectCreateOpen=false;projectCreatePending=null;workspaceOpen=false;closeWorkspace();adminTaskView={firm:'all',due:'all'};adminHomeTab='overview';sharedOverviewTab='summary';sharedOverviewViews.clear();projectFileViews.clear();workspaceInitialFilters={};
  }
  if(priorAccess!==kind)disposeCompanyNavigation();access=kind;adminContextConfirmed=kind==='admin';staffContextConfirmed=kind==='staff';sourceData=result;
  if(kind==='client'){globalSection='projects';projectId=null;serviceId=null;projectContextId=null;pendingCompanyKey=null;pendingProjectSection=null;companyKey='portfolio';disposeCompanyNavigation();companyDrafts.clear();}
  else if(projectContextId&&!result.projects.some(p=>p.id===projectContextId&&(kind==='staff'||p.status==='active'))){projectContextId=null;pendingCompanyKey=null;pendingProjectSection=null;companyKey='portfolio';projectId=null;serviceId=null;globalSection='projects';adminHomeView='projects';disposeCompanyNavigation();}
  if(!projectContextId&&companyKey!=='portfolio'){companyKey='portfolio';disposeCompanyNavigation();}
  data=kind==='admin'?projectWorkspaceSnapshot(result,companyKey):result;
  if(!data.projects.some(p=>p.id===projectId)){projectId=null;serviceId=null;}
  if(gallerySession)resetProjectGalleryData();if(visionSession)resetVisionData();clearOverviewRead();
  if(kind==='staff'){globalSection=projectContextId?'overview':'projects';projectId=null;serviceId=null;adminHomeView='projects';}
  if(kind==='admin'){
   canonicalReloading=true;
   try{const directoryRead=clientDirectory.loadDirectory();if(globalSection==='clients')render();const directory=await directoryRead;if(!isCurrent()||!await waitForAuthContinuity(ticket,userId)||!isCurrent())return false;if(directory)canonicalProject.adoptDirectory(directory);else canonicalProject.reset();}
   finally{canonicalReloading=false;}
  }else{canonicalProject?.reset();clientDirectory?.reset();projectBindingDrafts.clear();}
  if(!isCurrent())return false;
  render();return true;
 }catch{if(await waitForAuthContinuity(ticket,userId)&&isCurrent()){canonicalProject?.reset();clientDirectory?.reset();clearAccountPhoto();clearOverviewRead();clearVisionHome();clearProjectGallery();clearClientPreview();data=null;sourceData=null;adminContextConfirmed=false;staffContextConfirmed=false;disposeCompanyNavigation();ensureShell();shell.setState({busy:false});root.replaceChildren(el('section',{class:'card'},el('h1',{text:'No se pudo consultar el entorno'}),notice('No se pudo confirmar el acceso o la lectura. Actualiza para volver a consultar.',true),button('Reintentar consulta',()=>reload()),button('Cerrar sesión',()=>auth.signOut(),true)));}return false;}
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
  let selection=null;try{selection=canonicalProject.pickerValues(project);}catch{}
  if(!selection){root.replaceChildren(el('h1',{text:'Datos del proyecto'}),notice('Actualiza el directorio canónico para editar esta ficha.'),projectRecoveryNotice({visibleWhenBlocked:true})||button('Actualizar lectura',()=>void reload(),true));return;}
  root.replaceChildren(renderProjectEditor({document:root.ownerDocument,project,initialSelection:selection,values:drafts.get(key)?.values||{},busy:authChecking||busy||profileSaving||!projectWritesReady(),message,...pickerOptions(key,project),
   onDraft:values=>{if(!busy&&!profileSaving&&projectId===project.id)drafts.set(key,{values:{...values},context:drafts.get(key)?.context||{revision:project.revision,project:structuredClone(project)},open:true});},
   onBack:()=>{if(authChecking||busy||profileSaving)return;processEditProject=false;adminSection='services';message='';render();focusHeading();},
   onDiscard:()=>{if(authChecking||busy||profileSaving||canonicalProject?.getState().pending)return;drafts.delete(key);projectBindingDrafts.delete(key);message='Cambios descartados.';render();focusHeading();},
   onSubmit:input=>{if(authChecking||busy||profileSaving||!projectWritesReady()||projectId!==project.id)return;void saveCanonicalProject(drafts.get(key)?.context?.project||{...project,revision:drafts.get(key)?.context?.revision||project.revision},input,{key});}
  }));
  if(savedFocus){let target=savedFocus.name?[...root.querySelectorAll('[name]')].find(node=>node.name===savedFocus.name&&(node.type!=='radio'||node.value===savedFocus.value)):savedFocus.action?root.querySelector('[data-pe-action=\"'+savedFocus.action+'\"]'):savedFocus.heading?root.querySelector('h1'):null;if(target?.disabled)target=root.querySelector('h1');if(target){target.tabIndex=target.tagName==='H1'?-1:target.tabIndex;target.focus();if(target.type==='text'&&Number.isInteger(savedFocus.start))target.setSelectionRange(savedFocus.start,savedFocus.end);}}
}

function saveNewProject(input,intent){
 if(authChecking||busy||projectCreatePending||!projectWritesReady())return;
 void saveCanonicalProject(null,input,{intent,key:'project:new'});
}
function focusHeading(){const heading=root.querySelector('h1,h2');if(heading){heading.tabIndex=-1;heading.focus();}}
const ADMIN_SECTIONS=[['overview','Home'],['services','Servicios'],['processes','Tareas'],['documents','Archivos'],['notes','Notas']];
function adminGo(section,id=serviceId){if(authChecking||clientPreview||busy)return;serviceEditContext=null;serviceTaskEditContext=null;adminSection=section;serviceId=id;message='';render();focusHeading();}
// Return from the signing page in this tab only. Use the gallery's normal access checks.
let signatureReturnChecked=false;
function consumeSignatureReturn(){
 if(signatureReturnChecked||!canManageCompany()||authChecking||busy||profileSaving)return false;
 const win=outerRoot.ownerDocument?.defaultView;
 if(win?.location?.hash!=='#proyecto-firma')return false;
 signatureReturnChecked=true;
 let target;
 try{
  const key='unara:signature-return';
  target=JSON.parse(win.sessionStorage.getItem(key));
  win.sessionStorage.removeItem(key);
  win.history.replaceState(win.history.state,'',win.location.pathname+win.location.search);
 }catch{return false}
 const elapsed=Date.now()-target?.at;
 if(!target||target.owner!==state.user?.id||!Number.isFinite(elapsed)||elapsed<0||elapsed>120000||
    !sourceData.projects.some(p=>p.id===target.id&&p.status==='active'))return false;
 openAdminProject(target.id);
 return true;
}
function openAdminProject(id){
 if(authChecking||busy||profileSaving||!canManageCompany()||!sourceData.projects.some(p=>p.id===id&&p.status==='active'))return;
 const firm=pendingCompanyKey,section=pendingProjectSection;setProjectContext(id);pendingCompanyKey=null;pendingProjectSection=null;
 if(firm){requestProjectCompany(firm);if(section==='documents')openProjectFilesInContext(id);return;}
 if(!section||section==='overview'){openSharedOverview();return;}
 if(section==='documents'){openProjectFilesInContext();return;}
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
 const info=workspaceInfo(),projection=canonicalProject?.getProjection();
 let client=info.clients.find(c=>c.id===project.client_id)||null,contacts=info.contacts.filter(c=>c.client_id===project.client_id).map(c=>({...c,is_primary:c.id===project.contact_id})),otherProjects=sourceData.projects.filter(p=>p.client_id&&p.client_id===project.client_id&&p.id!==project.id);
 if(projection){try{const choice=canonicalProject.pickerValues(project);client=projection.clients.find(c=>c.id===choice.client_id)||null;contacts=projection.contacts.filter(c=>c.client_id===choice.client_id).map(c=>({...c,is_primary:c.id===choice.contact_id}));otherProjects=sourceData.projects.filter(p=>{if(p.id===project.id||!choice.client_id)return false;try{return canonicalProject.pickerValues(p).client_id===choice.client_id;}catch{return false;}});}catch{/* Core IDs remain untouched; incomplete projection cannot expand a display group. */}}
 root.replaceChildren(renderProjectHome({document:root.ownerDocument,project,client,contacts,otherProjects,services:sourceData.services,stages:sourceData.stages,tasks:sourceData.tasks,operationalTasks:operationalData(sourceData).tasks,onOperationalTask:openOperationalTask,documents:sourceData.sharing.documents,nowDate:today(),busy:authChecking||busy||profileSaving,onAssignClient:()=>assignProjectClient(project),onAddClient:()=>addProjectClient(project),onOpenProject:openAdminProject,onNavigate:(section,context={})=>{if(section==='billing'){openSharedOverview();return;}if(section==='tasks'){projectTaskView[project.id]={...(projectTaskView[project.id]||{}),service:context.serviceId||'all'};adminGo('processes',context.serviceId||null);return;}adminGo(section==='files'?'documents':'services',context.serviceId||null);}}));
 appendBoard(project);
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
 const activeInput=root?.ownerDocument.activeElement,operationalFocus=root?.contains(activeInput)&&activeInput?.hasAttribute('data-focus-key')?activeInput:null;
 const focusKey=operationalFocus?.getAttribute('data-focus-key'),focusOwner=state.user?.id,focusEpoch=epoch;
 let focusRange=null;try{if(Number.isInteger(operationalFocus?.selectionStart))focusRange=[operationalFocus.selectionStart,operationalFocus.selectionEnd];}catch{}
 renderPortalContent();
 if(focusKey&&!authChecking&&focusOwner===state.user?.id&&focusEpoch===epoch){const replacement=[...root.querySelectorAll('[data-focus-key]')].find(n=>n.getAttribute('data-focus-key')===focusKey);if(replacement&&!replacement.disabled){replacement.focus();if(focusRange)try{replacement.setSelectionRange(...focusRange);}catch{}}}
 if(!disposed&&!authChecking&&canManageCompany()&&!accountView&&operationalWorkspace.getState().hasPending&&!operationalWorkspace.isOpen()){const recovery=operationalWorkspace.renderLists(root.ownerDocument,{projectId:null});recovery.setAttribute('data-operational-recovery','true');root.querySelector('[data-operational-recovery]')?.remove();root.append(recovery);}
 if(disposed||authChecking||!canManageCompany()||!root||!root.isConnected)return;
 root.querySelector('[data-canonical-project-recovery]')?.remove();
 const recovery=projectRecoveryNotice({visibleWhenBlocked:projectCreateOpen||adminSection==='settings'&&Boolean(projectId)});
 if(recovery)root.prepend(recovery);
}
function renderPortalContent(){
 if(authChecking){authRenderDeferred=true;return;}
 if(state.status!=='ready')return;
 if(['scoped','no_access'].includes(access)){
  if(!accountView&&teamV2Portal.deferAccountRender())return;
  disposeShell();root=outerRoot;
  ensureAccountPhoto();if(profileState.status==='idle')loadAccountProfile();
  if(['profile','security'].includes(accountView)||['catalog','company'].includes(accountView)&&scopedSettingsFirms().length>0||accountView==='teams'&&canManageTeam()){scopedTeamHost=null;renderScopedSecurity();return;}
  disposeScopedSecurityShell();outerRoot.replaceChildren(teamV2Portal.render(outerRoot.ownerDocument));
  return;
 }
 disposeScopedSecurityShell();
 if(!data)return;
 if(canManageCompany())operationalWorkspace.ensureLoaded();
 if(operationalWorkspace?.isOpen()&&canManageCompany()){ensureShell();root.replaceChildren(operationalWorkspace.render(root.ownerDocument));if(taskNoteOrigin?.owner===state.user.id&&taskNoteOrigin.epoch===epoch&&taskNoteOrigin.projectId===projectContextId){const origin=el('aside',{class:'notice'},el('strong',{text:'Seguimiento de una nota interna'}),el('p',{text:taskNoteOrigin.body||taskNoteOrigin.title}),button('Volver a Notas',()=>{if(authChecking||busy||!operationalWorkspace.close())return;adminSection='notes';globalSection='projects';projectId=projectContextId;taskNoteOrigin=null;render();},true));root.prepend(origin);}return;}
 if(globalSection!=='clients'&&['admin','staff'].includes(access)&&companyKey!=='portfolio'&&!projectContextId&&accountView!=='security'){projectPicker({company:companyKey});return;}
 if(gallerySession&&!isProjectGalleryRoute())clearProjectGallery();
 if(visionSession&&!isVisionHomeRoute())clearVisionHome();
 if(overviewSession&&!overviewContextCurrent(overviewSession))clearOverviewRead();
 if(createSelection!=='signature-document'||!canManageCompany()){closeSignatureWizard();signatureInitialDraft=null;}
 ensureShell();
 if(accountView){renderAccountSettings();return;}
 if(globalSection==='clients'&&canManageCompany()){
  closeWorkspace();workspaceOpen=false;const directoryView=clientDirectory.render(root.ownerDocument);root.replaceChildren(directoryView);const directoryFolders=directoryView.querySelector('[data-menu2=clients]');if(directoryFolders){shell.contextSlot.replaceChildren(directoryFolders);shell.setContextNavigation(true,authChecking||busy||profileSaving);}
  if(crmReturnProject?.owner===state.user.id&&crmReturnProject.epoch===epoch){const back=button('Volver al proyecto',returnToProjectFromDirectory,true);back.disabled=authChecking||busy||profileSaving||Boolean(clientDirectory.getState().busy||clientDirectory.getState().pending);root.prepend(back);}
  if(clientDirectory.getState().status==='idle'&&!canonicalReloading)void clientDirectory.load();return;
 }
 if(access==='staff'){renderStaffPortal();return;}
 if(globalSection==='overview'&&access==='admin'){renderSharedOverview();return;}
 if(validServiceRoute(serviceEditContext)){renderCompanyServiceEditor();return;}
 if(validServiceRoute(serviceTaskEditContext)){renderServiceTaskEditor();return;}
 if(access==='admin'&&projectId&&adminSection==='processes'&&data.projects.some(p=>p.id===projectId)){renderTasks(data.projects.find(p=>p.id===projectId));return;}
 if(projectContextId&&companyKey!=='portfolio'&&!workspaceOpen&&!projectCreateOpen&&!projectCreatePending&&!createSelection&&!createFlow&&!sourceData.services.some(v=>v.project_id===projectContextId&&v.firm_key===companyKey&&v.active)){renderUncontractedCompany();return;}
 if(createSelection){closeWorkspace();renderCreateSelection();return;}
 if(access==='admin'&&companyKey==='legalkey'&&!workspaceOpen&&!projectCreateOpen&&!projectCreatePending&&!createFlow&&!pendingCreateTarget&&(globalSection==='lk'||globalSection==='timeline'||globalSection==='projects'&&(projectId?['overview','processes','timeline'].includes(adminSection):adminHomeView==='home'))){closeWorkspace();renderCurrentLk();lockCompanyProjectPicker();return;}
 if(access==='admin'&&companyKey==='amplify'&&!workspaceOpen&&!projectCreateOpen&&!projectCreatePending&&!createFlow&&!pendingCreateTarget&&(globalSection==='amplify'||globalSection==='projects'&&!projectId&&adminHomeView==='home')){closeWorkspace();renderCurrentAmplify();lockCompanyProjectPicker();return;}
 if(globalSection==='documents'){
  closeWorkspace();workspaceOpen=false;
  const filesData=access==='admin'?visibleFilesData(data):data;
  renderFileHub({root,data:filesData,admin:access==='admin',view:documentsView,downloadState,onDownload:access==='client'?downloadDocument:undefined,onOpenProject:openDocumentProject,onInspect:document=>rememberDocument(document,'details'),recentViews:fileHistory(),clientDirectory:fileClientDirectory(filesData),busy:authChecking||busy||profileSaving,onChangeView:next=>{documentsView={...next};syncContextNavigation();},onRefresh:()=>reload(),onClose:()=>goGlobal('projects')});return;
 }
 if(globalSection==='notes'&&access==='admin'){closeWorkspace();workspaceOpen=false;const project=selectedProject();if(project)renderProjectNotes(project);else projectPicker({company:companyKey==='portfolio'?null:companyKey});return;}
 if(globalSection==='billing'){projectPicker();return;}
 if(globalSection==='timeline'&&access==='admin'){closeWorkspace();workspaceOpen=false;renderCompanyTimeline();return;}
 if(workspaceOpen){renderWorkspace();return;}
 closeWorkspace();
 if(access==='client'){
  const snapshot=data,owner=state.user.id,ticket=epoch;
  const current=()=>authContextCurrent(ticket,owner)&&!authChecking&&access==='client'&&snapshot===data;
  renderClientView({root,data,view:clientView,onRequest:(id,kind,file)=>kind==='sign'?openSignature(client,snapshot,id,current,root,()=>reload()):receiveUpload(client,snapshot,id,kind,file,current),onNavigate:next=>{clientView=next;render();focusHeading();},onRefresh:()=>reload(),onSignOut:()=>auth.signOut(),onDownload:downloadDocument,downloadState,nowDate:today(),onOpenWorkspace:openWorkspace});
  const selected=data.projects.find(x=>x.id===clientView.projectId)||(!clientView.projectId&&data.projects.length===1?data.projects[0]:null);
  const ampService=selected&&data.services.find(x=>x.active&&x.project_id===selected.id&&x.firm_key==='amplify');
  if(ampService&&(!clientView.firmKey||clientView.firmKey==='amplify'))root.prepend(amplifyDesk({client,owner,project:selected,service:ampService,current,customer:true}));
  return;
 }
 root.replaceChildren();
 if(projectCreatePending&&busy){
  root.append(el('h1',{text:'Creando proyecto…'}),notice('Guardando y confirmando el recibo del proyecto. No se enviará otro guardado.'));return;
 }
 syncContextNavigation();
 if(projectCreateOpen){
  if(message)root.append(notice(message,message!=='Guardado.'&&message!=='Guardando…'));
  const stored=drafts.get('project:new');
  root.append(renderProjectCreate({document:root.ownerDocument,values:stored?.values||{},step:stored?.step||'project',busy:authChecking||busy||profileSaving||!projectWritesReady(),...pickerOptions('project:new'),
   onChange:(values,step)=>{if(!busy&&!profileSaving&&!authChecking)drafts.set('project:new',{values,step,open:true});},
   onCancel:()=>{if(busy)return;projectCreateOpen=false;message='';render();},
   onDiscard:()=>{if(busy||canonicalProject?.getState().pending)return;drafts.delete('project:new');projectBindingDrafts.delete('project:new');projectCreateOpen=false;message='';render();},
   onSubmit:(input,{intent})=>{if(authChecking||busy||projectCreatePending||!projectWritesReady())return;saveNewProject(input,intent);}
  }));return;
 }
 if(!projectId){if(message)root.append(notice(message,message!=='Guardado.'&&message!=='Guardando…'));}
 const topTitle=el('div',{},el('p',{class:'eyebrow',text:'Administración'}),el('h1',{text:projectId?'Detalle del proyecto':'Proyectos'}));
 const top=el('div',{class:'portal-heading'},topTitle,el('div',{class:'row'},button('Todas las tareas',openWorkspace,true)));if(projectId&&adminSection==='documents'&&message)root.append(notice(message,message!=='Guardado.'&&message!=='Guardando…'));
 if(!projectId){
  const active=data.projects.filter(p=>p.status==='active');
  if(adminHomeView==='home'){
   if(companyKey==='portfolio'&&consumeSignatureReturn())return;
   if(companyKey==='vision_accounts'){renderCurrentVision();lockCompanyProjectPicker();return;}
   if(companyKey!=='portfolio'){
    root.append(renderWorkspaceHome({document:root.ownerDocument,data,companyLabel:FIRMS[companyKey],nowDate:today(),busy,onOpenProject:openAdminProject,onTask:openHomeTask,onAllTasks:()=>openWorkspace({firm:companyKey}),onProgress:()=>goGlobal('timeline'),onFiles:()=>goGlobal('documents')}));return;
   }
   root.append(renderAdminHome({document:root.ownerDocument,data:{...data,projects:operationalData(data).projects},operationalTasks:operationalData(data).tasks,onOperationalTask:openOperationalTask,nowDate:today(),busy,firmScope:companyKey==='portfolio'?'all':companyKey,scopeLabel:companyKey==='portfolio'?null:FIRMS[companyKey],
    tab:adminHomeTab,showNavigation:false,onTabChange:next=>{if(!authChecking&&!busy&&['overview','tasks','gantt'].includes(next)){adminHomeTab=next;render();focusHeading();}},
     taskView:adminTaskView,onTaskViewChange:next=>{adminTaskView={...next};},
    onCreateProject:()=>beginCreate('project'),onNewTask:canManageCompany()?()=>beginCreate('task'):undefined,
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
  root.append(projectFilesExplorer(project));
  if(createFlow==='contract'){
   const box=el('section',{class:'card'},el('h3',{text:'Registrar contrato PDF privado'})),file=field('Contrato PDF · hasta 10 MB','file','file');file.querySelector('input').accept='.pdf';file.querySelector('input').required=true;
   const key='project:'+project.id+':contract';box.append(addForm(key,'Registrar contrato PDF',[field('Título del contrato','title'),file],(input,base,isCurrent)=>{if(input.file?.type!=='application/pdf')throw Error('Selecciona un contrato PDF.');return clientAdmin.uploadDocument(project.id,null,input.file,{title:input.title,shared_with_client:false},isCurrent);}));root.append(box);
  }
  return;
 }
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
 projectFilesHost=createProjectFilesHost({client,storage:portalSessionStorage(),getContext:()=>({allowed:!disposed&&canManageCompany()&&Boolean(projectContextId)&&sourceData.projects.some(p=>p.id===projectContextId&&p.status==='active'),owner:state.user?.id,epoch,projectId:projectContextId,projectTitle:sourceData?.projects.find(p=>p.id===projectContextId)?.title||'',accessRevisionKey:selfAccessSnapshot?teamV2AccessFingerprint(selfAccessSnapshot):'',busy:authChecking||busy||profileSaving,blocked:Boolean(projectCreatePending)}),onChange:requestCanonicalRender,onDenied:requestCanonicalRender,waitForAuthorization:(owner,current)=>waitForAuthContinuity(epoch,owner).then(ok=>ok&&current())});
 projectNotesWorkspace=createProjectNotesWorkspace({client,storage:portalSessionStorage(),getContext:()=>({allowed:!disposed&&canManageCompany()&&Boolean(projectContextId)&&sourceData.projects.some(p=>p.id===projectContextId&&p.status==='active'),owner:state.user?.id,epoch,projectId:projectContextId,firmKeys:projectNoteFirms(),activeFirm:companyKey==='portfolio'?null:companyKey,accessRevisionKey:selfAccessSnapshot?teamV2AccessFingerprint(selfAccessSnapshot):'',busy:authChecking||busy||profileSaving,blocked:Boolean(projectCreatePending)}),onChange:requestCanonicalRender,onConvertTask:noteAgreementToTask,waitForAuthorization:(owner,current)=>waitForAuthContinuity(epoch,owner).then(ok=>ok&&current())});
 operationalWorkspace=createOperationalWorkspace({client,storage:portalSessionStorage(),
  getContext:()=>({owner:state.user?.id,epoch,allowed:!disposed&&canManageCompany(),firmKeys:Object.keys(FIRMS).filter(k=>k!=='casa_norte'),busy:authChecking||busy||profileSaving,blocked:Boolean(projectCreatePending),accessRevisionKey:selfAccessSnapshot?teamV2AccessFingerprint(selfAccessSnapshot):''}),
  onChange:()=>{if(state.status==='ready'&&canManageCompany())requestCanonicalRender();},
  waitForAuthorization:(owner,current)=>waitForAuthContinuity(epoch,owner).then(ok=>ok&&current())
 });
 teamV2Portal=createTeamV2PortalController({client,storage:portalSessionStorage(),
  getContext:()=>({owner:state.user?.id,epoch,allowed:!disposed&&state.status==='ready'&&['scoped','no_access'].includes(access)&&selfAccessSnapshot?.user_id===state.user.id&&selfAccessSnapshot.kind===access,email:state.user?.email||'',firstName:accountAvatarNames().userFirstName,lastName:accountAvatarNames().userLastName,photoUrl:currentAccountPhotoUrl(),busy:authChecking||busy||profileSaving}),
  onChange:()=>{if(state.status==='ready'&&['scoped','no_access'].includes(access))render();},onSignOut:()=>auth.signOut(),
  waitForAuthorization:(owner,ticket,current)=>waitForAuthContinuity(ticket,owner).then(ok=>ok&&current()),
  onRefreshAccess:()=>{if(authChecking)return;teamV2Portal.reset();selfAccessSnapshot=null;renderPortalLoading('Confirmando tus permisos…');void reload();},onManageTeam:()=>openAccountSettings('teams'),onSecurity:()=>openAccountSettings('security'),onSettings:()=>openAccountSettings('profile')});

 clientDirectory=createCrmDirectoryHost({client,storage:portalSessionStorage(),
  getContext:()=>({owner:state.user?.id,epoch,allowed:!disposed&&canManageCompany(),busy:authChecking||busy||profileSaving,blocked:crmProjectMutationBlocked(),projects:sourceData?.projects||[]}),
  waitForAuthorization:(owner,current)=>waitForAuthContinuity(epoch,owner).then(ok=>ok&&current()),
  onChange:requestCanonicalRender,
  onSnapshot:snapshot=>{if(canManageCompany())canonicalProject?.adoptDirectory(snapshot);},
  onDenied:directoryAccessDenied,
  onOpenProject:openAdminProject,onExit:()=>{if(crmReturnProject)returnToProjectFromDirectory();else projectPicker({home:true});},
  onApplied:()=>{if(canManageCompany()){canonicalProject?.reset();const owner=state.user.id,ticket=epoch;queueMicrotask(()=>{if(authContextCurrent(ticket,owner)&&canManageCompany())void reload(ticket);});}}
 });
 canonicalProject=createCanonicalProjectController({client,storage:portalSessionStorage(),
  getContext:()=>({owner:state.user?.id,epoch,allowed:!disposed&&canManageCompany()}),
  isInstalled:owner=>{const c=clientDirectory?.getCapabilities(owner),a=clientDirectory?.getArchiveState(owner);return c?.owner_id===owner&&c?.schema_version===2&&c.can_project_select===true&&a?.owner_id===owner&&a.complete===true;},
  waitForAuthorization:(owner,current)=>waitForAuthContinuity(epoch,owner).then(ok=>ok&&current()),
  getBinding:key=>projectBindingDrafts.get(key)?.rawContactId,
  onChange:requestCanonicalRender,
  onDenied:directoryAccessDenied
 });
 authMask=navigationMask(outerRoot);
 auth=createAuth(client,onPortalAuthState=next=>{
 if(next.status==='ready'&&next.revalidating===true&&next.sessionChanged!==true&&state.status==='ready'&&state.user?.id===next.user?.id){beginAuthContinuity();return;}
 if(next.status==='ready'&&next.revalidated===true&&next.sessionChanged!==true&&state.status==='ready'&&state.user?.id===next.user?.id){void finishAuthContinuity(next);return;}
 serviceGuard.interrupt();serviceBusyOwner=null;servicePending=null;
 serviceEditContext=null;serviceTaskEditContext=null;taskNoteOrigin=null;projectFilesHost?.reset();projectNotesWorkspace?.reset();operationalWorkspace?.reset();canonicalProject?.reset();clientDirectory?.reset();projectBindingDrafts.clear();crmReturnProject=null;invitationWeek?.reset();selfSecurity?.reset();disposeScopedSecurityShell();teamV2Controller?.reset();teamSecurity?.reset();teamV2Portal?.reset();selfAccessSnapshot=null;scopedTeamHost=null;
 const contextReset=next.sessionChanged===true||next.contextReset===true||next.status==='needs_mfa'||Boolean(state.user?.id&&next.user?.id&&state.user.id!==next.user.id);
 stopAuthContinuity(false);
 if(contextReset){
  signatureInitialDraft=null;projectContextId=null;pendingCompanyKey=null;pendingProjectSection=null;staffContextConfirmed=false;galleryView={query:'',company:'all',page:1};clearClientRegistration();resetAccountSettings();amDailyController?.reset(true);lkSection='home';lkView={projectId:null,bindChoices:{}};amSection='summary';amView={projectId:null};drafts.clear();processDrafts.clear();catalogDrafts.clear();catalogSelections.clear();workspaceRequests.clear();serviceView={};projectTaskView={};authResumeContext=null;processFocusProjectId=null;recentDocuments.clear();companyDrafts.clear();companyKey='portfolio';++companyContextRevision;draftOwnerId=null;projectCreatePending=null;adminTaskView={firm:'all',due:'all'};adminHomeTab='overview';sharedOverviewTab='summary';sharedOverviewViews.clear();projectFileViews.clear();workspaceInitialFilters={};
 }
 closeClientPortalWindows();
 if(canonicalProjectWork){canonicalProjectWork=null;busy=false;projectCreatePending=null;}
 clearAccountPhoto();
 if(!contextReset&&next.status==='loading'&&state.status==='ready'&&state.user?.id)authResumeContext={owner:state.user.id,projectContextId,pendingCompanyKey,pendingProjectSection,projectId,serviceId,adminSection,globalSection,adminHomeView,adminHomeTab,sharedOverviewTab,projectCreateOpen,projectCreatePending,workspaceOpen,accountView,createSelection,createFlow,documentsView:{...documentsView},clientView:{...clientView},taskFilter,processEditProject,createTaskProjectId,pendingCreateTarget,signatureView:{...signatureView},signatureDraft:signatureEditor?.getDraftState()||signatureInitialDraft};
 signatureView={projectId:null,documentId:null};processEditProject=false;clearSettingsPanel();++profileReadGeneration;profileState={status:'idle'};closeWorkspace();disposeShell(!contextReset&&(next.status==='loading'||next.status==='ready'));adminContextConfirmed=false;staffContextConfirmed=false;sourceData=null;globalSection='projects';documentsView={};createSelection=null;createTaskProjectId=null;pendingCreateTarget=null;adminHomeView='home';projectCreateOpen=false;createFlow=null;requestTaskId=null;
 if(next.status!=='ready'){access=null;clearClientState();}
 if(next.status!=='loading'){
  const confirmedId=next.user?.id??null;
  if(next.status==='signedout'||next.status==='error'||!confirmedId||(draftOwnerId!==null&&confirmedId!==draftOwnerId)){
   signatureInitialDraft=null;projectContextId=null;pendingCompanyKey=null;pendingProjectSection=null;staffContextConfirmed=false;galleryView={query:'',company:'all',page:1};clearClientRegistration();resetAccountSettings();amDailyController?.reset(true);lkSection='home';lkView={projectId:null,bindChoices:{}};amSection='summary';amView={projectId:null};drafts.clear();processDrafts.clear();catalogDrafts.clear();catalogSelections.clear();workspaceRequests.clear();serviceView={};projectTaskView={};authResumeContext=null;processFocusProjectId=null;recentDocuments.clear();companyDrafts.clear();companyKey='portfolio';++companyContextRevision;draftOwnerId=null;projectCreatePending=null;adminTaskView={firm:'all',due:'all'};adminHomeTab='overview';sharedOverviewTab='summary';sharedOverviewViews.clear();projectFileViews.clear();workspaceInitialFilters={};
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
 return Object.freeze({ready,dispose(){if(disposed)return;projectFilesHost?.dispose();projectNotesWorkspace?.dispose();operationalWorkspace?.dispose();serviceGuard.interrupt();stopAuthContinuity(false);authMask?.dispose();canonicalProject?.dispose();clientDirectory?.dispose();projectBindingDrafts.clear();sharedOverviewViews.clear();projectFileViews.clear();invitationWeek?.dispose();selfSecurity?.dispose();disposeScopedSecurityShell();teamV2Controller?.dispose();teamSecurity?.dispose();teamV2Portal?.dispose();selfAccessSnapshot=null;mercuryNrSetup?.dispose();mercuryVaStatus?.dispose();teamReissueController?.dispose();amDailyController?.dispose();closeClientPortalWindows();clearClientRegistration();clearAccountPhoto();signatureView={projectId:null,documentId:null};signatureInitialDraft=null;resetAccountSettings();amSection='summary';amView={projectId:null};closeWorkspace();disposeShell();root=outerRoot;disposed=true;++epoch;access=null;state={status:'disposed'};auth.dispose();clearClientState();drafts.clear();processDrafts.clear();catalogDrafts.clear();catalogSelections.clear();workspaceRequests.clear();serviceView={};projectTaskView={};authResumeContext=null;recentDocuments.clear();companyDrafts.clear();companyKey='portfolio';projectContextId=null;pendingCompanyKey=null;pendingProjectSection=null;staffContextConfirmed=false;clearOverviewRead();sourceData=null;adminContextConfirmed=false;draftOwnerId=null;data=null;projectId=null;serviceId=null;root.replaceChildren();}});
}
