export const labels={
 lead:'Oportunidades',activity:'Actividades',template:'Plantillas',proposal:'Propuestas',estimate:'Estimados',budget:'Presupuesto',bid:'Cotizaciones',po:'Órdenes de compra',bill:'Cuentas por pagar',change:'Órdenes de cambio',invoice:'Facturas',payment:'Pagos',credit:'Notas de crédito',deposit:'Depósitos',schedule:'Calendario de pagos',message:'Mensajes',reply:'Respuestas',rfi:'RFIs',survey:'Encuestas',answer:'Respuestas de encuesta',internal:'Mensajes de empresa',comment:'Comentarios'
}
export const menus={
 Ventas:['lead','map','activity','calendar','template','proposal'],
 Finanzas:['balance','estimate','budget','bid','po','bill','change','invoice','payment','credit','deposit','schedule'],
 Mensajes:['inbox','drafts','sent','trash','internal','comment','rfi','survey','alerts']
}
export const views={...labels,map:'Mapa',balance:'Resumen',calendar:'Calendario',inbox:'Bandeja',drafts:'Borradores',sent:'Enviados',trash:'Papelera',alerts:'Novedades'}
export const stateText={draft:'Borrador',open:'Abierta',closed:'Cerrada',won:'Ganada',lost:'Perdida',shared:'Por decidir',accepted:'Aceptada',rejected:'Rechazada',issued:'Por cobrar',settled:'Liquidada',approved:'Aprobada',inbox:'Recibida',review:'En revisión',ready:'Lista para pago',paid:'Pagada',sent:'Publicada',recorded:'Registrado',trash:'Papelera',void:'Anulada'}
const currency=new Intl.NumberFormat('es-MX',{style:'currency',currency:'USD',currencyDisplay:'code'})
export const money=n=>currency.format(n/100)
export function parseItems(raw,allowMarkup){
 const items=raw.split(/\r?\n/).filter(x=>x.trim()).map(row=>{
  const [label,qty,price,gain='0',tax='0',...extra]=row.split('|').map(v=>v.trim())
  const cents=v=>{
   if(!/^\d{1,7}(?:\.\d{1,2})?$/.test(v||''))throw Error('Usa precios y porcentajes positivos con punto y hasta dos decimales.')
   const [n,f='']=v.split('.');return Number(n)*100+Number(f.padEnd(2,'0'))
  }
  const line={label,qty:Number(qty),cents:cents(price),markup:cents(gain),tax:cents(tax)}
  if(!label||label.length>120||extra.length||!/^[1-9]\d{0,4}$/.test(qty)||!line.cents||line.markup>10000||line.tax>10000||!allowMarkup&&(line.markup||line.tax))throw Error('Revisa concepto, cantidad, precio y porcentajes.')
  return line
 })
 if(!items.length||items.length>80)throw Error('Ingresa de 1 a 80 partidas.')
 return items
}
export function amount(items){
 let sum=0n
 for(const x of items){
  let line=BigInt(x.qty)*BigInt(x.cents)
  line+=(line*BigInt(x.markup)+5000n)/10000n
  sum+=line+(line*BigInt(x.tax)+5000n)/10000n
 }
 if(sum>9000000000000n)throw Error('El importe supera el límite de la operación.')
 return Number(sum)
}
export function totals(rows){
 const sum=(k,states)=>rows.filter(x=>x.kind===k&&(!states||states.includes(x.state))).reduce((n,x)=>n+x.amount,0)
 const billed=sum('invoice',['issued','settled']),received=sum('payment')+sum('deposit'),credits=sum('credit')
 const committed=rows.filter(x=>x.kind==='po'&&x.state==='approved'&&!rows.some(y=>y.kind==='bill'&&y.parent===x.id)).reduce((n,x)=>n+x.amount,0)
 return {budget:sum('budget',['approved'])+sum('change',['accepted']),committed,actual:sum('bill'),paid:sum('bill',['paid']),billed,received,credits,due:billed-received-credits}
}
export function filterRows(rows,key){
 const messages=['message','rfi','survey','reply','answer']
 const result=rows.filter(r=>{
  if(key==='calendar')return r.kind==='activity'
  if(key==='alerts')return !r.mine&&!['draft','trash'].includes(r.state)
  if(key==='inbox')return messages.includes(r.kind)&&!r.mine
  if(key==='drafts'||key==='trash')return messages.includes(r.kind)&&r.mine&&r.state===(key==='drafts'?'draft':'trash')
  if(key==='sent')return messages.includes(r.kind)&&r.mine&&!['draft','trash'].includes(r.state)
  return r.kind===key
 })
 return ['calendar','schedule'].includes(key)?result.sort((x,y)=>x.due.localeCompare(y.due)):result
}
export async function transact(client,owner,p,s,cmd='read',arg={},req=crypto.randomUUID()){
 const res=await client.rpc('unara_v1311_amplify',{owner_id:owner,p,s,cmd,arg,req})
 if(res.error){
  const message={PT409:'Los datos cambiaron. Actualiza antes de intentar de nuevo.',PT422:'El importe supera el saldo disponible.',42501:'Acción no disponible para tu cuenta o para el estado actual.',22023:'Faltan datos o hay valores fuera de rango.',23505:'Ya existe un registro para esta operación.'}
  throw Error(message[res.error.code]||'No se confirmó la operación. Actualiza antes de repetirla.')
 }
 const data=res.data
 if(cmd==='read'?!Array.isArray(data?.rows)||typeof data.manager!=='boolean':data?.request!==req||!data.id)throw Error('Respuesta sin confirmar. Actualiza la obra.')
 return data
}
