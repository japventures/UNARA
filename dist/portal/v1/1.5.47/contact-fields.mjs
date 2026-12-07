import {phoneDraftValues,normalizeClientPhone} from './phone-input.mjs';
// These labels describe a contact's relationship to a client, never portal access.
export const CONTACT_ROLES=Object.freeze(['Owner','Admin','Staff']);
const roles=new Set(CONTACT_ROLES);
function invalid(message){const error=Error(message);error.confirmedRejection=true;throw error;}
const text=(value,max)=>typeof value==='string'&&value.length<=max&&!/[\u0000-\u001f\u007f]/.test(value);
export function contactRoleChoices(current=''){
 const options=[['','Select role'],...CONTACT_ROLES.map(role=>[role,role])];
 return typeof current==='string'&&current!==''&&!roles.has(current)?[[current,'Existing role: '+current,true],...options]:options;
}
export function normalizeContactRole(value='',initial=undefined){
 if(!text(value,value===initial?240:120))invalid('Selecciona Owner, Admin o Staff.');
 if(initial!==undefined&&value===initial)return initial;
 const role=value.trim();
 if(role!==''&&!roles.has(role))invalid('Selecciona Owner, Admin o Staff.');
 return role;
}
export function requiredContactDetails(input,{initial=null}={}){
 if(input===null||typeof input!=='object'||Array.isArray(input))invalid('Completa los datos del contacto.');
 const sameEmail=Boolean(initial&&input.email===initial.email),rawEmail=input.email;
 if(!text(rawEmail,sameEmail?320:254)||!rawEmail.trim())invalid('El correo del contacto es obligatorio.');
 const email=rawEmail.trim();
 if(!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email))invalid('Escribe un correo válido para el contacto.');
 const current=phoneDraftValues(input),previous=initial?phoneDraftValues(initial):null;
 const unchanged=Boolean(previous&&Object.keys(previous).every(key=>previous[key]===current[key]));
 let phone;
 if(unchanged){
  if(!text(initial.phone,80)||!initial.phone.trim())invalid('El celular del contacto es obligatorio.');
  phone=initial.phone;
 }else{
  try{const canonicalOnly=!current.phone_country&&!['phone_country','phone_custom_code','phone_national'].some(key=>typeof input[key]==='string'&&input[key]!=='')&&typeof input.phone==='string'&&/^[+][1-9][0-9]{4,14}$/.test(input.phone);phone=canonicalOnly?input.phone:normalizeClientPhone(input,{required:true});}
  catch(error){invalid(error.message||'El celular del contacto es obligatorio.');}
 }
 return {email:sameEmail?initial.email:email,phone};
}
export function normalizeContactFields(input,{initial=null}={}){
 return {...requiredContactDetails(input,{initial}),role_label:normalizeContactRole(input.role_label??'',initial?.role_label)};
}
export function contactDetailsComplete(person){
 try{requiredContactDetails(person,{initial:person});return true;}catch{return false;}
}
