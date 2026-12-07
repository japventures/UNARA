const UUID=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const firms=new Set(['vision_accounts','legalkey','northreach','amplify','umber','smartketing','casa_norte']);
const uuid=v=>typeof v==='string'&&UUID.test(v);
const object=v=>v&&typeof v==='object'&&!Array.isArray(v);
const canonical=v=>Array.isArray(v)?v.map(canonical):object(v)?Object.fromEntries(Object.keys(v).sort().map(k=>[k,canonical(v[k])])):v;
const same=(a,b)=>JSON.stringify(canonical(a))===JSON.stringify(canonical(b));
function requiredClientContact(input){
 const invalid=message=>{const error=Error(message);error.confirmedRejection=true;throw error;};
 if(!object(input))invalid('Revisa los datos del cliente.');
 const email=typeof input.email==='string'?input.email.trim():'',phone=typeof input.phone==='string'?input.phone.trim():'';
 if(!email||!phone)invalid('El correo y el teléfono del cliente son obligatorios.');
 if(email.length>254||/[\u0000-\u001f\u007f]/.test(input.email)||!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email))invalid('Escribe un correo válido.');
 if(phone.length>40||/[\u0000-\u001f\u007f]/.test(input.phone)||!/^[+\d][\d\s()+.\-]*$/.test(phone)||phone.replace(/\D/g,'').length<5)invalid('Escribe un teléfono válido.');
 return {...input,email,phone};
}
export function createWorkspaceData(client){
 if(typeof client?.rpc!=='function')throw TypeError('Falta el cliente de datos.');
 async function rpc(name,args){
  const r=await client.rpc(name,args);
  if(r.error){let message=r.error.code==='42501'?'Tu sesión o tus permisos ya no permiten esta operación. Vuelve a iniciar sesión.':r.error.code==='40001'?'La información cambió. Actualiza y revisa antes de guardar.':['22023','23514','23503','23505','P0001'].includes(r.error.code)?r.error.message||'Revisa los datos seleccionados.':'No se pudo confirmar la operación. Actualiza antes de reintentar.';const error=Error(message);error.code=r.error.code;error.denied=r.error.code==='42501';error.conflict=['40001','40P01'].includes(r.error.code);error.confirmedRejection=['42501','40001','22023','23514','23503','23505','P0001','40P01'].includes(r.error.code);throw error;}
  if(!object(r.data))throw Error('La respuesta del servidor está incompleta. Actualiza antes de continuar.');return r.data;
 }
 const checkId=(id)=>{if(!uuid(id))throw Error('Referencia no válida.');};
 return {
  async load(){const dto=await rpc('unara_v1_load_workspace_dependencies');for(const key of ['clients','contacts','templates','instances','notes'])if(!Array.isArray(dto[key]))throw Error('No se pudo consultar el catálogo y el directorio.');if(dto.clients.some(x=>!uuid(x.id)||typeof x.display_name!=='string')||dto.contacts.some(x=>!uuid(x.id)||!uuid(x.client_id)||typeof x.display_name!=='string')||dto.templates.some(x=>!uuid(x.id)||!firms.has(x.firm_key)||!Array.isArray(x.stages)||!Number.isSafeInteger(x.revision))||dto.instances.some(x=>!uuid(x.service_id)||!uuid(x.template_id)||!['active','contracted','undecided'].includes(x.state))||dto.notes.some(x=>!uuid(x.id)||!uuid(x.project_id)||typeof x.body!=='string'))throw Error('La lectura del directorio está incompleta.');return dto;},
  async createClient(id,input){checkId(id);const p=requiredClientContact(input);const row=await rpc('unara_v1_create_client',{p_id:id,p_input:p});if(row.id!==id||row.display_name!==p.display_name.trim()||row.kind!==p.kind)throw Error('No se pudo confirmar el cliente creado. Actualiza y busca el registro antes de reintentar.');return row;},
  async createContact(id,clientId,input){checkId(id);checkId(clientId);const row=await rpc('unara_v1_create_contact',{p_id:id,p_client_id:clientId,p_input:{...input}});if(row.id!==id||row.client_id!==clientId||row.display_name!==input.display_name.trim())throw Error('No se pudo confirmar el contacto. Actualiza antes de reintentar.');return row;},
  async saveTemplate(id,expected,input){checkId(id);if(!Number.isSafeInteger(expected)||expected<0)throw Error('Actualiza la plantilla antes de guardar.');const payload={firm_key:input.firm_key,code:input.code.trim(),title:input.title.trim(),duration_days:input.duration_days??null,stages:structuredClone(input.stages),active:input.active!==false,published:input.published===true};const row=await rpc('unara_v1_save_template_dependencies',{p_id:id,p_expected_revision:expected,p_input:payload});if(row.id!==id||row.firm_key!==payload.firm_key||row.code!==payload.code||row.title!==payload.title||row.duration_days!==payload.duration_days||row.active!==payload.active||row.published!==payload.published||!same(row.stages,payload.stages))throw Error('La plantilla fue recibida, pero falta confirmar todos sus datos. Actualiza antes de guardar otra vez.');return row;},
  async setService(id,projectId,template,selection,revision=0){checkId(id);checkId(projectId);checkId(template.id);if(!['active','contracted','undecided'].includes(selection.state))throw Error('Selecciona un estado.');const dto=await rpc('unara_v1_set_project_service',{p_id:id,p_project_id:projectId,p_template_id:template.id,p_template_revision:template.revision,p_state:selection.state,p_start_on:selection.start_on||null,p_expected_revision:revision});if(!object(dto.service)||!object(dto.instance)||dto.service.id!==id||dto.service.project_id!==projectId||dto.service.template_id!==template.id||dto.instance.service_id!==id||dto.instance.template_id!==template.id||dto.instance.state!==selection.state||dto.service.active!==(selection.state==='active'))throw Error('No se pudo confirmar el servicio. Actualiza y revisa antes de reintentar.');return dto;},
  async createNote(id,projectId,body){checkId(id);checkId(projectId);const row=await rpc('unara_v1_create_project_note',{p_id:id,p_project_id:projectId,p_body:body.trim()});if(row.id!==id||row.project_id!==projectId||row.body!==body.trim())throw Error('No se pudo confirmar la nota. Actualiza antes de reintentar.');return row;}
 };
}
