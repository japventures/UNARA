import {createMercuryNorthreachData} from './mercury-nr-data.mjs';
import {renderMercuryNorthreachSetup} from './mercury-nr-view.mjs';
const UUID=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const id=x=>typeof x==='string'&&UUID.test(x);
const empty=()=>({owner:null,epoch:null,status:'idle',snapshot:null,config:null,accountsStatus:'idle',accounts:[],nextCursor:null,organization:null,selectedAccountId:null,ownerAttested:false,pending:null,message:''});
export function createMercuryNorthreachSetup({client,storage,getContext,onChange,beginMutation}={}){
 if(typeof getContext!=='function'||typeof beginMutation!=='function')throw new TypeError('Falta el contexto de Northreach.');
 let state=empty(),generation=0,read=0,disposed=false;
 const context=()=>{const c=getContext();return c?.allowed===true&&id(c.owner)?c:null;};
 const storageKey=owner=>'unara-mercury-nr-selection-v1:'+owner.toLowerCase();
 function pending(owner){try{const raw=storage?.getItem(storageKey(owner));if(!raw)return null;if(raw.length>600)return {state:'uncertain',invalid:true};const p=JSON.parse(raw);return p.version===1&&p.owner===owner.toLowerCase()&&id(p.id)&&id(p.accountId)&&id(p.organizationId)&&Number.isSafeInteger(p.expectedRevision)&&p.expectedRevision>=0&&p.expectedRevision<2147483647?{id:p.id,accountId:p.accountId,organizationId:p.organizationId,expectedRevision:p.expectedRevision,state:'uncertain'}:{state:'uncertain',invalid:true};}catch{return {state:'uncertain',invalid:true};}}
 function persist(owner,p){if(!storage)throw Error('No se pudo conservar la selección en esta pestaña.');const raw=JSON.stringify({version:1,owner:owner.toLowerCase(),id:p.id,accountId:p.accountId,organizationId:p.organizationId,expectedRevision:p.expectedRevision});storage.setItem(storageKey(owner),raw);if(storage.getItem(storageKey(owner))!==raw)throw Error('No se pudo conservar la selección en esta pestaña.');}
 function forget(owner){try{storage?.removeItem(storageKey(owner));return !storage?.getItem(storageKey(owner));}catch{return false;}}
 function adopt(c){if(state.owner!==c.owner||state.epoch!==c.epoch){++generation;++read;state={...empty(),owner:c.owner,epoch:c.epoch,pending:pending(c.owner)};}}
 function current(c,g,r=null){const next=context();return !disposed&&generation===g&&(r===null||read===r)&&next?.owner===c.owner&&next.epoch===c.epoch;}
 function notify(){if(!disposed)try{onChange?.();}catch{}}
 function reconcile(c,config){
  const p=state.pending||pending(c.owner);if(!p)return;
  if(p.invalid){state.pending=p;state.message='No se pudo leer la referencia de la selección anterior. Contacta a UNARA antes de guardar otra.';return;}
  const saved=config.configuration;
  if(saved.revision>p.expectedRevision&&forget(c.owner)){
   state.pending=null;state.selectedAccountId=saved.account_id;state.ownerAttested=false;
   state.message=saved.account_id===p.accountId&&saved.organization_id===p.organizationId?'La selección de cuenta está confirmada en UNARA.':'La configuración cambió. Revisa la selección actual antes de guardar.';
  }else{state.pending=p;state.message='La selección anterior aún no está confirmada. Actualiza la configuración antes de guardar otra vez.';}
 }
 async function load(kind='verify',more=false){
  const c=context();if(!c||c.busy)return;adopt(c);if(state.status==='loading'||state.accountsStatus==='loading')return;
  const g=generation,r=++read,isCurrent=()=>current(c,g,r),api=createMercuryNorthreachData({client,ownerId:c.owner,isCurrent});
  const after=more?state.nextCursor:null;
  if(more&&!after)return;
  state={...state,status:kind==='accounts'?state.status:'loading',snapshot:kind==='verify'?null:state.snapshot,accountsStatus:kind==='accounts'?'loading':state.accountsStatus,message:''};notify();
  try{
   const config=await api.configuration();if(!isCurrent())return;
   state.config=config;reconcile(c,config);
   if(!state.pending&&state.selectedAccountId===null)state.selectedAccountId=config.configuration.account_id;
   if(kind==='verify'){const snapshot=await api.status();if(!isCurrent())return;if(snapshot.revision!==config.configuration.revision)throw Error('La configuración cambió durante la consulta. Actualiza antes de seleccionar.');if(state.organization?.id!==snapshot.organization?.id)state={...state,accounts:[],accountsStatus:'idle',ownerAttested:false};state={...state,status:'ready',snapshot,organization:snapshot.organization};}
   else if(kind==='accounts'){
    const result=await api.accounts({cursor:after});if(!isCurrent())return;if(result.revision!==config.configuration.revision)throw Error('La configuración cambió durante la consulta. Actualiza antes de seleccionar.');
    const accounts=more?[...state.accounts,...result.accounts]:result.accounts;
    if(new Set(accounts.map(a=>a.id)).size!==accounts.length||accounts.length>1000)throw Error('La lista de cuentas cambió. Vuelve a cargarla desde el inicio.');
    state={...state,accountsStatus:'ready',accounts,nextCursor:null,organization:result.organization,ownerAttested:false};
   }else{state={...state,status:'idle',snapshot:null,accountsStatus:'idle',accounts:[],organization:null,ownerAttested:false};}
  }catch(error){
   if(!isCurrent())return;
   state={...state,status:kind==='accounts'?state.status:'error',snapshot:null,organization:null,accounts:[],ownerAttested:false,accountsStatus:kind==='accounts'?'error':'idle',message:error.message||'No se pudo confirmar la consulta de Northreach.'};
  }finally{if(isCurrent())notify();}
 }
 function select(accountId){const c=context();if(!c||c.busy)return;adopt(c);if(state.pending||state.status==='loading'||state.accountsStatus!=='ready'||accountId!==null&&!state.accounts.some(a=>a.id===accountId&&a.organizationId===state.organization?.id))return;state={...state,selectedAccountId:accountId,ownerAttested:false,message:''};notify();}
 function confirm(value){const c=context();if(!c||c.busy)return;adopt(c);if(state.pending||state.config?.can_manage!==true||!state.config.configuration.legal_entity||!state.accounts.some(a=>a.id===state.selectedAccountId&&a.organizationId===state.organization?.id))return;state.ownerAttested=value===true;notify();}
 async function save(input){
  const c=context();if(!c||c.busy)return;adopt(c);
  const cfg=state.config?.configuration,row=state.accounts.find(a=>a.id===input?.accountId);
  if(state.pending||pending(c.owner)||state.status==='loading'||state.accountsStatus!=='ready'||state.config?.can_manage!==true||!cfg?.legal_entity||!state.ownerAttested||!row||row.organizationId!==state.organization?.id||input.accountId!==state.selectedAccountId||input.expectedRevision!==cfg.revision||cfg.account_id===input.accountId)return;
  const g=generation,isCurrent=()=>current(c,g),intent={id:globalThis.crypto.randomUUID(),accountId:row.id,organizationId:row.organizationId,expectedRevision:cfg.revision,state:'pending'};let release;
  try{
   persist(c.owner,intent);state={...state,pending:intent,message:'Guardando la selección en UNARA…'};
   release=beginMutation(c);if(typeof release!=='function'){if(forget(c.owner))state.pending=null;state.message='No se pudo iniciar el guardado. Revisa la configuración.';notify();return;}
   notify();
   const api=createMercuryNorthreachData({client,ownerId:c.owner,isCurrent}),saved=await api.setRevenueAccount({organizationId:row.organizationId,accountId:row.id,expectedRevision:cfg.revision});
   if(!isCurrent())return;
   if(saved.configuration.account_id!==row.id||saved.configuration.organization_id!==row.organizationId||saved.configuration.revision!==cfg.revision+1||!saved.configuration.owner_attested)throw Error('No se pudo confirmar el guardado.');
   if(!forget(c.owner))throw Error('No se pudo cerrar la referencia de la selección. Actualiza la configuración.');state={...state,config:saved,pending:null,ownerAttested:false,snapshot:null,status:'idle',message:'Selección guardada en UNARA. Verifica la conexión de Mercury.'};
  }catch(error){
   if(!isCurrent())return;
   if((error.confirmedRejection===true||error.notAttempted===true)&&forget(c.owner)){state={...state,pending:null,ownerAttested:false,message:error.message||'No se guardó la selección. Actualiza la configuración.'};}
   else state={...state,pending:{...intent,state:'uncertain'},message:'No se pudo confirmar el guardado. Actualiza la configuración; no se repetirá el cambio automáticamente.'};
  }finally{try{release?.();}catch{}if(isCurrent())notify();}
 }
 function render(document){
  const c=context();if(!c)return null;adopt(c);
  return renderMercuryNorthreachSetup({document,view:state,busy:c.busy,canManage:true,onVerify:()=>load('verify'),onLoadAccounts:()=>load('accounts'),onSelect:select,onSave:save,onConfirm:confirm,onReload:()=>load('configuration'),onMore:()=>load('accounts',true)});
 }
 return Object.freeze({render,reset(){++generation;++read;state=empty();},dispose(){disposed=true;++generation;++read;state=empty();}});
}
