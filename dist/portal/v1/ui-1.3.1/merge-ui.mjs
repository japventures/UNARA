import {PROFILE_FIELDS} from './merge-dto.mjs';
import {mergeFieldLabel,mergeImpactSummary,mergeRoleConflicts,mergeChoicesReady,pageRows} from './merge-view-model.mjs';
const text=v=>typeof v==='string'?v:'';
const name=row=>text(row?.display_name)||'Sin nombre';
const fold=v=>text(v).normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLocaleLowerCase('es');
const value=v=>text(v)||'—';
let sequence=0;
function dateLabel(iso){try{return new Intl.DateTimeFormat('es-MX',{dateStyle:'medium',timeStyle:'short',timeZone:'America/Mexico_City'}).format(new Date(iso));}catch{return 'Por confirmar';}}
export function renderMergeWorkspace({document,state={},view={},contextReady=false,capabilities=null,busy=false,blocked=false,onExit,onKind,onQuery,onToggleSource,onSurvivor,onPreview,onChoice,onReason,onPrepare,onConfirmChoice,onConfirm,onConsult,onReload,onDiscard,onImpactPage,sourceAllowed}={}){
 if(!document?.createElement)throw TypeError('Falta el documento de la fusión.');
 const prefix='ucrm-'+(++sequence);let operable=contextReady&&capabilities?.can_preview===true&&!busy&&!blocked;
 const el=(tag,props={},...children)=>{const node=document.createElement(tag);for(const[k,v]of Object.entries(props)){if(k==='text')node.textContent=String(v??'');else if(k==='class')node.className=v;else if(k in node)node[k]=v;else node.setAttribute(k,String(v));}for(const child of children.flat())if(child!=null)node.append(child.nodeType?child:document.createTextNode(String(child)));return node;};
 const button=(caption,action,{disabled=false,key,always=false,primary=false}={})=>{const node=el('button',{type:'button',class:primary?'ucd-primary':'ucd-secondary',text:caption,disabled:disabled||(!always&&!operable)||typeof action!=='function'});if(key)node.setAttribute('data-merge-action',key);node.addEventListener('click',()=>{if(!node.disabled)action();});return node;};
 const root=el('section',{class:'unara-client-directory unara-crm-merge','aria-label':'Fusionar registros CRM','aria-busy':busy?'true':'false'});
 root.append(el('header',{class:'ucd-heading'},el('div',{},el('h1',{text:'Fusionar registros de CRM',tabIndex:-1}),el('p',{class:'ucd-muted',text:'Consolida fichas de clientes o contactos y revisa todos sus vínculos antes de confirmar.'})),button('Volver al directorio',onExit,{always:true,key:'exit'})));
 if(!contextReady){root.append(el('p',{class:'ucd-message',role:'status',text:'Comprueba tu sesión y acceso para continuar.'}));return root;}
 if(state.message)root.append(el('p',{class:'ucd-message',role:state.phase==='error'?'alert':'status',text:state.message}));
 const kind=state.kind==='person'?'person':'client',caption=kind==='client'?'clientes':'contactos',directory=state.directory,preview=state.preview,plan=state.plan;
 if(state.phase==='loading'){root.append(el('p',{role:'status',text:'Consultando las fichas y sus vínculos…'}));return root;}
 if(state.phase==='error'&&!state.pending){root.append(button('Volver a consultar',onReload,{always:true,disabled:busy,key:'reload'}));return root;}
 if(state.phase==='unknown'){
  root.append(el('section',{class:'ucd-card'},el('h2',{text:'Resultado pendiente de confirmar'}),el('p',{text:'La operación puede seguir en curso. Consulta su estado antes de preparar o confirmar otra fusión.'}),button('Consultar estado',onConsult,{always:true,disabled:busy,key:'consult'})));
  return root;
 }
 if(state.phase==='applied'){
  const receipt=state.receipt;
  root.append(el('section',{class:'ucd-card'},el('h2',{text:'Fusión confirmada'}),el('p',{role:'status',text:receipt?'Se consolidaron '+receipt.member_ids.length+' fichas. Los vínculos originales se conservaron.':'La fusión fue confirmada por el servidor.'}),el('p',{class:'ucd-muted',text:receipt?'Aplicada: '+dateLabel(receipt.applied_at):''}),button('Consultar directorio actualizado',onReload,{key:'reload'})));
  return root;
 }
 if(capabilities?.can_preview!==true){root.append(el('p',{class:'ucd-muted',role:'status',text:'La fusión de registros todavía no está habilitada.'}));return root;}
 if(capabilities?.enabled!==true)root.append(el('p',{class:'ucd-muted',role:'status',text:'Puedes revisar y preparar comparaciones. La confirmación de fusiones sigue deshabilitada.'}));
 if(state.phase==='stale'){root.append(el('section',{class:'ucd-card'},el('h2',{text:'La preparación requiere una nueva comparación'}),el('p',{text:'No se confirmará este plan con información desactualizada.'}),button('Descartar preparación y volver a comparar',onDiscard,{key:'discard'})));return root;}
 if(!directory){root.append(el('p',{class:'ucd-message',role:'alert',text:'Falta recuperar el directorio completo. Vuelve a consultar.'}),button('Consultar directorio',onReload,{key:'reload'}));return root;}
 const allowedSource=id=>{try{return typeof sourceAllowed==='function'&&sourceAllowed(kind,id)===true;}catch{return false;}};
 const canonical=(kind==='client'?directory.clients:directory.people).filter(row=>allowedSource(row.id));
 const previewSourcesReady=!preview||preview.source_ids.every(allowedSource)&&allowedSource(preview.survivor_id);
 operable=operable&&previewSourcesReady;
 if(!previewSourcesReady)root.append(el('p',{class:'ucd-message',role:'status',text:'La selección incluye fichas archivadas o no disponibles. Vuelve a consultar antes de continuar.'}),button('Volver a consultar',onReload,{always:true,disabled:busy||blocked,key:'reload'}));
 const clientsById=new Map(directory.source_clients.map(row=>[row.id,row])),peopleById=new Map(directory.source_people.map(row=>[row.id,row])),clientRootsById=new Map(directory.clients.map(row=>[row.id,row])),personRootsById=new Map(directory.people.map(row=>[row.id,row])),contactsById=new Map(directory.source_contacts.map(row=>[row.id,row]));
 const table=(titles,rows,label)=>el('div',{class:'ucd-table-wrap',tabIndex:0,role:'region','aria-label':label},el('table',{class:'ucd-table'},el('thead',{},el('tr',{},titles.map(title=>el('th',{scope:'col',text:title})))),el('tbody',{},rows)));
 const td=child=>child?.nodeType?el('td',{},child):el('td',{text:String(child??'')||'—'});
 const pages=(key,rows,titles,rowBuilder,label)=>{const page=pageRows(rows,view.pages?.[key]);const section=el('section',{class:'ucd-card'},el('h3',{text:label}),el('p',{class:'ucd-muted',text:page.total+' registro(s) · página '+(page.page+1)+' de '+(page.last+1)}),page.total?table(titles,page.rows.map(rowBuilder),label):el('p',{class:'ucd-empty',text:'Sin registros afectados en esta sección.'}));if(page.last>0)section.append(el('div',{class:'ucd-actions'},button('Anterior',()=>onImpactPage?.(key,page.page-1),{disabled:page.page===0,key:'page-'+key+'-previous'}),button('Siguiente',()=>onImpactPage?.(key,page.page+1),{disabled:page.page===page.last,key:'page-'+key+'-next'})));return section;};
 if(state.phase==='select'||!preview){
  const tabs=el('nav',{class:'ucd-tabs','aria-label':'Tipo de registro'});
  for(const[key,label]of [['client','Clientes'],['person','Contactos']]){const tab=button(label,()=>onKind?.(key),{key:'kind-'+key});tab.setAttribute('aria-current',key===kind?'page':'false');tabs.append(tab);}root.append(tabs);
  root.append(el('p',{class:'ucd-muted',text:'Selecciona de 2 a 10 fichas que correspondan al mismo '+(kind==='client'?'cliente':'contacto')+'. No se seleccionan coincidencias automáticamente.'}));
  const search=el('input',{type:'search',value:text(view.query),placeholder:'Nombre, email o celular','aria-label':'Buscar fichas',disabled:!operable,autocomplete:'off'});search.setAttribute('data-merge-field','query');
  const selectionCoherent=(view.sourceIds||[]).every(allowedSource),selected=new Set((view.sourceIds||[]).filter(allowedSource)),count=el('p',{class:'ucd-muted','aria-live':'polite'}),list=el('div',{});let selectionPage=view.pages?.selection||0;
  function showSelection(){
   const terms=fold(search.value).split(/\s+/).filter(Boolean),rows=canonical.filter(row=>terms.every(term=>fold([name(row),row.email,row.phone].join(' ')).includes(term))),page=pageRows(rows,selectionPage);
   count.textContent=selected.size+' fichas seleccionadas · '+rows.length+' coincidencia(s) · página '+(page.page+1)+' de '+(page.last+1);
   list.replaceChildren(rows.length?table(['Seleccionar','Ficha','Email','Mobile phone','Registros agrupados'],page.rows.map(row=>{const input=el('input',{type:'checkbox',checked:selected.has(row.id),disabled:!operable||!selected.has(row.id)&&selected.size>=10,'aria-label':'Seleccionar '+name(row)});input.setAttribute('data-merge-source',row.id);input.addEventListener('change',()=>onToggleSource?.(row.id,input.checked));return el('tr',{},td(input),td(el('div',{},el('strong',{text:name(row)}),el('small',{class:'ucd-muted',text:row.id}))),td(row.email),td(row.phone),td(row.member_ids.length));}),'Seleccionar '+caption):el('p',{class:'ucd-empty',text:'No hay fichas que coincidan con la búsqueda.'}));
   if(page.last>0)list.append(el('div',{class:'ucd-actions'},button('Anterior',()=>onImpactPage?.('selection',page.page-1),{disabled:page.page===0,key:'page-selection-previous'}),button('Siguiente',()=>onImpactPage?.('selection',page.page+1),{disabled:page.page===page.last,key:'page-selection-next'})));
  }
  search.addEventListener('input',()=>{selectionPage=0;onQuery?.(search.value);showSelection();});root.append(search,count,list);showSelection();
  const survivors=el('fieldset',{class:'ucd-card'},el('legend',{text:'Ficha que permanecerá como registro principal'}));
  for(const row of canonical.filter(row=>selected.has(row.id))){const input=el('input',{type:'radio',name:prefix+'-survivor',value:row.id,checked:view.survivorId===row.id,disabled:!operable});input.setAttribute('data-merge-survivor',row.id);input.addEventListener('change',()=>{if(input.checked)onSurvivor?.(row.id);});survivors.append(el('label',{},input,el('span',{text:name(row)+' · '+row.id})));}
  if(!selected.size)survivors.append(el('p',{class:'ucd-muted',text:'Primero selecciona las fichas que deseas comparar.'}));root.append(survivors);
  root.append(button('Comparar impacto',onPreview,{primary:true,disabled:!selectionCoherent||selected.size<2||selected.size>10||!selected.has(view.survivorId),key:'preview'}));return root;
 }
 const summary=mergeImpactSummary(preview,directory),roots=new Map(preview.scope.roots.map(row=>[row.id,row])),survivor=roots.get(preview.survivor_id),choices=plan?.resolutions||view.choices||{},prepared=state.phase==='prepared'&&plan;
 root.append(el('section',{class:'ucd-card'},el('h2',{text:prepared?'Revisión del plan preparado':'Vista previa de la fusión'}),el('p',{text:'Ficha principal: '+name(survivor)}),el('dl',{class:'ucd-facts'},[['Fichas seleccionadas',summary.roots],['Registros originales conservados',summary.records],['Relaciones de contacto',summary.contacts],['Proyectos vinculados',summary.projects]].flatMap(([label,count])=>[el('dt',{text:label}),el('dd',{text:count})])),el('p',{class:'ucd-muted',text:'Esta operación consolida fichas de CRM. No fusiona cuentas de acceso, modifica permisos ni envía invitaciones.'})));
 const fields=el('section',{class:'ucd-card'},el('h2',{text:'Datos de la ficha principal'}));
 for(const field of PROFILE_FIELDS[kind]){
  const conflict=preview.conflicts.some(row=>row.field===field),control=el('select',{id:prefix+'-choice-'+field,disabled:!operable||prepared,'aria-label':'Conservar '+mergeFieldLabel(field)},el('option',{value:'',text:'Selecciona el dato que conservarás'}),...preview.scope.roots.map(row=>el('option',{value:row.id,text:name(row)+' · '+value(row[field])})));
  control.setAttribute('data-merge-choice',field);control.value=choices[field]||'';control.addEventListener('change',()=>onChoice?.(field,control.value));
  fields.append(el('label',{htmlFor:control.id},el('span',{text:mergeFieldLabel(field)+(conflict?' · datos distintos':'')}),control));
 }root.append(fields);
 root.append(pages('records',preview.scope.records,['Registro original','Email','Mobile phone','ID'],row=>el('tr',{},td(name(row)),td(row.email),td(row.phone),td(row.id)),'Registros que se conservarán'));
 const roleConflicts=mergeRoleConflicts(preview,directory);
 if(roleConflicts.length){
  root.append(el('p',{class:'ucd-message',role:'note',text:roleConflicts.length+' relación(es) consolidada(s) tienen roles distintos. Todos los vínculos y roles originales se conservarán; no se elegirá uno automáticamente.'}));
  root.append(pages('roles',roleConflicts,['Cliente consolidado','Contacto consolidado','Roles y vínculos conservados'],group=>el('tr',{},td(name(clientRootsById.get(group.client_id))),td(name(personRootsById.get(group.person_id))),td(el('ul',{},group.associations.map(row=>el('li',{text:(row.role_label||'Sin rol')+' · '+row.id}))))),'Conflictos de roles conservados'));
 }
 root.append(pages('contacts',preview.scope.contacts,['Cliente original','Contacto original','Role / relationship','Association ID'],row=>el('tr',{},td(name(clientsById.get(row.client_id))),td(name(peopleById.get(row.person_id))),td(row.role_label),td(row.id)),'Relaciones de contacto afectadas'));
 root.append(pages('projects',preview.scope.projects,['Proyecto','Cliente original','Contacto original','Project ID'],row=>{const contact=contactsById.get(row.contact_id);return el('tr',{},td(row.title),td(row.client_id?name(clientsById.get(row.client_id)):'Sin cliente'),td(contact?name(peopleById.get(contact.person_id)):'Sin contacto'),td(row.id));},'Proyectos vinculados'));
 if(prepared){
  root.append(el('p',{class:'ucd-muted',text:'Plan disponible hasta '+dateLabel(plan.expires_at)+'. La selección y los datos de este plan ya no se pueden cambiar.'}));
  const confirm=el('input',{type:'checkbox',checked:view.confirmed===true,disabled:!operable||capabilities?.can_confirm!==true||capabilities?.enabled!==true||state.expired===true});confirm.setAttribute('data-merge-field','confirm');confirm.addEventListener('change',()=>onConfirmChoice?.(confirm.checked));
  root.append(el('label',{class:'ucd-card'},confirm,el('span',{text:'Confirmo que estas '+summary.roots+' fichas corresponden al mismo '+(kind==='client'?'cliente':'contacto')+' y revisé los datos y vínculos que se conservarán.'})));
  if(state.expired)root.append(el('p',{class:'ucd-message',role:'status',text:'El plan venció. Descarta esta preparación y vuelve a comparar las fichas.'}));
  root.append(el('div',{class:'ucd-actions'},button('Descartar preparación',onDiscard,{always:true,disabled:busy||blocked,key:'discard'}),button('Fusionar registros',onConfirm,{primary:true,disabled:view.confirmed!==true||capabilities?.can_confirm!==true||capabilities?.enabled!==true||state.expired===true,key:'confirm'})));
 }else {
  const reason=el('textarea',{id:prefix+'-reason',value:text(view.reason),maxLength:500,required:true,disabled:!operable,'aria-label':'Motivo de la consolidación'});reason.setAttribute('data-merge-field','reason');
  const prepare=button('Preparar fusión',onPrepare,{primary:true,key:'prepare'});
  const updateReason=()=>{prepare.disabled=!operable||typeof onPrepare!=='function'||capabilities?.can_prepare!==true||!mergeChoicesReady(choices,preview)||!reason.value.trim()||[...reason.value.trim()].length>500||/[\u0000-\u001f\u007f]/.test(reason.value);};
  reason.addEventListener('input',()=>{onReason?.(reason.value);updateReason();});
  root.append(el('label',{class:'ucd-card',htmlFor:reason.id},el('span',{text:'Motivo de la consolidación *'}),reason),el('div',{class:'ucd-actions'},button('Cambiar selección',onDiscard,{always:true,disabled:busy||blocked,key:'discard'}),prepare));updateReason();
 }
 return root;
}
