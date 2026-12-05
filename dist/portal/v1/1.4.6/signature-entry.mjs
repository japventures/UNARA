/** Read-only selection over the host's authorized Admin snapshot.
 * No signing client, storage download, recipient collection or dispatch action.
 */
export function signatureDocuments(data,projectId){
 const projects=(data?.projects||[]).filter(row=>row.id===projectId&&row.status==='active');
 if(projects.length!==1)return {project:null,documents:[],loaded:false};
 const project=projects[0],source=data?.sharing?.documents;
 if(!Array.isArray(source))return {project,documents:[],loaded:false};
 const services=(data?.services||[]).filter(row=>row.project_id===project.id&&row.active===true);
 const ids=new Map();for(const row of source)ids.set(row.id,(ids.get(row.id)||0)+1);
 const documents=source.filter(row=>{
  if(row.active!==true||row.project_id!==project.id||ids.get(row.id)!==1||row.media_type!=='application/pdf')return false;
  if(typeof row.file_name!=='string'||!row.file_name||row.file_name.length>240||/[\\/\x00-\x1f]/.test(row.file_name)||!/\.pdf$/i.test(row.file_name))return false;
  if(row.bucket_id!=='unara-v1-private'||row.object_path!==`${project.id}/${row.id}/${row.file_name}`||!Number.isInteger(row.size_bytes)||row.size_bytes<1||row.size_bytes>10*1024*1024)return false;
  return row.service_id===null||services.filter(service=>service.id===row.service_id).length===1;
 });
 return {project,documents,loaded:true};
}

export function renderSignatureEntry({root,data,projectId,documentId=null,busy=false,onSelect,onChangeProject,onDocuments,onClose}){
 const doc=root.ownerDocument;
 const el=(tag,props={},...children)=>{const node=doc.createElement(tag);for(const[key,value]of Object.entries(props)){if(key==='text')node.textContent=String(value??'');else if(key==='class')node.className=value;else if(key in node)node[key]=value;else node.setAttribute(key,String(value));}for(const child of children.flat())if(child!=null)node.append(child.nodeType?child:doc.createTextNode(String(child)));return node;};
 const button=(text,action,secondary=true)=>{const node=el('button',{type:'button',text,class:secondary?'secondary':'',disabled:busy||typeof action!=='function'});node.addEventListener('click',()=>{if(!node.disabled)action();});return node;};
 const scope=signatureDocuments(data,projectId),selected=scope.documents.find(row=>row.id===documentId)||null;
 const view=el('section',{class:'unara-signature-entry','aria-label':'Solicitar firmas'});
 view.append(el('div',{class:'portal-heading'},el('div',{},el('h1',{text:'Solicitar firmas'}),el('p',{class:'muted',text:scope.project?.title||'Proyecto no disponible'})),button('Cerrar',onClose)));
 const status=el('section',{class:'card unara-signature-status','aria-label':'Estado de firma electrónica'},el('h2',{text:'Firma electrónica pendiente de conexión'}),el('p',{text:'Todavía no se pueden enviar solicitudes ni firmar documentos desde UNARA.'}),el('p',{class:'muted',text:'La integración con SignWell sigue en preparación. Seleccionar un PDF aquí no crea una solicitud, no lo comparte y no lo envía al proveedor.'}));
 view.append(status);
 if(!scope.project){view.append(el('p',{role:'status',text:'El proyecto ya no está disponible en este espacio.'}),button('Elegir proyecto',onChangeProject));root.replaceChildren(view);return;}
 const card=el('section',{class:'card unara-signature-document','aria-label':'Documento para firma'},el('h2',{text:'Documento para firma'}));
 if(!scope.loaded)card.append(el('p',{role:'status',text:'No se pudo consultar la lista de documentos. Usa Actualizar para volver a consultar.'}));
 else{
  const select=el('select',{name:'signature-document','aria-label':'PDF para firma',disabled:busy||scope.documents.length===0});
  select.append(el('option',{value:'',text:'Selecciona un PDF'}));
  for(const row of scope.documents)select.append(el('option',{value:row.id,text:row.title||row.file_name}));
  select.value=selected?.id||'';
  select.addEventListener('change',()=>{if(!select.disabled)onSelect?.(select.value);});
  card.append(el('label',{},'PDF para firma',select));
  if(!scope.documents.length)card.append(el('p',{class:'muted',text:'No hay PDF activos disponibles en este proyecto y empresa.'}));
  if(selected){
   const service=(data.services||[]).find(row=>row.id===selected.service_id&&row.project_id===scope.project.id&&row.active===true);
   const details=el('dl',{class:'unara-signature-details'});
   for(const[label,value]of [['Archivo',selected.file_name],['Servicio',service?.title||'General del proyecto'],['Acceso actual',selected.shared_with_client===true?'Compartido con el cliente':'Interno']])details.append(el('dt',{text:label}),el('dd',{text:value}));
   card.append(details);
  }
  card.append(el('p',{class:'field-help',text:'Sólo se muestran PDF activos de hasta 10 MB del espacio actual. La selección es temporal y se descarta al salir.'}));
 }
 const send=button('Enviar solicitud',null,false);send.disabled=true;send.setAttribute('aria-disabled','true');send.setAttribute('aria-describedby','unara-signature-send-help');send.setAttribute('title','Firma electrónica pendiente de conexión');
 card.append(el('div',{class:'row'},button('Ver documentos del proyecto',onDocuments),button('Cambiar proyecto',onChangeProject)),el('div',{class:'unara-signature-send'},send,el('p',{id:'unara-signature-send-help',class:'field-help',text:'El envío se habilitará al conectar y verificar el servicio de firma.'})));
 view.append(card);root.replaceChildren(view);
}
