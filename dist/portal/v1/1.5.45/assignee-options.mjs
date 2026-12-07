const text=value=>typeof value==='string'?value:'';
const safe=(value,max=240)=>typeof value==='string'&&value.length>0&&value.length<=max&&!/[\u0000-\u001f\u007f]/.test(value);
/** Options are supplied by the authorized workspace read. This module never fetches a directory. */
export function assigneeChoices(options,firmKey,{clientAssignable=true}={}){
 const choices=[],seen=new Set();
 for(const row of Array.isArray(options)?options:[]){
  if(row?.firm_key!==firmKey||!safe(row.value)||!safe(row.label,500)||seen.has(row.value)||!clientAssignable&&row.value==='Cliente')continue;
  seen.add(row.value);choices.push({value:row.value,label:row.label});
 }
 return choices;
}
export function assigneeAllowed(value,choices,original){
 const current=value==null?'':value;
 if(typeof current!=='string'||current.length>240||/[\u0000-\u001f\u007f]/.test(current))return false;
 return current===''||choices.some(row=>row.value===current)||typeof original==='string'&&original!==''&&current===original;
}
/** Unknown prior values remain visible but disabled. They are never offered as a new assignment. */
export function createAssigneeSelect({document,choices=[],value='',original,disabled=false,id='',name='',describedBy='',ariaLabel='Responsable',onChange}={}){
 const select=document.createElement('select');select.disabled=disabled;
 if(ariaLabel)select.setAttribute('aria-label',ariaLabel);
 if(id)select.id=id;if(name)select.name=name;if(describedBy)select.setAttribute('aria-describedby',describedBy);
 const option=(value,label,disabled=false)=>{const node=document.createElement('option');node.value=value;node.textContent=label;node.disabled=disabled;return node;};
 select.append(option('','Sin asignar'));
 let current=text(value);const known=choices.some(row=>row.value===current);
 if(current&&!known)select.append(option(current,current+(current===original?' · no disponible':' · selecciona un responsable disponible'),true));
 for(const row of choices)select.append(option(row.value,row.label));
 select.value=current;
 select.addEventListener('change',()=>{
  if(disabled)return;
  const next=select.value;
  if(next!==''&&!choices.some(row=>row.value===next)){select.value=current;return;}
  current=next;onChange?.(next);
 });
 return select;
}
