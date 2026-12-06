// Presentation only: all account states and access decisions come from server DTOs.
const ROLES=[['overview','Overview · Solo lectura · Todas las empresas'],['admin','Admin · acceso global']];
const LABELS={pending:'Pendiente',invited:'Invitado',active:'Activo',error:'Error · revisar',expired:'Caducado'};
const object=v=>v!==null&&typeof v==='object'&&!Array.isArray(v);
const mail=v=>typeof v==='string'?v.trim().toLowerCase():'';
const roleName=v=>v==='admin'?'Admin':v==='overview'?'Overview':'Sin acceso';
function explanation(row){
 if(row.account_status==='blocked')return 'La cuenta está bloqueada.';
 if(row.account_status==='client')return 'La cuenta tiene acceso de cliente. Requiere revisión.';
 if(row.state==='expired')return 'El enlace venció. No se envía otro automáticamente.';
 if(row.state==='error')return 'Revisa el resultado de la invitación antes de continuar.';
 if(row.steps?.completion_recorded)return row.access?.active?'Acceso habilitado.':'Alta terminada; falta habilitar el permiso.';
 if(row.steps?.email_confirmed)return 'La persona debe terminar su contraseña y autenticador.';
 return row.state==='invited'?'Esperando que la persona acepte su invitación.':'El alta está preparada; aún no se confirma una invitación.';
}
export function renderTeamActivationPanel({
 document,status='idle',rows=[],busy=false,writeBlocked=false,message='',currentUserId=null,drafts={},allowPrepare=true,
 onDraft,onSetIntent,onApply,onReload
}={}){
 if(!document?.createElement)throw new TypeError('Falta el documento de altas.');
 const el=(tag,props={},...children)=>{
  const n=document.createElement(tag);
  for(const[k,v]of Object.entries(props)){if(k==='text')n.textContent=v;else if(k==='class')n.className=v;else if(k==='disabled'||k==='hidden'||k==='open')n[k]=v===true;else if(v!==null&&v!==undefined)n.setAttribute(k,String(v));}
  for(const child of children.flat())if(child!==null&&child!==undefined)n.append(typeof child==='string'?document.createTextNode(child):child);
  return n;
 };
 const button=(text,action,{primary=false,disabled=false,link=false,actionKey=null}={})=>{
  const n=el('button',{type:'button',class:primary?'sp-primary':link?'ta-link':'sp-secondary',text,disabled});
  if(actionKey)n.setAttribute('data-settings-action',actionKey);
  if(typeof action==='function')n.addEventListener('click',action);else n.disabled=true;return n;
 };
 const ready=status==='ready',disabled=busy||writeBlocked||!ready;
 const stateDraft=object(drafts)?drafts:{},rowDrafts=object(stateDraft.rows)?{...stateDraft.rows}:{};
 let submitted=false;
 const safeCall=(fn,input,control)=>{
  if(submitted||disabled||typeof fn!=='function')return;
  submitted=true;if(control)control.disabled=true;
  try{const result=fn(input);if(result&&typeof result.catch==='function')result.catch(()=>{});}catch{submitted=false;if(control)control.disabled=false;}
 };
 const root=el('section',{class:'sp-card ta-panel','aria-label':'Altas y permisos','aria-busy':String(busy||status==='loading')});
 const heading=el('div',{class:'ta-heading'},el('div',{},el('h2',{text:'Altas y permisos'}),el('p',{class:'sp-help',text:'Prepara el permiso y habilítalo cuando la persona termine su alta.'})));
 heading.append(button(status==='loading'?'Actualizando…':'Actualizar',()=>onReload?.(),{disabled:busy||status==='loading',actionKey:'activation-reload'}));root.append(heading);
 if(message)root.append(el('p',{class:'sp-status',role:'status',text:message}));
 if(writeBlocked)root.append(el('p',{class:'sp-status is-error',role:'alert',text:'Actualiza las altas para confirmar el resultado anterior antes de guardar otra vez.'}));
 if(status==='error')root.append(el('p',{class:'sp-status is-error',role:'alert',text:'No se pudo consultar el estado. Actualiza antes de modificar permisos.'}));
 else if(!ready)root.append(el('p',{class:'sp-help',role:'status',text:status==='loading'?'Consultando altas…':'Las altas todavía no están disponibles.'}));
 function roleSelect(value,label,blocked){
  const n=el('select',{'aria-label':label,disabled:blocked},ROLES.map(([key,text])=>el('option',{value:key,text})));n.value=value;return n;
 }
 let remembered={...stateDraft};
 const remember=extra=>{remembered={...remembered,rows:structuredClone(rowDrafts),...extra};onDraft?.(remembered);};
 function rowView(row){
  let prior=object(rowDrafts[row.email])?rowDrafts[row.email]:null;const expected=row.intent?.revision??0;
  let stale=prior!==null&&prior.expectedRevision!==expected;
  const blocked=disabled||row.user_id===currentUserId||['blocked','client'].includes(row.account_status)||row.intent?.state==='applied'||row.access?.active===true;
  const selected=prior?.role??row.intent?.role??row.access?.role??'overview';
  const select=roleSelect(selected,'Permiso al terminar de '+row.email,blocked||typeof onSetIntent!=='function');
  select.setAttribute('data-settings-field','activation-role-'+row.email);
  const account=el('div',{class:'ta-account'},el('strong',{text:row.display_name||row.email}),row.display_name?el('small',{text:row.email}):null);
  const state=el('div',{class:'ta-state'},el('span',{class:'ta-badge ta-'+row.state,text:LABELS[row.state]||'Estado por confirmar'}),el('small',{text:explanation(row)}));
  if(row.invitation?.expiry_verified&&row.invitation.expires_at){
   const time=el('time',{datetime:row.invitation.expires_at,text:new Date(row.invitation.expires_at).toLocaleString('es-MX',{dateStyle:'short',timeStyle:'short'})});
   state.append(el('small',{},'Vigencia: ',time));
  }
  const steps=el('div',{class:'ta-steps'},[['email_confirmed','Correo'],['password_ready','Contraseña'],['mfa_ready','MFA'],['completion_recorded','Alta finalizada']].map(([key,label])=>el('span',{class:'ta-step'+(row.steps?.[key]?' is-done':''),'aria-label':label+': '+(row.steps?.[key]?'completado':'pendiente'),text:(row.steps?.[key]?'✓ ':'· ')+label})));
  const effective=el('div',{class:'ta-effective'},el('strong',{text:row.access?.active?roleName(row.access.role):'Sin acceso activo'}),row.access?.active?el('small',{text:row.access.role==='overview'?'Consulta avances de servicios en proyectos activos. Sin edición ni acceso a información confidencial.':'Acceso global y administración.'}):null);
  const save=button('Guardar permiso',()=>safeCall(onSetIntent,{email:row.email,role:select.value,approved:true,expectedRevision:expected},save),{disabled:true});
  const apply=button('Habilitar acceso',()=>safeCall(onApply,{email:row.email,expectedRevision:expected},apply),{primary:true,disabled:true});
  const cancel=button('Cancelar permiso pendiente',()=>safeCall(onSetIntent,{email:row.email,role:row.intent?.role,approved:false,expectedRevision:expected},cancel),{link:true,disabled:blocked||row.intent?.state!=='approved'||typeof onSetIntent!=='function'});
  save.setAttribute('data-settings-action','activation-save-'+row.email);apply.setAttribute('data-settings-action','activation-apply-'+row.email);cancel.setAttribute('data-settings-action','activation-cancel-'+row.email);
  const warning=el('small',{class:'ta-stale',hidden:!stale,text:'La revisión cambió. Descarta esta selección.'});
  const discard=button('Descartar selección',()=>{delete rowDrafts[row.email];prior=null;stale=false;select.value=row.intent?.role??row.access?.role??'overview';warning.hidden=true;remember();update();},{link:true,disabled:blocked||!prior});
  discard.setAttribute('data-settings-action','activation-discard-'+row.email);
  function update(isStale=stale){
   const dirty=select.value!==(row.intent?.role??row.access?.role??'overview');
   save.disabled=blocked||isStale||submitted||typeof onSetIntent!=='function'||!ROLES.some(([key])=>key===select.value)||!dirty&&row.intent?.state==='approved';
   apply.disabled=blocked||isStale||submitted||typeof onApply!=='function'||row.intent?.state!=='approved'||select.value!==row.intent.role||row.access?.active===true||!['email_confirmed','password_ready','mfa_ready','completion_recorded'].every(key=>row.steps?.[key]===true);
   discard.disabled=blocked||!object(rowDrafts[row.email]);
  }
  select.addEventListener('change',()=>{if(blocked)return;rowDrafts[row.email]={role:select.value,expectedRevision:prior?.expectedRevision??expected};remember();update();});
  update();
  const actions=row.intent?.state==='applied'||row.access?.active===true?el('small',{class:'sp-help',text:'Administra los cambios de acceso en Cuentas del equipo.'}):el('div',{class:'ta-actions'},save,apply,warning,discard,row.intent?.state==='approved'?cancel:null);
  return el('tr',{},el('td',{},account),el('td',{},state),el('td',{},steps),el('td',{},effective),el('td',{},select),el('td',{},actions));
 }
 if(ready&&Array.isArray(rows)&&rows.length){
  const table=el('table',{class:'sp-table ta-table'},el('thead',{},el('tr',{},['Cuenta','Alta','Preparación','Acceso actual','Permiso al terminar','Acciones'].map(text=>el('th',{scope:'col',text})))),el('tbody',{},rows.map(rowView)));
  root.append(el('div',{class:'sp-table-wrap',tabIndex:0,role:'region','aria-label':'Altas y permisos; desplazamiento horizontal'},table));
 }else if(ready)root.append(el('p',{class:'sp-empty',text:'Todavía no hay altas preparadas o invitaciones del equipo.'}));
 if(allowPrepare&&typeof onSetIntent==='function'){
  let prepareOpen=stateDraft.prepareOpen===true;
  const details=el('details',{class:'ta-prepare',open:prepareOpen}),summary=el('summary',{text:'Preparar alta','data-settings-action':'activation-prepare-open'});
  const form=el('form',{class:'ta-prepare-form'});
  const input=el('input',{type:'email',required:'',maxlength:254,autocomplete:'email','aria-label':'Correo de la persona',value:typeof stateDraft.prepareEmail==='string'?stateDraft.prepareEmail:'',placeholder:'nombre@empresa.com',disabled});
  const select=roleSelect(ROLES.some(([r])=>r===stateDraft.prepareRole)?stateDraft.prepareRole:'overview','Permiso al terminar el alta',disabled);
  input.setAttribute('data-settings-field','activation-prepare-email');select.setAttribute('data-settings-field','activation-prepare-role');
  const submit=el('button',{type:'submit',class:'sp-primary',text:'Guardar permiso',disabled,'data-settings-action':'activation-prepare-save'});
  const feedback=el('p',{class:'sp-feedback',role:'alert',hidden:true});
  const rememberPrepare=()=>remember({prepareOpen:details.open,prepareEmail:input.value,prepareRole:select.value});
  input.addEventListener('input',rememberPrepare);select.addEventListener('change',rememberPrepare);details.addEventListener('toggle',()=>{if(prepareOpen===details.open)return;prepareOpen=details.open;rememberPrepare();});
  form.append(el('label',{class:'sp-field'},el('span',{text:'Correo'}),input),el('label',{class:'sp-field'},el('span',{text:'Permiso al terminar'}),select),submit,feedback);
  form.addEventListener('submit',event=>{
   event.preventDefault();if(disabled||submitted)return;const target=mail(input.value);
   if(!target||target.length>254||!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(target)){feedback.hidden=false;feedback.textContent='Escribe un correo válido.';input.focus();return;}
   if(rows.some(row=>row.email===target)){feedback.hidden=false;feedback.textContent='Esta cuenta ya está en la lista. Edita su permiso en la fila.';return;}
   feedback.hidden=true;rememberPrepare();safeCall(onSetIntent,{email:target,role:select.value,approved:true,expectedRevision:0},submit);
  });
  details.append(summary,el('p',{class:'sp-help',text:'Guarda el permiso que tendrá la persona. La invitación se envía desde Agregar al equipo y requiere una acción separada.'}),form);root.append(details);
 }
 return root;
}
