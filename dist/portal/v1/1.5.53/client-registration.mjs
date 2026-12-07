import {renderClientPicker} from '../1.5.47/client-picker.mjs';

/** Independent client intake. The host owns all authorized snapshots, drafts,
 * request IDs, persistence and confirmation. No project is created or assigned
 * implicitly by registering a client. */
const UUID=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const uuid=value=>typeof value==='string'&&UUID.test(value);
const text=value=>typeof value==='string'?value:'';
const object=value=>value!==null&&typeof value==='object'&&!Array.isArray(value);
const fold=value=>text(value).normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLocaleLowerCase('es');
let sequence=0;

export function renderClientRegistration({document,phase='form',contactsOnly=false,client=null,contacts=[],contactId=null,contactDraft={},projects=[],draft={},selectedProjectId=null,busy=false,uncertain=false,message='',originProjectId=null,onDraft,onContactDraft,onContactChange,onCreateContact,onSave,onCancel,onNow,onLater,onProjectSelect,onAssign,onCreateProject,onRefresh,onRetry}={}){
 if(!document?.createElement||!['form','saved','projects'].includes(phase))throw new TypeError('Falta el registro de cliente.');
 const el=(tag,props={},...children)=>{const node=document.createElement(tag);for(const[key,value]of Object.entries(props)){if(key==='text')node.textContent=String(value??'');else if(key==='class')node.className=value;else if(key in node)node[key]=value;else node.setAttribute(key,String(value));}for(const child of children.flat())if(child!=null)node.append(child.nodeType?child:document.createTextNode(String(child)));return node;};
 const prefix='registration-'+(++sequence),locked=busy||uncertain;
 const root=el('section',{class:'unara-client-registration','aria-label':'Registro de cliente','aria-busy':busy?'true':'false'});
 const button=(label,callback,{primary=false,disabled=false,action}={})=>{const node=el('button',{type:'button',class:primary?'ucr-primary':'ucr-secondary',text:label,disabled:disabled||typeof callback!=='function'});if(action)node.setAttribute('data-registration-action',action);node.addEventListener('click',()=>{if(!node.disabled)callback();});return node;};
 const heading=el('header',{class:'ucr-heading'},el('p',{class:'ucr-kicker',text:'UNARA · Clientes'}),el('h1',{text:phase==='form'?'Nuevo cliente':phase==='saved'?'Cliente registrado':'Asignar cliente a un proyecto',tabIndex:-1}),el('p',{class:'ucr-muted',text:phase==='form'?'Registra al Client: la persona o entidad que contrata. Después podrás agregar su Contact person.':phase==='saved'?'El cliente quedó registrado de forma independiente.':'Elige explícitamente un expediente existente o crea uno nuevo.'}));root.append(heading);
 if(message)root.append(el('p',{class:'ucr-message',role:uncertain?'alert':'status',text:message}));
 if(uncertain){
  root.append(el('section',{class:'ucr-recovery'},el('h2',{text:'Falta confirmar el resultado'}),el('p',{class:'ucr-muted',text:'Los datos se conservaron. Actualiza la consulta o reintenta de forma explícita el mismo guardado; no se enviará otro automáticamente.'}),el('div',{class:'ucr-actions'},button('Actualizar',onRefresh,{disabled:busy,action:'refresh-registration'}),button('Reintentar guardado',onRetry,{primary:true,disabled:busy,action:'retry-registration'}))));
 }
 if(phase==='form'){
  const picker=renderClientPicker({document,creationOnly:true,clients:[],contacts:[],value:{client_id:null,contact_id:null},busy:locked,draft:{mode:'new_client',client:object(draft)?draft:{}},onDraft:typeof onDraft==='function'?value=>onDraft({...value.client}):undefined,onCreateClient:typeof onSave==='function'?input=>onSave(input):undefined,onCancelCreate:typeof onCancel==='function'?()=>onCancel():undefined});
  root.append(picker);return root;
 }
 const clientValid=object(client)&&uuid(client.id)&&Boolean(text(client.display_name).trim());
 if(!clientValid){root.append(el('section',{class:'ucr-card'},el('h2',{text:'Cliente no confirmado'}),el('p',{class:'ucr-muted',text:'Actualiza la consulta antes de asociar proyectos.'}),button('Actualizar',onRefresh,{disabled:busy,action:'refresh-registration'})));return root;}
 root.append(el('section',{class:'ucr-client'},el('p',{class:'ucr-kicker',text:'Cliente registrado'}),el('strong',{text:client.display_name}),el('span',{class:'ucr-badge',text:client.kind==='business'?'Business entity':'Individual'})));
 if(phase==='projects'){
  const contact=(Array.isArray(contacts)?contacts:[]).find(row=>row.id===contactId&&row.client_id===client.id&&row.active!==false&&row.status!=='archived');
  root.append(el('p',{class:'ucr-muted ucr-contact-help',text:contact?'Contact person para el proyecto: '+contact.display_name:client.kind==='individual'?'Contact person: el cliente, salvo que el proyecto ya tenga otro contacto asignado.':'Sin Contact person seleccionado; se conservará el que ya tenga el proyecto.'}));
 }
 if(phase==='saved'){
  const contactEditorOpen=contactDraft?.mode==='new_contact';
  root.append(renderClientPicker({document,clients:[client],contacts,value:{client_id:client.id,contact_id:contactId},busy:locked,contactOnly:true,draft:contactDraft,
   onDraft:onContactDraft,onChange:next=>onContactChange?.(next.contact_id),onCreateContact:typeof onCreateContact==='function'?(_,input)=>onCreateContact(input):undefined}));
  root.append(el('p',{class:'ucr-muted ucr-contact-help',text:client.kind==='individual'?'Si coordinamos directamente con el cliente, usa su ficha; no hace falta registrar a la misma persona otra vez. Agrega un contacto sólo si es alguien distinto.':'Agrega a la persona con quien coordinamos dentro de esta entidad. Podrás tener varios contactos y elegir uno para cada proyecto.'}));
  if(contactsOnly){root.append(el('div',{class:'ucr-actions'},button('Volver a Clientes',onLater,{disabled:locked||contactEditorOpen,action:'registration-later'})));return root;}
  root.append(el('section',{class:'ucr-card ucr-question'},el('h2',{text:'¿Deseas agregar este cliente a un proyecto ahora o más adelante?'}),el('p',{class:'ucr-muted',text:'Puedes conservar su ficha sin asociarla a un proyecto.'}),el('div',{class:'ucr-actions'},button('Más adelante',onLater,{disabled:locked||contactEditorOpen,action:'registration-later'}),button('Agregar a un proyecto',onNow,{primary:true,disabled:locked||contactEditorOpen,action:'registration-now'}))));return root;
 }

 // Only unique active projects from the supplied snapshot are considered.
 const known=new Map(),duplicates=new Set();for(const row of Array.isArray(projects)?projects:[]){if(!object(row)||!uuid(row.id)||row.status!=='active')continue;if(known.has(row.id))duplicates.add(row.id);known.set(row.id,row);}for(const key of duplicates)known.delete(key);
 const same=row=>row.client_id===client.id,eligible=row=>Boolean(row)&&(row.client_id===null||same(row));
 let selection=typeof selectedProjectId==='string'?selectedProjectId:null,query='';
 const search=el('input',{type:'search',id:prefix+'-search',placeholder:'Buscar proyecto',autocomplete:'off',disabled:locked});search.setAttribute('data-registration-field','project-search');search.addEventListener('keydown',event=>{if(event.key==='Enter')event.preventDefault();});
 const count=el('p',{class:'ucr-muted','aria-live':'polite'}),body=el('tbody',{}),table=el('table',{class:'ucr-projects'},el('thead',{},el('tr',{},...['Elegir','Proyecto','Disponibilidad'].map(label=>el('th',{scope:'col',text:label})))),body);
 const selectedLabel=el('p',{class:'ucr-selection',role:'status'});
 const assign=button('Asignar cliente',()=>{const row=known.get(selection);if(!locked&&eligible(row))onAssign(selection);},{primary:true,disabled:true,action:'assign-registered-client'});
 function updateSelection(){const row=known.get(selection),valid=eligible(row);assign.disabled=locked||!valid||typeof onAssign!=='function';selectedLabel.textContent=valid?'Proyecto elegido: '+(text(row.title)||'Proyecto sin nombre'):'Ningún proyecto disponible seleccionado.';}
 function renderRows(){
  const tokens=fold(query).split(/\s+/).filter(Boolean),matches=[...known.values()].filter(row=>tokens.every(token=>fold(text(row.title)).includes(token))).sort((a,b)=>text(a.title).localeCompare(text(b.title),'es')||a.id.localeCompare(b.id));
  body.replaceChildren(...matches.map(row=>{
   const available=eligible(row),radio=el('input',{type:'radio',name:prefix+'-project',value:row.id,checked:selection===row.id&&available,disabled:locked||!available||typeof onProjectSelect!=='function','aria-label':'Elegir '+(text(row.title)||'Proyecto sin nombre')});radio.setAttribute('data-registration-field','project-'+row.id);
   radio.addEventListener('change',()=>{if(locked||radio.disabled||!radio.checked||!eligible(row))return;selection=row.id;updateSelection();onProjectSelect(row.id);});
   const title=el('td',{},el('strong',{text:text(row.title)||'Proyecto sin nombre'}),row.id===originProjectId?el('span',{class:'ucr-badge',text:'Proyecto actual'}):null);
   const caption=same(row)?(row.contact_id?'Ya vinculado · Se conserva su contacto actual':'Ya vinculado a este cliente'):row.client_id===null?'Disponible':row.client_id===undefined?'Asignación no confirmada':'Ya tiene cliente';
   return el('tr',{class:available?'':'ucr-ineligible'},el('td',{},radio),title,el('td',{},el('span',{class:available?'ucr-status is-available':'ucr-status',text:caption})));
  }));
  count.textContent=matches.length===1?'1 proyecto encontrado':matches.length+' proyectos encontrados';
  if(!matches.length)body.append(el('tr',{},el('td',{colSpan:3,text:'No hay proyectos activos con esta búsqueda.'})));
  updateSelection();
 }
 search.addEventListener('input',()=>{query=search.value;renderRows();});
 const list=el('section',{class:'ucr-card'},el('h2',{text:'Proyectos existentes'}),el('label',{class:'ucr-field',htmlFor:search.id},el('span',{text:'Buscar por nombre'}),search),count,el('div',{class:'ucr-table-wrap',tabIndex:0,role:'region','aria-label':'Proyectos activos; desplazamiento horizontal'},table),selectedLabel);
 const actions=el('div',{class:'ucr-actions'},button('Más adelante',onLater,{disabled:locked,action:'registration-later'}),typeof onCreateProject==='function'?button('Crear proyecto',onCreateProject,{disabled:locked,action:'registration-new-project'}):null,assign);list.append(actions);
 if(typeof onRefresh==='function'&&!uncertain)list.append(button('Actualizar proyectos',onRefresh,{disabled:busy,action:'refresh-registration-projects'}));root.append(list);renderRows();return root;
}
