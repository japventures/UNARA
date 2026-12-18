import {createCompanyOperationsData} from './company-operations-data.mjs'
import {day,date,monday,timeBands,states,plan,narrative,weeklyAccess} from './weekly-model.mjs'
import {FIRMS,STATUSES} from '../1.5.43/model.mjs'
const el=(tag,text,props={})=>Object.assign(document.createElement(tag),text==null?{}:{textContent:text},props)
const make=(tag,...parts)=>{const n=el(tag);n.append(...parts);return n}
const btn=(name,fn,css='')=>el('button',name,{onclick:fn,type:'button',className:css})
const input=(label,value='',type='text',maxLength=500)=>el('input',null,{type,value,placeholder:label,ariaLabel:label,maxLength})
function select(name,options,value,change){
 const s=el('select',null,{ariaLabel:name})
 for(const [key,title] of options)s.add(new Option(title,key))
 s.value=value
 s.onchange=()=>change?.(s.value)
 return s
}
const today=()=>new Intl.DateTimeFormat('sv-SE',{timeZone:'America/Mexico_City'}).format(new Date())
export function siteBoard({client,owner,project,services,current,onStatus,onRefresh}){
 const root=el('section',null,{className:'ops310'})
 const list=services.filter(s=>s.project_id===project.id&&s.active!==false&&Object.hasOwn(FIRMS,s.firm_key))
 if(!list.length)return root
 let svc=list[0],mode='Tareas',zoom='Semana',filter='',week=monday(today()),data,tasks,stages,extra,dirty=false,revision=0,group='',saving=false,token=0,changed=false
 const valid=()=>root.isConnected&&current()
 const picker=select('Servicio del proyecto',list.map(s=>[s.id,FIRMS[s.firm_key]+' · '+s.title]),svc.id,id=>{if(!leave()){picker.value=svc.id;return}svc=list.find(s=>s.id===id);group='';filter='';open(mode)})
 const bar=make('header',el('strong','Plan de trabajo'),picker)
 const body=el('div'),msg=el('div',null,{role:'status'}),frame=el('div'),panel=el('div')
 root.append(bar,frame)
 function leave(){return !saving&&(!dirty||confirm('¿Descartar los cambios de esta semana?'))}
 function close(){
  if(!leave())return
  ++token;dirty=false;delete root.dataset.ufDirty;root.classList.remove('expanded');frame.replaceChildren()
  if(changed){changed=false;onRefresh?.()}
 }
 function alertUser(e){msg.textContent=e?.message||'Actualiza la vista para confirmar el cambio.'}
 async function guarded(fn){
  if(saving||!valid())return
  saving=true;root.inert=true;root.setAttribute('aria-busy','true')
  try{await fn()}catch(e){if(valid())alertUser(e)}finally{root.inert=false;root.removeAttribute('aria-busy');saving=false}
 }
 async function operations(op,items){
  const request=crypto.randomUUID()
  const r=await client.rpc('unara_v139_operations',{owner_id:owner,f:svc.firm_key,p:project.id,op,arg:items?{items}:{},request})
  if(r.error||!r.data||items&&(!r.data.saved||r.data.request!==request))throw Error('No se pudo confirmar el cambio. Consulta de nuevo antes de guardar.')
  return r.data
 }
 function write(op,items){return guarded(async()=>{await operations(op,items);changed=true;await refresh();msg.textContent='Cambio guardado.'})}
 async function refresh(){
  const seq=++token,live=()=>valid()&&seq===token
  const api=createCompanyOperationsData(client),scope=await api.self(owner,svc.firm_key,live)
  const snap=await api.read(scope,live)
  if(!live()||!snap.services.some(s=>s.id===svc.id&&s.active&&s.project_id===project.id))throw Error('Servicio no disponible.')
  tasks=snap.tasks.filter(t=>t.project_id===project.id&&t.service_id===svc.id)
  stages=snap.stages.filter(s=>s.service_id===svc.id)
  extra=await operations('read')
  if(!live()||!extra.manage)throw Error('Esta vista requiere acceso de gestión de tareas.')
  if(mode==='Casas y reporte'){
   const reply=await weeklyAccess({client,owner,project:project.id},svc,week,0,null)
   if(!live())return
   revision=reply.revision
   data=reply.payload||{houses:[],rows:{},drafts:{}}
   if(reply.source!==week)data.drafts={}
   for(const t of tasks){
    const row=data.rows[t.id]??={include:true,cells:{}}
    row.title=t.title;row.stage=stages.find(g=>g.id===t.stage_id)?.title||''
   }
   if(!data.houses.some(h=>h.group===group))group=data.houses[0]?.group||''
  }
  dirty=false;delete root.dataset.ufDirty;draw()
 }
 function open(view){
  if(!valid()||saving)return
  mode=view;msg.textContent='Consultando el proyecto…';panel.replaceChildren();body.replaceChildren()
  frame.replaceChildren(make('header',el('h3',project.title+' · '+view),btn('Ampliar',e=>{e.target.textContent=root.classList.toggle('expanded')?'Reducir':'Ampliar'}),btn('Cerrar',close)),msg,panel,body)
  guarded(async()=>{await refresh();msg.textContent=''})
 }
 for(const v of ['Tareas','Gantt','Casas y reporte'])bar.append(btn(v,()=>{if(leave())open(v)}))
 function draw(){
  panel.replaceChildren();body.replaceChildren()
  if(mode==='Casas y reporte')return weekly()
  const shown=tasks.filter(t=>!filter||t.stage_id===filter)
  const controls=make('header',select('Fase',[['','Todas las fases'],...stages.map(s=>[s.id,s.title])],filter,v=>{filter=v;draw()}),btn('Agregar tarea',()=>compose()),btn('Usar plantilla',()=>compose(true)))
  body.append(controls)
  if(!stages.length)body.append(el('p','Agrega una fase al servicio antes de crear tareas.'))
  if(mode==='Gantt'){
   controls.append(select('Escala',['Día','Semana','Mes'].map(x=>[x,x]),zoom,v=>{zoom=v;draw()}))
   return gantt(shown)
  }
  for(const s of stages.filter(g=>!filter||g.id===filter)){
   const batch=shown.filter(t=>t.stage_id===s.id),box=el('details',null,{open:true}),grid=make('table',make('thead',make('tr',...['Estado','Actividad','Inicio','Fin','Seguimiento'].map(t=>el('th',t)))))
   for(const t of batch){
    const status=btn(STATUSES[t.status]||t.status,()=>guarded(async()=>{
      const next=({pending:'in_progress',in_progress:'completed',completed:'pending',blocked:'in_progress',not_applicable:'pending'})[t.status]
      if(!next||!onStatus)throw Error('Usa la vista Tareas del proyecto para actualizar el estado.')
      await onStatus(t,next)
      changed=true
      if(valid()){await refresh();if(tasks.find(x=>x.id===t.id)?.status!==next)throw Error('El estado no se confirmó. Actualiza la sección.')}
    }),t.status)
    status.disabled=!onStatus||t.dependency_blocked===true&&['pending','blocked','in_progress'].includes(t.status)
    const notes=extra.events.filter(e=>e.task===t.id&&['subtask','comment'].includes(e.kind)).length
    grid.append(make('tr',make('td',status),make('td',btn(t.title,()=>compose(false,t))),el('td',t.starts_on||'—'),el('td',t.due_on||'—'),make('td',btn('Detalle · '+notes,()=>detail(t)))))
   }
   box.append(el('summary',s.title+' · '+batch.length),make('div',grid));body.append(box)
  }
 }
 function compose(template=false,t=null){
  if(!stages.length)return
  const stage=select('Fase de destino',stages.map(g=>[g.id,g.title]),t?.stage_id||filter||stages[0].id)
  stage.disabled=!!t
  const title=el('textarea',null,{ariaLabel:'Actividades',placeholder:'Una actividad por línea',rows:template?6:2,value:t?.title||(template?'Preparación del terreno\nCimentación\nEstructura\nInstalaciones\nAcabados\nEntrega':'')})
  panel.replaceChildren(el('h4',t?'Editar actividad':'Crear en el servicio seleccionado'),stage,title,btn('Guardar tarea',()=>{
   const names=title.value.split('\n').map(x=>x.trim()).filter(Boolean)
   if(!names.length||names.some(x=>x.length>500)||names.length>100||t&&names.length!==1){msg.textContent='Revisa los nombres de las tareas.';return}
   write(t?'update':'create',names.map(name=>({id:t?.id||crypto.randomUUID(),title:name,revision:t?.revision,stage:stage.value,starts_on:t?.starts_on||null,due_on:t?.due_on||null})))
  }),btn('Cancelar',()=>panel.replaceChildren()))
 }
 function detail(t){
  const events=extra.events.filter(e=>e.task===t.id)
  const text=input('Comentario o subtarea','','text',600),person=select('Mencionar',[['','Sin mención'],...extra.people.map(p=>[p.id,p.label])],'')
  const item={id:t.id,revision:t.revision},previous=extra.links[t.id]||null
  const pred=select('Predecesora',[['','Sin predecesora'],...tasks.filter(x=>x!==t).map(x=>[x.id,x.title])],previous||'')
  const start=input('Inicio',t.starts_on||'','date'),end=input('Fin',t.due_on||'','date'),preview=el('div')
  start.oninput=end.oninput=()=>preview.replaceChildren()
  panel.replaceChildren(make('header',el('h4',t.title),btn('Volver',()=>panel.replaceChildren())),make('header',el('span','Predecesora'),pred,btn('Vincular',()=>write('link',[{...item,previous,parent:pred.value||null}]))),make('header',start,end,btn('Previsualizar fechas',()=>{
   try{
    const update=plan(tasks,extra.links,t.id,start.value,end.value)
    preview.replaceChildren(...update.map(r=>el('p',tasks.find(x=>x.id===r.id).title+' · '+r.starts_on+' → '+r.due_on)),btn('Aplicar fechas',()=>write('plan',update)))
   }catch(e){alertUser(e)}
  })),preview,make('header',text,person,btn('Comentar',()=>write('comment',[{...item,text:text.value,mention:person.value||null}])),btn('Añadir subtarea',()=>write('subtask',[{...item,text:text.value}]))))
  for(const e of events){
   if(e.kind==='subtask'){
    const done=events.filter(x=>x.kind==='check'&&Number(x.note)===e.seq).length%2
    panel.append(btn((done?'✓ ':'○ ')+e.note,()=>write('check',[{...item,sub:e.seq}])))
   }else if(['comment','status'].includes(e.kind))panel.append(el('p',(e.mine?'Mención · ':'')+e.note))
  }
  panel.scrollIntoView({block:'nearest'})
 }
 function gantt(rows){
  const dates=rows.flatMap(r=>[r.starts_on,r.due_on]).filter(Boolean).sort()
  const bands=timeBands(dates[0],dates.at(-1),zoom)
  if(!bands.length){body.append(el('p','Agrega fechas en el detalle de las tareas para verlas en el calendario.'));return}
  const table=make('table'),axis=make('tr',el('th','Actividad'))
  const fmt=n=>new Date(n*86400000).toLocaleDateString('es-MX',{day:'2-digit',month:'short',year:'2-digit',timeZone:'UTC'})
  for(const [i,end] of bands)axis.append(el('th',end===i+1?fmt(i):fmt(i)+' – '+fmt(end-1)))
  table.append(axis)
  for(const t of rows){
   const r=make('tr',make('td',btn(t.title,()=>detail(t)),el('div',t.starts_on&&t.due_on?t.starts_on+' → '+t.due_on:'Sin calendario completo')))
   for(const [i,end] of bands){
    const active=day(t.starts_on)<end&&day(t.due_on)>=i
    r.append(el('td',active?(t.status==='completed'?'100%':'━'):'',{title:t.starts_on+' → '+t.due_on,className:active?'scheduled':''}))
   }
   table.append(r)
  }
  body.append(el('p','Selecciona una actividad para vincularla o ajustar sus fechas.'),make('div',table))
 }
 function weekly(){
  const w=input('Semana',week,'date')
  w.onchange=()=>{if(!w.value||!leave()){w.value=week;return}week=monday(w.value);open(mode)}
  const name=input('Casa','','text',36),area=input('Grupo',group||'Grupo A','text',50)
  const groups=[...new Set(data.houses.map(h=>h.group))]
  const visible=data.houses.filter(h=>h.group===group)
  const draft=el('textarea',null,{ariaLabel:'Reporte semanal',rows:7,value:Object.hasOwn(data.drafts,group)?data.drafts[group]:narrative(data,group,week),maxLength:32000})
  function edit(){dirty=true;root.dataset.ufDirty='true';msg.textContent='Cambios sin guardar';if(!Object.hasOwn(data.drafts,group))draft.value=narrative(data,group,week)}
  draft.oninput=()=>{Object.defineProperty(data.drafts,group,{value:draft.value,enumerable:true,writable:true,configurable:true});edit()}
  body.append(make('header',el('span','Semana del'),w,select('Grupo de casas',groups.map(x=>[x,x]),group,v=>{group=v;draw()}),name,area,btn('Agregar casa',()=>{
   const key=name.value.trim(),g=area.value.trim()
   if(!key||!g||data.houses.length>=40||data.houses.some(h=>h.name.toLowerCase()===key.toLowerCase())){msg.textContent='Indica un nombre único y un grupo. Máximo 40 casas.';return}
   data.houses.push({id:crypto.randomUUID(),name:key,group:g});group=g;edit();draw()
  })))
  if(!visible.length)return
  const table=make('table',make('tr',el('th','Incluir · Actividad'),...visible.map(h=>el('th',h.name))))
  for(const [id,row] of Object.entries(data.rows)){
   const inc=input('Incluir '+row.title,'','checkbox')
   inc.checked=row.include
   inc.onchange=()=>{row.include=inc.checked;edit()}
   const r=make('tr',make('td',make('label',inc,document.createTextNode(row.stage+' · '+row.title))))
   for(const h of visible){
    const cell=row.cells[h.id]||{state:'pending',date:'',note:''}
    const note=input('Nota de '+h.name,cell.note,'text',400)
    note.oninput=()=>{cell.note=note.value;row.cells[h.id]=cell;edit()}
    const change=btn(states[cell.state],()=>{
     const keys=Object.keys(states)
     cell.state=keys[(keys.indexOf(cell.state)+1)%keys.length];cell.date=cell.state==='done'?date(Math.min(day(week)+6,Math.max(day(week),day(today())))):''
     row.cells[h.id]=cell;edit();draw()
    },cell.state)
    change.ariaLabel=h.name+' · '+row.title+' · '+states[cell.state]
    r.append(make('td',change,note))
   }
   table.append(r)
  }
  const save=btn('Guardar semana',()=>guarded(async()=>{
   const reply=await weeklyAccess({client,owner,project:project.id},svc,week,revision,data)
   revision=reply.revision;dirty=false;delete root.dataset.ufDirty;msg.textContent='Semana guardada · versión '+revision
  }))
  body.append(make('div',table),el('h4','Reporte semanal · '+group),draft,make('header',save,btn('Regenerar resumen',()=>{if(!Object.hasOwn(data.drafts,group)||confirm('¿Sustituir la narrativa editada?')){delete data.drafts[group];edit()}}),btn('Descargar reporte',()=>{
   const blob=new Blob([project.title+' · '+svc.title+' · '+week+' · '+group+'\n\n'+draft.value],{type:'text/plain;charset=utf-8'})
   const a=el('a',null,{href:URL.createObjectURL(blob),download:'Reporte-'+week+'.txt'})
   a.click();setTimeout(()=>URL.revokeObjectURL(a.href),5000)
  })))
 }
 return root
}
