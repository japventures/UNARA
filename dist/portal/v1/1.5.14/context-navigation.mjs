/** Presentation only: the host supplies routes from its current authorized context. */
export function renderContextNavigation({root,label='',kind='',items=[],onNavigate}={}){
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
 root.replaceChildren(nav);
 if(focused){const target=[...nav.querySelectorAll('button')].find(b=>b.getAttribute('data-context-tab')===focused);if(target&&!target.matches(':disabled'))target.focus();}
}
