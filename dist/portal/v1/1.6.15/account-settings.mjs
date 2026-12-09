import {ownProfileIdentity} from './own-profile-identity.mjs';
import {profileInitials} from '../1.5.14/avatar-initials.mjs';
/** Own profile metadata only. Effective permissions always come from the host. */
export {renderCompanySettings} from '../1.4.0/account-settings.mjs';
const KEYS=Object.freeze(['firstName','lastName','displayName','contactPhone','phoneExtension','timeZone']);
const text=(value,max,label)=>{
 if(typeof value!=='string'||value.trim().length>max||/[\u0000-\u001f\u007f]/.test(value))throw new Error(label+' no es válido.');
 return value.trim();
};

const PHONE_COUNTRIES=Object.freeze([
 ['52','México'],['1','Estados Unidos / Canadá'],['34','España'],['44','Reino Unido'],['57','Colombia'],['54','Argentina'],['56','Chile'],['51','Perú'],['55','Brasil'],['506','Costa Rica'],['502','Guatemala'],['507','Panamá'],['503','El Salvador'],['504','Honduras'],['505','Nicaragua'],['593','Ecuador'],['598','Uruguay'],['595','Paraguay'],['58','Venezuela'],['33','Francia'],['49','Alemania'],['39','Italia'],['61','Australia'],['91','India'],['86','China'],['81','Japón'],['971','Emiratos Árabes']
]);
const PHONE_CODES=new Set(PHONE_COUNTRIES.map(([code])=>code));
const SORTED_PHONE_CODES=[...PHONE_CODES].sort((a,b)=>b.length-a.length);
let phoneGroupSequence=0;
function internationalParts(raw){
 if(typeof raw!=='string'||!/^\s*\+[0-9().\s-]+\s*$/.test(raw)||/[\u0000-\u001f\u007f]/.test(raw))return null;
 const digits=raw.replace(/\D/g,''),code=SORTED_PHONE_CODES.find(value=>digits.startsWith(value));
 return code?{code,number:digits.slice(code.length)}:null;
}
function phoneInputValues(rawDraft,contactPhone){
 const saved=rawDraft?.phoneInput;
 if(saved&&typeof saved==='object')return {code:typeof saved.code==='string'?saved.code:'',customCode:typeof saved.customCode==='string'?saved.customCode:'',number:typeof saved.number==='string'?saved.number:'',edited:saved.edited===true};
 const parts=internationalParts(contactPhone);
 return {code:parts?.code||'',customCode:'',number:parts?.number??contactPhone,edited:false};
}
function selectedPhoneCode(input){
 const code=text(input.code??'',8,'El código del país');
 if(code==='other'){
  const custom=text(input.customCode??'',3,'El código internacional');
  if(!/^[1-9][0-9]{0,2}$/.test(custom))throw new Error('Escribe un código internacional de 1 a 3 dígitos, sin el signo +.');
  return custom;
 }
 if(!PHONE_CODES.has(code))throw new Error('Selecciona el país o un código internacional para este teléfono.');
 return code;
}
function normalizeEditedPhone(input){
 if(!input||typeof input!=='object')throw new Error('Revisa el teléfono de contacto.');
 const raw=text(input.number??'',40,'El número de teléfono');
 if(!raw)return '';
 if(!/^\+?[0-9().\s-]+$/.test(raw))throw new Error('Usa sólo dígitos, espacios, paréntesis, puntos o guiones.');
 const code=selectedPhoneCode(input),compact=raw.replace(/[().\s-]/g,''),full=compact.startsWith('+');
 let national=compact;
 if(full){
  const fullDigits=compact.slice(1),detected=internationalParts(raw);
  if((detected&&detected.code!==code)||!fullDigits.startsWith(code))throw new Error('El número pegado tiene un código distinto al país seleccionado. Revisa el país o el número.');
  national=fullDigits.slice(code.length);
 }
 if(!/^[0-9]+$/.test(national))throw new Error('Escribe el número nacional del teléfono.');
 if((code==='1'||code==='52')&&national.length!==10)throw new Error('Este país requiere un número nacional de 10 dígitos.');
 if(code!=='1'&&code!=='52'&&(national.length<4||national.length>14))throw new Error('Escribe un número nacional de 4 a 14 dígitos.');
 if(code.length+national.length>15)throw new Error('El teléfono completo puede tener hasta 15 dígitos, incluido el código del país.');
 return '+'+code+national;
}

export function profileValues(profile={}){
 return Object.fromEntries(KEYS.map(key=>[key,typeof profile[key]==='string'?profile[key]:'']));
}
export function normalizeProfileInput(input){
 if(!input||typeof input!=='object')throw new Error('Revisa los datos de tu perfil.');
 const value={firstName:text(input.firstName??'',80,'El nombre'),lastName:text(input.lastName??'',80,'El apellido'),displayName:text(input.displayName??'',80,'El nombre visible'),contactPhone:text(input.contactPhone??'',40,'El teléfono de contacto'),phoneExtension:text(input.phoneExtension??'',10,'La extensión'),timeZone:text(input.timeZone??'',80,'La zona horaria')};
 if(input.phoneInput?.edited===true)value.contactPhone=normalizeEditedPhone(input.phoneInput);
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
 if((!target||target.closest('[hidden]'))&&saved.action?.includes('profile-photo'))target=root.querySelector('[data-settings-action="edit-profile-photo"]');
 if(target?.matches(':disabled'))target=root.querySelector('h1');if(!target)return;target.focus();
 if(saved.name&&target.getAttribute('name')===saved.name&&Number.isInteger(saved.start)&&typeof target.setSelectionRange==='function'&&['text','tel'].includes(target.type))target.setSelectionRange(saved.start,saved.end);
}
export function renderProfileSettings({root,user,access,accessLabel,profileState,draft,busy=false,message='',error=false,onDraft,onSave,onReload,onDiscard,onClose,onSecurity,photoUrl='',photoControls=null}={}){
 const focus=rememberFocus(root),{el,button}=elements(root),profile=profileState.profile,rawDraft=draft??profile,values=profileValues(rawDraft),phoneDraft=phoneInputValues(rawDraft,values.contactPhone),disabled=busy||profileState.status!=='ready';
 const section=el('section',null,{class:'unara-settings','aria-label':'Perfil de usuario'}),heading=el('div',null,{class:'unara-settings-heading'});
 heading.append(el('h1','Perfil',{tabindex:'-1'}),button('Volver al portal',onClose,{'data-settings-action':'back'}));section.append(heading);
 const name=profile?.displayName||[profile?.firstName,profile?.lastName].filter(Boolean).join(' ')||profile?.email||user.email||'Mi perfil';
 const names=ownProfileIdentity({user,profile}),initials=profileInitials({firstName:names.userFirstName,lastName:names.userLastName});
 section.append(el('div',null,{class:'unara-profile-identity'}));const identity=section.lastElementChild;
 const avatar=el('span',initials,{class:'unara-profile-avatar','aria-hidden':'true'});
 if(typeof photoUrl==='string'&&/^blob:[^\s]+$/.test(photoUrl)){const image=el('img',null,{src:photoUrl,alt:'',width:112,height:112});image.addEventListener('error',()=>{if(avatar.firstElementChild===image)avatar.textContent=initials;});avatar.replaceChildren(image);}
 identity.append(avatar,el('div',null));identity.lastElementChild.append(el('h2',name),el('p',profile?.email||user.email||'Sin correo',{class:'muted'}));
 if(photoControls?.nodeType&&photoControls.ownerDocument===root.ownerDocument){
  if(photoControls.hasAttribute('data-profile-photo-editor')){
   const fallback=photoControls.querySelector('[data-profile-photo-initials]');if(fallback)fallback.textContent=initials;
   avatar.replaceWith(photoControls);
  }else section.append(photoControls);
 }
 section.append(el('h2','Perfil de usuario',{class:'unara-profile-section-title'}));
 if(message)section.append(el('p',message,{class:'notice'+(error?' error':''),role:error?'alert':'status'}));
 if(profileState.status==='loading')section.append(el('p','Consultando tu perfil…',{role:'status',class:'muted'}));
 if(profileState.status==='error')section.append(el('p','No se pudo consultar tu perfil. Actualiza para intentarlo de nuevo.',{role:'alert',class:'notice error'}));
 const form=el('form',null,{class:'unara-settings-form'}),fields=new Map();
 function field(label,key,name,type='text',max=80,autocomplete='off'){
  const row=el('label',null),input=el('input',null,{name,type,maxlength:max,autocomplete});input.value=values[key];input.disabled=disabled;fields.set(key,input);row.append(el('span',label),input);form.append(row);
 }
 const permission=el('input',null,{type:'text',name:'effective_access',readonly:'readonly','aria-label':'Permisos de usuario'});permission.value=accessLabel||(access==='admin'?'Admin':access==='staff'?'Equipo · Overview':'Cliente');
 const permissions=el('label',null);permissions.append(el('span','Permisos de usuario'),permission);form.append(permissions);
 field('Nombre','firstName','first_name','text',80,'given-name');field('Apellidos','lastName','last_name','text',80,'family-name');field('Nombre visible','displayName','display_name','text',80,'nickname');
 const phoneGroupId='unara-profile-phone-'+(++phoneGroupSequence),phoneHelpId=phoneGroupId+'-help',phoneErrorId=phoneGroupId+'-error';
 const phoneGroup=el('div',null,{class:'unara-profile-field unara-profile-phone',role:'group','aria-labelledby':phoneGroupId}),phoneControls=el('div',null,{class:'unara-phone-controls'});
 phoneGroup.append(el('span','Teléfono de contacto',{id:phoneGroupId,class:'unara-phone-group-label'}),phoneControls);
 const countryLabel=el('label',null,{class:'unara-phone-country'}),country=el('select',null,{name:'contact_phone_country_code',autocomplete:'tel-country-code','aria-describedby':phoneHelpId+' '+phoneErrorId});
 country.append(el('option','Seleccionar país o código',{value:''}));
 for(const[code,name]of PHONE_COUNTRIES)country.append(el('option','+'+code+' · '+name,{value:code}));
 country.append(el('option','Otro código',{value:'other'}));country.value=phoneDraft.code;country.disabled=disabled;
 countryLabel.append(el('span','País o código'),country);phoneControls.append(countryLabel);
 const customLabel=el('label',null,{class:'unara-phone-custom'}),custom=el('input',null,{type:'tel',inputmode:'numeric',name:'contact_phone_custom_code',maxlength:'3',autocomplete:'off','aria-describedby':phoneHelpId+' '+phoneErrorId});
 custom.value=phoneDraft.customCode;custom.disabled=disabled;customLabel.append(el('span','Código internacional'),el('span','+',{class:'unara-phone-plus','aria-hidden':'true'}),custom);phoneControls.append(customLabel);
 const numberLabel=el('label',null,{class:'unara-phone-number'}),number=el('input',null,{type:'tel',inputmode:'tel',name:'contact_phone',maxlength:'40',autocomplete:'tel-national','aria-describedby':phoneHelpId+' '+phoneErrorId});
 number.value=phoneDraft.number;number.disabled=disabled;numberLabel.append(el('span','Número nacional'),number);phoneControls.append(numberLabel);
 const phoneHelp=el('p','Selecciona el país y escribe tu número de celular.',{id:phoneHelpId,class:'unara-phone-help'}),phoneError=el('p','',{id:phoneErrorId,class:'unara-phone-error',role:'alert'});phoneControls.append(phoneHelp,phoneError);form.append(phoneGroup);
 let phoneEdited=phoneDraft.edited;
 const initialPhoneControls={code:country.value,customCode:custom.value,number:number.value};
 const capturePhone=()=>({code:country.value,customCode:custom.value,number:number.value,edited:phoneEdited||country.value!==initialPhoneControls.code||custom.value!==initialPhoneControls.customCode||number.value!==initialPhoneControls.number});
 function validatePhone(){
  customLabel.hidden=country.value!=='other';
  let problem='';
  if(capturePhone().edited){try{normalizeEditedPhone(capturePhone());}catch(error){problem=error.message||'Revisa el teléfono de contacto.';}}
  for(const input of[country,custom,number]){input.setCustomValidity('');input.removeAttribute('aria-invalid');}
  if(problem){
   const target=number.value.trim()&&!country.value?country:country.value==='other'&&!/^[1-9][0-9]{0,2}$/.test(custom.value.trim())?custom:number;
   target.setCustomValidity(problem);target.setAttribute('aria-invalid','true');
  }
  phoneError.textContent=problem;phoneError.hidden=!problem;
 }
 function splitPastedPhone(){
  const parts=internationalParts(number.value);
  if(!parts)return;
  let selected='';
  try{selected=selectedPhoneCode(capturePhone());}catch{/* A known pasted prefix can choose an empty country field. */}
  if(!country.value||selected===parts.code){country.value=parts.code;number.value=parts.number;}
 }
 // Extension is now read-only historical metadata. Carry it with the draft so
 // the unchanged own-profile write contract cannot clear it by omission.
 const zoneRow=el('label',null),zone=el('select',null,{name:'time_zone','aria-label':'Zona horaria'});
 const zones=[['','Sin especificar'],['America/Mexico_City','Ciudad de México'],['America/Chicago','Houston / Chicago · Centro de EE. UU.'],['America/New_York','Nueva York · Este de EE. UU.'],['America/Los_Angeles','Los Ángeles · Pacífico de EE. UU.'],['UTC','UTC']];
 if(values.timeZone&&!zones.some(([key])=>key===values.timeZone))zones.push([values.timeZone,values.timeZone]);
 for(const[value,label]of zones){const option=el('option',label,{value});option.selected=value===values.timeZone;zone.append(option);}zone.value=values.timeZone;zone.disabled=disabled;fields.set('timeZone',zone);zoneRow.append(el('span','Zona horaria'),zone);form.append(zoneRow);
 const emailRow=el('label',null),email=el('input',null,{type:'email',name:'current_email',readonly:'readonly','aria-label':'Correo de acceso'});email.value=profile?.email||user.email||'';emailRow.append(el('span','Correo de acceso'),email);form.append(emailRow);
 const capture=()=>({...Object.fromEntries([...fields].map(([key,input])=>[key,input.value])),contactPhone:values.contactPhone,phoneExtension:values.phoneExtension,phoneInput:capturePhone()});
 const phoneChanged=(split=false)=>{phoneEdited=true;if(split)splitPastedPhone();validatePhone();onDraft?.({...capture()});};
 country.addEventListener('change',()=>{if(!disabled)phoneChanged();});custom.addEventListener('input',()=>{if(!disabled)phoneChanged();});number.addEventListener('input',()=>{if(!disabled)phoneChanged(true);});
 validatePhone();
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
 const details=el('dl',null,{class:'unara-settings-details'});for(const[label,value]of [['Correo de acceso',user.email||'Sin correo'],['Permisos confirmados',access==='admin'?'Admin':access==='staff'?'Equipo · Overview':'Cliente'],['Sesión','Verificada'],['Segundo factor','Confirmado para esta sesión']])details.append(el('dt',label),el('dd',value));section.append(details);
 section.append(el('p','Los cambios de correo, contraseña y configuración del segundo factor aún no están habilitados desde este portal.',{class:'muted'}));root.replaceChildren(section);
}
