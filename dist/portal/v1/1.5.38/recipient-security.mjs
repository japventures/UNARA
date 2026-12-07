// Recipient-owned Auth flow. Isolated SDK; no portal data or invitation grant.
const RECOVER='https://unara.mx/portal/recover.html';
const PORTAL='https://unara.mx/portal/';
const SETUP='https://unara.mx/portal/mfa-setup.html';
const UUID=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const object=v=>v!==null&&typeof v==='object'&&!Array.isArray(v);
export function mountRecipientSecurity({root,client,mode,recovery}={}){
 if(!root||!client?.auth||!['recover','setup'].includes(mode))throw Error('invalid');
 const doc=root.ownerDocument,auth=client.auth;
 let disposed=false,busy=false,owner=null,sequence=0,secret=recovery?{...recovery}:null,context=null;
 recovery=null;
 const el=(tag,props={},...children)=>{
  const node=doc.createElement(tag);
  for(const [key,value]of Object.entries(props)){if(key==='text')node.textContent=value;else if(key==='class')node.className=value;else node.setAttribute(key,String(value));}
  for(const child of children.flat())if(child!==null&&child!==undefined)node.append(child.nodeType?child:doc.createTextNode(String(child)));
  return node;
 };
 const current=t=>!disposed&&t===sequence;
 const link=(text,href)=>el('a',{href,text});
 function screen(title,...children){
  if(disposed)return;
  root.replaceChildren(el('section',{class:'recipient-card'},
   el('div',{class:'recipient-brand',text:'UNARA'}),
   el('p',{class:'recipient-eyebrow',text:'ACCOUNT SECURITY'}),
   el('h1',{text:title}),...children,
   el('p',{class:'recipient-footer'},'¿Necesitas ayuda? Contacta a tu Super Admin.')));
 }
 function notice(text,error=false){return el('p',{class:'recipient-notice'+(error?' recipient-error':''),role:error?'alert':'status',text});}
 function input(label,type,autocomplete,name){
  const field=el('input',{id:'recipient-'+name,name,type,autocomplete,required:'required',maxlength:type==='password'?'256':'254'});
  const wrap=el('label',{for:field.id,text:label},field);
  return {field,wrap};
 }
 function button(text,fn){
  const node=el('button',{type:'button',text});
  node.addEventListener('click',()=>void action(fn));return node;
 }
 async function bounded(promise,t){
  let timer;
  try{
   const result=await Promise.race([promise,new Promise((_,reject)=>{timer=setTimeout(()=>reject(Error('unconfirmed')),45000);})]);
   if(!current(t))throw Error('closed');
   return result;
  }finally{clearTimeout(timer);}
 }
 async function liveUser(t,expected=owner){
  const checked=await bounded(auth.getUser(),t),session=await bounded(auth.getSession(),t);
  const user=checked.data?.user;
  if(checked.error||session.error||!user||!UUID.test(user.id)||user.is_anonymous===true||
   !user.email_confirmed_at||typeof user.email!=='string'||!user.email||
   session.data?.session?.user?.id!==user.id||expected&&expected!==user.id)throw Error('identity');
  if(owner&&owner!==user.id)throw Error('identity');
  owner=user.id;return {id:user.id,email:user.email};
 }
 async function rpc(name,args,t,states){
  await liveUser(t);
  const result=await bounded(client.rpc(name,args),t);
  await liveUser(t);
  if(result.error||!object(result.data)||result.data.schema_version!==2||
   result.data.user_id!==owner||!states.includes(result.data.state))throw Error('proof');
  return result.data;
 }
 async function factors(t){
  await liveUser(t);
  const listed=await bounded(auth.mfa.listFactors(),t);await liveUser(t);
  if(listed.error||!Array.isArray(listed.data?.all))throw Error('factors');
  const all=listed.data.all;
  if(all.some(f=>!object(f)||!UUID.test(String(f.id||''))||!['totp','phone','webauthn'].includes(f.factor_type)||!['verified','unverified'].includes(f.status)))throw Error('factors');
  return all;
 }
 async function action(fn){
  if(disposed||busy)return;busy=true;const t=++sequence;
  root.setAttribute('aria-busy','true');
  root.querySelectorAll('button,input').forEach(n=>{n.disabled=true;});
  try{await fn(t);}
  catch{
   if(current(t))screen('No pudimos confirmar el resultado.',
    notice('No se repetirá la acción automáticamente. Si estabas cambiando tu contraseña o autenticador, inicia una sesión nueva para comprobar el estado. Si el enlace ya se utilizó o caducó, pide ayuda a tu Super Admin.',true),
    el('div',{class:'recipient-links'},link('Configurar mi autenticador',SETUP),link('Ir al portal',PORTAL)));
  }finally{
   if(current(t)){busy=false;root.setAttribute('aria-busy','false');root.querySelectorAll('button,input').forEach(n=>{n.disabled=false;});}
  }
 }
 function verifyCode(factor,after){
  const code=input('Código de tu autenticador','text','one-time-code','code');
  code.field.setAttribute('inputmode','numeric');code.field.setAttribute('pattern','[0-9]{6}');code.field.setAttribute('maxlength','6');
  const form=el('form',{},code.wrap,el('button',{type:'submit',text:'Verificar código'}));
  form.addEventListener('submit',event=>{
   event.preventDefault();if(busy||!form.reportValidity())return;
   const value=code.field.value.replace(/\s/g,'');code.field.value='';
   if(!/^[0-9]{6}$/.test(value))return;
   void action(async t=>{
    await liveUser(t);
    const result=await bounded(auth.mfa.challengeAndVerify({factorId:factor.id,code:value}),t);
    if(result.error)throw Error('factor');
    await liveUser(t);await after(t,factor);
   });
  });
  return form;
 }
 async function signOutAndFinish(t,{held=false}={}){
  await liveUser(t);
  const result=await bounded(auth.signOut({scope:'global'}),t);
  owner=null;secret=null;
  if(result.error){
   screen('Tu contraseña se guardó.',
    notice('No pudimos confirmar el cierre de las demás sesiones. Contacta a tu Super Admin para revisar la seguridad de tu cuenta.',true),
    el('div',{class:'recipient-links'},link('Iniciar sesión nuevamente',held?SETUP:PORTAL)));
   return;
  }
  screen(held?'Contraseña guardada. Configura tu autenticador.':'Tu contraseña se guardó.',
   notice(held?'Inicia una sesión nueva con tu contraseña y configura el nuevo autenticador. Tus datos permanecen bloqueados hasta terminar.':'Inicia una sesión nueva con tu contraseña.'),
   el('div',{class:'recipient-links'},link(held?'Configurar mi autenticador':'Ir al portal',held?SETUP:PORTAL)));
 }
 function passwordForm(held){
  const password=input('Nueva contraseña','password','new-password','password');
  const confirm=input('Confirma tu contraseña','password','new-password','confirmation');
  password.field.minLength=12;confirm.field.minLength=12;
  const feedback=notice('Usa al menos 12 caracteres. Tú eliges y conoces tu contraseña.');
  const form=el('form',{},password.wrap,confirm.wrap,feedback,el('button',{type:'submit',text:'Guardar mi contraseña'}));
  form.addEventListener('submit',event=>{
   event.preventDefault();if(busy||!form.reportValidity())return;
   let value=password.field.value,repeat=confirm.field.value;
   password.field.value='';confirm.field.value='';
   if(value.length<12||value!==repeat){feedback.textContent='Las contraseñas deben coincidir y tener al menos 12 caracteres.';return;}
   repeat='';
   void action(async t=>{
    await liveUser(t);
    const change=auth.updateUser({password:value});value='';
    const result=await bounded(change,t);
    if(result.error||result.data?.user?.id!==owner)throw Error('password');
    const finished=await rpc('unara_v1_team_security_recovery_finish',{},t,['not_required','password_completed']);
    if(held){
     if(finished.state!=='password_completed')throw Error('proof');
     // Keep the same live email-recovery SID through TOTP and final proof.
     const user=await liveUser(t);await reviewSetup(t,user);
    }else{
     if(finished.state!=='not_required')throw Error('proof');
     await signOutAndFinish(t);
    }
   });
  });
  screen('Elige tu nueva contraseña.',feedback,form);
 }
 function choosePasswordAuthenticator(verified){
  const choice=el('select',{name:'authenticator',required:'required'});
  choice.append(el('option',{value:'',text:'Selecciona tu autenticador'}));
  verified.forEach((factor,index)=>choice.append(el('option',{value:factor.id,text:factor.friendly_name||'Autenticador '+(index+1)})));
  const form=el('form',{},el('label',{},'Autenticador',choice),el('button',{type:'submit',text:'Continuar'}));
  form.addEventListener('submit',event=>{
   event.preventDefault();if(disposed||busy||!form.reportValidity())return;
   const selected=verified.find(factor=>factor.id===choice.value);if(!selected)return;
   screen('Verifica tu autenticador.',
    notice('Introduce el código actual del autenticador que elegiste antes de cambiar tu contraseña.'),
    verifyCode(selected,async()=>passwordForm(false)));
  });
  screen('Elige tu autenticador.',
   notice('Confirma uno de tus autenticadores verificados. Todos permanecerán vinculados a tu cuenta.'),form);
 }
 async function acceptRecovery(t){
  if(!secret)throw Error('link');
  const credentials=secret;secret=null;
  let result;
  try{result=await bounded(auth.setSession(credentials),t);}
  finally{credentials.access_token='';credentials.refresh_token='';}
  if(result.error||!result.data?.session||!result.data?.user)throw Error('link');
  await liveUser(t);
  // The server verifies live UID/SID and fresh email OTP AMR. URL type is never proof.
  const proof=await rpc('unara_v1_team_security_recovery_prove',{},t,['not_required','email_proven']);
  const held=proof.state==='email_proven',all=await factors(t);
  const verified=all.filter(f=>f.status==='verified');
  if(verified.some(f=>f.factor_type!=='totp')||held&&verified.length>1)throw Error('factor');
  if(!held&&verified.length>1){
   if(all.some(f=>f.factor_type==='totp'&&f.status==='unverified'))throw Error('factors');
   choosePasswordAuthenticator(verified);return;
  }
  if(verified.length){
   screen('Verifica tu autenticador.',
    notice('Introduce el código actual antes de cambiar tu contraseña.'),
    verifyCode(verified[0],async()=>passwordForm(held)));
  }else passwordForm(held);
 }
 function officialMailForm(user){
  let requested=false;
  screen('Verifica tu correo antes de continuar.',
   notice('Para proteger tu cuenta, solicita un enlace nuevo a tu correo oficial. Ábrelo y completa tu contraseña y el nuevo autenticador en esa misma página.'),
   el('p',{class:'recipient-identity',text:user.email}),
   button('Enviar enlace a mi correo',async t=>{
    if(requested)throw Error('already_requested');
    await liveUser(t,user.id);requested=true;
    const result=await bounded(auth.resetPasswordForEmail(user.email,{redirectTo:RECOVER}),t);
    if(result.error)throw Error('mail');
    screen('Revisa tu correo.',
     notice('El servicio aceptó la solicitud. Abre el enlace oficial más reciente; revisa también Spam. Completa la contraseña y el autenticador en la página de ese enlace. Tus datos siguen bloqueados hasta terminar.'),
     el('div',{class:'recipient-links'},link('Configurar autenticador después',SETUP)));
   }));
 }
 async function completeSetup(t,factor){
  await liveUser(t);
  const proof=await rpc('unara_v1_team_security_setup_complete',{p_expected_revision:context.revision,p_factor_id:factor.id},t,['completed']);
  if(!Number.isSafeInteger(proof.revision)||proof.revision<=context.revision)throw Error('proof');
  const signed=await bounded(auth.signOut({scope:'global'}),t);owner=null;context=null;
  screen(signed.error?'Autenticador verificado.':'Tu acceso está configurado.',
   notice(signed.error?'Se completó la configuración; no pudimos confirmar el cierre de otras sesiones. Contacta a tu Super Admin para revisarlo.':'Inicia una sesión nueva con tu contraseña y autenticador.'),
   el('div',{class:'recipient-links'},link('Ir al portal',PORTAL)));
 }
 function qrImage(value){
  if(typeof value!=='string'||value.length>250000)throw Error('qr');
  if(value.startsWith('<svg'))return el('img',{class:'recipient-qr',alt:'Código QR para tu aplicación autenticadora',src:'data:image/svg+xml;charset=utf-8,'+encodeURIComponent(value)});
  if(/^data:image\/svg\+xml(?:;charset=utf-8)?(?:;base64)?,/i.test(value))return el('img',{class:'recipient-qr',alt:'Código QR para tu aplicación autenticadora',src:value});
  throw Error('qr');
 }
 async function reviewSetup(t,user){
  const ctx=await rpc('unara_v1_team_security_setup_context',{},t,['not_required','needs_review','email_required','required']);
  if(!Number.isSafeInteger(ctx.revision)||ctx.revision<0)throw Error('context');context=ctx;
  if(ctx.state==='not_required'){
   screen('No hay un restablecimiento de 2FA pendiente.',notice('Si no terminaste tu alta inicial, inicia sesión en el portal con tu correo invitado y elige Completar mi alta.'),
    el('div',{class:'recipient-links'},link('Ir al portal',PORTAL)));return;
  }
  if(ctx.state==='needs_review'){
   screen('Tu cuenta requiere revisión.',notice('Tu Super Admin debe revisar la acción de seguridad pendiente. Tus datos permanecen bloqueados.',true));return;
  }
  if(ctx.state==='email_required'){officialMailForm(user);return;}
  if(mode!=='recover')throw Error('recovery_session_required');
  const all=await factors(t);
  if(all.length>1||all.some(f=>f.factor_type!=='totp'))throw Error('factors');
  if(all.length===1){
   screen(all[0].status==='verified'?'Verifica tu nuevo autenticador.':'Retoma tu autenticador pendiente.',
    notice('Introduce el código de la aplicación que configuraste. Si no conservas esa configuración, contacta a tu Super Admin. No se creará otro factor automáticamente.'),
    verifyCode(all[0],completeSetup));return;
  }
  screen('Configura tu nuevo autenticador.',
   notice('Necesitarás una aplicación autenticadora. La configuración mantendrá bloqueados tus datos hasta verificar el código.'),
   button('Crear mi autenticador',async next=>{
    await liveUser(next);
    const fresh=await factors(next);if(fresh.length)throw Error('factor_changed');
    const result=await bounded(auth.mfa.enroll({factorType:'totp',friendlyName:'UNARA'}),next);
    await liveUser(next);
    if(result.error||!UUID.test(String(result.data?.id||''))||result.data?.type!=='totp')throw Error('enroll');
    const factor={id:result.data.id},image=qrImage(result.data.totp?.qr_code);
    const shared=result.data.totp?.secret;
    if(typeof shared!=='string'||!/^[A-Z2-7]{16,128}$/.test(shared))throw Error('qr');
    screen('Escanea el código con tu autenticador.',image,
     el('details',{},el('summary',{text:'Ingresar clave manualmente'}),el('code',{class:'recipient-secret',text:shared})),
     notice('Guarda la configuración en tu aplicación y verifica el código. La clave se muestra solo en esta página.'),
     verifyCode(factor,completeSetup));
   }));
 }
 function setupLogin(){
  const email=input('Correo','email','username','email');
  const password=input('Contraseña','password','current-password','password');
  const form=el('form',{},email.wrap,password.wrap,el('button',{type:'submit',text:'Continuar'}));
  form.addEventListener('submit',event=>{
   event.preventDefault();if(busy||!form.reportValidity())return;
   const address=email.field.value.trim();let value=password.field.value;password.field.value='';
   void action(async t=>{
    const login=auth.signInWithPassword({email:address,password:value});value='';
    const result=await bounded(login,t);
    if(result.error||!result.data?.user||!result.data?.session)throw Error('signin');
    const user=await liveUser(t);await reviewSetup(t,user);
   });
  });
  screen('Configura tu autenticador.',notice('Inicia una sesión nueva con tu contraseña para revisar la configuración pendiente.'),form);
 }
 if(mode==='recover'){
  if(secret)screen('Recupera tu contraseña.',notice('Continúa para validar el enlace oficial. El enlace es personal y solo se usará en esta página.'),button('Continuar con mi enlace',acceptRecovery));
  else screen('Este enlace está incompleto o ya no está disponible.',notice('Abre el enlace completo del correo oficial más reciente. Si caducó o ya se utilizó, contacta a tu Super Admin. No se enviará otro correo automáticamente.',true),el('div',{class:'recipient-links'},link('Ir al portal',PORTAL)));
 }else setupLogin();
 return Object.freeze({dispose(){disposed=true;++sequence;secret=null;context=null;owner=null;auth.stopAutoRefresh?.();root.replaceChildren();}});
}
