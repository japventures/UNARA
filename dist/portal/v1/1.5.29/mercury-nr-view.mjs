// Pure Northreach Mercury setup view. The host owns all reads, authority and CAS writes.
// Rendering never contacts Auth, Mercury or UNARA.
const UUID=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const object=value=>value!==null&&typeof value==='object'&&!Array.isArray(value);
const text=value=>typeof value==='string'&&!/[\u0000-\u001f\u007f]/.test(value)?value.trim():'';
const folded=value=>text(value).replace(/\s+/g,' ').toLowerCase();
const id=value=>typeof value==='string'&&UUID.test(value)?value.toLowerCase():null;
const revision=value=>Number.isSafeInteger(value)&&value>=0&&value<2_147_483_647;
export function renderMercuryNorthreachSetup({
 document,view={},busy=false,canManage=false,onVerify,onLoadAccounts,onSelect,onSave,onConfirm,onReload,onMore
}={}){
 if(!document?.createElement)throw new TypeError('Falta el documento de Northreach.');
 const el=(tag,props={},...children)=>{
  const node=document.createElement(tag);
  for(const[key,value]of Object.entries(props)){
   if(key==='text')node.textContent=value;
   else if(key==='class')node.className=value;
   else if(['disabled','checked','hidden'].includes(key))node[key]=value===true;
   else if(value!==undefined&&value!==null)node.setAttribute(key,String(value));
  }
  for(const child of children.flat())if(child!=null)node.append(typeof child==='string'?document.createTextNode(child):child);
  return node;
 };
 const state=object(view)?view:{},config=object(state.config)?state.config:null;
 const setup=object(config?.configuration)?config.configuration:null;
 const snapshot=state.status==='ready'&&object(state.snapshot)?state.snapshot:null;
 const pending=object(state.pending)?state.pending:null,unresolved=Boolean(pending)&&pending.state!=='confirmed';
 const loading=state.status==='loading'||state.accountsStatus==='loading';
 const locked=busy||loading||canManage!==true||unresolved;
 const legal=text(setup?.legal_entity)||text(snapshot?.legal_entity);
 const desired=text(setup?.desired_nickname)||text(snapshot?.desired_account_name);
 const mismatch=Boolean(text(setup?.legal_entity)&&text(snapshot?.legal_entity)&&folded(setup.legal_entity)!==folded(snapshot.legal_entity));
 const organization=object(state.organization)&&id(state.organization.id)&&text(state.organization.legal_name)?state.organization:null;
 const organizationMatches=Boolean(organization&&legal&&folded(organization.legal_name)===folded(legal));
 const seen=new Set(),accounts=(Array.isArray(state.accounts)?state.accounts:[]).filter(row=>{
  const key=id(row?.id);
  if(!key||seen.has(key)||!text(row.name)||!['checking','savings'].includes(row.kind)||row.status!=='active'||row.currency!=='USD'||!(row.last4===null||/^\d{4}$/.test(row.last4))||!organization||id(row.organizationId)!==id(organization.id))return false;
  seen.add(key);return true;
 });
 const accountMap=new Map(accounts.map(row=>[id(row.id),row]));
 const connected=snapshot?.state==='read_only'&&snapshot.account?.verified===true&&(snapshot.account.last4===null||/^\d{4}$/.test(snapshot.account.last4))&&!mismatch;
 const root=el('section',{class:'sp-card','aria-label':'Mercury de Northreach','aria-busy':String(loading)});
 const labels={idle:'Conexión pendiente',loading:'Verificando conexión…',error:'Verificación pendiente'};
 const statusLabel=labels[state.status]||(connected?'Conectado · Solo lectura':snapshot?.state==='error'?'Conexión sin verificar':'Conexión pendiente');
 root.append(el('h2',{text:'Mercury · Northreach'}),el('p',{class:'sp-status',role:'status',text:statusLabel}));
 const detail=(label,value)=>el('div',{class:'sp-field'},el('strong',{text:label}),el('span',{text:value}));
 root.append(el('div',{class:'sp-fields'},
  detail('Entity name',legal||'Pendiente de confirmar'),
  detail('Cuenta para Billing',connected?(text(snapshot.account.name)||'Cuenta seleccionada verificada')+' · '+(snapshot.account.last4===null?'Número protegido':'•••• '+snapshot.account.last4):desired?desired+' · referencia prevista':'Pendiente de seleccionar'),
  detail('Currency','USD')));
 if(snapshot?.ready===false)root.append(el('p',{class:'sp-help',text:'Falta completar la configuración segura de Mercury.'}));
 if(text(state.message))root.append(el('p',{class:'sp-help',role:state.status==='error'?'alert':'status',text:text(state.message)}));
 if(mismatch)root.append(el('p',{class:'sp-feedback',role:'alert',text:'La información de la empresa cambió. Actualiza la configuración antes de guardar una selección.'}));
 if(!legal)root.append(el('p',{class:'sp-help',text:'La entidad de Northreach está pendiente de configurar para Mercury.'}));
 let submitted=false;
 const readButton=(label,action,callback,disabled=false)=>{
  const button=el('button',{type:'button',class:'sp-secondary',text:label,disabled:busy||loading||canManage!==true||disabled||typeof callback!=='function','data-settings-action':action});
  button.addEventListener('click',()=>{
   if(button.disabled||typeof callback!=='function')return;
   button.disabled=true;
   try{const result=callback();if(result&&typeof result.catch==='function')result.catch(()=>{});}catch{if(button.isConnected)button.disabled=false;}
  });
  return button;
 };
 root.append(el('div',{class:'sp-action-buttons'},
  readButton(loading?'Consultando…':'Verificar conexión','mercury-nr-verify',onVerify),
  readButton('Actualizar configuración','mercury-nr-reload',onReload)));
 if(unresolved){
  root.append(el('p',{class:'sp-status',role:'status',text:'La selección anterior está pendiente de confirmar. Actualiza su estado antes de guardar otra.'}));
 }
 const accountsReady=state.accountsStatus==='ready';
 const accountSection=el('section',{'aria-label':'Cuenta para Billing de Northreach'},el('h3',{text:'Cuenta para Billing'}));
 accountSection.append(readButton(state.accountsStatus==='loading'?'Consultando cuentas…':'Seleccionar cuenta','mercury-nr-accounts',onLoadAccounts,!legal||unresolved||mismatch));
 if(state.accountsStatus==='error')accountSection.append(el('p',{class:'sp-feedback',role:'alert',text:'No se pudieron confirmar las cuentas. Consulta de nuevo antes de seleccionar.'}));
 if(organization)accountSection.append(el('p',{class:'sp-help',text:'Organización de Mercury: '+organization.legal_name}));
 if(accountsReady&&organization&&!organizationMatches)accountSection.append(el('p',{class:'sp-feedback',role:'alert',text:'La organización de Mercury no coincide con el Entity name configurado. Actualiza antes de seleccionar.'}));
 if(accountsReady&&!accounts.length)accountSection.append(el('p',{class:'sp-help',text:'La consulta no devolvió cuentas activas en USD.'}));
 if(!accountsReady)accountSection.append(el('p',{class:'sp-help',text:'Consulta las cuentas para elegir entre los resultados verificados de Mercury.'}));
 const form=el('form',{class:'sp-form'});form.noValidate=true;
 const select=el('select',{name:'mercury_nr_account',disabled:locked||!accountsReady||!accounts.length||!organizationMatches,'data-settings-field':'mercury-nr-account','aria-label':'Cuenta para Billing'});
 select.append(el('option',{value:'',text:'Selecciona una cuenta'}));
 for(const row of accounts)select.append(el('option',{value:id(row.id),text:row.name+' · '+(row.last4===null?'Número protegido':'•••• '+row.last4)+' · USD'}));
 const chosen=id(state.selectedAccountId),canonical=id(setup?.account_id);
 select.value=chosen&&accountMap.has(chosen)?chosen:'';
 const attested=el('input',{type:'checkbox',name:'mercury_nr_attested',checked:state.ownerAttested===true,disabled:locked||!accountsReady||!legal||mismatch||!organizationMatches,'data-settings-field':'mercury-nr-attested'});
 const confirmation=el('label',{class:'sp-toggle'},attested,el('span',{text:legal&&organization?'Confirmo que la cuenta de '+organization.legal_name+' corresponde a '+legal+'.':'Confirma la organización y el Entity name antes de seleccionar la cuenta.'}));
 const save=el('button',{type:'submit',class:'sp-primary',text:'Guardar cuenta para Billing',disabled:true,'data-settings-action':'mercury-nr-save'});
 const allowed=()=>!locked&&!submitted&&config?.can_manage===true&&revision(setup?.revision)&&Boolean(legal)&&!mismatch&&organizationMatches&&accountsReady&&accountMap.has(id(select.value))&&id(select.value)!==canonical&&attested.checked===true&&typeof onSave==='function';
 const update=()=>{save.disabled=!allowed();};
 select.addEventListener('change',()=>{
  if(select.disabled)return;
  attested.checked=false;update();
  const value=id(select.value);if(value&&!accountMap.has(value))return;
  try{onSelect?.(value);onConfirm?.(false);}catch{}
 });
 attested.addEventListener('change',()=>{if(attested.disabled)return;update();try{onConfirm?.(attested.checked===true);}catch{}});
 form.addEventListener('submit',event=>{
  event.preventDefault();if(!allowed())return;
  submitted=true;for(const node of root.querySelectorAll('button,input,select'))node.disabled=true;
  try{const result=onSave({accountId:id(select.value),expectedRevision:setup.revision});if(result&&typeof result.catch==='function')result.catch(()=>{});}catch{}
 });
 form.append(el('label',{class:'sp-field'},el('span',{text:'Cuenta para Billing'}),select),confirmation,el('div',{class:'sp-action-buttons'},save));
 accountSection.append(form);
 if(state.nextCursor)accountSection.append(readButton('Consultar más cuentas','mercury-nr-more',onMore,!accountsReady||unresolved));
 root.append(accountSection,el('p',{class:'sp-help',text:'La cuenta elegida se utilizará para Billing. Mercury se consulta en modo de solo lectura.'}));
 root.append(el('div',{class:'sp-action-buttons'},el('button',{type:'button',class:'sp-primary',disabled:true,text:'Issue invoice'})),el('p',{class:'sp-help',text:'La emisión de facturas está pendiente de habilitar.'}));
 update();return root;
}
