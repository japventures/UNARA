import {FIRMS} from '../1.3.0/model.mjs';

const CATEGORIES=new Set(['all','projects','internal']);
const fold=s=>String(s??'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase();
const date=value=>{const d=new Date(value);return Number.isNaN(d.valueOf())?'Sin fecha':new Intl.DateTimeFormat('es-MX',{day:'numeric',month:'short',year:'numeric',timeZone:'UTC'}).format(d);};
const bytes=n=>Number.isFinite(n)&&n>=0?(n<1024?n+' B':n<1048576?(n/1024).toFixed(1)+' KB':(n/1048576).toFixed(1)+' MB'):'Sin tamaño';

// Presentation over the already authorized snapshot. No reads, writes or storage moves.
export function renderFileHub({root,data={},admin=false,view={},downloadState={},onDownload,onOpenProject,onInspect,onChangeView,onRefresh,onClose}={}){
 if(!root?.ownerDocument)throw new Error('Falta el contenedor de archivos.');
 const doc=root.ownerDocument,projects=Array.isArray(data.projects)?data.projects:[],projectMap=new Map(projects.map(p=>[p.id,p]));
 const services=Array.isArray(data.services)?data.services:[],serviceMap=new Map(services.map(s=>[s.id,s]));
 const source=admin?data.sharing?.documents:data.documents;
 const documents=(Array.isArray(source)?source:[]).filter(d=>d.active===true&&projectMap.has(d.project_id)&&(admin||d.shared_with_client===true));
 // Normalize only legacy presentation routes; the authorized snapshot above is unchanged.
 const legacyCategoryChooser=view.screen==='categories';
 const category=legacyCategoryChooser?'all':view.category==='clients'||view.screen==='clients'?'projects':CATEGORIES.has(view.category)?view.category:'all';
 const allowedScreens=['projects','files','detail'];
 const rawScreen=allowedScreens.includes(view.screen)?view.screen:view.screen==='clients'?'projects':'files';
 const keepFilters=!legacyCategoryChooser&&(CATEGORIES.has(view.category)||view.category==='clients'||view.screen==='clients');
 const requestedProject=keepFilters&&typeof view.projectId==='string'&&view.projectId?view.projectId:'all';
 const projectId=category==='all'||rawScreen==='projects'?'all':requestedProject;
 const screen=category==='projects'?(projectId==='all'?'projects':rawScreen==='detail'?'detail':'files'):(rawScreen==='detail'&&keepFilters?'detail':'files');
 let state={screen,category,projectId,
  folderKey:screen!=='projects'&&projectId!=='all'&&keepFilters&&typeof view.folderKey==='string'?view.folderKey:'all',
  query:keepFilters&&typeof view.query==='string'?view.query:'',indexQuery:keepFilters&&typeof view.indexQuery==='string'?view.indexQuery:'',
  page:keepFilters&&Number.isInteger(view.page)&&view.page>0?view.page:1,
  documentId:screen==='detail'&&typeof view.documentId==='string'?view.documentId:null};
 function el(tag,value='',attrs={}){const n=doc.createElement(tag);n.textContent=value;for(const [key,v]of Object.entries(attrs)){if(key==='class')n.className=v;else n.setAttribute(key,String(v));}return n;}
 function button(label,callback,attrs={}){const b=el('button',label,{type:'button',...attrs});b.addEventListener('click',callback);return b;}
 function notify(){onChangeView?.({...state});}
 function go(patch,focusName){const input=focusName&&root.querySelector('[name="'+focusName+'"]'),at=input?.selectionStart;state={...state,...patch};notify();render();if(focusName){const next=root.querySelector('[name="'+focusName+'"]');next?.focus();if(Number.isInteger(at)&&typeof next?.setSelectionRange==='function')next.setSelectionRange(at,at);}else root.querySelector('h2')?.focus();}
 function notice(parent,message){parent.append(el('p',message,{class:'fh-notice'}));}
 function empty(parent,message){parent.append(el('p',message,{class:'fh-empty',role:'status'}));}
 function unavailable(parent,message,patch){empty(parent,message);parent.append(button('Volver a la selección',()=>go(patch)));}
 function search(parent,name,value,label){const input=el('input','',{type:'search',name,'aria-label':label,placeholder:label});input.value=value;input.addEventListener('input',()=>go({[name==='file_query'?'query':'indexQuery']:input.value,page:1},name));parent.append(input);return input;}
 function select(parent,name,value,label,options,callback){const s=el('select','',{name,'aria-label':label});for(const [key,title]of options){const o=el('option',title,{value:key});o.selected=key===value;s.append(o);}s.value=value;s.addEventListener('change',()=>callback(s.value));parent.append(s);return s;}
 function paginate(parent,items,size,renderRows){const pages=Math.max(1,Math.ceil(items.length/size)),page=Math.min(state.page,pages);if(page!==state.page){state.page=page;notify();}renderRows(items.slice((page-1)*size,page*size));if(items.length<=size)return;const n=el('nav','',{class:'fh-pagination','aria-label':'Páginas de archivos'}),prev=button('Anterior',()=>go({page:page-1})),next=button('Siguiente',()=>go({page:page+1}));prev.disabled=page===1;next.disabled=page===pages;n.append(prev,el('span','Página '+page+' de '+pages),next);parent.append(n);}
 function table(parent,head){const wrap=el('div','',{class:'fh-table-wrap',tabindex:'0',role:'region','aria-label':'Listado de archivos; desplazamiento horizontal'}),t=el('table','',{class:'fh-table'}),thead=el('thead'),tr=el('tr'),body=el('tbody');for(const title of head)tr.append(el('th',title,{scope:'col'}));thead.append(tr);t.append(thead,body);wrap.append(t);parent.append(wrap);return body;}
 function scope(){
  let rows=documents;
  if(state.category==='internal')rows=admin?rows.filter(d=>d.shared_with_client===false):[];
  if(state.projectId!=='all')rows=rows.filter(d=>d.project_id===state.projectId);
  return rows;
 }
 function folderOf(d){if(!d.service_id)return 'general';const s=serviceMap.get(d.service_id);return s?.project_id===d.project_id&&Object.hasOwn(FIRMS,s.firm_key)?'firm:'+s.firm_key:'unclassified';}
 function folderLabel(key){return key==='all'?'Todas las carpetas del proyecto':key==='general'?'General':key==='unclassified'?'Sin clasificar':FIRMS[key.slice(5)]||'Carpeta no disponible';}
 function folderRows(rows){const counts=new Map();for(const d of rows){const key=folderOf(d);counts.set(key,(counts.get(key)||0)+1);}return [...counts].sort((a,b)=>folderLabel(a[0]).localeCompare(folderLabel(b[0]),'es'));}
 function fileActions(parent,row,detail=false){const a=el('div','',{class:'fh-actions'});
  if(!detail)a.append(button('Ver detalles',()=>{go({screen:'detail',documentId:row.id});onInspect?.(row);},{'aria-label':'Ver detalles: '+row.title}));
  if(!admin&&typeof onDownload==='function'){const ds=downloadState[row.id],opening=ds?.status==='opening';const b=button(opening?'Preparando…':'Descargar',()=>onDownload(row));b.disabled=opening;a.append(b);if(ds?.status==='error')a.append(el('span',ds.message||'No se pudo preparar la descarga.',{role:'alert'}));if(ds?.status==='ready')a.append(el('span','Descarga preparada.',{role:'status'}));}
  if(typeof onOpenProject==='function')a.append(button('Ver en proyecto',()=>onOpenProject(row.project_id)));
  parent.append(a);
 }
 function fileTable(parent,rows){const q=fold(state.query);rows=rows.filter(d=>fold(d.title+' '+d.file_name).includes(q));
  rows=[...rows].sort((a,b)=>String(a.title).localeCompare(String(b.title),'es'));
  parent.append(el('p',rows.length+' archivos',{class:'fh-count',role:'status'}));if(!rows.length){empty(parent,'No hay archivos en esta selección.');return;}
  paginate(parent,rows,25,pageRows=>{const body=table(parent,['Archivo','Proyecto / empresa','Agregado','Acciones']);for(const d of pageRows){
   const tr=el('tr','',{'data-document-id':d.id}),name=el('td'),context=el('td'),when=el('td'),actions=el('td');
   name.append(el('strong',d.title||d.file_name),el('div',(d.file_name||'')+' · '+bytes(d.size_bytes),{class:'fh-count'}));
   const s=serviceMap.get(d.service_id);context.append(el('div',projectMap.get(d.project_id)?.title||'Proyecto no disponible'),el('span',s?.project_id===d.project_id?(FIRMS[s.firm_key]||'Sin clasificar'):'General',{class:'fh-count'}));
   when.textContent=date(d.created_at);fileActions(actions,d);tr.append(name,context,when,actions);body.append(tr);
  }});
 }
 function index(parent){
  parent.append(el('h3','Archivos por proyecto'));
  const tools=el('div','',{class:'fh-toolbar'});search(tools,'file_index_query',state.indexQuery,'Buscar proyecto');parent.append(tools);
  const q=fold(state.indexQuery);const items=projects.filter(p=>fold(p.title).includes(q)).sort((a,b)=>String(a.title).localeCompare(String(b.title),'es'));
  parent.append(el('p',items.length+' proyectos',{class:'fh-count',role:'status'}));if(!items.length){empty(parent,'No hay proyectos en esta selección.');return;}
  paginate(parent,items,20,rows=>{const body=table(parent,['Proyecto','Estado','Archivos']);for(const p of rows){
   const tr=el('tr'),name=el('td'),kindCell=el('td'),count=el('td');
   name.append(button(p.title,()=>go({screen:'files',projectId:p.id,folderKey:'all',query:'',page:1,documentId:null}),{'aria-label':'Abrir archivos del proyecto: '+p.title}));
   kindCell.textContent=p.status==='active'?'Activo':p.status==='completed'?'Cerrado':p.status==='archived'?'Archivado':p.status||'Sin estado';
   count.textContent=String(documents.filter(d=>d.project_id===p.id).length);tr.append(name,kindCell,count);body.append(tr);
  }});
 }
 function detail(parent){const d=scope().find(d=>d.id===state.documentId);if(!d){unavailable(parent,'Este archivo ya no está disponible en la selección actual.',{screen:'files',documentId:null});return;}
  parent.append(button('Volver a archivos',()=>go({screen:'files',documentId:null})),el('h3',d.title||d.file_name));const dl=el('dl','',{class:'fh-details'}),s=serviceMap.get(d.service_id);for(const [label,value]of [['Archivo',d.file_name],['Proyecto',projectMap.get(d.project_id).title],['Empresa / proceso',s?.project_id===d.project_id?(FIRMS[s.firm_key]||'Sin clasificar'):'General'],['Tipo',d.media_type],['Tamaño',bytes(d.size_bytes)],['Agregado',date(d.created_at)],['Visibilidad',d.shared_with_client?'Compartido con el cliente':'Interno del proyecto']])dl.append(el('dt',label),el('dd',value||'Sin información'));parent.append(dl);fileActions(parent,d,true);
 }
 function browser(parent){
  const rows=scope();
  if(state.category==='internal')notice(parent,'Documentos privados de los proyectos de esta selección.');
  const tools=el('div','',{class:'fh-toolbar'});search(tools,'file_query',state.query,'Buscar archivo');
  if(state.category==='internal')select(tools,'file_project',state.projectId,'Filtrar por proyecto',[['all','Todos los proyectos'],...projects.map(p=>[p.id,p.title])],v=>go({projectId:v,folderKey:'all',page:1}));parent.append(tools);
  // At the top level, list the documents directly. Company/service folders
  // describe a selected project and do not repeat the top-level categories.
  if(state.projectId==='all'){fileTable(parent,rows);return;}
  const folders=folderRows(rows);
  if(state.folderKey!=='all'&&!folders.some(([key])=>key===state.folderKey)){unavailable(parent,'Esta carpeta ya no está disponible en la selección actual.',{folderKey:'all',page:1});return;}
  if(!folders.length){fileTable(parent,rows);return;}
  const grid=el('div','',{class:'fh-browser'}),nav=el('nav','',{class:'fh-folders','aria-label':'Carpetas del proyecto'}),records=el('div','',{class:'fh-records'});
  for(const [key,n]of [['all',rows.length],...folders]){
   const b=button(folderLabel(key)+' ('+n+')',()=>go({folderKey:key,page:1}),{'data-file-folder':key});
   if(key===state.folderKey)b.setAttribute('aria-current','page');
   nav.append(b);
  }
  grid.append(nav,records);parent.append(grid);fileTable(records,state.folderKey==='all'?rows:rows.filter(d=>folderOf(d)===state.folderKey));
 }
 function render(){
  const hub=el('section','',{class:'unara-file-hub','aria-label':'Explorador de archivos'}),heading=el('header','',{class:'fh-heading'}),titles=el('div'),actions=el('div','',{class:'fh-actions'});
  titles.append(el('h2','Archivos',{tabindex:'-1'}),el('p','Documentos organizados en un solo lugar.'));
  if(onRefresh)actions.append(button('Actualizar archivos',()=>onRefresh()));
  if(onClose)actions.append(button('Cerrar archivos',()=>onClose()));
  heading.append(titles,actions);hub.append(heading);root.replaceChildren(hub);
  const main=el('div','',{class:'fh-main'});hub.append(main);
  if(state.category==='internal'&&!admin){empty(main,'Los archivos internos no están disponibles para este perfil.');return;}
  if(!Array.isArray(source)){empty(main,'No se pudo consultar la fuente de documentos. Actualiza los archivos para volver a intentarlo.');return;}
  const projectBack={screen:'projects',projectId:'all',folderKey:'all',query:'',documentId:null,page:1};
  if(state.projectId!=='all'&&!projectMap.has(state.projectId)){
   unavailable(main,'Este proyecto ya no está disponible en la selección actual.',state.category==='projects'?projectBack:{screen:'files',projectId:'all',folderKey:'all',documentId:null,page:1});return;
  }
  if(state.category==='projects'&&state.screen==='projects'){index(main);return;}
  if(state.category==='projects'){
   const context=el('div','',{class:'fh-breadcrumb','aria-label':'Proyecto de los archivos'});
   context.append(button('Volver a proyectos',()=>go(projectBack)),el('span',projectMap.get(state.projectId)?.title||'Proyecto no disponible'));main.append(context);
  }
  if(state.screen==='detail'){detail(main);return;}
  browser(main);
 }
 render();if(Object.keys(state).some(key=>state[key]!==view[key]))notify();return {getView:()=>({...state})};
}
