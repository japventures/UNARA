export function controls(doc,busy=false){
 function e(tag,css,...items){
  const n=doc.createElement(tag)
  if(css)n.className=css
  for(const x of items.flat())if(x!=null)n.append(x.nodeType?x:doc.createTextNode(String(x)))
  return n
 }
 function b(label,click,css=''){
  const n=e('button',css,label)
  n.type='button';n.disabled=busy||typeof click!=='function'
  n.onclick=()=>{if(!n.disabled)click()}
  return n
 }
 function select(label,options,fn){
  const n=e('select','')
  n.setAttribute('aria-label',label);n.disabled=busy
  for(const [value,name]of options){const o=e('option','',name);o.value=value;n.append(o)}
  n.onchange=()=>fn(n.value);return n
 }
 return {e,b,select}
}
export function stamp(day,today){
 return new Date(day+'T12:00:00Z').toLocaleDateString('es-MX',{day:'numeric',month:'short',year:day.slice(0,4)===today?.slice(0,4)?undefined:'numeric',timeZone:'UTC'})
}
export function initials(name){
 return name==='Sin asignar'?'—':name.split('@')[0].split(/[ ._-]+/u).filter(Boolean).slice(0,2).map(s=>s[0]).join('').toUpperCase()
}
export function match(values,q){
 const fold=x=>x.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'')
 return fold(values.join(' ')).includes(fold(q.trim()))
}
export function mark(doc,n){
 const bar=doc.createElement('progress')
 bar.max=100;bar.value=n||0;bar.setAttribute('aria-label',n==null?'Sin tareas':n+'% completado')
 return bar
}
