// Presentation only. Eligibility comes from the reissue Edge preflight, never a local clock or badge.
const object=v=>v!==null&&typeof v==='object'&&!Array.isArray(v);
const candidate=row=>Boolean(row?.user_id)&&row.account_status==='pending'&&row.access?.active===false&&row.invitation?.state==='sent'&&row.intent?.state==='approved'&&
 ['email_confirmed','password_ready','mfa_ready','completion_recorded'].every(key=>row.steps?.[key]===false);
const stateLabel={prepared:'Solicitud preparada',sending:'Envío en curso',sent:'Nuevo enlace aceptado por el servicio de correo',needs_review:'Resultado por revisar'};
export function renderTeamReissuePanel({
 document,rows=[],eligibilityByUserId={},requestState={},busy=false,blocked=false,onCheck,onReissue,onStatus
}={}){
 if(!document?.createElement)throw new TypeError('Falta el documento de invitaciones.');
 const el=(tag,props={},...children)=>{
  const n=document.createElement(tag);for(const[k,v]of Object.entries(props)){if(k==='text')n.textContent=v;else if(k==='class')n.className=v;else if(k==='disabled'||k==='hidden')n[k]=v===true;else if(v!==null&&v!==undefined)n.setAttribute(k,String(v));}
  for(const child of children.flat())if(child!==null&&child!==undefined)n.append(typeof child==='string'?document.createTextNode(child):child);return n;
 };
 const list=Array.isArray(rows)?rows.filter(candidate):[],queries=object(eligibilityByUserId)?eligibilityByUserId:{},receipt=object(requestState)?requestState:{};
 const request=object(receipt.result)?receipt.result.request:object(receipt.request)?receipt.request:null;
 const requestId=typeof receipt.requestId==='string'?receipt.requestId:null;
 const pending=Boolean(requestId)&&request?.state!=='sent';
 const locked=busy||blocked||pending||['sending','loading'].includes(receipt.status);
 let submitted=false;
 const call=(callback,input,button,{write=false}={})=>{
  if(typeof callback!=='function'||busy||submitted||write&&locked||!write&&object(input)&&(blocked||pending))return;
  if(write){submitted=true;for(const control of root.querySelectorAll('button'))control.disabled=true;}else if(button)button.disabled=true;
  try{const result=callback(input);if(result&&typeof result.catch==='function')result.catch(()=>{});}catch{if(!write&&button)button.disabled=false;}
 };
 const root=el('section',{class:'sp-card tr-panel','aria-label':'Renovar invitaciones','aria-busy':String(busy||receipt.status==='sending')});
 root.hidden=list.length===0&&!requestId;
 root.append(el('div',{class:'tr-heading'},el('h2',{text:'Renovar invitaciones'}),el('p',{class:'sp-help',text:'El alta está disponible durante siete días desde el envío. Si la verificación del correo caducó, la persona puede retomar su alta desde su enlace original.'})));
 if(requestId){
  const label=request?stateLabel[request.state]||'Resultado por confirmar':'Resultado por confirmar';
  const copy=el('div',{class:'tr-receipt-copy'},el('strong',{text:request?.email||'Solicitud de invitación'}),el('span',{text:label}));
  if(receipt.message)copy.append(el('p',{class:'sp-help',text:receipt.message}));
  else if(request?.state!=='sent')copy.append(el('p',{class:'sp-help',text:'Consulta el estado de esta solicitud. No se enviará otro correo automáticamente.'}));
  if(request?.state==='sent'&&request.invited_at){const deadline=new Date(Date.parse(request.invited_at)+168*3600000).toISOString();const time=el('time',{datetime:deadline,text:new Date(deadline).toLocaleString('es-MX',{dateStyle:'short',timeStyle:'short'})});copy.append(el('small',{},'Plazo para completar el alta: ',time));}
  const status=el('button',{type:'button',class:'sp-secondary',text:receipt.status==='loading'?'Consultando…':'Consultar estado',disabled:busy||receipt.status==='loading'||typeof onStatus!=='function','data-settings-action':'reissue-status'});
  status.addEventListener('click',()=>call(onStatus,requestId,status));
  root.append(el('div',{class:'tr-receipt',role:'status'},copy,status));
 }
 if(blocked)root.append(el('p',{class:'sp-status is-error',role:'alert',text:'Confirma la operación pendiente antes de preparar otro envío.'}));
 const items=el('div',{class:'tr-list'});
 for(const row of list){
  const item=object(queries[row.user_id])?queries[row.user_id]:{},value=object(item.value)?item.value:null;
  const matches=value?.user_id===row.user_id&&value?.email===row.email;
  const permitted=item.status==='ready'&&matches&&value.ready===true&&value.eligible===true;
  const name=el('div',{class:'tr-person'},el('strong',{text:row.display_name||row.email}),row.display_name?el('small',{text:row.email}):null);
  const copy=el('div',{class:'tr-copy'},name);
  if(item.status==='loading')copy.append(el('p',{class:'sp-help',role:'status',text:'Comprobando la cuenta y la vigencia…'}));
  else if(item.status==='error')copy.append(el('p',{class:'sp-help',role:'alert',text:'No se pudo comprobar la vigencia. Consulta de nuevo antes de enviar.'}));
  else if(item.status==='ready'&&matches)copy.append(el('p',{class:'sp-help',text:value.message||'El servidor terminó la comprobación.'}));
  else copy.append(el('p',{class:'sp-help',text:'La persona aún no ha comenzado su alta.'}));
  const check=el('button',{type:'button',class:'sp-secondary',text:'Comprobar reenvío',disabled:busy||blocked||pending||item.status==='loading'||typeof onCheck!=='function','data-settings-action':'reissue-check-'+row.user_id});
  check.addEventListener('click',()=>call(onCheck,{user_id:row.user_id,email:row.email},check));
  const send=el('button',{type:'button',class:'sp-primary',text:'Enviar nuevo enlace',disabled:locked||!permitted||typeof onReissue!=='function','data-settings-action':'reissue-send-'+row.user_id});
  send.addEventListener('click',()=>{
   if(!permitted||locked||submitted)return;
   call(onReissue,{user_id:row.user_id,email:row.email,expected_invited_at:value.invited_at},send,{write:true});
  });
  const actions=el('div',{class:'tr-actions'},check,send);
  if(permitted)copy.append(el('small',{class:'tr-send-note',text:'Enviar nuevo enlace solicita un único correo individual. La persona crea su contraseña y configura su autenticador.'}));
  items.append(el('div',{class:'tr-person-row'},copy,actions));
 }
 root.append(items);return root;
}
