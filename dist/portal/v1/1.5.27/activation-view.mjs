import {createActivation} from './activation.mjs';
export function mountActivation({root,auth,invitation=null,progress,onComplete,onReady}){
 if(!root?.ownerDocument||typeof root.replaceChildren!=='function'||typeof auth?.getSession!=='function'||typeof onReady!=='function'||typeof onComplete!=='function')throw new TypeError('Falta el entorno de activación.');
 let controller,disposed=false,finishing=false,generation=0;
const node=(tag,text)=>{const n=root.ownerDocument.createElement(tag);if(text!=null)n.textContent=text;return n;};
const button=(text,action)=>{const b=node('button',text);b.type='button';b.addEventListener('click',action);return b;};
function render(state){
 if(disposed)return;
 root.replaceChildren(node('h1','Configura tu acceso'));root.setAttribute('aria-busy',String(state.status==='loading'));
 if(state.user?.email){const p=node('p',state.user.email);p.className='account';root.append(p);}
 if(state.message){const p=node('p',state.message);p.className='message';p.setAttribute('role','status');root.append(p);}
 if(state.status==='loading'){root.append(node('p','Verificando…'));return;}
 if(state.status==='accept'){root.append(node('p','Tu usuario es el correo que recibió la invitación. Al continuar, definirás tu contraseña y configurarás tu autenticador personal. No necesitas registrarte de nuevo. Nadie de UNARA necesita tu contraseña ni tus códigos.'),button('Aceptar y continuar',()=>controller.accept()));return;}
 if(state.status==='password'){
  root.append(node('p','Define una contraseña personal. Se aplican los requisitos de la cuenta.'));
  const form=node('form'),p=node('input'),confirm=node('input');
  for(const input of [p,confirm]){input.type='password';input.required=true;input.autocomplete='new-password';input.maxLength=1024;}
  const label=node('label','Nueva contraseña'),again=node('label','Confirma la contraseña');label.append(p);again.append(confirm);
  const submit=node('button','Guardar contraseña');submit.type='submit';form.append(label,again,submit);
  form.addEventListener('submit',event=>{event.preventDefault();const value=p.value,repeated=confirm.value;p.value='';confirm.value='';void controller.setPassword(value,repeated);});root.append(form,button('Ya guardé mi contraseña',()=>controller.useExistingPassword()));return;
 }
 if(state.status==='confirm_password'){
  root.append(node('p','Confirma tu contraseña personal para iniciar una sesión segura antes de continuar. Esta acción no cambia la contraseña.'));
  const form=node('form'),password=node('input');password.type='password';password.required=true;
  password.autocomplete='current-password';password.maxLength=1024;
  const label=node('label','Tu contraseña');label.append(password);
  const submit=node('button','Confirmar contraseña');submit.type='submit';form.append(label,submit);
  form.addEventListener('submit',event=>{event.preventDefault();const value=password.value;password.value='';void controller.confirmPassword(value);});
  root.append(form,button('Definir una nueva contraseña',()=>controller.chooseNewPassword()));return;
 }
 if(state.status==='needs_enrollment'){root.append(node('p','Conecta tu aplicación autenticadora. El acceso a expedientes requiere confirmar el segundo factor.'),button('Configurar mi autenticador',()=>controller.beginEnrollment()));return;}
 if(['needs_mfa','enrolling','enrollment_pending'].includes(state.status)){
  root.append(node('p',state.status==='enrolling'?'Escanea este QR con tu aplicación autenticadora personal. No lo compartas.':state.status==='enrollment_pending'?'Si ya escaneaste el QR, ingresa el código. Si no lo escaneaste, contacta a UNARA para reanudar la configuración; el QR no se conserva.':'Confirma el código de tu autenticador.'));
  if(state.status==='enrolling'){
   const raw=String(state.qrCode||''),img=node('img');img.className='qr';img.alt='QR para configurar tu autenticador personal';
   if(raw.startsWith('data:image/svg+xml'))img.src=raw;
   else if(raw.trimStart().startsWith('<svg'))img.src='data:image/svg+xml;charset=utf-8,'+encodeURIComponent(raw);
   else{root.append(node('p','No se pudo mostrar el QR. Mantén esta página abierta y contacta a UNARA.'));return;}
   root.append(img);
  }
  const form=node('form'),factor=node('select'),code=node('input');
  if(state.status==='needs_mfa'){const label=node('label','Autenticador');for(const f of state.factors){const o=node('option',f.friendly_name);o.value=f.id;factor.append(o);}label.append(factor);form.append(label);}
  code.type='text';code.required=true;code.inputMode='numeric';code.autocomplete='one-time-code';code.pattern='[0-9]{6}';code.maxLength=6;
  const label=node('label','Código de seis dígitos');label.append(code);const submit=node('button','Confirmar código');submit.type='submit';form.append(label,submit);
  form.addEventListener('submit',event=>{event.preventDefault();const value=code.value;code.value='';void controller.verify(state.status!=='needs_mfa'?state.factorId:factor.value,value);});root.append(form);return;
 }
 if(state.status==='ready'){
  root.append(node('p','Tu contraseña y segundo factor están confirmados. Finaliza el alta para que el administrador pueda habilitar los permisos asignados.'),button('Finalizar alta',()=>finish(state)));return;
 }
 if(state.status==='completed'){
  root.append(node('p',state.completion.accessActive?'Tu alta y tus permisos están confirmados.':'Tu alta terminó. Un administrador debe habilitar tu acceso desde Equipo.'));
  root.append(state.completion.accessActive?button('Entrar al portal',()=>onReady()):button('Comprobar acceso',()=>finish(state)));return;
 }
 if(['invalid_link','expired_link','signedout'].includes(state.status)){
  const resume=node('a','Configura tu acceso');resume.href='./activate.html';root.append(resume,node('p','La configuración se puede reanudar si tu sesión sigue vigente en este navegador. Para iniciar sesión después del alta, usa tu correo y contraseña.'));
 }
 const back=node('a','Volver al acceso');back.href='./index.html';root.append(back);
}

async function finish(prior){
 if(disposed||finishing)return;finishing=true;const ticket=++generation;
 render({status:'loading',user:prior.user,message:'Confirmando el alta y los permisos…'});
 try{const completion=await onComplete(prior.user?.id);if(!disposed&&ticket===generation)render({status:'completed',user:prior.user,completion});}
 catch{if(!disposed&&ticket===generation)render({...prior,message:'No se pudo confirmar el alta. Vuelve a intentarlo o contacta al administrador. No se habilitarán permisos automáticamente.'});}
 finally{finishing=false;}
}
 controller=createActivation(auth,state=>{++generation;render(state);},{progress});
 const ready=controller.start(invitation);
 return Object.freeze({ready,dispose(){if(disposed)return;disposed=true;++generation;controller.dispose();root.replaceChildren();}});
}
