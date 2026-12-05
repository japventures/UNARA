import {AMPLIFY_GROUPS} from './amplify-workspace.mjs';
const PATHS={
 project:'M3 7V4h7l2 3h9v13H3z',
 files:'M7 3h7l4 4v14H7z M14 3v5h5',
 communication:'M4 4h16v12H9l-5 4z',
 financial:'M6 3h12v18l-3-2-3 2-3-2-3 2z M9 8h6 M9 12h6',
 contacts:'M9 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8z M2 21v-2a7 7 0 0 1 14 0v2 M18 4a4 4 0 0 1 0 8 M18 15a6 6 0 0 1 4 6'
};
export function renderAmplifyNavigation({root,section='summary',busy=false,onNavigate}={}){
 if(!root?.ownerDocument)throw TypeError('Falta el menú de Amplify.');
 const doc=root.ownerDocument,nav=doc.createElement('nav');nav.className='am-context-nav';nav.setAttribute('aria-label','Secciones de Amplify');
 for(const group of AMPLIFY_GROUPS){
  const details=doc.createElement('details');details.className='am-context-group';details.dataset.amGroup=group.key;
  if(group.items.some(item=>item.key===section))details.classList.add('is-current');
  const summary=doc.createElement('summary');summary.className='am-context-trigger';
  const svg=doc.createElementNS('http://www.w3.org/2000/svg','svg'),path=doc.createElementNS(svg.namespaceURI,'path');svg.setAttribute('viewBox','0 0 24 24');svg.setAttribute('aria-hidden','true');svg.setAttribute('fill','none');svg.setAttribute('stroke','currentColor');svg.setAttribute('stroke-width','1.6');svg.setAttribute('stroke-linejoin','round');svg.setAttribute('stroke-linecap','round');path.setAttribute('d',PATHS[group.key]||PATHS.project);svg.append(path);
  const label=doc.createElement('span');label.textContent=group.label;const caret=doc.createElement('span');caret.className='am-context-caret';caret.setAttribute('aria-hidden','true');caret.textContent='⌄';summary.append(svg,label,caret);
  const list=doc.createElement('div');list.className='am-context-options';list.setAttribute('aria-label',group.label);
  for(const item of group.items){const button=doc.createElement('button');button.type='button';button.textContent=item.label;button.dataset.amSection=item.key;button.disabled=busy||typeof onNavigate!=='function';if(item.key===section)button.setAttribute('aria-current','page');button.addEventListener('click',()=>{if(button.disabled)return;details.open=false;onNavigate(item.key);});list.append(button);}
  details.append(summary,list);details.addEventListener('toggle',()=>{if(!details.open)return;for(const other of nav.children)if(other!==details)other.open=false;const viewport=doc.documentElement.clientWidth,box=details.getBoundingClientRect(),width=Math.min(248,Math.max(160,viewport-24));list.style.width=width+'px';list.style.left=Math.max(12-box.left,Math.min(0,viewport-12-width-box.left))+'px';});
  details.addEventListener('keydown',event=>{if(event.key==='Escape'&&details.open){event.preventDefault();details.open=false;summary.focus();}});
  details.addEventListener('focusout',event=>{if(event.relatedTarget&&!details.contains(event.relatedTarget))details.open=false;});
  summary.addEventListener('click',event=>{if(busy){event.preventDefault();return;}});
  nav.append(details);
 }
 root.replaceChildren(nav);
}
