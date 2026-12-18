export const day=s=>Date.parse(s+'T00:00:00Z')/86400000
export const date=n=>new Date(n*86400000).toISOString().slice(0,10)
export const monday=s=>date(day(s)-((day(s)+3)%7+7)%7)
export const states={pending:'Pendiente',next:'Próxima',progress:'En proceso',done:'Terminada',na:'No aplica'}
export function plan(tasks,links,id,start,end){
 const rows=new Map(tasks.map(t=>[t.id,t])), changed=new Map()
 function move(k,a,b){
  const t=rows.get(k)
  if(!t||changed.has(k)||!Number.isInteger(day(a))||!Number.isInteger(day(b))||a>b||t.editability?.dates===false||t.predecessor_id||['completed','not_applicable'].includes(t.status))throw Error('Revisa las fechas, el estado y las dependencias de la fase.')
  changed.set(k,{id:k,revision:t.revision,starts_on:a,due_on:b})
  if(t.due_on===b)return
  for(const [child,parent] of Object.entries(links))if(parent===k){
   const c=rows.get(child),delta=day(b)-day(t.due_on)
   if(!c?.starts_on||!c.due_on||!Number.isFinite(delta))throw Error('Asigna fechas a las tareas vinculadas antes de moverlas.')
   move(child,date(day(c.starts_on)+delta),date(day(c.due_on)+delta))
  }
 }
 move(id,start,end)
 for(const [child,parent] of Object.entries(links))if(changed.has(child)||changed.has(parent)){
  const p=changed.get(parent)||rows.get(parent),c=changed.get(child)||rows.get(child)
  if(!p?.due_on||!c?.starts_on||p.due_on>=c.starts_on)throw Error('La predecesora debe terminar antes del inicio de la tarea siguiente.')
 }
 return [...changed.values()]
}
export function narrative(data,group,week){
 const result=[]
 for(const h of data.houses.filter(h=>h.group===group)){
  const items=[]
  for(const row of Object.values(data.rows)){
   const cell=row.cells[h.id]
   if(!row.include||!cell||['na','pending'].includes(cell.state)||cell.state==='done'&&cell.date<week)continue
   items.push(row.title+' · '+states[cell.state]+(cell.date?' ('+cell.date+')':'')+(cell.note?' — '+cell.note:''))
  }
  result.push(h.name+'\n'+(items.join('\n')||'Sin avances registrados esta semana.'))
 }
 return result.join('\n\n')
}
export async function weeklyAccess({client,owner,project},svc,w,expected,report){
 const request_id=crypto.randomUUID()
 const {data,error}=await client.rpc('unara_v1310_weekly',{owner_id:owner,f:svc.firm_key,p:project,s:svc.id,w,expected,report,request_id})
 if(error||!Number.isInteger(data?.revision)||report&&(!data.saved||data.request!==request_id))throw Error(error?.code==='PT409'?'Otra persona guardó cambios. Conserva tu borrador y vuelve a consultar la semana.':'No se pudo confirmar el reporte. Verifica tu acceso y vuelve a consultar.')
 return data
}

export function timeBands(start,end,zoom){
 const a=day(start),b=day(end)
 if(!Number.isInteger(a)||!Number.isInteger(b)||a>b)return []
 const result=[],month=zoom==='Mes',weekly=zoom==='Semana'
 let cursor=month?day(start.slice(0,7)+'-01'):weekly?day(monday(start)):a
 const first=new Date(cursor*86400000),last=new Date(b*86400000)
 const count=month?(last.getUTCFullYear()-first.getUTCFullYear())*12+last.getUTCMonth()-first.getUTCMonth()+1:Math.floor((b-cursor)/(weekly?7:1))+1
 const factor=Math.ceil(count/180)
 while(cursor<=b){
  const d=new Date(cursor*86400000)
  const next=month?d.setUTCMonth(d.getUTCMonth()+factor)/86400000:cursor+factor*(weekly?7:1)
  result.push([cursor,next])
  cursor=next
 }
 return result
}
