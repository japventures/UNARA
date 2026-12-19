import {previewFor} from './demo-coordinator.mjs';
import {controls,stamp} from './compact-kit.mjs'
import {FIRMS,progress} from '../1.5.43/model.mjs'
const DAY=86400000
export function timeline({s,doc,busy,onOpenProject,onOperationalTask,onTask,target,today,homeGanttModel}){
 const {e,b,select}=controls(doc,busy)
 const root=e('section','d-panel d-time'),chart=e('div','d-scroll')
 const projects=select('Proyecto',[['','Todos los proyectos'],...s.projects.map(p=>[p.id,p.title])],()=>{update();paint()})
 const services=select('Servicio',[],paint)
 const choices=()=>s.services.filter(v=>!projects.value||v.project_id===projects.value)
 function update(){
  services.replaceChildren()
  for(const [id,name]of [['','Todos los servicios y tareas'],...choices().map(v=>[v.id,v.title+(projects.value?'':' · '+s.projectMap.get(v.project_id).title)])]){
   const o=e('option','',name);o.value=id;services.append(o)
  }
 }
 const scale=select('Escala',[['auto','Automática'],['month','Meses'],['week','Semanas'],['day','Días']],paint)
 const ns='http://www.w3.org/2000/svg'
 function svgNode(tag,attrs){
  const x=doc.createElementNS(ns,tag)
  for(const [key,val]of Object.entries(attrs))x.setAttribute(key,val)
  return x
 }
 function paint(){
  const model=homeGanttModel({...s,services:choices().filter(v=>!services.value||services.value===v.id),operationalTasks:s.operationalTasks.filter(v=>!services.value&&(!projects.value||projects.value===v.project_id))})
  chart.replaceChildren()
  if(!model.rows.length){chart.append(e('p','d-muted','Sin servicios ni tareas para este filtro.'));return}
  const start=Date.parse(model.start),end=Date.parse(model.end)+DAY,span=end-start
  const daily=scale.value==='day',weekly=scale.value==='week'||(scale.value==='auto'&&span<=70*DAY)
  const offset=t=>100*(t-start)/span
  const ticks=[]
  if(span>0){
   const cursor=new Date(start)
   if(weekly)cursor.setUTCDate(cursor.getUTCDate()+(8-cursor.getUTCDay())%7)
   else if(!daily&&cursor.getUTCDate()!==1)cursor.setUTCMonth(cursor.getUTCMonth()+1,1)
   const stride=Math.max(1,Math.ceil(span/((daily?1:weekly?7:28)*DAY*60)))
   for(;cursor<end;weekly||daily?cursor.setUTCDate(cursor.getUTCDate()+(daily?1:7)*stride):cursor.setUTCMonth(cursor.getUTCMonth()+stride)){
    const label=cursor.toLocaleDateString('es-MX',daily||weekly?{day:'numeric',month:'short',timeZone:'UTC'}:{month:'short',year:'2-digit',timeZone:'UTC'})
    ticks.push([offset(+cursor),label])
   }
  }
  const at=offset(Date.parse(today)+DAY/2)
  const space=e('div','d-axis')
  space.append(svgNode('svg',{width:Math.max(280,Math.min(4400,ticks.length*(scale.value==='auto'?45:74))),height:1,'aria-hidden':'true'}))
  for(const [x,label]of ticks){
   const tag=svgNode('svg',{width:'100%',height:26,'aria-hidden':'true'})
   const txt=svgNode('text',{x:x+'%',y:17,'text-anchor':x>92?'end':'start'})
   txt.textContent=label;tag.append(txt);space.append(tag)
  }
  const area=e('div','d-timebody',e('div','d-lane d-axisrow',e('span','','Servicio · empresa'),space,e('span','','Avance')))
  const byService=new Map()
  for(const t of s.serviceTasks){
   const id=s.stageMap.get(t.stage_id).service_id
   if(!byService.has(id))byService.set(id,[])
   byService.get(id).push(t)
  }
  const grouped=new Map()
  for(const r of model.rows){
   if(!grouped.has(r.project.id))grouped.set(r.project.id,[])
   grouped.get(r.project.id).push(r)
  }
  for(const [id,items]of grouped){
   const p=s.projectMap.get(id)
   const heading=b(p.title,onOpenProject?()=>onOpenProject(id):null,'d-group')
   area.append(heading)
   for(const item of items){
    const one=item.kind==='operational',o=one?item.task:item.service
    const ratio=progress(one?[o]:byService.get(o.id)||[])
    const when=item.dated?stamp(item.start,today)+' – '+stamp(item.end,today):'Fechas por configurar'
    const lane=e('div','d-track '+o.firm_key)
    const svg=svgNode('svg',{width:'100%',height:32,'aria-hidden':'true'})
    for(const [x]of ticks)svg.append(svgNode('line',{x1:x+'%',x2:x+'%',y1:0,y2:32,stroke:'#e5ebea'}))
    if(item.dated){
     for(const [width,opacity]of [[item.width,.22],[item.width*(ratio.percent||0)/100,1]]){
      if(width>0)svg.append(svgNode('rect',{x:item.left+'%',y:12,width:width+'%',height:8,rx:4,fill:'currentColor',opacity}))
     }
     const actual=item.left+item.width*(ratio.percent||0)/100
     svg.append(svgNode('circle',{cx:actual+'%',cy:16,r:4.5,stroke:'currentColor','stroke-width':2.5,fill:'white'}))
    }else lane.append(e('small','','Sin calendario'))
    if(at>=0&&at<100)svg.append(svgNode('line',{x1:at+'%',x2:at+'%',y1:0,y2:32,stroke:'#b45629','stroke-width':1.6}))
    lane.append(svg)
    const row=b('',one?onOperationalTask&&(()=>onOperationalTask(o,target(o))):onOpenProject&&(()=>onOpenProject(id)),'d-lane')
    row.title=[p.title,o.title,FIRMS[o.firm_key],when,ratio.completed+'/'+ratio.total+' tareas'].join(' · ')
    row.append(e('span','d-copy',e('strong','d-cut',o.title),e('small','d-cut',FIRMS[o.firm_key]+' · '+when)),lane,e('span','d-copy',e('strong','',ratio.total?ratio.percent+'%':'—'),e('small','',ratio.completed+' / '+ratio.total)))
    area.append(row)
    if(!one)for(const task of byService.get(o.id)||[]){
     const label=previewFor(task,o)
     if(!label)continue
     const from=Date.parse(task.starts_on),to=Date.parse(task.due_on)+DAY
     const track=e('span','d-track '+o.firm_key)
     const plot=svgNode('svg',{width:'100%',height:32,'aria-hidden':'true'})
     for(const [x]of ticks)plot.append(svgNode('line',{x1:x+'%',x2:x+'%',y1:0,y2:32,stroke:'#e5ebea'}))
     if(span>0&&from<to&&from<end&&to>start){
      const left=offset(Math.max(start,from)),width=offset(Math.min(end,to))-left
      plot.append(svgNode('rect',{x:left+'%',y:13,width:width+'%',height:6,rx:3,fill:'currentColor',opacity:.72}))
     }else track.append(e('small','','Sin fechas en este rango'))
     if(at>=0&&at<100)plot.append(svgNode('line',{x1:at+'%',x2:at+'%',y1:0,y2:32,stroke:'#b45629','stroke-width':1.6}))
     track.append(plot)
     const open=onTask?()=>onTask(task,target(task)):onOpenProject?()=>onOpenProject(id):null
     const line=b('',open,'d-lane d-coordinator')
     const range=from<to?stamp(task.starts_on,today)+' – '+stamp(task.due_on,today):'Fechas por configurar'
     line.title=[task.title,label,range].join(' · ')
     line.append(e('span','d-copy',e('strong','',label),e('small','',task.title)),track,e('small','',Number.isFinite(to)?stamp(task.due_on,today):'—'))
     area.append(line)
    }
   }
  }
  chart.append(area)
 }
 chart.tabIndex=0;chart.setAttribute('aria-label','Calendario de servicios')
 const expand=b('Ampliar',()=>{
  const active=root.classList.toggle('d-expanded')
  expand.textContent=active?'Reducir':'Ampliar'
  expand.setAttribute('aria-pressed',String(active))
 })
 root.addEventListener('keydown',ev=>{if(ev.key==='Escape'&&root.classList.contains('d-expanded')){expand.click();expand.focus()}})
 root.append(e('div','d-toolbar',projects,services,scale,expand),e('div','d-key',e('span','','Plan'),e('span','','Avance por tareas'),e('span','','Hoy · '+stamp(today,today))),chart)
 update();paint();return root
}
