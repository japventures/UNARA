// Reject an own-account Auth mutation if the shared SDK selected another session.
// This is a request-scope denial check. Supabase still verifies the bearer signature.
// Expected identity/session IDs stay in this closure; credentials are never persisted.
const UUID=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
export function createSelfSecurityTransport({supabaseUrl,fetchImpl=globalThis.fetch.bind(globalThis)}={}){
 const base=new URL(supabaseUrl);if(base.protocol!=='https:'||typeof fetchImpl!=='function')throw new TypeError('Falta el transporte de seguridad.');
 const authRoot=new URL(base.href.replace(/\/$/,'')+'/auth/v1/');let held=null;
 const sensitive=request=>{
  const url=new URL(request.url);if(url.origin!==authRoot.origin||!url.pathname.startsWith(authRoot.pathname))return false;
  const path=url.pathname.slice(authRoot.pathname.length),method=request.method.toUpperCase();
  return path==='user'&&method==='PUT'||path==='reauthenticate'&&method==='GET'||
   (path==='factors'||path.startsWith('factors/'))&&['POST','DELETE','PUT','PATCH'].includes(method);
 };
 function identity(request){
  try{
   const header=request.headers.get('authorization')||'',match=/^Bearer ([A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+)$/.exec(header);
   if(!match||match[1].length>32768)return null;
   const segment=match[1].split('.')[1],normalized=segment.replace(/-/g,'+').replace(/_/g,'/');
   const raw=atob(normalized+'='.repeat((4-normalized.length%4)%4)),bytes=Uint8Array.from(raw,c=>c.charCodeAt(0));
   const claims=JSON.parse(new TextDecoder().decode(bytes));
   return typeof claims.sub==='string'&&UUID.test(claims.sub)&&typeof claims.session_id==='string'&&UUID.test(claims.session_id)&&claims.aal==='aal2'
    ?{owner:claims.sub.toLowerCase(),sessionId:claims.session_id.toLowerCase()}:null;
  }catch{return null;}
 }
 function guardedFetch(input,init){
  // Request snapshots method, headers and body synchronously. There is no await
  // between checking its actual bearer and forwarding this exact request.
  const request=new Request(input,init),expected=held;
  if(expected&&sensitive(request)){
   const actual=identity(request);
   if(!actual||actual.owner!==expected.owner||actual.sessionId!==expected.sessionId){
    return Promise.resolve(new Response(JSON.stringify({code:'self_security_session_changed',message:'La sesión cambió. No se envió esta acción de seguridad.'}),{status:403,headers:{'content-type':'application/json','x-unara-request-guard':'blocked'}}));
   }
  }
  return fetchImpl(request);
 }
 function bindAuthRequest({owner,sessionId}={}){
  if(held||typeof owner!=='string'||!UUID.test(owner)||typeof sessionId!=='string'||!UUID.test(sessionId))throw Error('No se pudo reservar esta acción de seguridad. Actualiza antes de continuar.');
  const lease={owner:owner.toLowerCase(),sessionId:sessionId.toLowerCase()};held=lease;
  return ()=>{if(held===lease)held=null;};
 }
 return Object.freeze({fetch:guardedFetch,bindAuthRequest});
}
