import {controls,stamp} from './compact-kit.mjs'
import {day,date,timeBands,monday} from './weekly-model.mjs'
import {STATUSES} from '../1.5.43/model.mjs'
export function scheduleView(doc,rows,{open,zoom='Semana',today,calendar=false,baseline=false}={}){
 const {e,b}=controls(doc)
 const box=e('div','build311')
 const dates=rows.flatMap(t=>[t.starts_on,t.due_on]).filter(s=>Number.isInteger(day(s))).sort()
 const pick=t=>{
  const name=(t.dependency_blocked?'↳ ':'')+t.title
  const link=open?b(name,()=>open(t)):e('span','',name)
  link.title=[t.title,STATUSES[t.status],t.assignee_label,t.starts_on,t.due_on].filter(Boolean).join(' · ')
  return link
 }
 if(calendar){
  let cursor=(today||dates[0]||new Date().toISOString()).slice(0,7)+'-01'
  function month(n){
   const d=new Date(cursor+'T00:00Z')
   cursor=date(d.setUTCMonth(d.getUTCMonth()+n)/86400000)
   const start=day(monday(cursor)),end=d.setUTCMonth(d.getUTCMonth()+1)/86400000
   const head=e('header','',b('‹ Anterior',()=>month(-1)),e('strong','',new Date(cursor+'T00:00Z').toLocaleDateString('es-MX',{month:'long',year:'numeric',timeZone:'UTC'})),b('Siguiente ›',()=>month(1)))
   const grid=e('div','build-month',...'L M X J V S D'.split(' ').map(x=>e('strong','',x)))
   for(let i=start;i<end||(i-start)%7;i++){
    const s=date(i)
    grid.append(e('div',s===today?'now':s.slice(0,7)===cursor.slice(0,7)?'':'off',s.slice(-2),rows.filter(t=>t.due_on===s).map(pick)))
   }
   box.replaceChildren(head,grid,e('small','','Vencimientos por día · '+rows.filter(t=>!t.due_on).length+' sin fecha de entrega'))
  }
  month(0);return box
 }
 const bands=timeBands(dates[0],dates.at(-1),zoom)
 if(!bands.length)return e('p','','Agrega fechas para ver el cronograma.')
 const table=e('table','build-gantt'),cell=(s,css='')=>e('td',css,s)
 const head=e('tr','',e('th','','Actividad · '+rows.length))
 for(const [a,z]of bands){
  const h=e('th',day(today)>=a&&day(today)<z?'now':'',zoom==='Mes'?date(a).slice(0,7):stamp(date(a),date(a)))
  h.title=date(a)+' → '+date(z-1);head.append(h)
 }
 table.append(e('thead','',head))
 const body=e('tbody','')
 for(const t of rows){
  const valid=t.starts_on&&t.due_on&&t.starts_on<=t.due_on
  const name=cell(e('div','',pick(t),e('small','',valid?stamp(t.starts_on,today)+' – '+stamp(t.due_on,today)+' · '+(t.dependency_blocked?'Dependencia':STATUSES[t.status]):'Fechas incompletas')))
  const tr=e('tr','',name)
  for(const [a,z]of bands){
   const active=valid&&day(t.starts_on)<z&&day(t.due_on)>=a
   const td=cell(null,day(today)>=a&&day(today)<z?'now':'')
   const bar=(from,to,css)=>{
    const strip=documentNS('svg'),rect=documentNS('rect')
    function documentNS(tag){return doc.createElementNS('http://www.w3.org/2000/svg',tag)}
    strip.setAttribute('viewBox','0 0 '+(z-a)+' 1');strip.setAttribute('preserveAspectRatio','none')
    strip.setAttribute('class',css);strip.setAttribute('aria-hidden','true')
    const start=Math.max(day(from),a)
    rect.setAttribute('x',start-a);rect.setAttribute('width',Math.min(day(to)+1,z)-start);rect.setAttribute('height',1)
    strip.append(rect);td.append(strip)
   }
   if(active)bar(t.starts_on,t.due_on,t.dependency_blocked?'blocked':t.status)
   if(baseline&&day(t.baseStart)<z&&day(t.baseEnd)>=a)bar(t.baseStart,t.baseEnd,'base')
   tr.append(td)
  }
  body.append(tr)
 }
 table.append(body);box.append(table)
 const now=head.querySelector('th.now')
 if(now)doc.defaultView?.requestAnimationFrame(()=>{
  if(box.isConnected&&box.clientWidth&&box.scrollWidth>box.clientWidth){
   const pinned=head.firstElementChild.offsetWidth
   box.scrollLeft=Math.max(0,now.offsetLeft-(box.clientWidth+pinned-now.offsetWidth)/2)
  }
 })
 return box
}
