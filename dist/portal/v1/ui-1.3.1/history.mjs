import {buildHomeSummary} from './home-summary.mjs?v=1.3.11.6'
import {controls,initials,match} from './compact-kit.mjs'
import {FIRMS,STATUSES} from '../1.5.43/model.mjs'
const verbs={create:'Creó la tarea',update:'Editó la tarea',comment:'Comentó',subtask:'Agregó una subtarea',check:'Cambió una subtarea',status:'Cambió el estado',link:'Modificó una dependencia',plan:'Modificó el calendario'}
const clock=new Intl.DateTimeFormat('es-MX',{timeZone:'America/Mexico_City',day:'numeric',month:'short',year:'numeric',hourCycle:'h23',hour:'2-digit',minute:'2-digit',second:'2-digit'})
export async function collectHistory(feed,valid){
 const s=buildHomeSummary(feed.data,feed),groups=new Map(),rows=[],seen=new Set()
 const op=new Map((feed.operationalTasks||[]).map(t=>[t.id,t]))
 let incomplete=false
 for(const t of s.serviceTasks){
  const k=s.taskTargets.get(t.id),key=k.firmKey+'/'+k.projectId
  if(!groups.has(key))groups.set(key,{...k,tasks:new Map()})
  groups.get(key).tasks.set(t.id,t)
 }
 if(feed.readIndependent)for(const t of s.tasks){
  if(t.task_kind!=='operational')continue
  const k=s.taskTargets.get(t.key),key='independent/'+k.firmKey+'/'+k.projectId
  if(!groups.has(key))groups.set(key,{...k,independent:true,tasks:new Map()})
  groups.get(key).tasks.set(t.id,t)
 }
 const queue=[...groups.values()]
 async function worker(){
  while(queue.length&&valid()){
   const group=queue.shift()
   try{
    const result=group.independent?await feed.readIndependent(group.firmKey,group.projectId):await feed.readEvents(group.firmKey,group.projectId)
    if(!valid())return
    if(result?.error||!Array.isArray(result?.data?.events))throw Error()
    const people=new Map((result.data.people||[]).map(p=>[p.id,p.label]))
    if(result.data.events.length>=1000)incomplete=true
    for(const event of result.data.events){
     const t=group.tasks.get(event.task),time=Date.parse(event.created)
     if(!t||!Number.isFinite(time)||!Object.hasOwn(verbs,event.kind))continue
     const actor=event.actor===feed.owner&&feed.owner?'Tú':people.get(event.actor)||'Autor no disponible'
     const detail=event.kind==='status'?String(event.note||'').split(' → ').map(k=>Object.hasOwn(STATUSES,k)?STATUSES[k]:k).join(' → '):['comment','subtask'].includes(event.kind)?String(event.note||''):''
     rows.push({actor,time,action:verbs[event.kind],title:t.title,detail,firm:group.firmKey,project:s.projectMap.get(group.projectId).title})
     seen.add(group.independent?t.key:t.id)
    }
   }catch{incomplete=true}
  }
 }
 await Promise.all([worker(),worker(),worker()])
 if(!valid())return null
 for(const t of s.tasks){
  const independent=t.task_kind==='operational'
  if(seen.has(independent?t.key:t.id))continue
  const raw=independent?op.get(t.id):t,k=s.taskTargets.get(independent?t.key:t.id)
  const when=raw?.resolved_at||raw?.completed_at||raw?.updated_at||raw?.created_at
  const time=Date.parse(when)
  if(!Number.isFinite(time))continue
  rows.push({actor:'Autor no disponible',action:when===raw.created_at?'Creación registrada':'Último cambio registrado',time,title:t.title,detail:'',firm:k.firmKey,project:s.projectMap.get(k.projectId).title})
 }
 return {incomplete,rows:rows.sort((a,b)=>b.time-a.time)}
}
export async function showHistory(dialog,getFeed){
 const {e,b,select}=controls(dialog.ownerDocument)
 dialog.classList.add('u311','d-history')
 const status=e('p','d-muted','Consultando los cambios de las tareas visibles…')
 status.setAttribute('role','status');dialog.append(status)
 try{
  const feed=getFeed()
  if(!feed)throw Error()
  const valid=()=>dialog.isConnected&&dialog.open&&getFeed()?.owner===feed.owner
  const result=await collectHistory(feed,valid)
  if(!valid()||!result){dialog.close();return}
  const {rows,incomplete}=result
  const list=e('div','d-feed'),query=e('input','')
  query.type='search';query.placeholder='Buscar por tarea, proyecto o cambio';query.setAttribute('aria-label',query.placeholder)
  const filter=(label,k,format=x=>x)=>select(label,[['',label],...[...new Set(rows.map(r=>r[k]))].sort().map(v=>[v,format(v)])],paint)
  const actor=filter('Todas las personas','actor'),firm=filter('Todas las empresas','firm',v=>FIRMS[v]),action=filter('Todas las acciones','action')
  const count=e('small','d-muted'),more=b('Ver más',()=>{limit+=40;draw()})
  let limit=40
  function draw(){
   const items=rows.filter(r=>(!actor.value||r.actor===actor.value)&&(!firm.value||r.firm===firm.value)&&(!action.value||r.action===action.value)&&match([r.title,r.project,r.detail,r.actor,r.action],query.value))
   list.replaceChildren()
   for(const r of items.slice(0,limit)){
    const date=e('time','',clock.format(r.time));date.dateTime=new Date(r.time).toISOString()
    list.append(e('div','d-event',e('i','d-avatar',r.actor==='Autor no disponible'?'?':initials(r.actor)),e('div','',e('strong','',r.actor),e('span','',r.action),e('div','',r.title),r.detail?e('small','d-note',r.detail):null,e('small','',r.project+' · '+FIRMS[r.firm])),date))
   }
   count.textContent=items.length?Math.min(limit,items.length)+' de '+items.length+' movimientos':'Sin movimientos en esta vista'
   more.hidden=limit>=items.length
  }
  function paint(){limit=40;draw()}
  query.oninput=paint
  status.textContent='Hora de Ciudad de México · '+(incomplete?'Historial parcial. Algunas lecturas fallaron o llegaron al límite.':'Actividad registrada de las tareas visibles.')
  dialog.append(e('div','d-toolbar',query,actor,firm,action),count,list,more)
  paint()
 }catch{status.textContent='No se pudo consultar el historial. Actualiza el portal e inténtalo de nuevo.'}
}
