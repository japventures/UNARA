import {FIRMS,title} from '../1.3.0/model.mjs';
const UUID=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const STATES=new Set(['undecided','contracted','active']);
const validId=value=>typeof value==='string'&&UUID.test(value);
function rows(value,projectId=null){
 if(!Array.isArray(value))throw Error('No se pudo consultar la selección de procesos.');
 const keys=new Set();
 for(const row of value){
  const key=row?.project_id+':'+row?.firm_key;
  if(!validId(row?.project_id)||projectId!==null&&row.project_id!==projectId||!Object.hasOwn(FIRMS,row?.firm_key)||!STATES.has(row?.status)||typeof row.title!=='string'||!row.title.trim()||row.title.length>240||!Number.isSafeInteger(row.revision)||row.revision<1||row.service_id!==null&&!validId(row.service_id)||row.status==='active'&&!row.service_id||keys.has(key))throw Error('La selección de procesos requiere una lectura nueva.');
  keys.add(key);
 }
 return value;
}
export function createProcessSetupData(client){
 if(typeof client?.from!=='function'||typeof client?.rpc!=='function')throw TypeError('Falta el cliente de procesos.');
 return Object.freeze({
  async load(){
   const result=await client.rpc('unara_v1_load_process_selections');
   if(result?.error)throw Error('No se pudo consultar la selección de procesos.');
   return rows(result.data);
  },
  async save(projectId,entries,isCurrent){
   const current=()=>{if(typeof isCurrent!=='function'||!isCurrent())throw Error('La sesión o el proyecto cambió. Vuelve a consultar antes de guardar.');};
   current();
   if(!validId(projectId)||!Array.isArray(entries)||entries.length<1||entries.length>7)throw Error('Selecciona los procesos que deseas guardar.');
   const seen=new Set(),payload=entries.map(entry=>{
    if(!Object.hasOwn(FIRMS,entry?.firm_key)||!STATES.has(entry?.status)||!Number.isSafeInteger(entry.expected_revision)||entry.expected_revision<0||seen.has(entry.firm_key))throw Error('Revisa el estado de cada proceso.');
    seen.add(entry.firm_key);const normalizedTitle=title(entry.title,240);
    if(/[\u0000-\u001f\u007f]/.test(normalizedTitle))throw Error('El nombre del proceso debe ir en una sola línea.');
    const service=entry.expected_service;
    if(service!==null&&(!validId(service?.id)||typeof service.title!=='string'||typeof service.active!=='boolean'))throw Error('Actualiza el servicio antes de guardar.');
    return {firm_key:entry.firm_key,status:entry.status,title:normalizedTitle,expected_revision:entry.expected_revision,expected_service:service===null?null:{id:service.id,title:service.title,active:service.active}};
   });
   current();let result;
   try{result=await client.rpc('unara_v1_save_process_selections',{p_project_id:projectId,p_entries:payload});}
   catch{throw Error('No se confirmó el resultado. Actualiza y revisa antes de volver a guardar.');}
   current();
   if(result?.error){
    if(result.error.code==='40001')throw Error('Los procesos o servicios cambiaron. Descarta el borrador y revisa la lectura actual antes de guardar.');
    if(result.error.code==='42501')throw Error('No se pudo confirmar el permiso de administración. Actualiza el portal.');
    const known=['Define la modalidad Northreach en los datos del proyecto antes de activarlo.','Casa Norte requiere conservar el inmueble antes de contratarlo o activarlo.','El proyecto ya no está disponible.','El vínculo del servicio requiere revisión.'];
    throw Error(known.includes(result.error.message)?result.error.message:'No se guardaron los procesos. Revisa la selección y vuelve a consultar.');
   }
   if(result?.data?.project_id!==projectId)throw Error('El resultado no quedó confirmado. Actualiza y revisa antes de guardar otra vez.');
   const confirmed=rows(result.data.selections,projectId);
   if(!payload.every(input=>confirmed.some(row=>row.firm_key===input.firm_key&&row.status===input.status&&row.title===input.title)))throw Error('Falta confirmar la selección guardada. Actualiza antes de guardar otra vez.');
   return confirmed;
  }
 });
}
