import {operationalSummaryRows} from './operational-summary.mjs';
import {FIRMS,progress} from '../1.3.0/model.mjs';
import {createCompanyFolderMark} from '../1.5.7/company-folder-marks.mjs';

const PAGE_SIZE=24;
const array=value=>Array.isArray(value)?value:[];
const fold=value=>String(value??'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLocaleLowerCase('es').trim();
const blobUrl=value=>typeof value==='string'&&value.startsWith('blob:');

export function renderProjectGallery({document,projects=[],clients=[],services=[],stages=[],tasks=[],covers=[],photoState={},view={},busy=false,onViewChange,onOpenProject,onCreateProject,onCoverRequest,onRemoveCover,onBack,onVisibleProjects,allowedFirmKeys=null,projectFirmKeys=null,operationalTasks=[],clientLabelForProject,showDisabledCoverControls=false}={}){
 if(!document?.createElement)throw TypeError('Falta el documento para mostrar los proyectos.');
 const el=(tag,props={},...children)=>{const node=document.createElement(tag);for(const[key,value]of Object.entries(props)){if(key==='text')node.textContent=String(value??'');else if(key==='class')node.className=value;else if(key in node)node[key]=value;else node.setAttribute(key,String(value));}for(const child of children.flat())if(child!=null)node.append(child.nodeType?child:document.createTextNode(String(child)));return node;};
 const icon=(name)=>{const ns='http://www.w3.org/2000/svg',svg=document.createElementNS(ns,'svg');for(const[key,value]of Object.entries({viewBox:'0 0 24 24',width:18,height:18,fill:'none',stroke:'currentColor','stroke-width':1.6,'stroke-linecap':'round','stroke-linejoin':'round','aria-hidden':'true',focusable:'false'}))svg.setAttribute(key,String(value));const paths=name==='search'?['M21 21l-4.5-4.5','M19 11a8 8 0 1 0-16 0 8 8 0 0 0 16 0']:name==='camera'?['M4 7h4l2-3h4l2 3h4v14H4z','M16 14a4 4 0 1 0-8 0 4 4 0 0 0 8 0']:name==='close'?['m6 6 12 12M18 6 6 18']:name==='folder'?['M3 7V4h7l2 3h9v13H3z']:['M3 3h18v18H3z','m4 16 5-5 4 4 3-3 5 5','M9 7h.01'];for(const d of paths){const path=document.createElementNS(ns,'path');path.setAttribute('d',d);svg.append(path);}return svg;};
 const button=(label,callback,{primary=false,className='',ariaLabel=label}={})=>{const node=el('button',{type:'button',class:'pg-button'+(primary?' pg-button--primary':'')+(className?' '+className:''),text:label,disabled:busy||typeof callback!=='function','aria-label':ariaLabel});node.addEventListener('click',()=>{if(!node.disabled)callback();});return node;};
 const unique=new Map(array(projects).filter(row=>row&&typeof row.id==='string'&&row.status==='active').map(row=>[row.id,row]));
 const source=[...unique.values()],clientMap=new Map(array(clients).filter(Boolean).map(row=>[row.id,row])),serviceMap=new Map(),firmsByProject=new Map(),taskRowsByProject=new Map(),stageProjects=new Map();
 for(const service of array(services)){
  if(!service||service.active!==true||!unique.has(service.project_id))continue;
  serviceMap.set(service.id,service);
  if(Object.hasOwn(FIRMS,service.firm_key)){if(!firmsByProject.has(service.project_id))firmsByProject.set(service.project_id,new Set());firmsByProject.get(service.project_id).add(service.firm_key);}
 }
 for(const project of source){const keys=projectFirmKeys instanceof Map?projectFirmKeys.get(project.id):projectFirmKeys?.[project.id];for(const firm of array(keys))if(Object.hasOwn(FIRMS,firm)&&firm!=='casa_norte'&&(!Array.isArray(allowedFirmKeys)||allowedFirmKeys.includes(firm))){if(!firmsByProject.has(project.id))firmsByProject.set(project.id,new Set());firmsByProject.get(project.id).add(firm);}}
 for(const stage of array(stages)){const service=serviceMap.get(stage?.service_id);if(service)stageProjects.set(stage.id,service.project_id);}
 for(const task of array(tasks)){const projectId=stageProjects.get(task?.stage_id);if(!projectId)continue;if(!taskRowsByProject.has(projectId))taskRowsByProject.set(projectId,[]);taskRowsByProject.get(projectId).push(task);}
 for(const task of operationalSummaryRows(operationalTasks,{...(Array.isArray(allowedFirmKeys)?{allowedFirms:allowedFirmKeys}:{})})){if(!unique.has(task.project_id))continue;if(!taskRowsByProject.has(task.project_id))taskRowsByProject.set(task.project_id,[]);taskRowsByProject.get(task.project_id).push(task);}
 const coverMap=Array.isArray(covers)?new Map(covers.filter(row=>row&&typeof row.project_id==='string').map(row=>[row.project_id,row])):covers instanceof Map?covers:new Map(covers&&typeof covers==='object'?Object.entries(covers):[]);
 const allowedKey=key=>Object.hasOwn(FIRMS,key)&&key!=='casa_norte'&&(!Array.isArray(allowedFirmKeys)||allowedFirmKeys.includes(key));const companyKey=allowedKey(view.company)?view.company:allowedKey(view.firm)?view.firm:'all';
 const local={query:typeof view.query==='string'?view.query.slice(0,240):'',company:companyKey,page:Number.isSafeInteger(view.page)&&view.page>0?view.page:1};
 let visibleRevision=0,lastVisibleKey=null;
 const coverNodes=new Map();
 const root=el('section',{class:'unara-project-gallery','aria-label':'Galería de proyectos'});
 const header=el('header',{class:'pg-header'},el('div',{class:'pg-header-copy'},el('h1',{text:'Proyectos'}),el('p',{class:'pg-subtitle',text:'Tus proyectos, en un solo lugar.'})));
 const toolbar=el('div',{class:'pg-toolbar',role:'search','aria-label':'Buscar y filtrar proyectos'}),search=el('input',{type:'search',name:'project_search',maxLength:240,placeholder:'Buscar proyecto o cliente',value:local.query,disabled:busy,'aria-label':'Buscar proyecto o cliente',autocomplete:'off'}),searchBox=el('label',{class:'pg-search'},icon('search'),search);
 const company=el('select',{name:'project_company',disabled:busy,'aria-label':'Filtrar proyectos por empresa'},el('option',{value:'all',text:'Todas las empresas'}),...Object.entries(FIRMS).filter(([key])=>key!=='casa_norte').map(([value,text])=>el('option',{value,text,disabled:Array.isArray(allowedFirmKeys)&&!allowedFirmKeys.includes(value)})));company.value=local.company;
 const companyLabel=el('label',{class:'pg-company-filter'},el('span',{text:'Empresa'}),company);
 toolbar.append(searchBox,companyLabel);header.append(toolbar);root.append(header);
 const results=el('p',{class:'pg-results',role:'status','aria-live':'polite'}),grid=el('div',{class:'pg-grid'}),pagination=el('nav',{class:'pg-pagination','aria-label':'Páginas de proyectos'});
 root.append(results,grid,pagination);
 function remember(){onViewChange?.({...local});}
 function clientFor(project){return project.client_id?clientMap.get(project.client_id)||null:null;}
 function clientLabel(project){if(typeof clientLabelForProject==='function')return clientLabelForProject(project)||'Cliente no disponible';const client=clientFor(project);return client?.display_name||(!project.client_id?'Cliente por asignar':'Cliente no disponible');}
 function filteredProjects(){const query=fold(local.query);return source.filter(project=>(local.company==='all'||firmsByProject.get(project.id)?.has(local.company))&&(!query||fold((project.title||'')+' '+(typeof clientLabelForProject==='function'?clientLabel(project):clientFor(project)?.display_name||'')).includes(query))).sort((a,b)=>String(a.title||'').localeCompare(String(b.title||''),'es',{numeric:true,sensitivity:'base'}));}
 function empty(title,text,clear=false){
  const panel=el('div',{class:'pg-empty'},icon('folder'),el('h2',{text:title}),el('p',{text}));
  if(clear)panel.append(button('Limpiar filtros',()=>{local.query='';local.company='all';local.page=1;search.value='';company.value='all';remember();renderGrid();search.focus();}));
  return panel;
 }
 function placeholder(status){
  const label=status==='loading'?'Cargando foto…':status==='error'?'Foto no disponible':'Sin foto de portada';
  return el('span',{class:'pg-cover-placeholder'+(status==='loading'?' pg-cover-placeholder--loading':'')},icon('image'),el('span',{text:label}));
 }
 function paintCover(entry){
  const {cover,project}=entry,photo=photoState&&typeof photoState==='object'?photoState[project.id]:null;
  const hasReady=photo?.status==='ready'&&blobUrl(photo.url),status=hasReady?'ready':photo?.status==='loading'?'loading':photo?.status==='error'||photo?.status==='ready'?'error':'empty',url=hasReady?photo.url:null;
  if(entry.status===status&&entry.url===url)return;
  entry.status=status;entry.url=url;
  if(hasReady){
   const img=el('img',{src:url,alt:'',loading:'lazy',decoding:'async',width:480,height:360});
   img.addEventListener('error',()=>{if(img.parentNode===cover)cover.replaceChildren(placeholder('error'));},{once:true});cover.replaceChildren(img);
  }else cover.replaceChildren(placeholder(status));
 }
 function card(project){
  const title=project.title||'Proyecto sin nombre',article=el('article',{class:'pg-project-card','data-project-id':project.id}),cover=button('',()=>onOpenProject?.(project.id),{className:'pg-project-cover',ariaLabel:'Abrir proyecto: '+title});
  cover.disabled=busy||typeof onOpenProject!=='function';
  const entry={cover,project};coverNodes.set(project.id,entry);paintCover(entry);
  const photo=photoState&&typeof photoState==='object'?photoState[project.id]:null,hasReady=photo?.status==='ready'&&blobUrl(photo.url),hasCover=Boolean(coverMap.get(project.id)?.document_id||hasReady);
  const client=clientLabel(project),body=el('div',{class:'pg-project-body'}),heading=el('h2',{class:'pg-project-title'}),open=button(title,()=>onOpenProject?.(project.id),{className:'pg-title-button',ariaLabel:'Abrir proyecto: '+title});open.disabled=busy||typeof onOpenProject!=='function';open.title=title;heading.append(open);body.append(heading,el('p',{class:'pg-project-client',text:client,title:client}));
  const marks=el('div',{class:'pg-company-marks','aria-label':'Empresas asignadas al proyecto'});
  for(const firm of firmsByProject.get(project.id)||[]){
   const name=FIRMS[firm],mark=createCompanyFolderMark(document,firm),item=el('span',{class:'pg-company-mark',role:'img','aria-label':name,title:name});if(mark)item.append(mark);else item.append(el('span',{class:'pg-company-text',text:name}));marks.append(item);
  }
  if(marks.children.length)body.append(marks);else body.append(el('p',{class:'pg-company-empty',text:'Sin servicios activos'}));
  const value=progress(taskRowsByProject.get(project.id)||[]),applicable=Number.isSafeInteger(value.total)?value.total:0,completed=Number.isSafeInteger(value.completed)?value.completed:0,percent=typeof value.percent==='number'&&Number.isFinite(value.percent)?Math.max(0,Math.min(100,value.percent)):null;
  const meta=el('div',{class:'pg-progress-line'},el('span',{class:'pg-project-status',text:'Activo'}),el('span',{text:percent===null?'Sin tareas aplicables':completed+'/'+applicable+' tareas'}));
  if(percent!==null)meta.append(el('strong',{text:percent+'%'}));body.append(meta);
  const track=el('div',{class:'pg-progress-track','aria-hidden':'true'});if(percent!==null){const fill=el('span',{class:'pg-progress-fill'});fill.style.width=percent+'%';track.append(fill);}body.append(track);article.append(cover,body);
  const coverActions=el('div',{class:'pg-cover-actions'});
  if(typeof onCoverRequest==='function'||showDisabledCoverControls){const choose=button(hasCover?'Cambiar foto':'Añadir foto',()=>onCoverRequest(project),{className:'pg-cover-button',ariaLabel:(hasCover?'Cambiar':'Añadir')+' foto de portada de '+title});choose.disabled=busy||typeof onCoverRequest!=='function';if(choose.disabled)choose.title='La edición de portada no está habilitada para este acceso';choose.prepend(icon('camera'));coverActions.append(choose);}
  if(hasCover&&typeof onRemoveCover==='function'){const remove=button('',()=>onRemoveCover(project),{className:'pg-cover-button pg-cover-button--remove',ariaLabel:'Quitar foto de portada de '+title});remove.title='Quitar foto';remove.append(icon('close'));coverActions.append(remove);}
  if(coverActions.children.length)article.append(coverActions);
  article.setAttribute('data-companies',[...(firmsByProject.get(project.id)||[])].join(' '));
  return article;
 }
 function announceVisible(rows){
  const ids=rows.map(project=>project.id),key=ids.join('|');if(key===lastVisibleKey)return;lastVisibleKey=key;const revision=++visibleRevision;
  if(typeof onVisibleProjects!=='function')return;
  queueMicrotask(()=>{if(revision!==visibleRevision||!root.isConnected)return;try{const result=onVisibleProjects([...ids]);if(result&&typeof result.catch==='function')void result.catch(()=>{});}catch{/* The host owns photo loading errors and their visible state. */}});
 }
 function renderGrid(){
  const rows=filteredProjects(),total=rows.length,pages=Math.max(1,Math.ceil(total/PAGE_SIZE));local.page=Math.max(1,Math.min(local.page,pages));
  const visible=rows.slice((local.page-1)*PAGE_SIZE,local.page*PAGE_SIZE);coverNodes.clear();grid.replaceChildren();pagination.replaceChildren();
  if(!source.length){results.textContent='0 proyectos';grid.append(empty('Todavía no hay proyectos','Crea un proyecto para comenzar a organizar sus servicios y archivos.'));pagination.hidden=true;announceVisible([]);return;}
  if(!total){results.textContent='No hay proyectos que coincidan con la búsqueda.';grid.append(empty('Sin resultados','Prueba con otro nombre de proyecto o cliente, o cambia la empresa.',true));pagination.hidden=true;announceVisible([]);return;}
  const from=(local.page-1)*PAGE_SIZE+1,to=from+visible.length-1;
  results.textContent=total===1?'1 proyecto':total+' proyectos';
  if(total>PAGE_SIZE)results.textContent+=' · Mostrando '+from+'–'+to;
  for(const project of visible)grid.append(card(project));
  pagination.hidden=pages<=1;
  if(pages>1){
   const previous=button('Anterior',()=>{if(local.page<=1)return;local.page--;remember();renderGrid();grid.querySelector('.pg-title-button')?.focus();},{ariaLabel:'Página anterior de proyectos'});previous.disabled=busy||local.page<=1;
   const next=button('Siguiente',()=>{if(local.page>=pages)return;local.page++;remember();renderGrid();grid.querySelector('.pg-title-button')?.focus();},{ariaLabel:'Página siguiente de proyectos'});next.disabled=busy||local.page>=pages;
   pagination.append(previous,el('span',{text:'Página '+local.page+' de '+pages}),next);
  }
  announceVisible(visible);
 }
 search.addEventListener('input',()=>{if(busy)return;local.query=search.value;local.page=1;remember();renderGrid();});
 company.addEventListener('change',()=>{if(busy||company.value!=='all'&&!allowedKey(company.value))return;local.company=Object.hasOwn(FIRMS,company.value)?company.value:'all';local.page=1;remember();renderGrid();});
 root.updatePhotos=()=>{if(!root.isConnected)return;for(const entry of coverNodes.values())if(entry.cover.isConnected&&root.contains(entry.cover))paintCover(entry);};
 renderGrid();
 return root;
}
