// Own-account Auth only. No admin endpoint, factor replacement, password sign-in or credential persistence.
const UUID=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const id=v=>typeof v==='string'&&UUID.test(v),clock=()=>performance.now(),TIMEOUT=45000;
const safe=v=>typeof v==='string'&&v.length<=256&&!/[\x00-\x1f\x7f]/.test(v);
function issue(kind,{attempted=false,rejected=false,code=null}={}){
 const messages={invalid:'Revisa los datos y el código de tu autenticador.',access:'No se pudo confirmar tu acceso personal. Actualiza la sesión.',stale:'La sesión o la vista cambió. El resultado no se mostrará.',pending:'Hay un autenticador pendiente. Retoma o revisa esa configuración antes de iniciar otro cambio.',code:'No se pudo confirmar el código. Usa un código vigente de tu autenticador.',nonce:'Necesitas el código de verificación enviado a tu correo.',weak:'La contraseña no cumple los requisitos de la cuenta.',same:'Elige una contraseña distinta a la actual.',name:'Elige otro nombre para el autenticador.',limit:'La cuenta alcanzó el límite de autenticadores permitido.',current:'La cuenta requiere que introduzcas tu contraseña actual.',read:'No se pudo confirmar el resultado. Actualiza antes de continuar.'};
 const e=new Error(messages[kind]||messages.read);e.name='SelfSecurityError';e.kind=kind;e.attempted=attempted;e.notAttempted=!attempted;e.rejected=rejected;e.requiresNonce=kind==='nonce';e.requiresCurrentPassword=kind==='current';e.code=code;return e;
}
function providerError(raw,attempted){
 const code=String(raw?.code||''),status=Number(raw?.status),rejected=[400,401,403,404,409,422,429].includes(status);
 const kind=['current_password_required','current_password_invalid'].includes(code)?'current':['reauthentication_needed','reauthentication_not_valid','reauthentication_required'].includes(code)?'nonce':code==='weak_password'?'weak':code==='same_password'?'same':/factor_name_conflict/.test(code)?'name':(code==='too_many_enrolled_mfa_factors'||/factor.*limit|max.*factor/.test(code))?'limit':/verification_failed|challenge_expired|totp/.test(code)?'code':'read';
 return issue(kind,{attempted,rejected,code});
}
export function createSelfSecurityData({client,owner,epoch,isCurrent,sessionExpiresAt,waitForAuthorization,bindAuthRequest}={}){
 if(!id(owner)||typeof client?.rpc!=='function'||typeof client?.auth?.getClaims!=='function'||typeof isCurrent!=='function')throw new TypeError('Falta el contexto de seguridad personal.');
 const auth=client.auth;
 async function operation(fn,boundSid=null,mutating=false){
  let releaseBinding=null;if(mutating){if(!id(boundSid)||typeof bindAuthRequest!=='function')throw issue('access');releaseBinding=bindAuthRequest({owner,sessionId:boundSid});if(typeof releaseBinding!=='function')throw issue('access');}
  const inflight=new Set();
  let timer,closed=false,attempted=false;const deadline=clock()+TIMEOUT;let lastClaims=null;
  const guard=()=>{if(closed||clock()>=deadline)throw issue('read',{attempted});if(isCurrent()!==true)throw issue('stale',{attempted});};
  const timeout=new Promise((_,reject)=>{timer=setTimeout(()=>{closed=true;reject(issue('read',{attempted}));},TIMEOUT);});
  const run=async factory=>{guard();const original=Promise.resolve(factory());inflight.add(original);void original.finally(()=>inflight.delete(original)).catch(()=>{});const result=await Promise.race([original,timeout]);guard();return result;};
  const gate=async()=>{guard();if(typeof waitForAuthorization==='function'){if(await run(()=>waitForAuthorization(owner,epoch,isCurrent))!==true)throw issue('stale',{attempted});}guard();};
  async function claims(expected=null){const r=await run(()=>auth.getClaims()),c=r?.data?.claims;if(r?.error||c?.sub!==owner||c.aal!=='aal2'||!id(c.session_id)||expected&&c.session_id!==expected)throw issue('access',{attempted});lastClaims=c;return c.session_id;}
  async function inspect(expected=null){
   await gate();const user=await run(()=>auth.getUser()),u=user?.data?.user;
   if(user?.error||u?.id!==owner||u.is_anonymous!==false)throw issue('access',{attempted});
   const sid=await claims(expected),aal=await run(()=>auth.mfa.getAuthenticatorAssuranceLevel());
   if(aal?.error||aal?.data?.currentLevel!=='aal2')throw issue('access',{attempted});
   await gate();const self=await run(()=>client.rpc('unara_v1_team_v2_self_access',{}));
   if(self?.error||self?.data?.schema_version!==1||self.data.user_id!==owner||self.data.activation_ready!==true)throw issue('access',{attempted});
   const started=clock();await gate();const window=await run(()=>client.rpc('unara_v1_session_window',{})),w=window?.data;
   const expires=Date.parse(w?.expires_at),now=Date.parse(w?.server_now),host=Date.parse(sessionExpiresAt);
   if(window?.error||w?.active!==true||!Number.isFinite(expires)||!Number.isFinite(now)||!Number.isFinite(host)||expires<=now||expires-now>43200000||expires>host||expires-now<=clock()-started)throw issue('access',{attempted});
   const listed=await run(()=>auth.mfa.listFactors());if(listed?.error||!Array.isArray(listed?.data?.all))throw issue('read',{attempted});
   const seen=new Set(),factors=listed.data.all.filter(f=>f.factor_type==='totp').map(f=>{
    if(!id(f.id)||seen.has(f.id)||!['verified','unverified'].includes(f.status)||!(f.friendly_name==null||safe(f.friendly_name)))throw issue('read',{attempted});seen.add(f.id);
    return Object.freeze({id:f.id,friendlyName:f.friendly_name||'Autenticador',status:f.status,createdAt:typeof f.created_at==='string'?f.created_at:null});
   }),verified=factors.filter(f=>f.status==='verified');
   if(!verified.length||await claims(sid)!==sid)throw issue('access',{attempted});
   return Object.freeze({ownerId:owner,email:typeof u.email==='string'?u.email:'',canRequestNonce:typeof u.email==='string'&&typeof u.email_confirmed_at==='string',sessionId:sid,passwordAuthenticated:Array.isArray(lastClaims?.amr)&&lastClaims.amr.some(a=>a.method==='password'),sessionExpiresAt:w.expires_at,factors:Object.freeze(factors),verified:Object.freeze(verified)});
  }
  const subset=(before,after)=>{if(!before.verified.every(f=>after.verified.some(n=>n.id===f.id)))throw issue('access',{attempted});};
  async function challenge(input){
   let before=await inspect(input.sessionId);if(before.factors.some(f=>f.status==='unverified'))throw issue('pending');
   if(!before.verified.some(f=>f.id===input.proofFactorId)||!/^\d{6}$/.test(input.proofCode||''))throw issue('invalid');
   await gate();const result=await run(()=>auth.mfa.challengeAndVerify({factorId:input.proofFactorId,code:input.proofCode}));
   if(result?.error)throw providerError(result.error,false);const after=await inspect(before.sessionId);subset(before,after);
   if(after.factors.some(f=>f.status==='unverified'))throw issue('pending');return after;
  }
  const write=async(factory,onBefore)=>{await gate();await onBefore();await gate();guard();attempted=true;const result=await run(factory);if(result?.error)throw providerError(result.error,true);return result;};
  try{return await Promise.race([fn({inspect,challenge,gate,run,write,subset}),timeout]);}
  catch(e){if(e?.name==='SelfSecurityError'){if(attempted&&!e.rejected){e.attempted=true;e.notAttempted=false;}throw e;}throw issue('read',{attempted});}
  finally{closed=true;clearTimeout(timer);if(releaseBinding){const pending=[...inflight];if(pending.length)void Promise.allSettled(pending).then(()=>releaseBinding()).catch(()=>{});else releaseBinding();}}
 }
 return Object.freeze({
  inspect:sessionId=>operation(({inspect})=>inspect(sessionId)),
  changePassword:input=>operation(async({challenge,inspect,write,subset})=>{
   if(typeof input.password!=='string'||input.password.length>1024||!input.password||input.password!==input.confirmation||input.currentPassword&&typeof input.currentPassword!=='string'||typeof input.currentPassword==='string'&&input.currentPassword.length>1024||input.nonceCode&&!/^[A-Za-z0-9]{1,64}$/.test(input.nonceCode))throw issue('invalid');
   const before=await challenge(input),attributes={password:input.password,...(input.nonceCode?{nonce:input.nonceCode}:{}),...(input.currentPassword?{current_password:input.currentPassword}:{})};
   let result;try{result=await write(()=>auth.updateUser(attributes),()=>input.onBefore({sessionId:before.sessionId,baselineIds:before.verified.map(f=>f.id)}));}finally{attributes.password='';if(Object.hasOwn(attributes,'current_password'))attributes.current_password='';if(Object.hasOwn(attributes,'nonce'))attributes.nonce='';}
   if(result?.data?.user?.id!==owner)throw issue('read',{attempted:true});
   const after=await inspect(before.sessionId);subset(before,after);return after;
  },input.sessionId,true),
  enroll:input=>operation(async({challenge,inspect,write,subset})=>{
   const label=typeof input.friendlyName==='string'?input.friendlyName.trim():'';
   if(!label||label.length>80||/[\x00-\x1f\x7f]/.test(label))throw issue('invalid');
   const before=await challenge(input);if(before.factors.some(f=>f.friendlyName===label))throw issue('name');
   const result=await write(()=>auth.mfa.enroll({factorType:'totp',friendlyName:label}),()=>input.onBefore({sessionId:before.sessionId,baselineIds:before.verified.map(f=>f.id),friendlyName:label}));
   const factorId=result?.data?.id;if(!id(factorId)||before.factors.some(f=>f.id===factorId))throw issue('read',{attempted:true});
   input.onCreated(factorId);const after=await inspect(before.sessionId);subset(before,after);
   if(!after.factors.some(f=>f.id===factorId&&f.status==='unverified'))throw issue('read',{attempted:true});
   const qr=result?.data?.totp?.qr_code,secret=result?.data?.totp?.secret;
   if(typeof qr!=='string'||qr.length>200000||!(qr.startsWith('data:image/svg+xml')||qr.trimStart().startsWith('<svg'))||typeof secret!=='string'||secret.length>1024)throw issue('read',{attempted:true});
   return {snapshot:after,enrollment:{factorId,friendlyName:label,qrCode:qr,manualSecret:secret,canVerify:true}};
  },input.sessionId,true),
  verify:input=>operation(async({inspect,write,subset})=>{
   if(!id(input.factorId)||!/^\d{6}$/.test(input.code||''))throw issue('invalid');const before=await inspect(input.sessionId);
   if(!before.factors.some(f=>f.id===input.factorId&&f.status==='unverified')||before.factors.some(f=>f.status==='unverified'&&f.id!==input.factorId)||!input.baselineIds.every(id=>before.verified.some(f=>f.id===id)))throw issue('pending');
   await write(()=>auth.mfa.challengeAndVerify({factorId:input.factorId,code:input.code}),()=>input.onBefore({sessionId:before.sessionId}));
   const after=await inspect(before.sessionId);subset(before,after);if(!after.verified.some(f=>f.id===input.factorId))throw issue('read',{attempted:true});return after;
  },input.sessionId,true),
  cancel:input=>operation(async({inspect,write,subset})=>{
   if(!id(input.factorId)||!Array.isArray(input.baselineIds)||!input.baselineIds.length||input.baselineIds.includes(input.factorId))throw issue('invalid');
   const before=await inspect(input.sessionId);
   if(!input.baselineIds.every(id=>before.verified.some(f=>f.id===id))||!before.factors.some(f=>f.id===input.factorId&&f.status==='unverified'))throw issue('pending');
   // Ordinary SDK has no conditional-delete CAS. Authorization is limited to
   // this explicitly confirmed NEW factor; pre-existing IDs are never targets.
   await write(()=>auth.mfa.unenroll({factorId:input.factorId}),()=>input.onBefore({sessionId:before.sessionId}));
   const after=await inspect(before.sessionId);subset(before,after);if(after.factors.some(f=>f.id===input.factorId))throw issue('read',{attempted:true});return after;
  },input.sessionId,true),
  requestNonce:input=>operation(async({inspect,write,subset})=>{
   const before=await inspect(input.sessionId);if(!before.canRequestNonce)throw issue('invalid');
   await write(()=>auth.reauthenticate(),()=>input.onBefore({sessionId:before.sessionId}));const after=await inspect(before.sessionId);subset(before,after);return after;
  },input.sessionId,true)
 });
}
