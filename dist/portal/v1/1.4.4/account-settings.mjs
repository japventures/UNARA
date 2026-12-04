/** Own profile metadata only. Effective permissions always come from the host. */
export {renderCompanySettings} from '../1.4.0/account-settings.mjs';
const KEYS=Object.freeze(['firstName','lastName','displayName','contactPhone','phoneExtension','timeZone']);
const text=(value,max,label)=>{
 if(typeof value!=='string'||value.trim().length>max||/[\u0000-\u001f\u007f]/.test(value))throw new Error(label+' no es válido.');
 return value.trim();
};
export function profileValues(profile={}){
 return Object.fromEntries(KEYS.map(key=>[key,typeof profile[key]==='string'?profile[key]:'']));
}
export function normalizeProfileInput(input){
 if(!input||typeof input!=='object')throw new Error('Revisa los datos de tu perfil.');
 const value={firstName:text(input.firstName??'',80,'El nombre'),lastName:text(input.lastName??'',80,'El apellido'),displayName:text(input.displayName??'',80,'El nombre visible'),contactPhone:text(input.contactPhone??'',40,'El teléfono de contacto'),phoneExtension:text(input.phoneExtension??'',10,'La extensión'),timeZone:text(input.timeZone??'',80,'La zona horaria')};
 if(value.phoneExtension&&!/^[0-9 -]+$/.test(value.phoneExtension))throw new Error('Escribe una extensión de hasta 10 dígitos.');
 if(value.timeZone){try{value.timeZone=new Intl.DateTimeFormat('es-MX',{timeZone:value.timeZone}).resolvedOptions().timeZone;}catch{throw new Error('Selecciona una zona horaria válida.');}}
 return value;
}
export function sameProfileValues(a,b){
 try{const left=normalizeProfileInput(a),right=normalizeProfileInput(b);return KEYS.every(key=>left[key]===right[key]);}catch{return false;}
}
export async function readOwnProfile(client,ownerId,isCurrent){
 if(!isCurrent())throw new Error('La sesión cambió.');
 const result=await client.auth.getUser(),user=result.data?.user;
 if(result.error||!isCurrent()||!user||user.id!==ownerId||user.is_anonymous===true)throw new Error('No se pudo consultar tu perfil.');
 const metadata=user.user_metadata||{},read=(key,max)=>typeof metadata[key]==='string'?metadata[key].slice(0,max):'';
 return {ownerId,email:typeof user.email==='string'?user.email:'',firstName:read('first_name',80),lastName:read('last_name',80),displayName:typeof metadata.display_name==='string'?read('display_name',80):read('full_name',80),contactPhone:read('contact_phone',40),phoneExtension:read('contact_phone_extension',10),timeZone:read('time_zone',80)};
}
export async function updateOwnProfile(client,ownerId,input,isCurrent){
 const value=normalizeProfileInput(input),before=await readOwnProfile(client,ownerId,isCurrent);
 if(sameProfileValues(before,value))return {unchanged:true};
 if(!isCurrent())throw new Error('La sesión cambió.');
 const result=await client.auth.updateUser({data:{first_name:value.firstName,last_name:value.lastName,display_name:value.displayName,contact_phone:value.contactPhone,contact_phone_extension:value.phoneExtension,time_zone:value.timeZone}});
 if(result.error||result.data?.user?.id!==ownerId)throw new Error('No se pudo guardar el perfil. Actualiza la lectura antes de intentarlo de nuevo.');
 // USER_UPDATED may temporarily put the host in loading. A fresh host read
 // confirms every field before reporting success; no auth role is edited here.
 return {unchanged:false};
}
function elements(root){
 const doc=root.ownerDocument;
 const el=(tag,text,props={})=>{const n=doc.createElement(tag);if(text!=null)n.textContent=text;for(const[k,v]of Object.entries(props))n.setAttribute(k,String(v));return n;};
 const button=(label,action,props={})=>{const b=el('button',label,{type:'button',class:'secondary',...props});if(typeof action==='function')b.addEventListener('click',action);return b;};
 return {doc,el,button};
}
function rememberFocus(root){
 const active=root.ownerDocument.activeElement;if(!active||!root.contains(active))return null;
 return {name:active.getAttribute('name'),action:active.getAttribute('data-settings-action'),heading:active.tagName==='H1',start:active.selectionStart,end:active.selectionEnd};
}
function restoreFocus(root,saved){
 if(!saved)return;
 let target=saved.name?[...root.querySelectorAll('[name]')].find(node=>node.getAttribute('name')===saved.name):saved.action?[...root.querySelectorAll('[data-settings-action]')].find(node=>node.getAttribute('data-settings-action')===saved.action):saved.heading?root.querySelector('h1'):null;
 if(target?.matches(':disabled'))target=root.querySelector('h1');if(!target)return;target.focus();
 if(saved.name&&target.getAttribute('name')===saved.name&&Number.isInteger(saved.start)&&typeof target.setSelectionRange==='function'&&['text','tel'].includes(target.type))target.setSelectionRange(saved.start,saved.end);
}
export function renderProfileSettings({root,user,access,profileState,draft,busy=false,message='',error=false,onDraft,onSave,onReload,onDiscard,onClose,onSecurity}={}){
 const focus=rememberFocus(root),{el,button}=elements(root),profile=profileState.profile,values=profileValues(draft??profile),disabled=busy||profileState.status!=='ready';
 const section=el('section',null,{class:'unara-settings','aria-label':'Perfil de usuario'}),heading=el('div',null,{class:'unara-settings-heading'});
 heading.append(el('h1','Perfil',{tabindex:'-1'}),button('Volver al portal',onClose,{'data-settings-action':'back'}));section.append(heading);
 const name=profile?.displayName||[profile?.firstName,profile?.lastName].filter(Boolean).join(' ')||profile?.email||user.email||'Mi perfil';
 const initials=(name.includes('@')?name.slice(0,2):name.trim().split(/\s+/).slice(0,2).map(part=>part[0]).join('')).toUpperCase();
 section.append(el('div',null,{class:'unara-profile-identity'}));const identity=section.lastElementChild;
 identity.append(el('span',initials,{class:'unara-profile-avatar','aria-hidden':'true'}),el('div',null));identity.lastElementChild.append(el('h2',name),el('p',profile?.email||user.email||'Sin correo',{class:'muted'}));
 const tabs=el('nav',null,{class:'unara-profile-tabs','aria-label':'Información del perfil'}),active=button('Perfil de usuario',null,{'aria-current':'page'}),professional=button('Datos profesionales · Pendiente',null,{title:'Conexión pendiente'});professional.disabled=true;tabs.append(active,professional);section.append(tabs);
 if(message)section.append(el('p',message,{class:'notice'+(error?' error':''),role:error?'alert':'status'}));
 if(profileState.status==='loading')section.append(el('p','Consultando tu perfil…',{role:'status',class:'muted'}));
 if(profileState.status==='error')section.append(el('p','No se pudo consultar tu perfil. Actualiza para intentarlo de nuevo.',{role:'alert',class:'notice error'}));
 const form=el('form',null,{class:'unara-settings-form'}),fields=new Map();
 function field(label,key,name,type='text',max=80,autocomplete='off'){
  const row=el('label',null),input=el('input',null,{name,type,maxlength:max,autocomplete});input.value=values[key];input.disabled=disabled;fields.set(key,input);row.append(el('span',label),input);form.append(row);
 }
 const permission=el('input',null,{type:'text',name:'effective_access',readonly:'readonly','aria-label':'Permisos de usuario'});permission.value=access==='admin'?'Admin':'Cliente';
 const permissions=el('label',null);permissions.append(el('span','Permisos de usuario'),permission);form.append(permissions);
 field('Nombre','firstName','first_name','text',80,'given-name');field('Apellidos','lastName','last_name','text',80,'family-name');field('Nombre visible','displayName','display_name','text',80,'nickname');
 field('Teléfono de contacto','contactPhone','contact_phone','tel',40,'tel');field('Extensión','phoneExtension','contact_phone_extension','tel',10,'tel-extension');
 const zoneRow=el('label',null),zone=el('select',null,{name:'time_zone','aria-label':'Zona horaria'});
 const zones=[['','Sin especificar'],['America/Mexico_City','Ciudad de México'],['America/Chicago','Chicago · Centro de EE. UU.'],['America/New_York','Nueva York · Este de EE. UU.'],['America/Los_Angeles','Los Ángeles · Pacífico de EE. UU.'],['UTC','UTC']];
 if(values.timeZone&&!zones.some(([key])=>key===values.timeZone))zones.push([values.timeZone,values.timeZone]);
 for(const[value,label]of zones){const option=el('option',label,{value});option.selected=value===values.timeZone;zone.append(option);}zone.value=values.timeZone;zone.disabled=disabled;fields.set('timeZone',zone);zoneRow.append(el('span','Zona horaria'),zone);form.append(zoneRow);
 const emailRow=el('label',null),email=el('input',null,{type:'email',name:'current_email',readonly:'readonly','aria-label':'Correo de acceso'});email.value=profile?.email||user.email||'';emailRow.append(el('span','Correo de acceso'),email);form.append(emailRow);
 const capture=()=>Object.fromEntries([...fields].map(([key,input])=>[key,input.value]));
 for(const input of fields.values()){const event=input.tagName==='SELECT'?'change':'input';input.addEventListener(event,()=>onDraft?.({...capture()}));}
 form.append(el('p','El teléfono es un dato de contacto. Los permisos, el correo de acceso y el segundo factor se administran por separado.',{class:'muted'}));
 const actions=el('div',null,{class:'unara-settings-form-actions'}),save=el('button',busy?'Guardando…':'Guardar perfil',{type:'submit','data-settings-action':'save-profile'}),discard=button('Descartar cambios',onDiscard,{'data-settings-action':'discard-profile'});save.disabled=disabled;discard.disabled=disabled;actions.append(save,discard);form.append(actions);
 form.addEventListener('submit',event=>{event.preventDefault();if(!save.disabled)onSave?.({...capture()});});section.append(form);
 const refresh=button('Actualizar perfil',onReload,{'data-settings-action':'reload-profile'});refresh.disabled=busy||profileState.status==='loading';
 const security=button('Ver seguridad',onSecurity,{'data-settings-action':'security'});security.disabled=busy;section.append(el('div',null,{class:'unara-settings-form-actions'}));section.lastElementChild.append(refresh,security);
 root.replaceChildren(section);restoreFocus(root,focus);
}
export function renderSecuritySettings({root,user,access,onClose}={}){
 const {el,button}=elements(root),section=el('section',null,{class:'unara-settings','aria-label':'Seguridad de mi cuenta'}),heading=el('div',null,{class:'unara-settings-heading'});
 heading.append(el('h1','Seguridad',{tabindex:'-1'}),button('Volver al portal',onClose));section.append(heading);
 const details=el('dl',null,{class:'unara-settings-details'});for(const[label,value]of [['Correo de acceso',user.email||'Sin correo'],['Permisos confirmados',access==='admin'?'Admin':'Cliente'],['Sesión','Verificada'],['Segundo factor','Confirmado para esta sesión']])details.append(el('dt',label),el('dd',value));section.append(details);
 section.append(el('p','Los cambios de correo, contraseña y configuración del segundo factor aún no están habilitados desde este portal.',{class:'muted'}));root.replaceChildren(section);
}
