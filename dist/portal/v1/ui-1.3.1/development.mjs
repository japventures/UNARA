import {template,catalog,phases,metrics,blockers,pct} from './development-model.mjs?v=1.3.12.2'
const money=n=>n.toLocaleString('en-US',{style:'currency',currency:'USD',maximumFractionDigits:2})
const labels={pending:'Pendiente',working:'En proceso',delivered:'Entregado',approved:'Aprobado',na:'No aplica'}
const firms={northreach:'Northreach',amplify:'Amplify'}
const months='Ene Feb Mar Abr May Jun Jul Ago Sep Oct Nov Dic'.split(' ')
// Retain only the lot key during a redraw of the same authenticated workspace.
const selectedLot=new WeakMap()
export function development(document,client,project,mode,view={}){
 function choose(id){
  if(!Object.hasOwn(plan.homes,id))return
  selectedLot.set(view,{projectId:project.id,id})
  house=id;expanded='';draw()
 }
 const create=(tag,txt,cls)=>{const e=document.createElement(tag);if(txt!=null)e.textContent=txt;if(cls)e.className=cls;return e}
 const add=(e,...children)=>{e.append(...children);return e}
 const block=(cls,...parts)=>add(create('div',null,cls),...parts)
 const button=(text,click)=>Object.assign(create('button',text),{type:'button',onclick:click})
 const input=(title,value,type='text')=>{const i=Object.assign(create('input'),{type,value});i.setAttribute('aria-label',title);return i}
 const select=(name,list,value,fn)=>{const s=create('select');s.setAttribute('aria-label',name)
  for(const [id,text] of list)s.append(Object.assign(create('option',text),{value:id}))
  s.value=value;s.onchange=()=>fn?.(s.value);return s}
 const root=create('section',null,'dev312')
 root.hidden=true
 if(!project?.id||!client?.rpc||project.title?.trim().toUpperCase()!=='PRUEBA 2')return root
 let plan,house,firm='',phase='',filter='',query='',expanded='',busy=false
 const msg=create('p');msg.setAttribute('role','status')
 async function load(change){
  if(busy||(change&&plan?.canWrite===false))return
  busy=true;root.setAttribute('aria-busy','true');msg.textContent=change?'Guardando…':''
  try{
   const {data,error}=await client.rpc('unara_v1312_plan',{p_project:project.id,p_change:change?{...change,rev:plan.rev}:null})
   if(error||!data)throw error
   plan=data
   const saved=selectedLot.get(view)
   house=saved?.projectId===project.id&&Object.hasOwn(plan.homes,saved.id)?saved.id:Object.keys(plan.homes).sort()[0]
   root.hidden=false
   draw();msg.textContent=change?'Cambios guardados.':''
  }catch(err){
   if(!change&&err?.code==='42501'){root.replaceChildren();root.hidden=true;return}
   root.hidden=false
   if(!plan)root.replaceChildren(msg)
   msg.replaceChildren(err?.code==='PT409'?'El plan cambió. Recarga para revisar la última versión.':err?.code==='PT422'?'Hay dependencias activas. Revisa las tareas y los controles relacionados.':change?'Revisa el folio, los importes y los requisitos. Confirma el estado antes de reintentar.':'No se pudo consultar el expediente.',button('Recargar',()=>load()))
  }finally{busy=false;root.removeAttribute('aria-busy')}
 }
 function metric(title,value,sub){
  const bar=create('progress');bar.max=100;bar.value=Math.min(100,value||0);bar.setAttribute('aria-label',title)
  return block('dmetric',create('span',title),create('strong',value==null?'—':value+'%'),bar,create('small',sub))
 }
 function draw(){
  const m=metrics(plan,house),h=plan.homes[house]
  const title=block('dhead',create('h3','Northreach · Amplify'),select('Casa del desarrollo',Object.entries(plan.homes).map(([k,v])=>[k,v.name]),house,choose))
  root.replaceChildren(title,create('small',[plan.route==='from_scratch'?'Desde cero':'Shovel Ready',plan.financed?'Con crédito':'Recursos propios',h.group,plan.reportWeeks?.[house]?'Proyecto de prueba · Reporte del '+plan.reportWeeks[house]+' · USD':'Proyecto de prueba · Avance simulado · USD'].join('  /  ')),
   block('dmetrics',metric('Documental',m.documents,m.approved+' de '+m.total+' aplicables aprobados · '+m.delivered+(m.delivered===1?' entregado':' entregados')),
    metric('Físico de obra',m.physical,m.physical==null?'Falta el reporte de la casa':m.done+' de '+m.milestones+' hitos de obra completos'),
    metric('Financiero',m.financial,money(h.spent)+' ejercidos de '+money(h.budget))),msg)
  const ids=Object.keys(plan.homes).sort()
  if(ids.length>1){
   const comparison=block('dhomes')
   comparison.setAttribute('aria-label','Comparar casas')
   for(const id of ids){
    const a=metrics(plan,id),unit=plan.homes[id]
    const row=button('',()=>choose(id))
    row.className='dunit'
    row.setAttribute('aria-pressed',String(id===house))
    row.append(create('b',unit.name),create('small','Documentos '+a.approved+'/'+a.total+' · Obra '+(a.physical==null?'—':a.physical+'%')),create('small',money(unit.spent)+' de '+money(unit.budget)))
    comparison.append(row)
   }
   root.insertBefore(comparison,root.querySelector('.dmetrics'))
  }
  const cash=create('details');cash.open=expanded==='cash'
  cash.ontoggle=()=>{if(cash.isConnected)expanded=cash.open?'cash':''}
  const fields=['budget','spent','paid'].map((k,i)=>{const label=['Presupuesto','Ejercido','Pagado'][i],node=input(label,h[k],'number');node.step='0.01';node.min='0';cash.append(add(create('label',label),node));return node})
  cash.prepend(create('summary','Pagos · '+money(h.paid)+(plan.financed?'   /   Ministraciones liberadas · '+money(m.drawn):'')))
  if(plan.canWrite===false)for(const field of fields)field.disabled=true
  if(plan.canWrite!==false)cash.append(button('Guardar importes',()=>load({kind:'cost',house,budget:fields[0].value,spent:fields[1].value,paid:fields[2].value})))
  for(const [i,d] of h.draws.entries()){
   const item=block('dline',create('span',d.date+' · #'+d.gate+' · '+money(d.amount)),create('b',({paid:'Liberada',requested:'Solicitada',planned:'Programada'})[d.status]))
   if(plan.canWrite!==false&&d.status!=='paid'&&plan.items[house+'-'+d.gate]?.status==='approved'&&['working','delivered'].includes(plan.items[house+'-54']?.status))item.append(button(d.status==='planned'?'Registrar solicitud':'Registrar liberación',()=>load({kind:'draw',house,index:i,status:d.status==='planned'?'requested':'paid'})))
   cash.append(item)
  }
  root.append(cash)
  const plot=create('div',null,'dplot')
  const line=(title,...cols)=>block('drow',title,...cols)
  plot.append(line(create('b','Etapas · 2027'),...months.map(s=>create('small',s))))
  for(const [idx,name] of phases.entries()){
   const all=m.rows.filter(i=>catalog[i.n-1].phase===idx+1),live=all.filter(i=>i.status!=='na')
   const start=Math.min(...live.map(i=>i.first)),end=Math.max(...live.map(i=>i.last)),n=live.filter(i=>i.status==='approved').length
   const bar=create('div',null,'dbar')
   if(live.length){
    bar.style.gridColumn=(start+1)+' / '+(end+2);bar.title=months[start-1]+' – '+months[end-1]+' · '+n+'/'+live.length
    const progress=create('span');progress.style.width=pct(n,live.length)+'%';bar.append(progress)
   }else bar.hidden=true
   plot.append(line(button((idx+1)+' · '+name+'  ('+n+'/'+live.length+')',()=>{phase=String(idx+1);query=firm=filter='';draw();root.querySelector('.dev312 > .dfilters').scrollIntoView({block:'nearest'})}),bar))
  }
  const chart=block('dscroll',plot);chart.tabIndex=0;chart.setAttribute('aria-label','Gantt documental')
  root.append(chart)
  const compare=create('details'),comparison=block('dcompare')
  const route=select('Comparar ruta',[['from_scratch','Desde cero'],['shovel_ready','Shovel Ready']],plan.route,scenario)
  const funds=select('Comparar fondos',[['yes','Con crédito'],['no','Recursos propios']],plan.financed?'yes':'no',scenario)
  function scenario(){
   const flags=Object.fromEntries(Object.entries({commercial:9,sewer:28,fire:35,access:36,demolition:40,runoff:47,special:49,flood:58}).map(([key,n])=>[key,m.rows.find(i=>i.n===n)?.status!=='na']))
   const simulation=template({route:route.value,financed:funds.value==='yes',houses:[house],flags})
   const candidates=Object.values(simulation).filter(x=>x.status!=='na'),reviews=candidates.filter(x=>x.review)
   const grid=block('dplot',line(create('b','Calendario previsto'),...months.map(s=>create('small',s))))
   for(const [idx,name] of phases.entries()){
    const set=candidates.filter(i=>catalog[i.n-1].phase===idx+1)
    const bar=create('div',null,'dbar')
    if(set.length)bar.style.gridColumn=(1+Math.min(...set.map(i=>i.first)))+' / '+(2+Math.max(...set.map(i=>i.last)))
    else bar.hidden=true
    grid.append(line(create('small',name+' · '+(set.length||'No aplica')),bar))
   }
   comparison.replaceChildren(create('p',candidates.length+' controles aplicables · '+reviews.length+' para verificar al recibir el expediente. Las aprobaciones requieren evidencia.'),grid)
  }
  compare.append(create('summary','Comparar rutas y financiamiento'),create('small','Simulación sin guardar · Conserva la contratación y los pagos de obra.'),block('dfilters',route,funds),comparison)
  compare.ontoggle=()=>{if(compare.open)scenario()}
  root.append(compare)
  const list=create('div'),search=input('Buscar control',query,'search')
  search.placeholder='Nombre, folio o número'
  const opts=(key,all,choices,value,fn)=>select(key,[['',all],...choices],value,v=>{fn(v);render()})
  search.oninput=()=>{query=search.value;render()}
  root.append(block('dfilters',opts('Etapa','7 etapas',phases.map((p,i)=>[i+1,p]),phase,v=>phase=v),
    opts('Empresa','Ambas empresas',Object.entries(firms),firm,v=>firm=v),
    opts('Estado','Todos los estados',[...Object.entries(labels),['blocked','Bloqueados']],filter,v=>filter=v),search),list)
  function render(){
   const group=m.rows.filter(i=>{
    const c=catalog[i.n-1]
    return (!phase||c.phase===Number(phase))&&(!firm||c.shared||c.firm===firm)&&(!filter||(filter==='blocked'?i.status!=='na'&&blockers(plan,i).length:i.status===filter))&&[c.name,c.role,c.agency,i.n,i.folio].join(' ').toLowerCase().includes(query.toLowerCase().trim())
   }).sort((a,b)=>a.n-b.n)
   list.replaceChildren(create('small',group.length+' de '+m.rows.length+' controles · '+(m.rows.length-m.total)+' fuera del alcance'))
   const box=block('dlist');list.append(box)
   for(const i of group){
    const c=catalog[i.n-1],k=i.house+'-'+i.n,t=plan.tasks.find(t=>t.id===i.task),wait=blockers(plan,i)
    const entry=create('details');entry.open=expanded===k;entry.ontoggle=()=>{if(entry.isConnected&&entry.open)expanded=k}
    const head=create('summary')
    head.append(create('b','#'+i.n+'  '+c.name.split(' (')[0]),create('small',months[i.first-1]+' – '+months[i.last-1]),create('span',i.status!=='na'&&wait.length?'Bloqueado':labels[i.status],'state '+i.status))
    entry.append(head)
    if(mode==='gantt'&&i.status!=='na'){
     const span=create('div',null,'dbar')
     span.style.gridColumn=(1+i.first)+' / '+(2+i.last)
     const fill=create('span');fill.style.width=i.status==='approved'?'100%':'0%';span.append(fill)
     head.append(block('dmonths',span))
    }
    entry.append(create('p',(i.review?'Verificar expediente existente · ':'')+c.detail),
     create('p',firms[c.firm]+(c.shared?' · Compartido entre ambas empresas':'')+' · '+c.role+' · '+c.agency+' · '+c.scope),
     create('p','Tarea vinculada · '+(t?.name||'Sin vínculo')+' · '+(t?.end||'Sin fecha')))
    if(i.excluded)entry.append(create('p',i.excluded))
    else {
     if(i.requires.length)entry.append(create('small','Controles previos · '+i.requires.map(id=>'#'+plan.items[id].n).join(', ')))
     if(wait.length)entry.append(create('p','En espera de '+wait.join(', ')))
     const st=select('Estado #'+i.n,Object.entries(labels).slice(0,4),i.status)
     const folio=input('Folio #'+i.n,i.folio||'');folio.maxLength=120;folio.placeholder='Folio o referencia'
     const doc=select('Documento #'+i.n,[['','Sin archivo'],...plan.docs.map(d=>[d.id,d.name])],i.doc||'')
     const save=button('Guardar #'+i.n,()=>load({kind:'control',key:k,status:st.value,folio:folio.value,doc:doc.value||null}))
     st.disabled=save.disabled=folio.disabled=doc.disabled=plan.canWrite===false||!!wait.length
     entry.append(block('dfilters',st,folio,doc,save))
    }
    box.append(entry)
   }
  }
  render()
 }
 void load()
 return root
}
