// Settings presentation only. Account/session/permissions remain with the host.
const SVG='http://www.w3.org/2000/svg';
const ICONS={
 company:['M3 21h18','M5 21V5h10v16','M15 9h4v12','M8 8h4M8 12h4M8 16h4'],
 access:['M12 22s7-3 7-10V5l-7-3-7 3v7c0 7 7 10 7 10Z','m9 12 2 2 4-4'],
 account:['M4 5h16v14H4z','M4 9h16','M8 13h4M8 16h7'],
 billing:['M3 6h18v12H3z','M3 10h18','M7 14h5'],
 brand:['M4 16 16 4l4 4L8 20H4v-4Z','m13 7 4 4'],
 fields:['M4 5h16v14H4z','M7 9h10M7 13h5M7 16h8'],
 documents:['M6 3h8l4 4v14H6z','M14 3v5h4','M9 12h6M9 16h6'],
 experiments:['M9 3h6','M10 3v7L5 20h14L14 10V3','M8 15h8'],
 security:['M6 10h12v11H6z','M9 10V7a3 3 0 0 1 6 0v3','M12 14v3'],
 tags:['M3 4h8l10 10-7 7L3 10V4Z','M7 8h.01'],
 teams:['M16 16a4 4 0 0 1 4 4','M14 5a3 3 0 0 1 0 6','M3 20v-1a5 5 0 0 1 5-5h3a5 5 0 0 1 5 5v1','M9.5 4a4 4 0 1 0 0 8 4 4 0 1 0 0-8Z'],
 tasks:['M8 4h12M8 10h12M8 16h12','m3 4 1 1 2-2m-3 7 1 1 2-2m-3 7 1 1 2-2'],
 profile:['M4 21v-2a5 5 0 0 1 5-5h6a5 5 0 0 1 5 5v2','M12 3a4 4 0 1 0 0 8 4 4 0 1 0 0-8Z'],
 api:['m8 6-6 6 6 6M16 6l6 6-6 6M14 3l-4 18'],
 calendar:['M4 6h16v15H4z','M8 3v6m8-6v6M4 11h16','M8 15h2m4 0h2'],
 integrations:['M7 7h10v6l-5 5-5-5zM9 3v4m6-4v4M12 18v3'],
 notifications:['M5 18h14l-2-3V9a5 5 0 0 0-10 0v6l-2 3Z','M10 21h4']
};
const ADMIN=Object.freeze([
 ['company','Empresa'],['access','Acceso y permisos'],['account','Administración de cuenta'],
 ['billing','Configuración de Billing'],['brand','Marca'],['fields','Campos personalizados'],
 ['documents','Documentos'],['experiments','Funciones experimentales'],['security','Seguridad'],
 ['tags','Etiquetas'],['teams','Equipos'],['tasks','Tareas']
]);
const PERSONAL=Object.freeze([
 ['profile','Perfil'],['api','API'],['calendar','Correo y calendario'],
 ['integrations','Integraciones'],['notifications','Notificaciones']
]);
function icon(document,key){
 const svg=document.createElementNS(SVG,'svg');
 for(const [name,value]of Object.entries({viewBox:'0 0 24 24',fill:'none',stroke:'currentColor','stroke-width':'1.6','stroke-linecap':'round','stroke-linejoin':'round','aria-hidden':'true',focusable:'false',class:'unara-settings-icon'}))svg.setAttribute(name,value);
 for(const d of ICONS[key]||[]){const path=document.createElementNS(SVG,'path');path.setAttribute('d',d);svg.append(path);}
 return svg;
}

/** Layout and section navigation only. The returned slot receives the existing
 * authorized profile/company/security renderer. Disabled items are not actions.
 */
export function renderSettingsWorkspace({root,selected='profile',canManageCompany=false,busy=false,onNavigate}={}){
 if(!root?.ownerDocument?.createElement||typeof root.replaceChildren!=='function')throw new TypeError('Falta el contenedor de Settings.');
 const document=root.ownerDocument;
 const allowed=key=>key==='profile'||key==='security'||(key==='company'&&canManageCompany===true);
 const current=allowed(selected)?selected:'profile';
 const oldFocus=document.activeElement;
 const restoreKey=oldFocus&&root.contains(oldFocus)?oldFocus.getAttribute('data-settings-nav'):null;
 const el=(tag,text,props={})=>{const node=document.createElement(tag);if(text!=null)node.textContent=text;for(const [k,v]of Object.entries(props))node.setAttribute(k,String(v));return node;};
 // Keep the existing content subtree mounted during async profile rerenders.
 // Its renderer owns input focus/selection; this wrapper owns only nav focus.
 const existing=root.firstElementChild;
 const existingChildren=existing?.classList.contains('unara-settings-workspace')?[...existing.children]:[];
 const existingSlot=existingChildren.find(node=>node.classList.contains('unara-settings-slot'));
 const existingNav=existingChildren.find(node=>node.classList.contains('unara-settings-sidebar'));
 const reuse=Boolean(existingSlot&&existingNav);
 const workspace=reuse?existing:el('div',null,{class:'unara-settings-workspace'});
 const nav=el('nav',null,{class:'unara-settings-sidebar','aria-label':'Secciones de configuración'});
 const navButtons=new Map();
 function group(title,rows){
  const section=el('section',null,{class:'unara-settings-sidebar-group'});
  const list=el('ul',null,{'aria-label':title,class:'unara-settings-nav-list'});
  section.append(el('h2',title,{class:'unara-settings-group-label'}),list);
  for(const [key,label]of rows){
   const available=allowed(key),active=key===current;
   const button=el('button',null,{type:'button',class:'unara-settings-nav-button','data-settings-nav':key,'aria-label':available?label:label+' · Conexión pendiente'});
   button.disabled=!available||busy||typeof onNavigate!=='function';
   if(active&&available)button.setAttribute('aria-current','page');
   if(!available){button.title='Conexión pendiente';button.setAttribute('data-pending','true');}
   button.append(icon(document,key),el('span',label,{class:'unara-settings-nav-label'}));
   if(!available)button.append(el('small','Pendiente',{class:'unara-settings-nav-pending','aria-hidden':'true'}));
   if(available)button.addEventListener('click',()=>{if(!button.disabled&&!busy&&allowed(key)&&key!==current&&typeof onNavigate==='function')onNavigate(key);});
   navButtons.set(key,button);
   const item=el('li',null);item.append(button);list.append(item);
  }
  nav.append(section);
 }
 if(canManageCompany===true)group('Administración',ADMIN);
 group('Personal',canManageCompany===true?PERSONAL:[PERSONAL[0],['security','Seguridad'],...PERSONAL.slice(1)]);
 const slot=reuse?existingSlot:el('div',null,{class:'unara-settings-slot'});
 if(reuse)existingNav.replaceWith(nav);
 else{workspace.append(nav,slot);root.replaceChildren(workspace);}
 if(restoreKey){const button=navButtons.get(restoreKey);if(button&&!button.disabled)button.focus();}
 return slot;
}
