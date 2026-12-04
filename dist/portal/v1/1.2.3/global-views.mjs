const list=value=>Array.isArray(value)?value:[];
function elements(root){
 const document=root.ownerDocument;
 const el=(tag,props={},...children)=>{const n=document.createElement(tag);for(const[k,v]of Object.entries(props)){if(k==='text')n.textContent=String(v??'');else if(k==='class')n.className=v;else if(k in n)n[k]=v;else n.setAttribute(k,String(v));}for(const child of children.flat())if(child!=null)n.append(child.nodeType?child:document.createTextNode(String(child)));return n;};
 const button=(label,callback)=>{const n=el('button',{type:'button',class:'secondary',text:label});n.addEventListener('click',()=>callback?.());return n;};
 return {el,button};
}
/** Read-only index over the existing authorized document records.
 * The download callback receives the ORIGINAL approved metadata row.
 * Admin file operations remain in the existing project administration.
 */
export function renderGlobalDocuments({root,data,admin=false,view={},downloadState={},onDownload,onOpenProject,onChangeView,onRefresh}={}){
 const {el,button}=elements(root),original=admin?data.sharing?.documents:data.documents,available=Array.isArray(original),projects=new Map(list(data.projects).map(p=>[p.id,p])),services=new Map(list(data.services).map(s=>[s.id,s]));
 const filters={query:typeof view.query==='string'?view.query:'',projectId:typeof view.projectId==='string'&&projects.has(view.projectId)?view.projectId:'all',includeInactive:admin&&view.includeInactive===true};
 const panel=el('section',{class:'unara-documents'},el('div',{class:'portal-heading'},el('div',{},el('p',{class:'eyebrow',text:admin?'Archivos de todos los proyectos':'Archivos compartidos contigo'}),el('h1',{text:'Documentos'}))));
 root.replaceChildren(panel);
 if(!available){panel.append(el('p',{class:'notice error',role:'alert',text:'No se pudo consultar la fuente de documentos.'}),button('Reintentar',onRefresh));return;}
 const bar=el('div',{class:'unara-document-filters'}),query=el('input',{type:'search',name:'document_query',value:filters.query,'aria-label':'Buscar documentos',placeholder:'Buscar por nombre'}),select=el('select',{name:'document_project','aria-label':'Proyecto de los documentos'});
 select.append(el('option',{value:'all',text:'Todos los proyectos'}));for(const p of projects.values())select.append(el('option',{value:p.id,text:p.title}));select.value=filters.projectId;
 const change=()=>{onChangeView?.({...filters});renderRows();};
 query.addEventListener('input',()=>{filters.query=query.value;change();});select.addEventListener('change',()=>{filters.projectId=select.value;change();});
 bar.append(el('label',{},'Buscar',query),el('label',{},'Proyecto',select));
 if(admin){const inactive=el('input',{type:'checkbox',name:'document_inactive',checked:filters.includeInactive});inactive.addEventListener('change',()=>{filters.includeInactive=inactive.checked;change();});bar.append(el('label',{class:'unara-checkbox'},inactive,'Incluir retirados'));}
 const results=el('div',{class:'unara-document-results'});panel.append(bar,results);
 function renderRows(){
  const term=filters.query.trim().toLocaleLowerCase('es'),rows=original.filter(d=>projects.has(d.project_id)&&(filters.includeInactive||d.active!==false)&&(filters.projectId==='all'||d.project_id===filters.projectId)&&(!term||(String(d.title||'')+' '+String(d.file_name||'')).toLocaleLowerCase('es').includes(term)));
  const count=el('p',{class:'muted',role:'status',text:rows.length+' documentos'});results.replaceChildren(count);
  if(!rows.length){results.append(el('div',{class:'card unara-empty'},el('h2',{text:original.length?'Sin coincidencias':'Todavía no hay documentos'}),el('p',{class:'muted',text:admin?'Los documentos que registres en cada proyecto aparecerán aquí.':'Aquí verás únicamente los archivos que el equipo comparta contigo.'})));return;}
  const wrap=el('div',{class:'unara-table-wrap',tabindex:0,role:'region','aria-label':'Índice de documentos; desplazamiento horizontal'}),table=el('table',{class:'unara-doc-table'},el('caption',{class:'visually-hidden',text:'Documentos autorizados por proyecto'}),el('thead',{},el('tr',{},['Documento','Proyecto','Proceso','Visibilidad','Acciones'].map(text=>el('th',{scope:'col',text}))))),body=el('tbody');
  for(const originalRow of rows){
   const project=projects.get(originalRow.project_id),service=services.get(originalRow.service_id),status=downloadState[originalRow.id],actions=el('td'),row=el('tr',{'data-document-id':originalRow.id});
   if(!admin&&typeof onDownload==='function'){const download=button(status?.status==='opening'?'Preparando…':'Descargar',()=>onDownload(originalRow));download.disabled=status?.status==='opening';actions.append(download);}
   actions.append(button('Ver en proyecto',()=>onOpenProject?.(project.id)));
   if(status?.status==='error')actions.append(el('p',{class:'error',role:'alert',text:'No se pudo descargar. Vuelve a intentarlo.'}));
   if(status?.status==='ready')actions.append(el('p',{role:'status',text:'Documento preparado.'}));
   row.append(el('td',{},el('strong',{text:originalRow.title||originalRow.file_name||'Documento'}),el('small',{class:'muted',text:originalRow.file_name||''})),el('td',{text:project.title}),el('td',{text:service?.title||'General del proyecto'}),el('td',{text:originalRow.active===false?'Retirado':originalRow.shared_with_client===true?'Compartido':'Interno'}),actions);body.append(row);
  }
  table.append(body);wrap.append(table);results.append(wrap);
 }
 renderRows();
}
export function renderBillingOverview({root}={}){
 const {el}=elements(root);
 const heading=el('div',{class:'portal-heading'},el('div',{},el('p',{class:'eyebrow',text:'Facturación'}),el('h1',{text:'Billing'})));
 const empty=el('article',{class:'card unara-empty'},el('h2',{text:'La facturación todavía no está conectada'}),el('p',{class:'muted',text:'Aquí podrás consultar las facturas y los pagos publicados para tus proyectos cuando se habilite esta sección.'}));
 root.replaceChildren(el('section',{class:'unara-billing'},heading,empty));
}
