import {title} from '../1.3.0/model.mjs';
import {documentNamingContext,suggestDocumentTitle,currentDocumentDate} from './document-naming.mjs';

const UUID=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const BUCKET='unara-v1-private';
const MAX_BYTES=10*1024*1024;
const TYPES=new Set(['application/pdf','image/png','image/jpeg']);
const FIELDS={project_members:'project_id,user_id,active',client_task_shares:'task_id,stage_id,service_id,project_id,requires_client_action,active',documents:'id,project_id,service_id,title,file_name,media_type,size_bytes,bucket_id,object_path,created_at,shared_with_client,active'};
const requireId=value=>{if(typeof value!=='string'||!UUID.test(value))throw new Error('Selecciona una referencia válida.');return value;};

/** Administrative application operations. Ordinary session and RLS only. */
export function createClientAdministration(client){
  if(typeof client?.from!=='function')throw new TypeError('Falta el cliente de datos.');
  const table=name=>client.from('unara_v1_'+name);
  async function result(query){const r=await query;if(r?.error)throw new Error('No se pudo confirmar el cambio de acceso. Actualiza antes de reintentar.');return r.data;}
  async function uploadTitle(projectId,serviceId,fileName,input,current){
    const mode=input?.title_mode??'manual';
    if(mode==='manual')return title(input?.title,240);
    if(mode!=='suggested')throw new Error('Revisa el título del documento.');
    current();
    const project=await result(table('projects').select('id,client_id').eq('id',projectId).maybeSingle());current();
    if(!project||project.id?.toLowerCase()!==projectId.toLowerCase())throw new Error('No se pudo confirmar el proyecto del documento.');
    let service=null;
    if(serviceId!==null){service=await result(table('services').select('id,project_id,firm_key,active').eq('id',serviceId).maybeSingle());current();if(!service||service.id?.toLowerCase()!==serviceId.toLowerCase())throw new Error('No se pudo confirmar el servicio del documento.');}
    const context=documentNamingContext({project,service});
    // No canonical global client code is exposed by the current workspace API.
    // Use the explicit PRJ fallback; never derive fictional initials from a name.
    const suggestion=suggestDocumentTitle({...context,documentName:fileName,date:input.title_date||currentDocumentDate()});
    if(title(input.title,240)!==suggestion.title)throw new Error('La sugerencia del título cambió. Revisa el título antes de subir el archivo.');
    return suggestion.title;
  }
  return Object.freeze({
    async load(){
      const names=Object.keys(FIELDS);
      const rows=await Promise.all(names.map(n=>result(table(n).select(FIELDS[n]))));
      if(rows.some(r=>!Array.isArray(r)))throw new Error('No se pudo consultar la configuración compartida.');
      return Object.fromEntries(names.map((n,i)=>[n,rows[i]]));
    },
    setProjectMember(projectId,userId,active){
      if(typeof active!=='boolean')throw new TypeError('Selecciona un estado de acceso.');
      return result(table('project_members').upsert({project_id:requireId(projectId),user_id:requireId(userId),active},{onConflict:'project_id,user_id'}).select(FIELDS.project_members).single());
    },
    shareTask(projectId,taskId,{stage_id,service_id,active,requires_client_action}){
      if(typeof active!=='boolean'||typeof requires_client_action!=='boolean')throw new TypeError('Selecciona cómo compartir la tarea.');
      return result(table('client_task_shares').upsert({project_id:requireId(projectId),task_id:requireId(taskId),stage_id:requireId(stage_id),service_id:requireId(service_id),active,requires_client_action},{onConflict:'task_id'}).select(FIELDS.client_task_shares).single());
    },
    async uploadDocument(projectId,serviceId,file,input,isCurrent){
      if(typeof isCurrent!=='function')throw new TypeError('Falta el estado de la sesión de subida.');
      const current=()=>{if(!isCurrent())throw new Error('La sesión cambió durante la subida. El archivo privado necesita revisión antes de reintentar.');};
      current();
      requireId(projectId);if(serviceId!==null)requireId(serviceId);
      if(typeof input?.shared_with_client!=='boolean')throw new Error('Indica si se comparte el documento.');
      if(!(file instanceof Blob)||!TYPES.has(file.type)||file.size<1||file.size>MAX_BYTES)throw new Error('Selecciona PDF, PNG o JPEG de hasta 10 MB.');
      const fileName=typeof file.name==='string'?file.name.trim():'';
      if(!fileName||fileName.length>240||/[\\/\x00-\x1f]/.test(fileName)||['.','..'].includes(fileName))throw new Error('El nombre del archivo no es válido.');
      const extensions={'application/pdf':/\.pdf$/i,'image/png':/\.png$/i,'image/jpeg':/\.(jpg|jpeg)$/i};
      if(!extensions[file.type].test(fileName))throw new Error('La extensión del archivo debe coincidir con su formato.');
      const normalizedTitle=await uploadTitle(projectId,serviceId,fileName,input,current);current();
      const id=crypto.randomUUID(),object_path=`${projectId}/${id}/${fileName}`;
      const storage=client.storage?.from(BUCKET);
      if(!storage||typeof storage.upload!=='function')throw new Error('El almacenamiento privado todavía no está configurado.');
      const uploaded=await storage.upload(object_path,file,{upsert:false,contentType:file.type,cacheControl:'0'});
      if(uploaded?.error)throw new Error('No se pudo subir el archivo al almacenamiento privado.');
      current();
      try{
        return await result(table('documents').insert({id,project_id:projectId,service_id:serviceId,title:normalizedTitle,file_name:fileName,media_type:file.type,size_bytes:file.size,bucket_id:BUCKET,object_path,shared_with_client:input.shared_with_client,active:true}).select(FIELDS.documents).single());
      }catch(error){
        current();
        // A response can be lost after the INSERT commits. Confirm the row
        // before considering cleanup, so a valid document never loses its file.
        const confirmation=await table('documents').select(FIELDS.documents).eq('id',id).eq('project_id',projectId).maybeSingle();
        current();
        if(confirmation?.error)throw new Error('El archivo quedó privado y no se pudo confirmar su registro. Solicita revisión antes de reintentar.');
        if(confirmation?.data){
          const row=confirmation.data;
          if(row.id===id&&row.project_id===projectId&&row.bucket_id===BUCKET&&row.object_path===object_path&&Number(row.size_bytes)===file.size)return row;
          throw new Error('El registro del archivo requiere revisión. No se eliminó el archivo privado.');
        }
        const cleanup=typeof storage.remove==='function'?await storage.remove([object_path]):{error:true};
        if(cleanup?.error)throw new Error('El archivo quedó privado, pero su registro no se confirmó. Solicita revisión antes de subirlo otra vez.');
        throw error;
      }
    },
    setDocumentSharing(document,{active,shared_with_client}){
      if(typeof active!=='boolean'||typeof shared_with_client!=='boolean')throw new TypeError('Selecciona el estado del documento.');
      return result(table('documents').update({active,shared_with_client}).eq('id',requireId(document?.id)).eq('project_id',requireId(document?.project_id)).select(FIELDS.documents).single());
    }
  });
}
