const MESSAGE='Si tienes una invitación vigente, recibirás un enlace para retomar tu alta. Revisa tu correo.';
const object=value=>value!==null&&typeof value==='object'&&!Array.isArray(value);
const exact=(value,keys)=>object(value)&&Object.keys(value).sort().join('|')===[...keys].sort().join('|');
export function createInvitationContinuation({supabaseUrl,publishableKey}={}){
 const base=new URL(supabaseUrl);
 if(base.protocol!=='https:'||base.username||base.password||base.pathname!=='/'||base.search||base.hash||typeof publishableKey!=='string'||!publishableKey||publishableKey.length>16384||/[\u0000-\u001f\u007f]/.test(publishableKey))throw Error('Invalid continuation configuration.');
 const endpoint=new URL('/functions/v1/unara-invitation-continue',base).href;
 return Object.freeze({async request(email,{signal}={}){
  if(typeof email!=='string')throw Error('Escribe un correo válido.');
  email=email.trim().toLowerCase();
  if(!email||email.length>254||/[\u0000-\u001f\u007f]/.test(email)||!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email))throw Error('Escribe un correo válido.');
  let response;
  try{response=await fetch(endpoint,{method:'POST',mode:'cors',credentials:'omit',redirect:'error',cache:'no-store',referrerPolicy:'no-referrer',headers:{'Content-Type':'application/json',apikey:publishableKey},body:JSON.stringify({email}),signal});}
  catch{throw Error('No se confirmó la solicitud. No se repetirá automáticamente. Revisa tu correo o contacta a UNARA antes de solicitar otro enlace.');}
  finally{email='';}
  if(!response.ok)throw Error(response.status===400?'Escribe un correo válido.':'No se confirmó la solicitud. Revisa tu correo o contacta a UNARA antes de solicitar otro enlace.');
  let reply;
  try{const raw=await response.text();if(raw.length>4096)throw Error();reply=JSON.parse(raw);}catch{throw Error('No se confirmó la solicitud. Revisa tu correo o contacta a UNARA antes de solicitar otro enlace.');}
  if(!exact(reply,['schema_version','accepted','message'])||reply.schema_version!==1||reply.accepted!==true||reply.message!==MESSAGE)throw Error('No se confirmó la solicitud. Revisa tu correo o contacta a UNARA antes de solicitar otro enlace.');
  return Object.freeze({accepted:true,message:MESSAGE});
 }});
}
