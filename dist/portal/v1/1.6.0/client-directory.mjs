import {renderClientDirectory as renderClientProfile} from '../1.5.53/client-directory.mjs';
// The server-authorized directory snapshot remains the only data source.
// Contact persons are CRM records. This renderer never grants portal access.
const text=v=>typeof v==='string'?v:'';
const label=v=>text(v?.display_name)||'Sin nombre';
const UUID=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const fold=v=>text(v).normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLocaleLowerCase('es');
const valid=v=>v&&typeof v==='object'&&UUID.test(v.id);
function unique(rows){const map=new Map(),duplicates=new Set();for(const row of Array.isArray(rows)?rows:[]){if(!valid(row))continue;if(map.has(row.id))duplicates.add(row.id);map.set(row.id,row);}for(const key of duplicates)map.delete(key);return [...map.values()];}
function related(snapshot,personId){
 const links=unique(snapshot.contacts).filter(row=>row.person_id===personId);
 const clients=new Map(unique(snapshot.clients).map(row=>[row.id,row]));
 const projects=unique(snapshot.projects);
 return links.filter(row=>clients.has(row.client_id)).map(row=>({contact:row,client:clients.get(row.client_id),projects:projects.filter(project=>project.client_id===row.client_id&&project.contact_id===row.id)}));
}
export function contactDirectoryRows(snapshot={},query=''){
 const terms=fold(query).split(/\s+/).filter(Boolean);
 return unique(snapshot.people).map(person=>({person,links:related(snapshot,person.id)})).filter(({person,links})=>terms.every(term=>fold([label(person),person.email,person.phone,...links.map(link=>label(link.client))].join(' ')).includes(term))).sort((a,b)=>label(a.person).localeCompare(label(b.person),'es')||a.person.id.localeCompare(b.person.id));
}
export function renderClientDirectory(options={}){
 const {document,view={},status='idle',busy=false,pending=false,onView,onOpenProject,onCreateContact,onEdit,onMerge}=options;
 if(!document?.createElement)throw TypeError('Falta el documento del directorio.');
 const folder=view.folder==='contacts'?'contacts':'clients',editing=Boolean(view.editing)||view.linking===true,ready=status==='ready',locked=busy||pending||!ready;
 const el=(tag,props={},...children)=>{const node=document.createElement(tag);for(const[k,v]of Object.entries(props)){if(k==='text')node.textContent=String(v??'');else if(k==='class')node.className=v;else if(k in node)node[k]=v;else node.setAttribute(k,String(v));}for(const child of children.flat())if(child!=null)node.append(child.nodeType?child:document.createTextNode(String(child)));return node;};
 const button=(caption,action,disabled=false,key)=>{const node=el('button',{type:'button',class:'ucd-secondary',text:caption,disabled:locked||disabled||typeof action!=='function'});if(key)node.setAttribute('data-client-directory-action',key);node.addEventListener('click',()=>{if(!node.disabled)action();});return node;};
 const nav=el('nav',{class:'ucd-tabs unara-menu2','aria-label':'Clientes y contactos','data-menu2':'clients'});
 for(const[key,caption]of [['clients','Clientes'],['contacts','Contactos']]){const node=button(caption,()=>onView?.({folder:key,selectedClientId:null,selectedPersonId:null,query:'',tab:'details',linking:false,linkDraft:{personId:null,role_label:''}}),editing,'folder-'+key);node.setAttribute('aria-current',key===folder?'page':'false');nav.append(node);}
 if(folder==='clients'||editing){const root=renderClientProfile(options);root.prepend(nav);if(folder==='clients'&&!editing&&typeof onMerge==='function'){const selected=(options.clients||[]).find(row=>row.id===view.selectedClientId);if(selected)root.querySelector('.ucd-heading .ucd-actions')?.append(button('Revisar duplicados',()=>onMerge({kind:'client',id:selected.id,revision:selected.revision}),false,'review-client-duplicates'));}if(folder==='contacts')root.prepend(el('p',{class:'ucd-muted',text:'Contactos · edición del vínculo con el cliente seleccionado'}));return root;}
 const root=el('section',{class:'unara-client-directory','aria-label':'Contactos','aria-busy':busy||status==='loading'?'true':'false'});
 root.append(nav);
 const reload=el('button',{type:'button',class:'ucd-secondary',text:'Actualizar',disabled:busy||status==='loading'||typeof options.onReload!=='function'});reload.addEventListener('click',()=>{if(!reload.disabled)options.onReload();});
 root.append(el('header',{class:'ucd-heading'},el('div',{},el('h1',{text:'Contactos',tabIndex:-1}),el('p',{class:'ucd-muted',text:'Personas vinculadas a clientes y proyectos. Una persona puede colaborar con varios clientes.'})),el('div',{class:'ucd-actions'},reload)));
 if(options.message)root.append(el('p',{class:'ucd-message',role:'status',text:options.message}));
 if(pending&&typeof options.onRetry==='function'){const retry=el('button',{type:'button',class:'ucd-secondary',text:'Consultar o reintentar guardado pendiente',disabled:busy||status==='loading'});retry.addEventListener('click',()=>{if(!retry.disabled)options.onRetry();});root.append(retry);}
 if(!ready){root.append(el('p',{class:'ucd-muted',role:status==='error'?'alert':'status',text:status==='error'?'No se pudo confirmar el directorio. Vuelve a consultar.':status==='loading'?'Consultando contactos…':'El directorio todavía no está disponible.'}));return root;}
 const snapshot={people:options.people,contacts:options.contacts,clients:options.clients,projects:options.projects},clients=unique(options.clients).sort((a,b)=>label(a).localeCompare(label(b),'es')||a.id.localeCompare(b.id));
 const allRows=contactDirectoryRows(snapshot),selected=allRows.find(row=>row.person.id===view.selectedPersonId);
 const table=(head,rows,title)=>el('div',{class:'ucd-table-wrap',tabIndex:0,role:'region','aria-label':title},el('table',{class:'ucd-table'},el('thead',{},el('tr',{},head.map(caption=>el('th',{scope:'col',text:caption})))),el('tbody',{},rows)));
 const td=value=>value?.nodeType?el('td',{},value):el('td',{text:String(value??'')||'—'});
 const openPerson=id=>onView?.({folder:'contacts',selectedPersonId:id,selectedClientId:null,tab:'details'});
 const openClient=id=>onView?.({folder:'clients',selectedClientId:id,selectedPersonId:null,tab:'contacts'});
 if(UUID.test(view.selectedPersonId||'')&&!selected){root.append(el('p',{class:'ucd-message',role:'alert',text:'La persona ya no está disponible en esta lectura.'}),button('Todos los contactos',()=>openPerson(null)));return root;}
 if(selected){
  const {person,links}=selected;
  root.append(button('Todos los contactos',()=>openPerson(null),false,'all-contacts'));
  root.append(el('section',{class:'ucd-card'},el('h2',{text:label(person)}),el('dl',{class:'ucd-facts'},el('dt',{text:'Email'}),el('dd',{text:person.email||'—'}),el('dt',{text:'Mobile phone'}),el('dd',{text:person.phone||'—'})),el('p',{class:'ucd-muted',text:'Email y celular son datos compartidos de esta persona. El rol o relación se configura para cada cliente. Los firmantes se eligen expresamente para cada contrato.'})));
  const editLink=link=>{if(locked||editing||typeof onEdit!=='function')return;onView?.({folder:'contacts',selectedPersonId:person.id,selectedClientId:link.contact.client_id,tab:'contacts'});const row=link.contact;onEdit({type:'contact',id:row.id,expectedRevision:row.revision},{display_name:row.display_name,email:row.email,phone:row.phone,role_label:row.role_label});};
  root.append(el('section',{class:'ucd-card'},el('h2',{text:'Clientes vinculados'}),links.length?table(['Cliente','Role / relationship','Proyectos como contacto','Acciones'],links.map(link=>el('tr',{},td(button(label(link.client),()=>openClient(link.client.id))),td(link.contact.role_label),td(String(link.projects.length)),td(button('Editar contacto',()=>editLink(link),!Number.isSafeInteger(link.contact.revision)||typeof onEdit!=='function','edit-person-link-'+link.contact.id)))),'Clientes del contacto'):el('p',{class:'ucd-empty',text:'No hay clientes vinculados a esta persona.'})));
  const projects=links.flatMap(link=>link.projects.map(project=>({project,client:link.client}))).sort((a,b)=>text(a.project.title).localeCompare(text(b.project.title),'es')||a.project.id.localeCompare(b.project.id));
  root.append(el('section',{class:'ucd-card'},el('h2',{text:'Proyectos vinculados'}),projects.length?table(['Proyecto','Cliente'],projects.map(({project,client})=>el('tr',{},td(button(text(project.title)||'Proyecto sin nombre',()=>onOpenProject?.(project.id),typeof onOpenProject!=='function','open-person-project-'+project.id)),td(label(client)))),'Proyectos del contacto'):el('p',{class:'ucd-empty',text:'Esta persona todavía no está asignada como contacto de un proyecto.'})));
  if(typeof onMerge==='function')root.append(button('Revisar duplicados',()=>onMerge({kind:'person',id:person.id,revision:person.revision}),false,'review-person-duplicates'));
  return root;
 }
 const createClient=el('select',{'aria-label':'Cliente del nuevo contacto',disabled:locked||!clients.length},el('option',{value:'',text:'Selecciona un cliente'}),...clients.map(client=>el('option',{value:client.id,text:label(client)})));
 const create=button('Nuevo contacto',()=>{if(clients.some(client=>client.id===createClient.value))onCreateContact?.(createClient.value);},true,'create-contact');
 createClient.addEventListener('change',()=>{create.disabled=locked||typeof onCreateContact!=='function'||!clients.some(client=>client.id===createClient.value);});
 root.append(el('section',{class:'ucd-card'},el('div',{class:'ucd-card-heading'},el('h2',{text:'Nuevo contacto'}),el('div',{class:'ucd-card-actions'},createClient,create)),el('p',{class:'ucd-muted',text:'Elige el cliente al que vincularás a la persona. Registrar un contacto no crea una cuenta de acceso ni envía invitaciones.'})));
 const search=el('input',{type:'search',value:text(view.contactQuery),placeholder:'Nombre, email, celular o cliente','aria-label':'Buscar contactos',disabled:locked,autocomplete:'off'});
 search.setAttribute('data-client-directory-field','contact-query');
 const count=el('p',{class:'ucd-muted','aria-live':'polite'}),body=el('div',{});
 const show=()=>{const rows=contactDirectoryRows(snapshot,search.value);count.textContent=rows.length+' contacto(s)';body.replaceChildren(rows.length?table(['Contacto','Email','Mobile phone','Clientes','Proyectos'],rows.map(({person,links})=>el('tr',{},td(button(label(person),()=>openPerson(person.id),false,'open-person-'+person.id)),td(person.email),td(person.phone),td(links.map(link=>label(link.client)).join(' · ')),td(String(links.reduce((total,link)=>total+link.projects.length,0))))),'Directorio de contactos'):el('p',{class:'ucd-empty',text:allRows.length?'No hay contactos que coincidan con la búsqueda.':'Todavía no hay contactos registrados.'}));};
 search.addEventListener('input',()=>{show();onView?.({contactQuery:search.value});});root.append(search,count,body);show();return root;
}
