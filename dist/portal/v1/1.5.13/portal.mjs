import {createOverviewData} from './overview-data.mjs';
import {renderProjectOverview,renderOverviewProjectPicker} from './project-overview.mjs';
import {createAuth} from '../1.5.0/auth.mjs';
import {createData} from '../1.5.0/data.mjs';
import {FIRMS,STATUSES,progress,projectTasks,serviceTasks,nextTask,checkService,plannedWindow} from '../1.3.0/model.mjs';
import {saveAndRefresh} from '../1.3.0/operations.mjs';
import {createClientData} from '../1.3.0/client-data.mjs';
import {createClientAdministration} from '../1.3.0/client-admin.mjs';
import {renderClientView} from '../1.3.0/client-view.mjs';
import {renderClientView as renderPreviewClientView} from '../1.5.6/client-view.mjs';
import {createClientPreviewData} from '../1.5.6/client-preview-data.mjs';
import {createReadLifecycle} from '../1.3.0/read-lifecycle.mjs';
import {renderTimeline} from '../1.3.0/timeline.mjs';
import {mountProjectWorkRelease} from '../1.3.0/work/project-work-release.mjs';
import {createPortalShell} from './portal-shell.mjs';
import {renderBillingOverview} from '../1.3.0/global-views.mjs';
import {renderFileHub} from '../1.3.0/file-hub.mjs';
import {renderAdminHome} from '../1.3.0/admin-home.mjs';
import {renderProjectCreate} from '../1.5.0/project-create.mjs';
import {COMPANIES,createCompanyNavigation} from './company-navigation.mjs';
import {mountCompanyMenu} from './company-menu.mjs';
import {renderContextNavigation} from '../1.5.0/context-navigation.mjs';
import {readOwnProfile,updateOwnProfile,profileValues,normalizeProfileInput,sameProfileValues,renderProfileSettings,renderCompanySettings,renderSecuritySettings} from './account-settings.mjs';
import {renderSettingsWorkspace} from './settings-workspace.mjs';
import {renderVisionHome} from '../1.5.12/vision-home.mjs';
import {createVisionData,normalizeVisionProfile,normalizeVisionBilling} from '../1.5.12/vision-data.mjs';
import {renderWorkspaceHome,renderNotesUnavailable} from '../1.4.2/workspace-home.mjs';
import {LK_SECTIONS,renderLkWorkspace} from '../1.5.0/lk-workspace.mjs';
import {LK_STEPS,lkProjectScope,lkTracker,parseLkTaskTitle,formatLkTaskTitle,unlinkLkTaskTitle,formatLkDocumentTitle} from '../1.5.0/lk-workflow.mjs';
import {signatureDocuments} from '../1.4.6/signature-entry.mjs';
import {mountSignatureWizard} from '../1.5.2/signature-wizard.mjs';
import {createSignatureData} from '../1.5.2/signature-data.mjs';
import {renderProjectEditor} from '../1.5.0/project-editor.mjs';
import {createWorkspaceData} from '../1.5.0/workspace-data.mjs';
import {renderCatalogSettings} from '../1.5.0/catalog-settings.mjs';
import {renderProjectHome} from '../1.5.4/project-home.mjs';
import {renderProjectServices} from '../1.5.7/project-services.mjs';
import {renderProjectGallery} from '../1.5.8/project-gallery.mjs';
import {createProjectCovers,validateCoverFile} from '../1.5.8/project-covers-data.mjs';
import {renderProjectTasks} from '../1.5.0/project-tasks.mjs';
import {projectCompanySnapshot} from '../1.3.0/company-snapshot.mjs';
import {AMPLIFY_GROUPS,renderAmplifyWorkspace} from '../1.5.1/amplify-workspace.mjs';
import {renderAmplifyNavigation} from '../1.5.1/amplify-navigation.mjs';

/** UI instance using an ordinary Supabase client supplied by its caller. */
export function mountPortal({root:outerRoot,client}) {
 let root=outerRoot;
 if(!root?.ownerDocument||typeof root.ownerDocument.createElement!=='function'||typeof root.replaceChildren!=='function')throw new TypeError('Falta el contenedor del portal.');
 if(typeof client?.from!=='function'||!client.auth)throw new TypeError('Falta el cliente de aplicación.');
const el=(tag,props={},...children)=>{const n=root.ownerDocument.createElement(tag);for(const[k,v]of Object.entries(props)){if(k.startsWith('on'))n.addEventListener(k.slice(2),v);else if(k==='class')n.className=v;else if(k==='text')n.textContent=v;else if(k in n)n[k]=v;else n.setAttribute(k,v);}for(const c of children.flat())if(c!=null)n.append(c.nodeType?c:root.ownerDocument.createTextNode(String(c)));return n;};
const button=(text,action,secondary=false)=>el('button',{type:'button',text,onclick:action,class:secondary?'secondary':''});
function field(label,name,type='text',options,maxLength=240){const input=options?el('select',{name},options.map(([value,text])=>el('option',{value,text}))):el('input',{name,type,required:name==='title',maxLength});if(type==='number'){input.min='0';input.max='36';input.step='any';}return el('label',{},label,input);}
const notice=(text,error=false)=>el('p',{class:'notice'+(error?' error':''),role:error?'alert':'status',text});
const format=p=>p.percent===null?'Sin tareas aplicables':p.percent+'% · '+p.completed+'/'+p.total+' completadas';
let auth,api,clientRead,clientAdmin,access=null,state={status:'loading'},data=null,projectId=null,serviceId=null,message='',busy=false,epoch=0;
let clientView={projectId:null,serviceId:null,section:'overview'},downloadState={};
let clientPreviewRead,clientPreview=null,clientPreviewResume=null,clientPreviewSequence=0;
const clientPreviewUrls=new Set();
let projectCoversApi,gallerySession=null,galleryElement=null,galleryView={query:'',company:'all',page:1},galleryCovers=[],galleryCoversStatus='idle',galleryPhotoState={},galleryVisibleIds=[],galleryPhotoQueue=[],galleryPhotoRunning=0,galleryPhotoGeneration=0,galleryCoverRead=0,galleryMessage='',coverDialog=null,coverWriteOwner=null;
let adminSection='overview',taskFilter='all';
let workspaceOpen=false,workspace=null,workspaceGeneration=0;
let shell=null,globalSection='projects',documentsView={},createSelection=null,createTaskProjectId=null,pendingCreateTarget=null;
let adminHomeView='home',projectCreateOpen=false,projectCreatePending=null;
let adminTaskView={firm:'all',due:'all'},workspaceInitialFilters={};
let createFlow=null,requestTaskId=null,signatureView={projectId:null,documentId:null};
let signatureApi,signatureEditor=null,signatureHost=null,signatureReadNotice=null,signatureEditorKey=null,signatureReadTicket=0,signatureProviderReadTicket=0,signatureBusyOwner=null,signatureInitialDraft=null,signatureRequests=[],signatureProviderStatus={ready:false,mode:null,message:'Comprobando conexión de firma…'};
let visionApi,visionSession=null,visionRead=0,visionRows={profiles:[],billing:[]},visionLoadState={status:'idle'},visionWriteOwner=null,visionRefreshing=false;
let projectContextId=null,pendingCompanyKey=null,pendingProjectSection=null,staffContextConfirmed=false,overviewApi,overviewSession=null,overviewRead=0,overviewState={status:'idle',snapshot:null};
let sourceData=null,companyKey='portfolio',companyNavigation=null,companyMenu=null,companyContextRevision=0,adminContextConfirmed=false;
let lkSection='home',lkView={projectId:null,bindChoices:{}};
let amSection='summary',amView={projectId:null};
let accountView=null,accountCompanyKey=null,accountOwnerId=null,profileReadGeneration=0;
let profileState={status:'idle'},profileDraft=null,profileMessage='',profileError=false,profileSaving=false,pendingProfile=null;
const canManageCompany=()=>state.status==='ready'&&access==='admin'&&adminContextConfirmed&&Boolean(sourceData)&&Boolean(data);
function resetAccountSettings(){accountView=null;accountCompanyKey=null;accountOwnerId=null;++profileReadGeneration;profileState={status:'idle'};profileDraft=null;profileMessage='';profileError=false;profileSaving=false;pendingProfile=null;}
function accountCompanies(){return canManageCompany()?(companyNavigation?.getState().companies||[]).filter(company=>company.key!=='portfolio').map(company=>({...company,label:FIRMS[company.key]||company.label})):[];}
function openAccountSettings(view){
 if(busy||profileSaving||projectCreatePending||state.status!=='ready'||!data||!['profile','company','security'].includes(view)||view==='company'&&!canManageCompany())return;
 clearClientPreview();
 if(accountOwnerId!==state.user.id){resetAccountSettings();accountOwnerId=state.user.id;}
 shell?.closeCreate(false);shell?.closeAccount(false);closeWorkspace();if(createFlow==='signature_request')createFlow=null;createSelection=null;signatureView={projectId:null,documentId:null};projectCreateOpen=false;
 accountView=view;
 const companies=accountCompanies();if(!companies.some(company=>company.key===accountCompanyKey))accountCompanyKey=companies.some(company=>company.key===companyKey)?companyKey:companies[0]?.key||null;
 render();focusHeading();
}
function closeAccountSettings(){if(profileSaving)return;accountView=null;render();focusHeading();}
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
 if(busy||profileSaving||state.status!=='ready'||profileState.status!=='ready'||!state.user?.id)return;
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
function renderAccountSettings(){
 if(accountView==='catalog'){if(canManageCompany())renderCatalog();return;}
 if(accountView==='company'&&!canManageCompany())accountView='profile';
 const slot=renderSettingsWorkspace({root,selected:accountView,canManageCompany:canManageCompany(),busy:busy||profileSaving,onNavigate:openAccountSettings});
 if(accountView==='company'){
  const companies=accountCompanies();if(!companies.some(company=>company.key===accountCompanyKey))accountCompanyKey=companies[0]?.key||null;
  renderCompanySettings({root:slot,companies,companyKey:accountCompanyKey,core:sourceData,onCompany:key=>{if(!canManageCompany()||!accountCompanies().some(company=>company.key===key))return;accountCompanyKey=key;render();root.querySelector('[aria-label="Empresa de los ajustes"]')?.focus();},onConfigureProject:configureCompanyProject,onClose:closeAccountSettings});slot.append(button('Catálogo de servicios',()=>openCatalog(null,'company'),true));return;
 }
 if(accountView==='security'){renderSecuritySettings({root:slot,user:state.user,access,onClose:closeAccountSettings});slot.append(el('section',{class:'card'},el('h2',{text:'Sesión del portal'}),el('p',{text:'La sesión tiene un máximo de 12 horas desde el inicio de sesión. Renovar el token no amplía ese plazo.'}),state.sessionExpiresAt?el('p',{text:'Cierre programado: '+new Intl.DateTimeFormat('es-MX',{dateStyle:'medium',timeStyle:'short',timeZone:'America/Mexico_City'}).format(new Date(state.sessionExpiresAt))}):null));return;}
 if(profileState.ownerId!==state.user.id&&profileState.status!=='idle')profileState={status:'idle'};
 if(profileState.status==='idle')loadAccountProfile();
 renderProfileSettings({root:slot,user:state.user,access,profileState,draft:profileDraft,busy:profileSaving,message:profileMessage,error:profileError,onDraft:value=>{profileDraft={...value};},onSave:value=>{void saveAccountProfile(value);},onReload:()=>{if(profileSaving)return;profileState={status:'idle'};profileMessage='';profileError=false;render();},onDiscard:()=>{if(profileSaving||profileState.status!=='ready')return;profileDraft={...profileValues(profileState.profile)};profileMessage='Cambios descartados.';profileError=false;render();},onClose:closeAccountSettings,onSecurity:()=>openAccountSettings('security')});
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
 if(busy||profileSaving||projectCreatePending||!canManageCompany()||companyKey!=='legalkey'||!LK_SECTIONS.some(([key])=>key===section))return;
 if(id!==null&&!data.projects.some(p=>p.id===id&&p.status==='active'))return;
 accountView=null;shell?.closeCreate(false);closeWorkspace();workspaceOpen=false;createSelection=null;projectCreateOpen=false;createFlow=null;pendingCreateTarget=null;projectId=null;serviceId=null;
 lkSection=section;lkView={...lkView,projectId:id};globalSection='lk';message='';render();focusHeading();
}
function lkTaskChange(id,taskId,revision,operation){
 if(busy||profileSaving||!canManageCompany()||companyKey!=='legalkey'||id!==lkSelectedProject())return;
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
  onSection:openLkSection,onProject:id=>{if(busy||id!==projectContextId)return;lkView={projectId:id,bindChoices:{}};projectId=null;message='';render();root.querySelector('[aria-label="Proyecto de LegalKey"]')?.focus();},
  onView:next=>{if(!busy)lkView={...lkView,...next};},onBind:bindLkTask,onUnbind:unbindLkTask,onStatus:updateLkStatus,
  onCreateTask:id=>{if(busy||!canManageCompany()||companyKey!=='legalkey'||id!==lkSelectedProject())return;projectId=id;beginCreate('task');},
  onUpload:(id,type,title,file)=>{if(busy||!canManageCompany()||companyKey!=='legalkey'||id!==lkSelectedProject())return;const scope=lkProjectScope(data,id),context=companyContextRevision;if(!scope.service)return;void save(isCurrent=>{if(!isCurrent()||companyKey!=='legalkey'||context!==companyContextRevision||id!==lkSelectedProject())throw Error('El contexto cambió.');return clientAdmin.uploadDocument(id,scope.service.id,file,{title:formatLkDocumentTitle(type,title),shared_with_client:false},()=>isCurrent()&&companyKey==='legalkey'&&context===companyContextRevision);});},
  onProjectDocuments:id=>{if(busy||!canManageCompany()||companyKey!=='legalkey'||id!==lkSelectedProject())return;globalSection='projects';projectId=id;serviceId=null;adminSection='documents';createFlow=null;message='';render();focusHeading();}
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

function clearClientPreview(){
 ++clientPreviewSequence;clientPreviewRead?.clear();clientPreview=null;clientPreviewResume=null;
 for(const url of clientPreviewUrls)URL.revokeObjectURL(url);clientPreviewUrls.clear();
}
function canPreviewProject(){
 return canManageCompany()&&globalSection==='projects'&&Boolean(projectId)&&!busy&&!profileSaving&&!workspaceOpen&&!accountView&&!projectCreateOpen&&!projectCreatePending&&!createSelection&&!createFlow&&!pendingCreateTarget&&!processEditProject&&sourceData.projects.some(p=>p.id===projectId&&p.status==='active')&&data.projects.some(p=>p.id===projectId&&p.status==='active');
}
function previewScopeCurrent(preview){
 return !disposed&&clientPreview===preview&&state.status==='ready'&&access==='admin'&&adminContextConfirmed&&state.user?.id===preview.owner&&projectId===preview.id&&companyKey===preview.company&&companyContextRevision===preview.context&&globalSection==='projects'&&!accountView&&!workspaceOpen&&!createSelection&&!projectCreateOpen&&!projectCreatePending&&Boolean(sourceData?.projects.some(p=>p.id===preview.id&&p.status==='active'))&&Boolean(data?.projects.some(p=>p.id===preview.id&&p.status==='active'));
}
function previewView(preview,next={},nested=false){
 const services=preview.snapshot?.services||[],serviceId=services.some(s=>s.id===next.serviceId)?next.serviceId:null;
 const sections=['overview','services','actions','documents','timeline','stages','signatures'];
 const result={projectId:preview.id,serviceId,section:sections.includes(next.section)?next.section:'overview'};
 for(const [key,allowed]of Object.entries({taskFilter:['pending','completed','all'],serviceFilter:['active','pending','completed','all']}))if(allowed.includes(next[key]))result[key]=next[key];
 if(!nested&&next.returnTo&&typeof next.returnTo==='object'&&(!next.returnTo.projectId||next.returnTo.projectId===preview.id))result.returnTo=previewView(preview,next.returnTo,true);
 return result;
}
function focusClientPreview(){
 const target=root.querySelector('[data-preview-heading]');if(target){target.tabIndex=-1;target.focus();}
}
function enterClientPreview(initialView=null){
 if(!canPreviewProject())return false;
 const project=sourceData.projects.find(p=>p.id===projectId);
 clientPreviewResume=null;clientPreviewRead.clear();shell?.closeCreate(false);shell?.closeAccount(false);
 clientPreview={id:project.id,title:project.title,owner:state.user.id,company:companyKey,context:companyContextRevision,view:initialView||{projectId:project.id,serviceId:null,section:'overview'},status:'loading',snapshot:null,downloads:{},read:0};
 const preview=clientPreview;render();focusClientPreview();void loadClientPreview(preview);return true;
}
function exitClientPreview(restoreFocus=true){
 if(!clientPreview)return;clearClientPreview();render();
 if(restoreFocus)shell?.clientPreviewToggle?.focus();
}
function toggleClientPreview(){if(clientPreview)exitClientPreview();else enterClientPreview();}
async function loadClientPreview(preview){
 if(!previewScopeCurrent(preview))return;
 const read=++clientPreviewSequence;preview.read=read;preview.status='loading';preview.snapshot=null;preview.downloads={};clientPreviewRead.clear();
 for(const url of clientPreviewUrls)URL.revokeObjectURL(url);clientPreviewUrls.clear();
 const current=()=>previewScopeCurrent(preview)&&preview.read===read&&clientPreviewSequence===read;
 render();
 try{
  if(!await api.isAdmin(preview.owner)){if(current()){clearProjectGallery();clearClientPreview();data=null;sourceData=null;adminContextConfirmed=false;ensureShell();root.replaceChildren(notice('Verificando acceso…'));void reload();}return;}
  if(!current())return;
  const snapshot=await clientPreviewRead.load(preview.id);
  if(!current())return;
  if(!await api.isAdmin(preview.owner)){if(current()){clearProjectGallery();clearClientPreview();data=null;sourceData=null;adminContextConfirmed=false;ensureShell();root.replaceChildren(notice('Verificando acceso…'));void reload();}return;}
  if(!current())return;
  preview.snapshot=snapshot;preview.status=snapshot.projects.length?'ready':'unavailable';
  if(snapshot.projects.length){preview.title=snapshot.projects[0].title;preview.view=previewView(preview,preview.view);}
 }catch{if(current()){clientPreviewRead.clear();preview.snapshot=null;preview.status='error';}}
 if(current()){render();focusClientPreview();}
}
async function downloadClientPreview(preview,document){
 const read=preview.read,snapshot=preview.snapshot;
 const current=()=>previewScopeCurrent(preview)&&preview.read===read&&preview.snapshot===snapshot&&preview.status==='ready';
 if(!current()||preview.downloads[document.id]?.status==='opening'||!snapshot.documents.some(d=>d.id===document.id&&d.project_id===preview.id))return;
 preview.downloads[document.id]={status:'opening'};render();
 try{
  const blob=await clientPreviewRead.downloadDocument(document);if(!current())return;
  const allowed=await api.isAdmin(preview.owner);if(!current())return;if(!allowed)throw new Error('Acceso no confirmado.');
  const url=URL.createObjectURL(blob);clientPreviewUrls.add(url);const link=el('a',{href:url,download:document.file_name});documentRoot().append(link);link.click();link.remove();
  setTimeout(()=>{URL.revokeObjectURL(url);clientPreviewUrls.delete(url);},30000);preview.downloads[document.id]={status:'ready'};
 }catch{if(current())preview.downloads[document.id]={status:'error'};}
 finally{if(current())render();}
}
function renderClientPreview(){
 const preview=clientPreview;if(!preview||!previewScopeCurrent(preview))return;
 const back=button('Volver a administración',()=>exitClientPreview(),true),refresh=button('Actualizar vista',()=>{void loadClientPreview(preview);},true);
 refresh.disabled=preview.status==='loading';
 const banner=el('header',{class:'unara-client-preview-banner'},el('div',{class:'unara-client-preview-banner-copy'},el('h2',{'data-preview-heading':'',tabIndex:-1,text:'Vista previa del cliente'}),el('p',{text:preview.title}),el('p',{class:'muted',text:'Solo contenido compartido de este proyecto. Esta vista previa no habilita el acceso del cliente.'})),el('div',{class:'unara-client-preview-actions'},refresh,back));
 const content=el('div',{class:'unara-client-preview-content'}),wrapper=el('section',{class:'unara-client-preview','aria-label':'Vista previa del cliente'},banner,content);root.replaceChildren(wrapper);
 if(preview.status==='loading'){content.append(el('p',{class:'unara-client-preview-loading',role:'status',text:'Consultando contenido compartido…'}));return;}
 if(preview.status==='error'){content.append(el('p',{class:'unara-client-preview-error',role:'alert',text:'No se pudo confirmar el contenido compartido. Actualiza la vista o vuelve a administración.'}));return;}
 if(preview.status==='unavailable'){content.append(el('p',{class:'unara-client-preview-empty',text:'Este proyecto ya no está disponible para la vista del cliente.'}));return;}
 renderPreviewClientView({root:content,data:preview.snapshot,view:preview.view,showSessionActions:false,projectOnly:true,onNavigate:next=>{
  if(!previewScopeCurrent(preview)||preview.status!=='ready'||next.projectId&&next.projectId!==preview.id)return;
  preview.view=previewView(preview,next);render();const heading=root.querySelector('#client-page-title');heading?.focus();
 },onRefresh:()=>{void loadClientPreview(preview);},onSignOut:()=>{},onDownload:document=>{void downloadClientPreview(preview,document);},downloadState:preview.downloads,nowDate:today()});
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
function setProjectContext(id){if(projectContextId===id)return;clearVisionHome();clearProjectGallery();clearClientPreview();closeSignatureWizard();signatureInitialDraft=null;closeWorkspace();workspaceOpen=false;clearOverviewRead();projectContextId=id;resetVisionProjectView();++companyContextRevision;if(access==='admin'&&sourceData)data=projectWorkspaceSnapshot(sourceData,companyKey);}
function canNavigateProjectCompanies(){return state.status==='ready'&&Boolean(sourceData)&&Boolean(data)&&(canManageCompany()||access==='staff'&&staffContextConfirmed);}
function projectPicker({company=null,section=null,home=false}={}){
 if(busy||profileSaving||!canNavigateProjectCompanies())return;
 setProjectContext(null);pendingCompanyKey=company;pendingProjectSection=section;
 if(companyNavigation?.getState().companyKey!=='portfolio')companyNavigation?.selectCompany('portfolio');companyKey='portfolio';
 if(access==='admin')data=projectWorkspaceSnapshot(sourceData,'portfolio');
 accountView=null;clearClientPreview();clearVisionHome();clearOverviewRead();closeWorkspace();workspaceOpen=false;closeSignatureWizard();signatureInitialDraft=null;
 globalSection='projects';projectId=null;serviceId=null;adminSection='overview';adminHomeView=home?'home':'projects';projectCreateOpen=false;projectCreatePending=null;createSelection=null;createFlow=null;pendingCreateTarget=null;requestTaskId=null;message=company?'Selecciona el proyecto en el que quieres trabajar con '+FIRMS[company]+'.':'';
 render();focusHeading();
}
function requestProjectCompany(key){
 if(busy||profileSaving||!canNavigateProjectCompanies()||!COMPANIES.some(c=>c.key===key))return;
 if(!selectedProject()){projectPicker({company:key});return;}
 pendingCompanyKey=null;pendingProjectSection=null;
 if(companyNavigation?.getState().companyKey!==key){companyNavigation?.selectCompany(key);return;}
 companyKey=key;if(access==='admin')data=projectWorkspaceSnapshot(sourceData,key);companyRoute('home');
}
function openSharedOverview(){
 if(busy||profileSaving||!canNavigateProjectCompanies())return;
 if(!selectedProject()){projectPicker({section:'overview'});return;}
 if(companyNavigation?.getState().companyKey!=='portfolio')companyNavigation?.selectCompany('portfolio');companyKey='portfolio';if(access==='admin')data=projectWorkspaceSnapshot(sourceData,'portfolio');
 accountView=null;clearVisionHome();clearClientPreview();clearOverviewRead();closeWorkspace();workspaceOpen=false;projectId=null;serviceId=null;createSelection=null;createFlow=null;pendingCreateTarget=null;projectCreateOpen=false;globalSection='overview';message='';render();focusHeading();
}
function projectRailSection(section){
 if(section==='home'){projectPicker({home:true});return;}if(section==='projects'){projectPicker();return;}if(section==='overview'){openSharedOverview();return;}
 if(section==='documents'){if(access!=='admin')return;if(!selectedProject()){projectPicker({section:'documents'});return;}openDocumentProject(projectContextId);}
}
function selectStaffProject(id){if(busy||profileSaving||access!=='staff'||!staffContextConfirmed||!sourceData.projects.some(p=>p.id===id))return;const firm=pendingCompanyKey;setProjectContext(id);pendingCompanyKey=null;pendingProjectSection=null;if(firm)requestProjectCompany(firm);else openSharedOverview();}
function overviewContextCurrent(session){return !disposed&&overviewSession===session&&state.status==='ready'&&['admin','staff'].includes(access)&&canNavigateProjectCompanies()&&session.owner===state.user?.id&&session.epoch===epoch&&session.project===projectContextId&&session.company===companyKey&&session.context===companyContextRevision&&globalSection==='overview'&&!accountView&&!clientPreview&&Boolean(selectedProject());}
async function loadSharedOverview(session=overviewSession){
 if(!session||!overviewContextCurrent(session))return;const read=++overviewRead,current=()=>overviewContextCurrent(session)&&overviewRead===read;overviewState={status:'loading',snapshot:null};
 try{const result=await overviewApi.loadProject(session.project,current);if(!current())return;overviewState={status:'ready',snapshot:result};}catch(error){if(!current())return;overviewState={status:'error',snapshot:null,message:error?.message||'No se pudo consultar la vista general.'};if(error?.denied===true){adminContextConfirmed=false;staffContextConfirmed=false;clearOverviewRead();clearVisionHome();clearProjectGallery();clearClientPreview();sourceData=null;data=null;disposeCompanyNavigation();ensureShell();root.replaceChildren(notice('Actualizando el acceso del portal…'));void reload();return;}}
 if(current())render();
}
function renderSharedOverview(){
 if(!selectedProject()){projectPicker({section:'overview'});return;}
 if(!overviewSession)overviewSession={owner:state.user.id,epoch,project:projectContextId,company:companyKey,context:companyContextRevision};const session=overviewSession;
 const snapshot=overviewState.snapshot,project=snapshot?.projects.find(p=>p.id===projectContextId)||null,services=(snapshot?.services||[]).filter(v=>companyKey==='portfolio'||v.firm_key===companyKey);
 root.replaceChildren(renderProjectOverview({document:root.ownerDocument,project,services,loadState:overviewState,busy:busy||profileSaving,onRefresh:()=>{if(overviewContextCurrent(session)){overviewState={status:'idle',snapshot:null};render();}},onChangeProject:()=>projectPicker({company:companyKey==='portfolio'?null:companyKey,section:'overview'})}));
 if(companyKey!=='portfolio')root.prepend(el('p',{class:'unara-project-context-note',text:FIRMS[companyKey]+' · Solo lectura'}));
 if(overviewState.status==='idle')void loadSharedOverview(session);
}
function renderStaffPortal(){
 if(accountView){renderAccountSettings();return;}
 if(!selectedProject()||globalSection!=='overview'){globalSection='projects';root.replaceChildren(renderOverviewProjectPicker({document:root.ownerDocument,projects:sourceData.projects,busy:busy||profileSaving,message:message||(pendingCompanyKey?'Selecciona un proyecto para consultar '+FIRMS[pendingCompanyKey]+'.':''),requestedCompany:pendingCompanyKey,onSelectProject:selectStaffProject}));return;}
 renderSharedOverview();
}
function lockCompanyProjectPicker(){if(!projectContextId)return;for(const picker of root.querySelectorAll('select[name=vision_project],select[aria-label="Proyecto de LegalKey"],select[aria-label="Proyecto de Amplify"]')){picker.value=projectContextId;picker.disabled=true;picker.setAttribute('aria-disabled','true');}}
function renderUncontractedCompany(){
 const project=selectedProject();root.replaceChildren(el('section',{class:'card'},el('h2',{text:FIRMS[companyKey]}),notice('Este proyecto no tiene servicios activos de esta empresa.'),button('Ver servicios del proyecto',()=>{if(busy||!project)return;openAdminProject(project.id);adminSection='services';render();},true)));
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
 if(busy||profileSaving||visionRefreshing||!visionSession||!visionContextCurrent(visionSession))return;
 const session=visionSession;visionRefreshing=true;visionLoadState={status:'loading',uncertain:Boolean(currentVisionPending())};render();
 try{if(!await reload()||!visionContextCurrent(session))return;await loadVisionHome(session);}finally{if(visionSession===session){visionRefreshing=false;if(visionContextCurrent(session))render();}}
}
function discardVisionPending(){if(busy||profileSaving||visionRefreshing||!visionSession||!visionContextCurrent(visionSession)||visionLoadState.status!=='ready'||!visionLoadState.canDiscardPending)return;const attempt=currentVisionPending();if(!attempt)return;clearVisionEdit(attempt);drafts.delete(visionPendingKey());visionLoadState={status:'ready',message:'Intento descartado. Se muestran los datos actuales; puedes volver a editar.'};render();}
async function saveVisionValue(kind,id,sid,input,meta={}){
 if(busy||profileSaving||visionRefreshing||visionWriteOwner||currentVisionPending()||!visionSession||!visionContextCurrent(visionSession)||visionLoadState.status!=='ready'||!visionProjectIds().includes(id))return;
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
 root.replaceChildren(renderVisionHome({document:root.ownerDocument,data,workspaceInfo:workspaceInfo(),profiles:visionRows.profiles,billing:visionRows.billing,loadState:{...visionLoadState,uncertain:Boolean(currentVisionPending())&&(!busy||visionLoadState.uncertain===true)},view:currentVisionView(),busy:busy||profileSaving||visionRefreshing,nowDate:today(),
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
 if(!session||!galleryContextCurrent(session))return;
 const read=++galleryCoverRead;galleryCoversStatus='loading';
 const current=()=>galleryContextCurrent(session)&&galleryCoverRead===read;
 try{
  if(!await coverTimed(api.isAdmin(session.owner))){if(current()){clearProjectGallery();void reload();}return;}
  if(!current())return;
  const ids=data.projects.filter(p=>p.status==='active').map(p=>p.id),rows=await projectCoversApi.list(ids);
  if(!current())return;
  ++galleryPhotoGeneration;galleryPhotoQueue=[];for(const id of Object.keys(galleryPhotoState))clearGalleryPhoto(id);
  galleryCovers=rows;galleryCoversStatus='ready';
  if(coverDialogCurrent(coverDialog||{})&&coverDialog.revision===null)coverDialog.revision=coverRow(coverDialog.projectId).revision;
 }catch{if(current()){galleryCovers=[];galleryCoversStatus='error';galleryMessage='No se pudieron consultar las portadas. Puedes seguir abriendo los proyectos y actualizar la lectura.';}}
 if(current())render();
}
function coverPhotoKey(row,document){return row.document_id+'|'+row.revision+'|'+JSON.stringify(document);}
function queueGalleryPhotos(ids,session){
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
 galleryElement?.updatePhotos?.();pumpGalleryPhotos();
}
function pumpGalleryPhotos(){
 while(galleryPhotoRunning<4&&galleryPhotoQueue.length){
  const task=galleryPhotoQueue.shift();const current=()=>galleryContextCurrent(task.session)&&galleryPhotoGeneration===task.generation&&galleryVisibleIds.includes(task.id)&&galleryPhotoState[task.id]?.key===task.key&&galleryPhotoState[task.id]?.attempt===task.attempt&&coverRow(task.id).document_id===task.row.document_id&&coverRow(task.id).revision===task.row.revision;
  if(!current())continue;galleryPhotoRunning++;
  void projectCoversApi.loadPhoto(task.row,task.core,current).then(blob=>{
   if(!current())return;const url=URL.createObjectURL(blob);if(!current()){URL.revokeObjectURL(url);return;}galleryPhotoState[task.id]={status:'ready',key:task.key,attempt:task.attempt,url};galleryElement?.updatePhotos?.();
  },error=>{if(current()){galleryPhotoState[task.id]={status:error?.code==='cover_unavailable'?'empty':'error',key:task.key,attempt:task.attempt};galleryElement?.updatePhotos?.();}}).finally(()=>{galleryPhotoRunning--;pumpGalleryPhotos();});
 }
}
function cacheCoverDocument(row){
 if(!row||!sourceData?.sharing||!data?.projects.some(p=>p.id===row.project_id))return;
 const documents=sourceData.sharing.documents||[];
 sourceData={...sourceData,sharing:{...sourceData.sharing,documents:[...documents.filter(d=>d.id!==row.id),row]}};data=projectWorkspaceSnapshot(sourceData,companyKey);
}
function openCoverDialog(project,clear=false){
 if(busy||profileSaving||coverWriteOwner||!gallerySession||!galleryContextCurrent(gallerySession)||!data.projects.some(p=>p.id===project.id&&p.status==='active'))return;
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
 galleryElement=renderProjectGallery({document:root.ownerDocument,projects:data.projects,clients:workspaceInfo().clients,services:sourceData.services,stages:sourceData.stages,tasks:sourceData.tasks,covers:galleryCovers,photoState:galleryPhotoState,view:galleryView,busy:busy||profileSaving,
 onViewChange:view=>{if(galleryContextCurrent(session))galleryView={...view};},
 onOpenProject:openAdminProject,onCreateProject:()=>beginCreate('project'),onCoverRequest:project=>openCoverDialog(project),onRemoveCover:project=>openCoverDialog(project,true),
 onBack:()=>projectPicker({home:true}),onVisibleProjects:ids=>queueGalleryPhotos(ids,session)});
 root.replaceChildren(galleryElement);
 if(pendingCompanyKey||pendingProjectSection)root.prepend(notice(pendingCompanyKey?'Selecciona un proyecto para trabajar con '+FIRMS[pendingCompanyKey]+'.':'Selecciona un proyecto para abrir '+(pendingProjectSection==='overview'?'Vista general':'sus archivos')+'.'));
 if(galleryMessage)root.append(el('p',{class:'pg-photo-message',role:'status',text:galleryMessage}));
 if(galleryCoversStatus==='error'){const retry=button('Actualizar portadas',()=>{void loadGalleryCovers(session);},true);retry.className='pg-button';root.append(retry);}
 if(coverDialog)renderCoverDialog();
 const focusTarget=focusName?root.querySelector('[name="'+focusName+'"]'):focusProject&&focusClass?root.querySelector('[data-project-id="'+focusProject+'"] .'+focusClass):null;
 if(focusTarget&&!focusTarget.disabled){focusTarget.focus();if(focusRange)try{focusTarget.setSelectionRange(...focusRange);}catch{}}
 if(galleryCoversStatus==='idle')void loadGalleryCovers(session);
}

function disposeShell(){clearOverviewRead();clearVisionHome();clearProjectGallery();clearClientPreview();closeSignatureWizard();disposeCompanyNavigation();shell?.dispose();shell=null;root=outerRoot;}
function switchCompany(event){
 if(!event.resetProject||busy||profileSaving||projectCreatePending||!canNavigateProjectCompanies())return;
 clearOverviewRead();clearVisionHome();clearProjectGallery();galleryView={query:'',company:'all',page:1};clearClientPreview();signatureInitialDraft=null;closeSignatureWizard();
 accountView=null;lkSection='home';lkView={projectId:projectContextId,bindChoices:{}};amSection='summary';amView={projectId:projectContextId};signatureView={projectId:null,documentId:null};
 companyDrafts.set(companyKey,new Map(drafts));drafts.clear();companyKey=event.companyKey;for(const[key,value]of companyDrafts.get(companyKey)||[])drafts.set(key,value);resetVisionProjectView();
 ++companyContextRevision;shell?.closeCreate(false);closeWorkspace();workspaceOpen=false;
 globalSection=access==='staff'&&projectContextId?'overview':'projects';projectId=null;serviceId=null;adminSection='overview';taskFilter='all';adminHomeView='home';
 createSelection=null;createTaskProjectId=null;pendingCreateTarget=null;projectCreateOpen=false;createFlow=null;requestTaskId=null;documentsView={screen:'categories'};recentDocuments.clear();
 adminTaskView={firm:companyKey==='portfolio'?'all':companyKey,due:'all'};workspaceInitialFilters={};message='';
 if(access==='admin')data=projectWorkspaceSnapshot(sourceData,companyKey);render();focusHeading();
}
function companyRoute(section){
 if(busy||profileSaving||!canNavigateProjectCompanies())return;
 if(section==='overview'){openSharedOverview();return;}if(section==='projects'){projectPicker();return;}
 if(!selectedProject()){projectPicker({company:companyKey==='portfolio'?null:companyKey,section:section==='documents'?'documents':null});return;}
 if(access==='staff'){globalSection='overview';projectId=null;accountView=null;clearOverviewRead();render();focusHeading();return;}
 accountView=null;
 if(section==='home'){if(companyKey==='legalkey'){lkView={...lkView,projectId:projectContextId};openLkSection('home');return;}if(companyKey==='amplify'){amView={...amView,projectId:projectContextId};openAmplifySection('summary');return;}closeWorkspace();workspaceOpen=false;projectId=null;serviceId=null;globalSection='projects';adminHomeView='home';createSelection=null;createFlow=null;pendingCreateTarget=null;message='';render();focusHeading();return;}
 if(section==='notes'){shell?.closeCreate(false);closeWorkspace();workspaceOpen=false;globalSection='notes';projectId=null;serviceId=null;createSelection=null;projectCreateOpen=false;createFlow=null;message='';render();focusHeading();return;}
 if(section==='tasks'){openWorkspace({firm:companyKey==='portfolio'?'all':companyKey,projectId:projectContextId});return;}
 if(section==='documents'){openDocumentProject(projectContextId);return;}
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
  initializing=false;companyMenu=mountCompanyMenu({root:shell.companySlot,navigation:companyNavigation,onCompanySelect:requestProjectCompany,onSectionSelect:projectRailSection});
 }
 shell.setCompanyNavigation(true,busy||profileSaving||Boolean(projectCreatePending));
 const navSection=globalSection==='overview'?'overview':globalSection==='documents'?'documents':globalSection==='billing'?'billing':globalSection==='timeline'?(companyKey==='amplify'?'schedule':'progress'):workspaceOpen?'tasks':projectId?(adminSection==='documents'?'documents':adminSection==='timeline'?(companyKey==='amplify'?'schedule':'progress'):adminSection==='processes'?'tasks':'projects'):adminHomeView==='projects'?'projects':'home';
 companyNavigation.markSection(navSection);
}
function syncContextNavigation(){
 const visible=globalSection!=='overview'&&!clientPreview&&access==='admin'&&adminContextConfirmed&&Boolean(data)&&Boolean(sourceData)&&!accountView&&!projectCreateOpen&&!projectCreatePending&&!createSelection&&!(projectId&&adminSection==='settings');
 shell?.setContextNavigation(visible,busy||profileSaving);
 if(!visible||!shell?.contextSlot)return;
 const entry=(key,label,active=false,enabled=true,hint)=>({key,label,active,enabled,hint});
 let kind='overview',label='Home de UNARA',items=[];
 if(companyKey==='legalkey'&&!projectId){kind='legalkey';label='Secciones de LegalKey';items=LK_SECTIONS.map(([key,name])=>entry('lk:'+key,name,lkCurrentSection()===key));
 }else if(globalSection==='projects'&&!workspaceOpen&&projectId&&data.projects.some(project=>project.id===projectId)){
  kind='project';label='Secciones del proyecto';
  items=[entry('project:overview','Home',['overview','timeline'].includes(adminSection)),entry('project:services','Servicios',adminSection==='services'),entry('project:processes','Tareas',adminSection==='processes'),entry('project:documents','Archivos',adminSection==='documents'),entry('project:notes','Notas',adminSection==='notes')];
 }else if(companyKey==='amplify'){
  renderAmplifyNavigation({root:shell.contextSlot,section:amCurrentSection(),busy:busy||profileSaving,onNavigate:openAmplifySection});return;
 }else if(companyKey!=='portfolio'){
  kind='company';label='Secciones de '+FIRMS[companyKey];
  items=[entry('company:home','Home',!workspaceOpen&&!['documents','billing','notes'].includes(globalSection)),entry('company:documents','Files',globalSection==='documents'),entry('company:tasks','Tasks',workspaceOpen),entry('company:notes','Notes',globalSection==='notes')];
 }else if(globalSection==='documents'){
  kind='files';label='Secciones de archivos';
  const category=documentsView.screen==='categories'?null:documentsView.category;
  items=[entry('files:all','Todos los espacios',!category),...[
   ['clients','Archivos de clientes'],['internal','Archivos internos'],['mine','Mis archivos'],['recent','Vistos recientemente']
  ].map(([key,name])=>entry('files:'+key,name,category===key))];
 }else if(globalSection==='billing'){
  kind='billing';label='Secciones de Billing';items=[entry('billing:summary','Resumen',true),entry('billing:invoices','Facturas',false,false,'Facturación todavía no conectada'),entry('billing:payments','Pagos',false,false,'Pagos todavía no conectados')];
 }else if(globalSection==='timeline'){
  kind='timeline';label='Secciones del cronograma';items=[entry('company:'+ (companyKey==='amplify'?'schedule':'progress'),'Gantt',true)];
 }else if(workspaceOpen){
  kind='work';label='Secciones de tareas';items=[entry('company:tasks','Tareas',true)];
 }else if(adminHomeView==='projects'){
  kind='projects';label='Secciones de proyectos';items=[entry('company:projects','Proyectos',true),entry('company:progress','Cronograma general')];
 }else items=[entry('company:home','Panorama general',true),entry('company:tasks','Tareas del equipo'),entry('company:projects','Proyectos')];
 renderContextNavigation({root:shell.contextSlot,label,kind,items,onNavigate:openContextSection});
}
function openContextSection(key){
 if(key.startsWith('account:')){openAccountSettings(key.slice(8));return;}
 if(busy||state.status!=='ready'||access!=='admin'||!data||!adminContextConfirmed)return;
 if(key.startsWith('lk:')){openLkSection(key.slice(3));return;}
 if(key.startsWith('project:')){
  if(globalSection!=='projects'||workspaceOpen||!projectId||!data.projects.some(project=>project.id===projectId))return;
  const target=key.slice(8),section=target==='contracts'?'documents':target;
  if(!['overview','services','processes','documents','timeline','settings','notes'].includes(section))return;
  createFlow=target==='contracts'?'contract':null;adminGo(section);return;
 }
 if(key.startsWith('files:')){
  if(globalSection!=='documents')return;
  const category=key.slice(6);if(!['all','clients','internal','mine','recent'].includes(category))return;
  documentsView={screen:category==='all'?'categories':category==='clients'?'clients':'files',category:category==='all'?null:category,projectId:'all',folderKey:'all',query:'',indexQuery:'',clientKind:'all',clientId:null,documentId:null,page:1};render();focusHeading();return;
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
 if(busy||profileSaving||!canManageCompany()||companyKey!=='amplify'||!AMPLIFY_GROUPS.some(group=>group.items.some(item=>item.key===section)))return;
 accountView=null;shell?.closeCreate(false);closeWorkspace();workspaceOpen=false;globalSection='amplify';projectId=null;serviceId=null;createSelection=null;createTaskProjectId=null;pendingCreateTarget=null;projectCreateOpen=false;createFlow=null;requestTaskId=null;
 amSection=section;message='';render();focusHeading();
}
function renderCurrentAmplify(){
 if(amView.projectId&&!data.projects.some(project=>project.id===amView.projectId))amView={projectId:null};
 root.replaceChildren(renderAmplifyWorkspace({document:root.ownerDocument,section:amCurrentSection(),data,workspaceInfo:workspaceInfo(),view:amView,busy:busy||profileSaving,
 onProjectSelect:id=>{if(busy||profileSaving||id!==projectContextId)return;if(id&&!data.projects.some(project=>project.id===id))return;amView={projectId:id||null};render();focusHeading();},
 onOpenProject:openAdminProject,
 onOpenFiles:id=>{if(busy||profileSaving)return;if(id){openDocumentProject(id);return;}goGlobal('documents');},
 onOpenTasks:id=>{if(busy||profileSaving)return;openWorkspace({firm:'amplify',...(id?{projectId:id}:{})});}
 }));
}
function renderCompanyTimeline(){
 root.replaceChildren(el('h1',{text:companyKey==='portfolio'?'Cronograma general':'Cronograma · '+FIRMS[companyKey]}),notice('Avance de coordinación calculado con tareas. El avance físico de obra aún no está conectado.'));
 let count=0;for(const project of data.projects){const services=data.services.filter(s=>s.project_id===project.id&&s.active===true);if(!services.length)continue;const section=el('section',{class:'unara-company-timeline'},el('h2',{text:project.title}));section.append(renderTimeline({document:root.ownerDocument,services,getProgress:s=>progress(serviceTasks(data,s.id)),onSelectService:s=>{setProjectContext(project.id);globalSection='projects';projectId=project.id;adminGo('processes',s.id);}}));root.append(section);count++;}
 if(!count)root.append(notice('No hay procesos con cronograma en esta empresa.'));
}

function ensureShell(){
 if(!shell){root=outerRoot;shell=createPortalShell({root:outerRoot,admin:access==='admin',userEmail:state.user?.email||'',createAvailability:{contract:true,signature_request:true,charge:false,progress:true,client_request:true},onNavigate:section=>['projects','overview','documents'].includes(section)&&access!=='client'?projectRailSection(section):goGlobal(section),onCreate:beginCreate,onRefresh:refreshCurrent,onSignOut:()=>auth.signOut(),onAccountNavigate:openAccountSettings,onClientPreviewToggle:toggleClientPreview});}
 root=shell.content;root.setAttribute('data-access',access||'loading');root.setAttribute('data-company',['admin','staff'].includes(access)?companyKey:'client');if(projectContextId)root.setAttribute('data-project-context',projectContextId);else root.removeAttribute('data-project-context');
 shell.setState({canNavigateCompanies:canNavigateProjectCompanies(),staff:access==='staff',readOnlyOverview:globalSection==='overview',contextCompany:selectedProject()&&!accountView&&!clientPreview?companyKey:null,visionBrand:useVisionHeader(),active:globalSection,admin:access==='admin',userEmail:state.user?.email||'',busy:busy||profileSaving||!data,canManageCompany:canManageCompany(),accountBlocked:Boolean(projectCreatePending),clientPreviewAvailable:Boolean(clientPreview)||canPreviewProject(),clientPreviewActive:Boolean(clientPreview),title:selectedProject()&&!accountView&&!projectCreateOpen&&!clientPreview?selectedProject().title:clientPreview?clientPreview.title:!data||!sourceData?'UNARA':createFlow==='signature_request'&&createSelection?'Solicitar firmas':accountView?'Settings':(access==='admin'&&companyKey!=='portfolio'?FIRMS[companyKey]+' · ':'')+(globalSection==='amplify'?(AMPLIFY_GROUPS.flatMap(group=>group.items).find(item=>item.key===amSection)?.label||'Summary'):globalSection==='lk'?(LK_SECTIONS.find(([key])=>key===lkSection)?.[1]||'Home'):globalSection==='notes'?'Notes':globalSection==='documents'?'Documentos':globalSection==='billing'?'Billing':globalSection==='timeline'?'Cronograma':projectId&&globalSection==='projects'&&!workspaceOpen&&!createSelection?data.projects.find(p=>p.id===projectId)?.title||'Proyecto':projectCreateOpen?'Crear proyecto':workspaceOpen?'Tareas':access==='admin'&&!projectId&&adminHomeView==='home'?(companyKey==='amplify'?'Summary':'Home'):'Proyectos')});
 syncCompanyNavigation();
 syncContextNavigation();
}
async function refreshCurrent(){
 if(busy||profileSaving||state.status!=='ready')return false;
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
function goGlobal(section){
 if(section==='overview'){openSharedOverview();return;}
 if(access==='staff'){if(section==='projects')projectPicker();return;}
 if(busy||profileSaving||state.status!=='ready'||!data||!['projects','overview','documents',...(access==='admin'?['timeline']:[])].includes(section))return;
 clearClientPreview();accountView=null;signatureView={projectId:null,documentId:null};
 const leavingWork=workspaceOpen&&Boolean(workspace);
 shell?.closeCreate(false);closeWorkspace();workspaceOpen=false;globalSection=section;createSelection=null;createTaskProjectId=null;pendingCreateTarget=null;projectCreateOpen=false;adminHomeView='home';createFlow=null;requestTaskId=null;if(section==='documents')documentsView={screen:'categories'};
 if(section==='projects'){projectId=null;serviceId=null;adminSection='overview';clientView={projectId:null,serviceId:null,section:'overview'};}
 if(leavingWork){root.replaceChildren(notice('Consultando proyectos…'));shell?.setState({active:section,busy:true});void reload();return;}
 render();focusHeading();
}
function beginCreate(kind){
 if(globalSection==='overview'||clientPreview||busy||profileSaving||state.status!=='ready'||access!=='admin'||!data||!['project','task','document','contract','signature_request','progress','client_request'].includes(kind))return;
 if(projectCreatePending){globalSection='projects';render();return;}
 if(kind==='signature_request'&&!canManageCompany())return;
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
 if(busy||state.status!=='ready'||access!=='admin'||!data.projects.some(p=>p.id===id&&p.status==='active'))return;
 setProjectContext(id);createSelection=null;projectId=id;serviceId=null;taskFilter='all';globalSection='projects';workspaceOpen=false;
 if(kind==='signature_request'){createSelection='signature-document';signatureView={projectId:id,documentId:null};pendingCreateTarget=null;}
 else if(kind==='document'||kind==='contract'){adminSection='documents';pendingCreateTarget='project:'+id+':'+(kind==='contract'?'contract':'document');}
 else if(kind==='progress'){adminSection='processes';pendingCreateTarget=null;}
 else if(kind==='client_request'){createSelection='client-request-task';createTaskProjectId=id;pendingCreateTarget=null;}
 else{createSelection='task-stage';createTaskProjectId=id;pendingCreateTarget=null;}

 render();focusHeading();
}
function chooseTaskStage(serviceKey,stageKey){
 if(busy||state.status!=='ready'||access!=='admin')return;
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
 return {project:scope.project,services:(data.services||[]).filter(s=>s.project_id===id&&s.active),documents:scope.documents,busy:busy||profileSaving,providerStatus:signatureProviderStatus,savedRequests:signatureRequests};
}
function cacheSignatureDocument(row){
 if(!row||!sourceData?.sharing||!data?.projects.some(p=>p.id===row.project_id))return;
 const rows=sourceData.sharing.documents||[];
 sourceData={...sourceData,sharing:{...sourceData.sharing,documents:[...rows.filter(d=>d.id!==row.id),row]}};
 data=projectWorkspaceSnapshot(sourceData,companyKey);
}
async function readSignatureContext(id,key=signatureEditorKey){
 const ticket=epoch,read=++signatureReadTicket,providerRead=++signatureProviderReadTicket;
 const sync=()=>{if(signatureContextCurrent(key,ticket))signatureEditor?.setState(signatureEditorProps(id));};
 await Promise.allSettled([
  signatureApi.status().then(value=>{if(providerRead!==signatureProviderReadTicket||!signatureContextCurrent(key,ticket))return;signatureProviderStatus=value;sync();},()=>{if(providerRead!==signatureProviderReadTicket||!signatureContextCurrent(key,ticket))return;signatureProviderStatus={ready:false,mode:null,message:'No se pudo comprobar la conexión de firma. Puedes conservar la preparación y actualizar.'};sync();}),
  signatureApi.list(id).then(rows=>{if(read!==signatureReadTicket||!signatureContextCurrent(key,ticket))return;signatureRequests=rows;if(signatureReadNotice)signatureReadNotice.hidden=true;sync();},()=>{if(read!==signatureReadTicket||!signatureContextCurrent(key,ticket))return;signatureRequests=[];if(signatureReadNotice){signatureReadNotice.textContent='No se pudieron consultar los borradores del proyecto. Actualiza antes de guardar o enviar.';signatureReadNotice.hidden=false;}sync();})
 ]);
}
async function signatureOperation(id,key,operation,mutating=true){
 if(busy||profileSaving||!signatureContextCurrent(key))throw Error('La sesión o el proyecto cambió. Vuelve a consultar la solicitud.');
 const ticket=epoch,current=()=>signatureContextCurrent(key,ticket)&&signatureView.projectId===id,owner=Symbol('signature operation');
 if(mutating)++signatureReadTicket;signatureBusyOwner=owner;
 busy=true;shell?.setState({busy:true});signatureEditor?.setState({busy:true});
 try{
  const result=await operation(current);if(!current())throw Error('La sesión cambió. Actualiza la solicitud antes de continuar.');
  return result;
 }catch(error){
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
 const close=()=>{if(busy||profileSaving)return;closeSignatureWizard();signatureInitialDraft=null;createSelection=null;createFlow=null;signatureView={projectId:null,documentId:null};projectId=scope.project?.id||null;serviceId=null;adminSection='overview';message='';render();focusHeading();};
 const remember=(row,rows)=>{if(row)signatureRequests=rows||[row,...signatureRequests.filter(r=>r.id!==row.id)];};
 signatureEditor=mountSignatureWizard({root:slot,...signatureEditorProps(id),initialDraft,
  onChangeProject:()=>{if(busy||profileSaving||!canManageCompany())return;setProjectContext(null);if(companyKey!=='portfolio')companyNavigation?.selectCompany('portfolio');data=projectWorkspaceSnapshot(sourceData,companyKey);closeSignatureWizard();signatureInitialDraft=null;projectId=null;serviceId=null;signatureView={projectId:null,documentId:null};createSelection='signature_request';render();focusHeading();},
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
function openDocumentProject(id){
 if(busy||state.status!=='ready'||!data.projects.some(p=>p.id===id))return;
 if(access==='admin')setProjectContext(id);
 closeWorkspace();workspaceOpen=false;globalSection='projects';createSelection=null;
 if(access==='admin'){projectId=id;serviceId=null;adminSection='documents';}
 else{clientView={projectId:id,serviceId:null,section:'documents'};}
 render();focusHeading();
}
function closeWorkspace(){++workspaceGeneration;workspace?.dispose();workspace=null;}
function openWorkspace(initialFilters){if(busy||state.status!=='ready'||!data)return;const firm=access==='admin'&&initialFilters?.firm;workspaceInitialFilters=access==='admin'&&companyKey!=='portfolio'?{firm:companyKey}:typeof firm==='string'&&(firm==='all'||Object.hasOwn(FIRMS,firm))?{firm}:{};if(initialFilters?.projectId&&data.projects.some(project=>project.id===initialFilters.projectId))workspaceInitialFilters.projectId=initialFilters.projectId;projectCreateOpen=false;globalSection='projects';createSelection=null;workspaceOpen=true;render();}
function leaveWorkspace(){if(state.status!=='ready')return;closeWorkspace();workspaceOpen=false;void reload();}
const downloadUrls=new Set();
const readLifecycle=createReadLifecycle();
const today=()=>new Intl.DateTimeFormat('sv-SE',{timeZone:'America/Mexico_City',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date());
function clearClientState(){readLifecycle.clear();clientRead?.clear();clientView={projectId:null,serviceId:null,section:'overview'};downloadState={};for(const url of downloadUrls)URL.revokeObjectURL(url);downloadUrls.clear();}
async function downloadDocument(document){if(access!=='client'||state.status!=='ready'||downloadState[document.id]?.status==='opening')return;const ticket=epoch;downloadState[document.id]={status:'opening'};render();try{const blob=await clientRead.downloadDocument(document);if(ticket!==epoch||state.status!=='ready'||access!=='client')return;const url=URL.createObjectURL(blob);downloadUrls.add(url);const link=el('a',{href:url,download:document.file_name});documentRoot().append(link);link.click();link.remove();setTimeout(()=>{URL.revokeObjectURL(url);downloadUrls.delete(url);},30000);downloadState[document.id]={status:'ready'};rememberDocument(document,'download');}catch{if(ticket===epoch)downloadState[document.id]={status:'error'};}finally{if(ticket===epoch&&state.status==='ready')render();}}
const documentRoot=()=>root.ownerDocument.body;
const drafts=new Map(); // Sólo memoria de esta sesión; nunca contraseñas ni datos entre cuentas.
let draftOwnerId=null;
const processDrafts=new Map();
let processEditProject=false,processFocusProjectId=null;
// Client records and catalog drafts never imply portal access or invitations.
let workspaceApi,serviceView={},projectTaskView={},catalogSelectedId=null,catalogReturn='company',authResumeContext=null;
const catalogDrafts=new Map(),workspaceRequests=new Map();
const workspaceInfo=()=>sourceData?.workspace||{clients:[],contacts:[],templates:[],instances:[],notes:[]};
const stableValue=value=>Array.isArray(value)?value.map(stableValue):value&&typeof value==='object'?Object.fromEntries(Object.keys(value).sort().map(key=>[key,stableValue(value[key])])):value;
const equalValue=(a,b)=>JSON.stringify(stableValue(a))===JSON.stringify(stableValue(b));
function requestId(key,input){const prior=workspaceRequests.get(key);if(prior&&!equalValue(prior.input,input))throw Error('Hay una operación pendiente de confirmar. Actualiza y revisa el registro antes de crear otro.');if(prior)return prior.id;const id=crypto.randomUUID();workspaceRequests.set(key,{id,input:structuredClone(input)});return id;}
async function writeWorkspace(operation,confirm,after,requestKey=null){
 if(clientPreview||busy||profileSaving||!canManageCompany())return;
 const ticket=epoch,owner=state.user.id,context=companyContextRevision;
 const current=()=>!disposed&&ticket===epoch&&state.status==='ready'&&state.user?.id===owner&&access==='admin'&&adminContextConfirmed&&context===companyContextRevision;
 busy=true;message='Guardando…';render();let acknowledged=false;
 try{const result=await operation();acknowledged=true;if(!current())return;if(await reload(ticket)!==true||!current())return;if(!confirm(result))throw Error('Falta confirmar la lectura guardada.');after?.(result);message='Guardado.';}
 catch(error){if(!acknowledged&&error.confirmedRejection&&requestKey)workspaceRequests.delete(requestKey);if(current())message=acknowledged?'La operación fue recibida, pero falta confirmar todos sus datos. Actualiza y revisa antes de volver a guardar.':error.message||'No se confirmó el guardado. Actualiza antes de reintentar.';}
 finally{busy=false;if(current()&&data){render();focusHeading();}}
}
function pickerOptions(key){return {
 clients:workspaceInfo().clients,contacts:workspaceInfo().contacts,clientDraft:drafts.get(key+':picker')||{},
 onClientDraft:value=>{if(!busy)drafts.set(key+':picker',structuredClone(value));},
 onCreateClient:input=>{if(busy)return;let id;const requestKey=key+':new-client';try{id=requestId(requestKey,input);}catch(error){message=error.message;render();return;}void writeWorkspace(()=>workspaceApi.createClient(id,input),row=>workspaceInfo().clients.some(x=>x.id===row.id&&x.display_name===row.display_name&&x.kind===row.kind&&x.email===row.email&&x.phone===row.phone&&x.address===row.address),row=>{const base=drafts.get(key)||{};const project=sourceData.projects.find(x=>key==='project:'+x.id+':edit');drafts.set(key,{...base,values:{...(base.values||project||{}),client_id:row.id,contact_id:null},context:base.context||{revision:project?.revision}});drafts.set(key+':picker',{query:'',mode:'select'});workspaceRequests.delete(requestKey);},requestKey);},
 onCreateContact:(clientId,input)=>{if(busy)return;let id;const requestKey=key+':new-contact:'+clientId;try{id=requestId(requestKey,input);}catch(error){message=error.message;render();return;}void writeWorkspace(()=>workspaceApi.createContact(id,clientId,input),row=>workspaceInfo().contacts.some(x=>x.id===row.id&&x.client_id===clientId&&x.display_name===row.display_name&&x.email===row.email&&x.phone===row.phone),row=>{const base=drafts.get(key)||{};drafts.set(key,{...base,values:{...base.values,client_id:clientId,contact_id:row.id}});drafts.set(key+':picker',{query:'',mode:'select'});workspaceRequests.delete(requestKey);},requestKey);}
 };}
function openCatalog(id=null,returnTo='company'){
 if(busy||profileSaving||!canManageCompany())return;catalogSelectedId=id&&workspaceInfo().templates.some(t=>t.id===id)?id:workspaceInfo().templates[0]?.id||null;catalogReturn=returnTo;accountView='catalog';message='';render();focusHeading();
}
function renderCatalog(){
 const key=catalogSelectedId||'new';root.replaceChildren(renderCatalogSettings({document:root.ownerDocument,templates:workspaceInfo().templates,selectedId:catalogSelectedId,draft:catalogDrafts.get(key)||null,busy:busy||profileSaving,message,
 onSelect:id=>{if(busy)return;catalogSelectedId=id;message='';render();focusHeading();},onDraft:value=>{if(!busy)catalogDrafts.set(key,structuredClone(value));},
 onNew:()=>{if(busy)return;catalogSelectedId=null;catalogDrafts.set('new',{id:null,firm_key:companyKey==='portfolio'?'':companyKey,code:'',title:'',duration_days:null,revision:0,active:true,published:false,stages:[]});message='';render();focusHeading();},
 onClose:()=>{if(busy)return;accountView=catalogReturn==='project'?null:'company';message='';render();focusHeading();},
 onSave:input=>{if(busy)return;let id;const requestKey='template:'+key;try{id=input.id||requestId(requestKey,input);}catch(error){message=error.message;render();return;}void writeWorkspace(()=>workspaceApi.saveTemplate(id,input.revision||0,input),row=>workspaceInfo().templates.some(x=>x.id===row.id&&x.revision===row.revision&&equalValue(x.stages,row.stages)&&x.title===row.title&&x.duration_days===row.duration_days&&x.published===row.published),row=>{catalogDrafts.delete(key);catalogSelectedId=row.id;workspaceRequests.delete(requestKey);},requestKey);}
 }));
}
function editProject(project){if(busy||!canManageCompany())return;setProjectContext(project.id);projectId=project.id;adminSection='settings';processEditProject=true;message='';render();focusHeading();}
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
 const info=workspaceInfo(),view=serviceView[project.id]||{};
 root.replaceChildren(renderProjectServices({document:root.ownerDocument,project,templates:info.templates,instances:info.instances,services:sourceData.services,stages:sourceData.stages,tasks:sourceData.tasks,view,busy:busy||profileSaving,message,
 onViewChange:value=>{if(!busy)serviceView[project.id]=value;},onEditProject:()=>editProject(project),onCatalog:id=>openCatalog(id,'project'),onTasks:id=>{projectTaskView[project.id]={...(projectTaskView[project.id]||{}),service:id};adminGo('processes',id);},
 onAdd:(template,input)=>{if(busy)return;const key='service:'+project.id+':'+template.id;let id;try{id=requestId(key,{template_id:template.id,...input});}catch(error){message=error.message;render();return;}void writeWorkspace(()=>workspaceApi.setService(id,project.id,template,input,0),serviceConfirmed,()=>{serviceView[project.id]={...(serviceView[project.id]||{}),addOpen:false,draft:{}};workspaceRequests.delete(key);},key);},
 onUpdate:(service,template,input)=>{if(busy)return;void writeWorkspace(()=>workspaceApi.setService(service.id,project.id,template,input,service.revision),serviceConfirmed,()=>{delete serviceView[project.id]?.edits?.[service.id];});}
 }));
}
function renderTasks(project){
 const current=projectTaskView[project.id]||{};if(pendingCreateTarget?.startsWith('stage:')){current.addOpen=true;current.newTask={...current.newTask,stage_id:pendingCreateTarget.split(':')[1]};pendingCreateTarget=null;projectTaskView[project.id]=current;}
 root.replaceChildren(renderProjectTasks({document:root.ownerDocument,project,services:sourceData.services,stages:sourceData.stages,tasks:sourceData.tasks,view:current,busy,nowDate:today(),onViewChange:value=>{if(!busy)projectTaskView[project.id]=value;},onServices:()=>adminGo('services'),
 onSave:(task,input)=>{if(busy)return;void writeWorkspace(()=>api.updateTaskWithDetails(task,input),row=>sourceData.tasks.some(t=>t.id===row.id&&t.revision===row.revision&&t.status===row.status&&t.title===row.title&&t.starts_on===row.starts_on&&t.due_on===row.due_on),()=>{delete projectTaskView[project.id]?.drafts?.[task.id];});},
 onAdd:input=>{if(busy)return;const key='task:'+project.id+':'+input.stage_id;let id;try{id=requestId(key,input);}catch(error){message=error.message;render();return;}const stage=sourceData.stages.find(s=>s.id===input.stage_id);if(!stage)return;void writeWorkspace(()=>api.createTask({...input,id,position:sourceData.tasks.filter(t=>t.stage_id===stage.id).length+1}),row=>sourceData.tasks.some(t=>t.id===row.id&&t.stage_id===stage.id&&t.title===row.title),()=>{projectTaskView[project.id]={...(projectTaskView[project.id]||{}),addOpen:false,newTask:{}};workspaceRequests.delete(key);},key);}
 }));if(message)root.prepend(notice(message,message!=='Guardado.'&&message!=='Guardando…'));
}
function renderProjectNotes(project){
 const key='notes:'+project.id,section=el('section',{class:'unara-project-notes'},el('h2',{text:'Notas'}),el('p',{class:'ps-muted',text:'Notas internas del equipo para este proyecto.'}));
 if(message)section.append(notice(message));
 const draft=drafts.get(key)||'',form=el('form',{}),text=el('textarea',{'aria-label':'Nueva nota interna',maxLength:10000,value:draft,disabled:busy});text.addEventListener('input',()=>drafts.set(key,text.value));form.append(text,el('button',{type:'submit',class:'ps-primary',text:'Agregar nota',disabled:busy}));
 form.onsubmit=event=>{event.preventDefault();if(busy||!text.value.trim())return;const body=text.value.trim();let id;try{id=requestId(key,body);}catch(error){message=error.message;render();return;}void writeWorkspace(()=>workspaceApi.createNote(id,project.id,body),row=>workspaceInfo().notes.some(n=>n.id===row.id&&n.body===body&&n.project_id===project.id),()=>{drafts.delete(key);workspaceRequests.delete(key);},key);};section.append(form);
 const notes=workspaceInfo().notes.filter(n=>n.project_id===project.id).sort((a,b)=>b.created_at.localeCompare(a.created_at));for(const note of notes)section.append(el('article',{},el('p',{text:note.body}),el('small',{text:new Intl.DateTimeFormat('es-MX',{dateStyle:'medium',timeStyle:'short',timeZone:'America/Mexico_City'}).format(new Date(note.created_at))})));if(!notes.length)section.append(el('p',{class:'ps-muted',text:'Todavía no hay notas en este proyecto.'}));root.replaceChildren(section);
}

function renderAuth(){
 root=outerRoot;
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
 const isCurrent=readLifecycle.begin(()=>ticket===epoch&&state.status==='ready'),userId=state.user?.id,priorAccess=access;
 try{
  const isAdmin=await api.isAdmin(userId);if(!isCurrent())return false;let result,kind;
  if(isAdmin===true){const[core,sharing,workspace]=await Promise.all([api.load(),clientAdmin.load(),workspaceApi.load()]);if(!isCurrent())return false;result={...core,sharing,workspace};kind='admin';}
  else if(isAdmin===false){
   adminContextConfirmed=false;staffContextConfirmed=false;access=null;clearOverviewRead();clearVisionHome();clearProjectGallery();clearClientPreview();closeSignatureWizard();signatureInitialDraft=null;closeWorkspace();workspaceOpen=false;disposeCompanyNavigation();
   if(priorAccess==='admin'){drafts.clear();companyDrafts.clear();recentDocuments.clear();processDrafts.clear();catalogDrafts.clear();workspaceRequests.clear();}
   sourceData=null;data=null;ensureShell();root.replaceChildren(notice('Confirmando el acceso del portal…'));
   const eligible=await overviewApi.resolveAccess(userId,isCurrent);if(!isCurrent())return false;if(eligible===true){result=await overviewApi.load(isCurrent);kind='staff';}else if(eligible===false){result=await clientRead.load(userId);kind='client';}else throw Error('No se confirmó el acceso del portal.');}
  else throw Error('No se confirmó el acceso del portal.');
  if(!isCurrent())return false;
  if(kind!=='admin'){
   if(accountView&&!['profile','security'].includes(accountView))accountView=null;
   clearVisionHome();clearProjectGallery();clearClientPreview();closeSignatureWizard();signatureInitialDraft=null;
   drafts.clear();companyDrafts.clear();recentDocuments.clear();processDrafts.clear();catalogDrafts.clear();workspaceRequests.clear();serviceView={};projectTaskView={};documentsView={screen:'categories'};
   createSelection=null;createTaskProjectId=null;pendingCreateTarget=null;requestTaskId=null;createFlow=null;projectCreateOpen=false;projectCreatePending=null;workspaceOpen=false;closeWorkspace();adminTaskView={firm:'all',due:'all'};workspaceInitialFilters={};
  }
  if(priorAccess!==kind)disposeCompanyNavigation();access=kind;adminContextConfirmed=kind==='admin';staffContextConfirmed=kind==='staff';sourceData=result;
  if(kind==='client'){globalSection='projects';projectId=null;serviceId=null;projectContextId=null;pendingCompanyKey=null;pendingProjectSection=null;companyKey='portfolio';disposeCompanyNavigation();companyDrafts.clear();}
  else if(projectContextId&&!result.projects.some(p=>p.id===projectContextId&&(kind==='staff'||p.status==='active'))){projectContextId=null;pendingCompanyKey=null;pendingProjectSection=null;companyKey='portfolio';projectId=null;serviceId=null;globalSection='projects';adminHomeView='projects';disposeCompanyNavigation();}
  if(!projectContextId&&companyKey!=='portfolio'){companyKey='portfolio';disposeCompanyNavigation();}
  data=kind==='admin'?projectWorkspaceSnapshot(result,companyKey):result;
  if(!data.projects.some(p=>p.id===projectId)){projectId=null;serviceId=null;}
  if(gallerySession)resetProjectGalleryData();if(visionSession)resetVisionData();clearOverviewRead();
  if(kind==='staff'){globalSection=projectContextId?'overview':'projects';projectId=null;serviceId=null;adminHomeView='projects';}
  const previewIntent=clientPreviewResume;clientPreviewResume=null;
  if(previewIntent&&kind==='admin'&&previewIntent.owner===state.user?.id&&previewIntent.id===projectId&&previewIntent.company===companyKey&&enterClientPreview(previewIntent.view))return true;
  if(clientPreview){if(previewScopeCurrent(clientPreview)){void loadClientPreview(clientPreview);}else clearClientPreview();}render();return true;
 }catch{if(isCurrent()){clearOverviewRead();clearVisionHome();clearProjectGallery();clearClientPreview();data=null;sourceData=null;adminContextConfirmed=false;staffContextConfirmed=false;disposeCompanyNavigation();ensureShell();shell.setState({busy:false});root.replaceChildren(el('section',{class:'card'},el('h1',{text:'No se pudo consultar el entorno'}),notice('No se pudo confirmar el acceso o la lectura. Actualiza para volver a consultar.',true),button('Reintentar consulta',()=>reload()),button('Cerrar sesión',()=>auth.signOut(),true)));}return false;}
}
async function save(operation){if(clientPreview||busy||state.status!=='ready'||access!=='admin')return;const ticket=epoch;busy=true;message='Guardando…';render();return saveAndRefresh({write:()=>operation(()=>ticket===epoch&&state.status==='ready'&&access==='admin'),refresh:()=>reload(ticket),isCurrent:()=>ticket===epoch&&state.status==='ready',onSaved:()=>{message='Guardado.';render();},onError:e=>{message=e.message||'No se pudo confirmar el guardado.';render();},onFinally:()=>{busy=false;if(state.status==='ready'&&data)render();}});}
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
 if(busy||profileSaving||!canManageCompany()||!sourceData.projects.some(row=>row.id===id&&row.status==='active'))return;
 setProjectContext(id);if(companyKey!=='portfolio')companyNavigation?.selectCompany('portfolio');
 accountView=null;shell?.closeCreate(false);closeWorkspace();workspaceOpen=false;globalSection='projects';projectId=id;serviceId=null;createSelection=null;projectCreateOpen=false;createFlow=null;adminSection='services';processEditProject=false;message='';render();focusHeading();
}
function renderProcessConfiguration(project){
 if(!canManageCompany())return;
  const key='project:'+project.id+':edit',active=root.ownerDocument.activeElement,previous=root.querySelector('.unara-project-editor'),inside=Boolean(previous?.contains(active));
  const savedFocus=inside?{name:active.name,value:active.value,action:active.getAttribute('data-pe-action'),heading:active.tagName==='H1',start:active.selectionStart,end:active.selectionEnd}:null;
  root.replaceChildren(renderProjectEditor({document:root.ownerDocument,project,values:drafts.get(key)?.values||{},busy:busy||profileSaving,message,...pickerOptions(key),
   onDraft:values=>{if(!busy&&!profileSaving&&projectId===project.id)drafts.set(key,{values:{...values},context:drafts.get(key)?.context||{revision:project.revision},open:true});},
   onBack:()=>{if(busy||profileSaving)return;processEditProject=false;adminSection='services';message='';render();focusHeading();},
   onDiscard:()=>{if(busy||profileSaving)return;drafts.delete(key);message='Cambios descartados.';render();focusHeading();},
   onSubmit:input=>{if(busy||profileSaving||!canManageCompany()||projectId!==project.id)return;void writeWorkspace(()=>api.updateProject({...project,revision:drafts.get(key)?.context?.revision||project.revision},input),row=>sourceData.projects.some(p=>p.id===row.id&&p.revision===row.revision&&p.title===input.title&&p.development_route===(input.development_route||null)&&p.disposition===input.disposition&&p.client_id===(input.client_id||null)&&p.contact_id===(input.contact_id||null)),()=>{drafts.delete(key);});}
  }));
  if(savedFocus){let target=savedFocus.name?[...root.querySelectorAll('[name]')].find(node=>node.name===savedFocus.name&&(node.type!=='radio'||node.value===savedFocus.value)):savedFocus.action?root.querySelector('[data-pe-action=\"'+savedFocus.action+'\"]'):savedFocus.heading?root.querySelector('h1'):null;if(target?.disabled)target=root.querySelector('h1');if(target){target.tabIndex=target.tagName==='H1'?-1:target.tabIndex;target.focus();if(target.type==='text'&&Number.isInteger(savedFocus.start))target.setSelectionRange(savedFocus.start,savedFocus.end);}}
}

function saveNewProject(input,intent,existingAttempt=null){
 if(busy||state.status!=='ready'||access!=='admin')return;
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
function adminGo(section,id=serviceId){if(clientPreview||busy)return;adminSection=section;serviceId=id;message='';render();focusHeading();}
function openAdminProject(id){if(busy||!canManageCompany()||!sourceData.projects.some(p=>p.id===id&&p.status==='active'))return;const firm=pendingCompanyKey,section=pendingProjectSection;setProjectContext(id);pendingCompanyKey=null;pendingProjectSection=null;if(firm){requestProjectCompany(firm);return;}if(section==='overview'){openSharedOverview();return;}if(companyKey!=='portfolio')companyNavigation?.selectCompany('portfolio');data=projectWorkspaceSnapshot(sourceData,companyKey);processEditProject=false;projectCreateOpen=false;projectId=id;serviceId=null;globalSection='projects';adminSection=section==='documents'?'documents':'overview';taskFilter='all';message='';render();focusHeading();}
function taskService(task){return data.stages.find(s=>s.id===task.stage_id)?.service_id||null;}
function metric(label,value){return el('article',{class:'summary-card'},el('p',{class:'metric-label',text:label}),el('strong',{class:'metric-value',text:String(value)}));}
function serviceCard(s){const p=progress(serviceTasks(data,s.id));const b=el('button',{type:'button',class:'company-card','data-firm':s.firm_key,disabled:busy,onclick:()=>adminGo('processes',s.id)},el('p',{class:'eyebrow',text:FIRMS[s.firm_key]||s.firm_key}),el('h3',{text:s.title}),el('div',{class:'company-meta'},el('span',{text:p.percent===100?'Completado':'En seguimiento'}),el('strong',{text:p.percent===null?'Sin tareas':p.percent+'%'})));return b;}
function openHomeTask(task,scope){
 if(busy||profileSaving||state.status!=='ready'||access!=='admin'||!data||!task||!scope)return;
 const current=data.tasks.find(row=>row.id===task.id),stage=current&&data.stages.find(row=>row.id===current.stage_id),service=stage&&data.services.find(row=>row.id===stage.service_id&&row.active===true),project=service&&data.projects.find(row=>row.id===service.project_id&&row.status==='active');
 if(!project||project.id!==scope.projectId||service.id!==scope.serviceId)return;
 setProjectContext(project.id);accountView=null;closeWorkspace();workspaceOpen=false;globalSection='projects';projectId=project.id;serviceId=service.id;adminSection='processes';taskFilter='all';message='';render();focusHeading();
}
function renderAdminOverview(project,services){
 const info=workspaceInfo(),client=info.clients.find(c=>c.id===project.client_id)||null;
 root.replaceChildren(renderProjectHome({document:root.ownerDocument,project,client,contacts:info.contacts.filter(c=>c.client_id===project.client_id).map(c=>({...c,is_primary:c.id===project.contact_id})),otherProjects:sourceData.projects.filter(p=>p.client_id&&p.client_id===project.client_id&&p.id!==project.id),services:sourceData.services,stages:sourceData.stages,tasks:sourceData.tasks,documents:sourceData.sharing.documents,nowDate:today(),busy,onAssignClient:()=>editProject(project),onOpenProject:openAdminProject,onNavigate:(section,context={})=>{if(section==='billing'){openSharedOverview();return;}if(section==='tasks'){projectTaskView[project.id]={...(projectTaskView[project.id]||{}),service:context.serviceId||'all'};adminGo('processes',context.serviceId||null);return;}adminGo(section==='files'?'documents':'services',context.serviceId||null);}}));root.querySelector('.uph-billing')?.remove();root.querySelector('.uph-bottom')?.classList.add('project-billing-hidden');
}

function renderWorkspace(){
 if(workspace)return;
 const ticket=epoch,owner=state.user.id,kind=access,generation=++workspaceGeneration,company=companyKey,companyRevision=companyContextRevision;
 const current=()=>!disposed&&workspaceOpen&&ticket===epoch&&generation===workspaceGeneration&&companyRevision===companyContextRevision&&company===companyKey&&state.status==='ready'&&state.user?.id===owner&&access===kind;
 const initial=data;let initialAvailable=true;
 const loadWorkCore=async()=>{
  if(!current())throw Error('La sesión cambió.');
  if(initialAvailable){initialAvailable=false;return structuredClone(initial);}
  const admin=await api.isAdmin(owner);if(!current())throw Error('La sesión cambió.');
  if(admin!==(kind==='admin')){
   closeWorkspace();workspaceOpen=false;void reload(ticket);
   throw Error('El acceso cambió. Actualiza el portal.');
  }
  const result=admin?await api.load():await clientRead.load(owner);
  if(!current())throw Error('La sesión cambió.');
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
 if(state.status!=='ready'||!data)return;
 if(['admin','staff'].includes(access)&&companyKey!=='portfolio'&&!projectContextId){projectPicker({company:companyKey});return;}
 if(gallerySession&&!isProjectGalleryRoute())clearProjectGallery();
 if(visionSession&&!isVisionHomeRoute())clearVisionHome();
 if(overviewSession&&!overviewContextCurrent(overviewSession))clearOverviewRead();
 if(clientPreview&&!previewScopeCurrent(clientPreview))clearClientPreview();
 if(createSelection!=='signature-document'||!canManageCompany()){closeSignatureWizard();signatureInitialDraft=null;}
 ensureShell();
 if(clientPreview){renderClientPreview();return;}
 if(accountView){renderAccountSettings();return;}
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
   onSubmit:(input,{intent})=>{if(busy||projectCreatePending)return;saveNewProject(input,intent);}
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
    taskView:adminTaskView,onTaskViewChange:next=>{adminTaskView={...next};},
    onCreateProject:()=>beginCreate('project'),
    onOpenProject:openAdminProject,
    onTask:openHomeTask,
    onAllTasks:()=>openWorkspace({firm:adminTaskView.firm}),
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
 documentsBox.append(addForm('project:'+project.id+':'+(contractMode?'contract':'document'),contractMode?'Registrar contrato PDF':'Agregar documento privado',[field('Título del documento','title'),field('Servicio','service_id','text',[['','General del expediente'],...services.map(s=>[s.id,s.title])]),uploadFile,field('Visibilidad','shared_with_client','text',[['false','Interno'],['true','Compartido con el cliente']])],(input,base,isCurrent)=>{if(contractMode&&input.file?.type!=='application/pdf')throw new Error('Selecciona un contrato en formato PDF.');return clientAdmin.uploadDocument(project.id,input.service_id||null,input.file,{title:input.title,shared_with_client:input.shared_with_client==='true'},isCurrent);}));
 for(const document of sharedDocuments){documentsBox.append(el('p',{text:document.title+' · '+(document.active?(document.shared_with_client?'Compartido':'Interno'):'Retirado')}));documentsBox.append(addForm('document:'+document.id+':sharing','Visibilidad: '+document.title,[field('Visibilidad','visibility','text',[['private','Interno'],['shared','Compartido con el cliente'],['inactive','Retirado']])],input=>clientAdmin.setDocumentSharing(document,{active:input.visibility!=='inactive',shared_with_client:input.visibility==='shared'}),{visibility:!document.active?'inactive':document.shared_with_client?'shared':'private'}));}
 root.append(documentsBox);

 return;}
 if(adminSection==='timeline'){
 root.append(renderTimeline({document:root.ownerDocument,services,getProgress:s=>progress(serviceTasks(data,s.id)),onSelectService:s=>adminGo('processes',s.id),scopeNote:'Avance de coordinación calculado con tareas; no representa avance físico de obra.'}));return;
 }
 if(adminSection==='settings'){renderProcessConfiguration(project);return;}


}

 api=createData(client);workspaceApi=createWorkspaceData(client);clientRead=createClientData(client);clientAdmin=createClientAdministration(client);signatureApi=createSignatureData(client);clientPreviewRead=createClientPreviewData(client);projectCoversApi=createProjectCovers(client);visionApi=createVisionData(client);overviewApi=createOverviewData(client);
 auth=createAuth(client,next=>{
 if(next.status==='loading'&&state.status==='ready'&&state.user?.id)authResumeContext={owner:state.user.id,projectContextId,pendingCompanyKey,pendingProjectSection,projectId,serviceId,adminSection,globalSection,adminHomeView,projectCreateOpen,projectCreatePending,workspaceOpen,accountView,createSelection,createFlow,signatureView:{...signatureView},signatureDraft:signatureEditor?.getDraftState()||signatureInitialDraft,clientPreviewIntent:clientPreview?{owner:clientPreview.owner,id:clientPreview.id,company:clientPreview.company,view:clientPreview.view}:null};
 signatureView={projectId:null,documentId:null};processEditProject=false;++profileReadGeneration;profileState={status:'idle'};closeWorkspace();disposeShell();adminContextConfirmed=false;staffContextConfirmed=false;sourceData=null;globalSection='projects';documentsView={};createSelection=null;createTaskProjectId=null;pendingCreateTarget=null;adminHomeView='home';projectCreateOpen=false;createFlow=null;requestTaskId=null;
 if(next.status!=='ready'){access=null;clearClientState();}
 if(next.status!=='loading'){
  const confirmedId=next.user?.id??null;
  if(next.status==='signedout'||next.status==='error'||!confirmedId||(draftOwnerId!==null&&confirmedId!==draftOwnerId)){
   signatureInitialDraft=null;projectContextId=null;pendingCompanyKey=null;pendingProjectSection=null;staffContextConfirmed=false;galleryView={query:'',company:'all',page:1};resetAccountSettings();lkSection='home';lkView={projectId:null,bindChoices:{}};amSection='summary';amView={projectId:null};drafts.clear();processDrafts.clear();catalogDrafts.clear();workspaceRequests.clear();serviceView={};projectTaskView={};authResumeContext=null;processFocusProjectId=null;recentDocuments.clear();companyDrafts.clear();companyKey='portfolio';++companyContextRevision;draftOwnerId=null;projectCreatePending=null;adminTaskView={firm:'all',due:'all'};workspaceInitialFilters={};
  }
  if(next.status==='ready')draftOwnerId=confirmedId;
 }
 state=next;const ticket=++epoch;
 if(next.status==='ready'){
  const resume=authResumeContext?.owner===next.user.id?authResumeContext:null;authResumeContext=null;
  if(resume){({projectContextId,pendingCompanyKey,pendingProjectSection,projectId,serviceId,adminSection,globalSection,adminHomeView,projectCreateOpen,projectCreatePending,workspaceOpen,accountView,createSelection,createFlow,signatureView}=resume);signatureInitialDraft=resume.signatureDraft||null;}else{workspaceOpen=false;signatureInitialDraft=null;}
  clientPreviewResume=resume?.clientPreviewIntent||null;
  message='';ensureShell();root.replaceChildren(notice('Consultando proyectos…'));void reload(ticket);
 }else{data=null;projectId=null;serviceId=null;adminSection='overview';taskFilter='all';renderAuth();}
 });
 const ready=auth.start();
 let disposed=false;
 return Object.freeze({ready,dispose(){if(disposed)return;signatureView={projectId:null,documentId:null};signatureInitialDraft=null;resetAccountSettings();amSection='summary';amView={projectId:null};closeWorkspace();disposeShell();root=outerRoot;disposed=true;++epoch;access=null;state={status:'disposed'};auth.dispose();clearClientState();drafts.clear();processDrafts.clear();catalogDrafts.clear();workspaceRequests.clear();serviceView={};projectTaskView={};authResumeContext=null;recentDocuments.clear();companyDrafts.clear();companyKey='portfolio';projectContextId=null;pendingCompanyKey=null;pendingProjectSection=null;staffContextConfirmed=false;clearOverviewRead();sourceData=null;adminContextConfirmed=false;draftOwnerId=null;data=null;projectId=null;serviceId=null;root.replaceChildren();}});
}
