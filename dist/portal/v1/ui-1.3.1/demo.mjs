import {renderProjectGallery} from './project-gallery.mjs'
import {controls,stamp,mark,match} from './compact-kit.mjs'
import {catalog} from './demo-catalog.mjs'
import {FIRMS,STATUSES,progress} from '../1.5.43/model.mjs'
import {renderAdminHome} from './admin-home.mjs'
import {showHistory} from './history.mjs'
import {scheduleView} from './construction.mjs'
import {day,date,plan} from './weekly-model.mjs'
const {e,b,select}=controls(document)
const today=new Intl.DateTimeFormat('sv-SE',{timeZone:'America/Mexico_City'}).format(new Date()),offset=n=>date(day(today)+n)
const project={id:'demo',title:'Residencial Oliva',status:'active'},customer='Oliva Desarrollo · DEMO'
const data={projects:[project],services:[],tasks:[],stages:[]}
const names=['Ana Solís','Mario León','Julia Ríos','Eva Cano','Saúl Mora','Diana Gil']
const people=names.map((label,i)=>({id:'user'+i,label})),events=[]
const houses=['Roble','Cedro','Nogal','Pino','Fresno']
const phases=['Preconstrucción','Ejecución','Entrega y garantías']
const logs=(t,kind,note,actor='me',created=new Date().toISOString())=>events.unshift({task:t.id,kind,note,created,actor})
for(const [i,v]of catalog.entries()){
 const id=v.firm_key,step=[4,9,7,6,5,4][i],completed=[8,4,5,7,3,2][i],origin=-completed*step-[6,8,9,3,6,1][i]
 data.services.push({id,title:v.title,project_id:project.id,firm_key:id,active:true,start_on:offset(origin),end_on:offset(origin+step*v.tasks.length-1)})
 data.stages.push({id,service_id:id,title:v.title})
 for(const [j,title]of v.tasks.entries()){
  const start=offset(origin+step*j),end=offset(origin+step*(j+1)-1)
  const t={id:id+j,stage_id:id,title,phase:j<5?0:j<10?1:2,starts_on:start,due_on:end,baseStart:start,baseEnd:end,assignee_label:names[(i+(j%3===2?1:0))%6],status:j<completed?'completed':j===completed?'in_progress':j===completed+1&&i%2?'blocked':'pending',subs:[],notes:[]}
  if(j===completed+2)t.predecessor_id=id+(j-1)
  if(id==='amplify')t.subs=[{title:'Revisar evidencia',done:j<completed},{title:'Confirmar con residente',done:j<completed}]
  data.tasks.push(t)
  const time=Date.now()-(i*27+j+100)*3600000
  t.updated_at=new Date(time+(t.status==='pending'?0:75*3600000)).toISOString()
  logs(t,'create','',people[(i+1)%6].id,new Date(time).toISOString())
  if(t.status!=='pending')logs(t,'status','pending → '+t.status,people[i].id,new Date(time+75*3600000).toISOString())
 }
}
const getTasks=key=>data.tasks.filter(t=>t.stage_id===key)
const dependencies=()=>{for(const t of data.tasks)t.dependency_blocked=!!t.predecessor_id&&!['completed','not_applicable'].includes(data.tasks.find(p=>p.id===t.predecessor_id)?.status)}
dependencies()
const retained={...data,projects:[{...project,disposition:'retain'}],services:[...data.services,{id:'casa_norte',firm_key:'casa_norte',project_id:project.id,title:'Administración de inmueble · Ejemplo',active:true,start_on:offset(-6),end_on:offset(15)}],stages:[...data.stages,{id:'casa_norte',service_id:'casa_norte',title:'Entrega y operación'}],tasks:[...data.tasks,...['Inventario y entrega de llaves','Recorrido de recepción','Alta de mantenimiento','Preparación para renta'].map((title,i)=>({title,id:'cn'+i,notes:[],subs:[],stage_id:'casa_norte',status:['completed','in_progress','pending','pending'][i],starts_on:offset(5*i-6),due_on:offset(5*i-2),assignee_label:names[i]}))]}
const standard={...data}
const allFirms=Object.keys(FIRMS)
const feed={data,today,allowedFirms:allFirms,owner:'me',readEvents:async firm=>({data:{people,events:events.filter(x=>getTasks(firm).some(t=>t.id===x.task))}})}
const root=document.querySelector('main'),rail=document.querySelector('aside')
const panel=(...children)=>e('section','paper',...children)
const heading=(title,...items)=>e('div','line',e('h2','',title),...items)
const field=(placeholder,value='',type='text')=>{const input=e('input','');Object.assign(input,{type,value,placeholder});input.setAttribute('aria-label',placeholder);return input}
const choose=(label,values,current,fn)=>{const s=select(label,values.map(v=>Array.isArray(v)?v:[v,v]),fn);s.value=current;return s}
function tabs(values,current,fn){
 return e('nav','d-tabs',values.map(x=>b(x,()=>fn(x),x===current?'chosen':'')))
}
function table(cols,rows){
 return e('div','scroll',e('table','sheet',e('thead','',e('tr','',cols.map(x=>e('th','',x)))),e('tbody','',rows.map(row=>e('tr','',row.map(x=>e('td','',x)))))))
}
function modal(title,...children){
 const d=e('dialog','u311')
 d.append(heading(title,b('Cerrar',()=>d.close())),...children)
 document.body.append(d);d.onclose=()=>d.remove();d.showModal();return d
}
function history(){showHistory(modal('Registro de actividad'),()=>feed)}
let taskTab='Todas',section='Home',tab='overview',view={},directory='Clientes',job=0,mode='Gantt',zoom='Semana',baseline=false,filter='',person='',text='',full=false,unit='Cronograma',group='Gestión de obra'
const go=k=>{section=k;full=false;render();window.scrollTo(0,0)}
const cycle=t=>({pending:'in_progress',in_progress:'completed',blocked:'in_progress',completed:'pending'})[t.status]
function change(t,next){
 if(t.dependency_blocked||next===t.status)return
 logs(t,'status',t.status+' → '+next);t.status=next;dependencies();render()
}
function state(t){
 const x=b(t.dependency_blocked?'↳ Dependencia':({pending:'○ ',in_progress:'◐ ',completed:'✓ ',blocked:'Ⅱ '})[t.status]+STATUSES[t.status],t.dependency_blocked?null:()=>change(t,cycle(t)),'pill '+(t.dependency_blocked?'blocked':t.status))
 x.title=t.dependency_blocked?'Requiere '+data.tasks.find(p=>p.id===t.predecessor_id)?.title:'Cambiar a '+STATUSES[cycle(t)];return x
}
function detail(t){
 const d=modal(t.title),tasks=getTasks(t.stage_id)
 function draw(){
  const start=field('Inicio',t.starts_on,'date'),end=field('Fin',t.due_on,'date'),note=field('Comentario'),sub=field('Subtarea nueva'),warn=e('p','warn')
  const parent=choose('Predecesora',[['','Sin dependencia'],...tasks.filter(x=>x!==t).map(x=>[x.id,x.title])],t.predecessor_id||'',()=>{})
  const person=choose('Responsable',names,t.assignee_label,()=>{})
  const status=choose('Estado',Object.entries(STATUSES).slice(0,4),t.status,()=>{});status.disabled=t.dependency_blocked
  const save=()=>{
   try{
    const links=Object.fromEntries(tasks.filter(x=>x.predecessor_id).map(x=>[x.id,x.predecessor_id]))
    links[t.id]=parent.value
    for(let p=parent.value;p;p=links[p])if(p===t.id)throw Error('La dependencia formaría un ciclo.')
    const prev=tasks.find(x=>x.id===parent.value)
    if(prev&&prev.due_on>=start.value)throw Error('El inicio debe ser posterior al fin de la predecesora.')
    if(prev&&prev.status!=='completed'&&status.value!=='pending'&&status.value!=='blocked')throw Error('Hay una dependencia pendiente. Elige En espera.')
    if(start.value!==t.starts_on||end.value!==t.due_on){
     const moves=plan(tasks.map(x=>({...x,predecessor_id:null})),links,t.id,start.value,end.value)
     for(const m of moves){const x=tasks.find(o=>o.id===m.id);Object.assign(x,m);logs(x,'plan','')}
     const service=data.services.find(s=>s.id===t.stage_id)
     service.start_on=tasks.map(x=>x.starts_on).sort()[0];service.end_on=tasks.map(x=>x.due_on).sort().at(-1)
    }
    if(t.assignee_label!==person.value){t.assignee_label=person.value;logs(t,'update','')}
    if(parent.value!==(t.predecessor_id||'')){t.predecessor_id=parent.value;logs(t,'link','')}
    if(note.value.trim()){t.notes.push(note.value.trim());logs(t,'comment',note.value.trim())}
    if(sub.value.trim()){t.subs.push({title:sub.value.trim(),done:false});logs(t,'subtask',sub.value.trim())}
    dependencies();change(t,status.value);d.close();render()
   }catch(err){warn.textContent=err.message}
  }
  d.append(e('p','',project.title+' / '+FIRMS[t.stage_id]),e('div','fields',...[['Responsable',person],['Estado',status],['Inicio',start],['Fin',end],['Predecesora',parent]].map(([k,n])=>e('label','',k,n))),e('p','d-muted','Los cambios de fin recorren las tareas vinculadas.'),e('h3','','Subtareas'))
  for(const s of t.subs){
   const check=field(s.title,'','checkbox');check.checked=s.done
   check.onchange=()=>{s.done=check.checked;logs(t,'check',s.title);render()}
   d.append(e('label','check',check,s.title))
  }
  d.append(sub,e('h3','','Comentarios'),...events.filter(x=>x.task===t.id&&x.kind==='comment').map(x=>e('article','task-note',e('small','','Tú · '+new Date(x.created).toLocaleString('es-MX',{dateStyle:'medium',timeStyle:'short'})),e('p','',x.note))),note,warn,b('Guardar cambios',save,'primary'))
 }
 draw()
}
// Reference from the private 3.6.9 review. Only one route applies per project.
let development=false
const nrDefault=data.services.find(s=>s.id==='northreach')
const nrRow=data.tasks.find(t=>t.id==='northreach3')
const nrTitle=nrDefault.title,nrStep=nrRow.title
const pendingScope=['Estudios y factibilidad','Definición del desarrollo','Replat o subdivisión, si corresponde','Arquitectura e ingenierías','Permisos y autorizaciones','Urbanización, accesos y servicios, si corresponde']
function routePreview(){
 const scope=choose('Modalidad Northreach',['Shovel Ready','Desarrollo desde cero'],development?'Desarrollo desde cero':'Shovel Ready',v=>{
  development=v==='Desarrollo desde cero'
  nrDefault.title=development?'Desarrollo desde cero':nrTitle
  nrRow.title=development?'Validación de expediente y pendientes de desarrollo':nrStep
  data.stages.find(g=>g.id==='northreach').title=nrDefault.title
  render()
 })
 const box=panel(heading('Modalidad del proyecto',scope))
 box.append(e('p','d-muted','Una modalidad por proyecto. Catálogo de referencia para la demo.'))
 if(development)box.append(e('details','',e('summary','','6 actividades por confirmar · excluidas del avance'),e('ul','',pendingScope.map(x=>e('li','',x)))))
 return box
}
let stress=false
const examples=['Lomas del Río','Parque Magnolia','Casa Brisa','Paseo Central','Terrazas del Sol','Vista Lago','Bosque Sur']
function portfolio(){
 if(!stress)return data
 const out=Object.fromEntries(Object.entries(data).map(([k,v])=>[k,[...v]]))
 for(const [i,title] of examples.entries()){
  const prefix='sample'+i+'-',id=prefix+'project',shift=x=>date(day(x)+[7,-12,16,24,-8,3,11][i])
  out.projects.push({id,title,status:'active'})
  for(const s of standard.services)out.services.push({...s,id:prefix+s.id,project_id:id,start_on:shift(s.start_on),end_on:shift(s.end_on)})
  for(const g of standard.stages)out.stages.push({...g,id:prefix+g.id,service_id:prefix+g.service_id})
  for(const t of standard.tasks)out.tasks.push({...t,id:prefix+t.id,stage_id:prefix+t.stage_id,predecessor_id:t.predecessor_id?prefix+t.predecessor_id:null,starts_on:shift(t.starts_on),due_on:shift(t.due_on),assignee_label:names[(names.indexOf(t.assignee_label)+i+1)%names.length]})
 }
 return out
}
function projectPreview(id){
 if(id===project.id)return go('Overview')
 const all=portfolio(),p=all.projects.find(p=>p.id===id)
 if(!p)return
 const box=modal(p.title)
 box.append(e('p','d-muted','Escenario de carga · Solo lectura'),table(['Equipo','Servicio','Avance','Fin'],all.services.filter(s=>s.project_id===id).map(s=>[FIRMS[s.firm_key],s.title,progress(all.tasks.filter(t=>t.stage_id===s.id)).percent+'%',stamp(s.end_on,today)])))
}
function inspect(t,k){
 if(data.tasks.includes(t)||data.tasks.some(x=>x.id===t.id))return detail(data.tasks.find(x=>x.id===t.id))
 if(k?.projectId)projectPreview(k.projectId)
}
function home(){
 root.append(renderAdminHome({document,data:portfolio(),demo:true,allowedFirms:allFirms,nowDate:today,showNavigation:true,tab,taskView:view,onTaskViewChange:v=>view=v,onTabChange:v=>{tab=v;render()},onTask:inspect,onAllProjects:()=>go('Proyectos'),onOpenProject:projectPreview}))
}
function overview(){
 const all=progress(data.tasks)
 root.append(heading(project.title,b('Gantt UNARA',()=>{tab='gantt';go('Home')})),e('p','d-muted',customer+'  /  '+all.completed+' de '+all.total+' tareas completadas'),panel(table(['Equipo','Servicio','Inicio','Fin','Avance','Tareas'],data.services.map(s=>{
  const r=progress(getTasks(s.id))
  return [b(FIRMS[s.id],()=>go(s.id),'text'),s.title,stamp(s.start_on,today),stamp(s.end_on,today),e('div','meter',mark(document,r.percent),r.percent+'%'),r.completed+' / '+r.total]
 }))))
 const work=data.tasks.filter(t=>t.status==='in_progress')
 root.append(panel(heading('En curso'),taskTable(work)))
}
function quick(t){
 const list=e('details','quick-checks')
 function paint(){
  list.replaceChildren(e('summary','',t.subs.filter(x=>x.done).length+' / '+t.subs.length+' subtareas'))
  for(const s of t.subs){
   const x=b((s.done?'✓ ':'○ ')+s.title,()=>{s.done=!s.done;logs(t,'check',s.title);paint()})
   x.setAttribute('aria-pressed',String(s.done));list.append(x)
  }
  const add=field('Nueva subtarea');add.maxLength=600
  const save=()=>{if(!add.value.trim())return;t.subs.push({title:add.value.trim(),done:false});logs(t,'subtask',add.value.trim());paint()}
  add.onkeydown=ev=>{if(ev.key==='Enter'&&!ev.isComposing){ev.preventDefault();save()}}
  list.append(add,b('Añadir',save))
 }
 paint();return list
}
function taskTable(rows){
 return table(['Actividad','Responsable','Inicio','Fin','Estado'],rows.map(t=>[b(t.title,()=>detail(t),'text'),t.assignee_label,stamp(t.starts_on,today),stamp(t.due_on,today),state(t)]))
}
function clients(){
 const nav=tabs(['Clientes','Contactos'],directory,v=>{directory=v;render()});nav.dataset.menu2='clients'
 const rows=directory==='Clientes'?[[customer,'Empresa','2 contactos',b(project.title,()=>go('Overview'),'text')]]:[['Inés Prado','Directora','ines@example.invalid',customer],['Leo Prado','Finanzas','leo@example.invalid',customer]]
 root.append(nav,heading(directory),panel(table(directory==='Clientes'?['Cliente','Tipo','Equipo','Proyecto']:['Contacto','Cargo','Correo','Empresa'],rows)))
}
const modules={"Obra":["Resumen","Ficha de obra"],"Gestión de obra":["Cronograma","Bitácora","Tareas","Planos y especificaciones","Actualizaciones al cliente"],"Archivos":["Documentos","Fotos","Videos"],"Mensajería":["Historial de notificaciones"],"Finanzas":["Facturas"],"Directorio":["Equipo interno","Subcontratistas y proveedores","Contactos del cliente"]}
const records=new Map(),jobs=[project.title,...houses.map(h=>'Casa '+h)],base=getTasks('amplify')
const comparison=houses.map((name,i)=>base.map((t,j)=>j<6+i%3?'completed':j===6+i%3?'in_progress':j===8+i%3?'blocked':'pending'))
const drafts=new Map()
const current=()=>job===0?base:base.map((t,j)=>({...t,status:comparison[job-1][j],starts_on:date(day(t.starts_on)+job*2),due_on:date(day(t.due_on)+job*2),dependency_blocked:false}))
const business=()=>e('small','d-muted',project.title+'   /   '+jobs[job])
function jobDetail(t){
 if(!job)return detail(t)
 const idx=base.findIndex(x=>x.id===t.id)
 const d=modal(jobs[job]+' · '+t.title,e('p','',t.assignee_label+' · '+stamp(t.starts_on,today)+' – '+stamp(t.due_on,today)),e('p','',STATUSES[t.status]))
 d.append(b('Cambiar a '+STATUSES[cycle(t)],()=>{setHouse(job-1,idx);d.close()},'primary'))
}
function setHouse(i,j){
 const prev=comparison[i][j],next=cycle({status:prev})
 comparison[i][j]=next;logs(base[j],'comment',houses[i]+' · '+STATUSES[prev]+' → '+STATUSES[next]);render()
}
function weekly(box){
 const labels=['Actividad',...houses]
 const summary=()=>houses.map((h,i)=>'Casa '+h+' · '+comparison[i].filter(s=>s==='completed').length+' de '+base.length+' completadas. '+base.map((t,j)=>['in_progress','blocked'].includes(comparison[i][j])?t.title+' ('+STATUSES[comparison[i][j]]+')':'').filter(Boolean).join(', ')).join('\n\n')
 const draft=e('textarea','draft');draft.value=drafts.get('report')??summary()
 draft.setAttribute('aria-label','Texto semanal');draft.oninput=()=>drafts.set('report',draft.value)
 box.append(e('p','d-muted','Todo el conjunto · Cambia el estado de cada casa con un clic. Los borradores editados se conservan durante esta sesión.'),table(labels,base.map((t,j)=>[b(t.title,()=>detail(t),'text'),...comparison.map((cells,i)=>{
  const s=cells[j],x=b(({pending:'○',in_progress:'◐',blocked:'Ⅱ',completed:'✓'})[s],()=>setHouse(i,j),'pill '+s);x.title=houses[i]+' · '+t.title+' · '+STATUSES[s];x.setAttribute('aria-label',x.title);return x
 })])),heading('Resumen semanal',b('Regenerar',()=>{if(!drafts.has('report')||confirm('¿Reemplazar el borrador editado?')){drafts.delete('report');render()}})),draft)
}
const collapsed=new Set()
function work(box){
 const items=current(),controls=e('div','line'),content=e('div','content'),query=field('Buscar actividad',text,'search')
 let local=unit==='Tareas'?'Lista':mode
 if(unit==='Cronograma')box.append(tabs(['Calendario','Lista','Gantt'],mode,v=>{mode=v;render()}))
 if(unit==='Tareas')box.append(tabs(['Todas','Mis tareas','Preconstrucción','Punch list'],taskTab,v=>{taskTab=v;render()}))
 const scope=choose('Estado',[['','Todos los estados'],...Object.entries(STATUSES).slice(0,4)],filter,v=>{filter=v;paint()})
 const who=choose('Responsable',[['','Responsables'],...new Set(items.map(t=>t.assignee_label))],person,v=>{person=v;paint()})
 query.oninput=()=>{text=query.value;paint()}
 controls.append(query,scope,who)
 if(local==='Gantt')controls.append(choose('Escala de obra',['Día','Semana','Mes'],zoom,v=>{zoom=v;paint()}),b('Línea base',()=>{baseline=!baseline;render()},baseline?'on':''))
 box.append(controls,content)
 function paint(){
  const rows=items.filter(t=>(unit!=='Tareas'||taskTab==='Todas'||(taskTab==='Mis tareas'?t.assignee_label==='Eva Cano':t.phase===(taskTab==='Preconstrucción'?0:2)))&&(!filter||t.status===filter)&&(!person||t.assignee_label===person)&&match([t.title],text))
  content.replaceChildren()
  if(!rows.length){content.append(e('p','','Sin actividades con estos filtros.'));return}
  if(local==='Lista'){
   for(const [i,label]of phases.entries()){
    const chunk=rows.filter(t=>t.phase===i);if(!chunk.length)continue
    const fold=e('details','',e('summary','',label+' · '+chunk.length),table(['Estado','Actividad','Responsable','Inicio','Fin','Subtareas'],chunk.map(t=>{
     const index=base.findIndex(x=>x.id===t.id)
     return [job?b(STATUSES[t.status],()=>setHouse(job-1,index),'pill '+t.status):state(t),b(t.title,()=>jobDetail(t),'text'),t.assignee_label,stamp(t.starts_on,today),stamp(t.due_on,today),job?'—':quick(t)]
    })))
    fold.open=!collapsed.has(i);fold.ontoggle=()=>fold.open?collapsed.delete(i):collapsed.add(i)
    content.append(fold)
   }
  }else{
   if(local==='Gantt')content.append(e('div','legend',...['Completada','En proceso','En espera','Bloqueada'].map(x=>e('span','',x)),baseline?'━ Línea base':''))
   content.append(scheduleView(document,rows,{today,zoom,baseline,calendar:local==='Calendario',open:jobDetail}))
  }
 }
 paint()
}
const sample={
 Resumen:['Residencial Oliva','5 casas · 13 actividades por casa','En ejecución'],
 'Ficha de obra':['Construcción residencial','Residente · Eva Cano','Activa'],
 'Contactos del cliente':[customer,'Inés Prado','Contacto principal'],'Equipo interno':['Eva Cano','Residente','Acceso interno'],'Subcontratistas y proveedores':['Carpintería Demo','Acabados','Por confirmar'],
 Bitácora:['Armado de estructura','Soleado · 26 °C','Solo equipo'],
 'Planos y especificaciones':['Planta baja · V3','Ajustes en cocina','Revisión interna'],
 'Actualizaciones al cliente':['Avance de estructura','El armado terminó esta semana','Compartida'],
 'Historial de notificaciones':['Avance de estructura','Publicado hoy · 12:10','Portal'],
 Facturas:['F-041','USD 2,400 · Avance de obra','Borrador'],
 Documentos:['Plan de obra.pdf','Modificado hoy','Interno'],Fotos:['Estructura · 8 fotos','Ayer','Equipo'],Videos:['Recorrido · 02:10','Lunes','Equipo']
}
function showSample(box,key=unit){
 const id=job+'-'+key
 const item=sample[key]||['Coordinación de obra · '+key,'Eva Cano','Equipo']
 if(!records.has(id))records.set(id,[[...item,'']])
 const lines=records.get(id)
 function edit(line){
  const d=modal(key),title=field('Concepto',line?.[0]),ref=field('Detalle',line?.[1]),note=field('Nota',line?.[3])
  const choices={Bitácora:['Solo equipo','Equipo y cliente','Subcontratistas']}
  const status=choices[key]?choose('Estado o audiencia',choices[key],line?.[2]||choices[key][0],()=>{}):field('Estado o audiencia',line?.[2]||'Borrador')
  d.append(business(),e('div','fields',...[title,ref,status,note].map(x=>e('label','',x.getAttribute('aria-label'),x))),e('p','d-muted','Simulación local sin envíos, firmas ni cobros.'),b('Guardar en demo',()=>{
   if(!title.value.trim()){title.focus();return}
   const next=[title.value.trim(),ref.value,status.value,note.value]
   if(line)Object.assign(line,next);else lines.push(next)
   d.close();render()
  },'primary'))
 }
 box.append(e('div','line',e('small','d-muted','Vista de ejemplo · Solo en esta sesión'),b('+ Registro',()=>edit(),'primary')),table(['Concepto','Detalle','Estado o audiencia','Notas'],lines.map(x=>[b(x[0],()=>edit(x),'text'),...x.slice(1)])))
}
function amplify(){
 const wrap=e('div','amp'+(full?' wide':'')),nav=e('nav','modules'),side=e('div','jobs'),box=e('section','work')
 for(const g of Object.keys(modules))nav.append(b(g,()=>{group=g;unit=modules[g][0];render()},g===group?'active':''))
 const input=field('Buscar obra','','search'),list=e('div','')
 const update=()=>list.replaceChildren(...jobs.map((name,i)=>match([name],input.value)?b(name,()=>{job=i;render()},job===i?'active':''):null).filter(Boolean))
 input.oninput=update;update()
 side.append(e('strong','','AMPLIFY'),e('small','','OBRAS ABIERTAS'),input,list)
 const bar=e('div','line',choose('Obra',jobs,jobs[job],v=>{job=jobs.indexOf(v);render()}),choose('Sección de '+group,modules[group],unit==='Casas y reporte'?'Tareas':unit,v=>{unit=v;render()}),b(full?'Reducir':'Ampliar',()=>{full=!full;render()}))
 box.append(bar,heading(unit,e('small','d-muted',unit==='Casas y reporte'?'5 casas':jobs[job])))
 if(['Cronograma','Tareas'].includes(unit)){
  box.append(b('Casas y reporte',()=>{unit='Casas y reporte';render()},'text'))
  work(box)
 }
 else if(unit==='Casas y reporte')weekly(box)
 else showSample(box)
 wrap.append(nav,side,box);root.append(wrap)
}
function render(){
 root.replaceChildren()
 rail.replaceChildren(e('div','brand',e('strong','','UNARA'),e('small','','PORTAL  /  DEMO')))
 const names={Home:'Home',Proyectos:'Proyectos',Clientes:'Clientes',Overview:'Overview',...FIRMS,Archivos:'Archivos'}
 for(const key of ['Home','Proyectos','Clientes','Overview',...data.services.map(x=>x.id),'Archivos']){
  const btn=b(names[key],()=>{if(key==='Home'){tab='overview';view={}}go(key)},key===section?'sel':'')
  rail.append(btn)
 }
 rail.append(b('Actividad',history),b(stress?'Volver a Oliva':'Simular 8 proyectos',()=>{stress=!stress;view={};tab='overview';go('Home')}))
 const retain=data.projects[0].disposition==='retain'
 rail.append(b(retain?'Quitar Casa Norte':'Conservar inmueble · + Casa Norte',()=>{
  Object.assign(data,retain?standard:retained);view={};tab='overview';go('Home')
 }))
 document.querySelector('#crumb').textContent=names[section]
 root.className='u311'+(section==='amplify'?' jobmode':'')
 if(section==='Home')home()
 else if(section==='Proyectos')root.append(renderProjectGallery({document,...portfolio(),clientLabelForProject:p=>(p.id||p)===project.id?customer:'Cliente ficticio',onOpenProject:projectPreview}))
 else if(section==='Overview')overview()
 else if(section==='Clientes')clients()
 else if(section==='amplify')amplify()
 else if(section==='Archivos'){
  const box=panel();root.append(heading('Archivos'),box);showSample(box,'Documentos')
 }else{
  const service=data.services.find(x=>x.id===section)
  if(section==='northreach')root.append(routePreview())
  root.append(heading(service.title,b('Ver proyecto',()=>go('Overview'),'text')),e('p','d-muted',project.title+'  /  '+FIRMS[section]),panel(taskTable(getTasks(section))))
 }
}
document.getElementById('activity').onclick=history
document.addEventListener('keydown',ev=>{if(full&&ev.key==='Escape'&&!document.querySelector('dialog[open]')){full=false;render()}})
render()
