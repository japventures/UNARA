// Presentation-only integration navigation. The host owns connection state and real controllers.
// Rendering does not read APIs, start OAuth, capture credentials or change provider settings.
const object=value=>value!==null&&typeof value==='object'&&!Array.isArray(value);
const text=value=>typeof value==='string'&&!/[\u0000-\u001f\u007f]/.test(value)?value.trim():'';
const PROVIDERS=Object.freeze({
 gmail:{label:'Gmail',mark:'G',description:'Revisa cómo autorizar el uso de Gmail en UNARA.'},
 drive:{label:'Google Drive',mark:'D',description:'Vincula archivos específicos de tu Google Drive.'},
 mercury:{label:'Mercury',mark:'M',description:'Revisa la conexión y la cuenta de cada empresa.'},
 openai:{label:'OpenAI API (GPT)',mark:'AI',description:'Revisa la configuración de API dedicada a UNARA.'}
});
const GOOGLE_OAUTH='https://developers.google.com/identity/protocols/oauth2/web-server';
const GOOGLE_DRIVE='https://developers.google.com/workspace/drive/api/guides/api-specific-auth';
const OPENAI_QUICKSTART='https://developers.openai.com/api/docs/quickstart';
const OPENAI_KEY_SAFETY='https://help.openai.com/en/articles/5112595-best-practices-for-api-key-safety';
export function renderIntegrationsHub({
 document,view={},userEmail='',canManageCompany=false,companies=[],busy=false,detailNode=null,
 onSelectProvider,onSelectCompany,onBack,onClose
}={}){
 if(!document?.createElement)throw new TypeError('Falta el documento de Integraciones.');
 const el=(tag,props={},...children)=>{
  const node=document.createElement(tag);
  for(const[key,value]of Object.entries(props)){
   if(key==='text')node.textContent=value;
   else if(key==='class')node.className=value;
   else if(key==='disabled')node.disabled=value===true;
   else if(value!==undefined&&value!==null)node.setAttribute(key,String(value));
  }
  for(const child of children.flat())if(child!=null)node.append(typeof child==='string'?document.createTextNode(child):child);
  return node;
 };
 const state=object(view)?view:{},requested=text(state.provider);
 const allowed=['gmail','drive',...(canManageCompany===true?['mercury','openai']:[])];
 const provider=allowed.includes(requested)?requested:null,definition=provider?PROVIDERS[provider]:null;
 const unique=new Set(),companyRows=(Array.isArray(companies)?companies:[]).filter(row=>{
  if(!object(row))return false;
  const key=text(row.key)||text(row.firm_key),label=text(row.label);
  if(!key||!label||unique.has(key))return false;unique.add(key);return true;
 }).map(row=>({key:text(row.key)||text(row.firm_key),label:text(row.label)}));
 const selectedCompany=companyRows.find(row=>row.key===state.firmKey)||null;
 const button=(label,key,callback)=>{
  const node=el('button',{type:'button',class:'sp-secondary',text:label,disabled:busy||typeof callback!=='function','data-settings-action':key});
  node.addEventListener('click',()=>{if(!node.disabled&&typeof callback==='function')callback();});return node;
 };
 const external=(label,href)=>el('a',{href,target:'_blank',rel:'noopener noreferrer',referrerpolicy:'no-referrer',text:label});
 const root=el('section',{class:'unara-settings-panel ih-hub','aria-label':'Integraciones','aria-busy':String(busy)});
 const header=el('div',{class:'ih-heading'},el('div',{},el('h1',{text:'Integraciones'}),el('p',{class:'sp-help',text:definition?'Revisa la configuración de '+definition.label+'.':'Elige una integración para revisar su configuración.'})));
 if(typeof onClose==='function')header.append(button('Volver al portal','integrations-close',onClose));root.append(header);
 function providerCard(key){
  const item=PROVIDERS[key],card=el('article',{class:'sp-card ih-provider-card','aria-label':item.label});
  card.append(el('div',{class:'ih-provider-heading'},el('span',{class:'ih-provider-mark','aria-hidden':'true',text:item.mark}),el('h3',{text:item.label})),el('span',{class:'sp-badge',text:key==='mercury'?'Configuración por empresa':'Configuración pendiente'}),el('p',{class:'sp-help',text:item.description}));
  card.append(button('Ver configuración','integrations-select-provider-'+key,typeof onSelectProvider==='function'?()=>onSelectProvider(key):null));return card;
 }
 if(!provider){
  const personal=el('section',{class:'ih-section','aria-label':'Mis conexiones'},el('div',{class:'ih-section-heading'},el('h2',{text:'Mis conexiones'}),text(userEmail)?el('p',{class:'sp-help',text:'Usuario de UNARA: '+text(userEmail)}):null),el('div',{class:'ih-provider-grid'},providerCard('gmail'),providerCard('drive')));
  root.append(personal);
  if(canManageCompany===true)root.append(el('section',{class:'ih-section','aria-label':'Conexiones de empresa'},el('div',{class:'ih-section-heading'},el('h2',{text:'Conexiones de empresa'}),el('p',{class:'sp-help',text:'Configuración disponible para Admin.'})),el('div',{class:'ih-provider-grid'},providerCard('mercury'),providerCard('openai'))));
  return root;
 }
 root.append(el('div',{class:'ih-detail-toolbar'},button('Todas las integraciones','integrations-back',onBack)));
 const detail=el('section',{class:'sp-card ih-detail','aria-label':definition.label});
 detail.append(el('div',{class:'ih-provider-heading'},el('span',{class:'ih-provider-mark','aria-hidden':'true',text:definition.mark}),el('h2',{text:definition.label})));
 if(provider==='gmail'||provider==='drive'){
  detail.append(el('p',{class:'sp-status',role:'status',text:'Configuración de Google pendiente'}));
  if(text(userEmail))detail.append(el('p',{class:'sp-help',text:'Usuario de UNARA: '+text(userEmail)}));
  detail.append(el('p',{class:'ih-detail-copy',text:provider==='gmail'
   ?'Autoriza la cuenta de Google que usarás en UNARA; permisos de lectura/envío se definirán según funciones, sin acceso automático al buzón.'
   :'Selecciona archivos específicos para vincularlos; no importa tu Drive automáticamente.'}));
  detail.append(el('p',{class:'sp-help',text:'La autorización segura de Google todavía no está habilitada en el portal. Se configurará mediante el flujo oficial de Google antes de poder usar esta conexión.'}));
  const docs=el('div',{class:'ih-doc-links'},external('Autorización oficial de Google',GOOGLE_OAUTH));
  if(provider==='drive')docs.append(external('Permisos de Google Drive',GOOGLE_DRIVE));detail.append(docs);
 }else if(provider==='openai'){
  detail.append(el('p',{class:'sp-status',role:'status',text:'Configuración de API pendiente'}),
   el('p',{class:'ih-detail-copy',text:'Se utilizará un proyecto de API dedicado a UNARA y una credencial guardada en el servidor.'}),
   el('p',{class:'sp-help',text:'La cuenta o suscripción de ChatGPT no configura la API. La credencial se configurará en el servidor; no se captura en el navegador ni se comparte por chat.'}),
   el('p',{class:'sp-help',text:'La configuración de esta integración todavía no está habilitada en el portal.'}),
   el('div',{class:'ih-doc-links'},external('Guía oficial de la API de OpenAI',OPENAI_QUICKSTART),external('Seguridad de claves de API',OPENAI_KEY_SAFETY)));
 }else if(provider==='mercury'){
  detail.append(el('p',{class:'sp-help',text:'Selecciona la empresa cuya conexión de Mercury quieres revisar.'}));
  const select=el('select',{'aria-label':'Empresa de Mercury',disabled:busy||typeof onSelectCompany!=='function','data-settings-field':'integrations-company'});
  select.append(el('option',{value:'',text:'Selecciona una empresa'}),...companyRows.map(row=>el('option',{value:row.key,text:row.label})));select.value=selectedCompany?.key||'';
  select.addEventListener('change',()=>{
   if(select.disabled||typeof onSelectCompany!=='function')return;
   const selected=companyRows.find(row=>row.key===select.value);onSelectCompany(selected?.key||null);
  });
  detail.append(el('label',{class:'sp-field ih-company-field'},el('span',{text:'Empresa'}),select));
  if(!companyRows.length)detail.append(el('p',{class:'sp-help',text:'No hay empresas disponibles para esta cuenta.'}));
  else if(!selectedCompany)detail.append(el('p',{class:'ih-selection-empty',text:'Elige una empresa para ver su configuración de Mercury.'}));
  else if(!['vision_accounts','northreach'].includes(selectedCompany.key))detail.append(el('p',{class:'sp-status',role:'status',text:'Mercury aún no está habilitado para esta empresa.'}));
  else if(detailNode?.nodeType)detail.append(el('div',{class:'ih-mercury-slot'},detailNode));
  else detail.append(el('p',{class:'sp-help',text:'La configuración de Mercury aún no está disponible para esta selección.'}));
 }
 root.append(detail);return root;
}
