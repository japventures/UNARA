import {createMercuryVaData} from './mercury-data.mjs';
const UUID=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const blank=()=>({owner:null,epoch:null,status:'idle',snapshot:null,message:''});
/** Explicit, read-only Admin status check. No provider requests during render. */
export function createMercuryVaStatus({client,getContext,onChange}={}){
 if(typeof getContext!=='function')throw new TypeError('Falta el contexto de Mercury.');
 let state=blank(),generation=0,disposed=false;
 const context=()=>{const c=getContext();return c?.allowed===true&&typeof c.owner==='string'&&UUID.test(c.owner)?c:null;};
 function adopt(c){if(state.owner!==c.owner||state.epoch!==c.epoch){++generation;state={...blank(),owner:c.owner,epoch:c.epoch};}}
 const current=(c,ticket)=>{const next=context();return !disposed&&ticket===generation&&next?.owner===c.owner&&next.epoch===c.epoch;};
 function notify(){if(!disposed)try{onChange?.();}catch{}}
 async function check(){
  const c=context();if(!c||c.busy)return;adopt(c);if(state.status==='loading')return;
  const ticket=++generation,isCurrent=()=>current(c,ticket);
  state={...state,status:'loading',snapshot:null,message:'Verificando la conexión de Mercury…'};notify();
  try{
   const api=createMercuryVaData({client,ownerId:c.owner,isCurrent}),snapshot=await api.status();
   if(!isCurrent())return;
   state={...state,status:'ready',snapshot,message:''};
  }catch{
   if(!isCurrent())return;
   state={...state,status:'error',snapshot:null,message:'No se pudo confirmar la conexión. Verifica tu sesión y vuelve a consultar.'};
  }finally{if(isCurrent())notify();}
 }
 function render(document){
  if(!document?.createElement)throw new TypeError('Falta el documento de Mercury.');
  const c=context();if(!c)return null;adopt(c);
  const el=(tag,props={},...children)=>{
   const node=document.createElement(tag);for(const[key,value]of Object.entries(props)){if(key==='text')node.textContent=value;else if(key==='class')node.className=value;else if(key==='disabled')node.disabled=value===true;else node.setAttribute(key,String(value));}
   for(const child of children.flat())if(child!=null)node.append(typeof child==='string'?document.createTextNode(child):child);return node;
  };
  const snapshot=state.status==='ready'?state.snapshot:null,connected=snapshot?.state==='read_only';
  const loading=state.status==='loading',locked=loading||c.busy===true;
  const label=loading?'Verificando conexión…':state.status==='error'?'Verificación pendiente':connected?'Conectado · Solo lectura':snapshot?.state==='error'?'Conexión sin verificar':'Pendiente de conexión';
  const root=el('section',{class:'sp-card','aria-label':'Mercury de Vision Accounts','aria-busy':String(loading)});
  root.append(el('h2',{text:'Mercury · Facturación'}),el('p',{class:'sp-status'+(connected?'':' is-pending'),role:'status',text:label}));
  const detail=(label,value)=>el('div',{class:'sp-field'},el('strong',{text:label}),el('span',{text:value}));
  const account=connected?snapshot.account.name+' · •••• '+snapshot.account.last4:'Ingresos UNARA · cuenta prevista';
  root.append(el('div',{class:'sp-fields'},detail('Entity name','Vision Accounts LLC'),detail('Cuenta de ingresos',account),detail('Currency','USD')));
  if(connected){
   const stamp=el('time',{datetime:snapshot.verified_at,text:new Date(snapshot.verified_at).toLocaleString('es-MX',{dateStyle:'short',timeStyle:'short'})});
   root.append(el('p',{class:'sp-help'},'Última verificación: ',stamp));
  }else root.append(el('p',{class:'sp-help',text:state.status==='error'?state.message:snapshot?.state==='error'?'No se pudo verificar la organización o la cuenta de ingresos.':'Verifica si la conexión y la cuenta de ingresos están configuradas para Vision Accounts LLC.'}));
  const refresh=el('button',{type:'button',class:'sp-secondary',disabled:locked,'data-settings-action':'mercury-va-status',text:loading?'Verificando…':snapshot?'Actualizar estado':'Verificar conexión'});
  refresh.addEventListener('click',()=>{if(!locked)void check();});
  const issue=el('button',{type:'button',class:'sp-primary',disabled:true,text:'Issue invoice'});
  root.append(el('div',{class:'sp-action-buttons'},refresh,issue),el('p',{class:'sp-help',text:'La selección de cuenta, la vista de facturas y su emisión están pendientes de habilitar en el portal.'}));
  return root;
 }
 return Object.freeze({render,check,reset(){++generation;state=blank();},dispose(){disposed=true;++generation;state=blank();}});
}
