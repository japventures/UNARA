export function createActivation(auth,onState,{progress}={}) {
 const resume=progress??{read:()=>null,write:()=>{},clear:()=>{}};
 let resumeState=null;
 let revision=0,disposed=false,started=false,busy=false,ownerId=null;
 let token=null,passwordComplete=false,passwordSaved=false,enrollmentStarted=false,subscription;
 let state={status:'loading',user:null,factors:[],message:''};
 const current=t=>!disposed&&t===revision;
 const emit=(next,t=revision)=>{if(current(t)){state={user:null,factors:[],message:'',...next};onState(state);}};
 const safeUser=user=>({id:user.id,email:user.email??''});
 async function checked(t,expected=ownerId) {
  const session=await auth.getSession();if(!current(t))return null;
  const result=await auth.getUser();if(!current(t))return null;
  const user=result.data?.user;
  if(session.error||result.error||!session.data?.session||!user||user.is_anonymous===true||
    !user.email_confirmed_at||session.data.session.user?.id!==user.id||
    (expected&&expected!==user.id))throw Error('session');
  if(ownerId&&ownerId!==user.id)throw Error('changed');
  ownerId=user.id;return safeUser(user);
 }
 const UUID=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
 // Claims are verified by the Auth SDK. This only controls setup UX; the final
 // RPC independently corroborates password AMR against its Auth session rows.
 async function sessionProof(t,userId,expectedAccessToken=null) {
  if(typeof auth.getClaims!=='function')throw Error('claims');
  const before=await auth.getSession();if(!current(t))return null;
  const session=before.data?.session,accessToken=session?.access_token;
  if(before.error||session?.user?.id!==userId||typeof accessToken!=='string'||
    expectedAccessToken!==null&&accessToken!==expectedAccessToken)throw Error('session');
  const result=await auth.getClaims(accessToken);if(!current(t))return null;
  const after=await auth.getSession();if(!current(t))return null;
  const claims=result.data?.claims;
  if(result.error||!claims||claims.sub!==userId||!UUID.test(String(claims.session_id||''))||
    !['aal1','aal2'].includes(claims.aal)||typeof claims.exp!=='number'||claims.exp<=Date.now()/1000||
    after.error||after.data?.session?.user?.id!==userId||after.data.session.access_token!==accessToken)throw Error('claims');
  const password=Array.isArray(claims.amr)&&claims.amr.some(entry=>entry?.method==='password'&&
    Number.isSafeInteger(entry.timestamp)&&entry.timestamp>0);
  return {sessionId:claims.session_id,password,aal:claims.aal};
 }
 async function authenticatePassword(t,user,password) {
  const previous=await sessionProof(t,user.id);if(!previous)return;
  // Exactly one explicit password grant. No retry, signup or invitation fallback.
  const result=await auth.signInWithPassword({email:user.email,password});if(!current(t))return;
  if(result.error||result.data?.user?.id!==user.id||result.data?.session?.user?.id!==user.id||
    typeof result.data?.session?.access_token!=='string')throw Error('password_login');
  if(!await checked(t,user.id))return;
  const proof=await sessionProof(t,user.id,result.data.session.access_token);if(!proof)return;
  if(!proof.password||proof.sessionId===previous.sessionId)throw Error('password_login');
  passwordComplete=true;passwordSaved=false;
  const hint=resume.read(user.id);
  resume.write(user.id,{passwordComplete:true,enrollmentPending:hint?.enrollmentPending===true,
   factorId:hint?.enrollmentPending===true?hint.factorId:null});
  await review(t);
 }
 async function review(t) {
  const user=await checked(t);if(!user)return;
  resumeState=resume.read(user.id);
  const proof=await sessionProof(t,user.id);if(!proof)return;
  passwordComplete=proof.password;
  const passwordState=passwordSaved||resumeState?.passwordComplete===true?'confirm_password':'password';
  if(proof.aal==='aal2')return emit({status:passwordComplete?'ready':passwordState,user},t);
  const listed=await auth.mfa.listFactors();if(!current(t))return;
  if(listed.error)throw Error('factors');
  const all=(listed.data?.all??listed.data?.totp??[]).filter(x=>x.factor_type==='totp'),factors=all.filter(x=>x.status==='verified')
   .map(x=>({id:x.id,friendly_name:x.friendly_name||'Aplicación autenticadora'}));
  // An existing verified factor must be challenged before Auth can update a
  // password from an AAL1 recovery/invitation session. Never enroll a duplicate.
  if(!passwordComplete&&passwordState==='confirm_password')return emit({status:passwordState,user},t);
  if(factors.length)return emit({status:'needs_mfa',user,factors},t);
  if(passwordComplete&&resumeState?.enrollmentPending){
   const own=(listed.data?.all??all).find(f=>f.id===resumeState.factorId&&f.factor_type==='totp'&&f.status==='unverified');
   if(own)return emit({status:'enrollment_pending',user,factorId:own.id,message:'Retoma el código del autenticador que ya configuraste. No se creará otro factor.'},t);
   return emit({status:'enrollment_uncertain',user,message:'Hay una configuración pendiente que no pudo confirmarse. Contacta a UNARA antes de iniciar otra.'},t);
  }
  if(passwordComplete&&all.some(f=>f.status==='unverified'))
   return emit({status:'enrollment_uncertain',user,message:'Ya existe un autenticador pendiente. Contacta a UNARA para reanudarlo; no se creará otro.'},t);
  emit({status:passwordComplete?'needs_enrollment':passwordState,user,factors},t);
 }
 async function operation(action) {
  if(disposed||busy)return;busy=true;
  const prior=state,t=++revision;emit({status:'loading',user:prior.user},t);
  try{await action(t,prior);}
  catch{if(current(t))emit(prior.status==='accept'
   ?{status:'invalid_link',message:'No se pudo confirmar el enlace. Solicita uno nuevo.'}
   :prior.status==='password'&&passwordSaved
    ?{status:'confirm_password',user:prior.user,message:'Tu contraseña se guardó. Confírmala para continuar; no se volverá a cambiar.'}
   :prior.status==='needs_enrollment'&&enrollmentStarted
    ?{status:'enrollment_uncertain',user:prior.user,message:'No se pudo confirmar la configuración. No se creará otro factor automáticamente.'}
    :{...prior,message:'No se pudo completar la operación. Inténtalo de nuevo.'},t);}
  finally{busy=false;}
 }
 return {
  async start(invitation=null) {
   if(started||disposed)return;started=true;
   if(invitation){
    const isSession=invitation.mode==='session';
    const validType=['invite','recovery'].includes(invitation.type);
    const validSession=isSession&&typeof invitation.session?.access_token==='string'&&invitation.session.access_token.length>0&&invitation.session.access_token.length<=16384&&typeof invitation.session?.refresh_token==='string'&&invitation.session.refresh_token.length>0&&invitation.session.refresh_token.length<=4096;
    const validHash=!isSession&&typeof invitation.tokenHash==='string'&&invitation.tokenHash.length>0&&invitation.tokenHash.length<=4096;
    if(!validType||!(validSession||validHash)){
     emit(invitation.reason==='expired_or_used'
      ?{status:'expired_link',message:'El servicio indica que el enlace caducó o ya se utilizó. Si ya comenzaste tu alta, abre Configura tu acceso en el mismo navegador. Si no puedes continuar, contacta al administrador; no se enviará otra invitación automáticamente.'}
      :{status:'invalid_link',message:'El enlace está incompleto o no es válido. Abre el enlace completo de tu invitación o contacta al administrador.'});return;
    }
    token=isSession?{mode:'session',type:invitation.type,session:{access_token:invitation.session.access_token,refresh_token:invitation.session.refresh_token}}:{mode:'hash',type:invitation.type,token_hash:invitation.tokenHash};
   }
   subscription=auth.onAuthStateChange((event,session)=>{
    if(disposed)return;
    if(event==='SIGNED_OUT'||(ownerId&&session?.user?.id&&session.user.id!==ownerId)){
     ++revision;resume.clear(ownerId);ownerId=null;token=null;passwordComplete=false;passwordSaved=false;enrollmentStarted=false;resumeState=null;
     emit({status:'signedout',message:'La sesión cambió. Abre nuevamente tu enlace o inicia sesión con tu cuenta.'});
    }
   }).data.subscription;
   if(token){emit({status:'accept',message:'Continúa únicamente si esta invitación es para tu cuenta.'});return;}
   await operation(async t=>{
    const existing=await auth.getSession();if(!current(t))return;
    if(existing.error)throw Error('session');
    if(!existing.data?.session){emit({status:'signedout',message:'Inicia sesión con tu cuenta o abre tu invitación.'},t);return;}
    await review(t);
   });
  },
  async accept() {
   if(state.status!=='accept'||!token)return;
   await operation(async t=>{
    const supplied=token;token=null;
    const result=supplied.mode==='session'?await auth.setSession(supplied.session):await auth.verifyOtp({type:supplied.type,token_hash:supplied.token_hash});if(!current(t))return;
    if(result.error||!result.data?.user?.id){
     const expired=result.error?.code==='otp_expired';
     emit({status:expired?'expired_link':'invalid_link',message:expired
      ?'El servicio indica que el enlace caducó o ya se utilizó. Si ya comenzaste tu alta, abre Configura tu acceso en el mismo navegador. Si no puedes continuar, contacta al administrador; no se enviará otra invitación automáticamente.'
      :'No se pudo confirmar la invitación. Abre el enlace completo de tu correo o contacta al administrador.'},t);return;
    }
    const user=await checked(t,result.data.user.id);if(!user)return;
    resume.clear(user.id);resumeState=null;passwordComplete=false;passwordSaved=false;enrollmentStarted=false;
    await review(t);
   });
  },
  useExistingPassword() {
   if(disposed||busy||!state.user||!['password','confirm_password'].includes(state.status))return;
   emit({status:'confirm_password',user:state.user,message:'Confirma la contraseña que ya guardaste. No se volverá a cambiar.'});
  },
  async chooseNewPassword() {
   if(disposed||busy||state.status!=='confirm_password'||!state.user)return;
   passwordSaved=false;
   await operation(async t=>{
    const user=await checked(t);if(!user)return;
    const hint=resume.read(user.id);
    resume.write(user.id,{passwordComplete:false,enrollmentPending:hint?.enrollmentPending===true,
     factorId:hint?.enrollmentPending===true?hint.factorId:null});
    await review(t);
   });
  },
  async setPassword(password,confirmation) {
   if(state.status!=='password')return;
   if(typeof password!=='string'||password!==confirmation||password.length<1||password.length>1024){
    emit({...state,message:'Escribe y confirma la misma contraseña.'});return;
   }
   await operation(async t=>{
    const user=await checked(t);if(!user)return;
    const result=await auth.updateUser({password});if(!current(t))return;
    if(result.error){
     if(result.error.code==='same_password'){
      passwordSaved=true;emit({status:'confirm_password',user,message:'Esa contraseña ya está guardada. Confírmala para continuar.'},t);return;
     }
     throw Error('password');
    }
    if(result.data?.user?.id!==user.id)throw Error('password');
    passwordSaved=true;
    if(!await checked(t,user.id))return;
    await authenticatePassword(t,user,password);
   });
  },
  async confirmPassword(password) {
   if(state.status!=='confirm_password')return;
   if(typeof password!=='string'||password.length<1||password.length>1024){
    emit({...state,message:'Escribe tu contraseña personal.'});return;
   }
   await operation(async t=>{
    const user=await checked(t);if(!user)return;
    await authenticatePassword(t,user,password);
   });
  },
  async beginEnrollment() {
   if(state.status!=='needs_enrollment'||!passwordComplete)return;
   await operation(async t=>{
    const user=await checked(t);if(!user)return;
    const proof=await sessionProof(t,user.id);if(!proof)return;
    if(!proof.password){passwordComplete=false;emit({status:'confirm_password',user,message:'Confirma tu contraseña antes de configurar el autenticador.'},t);return;}
    const listed=await auth.mfa.listFactors();if(!current(t))return;
    if(listed.error)throw Error('factors');
    const factors=(listed.data?.all??listed.data?.totp??[]).filter(x=>x.factor_type==='totp');
    if(factors.some(x=>x.status==='verified')){await review(t);return;}
    if(factors.some(x=>x.status==='unverified')){emit({status:'enrollment_uncertain',user,message:'Ya existe un autenticador pendiente. Contacta a UNARA; no se creará otro.'},t);return;}
    resume.write(user.id,{passwordComplete:true,enrollmentPending:true,factorId:null});enrollmentStarted=true;
    const enrolled=await auth.mfa.enroll({factorType:'totp',friendlyName:'UNARA'});
    if(!current(t))return;
    if(enrolled.error||!enrolled.data?.id||!enrolled.data?.totp?.qr_code)throw Error('enroll');
    if(!await checked(t,user.id))return;
    resume.write(user.id,{passwordComplete:true,enrollmentPending:true,factorId:enrolled.data.id});
    emit({status:'enrolling',user,factorId:enrolled.data.id,qrCode:enrolled.data.totp.qr_code},t);
   });
  },
  async verify(factorId,code) {
   if(!['needs_mfa','enrolling','enrollment_pending'].includes(state.status))return;
   const allowed=state.status!=='needs_mfa'?state.factorId===factorId:state.factors.some(x=>x.id===factorId);
   if(!allowed)return;
   if(!/^\d{6}$/.test(code)){emit({...state,message:'Introduce seis dígitos.'});return;}
   await operation(async(t,prior)=>{
    const user=await checked(t);if(!user)return;
    const result=await auth.mfa.challengeAndVerify({factorId,code});if(!current(t))return;
    if(result.error){emit({...prior,message:'No se pudo confirmar el código. Inténtalo nuevamente.'},t);return;}
    if(!await checked(t,user.id))return;
    await review(t);
   });
  },
  dispose(){if(disposed)return;disposed=true;++revision;token=null;ownerId=null;passwordComplete=false;passwordSaved=false;enrollmentStarted=false;state={status:'disposed'};subscription?.unsubscribe();}
 };
}
