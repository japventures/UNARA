const VERSION='am-daily-logs.v1';
const UUID=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const object=value=>value!==null&&typeof value==='object'&&!Array.isArray(value);
const isId=value=>typeof value==='string'&&UUID.test(value);
const day=value=>typeof value==='string'&&Number(value.slice(0,4))>=1&&/^[0-9]{4}-[0-9]{2}-[0-9]{2}$/.test(value)&&Number.isFinite(Date.parse(value+'T00:00:00Z'))&&new Date(value+'T00:00:00Z').toISOString().slice(0,10)===value;
const sameIds=(a,b)=>a.length===b.length&&[...a].sort().every((id,index)=>id===[...b].sort()[index]);
function invalid(message='Respuesta de bitácora incompleta.'){return Error(message);}
function inputError(message){return Object.assign(Error(message),{confirmedRejection:true});}
function id(value){if(!isId(value))throw inputError('Selecciona un proyecto, servicio o reporte válido.');return value.toLowerCase();}
function optionalText(value,label){if(value==null||value==='')return null;if(typeof value!=='string'||value.length>10000)throw inputError('Revisa '+label+'; el máximo es 10000 caracteres.');return value.trim()||null;}
export function normalizeAmplifyDailyLogInput(value){
 if(!object(value)||!day(value.log_date))throw inputError('Escribe una fecha válida.');
 if(typeof value.work_completed!=='string'||!value.work_completed.trim()||value.work_completed.trim().length>10000)throw inputError('Describe el trabajo realizado, hasta 10000 caracteres.');
 let crew_hours=null;
 if(value.crew_hours!=null&&value.crew_hours!==''){const raw=String(value.crew_hours);if(!/^[0-9]+([.][0-9]{1,2})?$/.test(raw))throw inputError('Escribe horas no negativas con hasta dos decimales.');crew_hours=Number(raw);if(!Number.isFinite(crew_hours)||crew_hours<0||crew_hours>99999.99)throw inputError('Revisa las horas de cuadrilla.');}
 if(!Array.isArray(value.attachment_ids)||value.attachment_ids.length>20)throw inputError('Selecciona hasta 20 adjuntos existentes.');
 const attachment_ids=value.attachment_ids.map(id).sort();if(new Set(attachment_ids).size!==attachment_ids.length)throw inputError('Un adjunto no puede repetirse.');
 return {log_date:value.log_date,work_completed:value.work_completed.trim(),crew_hours,blockers:optionalText(value.blockers,'los bloqueos'),next_steps:optionalText(value.next_steps,'los siguientes pasos'),attachment_ids};
}
function validDocument(row,projectId,serviceId,scoped=true){
 return object(row)&&isId(row.id)&&typeof row.title==='string'&&typeof row.file_name==='string'&&['application/pdf','image/png','image/jpeg'].includes(row.media_type)&&Number.isSafeInteger(Number(row.size_bytes))&&Number(row.size_bytes)>0&&typeof row.active==='boolean'&&typeof row.shared_with_client==='boolean'&&(!scoped||row.project_id===projectId&&row.service_id===serviceId);
}
function validLog(row,projectId,serviceId){
 if(!object(row)||!isId(row.id)||row.project_id!==projectId||row.service_id!==serviceId||row.firm_key!=='amplify'||!day(row.log_date)||typeof row.work_completed!=='string'||!row.work_completed.trim()||row.work_completed.length>10000||!Number.isSafeInteger(row.revision)||row.revision<1||typeof row.archived!=='boolean'||!isId(row.created_by)||!isId(row.updated_by)||typeof row.created_at!=='string'||!Number.isFinite(Date.parse(row.created_at))||typeof row.updated_at!=='string'||!Number.isFinite(Date.parse(row.updated_at))||!Array.isArray(row.attachment_ids)||row.attachment_ids.length>20||row.attachment_ids.some(value=>!isId(value))||new Set(row.attachment_ids).size!==row.attachment_ids.length||!Array.isArray(row.attachments))return false;
 if(row.crew_hours!=null&&(typeof row.crew_hours!=='number'||!Number.isFinite(row.crew_hours)||row.crew_hours<0||row.crew_hours>99999.99))return false;
 if([row.blockers,row.next_steps].some(value=>value!=null&&(typeof value!=='string'||value.length>10000)))return false;
 return row.attachments.every(document=>validDocument(document,projectId,serviceId,false)&&row.attachment_ids.includes(document.id))&&new Set(row.attachments.map(document=>document.id)).size===row.attachments.length;
}
function rpcError(cause){
 const code=String(cause?.code||''),denied=code==='42501';
 const message=denied?'Tu acceso a la bitácora debe verificarse de nuevo.':code==='40001'?'El reporte cambió. Actualiza y revisa el borrador antes de guardar.':code==='22023'?'Revisa la fecha, el contenido y los adjuntos. El proyecto y el servicio deben estar activos.':'No se pudo confirmar la operación de bitácora. Actualiza antes de volver a guardar.';
 return Object.assign(Error(message),{code,denied,confirmedRejection:['42501','40001','22023','22007','22008','23503','23505','23514','40P01','P0001','PGRST202'].includes(code),backendMissing:code==='PGRST202'});
}
export function createAmplifyDailyLogsData(client){
 if(typeof client?.rpc!=='function')throw TypeError('Falta el cliente autorizado de bitácora.');
 async function rpc(name,args,isCurrent){if(typeof isCurrent==='function'&&!isCurrent())throw Object.assign(Error('El contexto cambió antes de la operación.'),{contextChanged:true,confirmedRejection:true});const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),45000);let result;try{result=await client.rpc(name,args).abortSignal(controller.signal);}finally{clearTimeout(timer);}if(typeof isCurrent==='function'&&!isCurrent())throw Object.assign(Error('El contexto cambió durante la operación.'),{contextChanged:true});if(result?.error)throw rpcError(result.error);return result?.data;}
 function receipt(dto,projectId,serviceId){if(!object(dto)||dto.version!==VERSION||dto.project_id!==projectId||dto.service_id!==serviceId||!validLog(dto.log,projectId,serviceId))throw invalid();return dto.log;}
 return Object.freeze({
  async load(projectId,serviceId,{includeArchived=false,limit=100,isCurrent}={}){
   projectId=id(projectId);serviceId=id(serviceId);if(typeof includeArchived!=='boolean'||!Number.isSafeInteger(limit)||limit<1||limit>500)throw inputError('Filtros de bitácora no válidos.');
   const dto=await rpc('unara_v1_am_daily_logs_load',{p_project_id:projectId,p_service_id:serviceId,p_include_archived:includeArchived,p_limit:limit},isCurrent);
   if(!object(dto)||dto.version!==VERSION||dto.project_id!==projectId||dto.service_id!==serviceId||dto.limit!==limit||!Number.isSafeInteger(dto.total_count)||dto.total_count<0||!Array.isArray(dto.logs)||!Array.isArray(dto.documents)||dto.logs.length>limit||dto.logs.length>dto.total_count||dto.logs.some(row=>!validLog(row,projectId,serviceId)||!includeArchived&&row.archived)||new Set(dto.logs.map(row=>row.id)).size!==dto.logs.length||dto.documents.some(row=>!validDocument(row,projectId,serviceId)||!row.active)||new Set(dto.documents.map(row=>row.id)).size!==dto.documents.length)throw invalid();
   return dto;
  },
  async save({id:logId,projectId,serviceId,expectedRevision,input},isCurrent){
   projectId=id(projectId);serviceId=id(serviceId);logId=id(logId);if(!Number.isSafeInteger(expectedRevision)||expectedRevision<0)throw inputError('Actualiza el reporte antes de guardar.');
   const normalized=normalizeAmplifyDailyLogInput(input),dto=await rpc('unara_v1_am_daily_log_save',{p_id:logId,p_project_id:projectId,p_service_id:serviceId,p_expected_revision:expectedRevision,p_input:normalized},isCurrent),row=receipt(dto,projectId,serviceId);
   if(row.id!==logId||row.revision!==expectedRevision+1||row.archived||row.log_date!==normalized.log_date||row.work_completed!==normalized.work_completed||row.crew_hours!==normalized.crew_hours||row.blockers!==normalized.blockers||row.next_steps!==normalized.next_steps||!sameIds(row.attachment_ids,normalized.attachment_ids))throw invalid('Falta confirmar el contenido guardado de la bitácora.');
   return row;
  },
  async archive({id:logId,projectId,serviceId,expectedRevision},isCurrent){
   projectId=id(projectId);serviceId=id(serviceId);logId=id(logId);if(!Number.isSafeInteger(expectedRevision)||expectedRevision<1)throw inputError('Actualiza el reporte antes de archivarlo.');
   const dto=await rpc('unara_v1_am_daily_log_archive',{p_id:logId,p_project_id:projectId,p_service_id:serviceId,p_expected_revision:expectedRevision},isCurrent),row=receipt(dto,projectId,serviceId);
   if(row.id!==logId||row.revision!==expectedRevision+1||row.archived!==true)throw invalid('Falta confirmar el archivo del reporte.');
   return row;
  }
 });
}
