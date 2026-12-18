// One read across authorized companies. No editable records are kept here.
const fold=s=>s.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLocaleLowerCase('es').trim()
const id=v=>typeof v==='string'&&/^[\da-f]{8}-(?:[\da-f]{4}-){3}[\da-f]{12}$/i.test(v)
export function directoryCompanies(access){
 return access?.kind==='scoped'&&access.activation_ready===true?access.memberships.filter(m=>
  m.firm_key!=='casa_norte'&&['company_admin','view_only'].includes(m.level)&&
  ['operations.read','clients.read'].every(k=>m.capabilities.includes(k))).map(m=>m.firm_key):[]
}
export function directoryRows(data,access){
 const allowed=directoryCompanies(access),seen=new Set()
 if(!allowed.length||!data||data.owner!==access.user_id||!access.permission_fingerprint||
    data.proof!==access.permission_fingerprint||!Array.isArray(data.rows))throw Error('scope')
 for(const r of data.rows){
  const key=r.kind+'-'+r.id
  if(!id(r.id)||seen.has(key)||!['client','person'].includes(r.kind)||typeof r.name!=='string'||!r.name.trim()||
     typeof r.archived!=='boolean'||![r.links,r.projects].every(n=>Number.isSafeInteger(n)&&n>=0)||
     !Array.isArray(r.sources)||!r.sources.length||!r.sources.every(s=>allowed.includes(s.firm)&&id(s.id)))throw Error('record')
  seen.add(key)
 }
 return data.rows
}
export function createDirectory({client,companies,notify,authorize}){
 let view
 function reset(){view=null}
 function render({document:doc,access,live,admins,open,busy}){
  if(!view||view.access!==access)view={access,phase:'idle',rows:[],kind:'client',firm:'all',filter:'active',query:'',page:0}
  const v=view,current=()=>view===v&&live()
  const canAct=()=>current()&&!busy
  async function read(){
   if(!canAct()||v.phase==='loading')return
   v.phase='loading';v.rows=[];notify()
   try{
    if(!await authorize(access.user_id,current)||!current())throw Error('stale')
    const {data,error}=await client.rpc('unara_v1311_directory',{})
    if(error||!current())throw Error('scope')
    v.rows=directoryRows(data,access);v.phase='ready'
   }catch{v.rows=[];v.phase='error'}
   if(current())notify()
  }
  if(!busy&&v.phase==='idle')queueMicrotask(read)
  function node(tag,cls='',title){
   const n=doc.createElement(tag);if(cls)n.className=cls
   if(title!=null)n.textContent=title
   return n
  }
  function button(label,fn,cls=''){
   const b=node('button',cls,label);b.type='button';b.disabled=busy
   b.onclick=()=>{if(canAct())fn()};return b
  }
  function select(label,choices,value,fn){
   const s=node('select');s.setAttribute('aria-label',label);s.disabled=busy
   for(const [key,text] of choices){const o=node('option','',text);o.value=key;s.append(o)}
   s.value=value;s.onchange=()=>{if(canAct())fn(s.value)};return s
  }
  const firms=directoryCompanies(access),isClient=v.kind==='client'
  const root=node('section','ud-all'),heading=node('header'),title=node('div'),actions=node('div','ud-actions')
  root.setAttribute('aria-label','Directorio general')
  title.append(node('small','','UNARA'),node('h2','',isClient?'Clientes':'Contactos'))
  const refresh=button('Actualizar',()=>void read());refresh.disabled=busy||v.phase==='loading'
  actions.append(refresh)
  if(admins.length)actions.append(select('Gestionar en una empresa',[['','Gestionar en…'],...admins.map(k=>[k,companies[k]])],'',key=>{if(admins.includes(key))open(key)}))
  heading.append(title,actions);root.append(heading)
  const tabs=node('nav');tabs.setAttribute('aria-label','Clientes y contactos')
  for(const [kind,label] of [['client','Clientes'],['person','Contactos']]){
   const tab=button(label,()=>{v.kind=kind;v.query='';v.page=0;notify()})
   if(v.kind===kind)tab.setAttribute('aria-current','page')
   tabs.append(tab)
  }
  root.append(tabs)
  if(v.phase!=='ready'){
   const msg=node('p','',v.phase==='error'?'No se pudo confirmar el directorio. Actualiza el acceso o abre una empresa en Gestionar en…':'Consultando las empresas autorizadas…')
   msg.setAttribute('role',v.phase==='error'?'alert':'status');root.append(msg);return root
  }
  const filters=node('div','ud-filters'),search=node('input'),content=node('div')
  search.type='search';search.placeholder=isClient?'Buscar clientes':'Buscar contactos'
  search.setAttribute('aria-label',search.placeholder);search.value=v.query;search.disabled=busy
  search.dataset.focusKey='unara-directory';search.maxLength=180
  search.oninput=()=>{if(canAct()){v.query=search.value;v.page=0;draw()}}
  filters.append(search,select('Empresa del directorio',[['all','Todas las empresas'],...firms.map(k=>[k,companies[k]])],v.firm,k=>{v.firm=k;v.page=0;draw()}),
   select('Estado de la ficha',[['active','Activos'],['archived','Archivados'],['all','Todos']],v.filter,k=>{v.filter=k;v.page=0;draw()}))
  root.append(filters,content)
  function draw(){
   const rows=v.rows.filter(r=>r.kind===v.kind&&(v.firm==='all'||r.sources.some(s=>s.firm===v.firm))&&
    (v.filter==='all'||r.archived===(v.filter==='archived'))&&fold(r.name).includes(fold(v.query)))
   const pages=Math.max(1,Math.ceil(rows.length/40));v.page=Math.max(0,Math.min(v.page,pages-1))
   const total=node('p','ud-count',rows.length+' '+(isClient?(rows.length===1?'cliente':'clientes'):(rows.length===1?'contacto':'contactos'))+' · '+(companies[v.firm]||'Todas las empresas'))
   total.setAttribute('role','status');content.replaceChildren(total)
   if(!rows.length){content.append(node('p','','Sin coincidencias. Prueba otro nombre o cambia los filtros.'));return}
   const table=node('table'),tr=node('tr'),head=node('thead'),body=node('tbody')
   const labels=[isClient?'Cliente':'Contacto','Empresa',isClient?'Contactos':'Clientes','Proyectos activos']
   for(const label of labels){const th=node('th','',label);th.scope='col';tr.append(th)}
   head.append(tr);table.append(head,body)
   for(const r of rows.slice(40*v.page,40*v.page+40)){
    const row=node('tr'),name=node('td'),tags=node('td','ud-companies')
    const sources=[...new Map([...r.sources].reverse().map(s=>[s.firm,s])).values()].reverse()
    const manage=s=>open(s.firm,{id:s.id,kind:r.kind})
    const selected=sources.find(s=>admins.includes(s.firm)&&(v.firm==='all'||s.firm===v.firm))
    if(selected&&sources.length===1)name.append(button(r.name,()=>manage(selected),'ud-name'))
    else name.append(node('strong','',r.name))
    if(r.archived)name.append(node('small','',' · Archivado'))
    for(const s of sources){
     const label=companies[s.firm],tag=admins.includes(s.firm)?button(label,()=>manage(s),'ud-firm'):node('span','ud-firm',label)
     if(tag.tagName==='BUTTON')tag.setAttribute('aria-label','Abrir '+r.name+' en '+label)
     else tag.title='Solo lectura'
     tags.append(tag)
    }
    row.append(name,tags)
    for(const [i,count] of [r.links,r.projects].entries()){
     const number=node('td','ud-number');number.append(node('span','',labels[i+2]+' '),String(count));row.append(number)
    }
    body.append(row)
   }
   content.append(table)
   if(pages>1){
    const pager=node('div','ud-actions'),prev=button('Anterior',()=>{v.page--;draw()}),next=button('Siguiente',()=>{v.page++;draw()})
    prev.disabled=busy||!v.page;next.disabled=busy||v.page+1===pages;pager.append(prev,node('span','',(v.page+1)+' / '+pages),next);content.append(pager)
   }
  }
  draw();return root
 }
 return {render,reset}
}
