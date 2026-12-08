/** Presentation only: current authorized routes are supplied by the host. */
export function renderContextNavigation({root,label='',kind='',items=[],onNavigate,date=null}={}){
 if(!root?.ownerDocument)throw new TypeError('Falta el contenedor de navegación contextual.');
 const doc=root.ownerDocument,active=doc.activeElement,focused=root.contains(active)?active.getAttribute('data-context-tab'):null;
 const nav=doc.createElement('nav');nav.className='unara-context-tabs';nav.setAttribute('aria-label',label||'Secciones de trabajo');nav.setAttribute('data-context-kind',kind);
 for(const item of items){
  const b=doc.createElement('button');b.type='button';b.textContent=item.label;b.setAttribute('data-context-tab',item.key);
  if(kind==='project'||kind==='files'){const ns='http://www.w3.org/2000/svg',icon=doc.createElementNS(ns,'svg'),path=doc.createElementNS(ns,'path');icon.setAttribute('viewBox','0 0 24 24');icon.setAttribute('aria-hidden','true');icon.setAttribute('fill','none');icon.setAttribute('stroke','currentColor');icon.setAttribute('stroke-width','1.6');path.setAttribute('d','M3 7V4h7l2 3h9v13H3z');icon.append(path);b.prepend(icon);}
  b.disabled=item.enabled!==true||typeof onNavigate!=='function';b.setAttribute('title',item.hint||item.label);
  if(item.active)b.setAttribute('aria-current','page');
  b.addEventListener('click',()=>{if(!b.matches(':disabled'))onNavigate(item.key);});nav.append(b);
 }
 const valid=typeof date==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(date)&&Number.isFinite(Date.parse(date+'T12:00:00Z'))&&new Date(date+'T12:00:00Z').toISOString().slice(0,10)===date;
 if(valid){
  const wrapper=doc.createElement('div');wrapper.className='unara-context-navigation';
  const value=new Date(date+'T12:00:00Z'),full=new Intl.DateTimeFormat('es-MX',{weekday:'long',day:'numeric',month:'long',year:'numeric',timeZone:'UTC'}).format(value),short=new Intl.DateTimeFormat('es-MX',{day:'numeric',month:'short',year:'numeric',timeZone:'UTC'}).format(value),time=doc.createElement('time');time.className='unara-context-date';time.dateTime=date;time.setAttribute('aria-label',full);time.title=full;
  for(const[cls,text]of [['unara-context-date-full',full],['unara-context-date-short',short]]){const span=doc.createElement('span');span.className=cls;span.textContent=text;span.setAttribute('aria-hidden','true');time.append(span);}wrapper.append(nav,time);root.replaceChildren(wrapper);
 }else root.replaceChildren(nav);
 if(focused){const target=[...nav.querySelectorAll('button')].find(b=>b.getAttribute('data-context-tab')===focused);if(target&&!target.matches(':disabled'))target.focus();}
}
