import {FIRMS} from '../1.3.0/model.mjs';
import {createCompanyFolderMark} from '../1.5.7/company-folder-marks.mjs';

const rows=value=>Array.isArray(value)?value:[];
const label=value=>typeof value==='string'&&value.trim()?value.trim():'';
const count=value=>Number.isSafeInteger(value)&&value>=0;
const fold=value=>String(value??'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLocaleLowerCase('es').trim();
function factory(document){
 if(!document?.createElement)throw TypeError('Falta el documento de la vista general.');
 const el=(tag,props={},...children)=>{const node=document.createElement(tag);for(const[key,value]of Object.entries(props)){if(key==='text')node.textContent=String(value??'');else if(key==='class')node.className=value;else if(key in node)node[key]=value;else node.setAttribute(key,String(value));}for(const child of children.flat())if(child!=null)node.append(child.nodeType?child:document.createTextNode(String(child)));return node;};
 return el;
}
function aggregateValid(row,projectId){
 if(!row||typeof row.id!=='string'||!row.id||row.project_id!==projectId||!Object.hasOwn(FIRMS,row.firm_key))return false;
 if(!count(row.total_tasks)||!count(row.completed_tasks)||row.completed_tasks>row.total_tasks||!count(row.overdue_count)||row.overdue_count>row.total_tasks-row.completed_tasks)return false;
 if(row.total_tasks===0?row.percent!==null:!Number.isSafeInteger(row.percent)||row.percent<0||row.percent>100)return false;
 if(row.stage_count!=null||row.completed_stage_count!=null){if(!count(row.stage_count)||!count(row.completed_stage_count)||row.completed_stage_count>row.stage_count)return false;}
 return true;
}
/** Read-only presentation over the host's explicitly authorized aggregate DTO.
 * This module never reads tasks, contacts, documents, finance or company profiles.
 */
export function renderProjectOverview({document,project=null,services=[],loadState={status:'loading'},busy=false,onRefresh,onChangeProject}={}){
 const el=factory(document),status=loadState?.status||'loading',root=el('section',{class:'unara-project-overview','aria-label':'Vista general del proyecto','aria-busy':busy||status==='loading'||status==='idle'?'true':'false'});
 const button=(text,fn,disabled=false)=>{const node=el('button',{type:'button',class:'po-button',text,disabled:busy||disabled||typeof fn!=='function'});node.addEventListener('click',()=>{if(!node.disabled)fn();});return node;};
 const header=el('header',{class:'po-heading'},el('div',{class:'po-heading-copy'},el('div',{class:'po-title-line'},el('h2',{text:'Vista general'}),el('span',{class:'po-readonly',text:'Solo lectura'})),el('p',{class:'po-muted',text:'Avance de los servicios del proyecto.'}))),actions=el('div',{class:'po-actions'});
 if(typeof onChangeProject==='function')actions.append(button('Cambiar proyecto',onChangeProject));
 if(typeof onRefresh==='function')actions.append(button('Actualizar',onRefresh,status==='loading'));
 if(actions.children.length)header.append(actions);root.append(header);
 const notice=(text,error=false)=>el('p',{class:'po-notice'+(error?' po-notice--error':''),role:error?'alert':'status',text});
 if(status==='loading'||status==='idle'){root.append(notice('Consultando el avance del proyecto…'));return root;}
 if(status!=='ready'){root.append(notice(label(loadState?.message)||'No se pudo consultar la vista general. Actualiza para intentarlo de nuevo.',true));return root;}
 if(!project||typeof project.id!=='string'||!project.id||!label(project.title)){root.append(el('div',{class:'po-empty'},el('h3',{text:'Selecciona un proyecto'}),el('p',{class:'po-muted',text:'Elige un proyecto disponible para consultar su avance.'})));return root;}
 const available=rows(services),ids=new Set(available.map(row=>row?.id));
 if(!Array.isArray(services)||available.some(row=>!aggregateValid(row,project.id))||ids.size!==available.length){root.append(notice('No se pudo confirmar el avance de todos los servicios. Actualiza la lectura antes de continuar.',true));return root;}
 if(loadState.message)root.append(notice(loadState.message));
 if(!available.length){root.append(el('div',{class:'po-empty'},el('h3',{text:'Sin servicios para mostrar'}),el('p',{class:'po-muted',text:'No hay servicios disponibles en esta lectura del proyecto.'})));return root;}
 const grid=el('div',{class:'po-service-grid'}),firmCounts=new Map(),firmPositions=new Map();
 for(const service of available)firmCounts.set(service.firm_key,(firmCounts.get(service.firm_key)||0)+1);
 for(const service of available){
  const firm=FIRMS[service.firm_key],mark=createCompanyFolderMark(document,service.firm_key),card=el('article',{class:'po-service-card','aria-label':firm+' · avance del servicio'}),identity=el('header',{class:'po-service-heading'}),art=el('span',{class:'po-company-mark','aria-hidden':'true'});
  if(mark)art.append(mark);identity.append(art,el('div',{class:'po-service-titles'},el('h3',{text:firm})));
  const position=(firmPositions.get(service.firm_key)||0)+1;firmPositions.set(service.firm_key,position);
  identity.lastElementChild.append(el('p',{class:'po-service-title',text:firmCounts.get(service.firm_key)>1?'Servicio activo · '+position+' de '+firmCounts.get(service.firm_key):'Servicio activo'}));
  card.append(identity);
  const total=service.total_tasks,complete=service.completed_tasks,percentage=service.percent,progressLabel=percentage===null?'Sin tareas aplicables':complete+' de '+total+' tareas aplicables completadas';
  card.append(el('div',{class:'po-progress-label'},el('span',{text:total===0?'Sin tareas aplicables':complete+'/'+total+' tareas completadas'}),el('strong',{text:percentage===null?'—':percentage+'%'})));
  if(percentage!==null)card.append(el('progress',{class:'po-progress',max:100,value:percentage,'aria-label':progressLabel}));
  else card.append(el('div',{class:'po-progress-empty','aria-hidden':'true'}));
  const meta=el('div',{class:'po-service-meta'});
  if(service.stage_count!=null)meta.append(el('span',{class:'po-stage-count',text:service.stage_count===0?'Sin etapas registradas':service.completed_stage_count+'/'+service.stage_count+' etapas completadas'}));
  meta.append(el('span',{class:service.overdue_count>0?'po-overdue':'po-no-overdue',text:service.overdue_count>0?service.overdue_count+' tarea'+(service.overdue_count===1?' atrasada':'s atrasadas'):'Sin tareas atrasadas'}));card.append(meta);grid.append(card);
 }
 root.append(el('p',{class:'po-summary',text:available.length+' servicio'+(available.length===1?'':'s')+' en esta vista'}),grid);return root;
}
/** Staff picker: only project IDs/titles. No directory or cover data is read. */
export function renderOverviewProjectPicker({document,projects=[],onSelectProject,busy=false,message='',requestedCompany=null}={}){
 const el=factory(document),root=el('section',{class:'unara-overview-project-picker','aria-label':'Seleccionar proyecto','aria-busy':busy?'true':'false'}),company=Object.hasOwn(FIRMS,requestedCompany)?FIRMS[requestedCompany]:null;
 root.append(el('header',{class:'opp-heading'},el('h2',{text:'Selecciona un proyecto'}),el('p',{class:'opp-muted',text:company?'Elige un proyecto para el espacio de '+company+'.':'Elige un proyecto disponible para continuar.'})));
 if(message)root.append(el('p',{class:'opp-notice',role:'status',text:message}));
 const source=rows(projects),valid=Array.isArray(projects)&&source.every(row=>row&&typeof row.id==='string'&&row.id&&label(row.title)),unique=new Map(source.map(row=>[row?.id,row]));
 if(!valid||unique.size!==source.length){root.append(el('p',{class:'opp-notice opp-notice--error',role:'alert',text:'No se pudieron confirmar los proyectos disponibles. Actualiza la lectura.'}));return root;}
 const search=el('input',{type:'search',name:'overview_project_search',class:'opp-search',maxLength:240,placeholder:'Buscar proyecto','aria-label':'Buscar proyecto',autocomplete:'off',disabled:busy}),results=el('p',{class:'opp-results',role:'status','aria-live':'polite'}),grid=el('div',{class:'opp-project-grid'}),pagination=el('nav',{class:'opp-pagination','aria-label':'Páginas de proyectos'});
 const ordered=[...unique.values()].sort((a,b)=>a.title.localeCompare(b.title,'es',{numeric:true,sensitivity:'base'}));let page=1;
 root.append(search,results,grid,pagination);
 const button=(text,fn,disabled=false)=>{const node=el('button',{type:'button',class:'opp-page-button',text,disabled:busy||disabled});node.addEventListener('click',()=>{if(!node.disabled)fn();});return node;};
 function draw(){
  const term=fold(search.value),filtered=ordered.filter(project=>!term||fold(project.title).includes(term)),pages=Math.max(1,Math.ceil(filtered.length/24));page=Math.min(page,pages);const start=(page-1)*24,visible=filtered.slice(start,start+24);grid.replaceChildren();pagination.replaceChildren();pagination.hidden=pages<=1;
  results.textContent=busy?'Consultando proyectos…':filtered.length+' proyecto'+(filtered.length===1?'':'s');
  if(!ordered.length&&label(message)&&!busy){results.textContent='';pagination.hidden=true;return;}
  if(!filtered.length){grid.append(el('div',{class:'opp-empty'},el('h3',{text:busy?'Consultando proyectos…':ordered.length?'Sin resultados':'No hay proyectos disponibles'}),el('p',{class:'opp-muted',text:busy?'Estamos comprobando los proyectos disponibles para tu acceso.':ordered.length?'Prueba con otro nombre de proyecto.':'Los proyectos disponibles aparecerán aquí cuando estén asignados a tu acceso.'})));return;}
  for(const project of visible){const node=el('button',{type:'button',class:'opp-project',disabled:busy||typeof onSelectProject!=='function','aria-label':'Abrir proyecto: '+project.title},el('strong',{text:project.title}),el('span',{text:'Ver proyecto','aria-hidden':'true'}));node.addEventListener('click',()=>{if(!node.disabled)onSelectProject(project.id);});grid.append(node);}
  if(pages>1)pagination.append(button('Anterior',()=>{page--;draw();grid.querySelector('.opp-project')?.focus();},page<=1),el('span',{text:'Página '+page+' de '+pages}),button('Siguiente',()=>{page++;draw();grid.querySelector('.opp-project')?.focus();},page>=pages));
 }
 search.addEventListener('input',()=>{if(busy)return;page=1;draw();});draw();return root;
}
