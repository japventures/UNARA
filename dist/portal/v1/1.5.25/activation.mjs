export function createActivation(auth,onState,{progress}={}) {
 const resume=progress??{read:()=>null,write:()=>{},clear:()=>{}};
 let resumeState=null;
 let revision=0,disposed=false,started=false,busy=false,ownerId=null;
 let token=null,passwordComplete=false,enrollmentStarted=false,subscription;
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
 async function review(t) {
  const user=await checked(t);if(!user)return;
  resumeState=resume.read(user.id);
  if(resumeState?.passwordComplete===true)passwordComplete=true;
  const aal=await auth.mfa.getAuthenticatorAssuranceLevel();if(!current(t))return;
  if(aal.error)throw Error('assurance');
  if(aal.data?.currentLevel==='aal2')return emit({status:passwordComplete?'ready':'password',user},t);
  if(aal.data?.currentLevel!=='aal1')throw Error('assurance');
  const listed=await auth.mfa.listFactors();if(!current(t))return;
  if(listed.error)throw Error('factors');
  const factors=(listed.data?.totp??[]).filter(x=>x.status==='verified')
   .map(x=>({id:x.id,friendly_name:x.friendly_name||'Aplicación autenticadora'}));
  if(factors.length)return emit({status:'needs_mfa',user,factors},t);
  if(passwordComplete&&resumeState?.enrollmentPending){
   const own=(listed.data?.all??listed.data?.totp??[]).find(f=>f.id===resumeState.factorId&&f.factor_type==='totp'&&f.status==='unverified');
   if(own)return emit({status:'enrollment_pending',user,factorId:own.id,message:'Retoma el código del autenticador que ya configuraste. No se creará otro factor.'},t);
   return emit({status:'enrollment_uncertain',user,message:'Hay una configuración pendiente que no pudo confirmarse. Contacta a UNARA antes de iniciar otra.'},t);
  }
  emit({status:passwordComplete?'needs_enrollment':'password',user,factors},t);
 }
 async function operation(action) {
  if(disposed||busy)return;busy=true;
  const prior=state,t=++revision;emit({status:'loading',user:prior.user},t);
  try{await action(t,prior);}
  catch{if(current(t))emit(prior.status==='accept'
   ?{status:'invalid_link',message:'No se pudo confirmar el enlace. Solicita uno nuevo.'}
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
     ++revision;resume.clear(ownerId);ownerId=null;token=null;passwordComplete=false;enrollmentStarted=false;resumeState=null;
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
    resume.clear(user.id);resumeState=null;passwordComplete=false;enrollmentStarted=false;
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
    if(result.error||result.data?.user?.id!==user.id)throw Error('password');
    if(!await checked(t,user.id))return;
    passwordComplete=true;resume.write(user.id,{passwordComplete:true,enrollmentPending:false,factorId:null});await review(t);
   });
  },
  async beginEnrollment() {
   if(state.status!=='needs_enrollment'||!passwordComplete)return;
   await operation(async t=>{
    const user=await checked(t);if(!user)return;
    const listed=await auth.mfa.listFactors();if(!current(t))return;
    if(listed.error)throw Error('factors');
    if((listed.data?.totp??[]).some(x=>x.status==='verified')){await review(t);return;}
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
  dispose(){if(disposed)return;disposed=true;++revision;token=null;ownerId=null;passwordComplete=false;enrollmentStarted=false;state={status:'disposed'};subscription?.unsubscribe();}
 };
}
