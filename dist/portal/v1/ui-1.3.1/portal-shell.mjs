import {showAccountFeed,accountItems,quickFind} from './account-feed.mjs?v=1.3.7';
import {createHeaderCompanyLogo} from './company-header-logo.mjs';
import {profileInitials} from '../1.5.14/avatar-initials.mjs';
let nextShellId=0;
const labels=Object.freeze({projects:'Proyectos',overview:'Overview',documents:'Documentos'});
const icons=Object.freeze({
 client:[['circle',{cx:12,cy:8,r:4}],['path',{d:'M4 21v-2a8 8 0 0 1 16 0v2'}]],
 overview:[['path',{d:'M4 36V4h12v32M24 36V4h12v32M4 23h32'}]],
 projects:[['rect',{x:3,y:3,width:7,height:7,rx:1.5}],['rect',{x:14,y:3,width:7,height:7,rx:1.5}],['rect',{x:3,y:14,width:7,height:7,rx:1.5}],['rect',{x:14,y:14,width:7,height:7,rx:1.5}]],
 documents:[['path',{d:'M4 7h6l2 2h8v11H4z'}],['path',{d:'M4 7V4h7l2 3'}]],
 billing:[['path',{d:'M6 3h12v18l-3-2-3 2-3-2-3 2z'}],['path',{d:'M14.5 8.5c-.5-.7-1.3-1-2.2-1-1.2 0-2.3.6-2.3 1.7 0 2.5 4.7.8 4.7 3.4 0 1.1-1 1.9-2.4 1.9-1 0-1.9-.4-2.6-1.1M12.3 6v10'}]],
 insights:[['path',{d:'M4 20V11h4v9M10 20V4h4v16M16 20V8h4v12'}]],
 plus:[['path',{d:'M12 5v14M5 12h14'}]],
 task:[['circle',{cx:12,cy:12,r:9}],['path',{d:'m8 12 3 3 5-6'}]],
 upload:[['path',{d:'M5 15v5h14v-5M12 16V4m-5 5 5-5 5 5'}]],
 refresh:[['path',{d:'M20 7v5h-5M4 17v-5h5'}],['path',{d:'M6.1 7a7 7 0 0 1 11.5-1L20 9M4 15l2.4 3A7 7 0 0 0 18 17'}]],
 signout:[['path',{d:'M9 4H4v16h5M13 7l5 5-5 5M8 12h12'}]],
 close:[['path',{d:'m6 6 12 12M18 6 6 18'}]],
 signature:[['path',{d:'M4 20h5l11-11-5-5L4 15v5zM13 6l5 5M4 20h16'}]],
 contract:[['path',{d:'M6 3h8l4 4v14H6zM14 3v5h4M9 12h6M9 16h4'}]],
 progress:[['path',{d:'M4 20h16M6 17v-5M12 17V8M18 17V4'}]],
 request:[['path',{d:'m3 11 18-8-8 18-2-8-8-2zM11 13l10-10'}]],
 eye:[['path',{d:'M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12z'}],['circle',{cx:12,cy:12,r:3}]],
});
/** Persistent, ordinary presentation shell. The caller supplies its verified
 * role and routes; this component creates no account, session or data access.
 */
export function createPortalShell({root,admin=false,userEmail='',userFirstName='',userLastName='',userPhotoUrl='',onNavigate,onCreate,onRefresh,onSignOut,getFeed,searchable=false,onAccountNavigate,onClientPreviewToggle,createAvailability={},workspace=false,accountActions=[]}={}){
 if(!root?.ownerDocument||typeof root.replaceChildren!=='function')throw new TypeError('Falta el contenedor del portal.');
 const doc=root.ownerDocument,id='unara-create-'+(++nextShellId);
 const el=(tag,props={},...children)=>{const n=doc.createElement(tag);for(const[k,v]of Object.entries(props)){if(k==='text')n.textContent=String(v??'');else if(k==='class')n.className=v;else if(k in n)n[k]=v;else n.setAttribute(k,String(v));}for(const c of children.flat())if(c!=null)n.append(c.nodeType?c:doc.createTextNode(String(c)));return n;};
 const svgElement=tag=>typeof doc.createElementNS==='function'?doc.createElementNS('http://www.w3.org/2000/svg',tag):doc.createElement(tag);
 function icon(name){const svg=svgElement('svg');for(const[k,v]of Object.entries({viewBox:name==='overview'?'0 0 40 40':'0 0 24 24',width:24,height:24,fill:'none',stroke:'currentColor','stroke-width':name==='overview'?3:1.7,'stroke-linecap':name==='overview'?'butt':'round','stroke-linejoin':name==='overview'?'miter':'round','aria-hidden':'true',focusable:'false'}))svg.setAttribute(k,String(v));for(const[tag,attrs]of icons[name]||icons.projects){const child=svgElement(tag);for(const[k,v]of Object.entries(attrs))child.setAttribute(k,String(v));svg.append(child);}return svg;}
 const available={project:workspace?createAvailability?.project===true:true,client:createAvailability?.client===true,task:workspace?createAvailability?.task===true:true,document:workspace?createAvailability?.document===true:true,signature_request:createAvailability?.signature_request===true,contract:createAvailability?.contract===true,charge:createAvailability?.charge===true,progress:createAvailability?.progress===true,client_request:createAvailability?.client_request===true};
 let disposed=false,state={active:'projects',admin:admin===true,workspace:workspace===true,userEmail:typeof userEmail==='string'?userEmail:'',userFirstName:typeof userFirstName==='string'?userFirstName:'',userLastName:typeof userLastName==='string'?userLastName:'',userPhotoUrl:typeof userPhotoUrl==='string'?userPhotoUrl:'',busy:false,title:'Proyectos',canManageCompany:false,clientPreviewAvailable:false,clientPreviewActive:false};
 const shell=el('div',{class:'unara-app-shell'}),rail=el('aside',{class:'unara-rail','aria-label':'UNARA · Navegación principal'});
 const main=el('div',{class:'unara-shell-main'}),content=el('div',{class:'unara-shell-content',role:'region','aria-label':'Contenido del portal'});
 content.id='unara-main-content';content.tabIndex=-1;
 const skipLink=doc.querySelector?.('.skip-link')??null,previousSkipHref=skipLink?.getAttribute('href')??'#app';
 function button(label,action,className){const b=el('button',{type:'button',class:className,'aria-label':label});b.addEventListener('click',()=>{if(!disposed&&!b.disabled)action();});return b;}
 const brand=button('UNARA · Proyectos',()=>navigate('projects'),'unara-rail-brand');
 brand.append(el('img',{src:'../unara-mark.svg',alt:'',width:38,height:38}),el('span',{text:'UNARA'}));
 const create=button('Crear',()=>toggleCreate(),'unara-create-button');
 create.setAttribute('aria-expanded','false');create.setAttribute('aria-controls',id);create.setAttribute('aria-haspopup','dialog');
 create.append(icon('plus'),el('span',{text:'Crear'}));
 const nav=el('nav',{class:'unara-rail-nav','aria-label':'Secciones del portal',hidden:true}),links=new Map();
 for(const[key,label]of Object.entries(labels)){const b=button(label,()=>navigate(key),'unara-rail-link');b.setAttribute('data-nav',key);b.append(icon(key));if(key==='documents')b.append(el('span',{class:'unara-rail-label-desktop',text:label}),el('span',{class:'unara-rail-label-mobile',text:'Archivos'}));else b.append(el('span',{text:label}));nav.append(b);links.set(key,b);}
 const insights=button('Insights · Próximamente',()=>{},'unara-rail-link');
 insights.disabled=true;insights.setAttribute('aria-disabled','true');insights.setAttribute('data-nav','insights');insights.setAttribute('title','Próximamente');
 insights.append(icon('insights'),el('span',{text:'Insights'}),el('small',{class:'unara-soon',text:'Próximamente'}));nav.append(insights);
 const companySlot=el('fieldset',{class:'unara-company-slot','aria-label':'Empresa y navegación por proyecto'});companySlot.hidden=true;
 const footer=el('div',{class:'unara-rail-footer'}),avatar=el('span',{class:'unara-account-avatar','aria-hidden':'true'}),accountLabel=el('span',{class:'unara-account-label'}),account=button('Abrir menú de cuenta',()=>toggleAccount(),'unara-account');account.append(avatar,accountLabel);account.setAttribute('aria-haspopup','dialog');account.setAttribute('aria-expanded','false');account.setAttribute('aria-controls',id+'-account');
 const railSignout=button('Cerrar sesión',()=>signOut(),'unara-rail-signout');railSignout.setAttribute('title','Cerrar sesión');railSignout.append(icon('signout'));
 const version=doc.querySelector?.('meta[name="unara-design-version"]')?.content?.trim();
 footer.append(account);
 if(version)footer.append(el('span',{class:'unara-rail-version',text:'v'+version}));
 footer.append(railSignout);rail.append(brand,create,companySlot,nav,footer);
 const contextSlot=el('fieldset',{class:'unara-context-slot','aria-label':'Navegación contextual'});contextSlot.hidden=true;
 const title=el('h1',{class:'unara-shell-title',text:'Proyectos'});
 const clientPreviewToggle=button('Vista del cliente',()=>toggleClientPreview(),'unara-client-preview-toggle');clientPreviewToggle.setAttribute('data-client-preview-toggle','');clientPreviewToggle.setAttribute('aria-label','Abrir Vista del cliente en otra pestaña');clientPreviewToggle.hidden=true;
 const previewEye=icon('eye');previewEye.setAttribute('width','16');previewEye.setAttribute('height','16');clientPreviewToggle.append(previewEye,el('span',{text:'Vista del cliente'}),el('span',{'aria-hidden':'true',text:'↗'}));
 const projectCompanyBrand=el('span',{class:'unara-project-company-brand',hidden:true});
 const titleGroup=el('div',{class:'unara-shell-title-group'},title,projectCompanyBrand);
 const topBrand=el('div',{class:'unara-shell-topbar-brand'},el('img',{src:'../unara-mark.svg',alt:'',width:32,height:32}),el('span',{text:'UNARA'}));
 const contextActions=el('div',{class:'unara-shell-context-actions',role:'group','aria-label':'Acciones del proyecto',hidden:true},clientPreviewToggle);
 const contextRow=el('div',{class:'unara-shell-context-row',hidden:true},contextSlot,contextActions);
 function syncContextRow(){contextActions.hidden=clientPreviewToggle.hidden;contextRow.hidden=contextSlot.hidden&&contextActions.hidden;}
 main.append(el('div',{class:'unara-shell-header'},el('header',{class:'unara-shell-topbar'},titleGroup,topBrand),contextRow),content);
 const find=button('Buscar en el portal',()=>{
  if(disposed||accountBusy()||state.busy||state.clientPreviewActive||!searchable)return;
  closeCreate(false);closeAccount(false);quickFind({el,getFeed,shell,trigger:find});
 },'uf-quick');
 if(searchable){
  find.append(el('span',{'aria-hidden':'true',text:'Buscar'}));
  find.setAttribute('aria-haspopup','dialog');topBrand.before(find);
  shell.append(el('style',{text:`
  .unara-shell-topbar button.uf-quick{background:#ffffff13;color:white;border:1px solid #ffffff55;border-radius:8px;padding:7px 12px;font:inherit;font-weight:500;font-size:14px;min-height:38px;flex:none;cursor:pointer;margin-left:auto}
  .unara-shell-topbar .uf-quick:before{content:'⌕';font-size:20px;line-height:1;margin-right:5px}
  .unara-shell-topbar .uf-quick:focus-visible{outline:2px solid #fff}
  .unara-shell-topbar .unara-shell-title-group{min-width:0}
  @media(max-width:600px){.unara-shell-topbar .uf-quick span{display:none}.unara-shell-topbar button.uf-quick{padding:6px;width:38px}.unara-shell-topbar .uf-quick:before{margin:0}}
  dialog.uf-find{color:#17373d;margin:auto;background:white;padding:18px;width:min(94vw,600px);max-height:80vh;border-radius:14px;border:1px solid #cadbd7;overflow:auto;box-sizing:border-box}
  .uf-find::backdrop{background:#17373d88}
  .uf-find .uf-line,.uf-find .uf-filters{display:flex;align-items:center;gap:6px}
  .uf-find .uf-filters{flex-wrap:wrap;margin:14px 0}
  .uf-find input{flex:1;min-width:0;border:1px solid #88a5a7;border-radius:8px;font-size:16px;padding:10px}
  .uf-find button{background:white;color:#21464c;border:1px solid #cedcdb;border-radius:8px;cursor:pointer;padding:8px 10px;min-height:39px}
  .uf-find button[aria-pressed=true]{background:#174b4d;color:white}
  .uf-find small,.uf-find p{color:#4d6a6e;font-size:13px}
  .uf-find .uf-results button{display:grid;text-align:left;width:100%;gap:3px;overflow-wrap:anywhere;border:0;border-top:1px solid #e1ebea;padding:13px 6px}
  .uf-find .uf-results button:hover{background:#f2f8f6}
  `}));
 }
 const panel=el('section',{class:'unara-create-panel',id,role:'dialog','aria-label':'Crear','aria-modal':'false'});panel.hidden=true;
 const close=button('Cerrar menú Crear',()=>closeCreate(),'unara-create-close');close.append(icon('close'));
 panel.append(el('div',{class:'unara-create-heading'},el('h2',{text:'Crear'}),close));
 const actions=el('div',{class:'unara-create-actions'}),actionButtons=[];
 for(const[key,label,description,mark]of [
  ['project','Nuevo proyecto','Inicia un proyecto y configura sus servicios.','projects'],
  ['client','Nuevo cliente','Registra una persona o empresa sin asignarle un proyecto.','client'],
  ['task','Nueva tarea','Agrega una tarea al proyecto y etapa que corresponden.','task'],
  ['document','Subir documento','Agrega un archivo privado al proyecto.','upload'],
  ['contract','Nuevo contrato','Registra un contrato PDF como documento privado.','contract'],
  ['signature_request','Solicitar firmas','Selecciona un PDF. La conexión de firma electrónica está pendiente.','signature'],
  ['progress','Nuevo avance','Actualiza el avance mediante las tareas del proyecto.','progress'],
  ['client_request','Client request','Publica una tarea pendiente para acción del cliente en el portal.','request'],
 ]){
  const secondary=!['project','client','task'].includes(key),descriptionId=id+'-'+key+'-description';
  const b=button(label,()=>{if(!(state.admin||state.workspace)||state.busy||state.clientPreviewActive||!available[key]||typeof onCreate!=='function')return;closeCreate(false);onCreate(key);},'unara-create-action'+(secondary?' unara-create-action-row':''));
  b.setAttribute('data-create',key);b.setAttribute('aria-describedby',descriptionId);b.append(el('span',{class:'unara-create-action-icon'},icon(mark)),el('strong',{text:label}),el('small',{id:descriptionId,text:description}));if(!available[key])b.append(el('span',{class:'unara-create-status',text:workspace?'No disponible con este acceso':key==='charge'?'Billing pendiente':'Requiere conexión'}));actions.append(b);actionButtons.push({key,button:b});
 }
 panel.append(actions);
 const accountPanel=el('section',{class:'unara-account-panel',id:id+'-account',role:'dialog','aria-label':'Mi cuenta','aria-modal':'false',hidden:true});
 function openFeed(activity,origin=account){
  if(accountBusy()||disposed||typeof getFeed!=='function'||shell.querySelector('dialog.unara-account-feed'))return;
  closeAccount(false);
  showAccountFeed({shell,el,getFeed,activity,account:origin});
 }
 function feedButton(title,activity){
  const b=button(title,()=>openFeed(activity));
  b.append(el('span',{text:title}),el('small',{text:'Ver →'}));
  b.setAttribute('aria-haspopup','dialog');
  return b;
 }
 const notificationButton=feedButton('Notificaciones',false);
 const activityButton=feedButton('Registro de actividad',true);
 const accountBusy=()=>state.accountBlocked===true||(typeof state.accountBusy==='boolean'?state.accountBusy:state.busy);
 const settingsButton=button('Settings',()=>{if(accountBusy())return;closeAccount(false);onAccountNavigate?.('profile');});settingsButton.append(el('span',{text:'Settings'}),el('small',{text:'Configurar cuenta →'}));
 const accountSignout=button('Cerrar sesión',()=>signOut());accountSignout.textContent='Cerrar sesión';accountPanel.append(settingsButton);if(typeof getFeed==='function')accountPanel.append(notificationButton,activityButton);accountPanel.append(accountSignout);
 function closeAccount(restoreFocus=true){if(accountPanel.hidden)return;accountPanel.hidden=true;account.setAttribute('aria-expanded','false');if(restoreFocus&&!disposed&&!account.disabled)account.focus?.();}
 function openAccount(){if(!accountPanel.hidden||disposed||account.disabled||accountBusy()||typeof onAccountNavigate!=='function')return;closeCreate(false);const counter=notificationButton.querySelector('small');
  try{const n=accountItems(getFeed(),false).length;counter.textContent=n===1?'1 pendiente':n+' pendientes';}catch{counter.textContent='Ver →';}
  accountPanel.hidden=false;account.setAttribute('aria-expanded','true');settingsButton.focus?.();}
 function toggleAccount(){if(accountPanel.hidden)openAccount();else closeAccount();}
 accountPanel.addEventListener('focusout',event=>{if(event.relatedTarget&&!accountPanel.contains(event.relatedTarget)&&event.relatedTarget!==account)closeAccount(false);});
 shell.append(rail,main,panel,accountPanel);root.replaceChildren(shell);doc.body?.classList?.add('unara-portal-app');skipLink?.setAttribute('href','#unara-main-content');
 function closeCreate(restoreFocus=true){if(panel.hidden)return;panel.hidden=true;create.setAttribute('aria-expanded','false');if(restoreFocus&&!disposed&&!create.disabled)create.focus?.();}
 function toggleCreate(){if(disposed||state.busy||state.clientPreviewActive||state.readOnlyOverview===true||!(state.admin||state.workspace)||typeof onCreate!=='function')return;if(!panel.hidden){closeCreate();return;}closeAccount(false);panel.hidden=false;create.setAttribute('aria-expanded','true');close.focus?.();}
 function toggleClientPreview(){if(disposed||state.busy||!state.admin||typeof onClientPreviewToggle!=='function'||!state.clientPreviewAvailable&&!state.clientPreviewActive)return;closeCreate(false);closeAccount(false);onClientPreviewToggle();}
 function navigate(key){if(disposed||state.busy||!Object.hasOwn(labels,key))return;closeCreate(false);closeAccount(false);if(typeof onNavigate==='function')onNavigate(key);}
 function signOut(){if(disposed||state.busy||typeof onSignOut!=='function')return;closeCreate(false);closeAccount(false);onSignOut();}
 function escape(event){if(event.key==='Escape'&&!accountPanel.hidden){event.preventDefault?.();event.stopPropagation?.();closeAccount();return;}if(event.key==='Escape'&&!panel.hidden){event.preventDefault?.();event.stopPropagation?.();closeCreate();}}
 panel.addEventListener('keydown',escape);create.addEventListener('keydown',escape);
 const outside=event=>{if(disposed)return;if(!accountPanel.hidden&&!accountPanel.contains(event.target)&&!account.contains(event.target))closeAccount(false);if(panel.hidden)return;let target=event.target;while(target){if(target===panel||target===create)return;target=target.parentNode;}closeCreate(false);};
 doc.addEventListener?.('pointerdown',outside);
 doc.addEventListener?.('keydown',escape);
 function setState(next={}){
  if(disposed)return;
  const active=Object.hasOwn(labels,next.active)?next.active:state.active;
  const changed=active!==state.active;
  state={...state,...next,active,admin:Object.hasOwn(next,'admin')?next.admin===true:state.admin,busy:Object.hasOwn(next,'busy')?next.busy===true:state.busy,userEmail:typeof next.userEmail==='string'?next.userEmail:state.userEmail,userFirstName:Object.hasOwn(next,'userFirstName')?(typeof next.userFirstName==='string'?next.userFirstName:''):state.userFirstName,userLastName:Object.hasOwn(next,'userLastName')?(typeof next.userLastName==='string'?next.userLastName:''):state.userLastName,userPhotoUrl:Object.hasOwn(next,'userPhotoUrl')?(typeof next.userPhotoUrl==='string'?next.userPhotoUrl:''):state.userPhotoUrl};
  state.clientPreviewAvailable=state.clientPreviewAvailable===true;state.clientPreviewActive=state.clientPreviewActive===true;
  if(changed&&!Object.hasOwn(next,'title'))state.title=labels[active];
  if(changed||state.busy||state.clientPreviewActive||state.readOnlyOverview||!(state.admin||state.workspace))closeCreate(false);if(changed||accountBusy())closeAccount(false);
  for(const[key,b]of links){b.hidden=false;b.disabled=state.busy||typeof onNavigate!=='function'||key==='overview'&&state.canNavigateCompanies!==true;b.setAttribute('aria-current',key===state.active?'page':'false');}
  brand.disabled=state.busy||typeof onNavigate!=='function';
  create.hidden=false;create.disabled=state.busy||state.clientPreviewActive||state.readOnlyOverview===true||!(state.admin||state.workspace)||typeof onCreate!=='function';create.setAttribute('aria-disabled',String(create.disabled));create.setAttribute('title',!(state.admin||state.workspace)?'Crear está disponible para administración':'Crear');
  for(const {key,button:b}of actionButtons){b.disabled=state.busy||state.clientPreviewActive||state.readOnlyOverview===true||!(state.admin||state.workspace)||!available[key]||typeof onCreate!=='function';b.setAttribute('aria-disabled',String(b.disabled));}
  const signoutBlocked=state.busy||typeof onSignOut!=='function';railSignout.disabled=signoutBlocked;
  const companyBrandKey=(state.admin||state.workspace)&&state.readOnlyOverview!==true?(typeof state.contextCompany==='string'?state.contextCompany:state.visionBrand===true&&!state.clientPreviewActive?'vision_accounts':null):null;
  if(projectCompanyBrand.getAttribute('data-company-brand')!==companyBrandKey){
   const mark=createHeaderCompanyLogo(doc,companyBrandKey);projectCompanyBrand.replaceChildren(...(mark?[mark]:[]));
   if(mark)projectCompanyBrand.setAttribute('data-company-brand',companyBrandKey);else projectCompanyBrand.removeAttribute('data-company-brand');
  }
  projectCompanyBrand.hidden=!projectCompanyBrand.firstElementChild;
  // Keep the actual project/page title; the single adjacent brand lockup owns
  // company artwork instead of replacing the title with a second logo.
  title.classList.remove('unara-shell-title--vision');
  title.textContent=typeof state.title==='string'&&state.title.trim()?state.title:labels[state.active];
  clientPreviewToggle.hidden=state.clientPreviewControlVisible!==true&&!state.clientPreviewAvailable&&!state.clientPreviewActive;clientPreviewToggle.disabled=state.busy||!state.admin||(!state.clientPreviewAvailable&&!state.clientPreviewActive)||typeof onClientPreviewToggle!=='function';clientPreviewToggle.setAttribute('title','Abrir portal del cliente en otra pestaña');syncContextRow();
  const avatarInitials=profileInitials({firstName:state.userFirstName,lastName:state.userLastName}),photo=typeof state.userPhotoUrl==='string'&&/^blob:[^\s]+$/.test(state.userPhotoUrl)?state.userPhotoUrl:'';
  if(photo){if(avatar.firstElementChild?.getAttribute('src')!==photo){const image=el('img',{src:photo,alt:'',width:44,height:44});image.addEventListener('error',()=>{if(avatar.firstElementChild===image)avatar.textContent=profileInitials({firstName:state.userFirstName,lastName:state.userLastName});});avatar.replaceChildren(image);}}
  else if(avatar.firstElementChild||avatar.textContent!==avatarInitials)avatar.textContent=avatarInitials;
  accountLabel.textContent=typeof state.accountRoleLabel==='string'?state.accountRoleLabel:state.admin?'Admin':state.staff?'Equipo':'Mi cuenta';account.setAttribute('title',state.userEmail||'Cuenta actual');
  account.disabled=accountBusy()||!state.userEmail||typeof onAccountNavigate!=='function';settingsButton.disabled=notificationButton.disabled=activityButton.disabled=account.disabled;
  find.disabled=account.disabled||state.busy||state.clientPreviewActive;
  shell.querySelector?.('dialog.uf-find')?.remove();
  shell.querySelector?.('dialog.unara-account-feed')?.remove();accountSignout.disabled=signoutBlocked;
  companySlot.disabled=state.busy||state.canNavigateCompanies!==true;contextSlot.disabled=state.busy||state.canNavigateCompanies!==true;
  shell.setAttribute('aria-busy',String(state.busy));
 }
 setState(state);
 return Object.freeze({openFeed:typeof getFeed==='function'?openFeed:undefined,content,companySlot,contextSlot,clientPreviewToggle,setState,closeCreate,closeAccount,openAccount,isAccountOpen:()=>!accountPanel.hidden,
  setCompanyNavigation(visible,blocked=false,showClientFallback=false){const hideFallback=visible||showClientFallback!==true,restoreFocus=hideFallback&&!nav.hidden&&nav.contains(doc.activeElement);companySlot.hidden=!visible;nav.hidden=hideFallback;companySlot.disabled=blocked||state.busy||state.canNavigateCompanies!==true;if(restoreFocus&&!disposed)content.focus?.();},
  setContextNavigation(visible,blocked=false){contextSlot.hidden=!visible;contextSlot.disabled=blocked||state.busy||state.canNavigateCompanies!==true;syncContextRow();},
  dispose(){if(disposed)return;closeCreate(false);closeAccount(false);disposed=true;doc.removeEventListener?.('pointerdown',outside);doc.removeEventListener?.('keydown',escape);doc.body?.classList?.remove('unara-portal-app');skipLink?.setAttribute('href',previousSkipHref);if(shell.parentNode===root)root.replaceChildren();}
 });
}
