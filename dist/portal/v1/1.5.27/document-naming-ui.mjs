import {documentNamingContext,suggestDocumentTitle,currentDocumentDate} from './document-naming.mjs';

/** Bind a visible default to an existing project upload form; it never uploads.
 * Pass the restored selectedFile/values from the host draft after a rerender. */
export function bindDocumentTitleSuggestion({form,project,services=[],selectedFile=null,values={},isCurrent=()=>true}={}){
 if(!form?.ownerDocument||typeof form.querySelector!=='function')throw new TypeError('Falta el formulario del documento.');
 const title=form.querySelector('[name="title"]'),service=form.querySelector('[name="service_id"]'),file=form.querySelector('[name="file"]');
 if(!title||!file)throw new TypeError('Faltan los campos del documento.');
 const document=form.ownerDocument;
 const hidden=(name,value)=>{let input=form.querySelector('input[name="'+name+'"]');if(!input){input=document.createElement('input');input.type='hidden';input.name=name;form.append(input);}input.value=value;return input;};
 const mode=hidden('title_mode',values?.title_mode==='suggested'?'suggested':'manual'),date=hidden('title_date',typeof values?.title_date==='string'?values.title_date:'');
 const help=document.createElement('small');help.className='field-help document-title-suggestion';title.after(help);
 let manual=title.value.trim()!==''&&mode.value!=='suggested',lastSuggestion='',disposed=false,internal=false;
 const current=()=>!disposed&&isCurrent()===true;
 const currentFile=()=>file.files?.[0]||selectedFile;
 function remember(){const EventClass=document.defaultView?.Event;if(EventClass)title.dispatchEvent(new EventClass('input',{bubbles:true}));}
 function refresh(){
  if(!current()||title.disabled)return;
  const chosen=currentFile();if(!chosen?.name){help.textContent='Selecciona el archivo para sugerir su título.';return;}
  try{
   const selected=service?.value||null,row=selected?(Array.isArray(services)?services:[]).find(item=>item.id===selected):null;
   if(selected&&!row)throw Error('Selecciona un servicio de este proyecto.');
   const context=documentNamingContext({project,service:row});
   const suggested=suggestDocumentTitle({...context,documentName:chosen.name,date:currentDocumentDate()});
   lastSuggestion=suggested.title;
   help.textContent=suggested.clientCodeSource==='project'?'Código provisional del proyecto: '+suggested.clientCode+'. Puedes editar el título antes de subirlo.':'Puedes editar el título sugerido antes de subirlo.';
   if(!manual){internal=true;title.value=suggested.title;mode.value='suggested';date.value=suggested.date;remember();internal=false;}
  }catch{mode.value='manual';help.textContent='Escribe el título del documento antes de subirlo.';}
 }
 function edited(){if(!current()||internal)return;manual=title.value.trim()!==''&&title.value!==lastSuggestion;mode.value=manual?'manual':'suggested';if(!date.value)date.value=currentDocumentDate();}
 title.addEventListener('input',edited);file.addEventListener('change',refresh);service?.addEventListener('change',refresh);
 refresh();
 return Object.freeze({refresh,dispose(){if(disposed)return;disposed=true;title.removeEventListener('input',edited);file.removeEventListener('change',refresh);service?.removeEventListener('change',refresh);help.remove();}});
}
