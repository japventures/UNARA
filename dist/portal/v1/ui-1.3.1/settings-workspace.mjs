// Settings presentation only. Account/session/permissions remain with the host.
const SVG='http://www.w3.org/2000/svg';
const ICONS={
 accessrefresh:['M20 7v5h-5M4 17v-5h5','M6.1 7a7 7 0 0 1 11.5-1L20 9M4 15l2.4 3A7 7 0 0 0 18 17'],
 company:['M3 21h18','M5 21V5h10v16','M15 9h4v12','M8 8h4M8 12h4M8 16h4'],
 teams:['M16 16a4 4 0 0 1 4 4','M14 5a3 3 0 0 1 0 6','M3 20v-1a5 5 0 0 1 5-5h3a5 5 0 0 1 5 5v1','M9.5 4a4 4 0 1 0 0 8 4 4 0 1 0 0-8Z'],
 catalog:['M5 3h14v18H5z','M3 6v15','M8 7h8M8 11h8M8 15h5'],
 documents:['M6 3h8l4 4v14H6z','M14 3v5h4','M9 12h6M9 16h6'],
 profile:['M4 21v-2a5 5 0 0 1 5-5h6a5 5 0 0 1 5 5v2','M12 3a4 4 0 1 0 0 8 4 4 0 1 0 0-8Z'],
 security:['M6 10h12v11H6z','M9 10V7a3 3 0 0 1 6 0v3','M12 14v3'],
 calendar:['M4 6h16v15H4z','M8 3v6m8-6v6M4 11h16','M8 15h2m4 0h2'],
 integrations:['M7 7h10v6l-5 5-5-5zM9 3v4m6-4v4M12 18v3'],
 activity:['M3 12h5l3-7 3 14 3-7h4'],
 notifications:['M5 18h14l-2-3V9a5 5 0 0 0-10 0v6l-2 3Z','M10 21h4']
};
const ADMIN=Object.freeze([
 ['company','Administración de empresas'],['teams','Equipo'],['catalog','Catálogo de servicios'],['documents','Documentos']
]);
const PERSONAL=Object.freeze([
 ['profile','Perfil'],['security','Seguridad'],['accessrefresh','Actualizar acceso'],['calendar','Correo y calendario'],
 ['integrations','Integraciones']
]);
const ADMIN_KEYS=new Set(ADMIN.map(([key])=>key));
const PERSONAL_KEYS=new Set(PERSONAL.filter(([key])=>key!=='calendar').map(([key])=>key));
function icon(document,key){
 const svg=document.createElementNS(SVG,'svg');
 for(const[name,value]of Object.entries({viewBox:'0 0 24 24',fill:'none',stroke:'currentColor','stroke-width':'1.6','stroke-linecap':'round','stroke-linejoin':'round','aria-hidden':'true',focusable:'false',class:'unara-settings-icon'}))svg.setAttribute(name,value);
 for(const d of ICONS[key]||[]){const path=document.createElementNS(SVG,'path');path.setAttribute('d',d);svg.append(path);}
 return svg;
}

/** Layout and section navigation only. The host decides authenticated access and
 * renders the chosen content. Integration setup has its own hub; calendar and notifications remain deferred.
 */
export function renderSettingsWorkspace({root,selected='profile',canManageCompany=false,busy=false,onNavigate,onFeed,availableSections=null}={}){
 if(!root?.ownerDocument?.createElement||typeof root.replaceChildren!=='function')throw new TypeError('Falta el contenedor de Settings.');
 const document=root.ownerDocument,allowed=key=>Array.isArray(availableSections)?availableSections.includes(key):PERSONAL_KEYS.has(key)||(canManageCompany===true&&ADMIN_KEYS.has(key)),current=allowed(selected)?selected:Array.isArray(availableSections)?availableSections[0]||'security':'profile';
 const oldFocus=document.activeElement,restoreKey=oldFocus&&root.contains(oldFocus)?oldFocus.getAttribute('data-settings-nav'):null;
 const el=(tag,text,props={})=>{const node=document.createElement(tag);if(text!=null)node.textContent=text;for(const[k,v]of Object.entries(props))node.setAttribute(k,String(v));return node;};
 // Keep the existing content subtree mounted during async profile rerenders.
 // Its renderer owns input focus/selection; this wrapper owns only nav focus.
 const existing=root.firstElementChild,existingChildren=existing?.classList.contains('unara-settings-workspace')?[...existing.children]:[],existingSlot=existingChildren.find(node=>node.classList.contains('unara-settings-slot')),existingNav=existingChildren.find(node=>node.classList.contains('unara-settings-sidebar')),reuse=Boolean(existingSlot&&existingNav),hadNavFocus=Boolean(restoreKey||(oldFocus&&oldFocus===existingNav));
 const workspace=reuse?existing:el('div',null,{class:'unara-settings-workspace'}),nav=el('nav',null,{class:'unara-settings-sidebar','aria-label':'Secciones de configuración',tabindex:'-1'}),navButtons=new Map();
 function group(title,entries){
  const section=el('section',null,{class:'unara-settings-sidebar-group'}),list=el('ul',null,{'aria-label':title,class:'unara-settings-nav-list'});
  section.append(el('h2',title,{class:'unara-settings-group-label'}),list);
  for(const[key,label]of entries){
   const feed=key==='notifications'||key==='activity';
   const available=feed?typeof onFeed==='function':allowed(key),active=key===current,button=el('button',null,{type:'button',class:'unara-settings-nav-button','data-settings-nav':key,'aria-label':available?label:label+' · Sin acceso'});
   button.disabled=!available||busy||typeof onNavigate!=='function';
   if(active&&available)button.setAttribute('aria-current','page');
   if(!available){button.title='Sin acceso a esta sección';button.setAttribute('data-pending','true');}
   button.append(icon(document,key),el('span',label,{class:'unara-settings-nav-label'}));
   if(!available)button.append(el('small','Sin acceso',{class:'unara-settings-nav-pending','aria-hidden':'true'}));
   if(feed){
    button.setAttribute('aria-haspopup','dialog');
    button.addEventListener('click',()=>{if(!busy&&!button.disabled)onFeed(key==='activity',button);});
   }else if(available)button.addEventListener('click',()=>{if(!button.disabled&&!busy&&allowed(key)&&key!==current&&typeof onNavigate==='function')onNavigate(key);});
   navButtons.set(key,button);const item=el('li',null);item.append(button);list.append(item);
  }
  nav.append(section);
 }
 group('Administración',ADMIN);
 group('Personal',PERSONAL);
 if(typeof onFeed==='function')group('Seguimiento',[['notifications','Notificaciones'],['activity','Registro de actividad']]);
 const slot=reuse?existingSlot:el('div',null,{class:'unara-settings-slot'});
 if(reuse)existingNav.replaceWith(nav);
 else{workspace.append(nav,slot);root.replaceChildren(workspace);}
 if(hadNavFocus){const target=navButtons.get(restoreKey)||navButtons.get(current);if(target&&!target.disabled)target.focus();else nav.focus();}
 return slot;
}
