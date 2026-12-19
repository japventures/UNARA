/** PRIVATE supplemental selector for the existing project client/contact picker.
 * The canonical person remains one choice. When multiple historical raw links
 * represent that pair, the administrator must choose the exact relationship.
 */
import {canonicalProjectBindingOptions,canonicalProjectChoice} from './project-canonical-adapter.mjs?v=1.3.12.3';
let sequence=0;
export function renderCanonicalProjectBinding({document,projection,values,project=null,rawContactId=undefined,busy=false,onChange}={}){
 if(!document?.createElement)throw TypeError('Falta el formulario de relación.');
 const el=(tag,props={},...children)=>{const n=document.createElement(tag);for(const[k,v]of Object.entries(props)){if(k==='text')n.textContent=String(v??'');else if(k==='class')n.className=v;else if(k in n)n[k]=v;else n.setAttribute(k,String(v));}for(const c of children.flat())if(c!=null)n.append(c.nodeType?c:document.createTextNode(String(c)));return n;};
 const root=el('section',{class:'unara-canonical-project-binding','aria-label':'Relación de contacto del proyecto'});
 if(values?.client_id===null||values?.client_id===undefined||values?.client_id===''){
  try{
   // Validate the current raw tuple before silently preserving a no-client edit.
   // No clearing callback is emitted for a new or previously assigned project.
   canonicalProjectChoice(projection,values,{project,rawContactId});root.hidden=true;
  }catch(error){root.append(el('p',{class:'muted',role:'status',text:error.message||'Selecciona un cliente vigente.'}));}
  return root;
 }
 let rows;try{rows=canonicalProjectBindingOptions(projection,values);}catch(error){root.append(el('p',{class:'muted',role:'status',text:error.message}));return root;}
 if(rows.length===0){root.hidden=true;return root;}
 if(rows.length===1){root.append(el('p',{class:'muted',text:'Relación confirmable: '+rows[0].raw_client_label+(rows[0].role_label?' · '+rows[0].role_label:'')+'.'}));return root;}
 let selected=null;
 try{selected=canonicalProjectChoice(projection,values,{project,rawContactId}).raw_contact_id;}catch{/* Ambiguous or stale choice must be selected again. */}
 const prefix='project-binding-'+(++sequence),control=el('select',{id:prefix,disabled:busy||typeof onChange!=='function',required:true,'aria-describedby':prefix+'-help'},el('option',{value:'',text:'Selecciona la relación exacta'}));
 for(const row of rows)control.append(el('option',{value:row.id,text:[row.raw_client_label,row.raw_person_label,row.role_label||'Sin rol','Ref. '+row.reference].join(' · ')}));
 control.value=selected||'';
 control.addEventListener('change',()=>{if(!control.disabled)onChange(rows.some(row=>row.id===control.value)?control.value:null);});
 control.addEventListener('keydown',event=>{if(event.key==='Enter')event.preventDefault();});
 root.append(el('label',{htmlFor:prefix},el('span',{text:'Relación del contacto *'}),control),el('p',{id:prefix+'-help',class:'muted',text:'Esta persona tiene varias relaciones históricas con el cliente. Conserva la relación actual o selecciona expresamente cuál utilizar. No cambia los accesos ni los firmantes.'}));
 return root;
}
