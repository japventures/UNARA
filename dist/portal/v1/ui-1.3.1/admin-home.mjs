import {previewFor} from './demo-coordinator.mjs';
import {FIRMS,STATUSES,progress} from '../1.5.43/model.mjs'
import {HOME_TABS,calendarDate,buildHomeSummary,homeGanttModel} from './home-summary.mjs?v=1.3.11.6'
import {controls,stamp,mark,initials,match} from './compact-kit.mjs'
import {timeline} from './timeline.mjs?v=1.3.11.12'

export function renderAdminHome(props){
 const {document:doc,data,nowDate,onNewTask,onOpenProject,onTask,onOperationalTask,operationalTasks=[],onAllProjects,taskView={},onTaskViewChange,busy=false,firmScope='all',scopeLabel,allowedFirms,tab='overview',onTabChange,showNavigation=false,demo=false}=props
 const {e,b,select}=controls(doc,busy)
 const chosen=HOME_TABS.find(([key])=>key===tab)||HOME_TABS[0]
 const root=e('section','unara-admin-home u311')
 root.dataset.homeTab=chosen[0]
 root.setAttribute('aria-label','Home del equipo')
 if(showNavigation){
  const nav=e('nav','d-tabs')
  for(const [key,label] of HOME_TABS)nav.append(b(label,()=>onTabChange(key),key===tab?'chosen':''))
  root.append(nav)
 }
 const today=calendarDate(nowDate)||new Intl.DateTimeFormat('sv-SE',{timeZone:'America/Mexico_City'}).format(new Date())
 let s
 try{s=buildHomeSummary(data,{today,firmScope,allowedFirms,operationalTasks})}catch{root.append(e('p','','No se pudo consultar el panorama del equipo.'));return root}
 const target=t=>s.taskTargets.get(t.task_kind==='operational'?t.key:t.id)
 const late=new Set(s.overdue),soon=new Set(s.upcoming),blocked=t=>t.dependency_blocked===true||t.status==='blocked'
 const flag={all:()=>true,overdue:t=>late.has(t),upcoming:t=>soon.has(t),blocked,undated:t=>!calendarDate(t.due_on),completed:t=>t.status==='completed'}
 const done=progress(s.tasks),byId=new Map(s.serviceTasks.map(t=>[t.id,t]))
 const header=e('header','d-heading',e('div','',e('h1','',chosen[1]),e('p','d-muted',[scopeLabel,s.projects.length===1?'1 proyecto activo':s.projects.length+' proyectos activos',s.services.length+' servicios',s.pending.length+' pendientes'].filter(Boolean).join('  ·  '))))
 if(!demo){
  const link=e('a','d-demo','Ver proyecto DEMO ↗')
  link.href=new URL('./demo.html',doc.baseURI).href;link.target='_blank';link.rel='noopener noreferrer'
  header.append(link)
  if(onNewTask&&tab==='overview')header.append(b('+ Nueva tarea',onNewTask,'d-primary'))
 }
 root.append(header)
 const view=(due,firm=firmScope)=>onTaskViewChange&&onTabChange?()=>{onTaskViewChange({firm,due});onTabChange('tasks')}:null
 const sortDate=(a,b)=>(calendarDate(a.due_on)||'9999').localeCompare(calendarDate(b.due_on)||'9999')||a.title.localeCompare(b.title,'es')
 const project=t=>s.projectMap.get(target(t).projectId)?.title||'Proyecto'
 const owner=t=>t.assignee_label||previewFor(t,s.serviceMap.get(target(t)?.serviceId))||'Sin asignar'
 function row(t,small=false){
  const k=target(t),firm=FIRMS[k.firmKey],action=t.task_kind==='operational'?onOperationalTask:onTask
  const pred=t.dependency_blocked&&byId.get(t.predecessor_id)
  const reason=t.dependency_blocked?'Espera a '+(pred?.title||'la tarea anterior'):t.status==='blocked'?'Bloqueo registrado':''
  const state=t.dependency_blocked?'Dependencia':STATUSES[t.status]||'Por revisar'
  const name=e('strong','d-cut',t.title),assign=e('span','d-owner',e('i','d-avatar',initials(owner(t))),e('span','d-cut',owner(t)))
  const label=[project(t),firm].join(' · ')
  const copy=e('span','d-copy',name,e('small','d-cut',small?label:reason||s.serviceMap.get(k.serviceId)?.title||'Tarea independiente'))
  const day=calendarDate(t.due_on),due=e('span','d-date'+(late.has(t)?' late':''),day===today?'Hoy':day?stamp(day,today):'Sin fecha')
  const n=b('',action?()=>action(t,k):null,'d-row'+(small?' d-mini':''))
  n.title=[t.title,label,owner(t),reason||state,day].filter(Boolean).join(' · ')
  n.append(copy)
  if(!small)n.append(e('span','d-copy d-project',e('span','d-cut',project(t)),e('small','d-cut',firm)))
  n.append(assign,e('span','d-state '+(blocked(t)?'hold':t.status),state),due)
  return n
 }
 const groups=[['overdue','Vencidas'],['upcoming','Próximos 7 días'],['blocked','Bloqueadas']]
 const hint='Dependencia = falta cerrar una tarea anterior. Bloqueada = el equipo registró un impedimento.'
 if(tab==='tasks'){
  const fixed=s.firms.includes(firmScope),initial=taskView||{}
  let firm=fixed?firmScope:s.firms.includes(initial.firm)?initial.firm:'all',due=Object.hasOwn(flag,initial.due)?initial.due:'all',page=1,sort='date',direction=1
  const teams=e('div','d-tabs'),filters=e('div','d-chips'),rows=e('div','d-list'),caption=e('small','d-muted'),pager=e('div','d-pager'),heads=e('div','d-row d-label'),box=e('section','d-panel')
  caption.setAttribute('role','status')
  const query=e('input','');query.type='search';query.placeholder='Buscar tarea, proyecto o persona';query.setAttribute('aria-label',query.placeholder)
  const people=select('Responsable',[['','Todos los responsables'],...[...new Set(s.tasks.map(owner))].sort().map(x=>[x,x])],()=>paint(true))
  const change=()=>{onTaskViewChange?.({firm,due});paint(true)}
  if(!fixed)for(const key of ['all',...s.firms]){
   const btn=b(FIRMS[key]||'Todos',()=>{firm=key;change()})
   btn.dataset.firm=key;teams.append(btn)
  }
  for(const [key,label] of [['all','Pendientes'],...groups,['undated','Sin fecha'],['completed','Terminadas']]){
   const btn=b(label,()=>{due=key;change()});btn.dataset.key=key;filters.append(btn)
  }
  for(const [key,label] of [['name','Tarea'],['project','Proyecto'],['owner','Responsable'],['state','Estado'],['date','Vence']]){
   const btn=b(label,()=>{direction=sort===key?-direction:1;sort=key;paint(true)})
   btn.dataset.sort=key;btn.dataset.label=label;heads.append(btn)
  }
  const value={name:t=>t.title,project,owner,state:t=>blocked(t)?'blocked':t.status,date:t=>calendarDate(t.due_on)||'9999'}
  function paint(reset=false){
   if(reset)page=1
   const selected=(due==='completed'?s.tasks:s.pending).filter(t=>(firm==='all'||target(t).firmKey===firm)&&flag[due](t)&&(!people.value||owner(t)===people.value)&&match([t.title,owner(t),project(t),FIRMS[target(t).firmKey],s.serviceMap.get(target(t).serviceId)?.title],query.value))
   selected.sort((a,b)=>direction*value[sort](a).localeCompare(value[sort](b),'es')||sortDate(a,b))
   for(const btn of teams.children)btn.setAttribute('aria-pressed',String(btn.dataset.firm===firm))
   for(const btn of filters.children)btn.setAttribute('aria-pressed',String(btn.dataset.key===due))
   for(const btn of heads.children)btn.textContent=btn.dataset.label+(btn.dataset.sort===sort?(direction===1?' ↑':' ↓'):'')
   const pages=Math.max(1,Math.ceil(selected.length/40))
   page=Math.min(page,pages)
   rows.replaceChildren(...selected.slice((page-1)*40,page*40).map(t=>row(t)))
   if(!selected.length)rows.append(e('p','d-muted','No hay tareas con estos filtros.'))
   caption.textContent=selected.length+' tareas'+(pages>1?' · página '+page+' de '+pages:'')
   pager.replaceChildren(caption)
   if(pages>1)pager.append(b('Anterior',page>1?()=>{page--;paint()}:null),b('Siguiente',page<pages?()=>{page++;paint()}:null))
  }
  query.oninput=()=>paint(true)
  box.append(teams,e('div','d-toolbar',query,people,filters),heads,rows,pager,e('small','d-hint',hint))
  paint();root.append(box);return root
 }
 if(tab==='gantt'){
  root.append(timeline({s,doc,busy,onOpenProject,onOperationalTask,onTask,target,today,homeGanttModel}))
  return root
 }
 const cards=e('div','d-cards')
 for(const [key,label] of groups){
  const items=s.pending.filter(flag[key]),n=b('',view(key),'d-kpi '+key)
  const deps=items.filter(t=>t.dependency_blocked).length
  n.append(e('span','',label),e('strong','',items.length),e('small','',key==='blocked'?deps+' por dependencia · '+(items.length-deps)+' por estado':key==='overdue'?(s.lateProjects===1?'1 proyecto con atraso':s.lateProjects+' proyectos con atraso'):(items.filter(t=>t.due_on===today).length===1?'1 vence hoy':items.filter(t=>t.due_on===today).length+' vencen hoy')))
  if(key==='blocked')n.title=hint
  cards.append(n)
 }
 const card=b('',view('completed'),'d-kpi completed')
 card.append(e('span','','Avance global'),e('strong','',done.total?done.percent+'%':'—'),e('small','',done.completed+' de '+done.total+' tareas'))
 cards.append(card)
 const panel=(name,link,click)=>e('section','d-panel',e('div','d-subhead',e('h2','',name),b(link,click,'d-link')))
 const urgent=panel('Requiere atención','Ver tareas →',view('all')),projects=panel('Proyectos en curso','Ver todos →',onAllProjects)
 const ordered=s.pending.slice().sort(sortDate)
 const priority=[...new Set([...ordered.filter(t=>late.has(t)||t.due_on===today),...ordered.filter(blocked),...ordered.filter(t=>soon.has(t))])]
 const marked=new Set(),leading=[],rest=[],repeated=[],shown=new Set()
 for(const t of priority){
  const k=target(t),key=[k.projectId,k.firmKey,late.has(t)?'late':t.due_on===today?'today':'other'].join('/')
  const same=[k.firmKey,t.title,owner(t),t.due_on].join('/')
  if(shown.has(same))repeated.push(t)
  else if(marked.has(key))rest.push(t)
  else leading.push(t)
  marked.add(key);shown.add(same)
 }
 const ranked=[...leading,...rest,...repeated].sort((a,b)=>Number(late.has(b))-Number(late.has(a))||Number(b.due_on===today)-Number(a.due_on===today))
 for(const t of ranked.slice(0,6))urgent.append(row(t,true))
 if(s.overdue.length>6)urgent.append(b('Ver las '+s.overdue.length+' vencidas →',view('overdue'),'d-link'))
 if(!priority.length)urgent.append(e('p','d-muted','No hay tareas urgentes.'))
 const forProject=new Map()
 for(const t of s.tasks){const id=target(t).projectId;if(!forProject.has(id))forProject.set(id,[]);forProject.get(id).push(t)}
 for(const p of s.projects){
  const group=forProject.get(p.id)||[],ratio=progress(group),next=ordered.find(t=>target(t).projectId===p.id&&!blocked(t))||ordered.find(t=>target(t).projectId===p.id)
  const btn=b('',onOpenProject?()=>onOpenProject(p.id):null,'d-proj')
  const desc=next?(blocked(next)?'En espera · ':'')+next.title:ratio.total?'Sin pendientes':'Sin tareas'
  btn.title=p.title+' · '+desc
  btn.append(e('span','d-copy',e('strong','d-cut',p.title),e('small','d-cut',desc)),mark(doc,ratio.percent),e('strong','',ratio.total?ratio.percent+'%':'—'))
  projects.append(btn)
 }
 if(!s.projects.length)projects.append(e('p','d-muted','Sin proyectos activos.'))
 const teams=e('section','d-panel',e('div','d-subhead',e('h2','','Avance por equipo')))
 for(const team of s.teams){
  const btn=b('',view('all',team.key),'d-team')
  const ratio=team.total?Math.round(100*(team.total-team.pending)/team.total):null
  btn.append(e('strong','',FIRMS[team.key]),mark(doc,ratio),e('span','',ratio===null?'—':ratio+'%'),e('span','',team.pending+(team.pending===1?' pendiente':' pendientes')),e('span',team.overdue?'late':'',team.overdue+(team.overdue===1?' vencida':' vencidas')))
  teams.append(btn)
 }
 const load=panel('Carga por responsable','Ver equipo →',view('all'))
 const counts=new Map()
 for(const t of s.pending){
  const name=owner(t),n=counts.get(name)||{open:0,late:0}
  n.open++;if(late.has(t))n.late++;counts.set(name,n)
 }
 for(const [name,n]of [...counts].sort((a,b)=>b[1].late-a[1].late||b[1].open-a[1].open))load.append(e('div','d-load',e('strong','',name),n.open+(n.open===1?' abierta':' abiertas'),e('span',n.late?'late':'',n.late+' vencidas')))
 if(!counts.size)load.append(e('p','d-muted','Sin tareas pendientes.'))
 const recent=e('section','d-panel',e('div','d-subhead',e('h2','','Actividad reciente')))
 const edits=s.tasks.map(t=>({t,time:Date.parse(t.updated_at||t.completed_at||t.created_at)})).filter(o=>Number.isFinite(o.time)).sort((a,b)=>b.time-a.time)
 for(const {t,time}of edits.slice(0,4)){
  const k=target(t),open=t.task_kind==='operational'?onOperationalTask:onTask
  const text=e('div','recent-text',b(t.title,open?()=>open(t,k):null,'d-link'),e('div','d-muted',project(t)+' · '+new Date(time).toLocaleString('es-MX',{dateStyle:'medium',timeStyle:'short'})))
  recent.append(text)
 }
 root.append(cards,e('div','d-grid',e('div','d-side',urgent,load),e('div','d-side',projects,teams,edits.length?recent:null)))
 return root
}
