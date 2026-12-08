// Private phase-56 candidate. Never persist names, email, phones, previews or field values.
const UUID=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;
const DIGEST=/^[0-9a-f]{64}$/;
const KEYS=['version','owner_id','request_id','plan_id','plan_digest','operation'];
const plain=v=>v!==null&&typeof v==='object'&&!Array.isArray(v)&&Object.getPrototypeOf(v)===Object.prototype;
export function validateMergeReference(raw,ownerId){
 if(!plain(raw)||Object.keys(raw).length!==KEYS.length||!KEYS.every(k=>Object.hasOwn(raw,k))||raw.version!==1||(typeof ownerId!=='string'||!UUID.test(ownerId))||raw.owner_id!==ownerId||(typeof raw.request_id!=='string'||!UUID.test(raw.request_id))||!['prepare','commit'].includes(raw.operation))throw Error('La referencia pendiente de fusión no pudo confirmarse.');
 if((raw.plan_id===null)!==(raw.plan_digest===null)||raw.plan_id!==null&&(typeof raw.plan_id!=='string'||!UUID.test(raw.plan_id)||typeof raw.plan_digest!=='string'||!DIGEST.test(raw.plan_digest))||raw.operation==='commit'&&raw.plan_id===null)throw Error('La referencia del plan pendiente no pudo confirmarse.');
 return Object.freeze({...raw});
}
export function createMergeJournal(storage){
 if(typeof storage?.getItem!=='function'||typeof storage?.setItem!=='function'||typeof storage?.removeItem!=='function')throw Error('No se puede preparar una fusión en esta pestaña.');
 const key=ownerId=>'unara-crm-merge-v2:'+ownerId;
 const read=ownerId=>{if((typeof ownerId!=='string'||!UUID.test(ownerId)))throw Error('Falta el propietario de la fusión.');const raw=storage.getItem(key(ownerId));if(raw===null)return null;if(typeof raw!=='string'||raw.length>1024)throw Error('La referencia pendiente de fusión requiere revisión.');return validateMergeReference(JSON.parse(raw),ownerId);};
 return Object.freeze({
  read,
  write(reference,ownerId,expected=null,{allowCommitRollback=false}={}){
   const value=validateMergeReference(reference,ownerId),prior=expected===null?null:validateMergeReference(expected,ownerId),current=read(ownerId);
   const same=(a,b)=>a===null||b===null?a===b:KEYS.every(k=>a[k]===b[k]);
   if(!same(current,prior))throw Error('La referencia pendiente cambió. Vuelve a consultar antes de preparar otra fusión.');
   if(current&&(current.request_id!==value.request_id||current.plan_id!==null&&(current.plan_id!==value.plan_id||current.plan_digest!==value.plan_digest)
    ||current.operation==='commit'&&value.operation==='prepare'&&allowCommitRollback!==true))throw Error('Conserva la referencia de la confirmación pendiente.');
   const raw=JSON.stringify(value);storage.setItem(key(ownerId),raw);
   if(storage.getItem(key(ownerId))!==raw)throw Error('No se pudo conservar la referencia pendiente de fusión.');return value;
  },
  clear(reference,ownerId){const value=validateMergeReference(reference,ownerId),current=read(ownerId);if(!current||current.request_id!==value.request_id||current.plan_id!==value.plan_id||current.plan_digest!==value.plan_digest||current.operation!==value.operation)throw Error('La referencia pendiente cambió. Vuelve a consultar.');storage.removeItem(key(ownerId));if(storage.getItem(key(ownerId))!==null)throw Error('No se pudo retirar la referencia confirmada de esta pestaña.');}
 });
}
