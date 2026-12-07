// Own-account presentation only. All factor ownership and mutation checks belong to the controller.
// Passwords, proof codes and enrollment secrets are never written to drafts or storage here.
const object=value=>value!==null&&typeof value==='object'&&!Array.isArray(value);
const text=value=>typeof value==='string'&&!/[\u0000-\u001f\u007f]/.test(value)?value.trim():'';
const rows=value=>Array.isArray(value)?value:[];
function safeQrSource(value,document){
 if(typeof value!=='string'||!value||value.length>220000)return null;
 if(/^data:image\/png;base64,[A-Za-z0-9+/=\r\n]+$/.test(value))return value;
 try{
  let raw=value;
  if(/^data:image\/svg\+xml/i.test(raw)){
   const comma=raw.indexOf(','),type=raw.slice(0,comma).toLowerCase();
   if(comma<0||!['data:image/svg+xml','data:image/svg+xml;utf8','data:image/svg+xml;utf-8','data:image/svg+xml;charset=utf-8'].includes(type))return null;
   raw=decodeURIComponent(raw.slice(comma+1));
  }
  if(!/^\s*<svg[\s>]/i.test(raw)||raw.length>180000)return null;
  const Parser=document.defaultView?.DOMParser,Serializer=document.defaultView?.XMLSerializer;
  if(typeof Parser!=='function'||typeof Serializer!=='function')return null;
  const parsed=new Parser().parseFromString(raw,'image/svg+xml'),svg=parsed.documentElement;
  if(parsed.doctype||parsed.querySelector('parsererror')||svg.localName!=='svg'||svg.namespaceURI!=='http://www.w3.org/2000/svg')return null;
  const allowed=new Set(['svg','g','path','rect','title','desc']);
  for(const node of [svg,...svg.querySelectorAll('*')]){
   if(!allowed.has(node.localName))return null;
   for(const attribute of node.attributes){
    const name=attribute.name.toLowerCase(),content=attribute.value;
    if(name.startsWith('on')||['href','xlink:href','src','style'].includes(name)||/url\s*\(|javascript:|data:/i.test(content)||name!=='xmlns'&&/https?:/i.test(content))return null;
   }
  }
  const walker=parsed.createTreeWalker(svg,document.defaultView.NodeFilter.SHOW_ALL);
  while(walker.nextNode())if(![1,3,8].includes(walker.currentNode.nodeType))return null;
  return 'data:image/svg+xml;charset=utf-8,'+encodeURIComponent(new Serializer().serializeToString(svg));
 }catch{return null;}
}
export function renderSelfSecurity({
 document,snapshot=null,status='idle',busy=false,blocked=false,message='',error=false,
 enrollment=null,passwordState={},pendingResolution=null,onRefresh,onClose,onChangePassword,onRequestNonce,onBeginEnrollment,onVerifyEnrollment,onCancelEnrollment,onResolvePending
}={}){
 if(!document?.createElement)throw new TypeError('Falta el documento de Seguridad.');
 const el=(tag,props={},...children)=>{
  const node=document.createElement(tag);
  for(const[key,value]of Object.entries(props)){
   if(key==='text')node.textContent=value;
   else if(key==='class')node.className=value;
   else if(['disabled','hidden','required'].includes(key))node[key]=value===true;
   else if(value!==undefined&&value!==null)node.setAttribute(key,String(value));
  }
  for(const child of children.flat(Infinity))if(child!=null)node.append(typeof child==='string'?document.createTextNode(child):child);
  return node;
 };
 const ready=status==='ready'&&object(snapshot)&&Boolean(text(snapshot.ownerId));
 const factors=ready?rows(snapshot.factors).filter(f=>object(f)&&text(f.id)&&['verified','unverified'].includes(f.status)):[];
 const byId=new Map(factors.map(f=>[f.id,f]));
 const verified=ready?rows(snapshot.verified).filter(f=>object(f)&&text(f.id)&&byId.get(f.id)?.status==='verified'):[];
 const proofIds=new Set(verified.map(f=>f.id)),own=object(enrollment)?enrollment:null;
 const factorId=text(own?.factorId),newFactor=factorId?byId.get(factorId):null,alreadyVerified=newFactor?.status==='verified';
 const pendingEnrollment=Boolean(factorId)&&!alreadyVerified;
 const locked=busy||blocked||!ready;
 const password=object(passwordState)?passwordState:{},requiresNonce=password.requiresNonce===true,requiresCurrentPassword=password.requiresCurrentPassword===true;
 let newWriteStarted=false,verifyStarted=false,nonceStarted=false,cancelStarted=false,resolutionStarted=false;
 const root=el('section',{class:'unara-settings-panel ss-security','aria-label':'Seguridad personal','aria-busy':String(busy||status==='loading')});
 const button=(label,key,callback,disabled=false,primary=false)=>{
  const node=el('button',{type:'button',class:primary?'sp-primary':'sp-secondary',text:label,disabled:disabled||typeof callback!=='function','data-settings-action':key});
  node.addEventListener('click',()=>{if(!node.disabled&&typeof callback==='function')callback();});return node;
 };
 const header=el('div',{class:'ss-heading'},el('div',{},el('h1',{text:'Seguridad',tabindex:'-1'}),el('p',{class:'sp-help',text:ready?text(snapshot.email)||'Correo no disponible':'Consulta la seguridad de tu cuenta.'})));
 if(typeof onClose==='function')header.append(button('Volver al portal','self-security-close',onClose,busy));root.append(header);
 const summary=el('div',{class:'ss-summary'},button(status==='loading'?'Actualizando…':'Actualizar','self-security-refresh',onRefresh,busy||status==='loading'));
 if(ready&&text(snapshot.sessionExpiresAt)&&Number.isFinite(Date.parse(snapshot.sessionExpiresAt))){
  const formatted=new Intl.DateTimeFormat('es-MX',{dateStyle:'medium',timeStyle:'short',timeZone:'America/Mexico_City'}).format(new Date(snapshot.sessionExpiresAt));
  summary.prepend(el('p',{class:'sp-help'},'Plazo de esta sesión: ',el('time',{datetime:snapshot.sessionExpiresAt,text:formatted})));
 }
 root.append(summary);
 if(text(message))root.append(el('p',{class:'sp-status'+(error?' is-error':''),role:error?'alert':'status',text:text(message)}));
 if(blocked)root.append(el('p',{class:'sp-status',role:'status',text:'Hay una operación pendiente de confirmar. Actualiza para consultar su estado antes de iniciar otro cambio.'}));
 const resolution=object(pendingResolution)&&['nonce','password'].includes(pendingResolution.kind)?pendingResolution:null;
 if(resolution){
  const kind=resolution.kind,canResolve=ready&&!busy&&resolution.canResolve===true&&typeof onResolvePending==='function';
  const panel=el('section',{class:'sp-card ss-card ss-resolution','aria-label':'Revisar referencia pendiente'});
  panel.append(el('h2',{text:kind==='nonce'?'Código de correo pendiente':'Cambio de contraseña sin confirmar'}));
  if(kind==='nonce')panel.append(el('p',{class:'sp-help',text:'Si ya recibiste el código, puedes continuar con él. Esta acción no reenvía ningún correo.'}));
  else panel.append(el('p',{class:'sp-help',text:canResolve
   ?'Puedes descartar la referencia después de revisar tu acceso. Esto no confirma el cambio anterior de contraseña ni repite aquella solicitud.'
   :'Cierra sesión e inicia nuevamente con tu contraseña y un autenticador para revisar tu acceso antes de descartar esta referencia.'}));
  const confirmation=el('div',{class:'ss-nonce',role:'group','aria-label':'Confirmar resolución de la referencia pendiente',hidden:true}),resolutionFeedback=el('p',{class:'ss-feedback',role:'alert',hidden:true});
  confirmation.append(el('strong',{text:kind==='nonce'?'¿Continuar con el código que ya recibiste?':'¿Descartar la referencia pendiente?'}),
   el('p',{class:'sp-help',text:kind==='nonce'
    ?'Continuar permite ingresar el código que ya recibiste. No se enviará otro correo.'
    :'Esta acción sólo descarta la referencia pendiente. No confirma el cambio anterior de contraseña ni repite aquella solicitud.'}));
  const confirmResolution=button(kind==='nonce'?'Confirmar, continuar sin reenviar':'Confirmar, descartar referencia','self-security-resolve-confirm-'+kind,()=>{
   if(!canResolve||resolutionStarted)return;
   resolutionStarted=true;
   for(const node of panel.querySelectorAll('[data-self-security-resolution]'))node.disabled=true;
   try{const result=onResolvePending({kind});if(result&&typeof result.catch==='function')result.catch(()=>{resolutionFeedback.textContent='No se pudo actualizar la referencia. Actualiza la configuración antes de continuar.';resolutionFeedback.hidden=false;});}
   catch{resolutionFeedback.textContent='No se pudo actualizar la referencia. Actualiza la configuración antes de continuar.';resolutionFeedback.hidden=false;}
  },!canResolve);
  confirmResolution.setAttribute('data-self-security-resolution','true');
  const keep=button('Volver','self-security-resolve-keep-'+kind,()=>{if(!resolutionStarted)confirmation.hidden=true;},busy);keep.setAttribute('data-self-security-resolution','true');
  confirmation.append(el('div',{class:'ss-fields'},confirmResolution,keep));
  const open=button(kind==='nonce'?'Ya recibí el código, continuar':'He revisado mi acceso, descartar referencia','self-security-resolve-open-'+kind,()=>{if(canResolve&&!resolutionStarted)confirmation.hidden=false;},!canResolve);
  open.setAttribute('data-self-security-resolution','true');
  panel.append(open,confirmation,resolutionFeedback);root.append(panel);
 }
 const name=(factor,index)=>text(factor.friendlyName)||'Autenticador '+(index+1);
 const codeField=(label,key)=>{
  const input=el('input',{type:'text',inputmode:'numeric',autocomplete:'one-time-code',maxlength:'6',pattern:'[0-9]{6}','aria-label':label,'data-settings-field':key});
  return {input,wrap:el('label',{class:'sp-field'},el('span',{text:label}),input)};
 };
 const proofFields=(scope,disabled)=>{
  const select=el('select',{'aria-label':'Autenticador existente','data-settings-field':scope+'-proof-factor',disabled});
  select.append(el('option',{value:'',text:'Selecciona un autenticador'}),...verified.map((factor,index)=>el('option',{value:factor.id,text:name(factor,index)})));
  const proof=codeField('Código del autenticador existente',scope+'-proof-code');proof.input.disabled=disabled;
  select.setAttribute('data-self-security-write','true');proof.input.setAttribute('data-self-security-write','true');
  return {select,code:proof.input,node:el('div',{class:'ss-proof'},el('label',{class:'sp-field'},el('span',{text:'Verifica un autenticador existente'}),select),proof.wrap)};
 };
 const feedback=()=>el('p',{class:'ss-feedback',role:'alert',hidden:true});
 const report=(node,value)=>{node.textContent=value;node.hidden=false;};
 const invoke=(callback,payload,kind,notice)=>{
  if(typeof callback!=='function')return;
  if(kind==='verify'){
   if(verifyStarted)return;verifyStarted=true;
   for(const node of root.querySelectorAll('[data-self-security-verify]'))node.disabled=true;
  }else{
   if(newWriteStarted)return;newWriteStarted=true;
   for(const node of root.querySelectorAll('[data-self-security-write]'))node.disabled=true;
  }
  try{
   const result=callback(payload);
   if(result&&typeof result.catch==='function')result.catch(()=>report(notice,'No se pudo confirmar el resultado. Actualiza la configuración antes de repetir la acción.'));
  }catch{report(notice,'No se pudo confirmar el resultado. Actualiza la configuración antes de repetir la acción.');}
 };
 const cards=el('div',{class:'ss-cards'}),passwordCard=el('section',{class:'sp-card ss-card','aria-label':'Cambiar mi contraseña'});
 passwordCard.append(el('h2',{text:'Contraseña'}),el('p',{class:'sp-help',text:'Elige una nueva contraseña y confirma el cambio con uno de tus autenticadores.'}));
 const passwordForm=el('form',{class:'ss-form'});passwordForm.noValidate=true;
 const next=el('input',{type:'password',autocomplete:'new-password',maxlength:'1024','aria-label':'Nueva contraseña','data-settings-field':'self-password-new',disabled:locked,'data-self-security-write':'true'});
 const confirm=el('input',{type:'password',autocomplete:'new-password',maxlength:'1024','aria-label':'Confirmar nueva contraseña','data-settings-field':'self-password-confirm',disabled:locked,'data-self-security-write':'true'});
 const passwordProof=proofFields('self-password',locked||verified.length===0),passwordFeedback=feedback();
 passwordForm.append(el('div',{class:'ss-fields'},el('label',{class:'sp-field'},el('span',{text:'Nueva contraseña'}),next),el('label',{class:'sp-field'},el('span',{text:'Confirmar nueva contraseña'}),confirm)),passwordProof.node);
 let currentPasswordInput=null;
 if(requiresCurrentPassword){
  currentPasswordInput=el('input',{type:'password',autocomplete:'current-password',maxlength:'1024','aria-label':'Contraseña actual','data-settings-field':'self-password-current',disabled:locked,'data-self-security-write':'true'});
  passwordForm.prepend(el('label',{class:'sp-field'},el('span',{text:'Contraseña actual'}),currentPasswordInput));
 }
 let nonce=null;
 if(requiresNonce){
  nonce=el('input',{type:'text',inputmode:'numeric',autocomplete:'one-time-code',maxlength:'128','aria-label':'Código de confirmación del correo','data-settings-field':'self-password-nonce',disabled:locked,'data-self-security-write':'true'});
  const request=button('Enviar código a mi correo','self-password-request-nonce',()=>{
   if(locked||nonceStarted||newWriteStarted||snapshot?.canRequestNonce!==true||typeof onRequestNonce!=='function')return;
   nonceStarted=true;newWriteStarted=true;for(const node of root.querySelectorAll('[data-self-security-write]'))node.disabled=true;
   try{const result=onRequestNonce();if(result&&typeof result.catch==='function')result.catch(()=>report(passwordFeedback,'No se pudo confirmar el envío del código. Actualiza antes de solicitar otro.'));}catch{report(passwordFeedback,'No se pudo confirmar el envío del código. Actualiza antes de solicitar otro.');}
  },locked||snapshot?.canRequestNonce!==true||typeof onRequestNonce!=='function');
  request.setAttribute('data-self-security-write','true');
  passwordForm.append(el('div',{class:'ss-nonce'},el('p',{class:'sp-help',text:'Confirma también el código enviado a tu correo para continuar.'}),request,el('label',{class:'sp-field'},el('span',{text:'Código del correo'}),nonce)));
 }
 const change=el('button',{type:'submit',class:'sp-primary',text:'Cambiar contraseña',disabled:locked||verified.length===0||typeof onChangePassword!=='function','data-settings-action':'self-password-submit','data-self-security-write':'true'});
 passwordForm.append(change,passwordFeedback);
 passwordForm.addEventListener('submit',event=>{
  event.preventDefault();
  const values={password:next.value,confirmation:confirm.value,proofFactorId:passwordProof.select.value,proofCode:passwordProof.code.value.trim(),...(requiresCurrentPassword?{currentPassword:currentPasswordInput?.value||''}:{}),...(requiresNonce?{nonceCode:nonce?.value.trim()||''}:{})};
  next.value='';confirm.value='';passwordProof.code.value='';if(currentPasswordInput)currentPasswordInput.value='';if(nonce)nonce.value='';
  if(locked||newWriteStarted||change.disabled||typeof onChangePassword!=='function')return;
  if(!values.password||values.password.length>1024||values.password!==values.confirmation){report(passwordFeedback,'Escribe y confirma la misma nueva contraseña.');return;}
  if(requiresCurrentPassword&&(!values.currentPassword||values.currentPassword.length>1024)){report(passwordFeedback,'Introduce tu contraseña actual para continuar.');return;}
  if(!proofIds.has(values.proofFactorId)||!/^\d{6}$/.test(values.proofCode)){report(passwordFeedback,'Selecciona un autenticador existente e introduce su código de seis dígitos.');return;}
  if(requiresNonce&&!values.nonceCode){report(passwordFeedback,'Introduce el código de confirmación de tu correo.');return;}
  invoke(onChangePassword,values,'write',passwordFeedback);
 });
 if(text(password.message))passwordCard.append(el('p',{class:'sp-status',role:password.error?'alert':'status',text:text(password.message)}));
 if(!verified.length&&ready)passwordCard.append(el('p',{class:'sp-help',text:'Se necesita un autenticador verificado para confirmar este cambio.'}));
 passwordCard.append(passwordForm);cards.append(passwordCard);
 const authenticators=el('section',{class:'sp-card ss-card','aria-label':'Mis autenticadores'});
 authenticators.append(el('h2',{text:'Autenticadores'}),el('p',{class:'sp-help',text:'Puedes agregar otro autenticador y conservar los que ya tienes.'}));
 const list=el('ul',{class:'ss-factor-list'});
 for(const[index,factor]of factors.entries()){
  const row=el('li',{},el('div',{},el('strong',{text:name(factor,index)}),el('span',{class:'ss-factor-status'+(factor.status==='verified'?' is-verified':''),text:factor.status==='verified'?'Verificado':'Pendiente'})));
  if(text(factor.createdAt)&&Number.isFinite(Date.parse(factor.createdAt)))row.firstElementChild.append(el('small',{text:new Intl.DateTimeFormat('es-MX',{dateStyle:'medium',timeZone:'America/Mexico_City'}).format(new Date(factor.createdAt))}));
  list.append(row);
 }
 authenticators.append(factors.length?list:el('p',{class:'sp-help',text:ready?'No se encontraron autenticadores en esta consulta.':'Actualiza para consultar tus autenticadores.'}));
 authenticators.append(el('p',{class:'sp-help ss-session-note',text:'Al confirmar el nuevo autenticador se cierran otras sesiones. Esta sesión conserva su plazo actual.'}));
 if(verified.length>1)authenticators.append(el('p',{class:'sp-help',text:'El restablecimiento por Admin de una cuenta con varios autenticadores requiere revisión.'}));
 if(alreadyVerified){
  authenticators.append(el('p',{class:'sp-status',role:'status',text:'El nuevo autenticador está verificado.'}));
 }else if(pendingEnrollment){
  const panel=el('section',{class:'ss-enrollment','aria-label':'Verificar nuevo autenticador'},el('h3',{text:text(own.friendlyName)||'Nuevo autenticador'}));
  const qr=safeQrSource(own.qrCode,document),secret=typeof own.manualSecret==='string'&&/^[A-Z2-7=]{16,256}$/.test(own.manualSecret)?own.manualSecret:null;
  if(qr){panel.append(el('p',{class:'sp-help',text:'Escanea el código con el nuevo autenticador y verifica su código.'}),el('img',{class:'ss-qr',src:qr,alt:'Código QR para configurar el nuevo autenticador',width:'220',height:'220',referrerpolicy:'no-referrer'}));}
  else panel.append(el('p',{class:'sp-help',text:'Este autenticador ya se creó y está pendiente. Si lo escaneaste, introduce su código. Si no, contacta a tu administrador.'}));
  if(secret)panel.append(el('details',{class:'ss-manual-secret'},el('summary',{text:'Ingresar clave manualmente'}),el('code',{text:secret})));
  const verifyForm=el('form',{class:'ss-form'});verifyForm.noValidate=true;
  const code=codeField('Código del nuevo autenticador','self-totp-new-code'),verifyFeedback=feedback();
  const canVerify=!busy&&ready&&own.canVerify===true&&typeof onVerifyEnrollment==='function';
  code.input.disabled=!canVerify;code.input.setAttribute('data-self-security-verify','true');
  const verify=el('button',{type:'submit',class:'sp-primary',text:'Verificar nuevo autenticador',disabled:!canVerify,'data-settings-action':'self-totp-verify','data-self-security-verify':'true'});
  verifyForm.append(code.wrap,verify,verifyFeedback);
  verifyForm.addEventListener('submit',event=>{
   event.preventDefault();const value=code.input.value.trim();code.input.value='';
   if(!canVerify||verifyStarted||verify.disabled)return;
   if(!/^\d{6}$/.test(value)){report(verifyFeedback,'Introduce el código de seis dígitos del nuevo autenticador.');return;}
   invoke(onVerifyEnrollment,{factorId,code:value},'verify',verifyFeedback);
  });panel.append(verifyForm);
  const canCancel=!busy&&ready&&own.canCancel===true&&newFactor?.status==='unverified'&&typeof onCancelEnrollment==='function';
  if(typeof onCancelEnrollment==='function'){
   const cancelFeedback=feedback(),confirmation=el('div',{class:'ss-nonce ss-cancel-confirm',role:'group','aria-label':'Confirmar cancelación del nuevo autenticador',hidden:true});
   confirmation.append(el('strong',{text:'¿Cancelar '+(text(own.friendlyName)||'este nuevo autenticador')+'?'}),
    el('p',{class:'sp-help',text:'Se cancelará este nuevo autenticador y se borrarán el código QR y la clave de esta configuración pendiente. Se conservan los autenticadores que ya tenías antes de esta configuración.'}));
   const confirmCancel=button('Confirmar cancelación','self-totp-cancel-confirm',()=>{
    if(!canCancel||cancelStarted)return;
    cancelStarted=true;verifyStarted=true;newWriteStarted=true;
    for(const node of root.querySelectorAll('[data-self-security-cancel],[data-self-security-verify],[data-self-security-write]'))node.disabled=true;
    code.input.value='';
    for(const image of panel.querySelectorAll('img.ss-qr')){image.removeAttribute('src');image.remove();}
    for(const secretNode of panel.querySelectorAll('.ss-manual-secret')){secretNode.textContent='';secretNode.remove();}
    try{const result=onCancelEnrollment({factorId});if(result&&typeof result.catch==='function')result.catch(()=>report(cancelFeedback,'No se pudo confirmar la cancelación. Actualiza para consultar el estado antes de volver a intentarlo.'));}
    catch{report(cancelFeedback,'No se pudo confirmar la cancelación. Actualiza para consultar el estado antes de volver a intentarlo.');}
   },!canCancel);
   confirmCancel.setAttribute('data-self-security-cancel','true');
   const keep=button('Conservar configuración','self-totp-cancel-keep',()=>{if(!cancelStarted)confirmation.hidden=true;},busy);
   keep.setAttribute('data-self-security-cancel','true');
   confirmation.append(el('div',{class:'ss-fields'},confirmCancel,keep));
   const openCancel=button('Cancelar este nuevo autenticador','self-totp-cancel-open',()=>{if(canCancel&&!cancelStarted)confirmation.hidden=false;},!canCancel);
   openCancel.setAttribute('data-self-security-cancel','true');
   panel.append(openCancel,confirmation,cancelFeedback);
  }
  authenticators.append(panel);
 }else{
  const add=el('form',{class:'ss-form ss-add-form'});add.noValidate=true;
  add.append(el('h3',{text:'Agregar otro autenticador'}));
  const friendly=el('input',{type:'text',maxlength:'80',autocomplete:'off',placeholder:'Por ejemplo, teléfono de respaldo','aria-label':'Nombre del nuevo autenticador','data-settings-field':'self-totp-name',disabled:locked||verified.length===0,'data-self-security-write':'true'});
  const proof=proofFields('self-totp-add',locked||verified.length===0),addFeedback=feedback();
  const begin=el('button',{type:'submit',class:'sp-primary',text:'Crear nuevo autenticador',disabled:locked||verified.length===0||typeof onBeginEnrollment!=='function','data-settings-action':'self-totp-begin','data-self-security-write':'true'});
  add.append(el('label',{class:'sp-field'},el('span',{text:'Nombre del nuevo autenticador'}),friendly),proof.node,begin,addFeedback);
  add.addEventListener('submit',event=>{
   event.preventDefault();const values={friendlyName:friendly.value.trim(),proofFactorId:proof.select.value,proofCode:proof.code.value.trim()};proof.code.value='';
   if(locked||newWriteStarted||begin.disabled||typeof onBeginEnrollment!=='function')return;
   if(!values.friendlyName||values.friendlyName.length>80||/[\u0000-\u001f\u007f]/.test(values.friendlyName)){report(addFeedback,'Escribe un nombre para identificar el nuevo autenticador.');return;}
   if(!proofIds.has(values.proofFactorId)||!/^\d{6}$/.test(values.proofCode)){report(addFeedback,'Selecciona un autenticador existente e introduce su código de seis dígitos.');return;}
   invoke(onBeginEnrollment,values,'write',addFeedback);
  });authenticators.append(add);
 }
 cards.append(authenticators);root.append(cards);return root;
}
