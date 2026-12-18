import {controls} from './compact-kit.mjs'
const sections={invoices:'Facturas',client_updates:'Actualizaciones',notification_history:'Historial de notificaciones',plans_specs:'Planos y especificaciones',videos:'Videos',subs_vendors:'Subcontratistas y proveedores',internal_users:'Equipo interno'}
const money=new Intl.NumberFormat('es-MX',{style:'currency',currency:'USD',currencyDisplay:'code'})
export function amplifyDesk({client,owner,project,service,current,initial,customer=false}){
 const {e,b}=controls(document),root=e('section','u311 amp311'),nav=e('div','d-tabs'),panel=e('div'),msg=e('p','')
 msg.setAttribute('role','status')
 root.append(e('strong','',project.title+' · Amplify'),nav,msg,panel)
 let tab=initial,seq=0
 const valid=()=>root.isConnected&&current()&&service.project_id===project.id&&service.firm_key==='amplify'&&service.active
 async function rpc(cmd='list',arg={}){
  if(!valid())throw Error()
  const req=crypto.randomUUID()
  const {data,error}=await client.rpc('unara_v1311_site',{owner_id:owner,p:project.id,s:service.id,cmd,arg,req})
  if(error||!data||cmd!=='list'&&data.request!==req)throw Error()
  return data
 }
 async function show(cmd='list',arg){
  if(!valid()||root.inert)return
  const ticket=++seq
  root.inert=true;msg.textContent='Consultando…';panel.querySelector('.desk-list')?.remove()
  try{
   if(cmd!=='list')await rpc(cmd,arg)
   if(tab==='internal_users'){
    const {data,error}=await client.rpc('unara_v139_operations',{owner_id:owner,p:project.id,f:'amplify',op:'read',arg:{},request:crypto.randomUUID()})
    if(error||!Array.isArray(data?.people))throw Error()
    if(!valid())return
    const list=e('div','desk-list')
    panel.replaceChildren(e('h3','',sections[tab]),e('p','','Personas autorizadas para recibir tareas en esta obra.'),list)
    for(const person of data.people)list.append(e('div','desk-row',person.label))
    if(!list.childElementCount)list.append('Sin responsables disponibles.')
   }else{
    const {rows,manager}=await rpc()
    if(!valid()||ticket!==seq)return
    draw(rows,manager===true&&!customer)
   }
   msg.textContent=cmd==='list'?'':'Cambio guardado.'
  }catch{if(valid())msg.replaceChildren('No se pudo confirmar la operación. ',b('Volver a consultar',()=>show()))}
  finally{root.inert=false}
 }
 function draw(rows,admin){
  const history=tab==='notification_history',invoice=tab==='invoices',drive=['plans_specs','videos'].includes(tab)
  const list=e('div','desk-list'),heading=e('div','desk-title',e('h3','',sections[tab]),b('Actualizar',()=>show()))
  panel.replaceChildren(heading,list)
  if(history)heading.after(e('small','','Avisos publicados en el portal de la obra · hora local'))
  if(admin&&!history){
   const form=e('form','desk-form')
   function field(label,type='text',max=160){
    const n=e(type==='textarea'?'textarea':'input','')
    if(type!=='textarea')n.type=type
    n.required=true;n.maxLength=max
    form.append(e('label','',label,n));return n
   }
   const title=field(invoice?'Folio':drive?'Nombre y versión':'Nombre o asunto'),body=field(drive?'Enlace de archivo en Drive · conserva sus permisos':'Detalle',drive?'url':'textarea',4000)
   if(drive)body.placeholder='https://drive.google.com/file/d/…/view'
   const amount=invoice&&field('Importe USD'),due=invoice&&field('Vencimiento','date')
   if(invoice){amount.inputMode='decimal';amount.pattern='[0-9]{1,10}([.][0-9]{1,2})?';due.min='2000-01-01';due.max='2099-12-31'}
   const submit=e('button','',invoice?'Guardar borrador':tab==='client_updates'?'Publicar en el portal':'Guardar')
   form.append(submit,b('Cancelar',()=>form.hidden=true))
   heading.append(b('Agregar',()=>{form.hidden=false;title.focus()}))
   form.hidden=true;heading.after(form)
   form.onsubmit=ev=>{
    ev.preventDefault()
    const arg={title:title.value.trim(),body:body.value.trim(),kind:invoice?'invoice':tab}
    if(!arg.title||!arg.body){msg.textContent='Completa los campos.';return}
    if(drive&&!/^https:\/\/drive\.google\.com\/file\/d\/[\w-]+\/view(\?[\w=&%-]+)?$/.test(arg.body)){msg.textContent='Usa el enlace de un archivo de Drive.';return}
    if(invoice){
     arg.due=due.value;arg.cents=Math.round(Number(amount.value)*100)
     if(!(arg.cents>0)){msg.textContent='Ingresa un monto positivo.';return}
    }
    if(tab==='client_updates'&&!confirm('¿Compartir esta actualización con los clientes de la obra?'))return
    show('register',arg)
   }
  }
  for(const r of rows){
   const issued=r.kind==='invoice'&&['issued','settled'].includes(r.state)
   if(customer&&r.kind!=='client_updates'&&!issued)continue
   if(history?!(issued||r.kind==='client_updates'):r.kind!==(invoice?'invoice':tab))continue
   const row=e('article','desk-row',e('small','',new Date(r.changed).toLocaleString('es-MX')+' · '+(r.kind==='invoice'?({issued:'Emitida',settled:'Liquidada',draft:'Borrador',void:'Anulada'}[r.state]||r.state):sections[r.kind])),e('div','desk-title',e('strong','',r.title)))
   if(r.kind==='invoice')row.append(e('p','',money.format(r.amount/100)+' · Vence '+r.due))
   if(drive){
    if(/^https:\/\/drive\.google\.com\/file\/d\/[\w-]+\/view(\?[\w=&%-]+)?$/.test(r.body)){
     const a=e('a','','Abrir en Drive ↗');a.href=r.body;a.target='_blank';a.rel='noopener noreferrer';row.append(a)
    }
   }else row.append(e('p','',r.body))
   if(admin&&invoice&&r.state==='draft')for(const [action,label]of [['issue','Emitir al cliente'],['void','Anular borrador']])
    row.append(b(label,()=>{if(confirm('¿'+label+' · '+r.title+'?'))show(action,{id:r.id,rev:r.rev})}))
   list.append(row)
  }
  if(!list.childElementCount)list.append(e('p','','Sin registros para esta obra.'))
 }
 if(customer)for(const key of ['invoices','client_updates','notification_history']){
  const button=b(sections[key],()=>{if(root.inert)return;tab=key;for(const n of nav.children)n.setAttribute('aria-pressed',String(n===button));panel.replaceChildren();show()})
  nav.append(button)
 }
 if(initial&&!customer)queueMicrotask(()=>show())
 return root
}
