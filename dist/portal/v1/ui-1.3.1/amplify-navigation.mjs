import {AMPLIFY_GROUPS} from './amplify-workspace.mjs?v=1.4.0-f7d48cad694c';

const icons={
 jobs:'M3 3h8v8H3zM14 3h7v8h-7zM3 14h8v7H3zM14 14h7v7h-7z',
 obra:'M3 21h18 M5 21V4h10v17 M15 10h4v11 M9 8h2 M9 12h2 M9 16h2',
 management:'M4 5h16v15H4z M8 3v4 M16 3v4 M4 10h16 M8 15l2 2 5-4',
 files:'M3 6h7l2 2h9v12H3z M3 11h18',
 financial:'M12 3v18 M17 7c-2-3-10-2-10 2 0 5 10 1 10 6 0 4-8 5-10 2',
 directory:'M9 4a4 4 0 1 0 .01 0 M2 20c0-8 14-8 14 0 M16 5a3 3 0 0 1 0 6 M18 14q4 1 4 6',
 messaging:'M4 17h16l-2-3V9a6 6 0 0 0-12 0v5z M10 20q2 2 4 0',
 fold:'M14 6l-6 6 6 6'
}
let compact=false
export function renderAmplifyNavigation({root,section='summary',busy=false,onNavigate}={}){
 const doc=root.ownerDocument
 const el=(tag,cls)=>{const n=doc.createElement(tag);n.className=cls;return n}
 const nav=el('nav','am-context-nav am11'),rail=el('div','am11-rail'),tabs=el('div','am11-tabs')
 nav.setAttribute('aria-label','Secciones de Amplify')
 const group=AMPLIFY_GROUPS.find(g=>g.items.some(i=>i.key===section))||AMPLIFY_GROUPS[0]
 function control(label,icon,action){
  const b=el('button','am11-btn');b.type='button';b.setAttribute('aria-label',label);b.title=label
  b.disabled=busy||typeof onNavigate!=='function'
  b.onclick=()=>{if(!b.disabled)action()}
  if(icon){
   const ns='http://www.w3.org/2000/svg',svg=doc.createElementNS(ns,'svg'),path=doc.createElementNS(ns,'path')
   svg.setAttribute('viewBox','0 0 24 24');svg.setAttribute('aria-hidden','true')
   path.setAttribute('d',icons[icon]);svg.append(path);b.append(svg)
  }
  const text=el('span','');text.textContent=label;b.append(text);return b
 }
 function resize(){
  nav.classList.toggle('am11-mini',compact)
  fold.title=compact?'Expandir menú de Amplify':'Contraer menú de Amplify'
  fold.setAttribute('aria-label',fold.title);fold.setAttribute('aria-expanded',String(!compact))
 }
 const fold=control('Amplify','fold',()=>{compact=!compact;resize()})
 fold.classList.add('am11-fold');rail.append(fold);resize()
 for(const g of AMPLIFY_GROUPS){
  if(g.key!=='messaging'){
   const b=control(g.key==='management'?'Gestión':g.label,g.key,()=>{if(group!==g||!section)onNavigate(g.items[0].key)})
   b.dataset.amGroup=g.key
   if(section&&g===group)b.setAttribute('aria-current','true')
   rail.append(b)
  }
  for(const item of g.items){
   const bell=g.key==='messaging'
   const b=control(item.label,bell?'messaging':null,()=>onNavigate(item.key))
   b.dataset.amSection=item.key
   if(item.key===section)b.setAttribute('aria-current','page')
   if(bell){b.classList.add('am11-bell');nav.append(b)}
   else {b.hidden=g!==group;tabs.append(b)}
  }
 }
 if(group.key==='messaging'){const label=el('strong','');label.textContent=group.items[0].label;tabs.append(label)}
 const sectionControl=el('label','am14-select')
 const label=el('span',''),selector=el('select','')
 label.textContent='Sección'
 selector.disabled=busy||typeof onNavigate!=='function'
 selector.setAttribute('aria-label','Sección de Amplify')
 if(!section){
  const empty=el('option','');empty.value='';empty.textContent='Seleccionar sección';empty.disabled=true;empty.selected=true
  selector.append(empty)
 }
 for(const item of AMPLIFY_GROUPS){
  if(item.key==='messaging'&&item!==group)continue
  const option=el('option','');option.value=item.key;option.textContent=item.label
  option.selected=!!section&&item===group;selector.append(option)
 }
 if(!section)selector.value=''
 selector.onchange=()=>{
  const next=AMPLIFY_GROUPS.find(g=>g.key===selector.value)
  selector.value=section?group.key:''
  if(!selector.disabled&&next&&(next!==group||!section))onNavigate(next.items[0].key)
 }
 sectionControl.append(label,selector)
 nav.prepend(rail,sectionControl,tabs);root.replaceChildren(nav)
}
