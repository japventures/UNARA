import {FIRMS} from './model.mjs';

const CATEGORIES=[
 ['clients','Archivos de clientes','Consulta por cliente o proyecto.'],
 ['internal','Archivos internos','Documentos internos de los proyectos.'],
 ['mine','Mis archivos','Tu espacio personal.'],
 ['recent','Vistos recientemente','Documentos consultados en esta sesión.']
];
const fold=s=>String(s??'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase();
const date=value=>{const d=new Date(value);return Number.isNaN(d.valueOf())?'Sin fecha':new Intl.DateTimeFormat('es-MX',{day:'numeric',month:'short',year:'numeric',timeZone:'UTC'}).format(d);};
const bytes=n=>Number.isFinite(n)&&n>=0?(n<1024?n+' B':n<1048576?(n/1024).toFixed(1)+' KB':(n/1048576).toFixed(1)+' MB'):'Sin tamaño';

// Presentation over the already authorized snapshot. No reads, writes or storage moves.
export function renderFileHub({root,data={},admin=false,view={},downloadState={},onDownload,onOpenProject,onInspect,onChangeView,onRefresh,onClose,recentViews=[],clientDirectory=null}={}){
 if(!root?.ownerDocument)throw new Error('Falta el contenedor de archivos.');
 const doc=root.ownerDocument,projects=Array.isArray(data.projects)?data.projects:[],projectMap=new Map(projects.map(p=>[p.id,p]));
 const services=Array.isArray(data.services)?data.services:[],serviceMap=new Map(services.map(s=>[s.id,s]));
 const source=admin?data.sharing?.documents:data.documents;
 const documents=(Array.isArray(source)?source:[]).filter(d=>d.active===true&&projectMap.has(d.project_id)&&(admin||d.shared_with_client===true));
 const directory=admin&&Array.isArray(clientDirectory?.clients)&&Array.isArray(clientDirectory?.clientProjects)?clientDirectory:null;
 let recent=Array.isArray(recentViews)?recentViews:[];
 const allowedScreens=['categories','clients','projects','files','detail'];
 let state={screen:allowedScreens.includes(view.screen)?view.screen:'categories',category:CATEGORIES.some(c=>c[0]===view.category)?view.category:null,
  clientId:typeof view.clientId==='string'?view.clientId:null,projectId:typeof view.projectId==='string'?view.projectId:'all',folderKey:typeof view.folderKey==='string'?view.folderKey:'all',
  query:typeof view.query==='string'?view.query:'',indexQuery:typeof view.indexQuery==='string'?view.indexQuery:'',clientKind:['person','business'].includes(view.clientKind)?view.clientKind:'all',page:Number.isInteger(view.page)&&view.page>0?view.page:1,documentId:typeof view.documentId==='string'?view.documentId:null};
 function el(tag,value='',attrs={}){const n=doc.createElement(tag);n.textContent=value;for(const [key,v]of Object.entries(attrs)){if(key==='class')n.className=v;else n.setAttribute(key,String(v));}return n;}
 function button(label,callback,attrs={}){const b=el('button',label,{type:'button',...attrs});b.addEventListener('click',callback);return b;}
 function icon(){const n=doc.createElementNS?.('http://www.w3.org/2000/svg','svg')||doc.createElement('svg'),p=doc.createElementNS?.('http://www.w3.org/2000/svg','path')||doc.createElement('path');for(const [k,v]of Object.entries({viewBox:'0 0 24 24',fill:'none',stroke:'currentColor','stroke-width':'1.7','aria-hidden':'true',focusable:'false'}))n.setAttribute(k,v);p.setAttribute('d','M3 7V5a1 1 0 0 1 1-1h5l2 3h9a1 1 0 0 1 1 1v11a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V7Z');n.append(p);return n;}
 function notify(){onChangeView?.({...state});}
 function go(patch,focusName){const input=focusName&&root.querySelector('[name="'+focusName+'"]'),at=input?.selectionStart;state={...state,...patch};notify();render();if(focusName){const next=root.querySelector('[name="'+focusName+'"]');next?.focus();if(Number.isInteger(at)&&typeof next?.setSelectionRange==='function')next.setSelectionRange(at,at);}else root.querySelector('h2')?.focus();}
 function category(key){go({screen:key==='clients'?'clients':'files',category:key,clientId:null,projectId:'all',folderKey:'all',query:'',indexQuery:'',clientKind:'all',documentId:null,page:1});}
 function notice(parent,message){parent.append(el('p',message,{class:'fh-notice'}));}
 function empty(parent,message){parent.append(el('p',message,{class:'fh-empty',role:'status'}));}
 function unavailable(parent,message,patch){empty(parent,message);parent.append(button('Volver a la selección',()=>go(patch)));}
 function search(parent,name,value,label){const input=el('input','',{type:'search',name,'aria-label':label,placeholder:label});input.value=value;input.addEventListener('input',()=>go({[name==='file_query'?'query':'indexQuery']:input.value,page:1},name));parent.append(input);return input;}
 function select(parent,name,value,label,options,callback){const s=el('select','',{name,'aria-label':label});for(const [key,title]of options){const o=el('option',title,{value:key});o.selected=key===value;s.append(o);}s.value=value;s.addEventListener('change',()=>callback(s.value));parent.append(s);return s;}
 function paginate(parent,items,size,renderRows){const pages=Math.max(1,Math.ceil(items.length/size)),page=Math.min(state.page,pages);if(page!==state.page){state.page=page;notify();}renderRows(items.slice((page-1)*size,page*size));if(items.length<=size)return;const n=el('nav','',{class:'fh-pagination','aria-label':'Páginas de archivos'}),prev=button('Anterior',()=>go({page:page-1})),next=button('Siguiente',()=>go({page:page+1}));prev.disabled=page===1;next.disabled=page===pages;n.append(prev,el('span','Página '+page+' de '+pages),next);parent.append(n);}
 function table(parent,head){const wrap=el('div','',{class:'fh-table-wrap',tabindex:'0',role:'region','aria-label':'Listado de archivos; desplazamiento horizontal'}),t=el('table','',{class:'fh-table'}),thead=el('thead'),tr=el('tr'),body=el('tbody');for(const title of head)tr.append(el('th',title,{scope:'col'}));thead.append(tr);t.append(thead,body);wrap.append(t);parent.append(wrap);return body;}
 function projectIDsForClient(id){return new Set((directory?.clientProjects||[]).filter(l=>l.client_id===id&&projectMap.has(l.project_id)).map(l=>l.project_id));}
 function selectedClient(){return directory?.clients.find(c=>c.id===state.clientId);}
 function scope(){let rows=documents;
  if(state.category==='internal')rows=admin?rows.filter(d=>d.shared_with_client===false):[];
  if(state.category==='mine')return [];
  if(state.category==='clients'&&state.clientId){const ids=projectIDsForClient(state.clientId);rows=rows.filter(d=>ids.has(d.project_id));}
  if(state.projectId!=='all')rows=rows.filter(d=>d.project_id===state.projectId);
  if(state.category==='recent'){const seen=new Set(recent.map(r=>r.documentId));rows=rows.filter(d=>seen.has(d.id));}
  return rows;
 }
 function folderOf(d){if(!d.service_id)return 'general';const s=serviceMap.get(d.service_id);return s?.project_id===d.project_id&&Object.hasOwn(FIRMS,s.firm_key)?'firm:'+s.firm_key:'unclassified';}
 function folderLabel(key){return key==='all'?'Todos los archivos':key==='general'?'General':key==='unclassified'?'Sin clasificar':FIRMS[key.slice(5)]||'Carpeta no disponible';}
 function folderRows(rows){const counts=new Map();for(const d of rows){const key=folderOf(d);counts.set(key,(counts.get(key)||0)+1);}return [...counts].sort((a,b)=>folderLabel(a[0]).localeCompare(folderLabel(b[0]),'es'));}
 function fileActions(parent,row,detail=false){const a=el('div','',{class:'fh-actions'});
  if(!detail)a.append(button('Ver detalles',()=>{go({screen:'detail',documentId:row.id});const result=onInspect?.(row);if(Array.isArray(result))recent=result;},{'aria-label':'Ver detalles: '+row.title}));
  if(!admin&&typeof onDownload==='function'){const ds=downloadState[row.id],opening=ds?.status==='opening';const b=button(opening?'Preparando…':'Descargar',()=>onDownload(row));b.disabled=opening;a.append(b);if(ds?.status==='error')a.append(el('span',ds.message||'No se pudo preparar la descarga.',{role:'alert'}));if(ds?.status==='ready')a.append(el('span','Descarga preparada.',{role:'status'}));}
  if(typeof onOpenProject==='function')a.append(button('Ver en proyecto',()=>onOpenProject(row.project_id)));
  parent.append(a);
 }
 function fileTable(parent,rows){const q=fold(state.query),seen=new Map(recent.map(r=>[r.documentId,r]));rows=rows.filter(d=>fold(d.title+' '+d.file_name).includes(q));
  rows=[...rows].sort((a,b)=>state.category==='recent'?String(seen.get(b.id)?.seenAt||'').localeCompare(String(seen.get(a.id)?.seenAt||'')):String(a.title).localeCompare(String(b.title),'es'));
  parent.append(el('p',rows.length+' archivos',{class:'fh-count',role:'status'}));if(!rows.length){empty(parent,'No hay archivos en esta selección.');return;}
  paginate(parent,rows,25,pageRows=>{const body=table(parent,['Archivo','Proyecto / empresa',state.category==='recent'?'Actividad en esta sesión':'Agregado','Acciones']);for(const d of pageRows){const tr=el('tr','',{'data-document-id':d.id}),name=el('td'),context=el('td'),when=el('td'),actions=el('td');name.append(el('strong',d.title||d.file_name),el('div',(d.file_name||'')+' · '+bytes(d.size_bytes),{class:'fh-count'}));const s=serviceMap.get(d.service_id);context.append(el('div',projectMap.get(d.project_id)?.title||'Proyecto no disponible'),el('span',s?.project_id===d.project_id?(FIRMS[s.firm_key]||'Sin clasificar'):'General',{class:'fh-count'}));if(state.category==='recent'){const e=seen.get(d.id);when.append(el('div',e?.action==='download'?'Descarga preparada':'Detalles consultados'),el('span',date(e?.seenAt),{class:'fh-count'}));}else when.textContent=date(d.created_at);fileActions(actions,d);tr.append(name,context,when,actions);body.append(tr);}});
 }
 function index(parent,kind){const isClients=kind==='clients'&&directory&&!state.clientId;
  if(kind==='clients'&&!directory)notice(parent,'El directorio de clientes aún no está conectado. Por ahora puedes consultar los archivos por proyecto.');
  const title=isClients?'Clientes':state.clientId?'Proyectos de '+selectedClient().display_name:'Archivos por proyecto';parent.append(el('h3',title));
  const tools=el('div','',{class:'fh-toolbar'});search(tools,'file_index_query',state.indexQuery,isClients?'Buscar cliente':'Buscar proyecto');if(isClients)select(tools,'file_client_kind',state.clientKind,'Tipo de cliente',[['all','Todos los tipos'],['person','Persona'],['business','Empresa']],v=>go({clientKind:v,page:1}));parent.append(tools);
  const q=fold(state.indexQuery);let items=isClients?directory.clients.filter(c=>c.id&&typeof c.display_name==='string'&&['person','business'].includes(c.kind)&&(state.clientKind==='all'||c.kind===state.clientKind)&&fold(c.display_name).includes(q)):projects.filter(p=>(!state.clientId||projectIDsForClient(state.clientId).has(p.id))&&fold(p.title).includes(q));items=[...items].sort((a,b)=>String(a.display_name||a.title).localeCompare(String(b.display_name||b.title),'es'));
  parent.append(el('p',items.length+(isClients?' clientes':' proyectos'),{class:'fh-count',role:'status'}));if(!items.length){empty(parent,isClients?'No hay clientes en esta selección.':'No hay proyectos en esta selección.');return;}
  paginate(parent,items,20,rows=>{const body=table(parent,[isClients?'Cliente':'Proyecto',isClients?'Tipo':'Estado','Archivos']);for(const p of rows){const tr=el('tr'),name=el('td'),kindCell=el('td'),count=el('td');name.append(button(p.display_name||p.title,()=>go(isClients?{screen:'projects',clientId:p.id,projectId:'all',indexQuery:'',page:1}:{screen:'files',projectId:p.id,folderKey:'all',query:'',page:1}),{'aria-label':(isClients?'Abrir cliente: ':'Abrir archivos del proyecto: ')+(p.display_name||p.title)}));kindCell.textContent=isClients?(p.kind==='person'?'Persona':'Empresa'):(p.status==='active'?'Activo':p.status==='completed'?'Cerrado':p.status==='archived'?'Archivado':p.status||'Sin estado');const ids=isClients?projectIDsForClient(p.id):new Set([p.id]);count.textContent=String(documents.filter(d=>ids.has(d.project_id)).length);tr.append(name,kindCell,count);body.append(tr);}});
 }
 function detail(parent){const d=scope().find(d=>d.id===state.documentId);if(!d){unavailable(parent,'Este archivo ya no está disponible en la selección actual.',{screen:'files',documentId:null});return;}
  parent.append(button('Volver a archivos',()=>go({screen:'files',documentId:null})),el('h3',d.title||d.file_name));const dl=el('dl','',{class:'fh-details'}),s=serviceMap.get(d.service_id);for(const [label,value]of [['Archivo',d.file_name],['Proyecto',projectMap.get(d.project_id).title],['Empresa / proceso',s?.project_id===d.project_id?(FIRMS[s.firm_key]||'Sin clasificar'):'General'],['Tipo',d.media_type],['Tamaño',bytes(d.size_bytes)],['Agregado',date(d.created_at)],['Visibilidad',d.shared_with_client?'Compartido con el cliente':'Interno del proyecto']])dl.append(el('dt',label),el('dd',value||'Sin información'));parent.append(dl);fileActions(parent,d,true);
 }
 function browser(parent){let rows=scope();if(state.category==='recent'){notice(parent,'Esta sesión · Se registran los detalles consultados y las descargas preparadas. El historial se borra al cerrar sesión.');const tools=el('div','',{class:'fh-toolbar'});search(tools,'file_query',state.query,'Buscar archivo');parent.append(tools);fileTable(parent,rows);return;}
  if(state.category==='internal')notice(parent,'Internos de proyectos · Las carpetas agrupan los documentos por empresa. No se mueven archivos ni se modifica su visibilidad.');
  const tools=el('div','',{class:'fh-toolbar'});search(tools,'file_query',state.query,'Buscar archivo');if(state.category==='internal')select(tools,'file_project',state.projectId,'Filtrar por proyecto',[['all','Todos los proyectos'],...projects.map(p=>[p.id,p.title])],v=>go({projectId:v,folderKey:'all',page:1}));parent.append(tools);
  const folders=folderRows(rows);if(state.folderKey!=='all'&&!folders.some(([key])=>key===state.folderKey)){unavailable(parent,'Esta carpeta ya no está disponible en la selección actual.',{folderKey:'all',page:1});return;}
  const grid=el('div','',{class:'fh-browser'}),nav=el('nav','',{class:'fh-folders','aria-label':'Carpetas del proyecto'}),records=el('div','',{class:'fh-records'});for(const [key,n]of [['all',rows.length],...folders]){const b=button(folderLabel(key)+' ('+n+')',()=>go({folderKey:key,page:1}),{'data-file-folder':key});if(key===state.folderKey)b.setAttribute('aria-current','page');nav.append(b);}grid.append(nav,records);parent.append(grid);fileTable(records,state.folderKey==='all'?rows:rows.filter(d=>folderOf(d)===state.folderKey));
 }
 function render(){const hub=el('section','',{class:'unara-file-hub','aria-label':'Explorador de archivos'}),heading=el('header','',{class:'fh-heading'}),titles=el('div'),actions=el('div','',{class:'fh-actions'});titles.append(el('h2','Archivos',{tabindex:'-1'}),el('p','Documentos organizados en un solo lugar.'));if(onRefresh)actions.append(button('Actualizar archivos',()=>onRefresh()));if(onClose)actions.append(button('Cerrar archivos',()=>onClose()));heading.append(titles,actions);hub.append(heading);root.replaceChildren(hub);
  if(state.screen==='categories'||!state.category){const chooser=el('div','',{class:'fh-chooser'});for(const [key,label,description]of CATEGORIES){const b=button('',()=>category(key),{class:'fh-category','data-file-category':key});const copy=el('span');copy.append(el('strong',label),el('small',description));b.append(icon(),copy,el('span','›',{'aria-hidden':'true'}));if(key==='internal'&&!admin)b.disabled=true;chooser.append(b);}hub.append(chooser);return;}
  const workspace=el('div','',{class:'fh-workspace'}),nav=el('nav','',{class:'fh-nav','aria-label':'Tipos de archivos'}),main=el('div','',{class:'fh-main'});for(const [key,label]of CATEGORIES){const b=button(label,()=>category(key),{'data-file-category':key});if(key===state.category)b.setAttribute('aria-current','page');if(key==='internal'&&!admin)b.disabled=true;nav.append(b);}workspace.append(nav,main);hub.append(workspace);
  const crumb=el('nav','',{class:'fh-breadcrumb','aria-label':'Ubicación de archivos'});crumb.append(button('Todos los espacios',()=>go({screen:'categories',category:null})),el('span','/'),button(CATEGORIES.find(c=>c[0]===state.category)[1],()=>category(state.category)));if(state.clientId)crumb.append(el('span','/ '+(selectedClient()?.display_name||'Cliente no disponible')));if(state.projectId!=='all')crumb.append(el('span','/ '+(projectMap.get(state.projectId)?.title||'Proyecto no disponible')));main.append(crumb);
  if(state.category==='mine'){empty(main,'El espacio personal aún no está conectado. No se puede identificar la propiedad de los archivos con la fuente actual.');return;}
  if(state.category==='internal'&&!admin){empty(main,'Los archivos internos no están disponibles para este perfil.');return;}
  if(state.clientId&&!selectedClient()){unavailable(main,'Este cliente ya no está disponible en el directorio.',{screen:'clients',clientId:null,projectId:'all',page:1});return;}
  if(state.projectId!=='all'&&(!projectMap.has(state.projectId)||(state.clientId&&!projectIDsForClient(state.clientId).has(state.projectId)))){unavailable(main,'Este proyecto ya no está disponible en la selección actual.',{screen:state.clientId?'projects':'clients',projectId:'all',folderKey:'all',page:1});return;}
  if(!Array.isArray(source)){empty(main,'No se pudo consultar la fuente de documentos. Actualiza los archivos para volver a intentarlo.');return;}
  if(state.screen==='detail'){detail(main);return;}
  if(state.category==='clients'&&['clients','projects'].includes(state.screen)){index(main,'clients');return;}
  browser(main);
 }
 render();return {getView:()=>({...state})};
}
