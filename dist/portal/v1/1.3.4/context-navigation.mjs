/** Presentation only: the host supplies routes from its current authorized context. */
export function renderContextNavigation({root,label='',kind='',items=[],onNavigate}={}){
 if(!root?.ownerDocument)throw new TypeError('Falta el contenedor de navegación contextual.');
 const doc=root.ownerDocument,active=doc.activeElement,focused=root.contains(active)?active.getAttribute('data-context-tab'):null;
 const nav=doc.createElement('nav');nav.className='unara-context-tabs';nav.setAttribute('aria-label',label||'Secciones de trabajo');nav.setAttribute('data-context-kind',kind);
 for(const item of items){
  const b=doc.createElement('button');b.type='button';b.textContent=item.label;b.setAttribute('data-context-tab',item.key);
  b.disabled=item.enabled!==true||typeof onNavigate!=='function';b.setAttribute('title',item.hint||item.label);
  if(item.active)b.setAttribute('aria-current','page');
  b.addEventListener('click',()=>{if(!b.matches(':disabled'))onNavigate(item.key);});nav.append(b);
 }
 root.replaceChildren(nav);
 if(focused){const target=[...nav.querySelectorAll('button')].find(b=>b.getAttribute('data-context-tab')===focused);if(target&&!target.matches(':disabled'))target.focus();}
}
