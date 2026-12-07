// Read-only invitation window. The server owns all dates, completion and expiry decisions.
const UUID=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const keys=['schema_version','user_id','sent_at','deadline_at','completed','expired','link_kind'];
function decode(value,userId){
 if(!value||typeof value!=='object'||Array.isArray(value)||Object.keys(value).length!==keys.length||!keys.every(k=>Object.hasOwn(value,k))||value.schema_version!==1||value.user_id!==userId||typeof value.completed!=='boolean'||typeof value.expired!=='boolean'||!['none','continuation'].includes(value.link_kind))throw Error('window');
 if(value.link_kind==='none'){if(value.sent_at!==null||value.deadline_at!==null||value.expired)throw Error('window');}
 else if(typeof value.sent_at!=='string'||typeof value.deadline_at!=='string'||!Number.isFinite(Date.parse(value.sent_at))||Date.parse(value.deadline_at)-Date.parse(value.sent_at)!==168*3600000||value.completed&&value.expired)throw Error('window');
 return Object.freeze({...value});
}
export function createInvitationWeekPanel({client,getContext,onChange}={}){
 if(typeof client?.rpc!=='function'||typeof getContext!=='function')throw TypeError('Missing invitation window client.');
 const rows=new Map();let disposed=false,generation=0,owner=null,epoch=null;
 const context=()=>{try{const c=getContext();return c&&UUID.test(String(c.owner))?c:null;}catch{return null;}};
 const same=(c,g)=>{const n=context();return !disposed&&g===generation&&n?.owner===c.owner&&n.epoch===c.epoch;};
 const valid=(c,g,userId)=>{const n=context();return same(c,g)&&n?.allowed===true&&n.selectedUserId===userId;};
 function adopt(c){if(owner!==c.owner||epoch!==c.epoch){++generation;rows.clear();owner=c.owner;epoch=c.epoch;}}
 async function load(userId,c){
  if(c.busy||!valid(c,generation,userId))return;const g=generation,record={status:'loading'};rows.set(userId,record);onChange?.();
  try{
   const result=await client.rpc('unara_v1_invitation_week_status',{p_user_id:userId}).abortSignal(AbortSignal.timeout(15000));
   if(!valid(c,g,userId)||rows.get(userId)!==record)return;if(result?.error)throw Error('read');
   record.value=decode(result?.data,userId);record.status='ready';
  }catch{if(valid(c,g,userId)&&rows.get(userId)===record)record.status='error';}
  finally{if(valid(c,g,userId))onChange?.();else if(same(c,g)&&rows.get(userId)===record)rows.delete(userId);}
 }
 function render(document,userId){
  const c=context();if(!c?.allowed||!UUID.test(String(userId))||c.selectedUserId!==userId)return null;adopt(c);
  const el=(tag,text)=>{const node=document.createElement(tag);if(text!=null)node.textContent=text;return node;};
  const section=el('section');section.className='sp-card';section.setAttribute('aria-label','Plazo de activación');section.append(el('h3','Plazo de activación'));
  const record=rows.get(userId),status=record?.status||'idle';section.setAttribute('aria-busy',String(status==='loading'||status==='idle'));
  if(status==='ready'){
   const w=record.value;
   if(w.link_kind==='none')section.append(el('p','Esta cuenta no tiene una invitación pendiente con plazo de activación.'));
   else{
    const label=el('p',w.completed?'Alta completada.':w.expired?'El plazo de siete días venció. Se requiere revisión de Admin.':'Disponible durante siete días desde la última invitación confirmada.');label.setAttribute('role','status');section.append(label);
    const date=(text,value)=>{const p=el('p',text+' '),time=el('time',new Date(value).toLocaleString('es-MX',{dateStyle:'medium',timeStyle:'short'}));time.dateTime=value;p.append(time);return p;};
    section.append(date('Invitación enviada:',w.sent_at),date('Completar acceso antes de:',w.deadline_at));
    if(!w.completed&&!w.expired)section.append(el('p','Si venció la verificación del correo, la persona puede abrir su invitación y elegir «Enviar enlace para continuar». Conserva la misma cuenta y este plazo.'));
   }
  }else if(status==='error'){const p=el('p','No se pudo consultar el plazo confirmado. Actualízalo antes de dar una fecha de vencimiento.');p.setAttribute('role','alert');section.append(p);}
  else section.append(el('p','Consultando el plazo confirmado…'));
  const refresh=el('button',status==='loading'?'Consultando…':'Actualizar plazo');refresh.type='button';refresh.className='sp-secondary';refresh.disabled=c.busy||status==='loading'||status==='idle';refresh.addEventListener('click',()=>{const now=context();if(now?.allowed&&!now.busy&&now.selectedUserId===userId)void load(userId,now);});section.append(refresh);
  if(status==='idle'&&!c.busy){const g=generation;queueMicrotask(()=>{if(valid(c,g,userId)&&!rows.has(userId))void load(userId,c);});}
  return section;
 }
 return Object.freeze({render,reset(){++generation;rows.clear();owner=null;epoch=null;},dispose(){disposed=true;++generation;rows.clear();}});
}
