import {createSelfSecurityData} from '../1.5.38/self-security-data.mjs';
import {renderSelfSecurity} from './self-security-view.mjs';
const UUID=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const wipeSecrets=value=>{if(!value||typeof value!=='object')return;for(const key of ['password','confirmation','currentPassword','proofCode','code','nonceCode'])if(Object.hasOwn(value,key))try{value[key]='';}catch{}};
const id=v=>typeof v==='string'&&UUID.test(v),blank=()=>({owner:null,epoch:null,status:'idle',snapshot:null,enrollment:null,passwordState:{},message:'',error:false,pending:null,storageFault:false});
export function createSelfSecurityController({client,storage,getContext,onChange,beginMutation,waitForAuthorization,onSessionCheck,onClose,bindAuthRequest}={}){
 if(typeof getContext!=='function'||typeof beginMutation!=='function')throw new TypeError('Falta el contexto de seguridad personal.');
 let state=blank(),generation=0,read=0,writing=false,scheduled=false,disposed=false,stateRevision=0,cachedNode=null,cachedKey=null;
 const context=()=>{try{const c=getContext();return c?.allowed===true&&id(c.owner)?c:null;}catch{return null;}};
 const key=owner=>'unara-self-security-v1:'+owner;
 const current=(c,g,r=null)=>{const n=context();return !disposed&&g===generation&&(r===null||r===read)&&n?.owner===c.owner&&n.epoch===c.epoch;};
 const notify=()=>{if(!disposed){++stateRevision;try{onChange?.();}catch{}}};
 function journal(owner){
  try{const raw=storage?.getItem(key(owner));if(raw==null)return null;if(raw.length>4096)throw Error();const p=JSON.parse(raw);
   if(p.version!==1||p.owner!==owner||!id(p.requestId)||!id(p.sessionId)||!['password','totp','nonce'].includes(p.kind)||!['updating','enrolling','pending','verifying','canceling','sending'].includes(p.stage)||!Array.isArray(p.baselineIds)||p.baselineIds.length>10||p.baselineIds.some(v=>!id(v))||!(p.factorId===null||id(p.factorId))||typeof p.friendlyName!=='string'||p.friendlyName.length>80)throw Error();return p;
  }catch{return {invalid:true,owner};}
 }
 function persist(p){if(!storage)throw Error('No se pudo preparar el cambio en esta pestaña.');const raw=JSON.stringify(p);storage.setItem(key(p.owner),raw);if(storage.getItem(key(p.owner))!==raw)throw Error('No se pudo conservar la referencia del cambio.');if(state.owner===p.owner)state.pending=p;}
 function forget(p){try{const raw=storage?.getItem(key(p.owner));if(raw!==null){const existing=JSON.parse(raw);if(existing.requestId!==p.requestId)return false;storage.removeItem(key(p.owner));if(storage.getItem(key(p.owner))!==null)return false;}if(state.pending?.requestId===p.requestId)state.pending=null;return true;}catch{return false;}}
 function restore(owner){const p=journal(owner);state.pending=p;state.storageFault=Boolean(p?.invalid)||typeof storage?.setItem!=='function';}
 function adopt(c){if(state.owner!==c.owner||state.epoch!==c.epoch){++stateRevision;cachedNode=null;cachedKey=null;++generation;++read;state=blank();state.owner=c.owner;state.epoch=c.epoch;restore(c.owner);scheduled=false;}}
 const data=(c,valid)=>createSelfSecurityData({client,owner:c.owner,epoch:c.epoch,isCurrent:valid,sessionExpiresAt:c.sessionExpiresAt,waitForAuthorization,bindAuthRequest});
 function reconcile(snapshot){
  const p=state.pending;if(!p||p.invalid)return;
  if(p.kind==='totp'&&p.factorId&&p.baselineIds.every(id=>snapshot.verified.some(f=>f.id===id))){
   const factor=snapshot.factors.find(f=>f.id===p.factorId);
   if(!factor){if(forget(p)){state.enrollment=null;state.message='La configuración del nuevo autenticador ya no está pendiente.';}return;}
   if(factor?.status==='verified'){if(forget(p)){state.enrollment=null;state.message='El autenticador adicional está verificado.';}return;}
   if(factor?.status==='unverified'&&['pending','verifying','canceling'].includes(p.stage)){
    state.enrollment={...(state.enrollment?.factorId===p.factorId?state.enrollment:{}),factorId:p.factorId,friendlyName:factor.friendlyName,canVerify:p.stage==='pending'&&snapshot.factors.every(f=>f.status!=='unverified'||f.id===p.factorId),canCancel:!p.baselineIds.includes(p.factorId)};return;
   }
  }
  state.enrollment=null;state.message='El resultado anterior no está confirmado. No se repetirá automáticamente. Actualiza para revisar los autenticadores; si fue un cambio de contraseña, verifica tu acceso antes de iniciar otro cambio.';
 }
 async function load(){
  const c=context();if(!c||c.busy||writing)return;adopt(c);if(state.status==='loading')return;
  const g=generation,r=++read,valid=()=>current(c,g,r);state.status='loading';state.error=false;notify();
  try{const snapshot=await data(c,valid).inspect(state.snapshot?.sessionId||null);if(!valid())return;state.snapshot=snapshot;restore(c.owner);state.status='ready';reconcile(snapshot);
   if(!state.pending&&snapshot.factors.some(f=>f.status==='unverified'))state.message='Hay un autenticador pendiente. Retoma o revisa esa configuración antes de añadir otro.';
  }catch(e){if(!valid())return;state.status='error';state.snapshot=null;state.enrollment=null;state.error=true;state.message=e.message||'No se pudo consultar la seguridad de tu cuenta.';}
  finally{if(valid())notify();}
 }
 async function change(kind,input={}){
  const c=context();if(!c||c.busy||writing)return;adopt(c);restore(c.owner);
  const existing=state.pending,verify=kind==='verify',cancel=kind==='cancel';
  if(state.status!=='ready'||!state.snapshot||state.storageFault)return;
  if(cancel){if(!existing||existing.invalid||existing.kind!=='totp'||existing.factorId!==input.factorId||existing.baselineIds.includes(input.factorId)||state.enrollment?.canCancel!==true)return;}
  else if(verify){if(!existing||existing.invalid||existing.kind!=='totp'||existing.stage!=='pending'||existing.factorId!==input.factorId||state.enrollment?.canVerify!==true)return;}
  else if(existing)return;
  const g=generation,valid=()=>current(c,g),snapshot=state.snapshot,requestId=verify||cancel?existing.requestId:globalThis.crypto.randomUUID();let operation=verify||cancel?existing:null,release,payload=null;
  const before=metadata=>{if(!valid())throw Error('La sesión cambió.');operation={version:1,owner:c.owner,requestId,sessionId:metadata.sessionId,kind:verify||cancel?'totp':kind,stage:cancel?'canceling':verify?'verifying':kind==='totp'?'enrolling':kind==='password'?'updating':'sending',baselineIds:verify||cancel?existing.baselineIds:metadata.baselineIds||snapshot.verified.map(f=>f.id),factorId:verify||cancel?existing.factorId:null,friendlyName:kind==='totp'?metadata.friendlyName:verify||cancel?existing.friendlyName:''};persist(operation);};
  try{
   release=beginMutation(c);if(typeof release!=='function')return;writing=true;state.error=false;if(cancel&&state.enrollment)state.enrollment={...state.enrollment,qrCode:null,manualSecret:null,canVerify:false,canCancel:false};state.message=kind==='password'?'Confirmando el cambio de contraseña…':kind==='totp'?'Creando el autenticador adicional…':cancel?'Cancelando este nuevo autenticador…':verify?'Verificando el nuevo autenticador…':'Solicitando tu código de verificación…';notify();
   const api=data(c,valid),base={...input,sessionId:snapshot.sessionId,onBefore:before};payload=base;let result;
   if(kind==='password')result=await api.changePassword(base);
   else if(kind==='totp')result=await api.enroll({...base,onCreated:factorId=>{if(operation){operation={...operation,factorId,stage:'pending'};persist(operation);}}});
   else if(cancel)result=await api.cancel({...base,baselineIds:existing.baselineIds});
   else if(verify)result=await api.verify({...base,baselineIds:existing.baselineIds});
   else result=await api.requestNonce(base);
   if(!valid())return;
   if(kind==='totp'){state.snapshot=result.snapshot;state.enrollment={...result.enrollment,canCancel:true};state.message='Escanea el QR con la aplicación adicional y confirma su código. Tu autenticador anterior sigue registrado.';}
   else{if(operation&&!forget(operation))throw Error('El cambio se confirmó, pero falta cerrar su referencia. Actualiza antes de continuar.');state.snapshot=result;state.enrollment=null;
    state.message=kind==='password'?'Contraseña actualizada.':cancel?'Se canceló este nuevo autenticador. Los que ya tenías se conservan.':verify?'Autenticador adicional verificado. Los anteriores se conservan.':'Se solicitó el código a tu correo confirmado.';
    if(kind==='nonce')state.passwordState={...state.passwordState,requiresNonce:true};else if(kind==='password')state.passwordState={};
   }
   // SDK events own the canonical soft review. A queued false is not a failure.
   try{await onSessionCheck?.();}catch{}
  }catch(e){
   if(!valid()){if(operation&&(e.notAttempted===true||e.rejected===true))forget(operation);return;}
   if(operation&&(e.notAttempted===true||e.rejected===true)){
    if(verify||cancel){operation={...existing,stage:existing.stage};persist(operation);}else forget(operation);
   }else if(operation){state.pending=journal(c.owner)||operation;}
   state.error=true;state.message=e.message||'No se confirmó el resultado. Actualiza antes de continuar.';
   if(e.requiresNonce)state.passwordState={...state.passwordState,requiresNonce:true};
   if(e.requiresCurrentPassword)state.passwordState={...state.passwordState,requiresCurrentPassword:true};
   if(e.kind==='access'||e.kind==='stale'){state.enrollment=null;state.snapshot=null;state.status='error';}
  }finally{
   for(const key of ['password','confirmation','currentPassword','proofCode','code','nonceCode']){if(Object.hasOwn(input,key))input[key]='';if(payload&&Object.hasOwn(payload,key))payload[key]='';}
   writing=false;try{release?.();}catch{}if(valid())notify();
  }
 }
 async function resolvePending({kind}={}){
  const c=context();if(!c||c.busy||writing)return;adopt(c);restore(c.owner);const p=state.pending;
  if(!p||p.invalid||!['nonce','password'].includes(kind)||p.kind!==kind)return;
  const g=generation,valid=()=>current(c,g);writing=true;notify();
  try{const snapshot=await data(c,valid).inspect(null);if(!valid())return;
   if(kind==='password'&&(!snapshot.passwordAuthenticated||snapshot.sessionId===p.sessionId))throw Error('Vuelve a iniciar sesión con tu contraseña y autenticador antes de revisar esta referencia.');
   if(!forget(p))throw Error('No se pudo descartar la referencia local.');state.snapshot=snapshot;state.error=false;
   if(kind==='nonce'){state.passwordState={...state.passwordState,requiresNonce:true};state.message='Continúa con el código que recibiste. No se solicitó otro correo.';}
   else state.message='Se descartó la referencia local. Esto no confirma el cambio anterior y no lo repite.';
  }catch(e){if(valid()){state.error=true;state.message=e.message||'No se pudo confirmar el acceso actual.';}}
  finally{writing=false;if(valid())notify();}
 }
 function render(document){
  const c=context();if(!c){cachedNode=null;cachedKey=null;state.enrollment=null;const node=document.createElement('section'),heading=document.createElement('h1'),message=document.createElement('p');heading.textContent='Seguridad';message.textContent='Completa tu alta o recupera tu acceso antes de cambiar la seguridad de esta cuenta.';node.append(heading,message);if(typeof onClose==='function'){const back=document.createElement('button');back.type='button';back.textContent='Volver al portal';back.addEventListener('click',onClose);node.append(back);}return node;}adopt(c);const pending=state.pending,renderGeneration=generation;
  const guardedAction=kind=>input=>{if(!current(c,renderGeneration)){wipeSecrets(input);return;}return change(kind,input).finally(()=>wipeSecrets(input));};
  const guardedResolution=input=>{if(!current(c,renderGeneration)){wipeSecrets(input);return;}return resolvePending(input);};
  const blocked=state.storageFault||Boolean(pending)||Boolean(state.snapshot?.factors.some(f=>f.status==='unverified')&&!state.enrollment?.factorId);
  const signature=[stateRevision,c.owner,c.epoch,Boolean(c.busy||writing),c.sessionExpiresAt,Boolean(blocked)].join('|');if(cachedNode&&signature===cachedKey)return cachedNode;
  const pendingResolution=pending&&!pending.invalid&&['nonce','password'].includes(pending.kind)?{kind:pending.kind,canResolve:pending.kind==='nonce'||Boolean(state.snapshot?.passwordAuthenticated&&state.snapshot.sessionId!==pending.sessionId)}:null;
  const node=renderSelfSecurity({document,pendingResolution,onResolvePending:guardedResolution,snapshot:state.snapshot,status:state.status,busy:c.busy||writing,blocked,message:state.message,error:state.error,enrollment:state.enrollment?{...state.enrollment,canVerify:state.enrollment.canVerify===true&&pending?.stage==='pending'}:null,passwordState:state.passwordState,
   onRefresh:()=>{if(current(c,renderGeneration))return load();},onClose:typeof onClose==='function'?()=>{if(current(c,renderGeneration)&&!writing&&!context()?.busy)onClose();}:undefined,onChangePassword:guardedAction('password'),onBeginEnrollment:guardedAction('totp'),onVerifyEnrollment:guardedAction('verify'),onCancelEnrollment:guardedAction('cancel'),onRequestNonce:()=>{if(current(c,renderGeneration))return change('nonce');}});
  if(state.status==='idle'&&!scheduled&&!c.busy){scheduled=true;const g=generation;queueMicrotask(()=>{if(current(c,g)){scheduled=false;void load();}});}
  cachedNode=node;cachedKey=signature;return node;
 }
 return Object.freeze({render,load,reset(){++generation;++read;++stateRevision;cachedNode=null;cachedKey=null;state=blank();writing=false;scheduled=false;},dispose(){disposed=true;++generation;++read;++stateRevision;cachedNode=null;cachedKey=null;state=blank();writing=false;scheduled=false;}});
}
