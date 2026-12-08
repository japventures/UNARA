// Private phase-56 capability and input contract.
const UUID=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;
const stamp=v=>{if(typeof v!=='string'||!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d{1,6})?(?:Z|[+-]\d{2}:\d{2})$/.test(v))return false;const[y,m,d]=v.slice(0,10).split('-').map(Number),limit=new Date(Date.UTC(y===0?400:y,m,0)).getUTCDate(),offset=v.match(/[+-](\d{2}):(\d{2})$/);return y>=1&&m>=1&&m<=12&&d>=1&&d<=limit&&Number(v.slice(11,13))<=23&&Number(v.slice(14,16))<=59&&Number(v.slice(17,19))<=59&&Number.isFinite(Date.parse(v))&&(!offset||Number(offset[1])<=14&&Number(offset[2])<=59&&(Number(offset[1])<14||Number(offset[2])===0));};
const KEYS=['schema_version','owner_id','enabled','can_preview','can_prepare','can_confirm','can_edit_profiles','can_link_grouped','can_project_select','can_create_clients','can_create_people','can_edit_relationships','server_now'];
export function decodeMergeCapabilities(raw,{ownerId}={}){
 if(!raw||typeof raw!=='object'||Array.isArray(raw)||![Object.prototype,null].includes(Object.getPrototypeOf(raw))||typeof ownerId!=='string'||!UUID.test(ownerId))throw Error('No se pudieron confirmar las capacidades de CRM.');
 const keys=Reflect.ownKeys(raw);if(keys.length!==KEYS.length||!keys.every(key=>typeof key==='string'&&KEYS.includes(key)))throw Error('La respuesta de capacidades de CRM cambió.');
 const value={};for(const key of KEYS){const d=Object.getOwnPropertyDescriptor(raw,key);if(!d||!d.enumerable||!Object.hasOwn(d,'value'))throw Error('La respuesta de capacidades de CRM no es válida.');value[key]=d.value;}
 if(value.schema_version!==2||value.owner_id!==ownerId||!UUID.test(value.owner_id)||!KEYS.slice(2,-1).every(key=>typeof value[key]==='boolean')||value.can_confirm!==value.enabled||value.can_confirm&&(!value.can_preview||!value.can_prepare)||!stamp(value.server_now))throw Error('No se pudieron confirmar las capacidades de CRM.');
 return Object.freeze(value);
}
export function normalizeMergeReason(raw){
 if(typeof raw!=='string'||/[\u0000-\u001f\u007f]/.test(raw))throw Error('Escribe un motivo breve de una sola línea.');
 const reason=raw.trim();if([...reason].length<1||[...reason].length>500)throw Error('Escribe un motivo de 1 a 500 caracteres.');
 return reason;
}
