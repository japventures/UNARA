import {createCompanyFolderMark} from '../1.5.14/company-folder-marks.mjs';

/** Settings-only presentation. The host supplies authorized firms, remembers
 * the selected folder and owns every navigation decision. */
export function renderSettingsCompanyFolders({document,companies=[],selectedKey=null,busy=false,onSelect}={}){
 if(!document?.createElement)throw new TypeError('Falta el documento para las carpetas de Empresa.');
 const nav=document.createElement('nav');
 nav.className='unara-settings-company-folders';
 nav.setAttribute('role','navigation');
 nav.setAttribute('aria-label','Empresas de Configuración');
 nav.setAttribute('aria-busy',String(Boolean(busy)));
 const seen=new Set();
 for(const company of Array.isArray(companies)?companies:[]){
  if(company?.key==='casa_norte'||!company||typeof company.key!=='string'||!company.key||seen.has(company.key)||typeof company.label!=='string'||!company.label.trim())continue;
  const key=company.key,label=company.label;
  seen.add(key);
  const button=document.createElement('button');
  button.type='button';button.className='unara-settings-company-folder';
  button.dataset.settingsCompany=key;button.title=label;
  button.setAttribute('aria-label',label);
  if(key===selectedKey)button.setAttribute('aria-current','page');
  button.disabled=Boolean(busy)||company.disabled===true||typeof onSelect!=='function';button.setAttribute('aria-disabled',String(button.disabled));if(company.disabled===true)button.title=label+' · Sin acceso';
  const mark=createCompanyFolderMark(document,key);
  if(mark){
   mark.setAttribute('class','unara-settings-company-logo'+(key==='umber'?' unara-settings-company-logo--wordmark':''));
   button.append(mark);
  }
  if(!mark||key!=='umber'){
   const name=document.createElement('span');name.className='unara-settings-company-label';name.textContent=label;button.append(name);
  }
  button.addEventListener('click',()=>{if(!button.disabled&&key!==selectedKey)onSelect(key);});
  nav.append(button);
 }
 if(!seen.size){
  const empty=document.createElement('p');empty.className='unara-settings-company-empty';empty.textContent='No hay empresas disponibles para tu acceso.';empty.setAttribute('role','status');nav.append(empty);
 }
 return nav;
}
