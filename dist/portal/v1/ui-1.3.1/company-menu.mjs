/** Compact company picker and contextual menu. The host owns the persistent
 * UNARA rail, authorized context, route mounting, and workspace disposal.
 * Investor navigation remains a separate composition.
 */
export function mountCompanyMenu({root,navigation,onCompanySelect,onSectionSelect,onOpenClients,isClientsActive,showClients=false,clientsEnabled=true}={}){
 if(!root?.ownerDocument||!navigation?.getState||!navigation?.getMenu)throw new TypeError('Falta la navegación por empresa.');
 const doc=root.ownerDocument;let disposed=false;
 const el=(tag,text,attrs={})=>{const n=doc.createElement(tag);if(text!=null)n.textContent=text;for(const[k,v]of Object.entries(attrs))n.setAttribute(k,String(v));return n;};
 function render(){if(disposed)return;const active=doc.activeElement;let ancestor=active;while(ancestor&&ancestor!==root)ancestor=ancestor.parentNode;const restore=ancestor===root?(active.getAttribute?.('data-company-section')||active.getAttribute?.('data-company-shortcut')):null;const state=navigation.getState(),clientsActive=typeof isClientsActive==='function'&&isClientsActive()===true,panel=el('section',null,{class:'company-workspace-menu','aria-label':'Empresa y menú de trabajo'});
  root.replaceChildren(panel);
  if(state.status!=='ready'){panel.append(el('p','No hay empresas disponibles en este contexto.',{role:'status'}));return;}
  const shapes={
 clients:'M20 21v-2a7 7 0 0 0-14 0v2M13 4a4 4 0 1 1 0 8 4 4 0 0 1 0-8',home:'M3 11 12 3l9 8M5 10v11h5v-7h4v7h5V10',projects:'M3 3h7v7H3zM14 3h7v7h-7zM3 14h7v7H3zM14 14h7v7h-7z',overview:'M4 36V4h12v32M24 36V4h12v32M4 23h32',
 schedule:'M4 5h16v16H4zM4 10h16M8 3v4M16 3v4',tasks:'m5 12 4 4L19 6',
 documents:'M3 7h7l2 2h9v12H3zM3 7V4h7l2 3',daily_logs:'M5 3h14v18H5zM8 8h8M8 12h8M8 16h5',
 weekly_updates:'M4 20h16M6 16V10M12 16V6M18 16V3',budget:'M5 3h14v18H5zM8 7h8M8 12h2M14 12h2M8 16h2M14 16h2',
 change_orders:'M4 7h15l-4-4M20 17H5l4 4',invoices:'M6 3h12v18l-3-2-3 2-3-2-3 2zM9 8h6M9 12h6',
 draws:'M3 8h18L12 3zM5 11v7M12 11v7M19 11v7M3 21h18',reports:'M5 3h14v18H5zM8 17v-4M12 17V9M16 17V6'};
  shapes.progress=shapes.weekly_updates;shapes.engagements=shapes.daily_logs;shapes.insights=shapes.reports;
  const icon=key=>{const n=doc.createElementNS('http://www.w3.org/2000/svg','svg'),p=doc.createElementNS('http://www.w3.org/2000/svg','path');for(const[k,v]of Object.entries({viewBox:key==='overview'?'0 0 40 40':'0 0 24 24',width:20,height:20,fill:'none',stroke:'currentColor','stroke-width':key==='overview'?3:1.6,'stroke-linecap':key==='overview'?'butt':'round','stroke-linejoin':key==='overview'?'miter':'round','aria-hidden':true,focusable:'false'}))n.setAttribute(k,String(v));p.setAttribute('d',shapes[key]||shapes.reports);n.append(p);return n;};
  // Only show shortcuts for companies provided by the host's authorized context.
  const brands=[
   {key:'vision_accounts',caption:'VA',name:'Vision Accounts',src:'/logos/vision-accounts.png',box:'95 85 370 375',width:1201,height:601},
   {key:'legalkey',caption:'LK',name:'LegalKey',src:'/logos/legal-key.png',box:'-2 -2 46 56',width:169,height:52},
   {key:'northreach',caption:'NR',name:'Northreach',src:'/logos/northreach.png',box:'0 0 160 120',width:843,height:120},
   {key:'amplify',caption:'AM',name:'Amplify',src:'/logos/amplify.png',box:'0 0 320 300',width:956,height:300},
   {key:'smartketing',caption:'SM',name:'Smartketing',src:new URL('../1.3.2/smartketing.png',import.meta.url).href,box:'47 43 261 315',width:831,height:392},
   // The supplied UMBER asset is a wordmark, not a standalone isotype. Crop only the optional descriptor.
   {key:'umber',caption:'UM',name:'Umber',src:'/logos/umber.png',box:'53 3 606 155',width:712,height:220,wordmark:true}
  ];
  function shortcuts(){
   const group=el('div',null,{class:'unara-company-shortcuts',role:'group','aria-label':'Accesos directos a empresas'});
   for(const brand of brands){
    const allowed=state.companies.some(company=>company.key===brand.key);
    const b=el('button',null,{type:'button',class:'unara-company-shortcut'+(brand.wordmark?' unara-company-shortcut--wordmark':''),'data-company-shortcut':brand.key,'aria-label':brand.caption+' · '+brand.name,title:brand.name,'aria-pressed':state.companyKey===brand.key});
    b.disabled=!allowed;b.setAttribute('aria-disabled',String(!allowed));if(!allowed)b.title=brand.name+' · Sin acceso';
    const mark=el('span',null,{class:'unara-shortcut-mark unara-shortcut-mark--'+brand.key,'aria-hidden':'true'});
    const svg=doc.createElementNS('http://www.w3.org/2000/svg','svg'),image=doc.createElementNS('http://www.w3.org/2000/svg','image');
    svg.setAttribute('viewBox',brand.box);svg.setAttribute('width',brand.wordmark?'46':'24');svg.setAttribute('height','24');svg.setAttribute('aria-hidden','true');svg.setAttribute('focusable','false');
    image.setAttribute('href',brand.src);image.setAttribute('width',String(brand.width));image.setAttribute('height',String(brand.height));
    // A subtle weight reduction; selected artwork stays white on the green tile.
    const ns='http://www.w3.org/2000/svg',defs=doc.createElementNS(ns,'defs'),filter=doc.createElementNS(ns,'filter'),id='unara-company-refined-'+brand.key;
    filter.setAttribute('id',id);filter.setAttribute('primitiveUnits','userSpaceOnUse');filter.setAttribute('color-interpolation-filters','sRGB');
    let alphaSource='SourceAlpha';
    if(brand.key==='northreach'){
     // Remove pale opaque background pixels before shaping the original alpha.
     const key=doc.createElementNS(ns,'feColorMatrix');key.setAttribute('type','matrix');key.setAttribute('values','0 0 0 0 1 0 0 0 0 1 0 0 0 0 1 -0.2126 -0.7152 -0.0722 0 1');key.setAttribute('result','ink');filter.append(key);
     const transfer=doc.createElementNS(ns,'feComponentTransfer'),alpha=doc.createElementNS(ns,'feFuncA');
     transfer.setAttribute('in','ink');transfer.setAttribute('result','white-ink');alpha.setAttribute('type','table');alpha.setAttribute('tableValues','0 0 1 1 1 1 1 1 1 1 1');transfer.append(alpha);filter.append(transfer);
     const source=doc.createElementNS(ns,'feComposite');source.setAttribute('in','white-ink');source.setAttribute('in2','SourceAlpha');source.setAttribute('operator','in');source.setAttribute('result','source-ink');filter.append(source);alphaSource='source-ink';
    }
    const [x,y,width,height]=brand.box.split(' ').map(Number),radius=Math.max(width,height)/20*(brand.key==='amplify'?0.15:0.18);
    // Keep the wordmark's original strokes for legibility at rail scale; the existing isotypes retain their refined weight.
    let finalAlpha=alphaSource;
    if(!brand.wordmark){const thin=doc.createElementNS(ns,'feMorphology');thin.setAttribute('in',alphaSource);thin.setAttribute('operator','erode');thin.setAttribute('radius',radius.toFixed(3));thin.setAttribute('result','fine-alpha');filter.append(thin);finalAlpha='fine-alpha';}
    const tone=doc.createElementNS(ns,'feFlood');tone.setAttribute('flood-color',!allowed?'#aab5b8':state.companyKey===brand.key?'#fff':'#53565a');tone.setAttribute('result','tone');filter.append(tone);
    const finish=doc.createElementNS(ns,'feComposite');finish.setAttribute('in','tone');finish.setAttribute('in2',finalAlpha);finish.setAttribute('operator','in');filter.append(finish);
    const clip=doc.createElementNS(ns,'clipPath'),rect=doc.createElementNS(ns,'rect'),clipId='unara-company-crop-'+brand.key;clip.setAttribute('id',clipId);clip.setAttribute('clipPathUnits','userSpaceOnUse');
    for(const [name,value]of Object.entries({x,y,width,height}))rect.setAttribute(name,String(value));clip.append(rect);
    defs.append(filter,clip);svg.append(defs);image.setAttribute('filter','url(#'+id+')');image.setAttribute('clip-path','url(#'+clipId+')');
    svg.append(image);mark.append(svg);b.append(mark);
    b.addEventListener('click',()=>{
     if(b.disabled||!allowed)return;
     // When supplied, the host owns gating and context changes, including the current brand's Home.
     if(typeof onCompanySelect==='function'){onCompanySelect(brand.key);return;}
     if(state.companyKey===brand.key)navigation.openSection('home');else navigation.selectCompany(brand.key);
    });group.append(b);
   }
   return group;
  }
  const nav=el('nav',null,{'aria-label':'Secciones de la empresa'});let group=null;
  for(const item of navigation.getRailMenu().filter(item=>['home','projects','overview','documents'].includes(item.key))){
   if(item.group!==group){group=item.group;nav.append(el('h2',group));}
   const captions={schedule:'Gantt',daily_logs:'Bitácora',weekly_updates:'Avances',documents:'Archivos',budget:'Presup.',change_orders:'Cambios',draws:'Draws',progress:'Avance'};
   const globalHome=item.key==='home'&&state.companies.some(company=>company.key==='portfolio');
   const caption=captions[item.key]||item.label,accessible=globalHome?'Home · Todas las empresas':item.label.toLocaleLowerCase('es').includes(caption.toLocaleLowerCase('es'))?item.label:caption+' · '+item.label;
   const b=el('button',null,{type:'button','data-company-section':item.key,'aria-label':accessible,title:globalHome?'Home · Todas las empresas':item.label});b.append(icon(item.key),el('span',caption));b.disabled=!item.enabled;
   if(!clientsActive&&item.selected&&(state.companyKey==='portfolio'||(typeof onSectionSelect==='function'&&['overview','documents'].includes(item.key))))b.setAttribute('aria-current','page');
   if(!item.enabled){b.setAttribute('title',item.label+' · '+(item.key==='insights'?'Próximamente':'Conexión pendiente'));b.setAttribute('aria-disabled','true');}
   b.addEventListener('click',()=>{
    if(b.disabled||!item.enabled)return;
    // The host callback owns every route and context decision, with no menu-side reset.
    if(typeof onSectionSelect==='function'){onSectionSelect(item.key);return;}
    // Fallback for hosts without the new callback: rail sections are global.
    if(state.companyKey!=='portfolio'&&state.companies.some(company=>company.key==='portfolio'))navigation.selectCompany('portfolio');
    navigation.openSection(item.key);
   });if(item.key==='home')b.hidden=true;nav.append(b);
   if(item.key==='projects'&&(showClients||typeof onOpenClients==='function')){
    const clientButton=el('button',null,{type:'button','data-company-section':'clients','aria-label':'Clientes',title:'Clientes'});
    clientButton.disabled=clientsEnabled!==true||typeof onOpenClients!=='function';if(clientButton.disabled)clientButton.title='Clientes no está habilitado para este acceso';clientButton.append(icon('clients'),el('span','Clientes'));if(clientsActive)clientButton.setAttribute('aria-current','page');
    clientButton.addEventListener('click',()=>{if(!clientButton.disabled)onOpenClients();});nav.append(clientButton);
   }
   if(item.key==='overview')nav.append(shortcuts());
  }
  shapes.chat='M3 4h18v13H9l-6 4zM7 9h10M7 13h6';
  const chat=el('button',null,{type:'button','aria-haspopup':'dialog','aria-label':'Chat','data-company-section':'chat'});
  chat.append(icon('chat'),el('span','Chat'));nav.append(chat);
  chat.addEventListener('click',()=>{
   if(disposed||!chat.isConnected||chat.matches(':disabled'))return;
   const dialog=el('dialog',null,{class:'am14-message','aria-label':'Chat'});
   const close=el('button','Cerrar',{type:'button'});
   dialog.append(el('h2','Chat'),el('p','Chat no está habilitado por ahora.'),close);
   if(panel.querySelector('dialog.am14-message'))return;
   const dismiss=()=>{dialog.remove();if(chat.isConnected)chat.focus();};
   panel.append(dialog);
   if(typeof dialog.showModal==='function'){
    dialog.onclose=dismiss;
    close.onclick=()=>dialog.close();
    dialog.showModal();
   }else{
    dialog.setAttribute('open','');
    dialog.setAttribute('role','dialog');
    close.onclick=dismiss;
    dialog.onkeydown=e=>{if(e.key==='Escape'){e.preventDefault();dismiss();}};
   }
   close.focus();
  });
  panel.append(nav);
  if(restore){const target=[...nav.querySelectorAll('button')].find(b=>(b.getAttribute('data-company-section')||b.getAttribute('data-company-shortcut'))===restore);if(target&&!target.disabled)target.focus?.();}
 }
 const unsubscribe=navigation.subscribe(render);render();
 return Object.freeze({refresh:render,dispose(){if(disposed)return;disposed=true;unsubscribe();root.replaceChildren();}});
}
