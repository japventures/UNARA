import {AMPLIFY_GROUPS} from './amplify-workspace.mjs?v=1.3.11.6';

export function renderAmplifyNavigation({root,section='summary',busy=false,onNavigate}={}){
 if(!root?.ownerDocument)throw TypeError('Falta el menú de Amplify.');
 const doc=root.ownerDocument,nav=doc.createElement('nav');
 nav.className='am-context-nav';nav.setAttribute('aria-label','Secciones de Amplify');
 const disabled=busy||typeof onNavigate!=='function';
 function sectionButton(item,close){
  const button=doc.createElement('button');button.type='button';button.textContent=item.label;
  button.dataset.amSection=item.key;button.disabled=disabled;
  if(item.key===section)button.setAttribute('aria-current','page');
  button.addEventListener('click',()=>{if(button.disabled)return;close?.();onNavigate(item.key);});
  return button;
 }
 for(const group of AMPLIFY_GROUPS){
  if(group.items.length===1&&group.label===group.items[0].label){
   const button=sectionButton(group.items[0]);button.className='am-context-trigger am-context-link';nav.append(button);continue;
  }
  const details=doc.createElement('details');details.className='am-context-group';details.dataset.amGroup=group.key;
  if(group.items.some(item=>item.key===section))details.classList.add('is-current');
  const summary=doc.createElement('summary');summary.className='am-context-trigger';
  summary.setAttribute('aria-disabled',String(disabled));
  const label=doc.createElement('span');label.textContent=group.label;
  const caret=doc.createElement('span');caret.className='am-context-caret';caret.setAttribute('aria-hidden','true');caret.textContent='⌄';
  summary.append(label,caret);
  const list=doc.createElement('div');list.className='am-context-options';list.setAttribute('aria-label',group.label);
  for(const item of group.items)list.append(sectionButton(item,()=>{details.open=false;}));
  details.append(summary,list);
  details.addEventListener('toggle',()=>{
   if(!details.open)return;
   const viewport=doc.documentElement.clientWidth,box=details.getBoundingClientRect(),width=Math.min(220,Math.max(160,viewport-24));
   list.style.width=width+'px';list.style.left=Math.max(12-box.left,Math.min(0,viewport-12-width-box.left))+'px';
  });
  details.addEventListener('keydown',event=>{if(event.key==='Escape'&&details.open){event.preventDefault();details.open=false;summary.focus();}});
  details.addEventListener('focusout',event=>{if(event.relatedTarget&&!details.contains(event.relatedTarget))details.open=false;});
  summary.addEventListener('click',event=>{if(disabled)event.preventDefault();});
  nav.append(details);
 }
 root.replaceChildren(nav);
}
