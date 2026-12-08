import {phoneDraftValues} from '../1.5.47/phone-input.mjs';
import {requiredContactDetails,normalizeContactRole} from '../1.5.47/contact-fields.mjs';
const object=value=>value!==null&&typeof value==='object'&&!Array.isArray(value);
const control=/[\u0000-\u001f\u007f]/;
function invalid(message){const error=new TypeError(message);error.notAttempted=true;throw error;}
export function canonicalProfileDraft(kind,row){
 if(!['client','person'].includes(kind)||!object(row))invalid('Selecciona una ficha vigente.');
 const fields=kind==='client'?['display_name','kind','email','phone','address']:['display_name','email','phone'];
 const values=Object.fromEntries(fields.map(key=>[key,typeof row[key]==='string'?row[key]:'']));
 return {...values,...phoneDraftValues(values)};
}
export function normalizeCanonicalProfile(kind,input,initial){
 if(!['client','person'].includes(kind)||!object(input)||!object(initial))invalid('Selecciona una ficha vigente.');
 const name=typeof input.display_name==='string'?input.display_name:'';
 if(!name.trim()||[...name].length>240||control.test(name))invalid('Completa el nombre de hasta 240 caracteres.');
 const contact=requiredContactDetails(input,{initial});
 const values={display_name:name===initial.display_name?initial.display_name:name.trim(),email:contact.email,phone:contact.phone};
 if(kind==='client'){
  if(!['individual','business'].includes(input.kind))invalid('Selecciona Individual o Business entity.');
  const address=typeof input.address==='string'?input.address:'';
  if(control.test(address)||[...address].length>(address===initial.address?16384:500))invalid('Escribe una dirección de hasta 500 caracteres.');
  return {...values,kind:input.kind,address:address===initial.address?initial.address:address.trim()};
 }
 return values;
}
export const canonicalProfileMatches=(kind,row,input)=>Boolean(row)&&['display_name','email','phone',...(kind==='client'?['kind','address']:[])].every(key=>row[key]===input[key]);
export function canonicalRelationshipRole(value,initial=''){return normalizeContactRole(value,initial);}
