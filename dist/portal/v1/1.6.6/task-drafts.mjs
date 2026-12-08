const FIELDS=Object.freeze(['status','title','starts_on','due_on','assignee_label']);
/** Local edit provenance only; never part of a task write payload. */
export function reconcileTaskDraft(task,saved,metadata,{statusOnly=false}={}){
 const current={revision:task.revision,status:task.status,title:task.title,starts_on:task.starts_on||'',due_on:task.due_on||'',assignee_label:task.assignee_label||''};
 const keys=statusOnly?['status']:FIELDS,pick=v=>Object.fromEntries(keys.map(k=>[k,v[k]])),equal=(a,b)=>keys.every(k=>a[k]===b[k]);
 const fresh=()=>({draft:{...current},metadata:{revision:current.revision,base:pick(current),dirty:false}});
 if(!saved||typeof saved!=='object')return fresh();
 const draft={...Object.fromEntries(FIELDS.map(k=>[k,typeof saved[k]==='string'?saved[k]:current[k]])),revision:saved.revision};
 const known=metadata?.revision===draft.revision&&metadata.base&&keys.every(k=>typeof metadata.base[k]==='string');
 if(known){const dirty=!equal(draft,metadata.base);if(draft.revision!==current.revision&&!dirty)return fresh();return {draft,metadata:{revision:draft.revision,base:pick(metadata.base),dirty}};}
 if(draft.revision===current.revision)return {draft,metadata:{revision:draft.revision,base:pick(current),dirty:!equal(draft,current)}};
 if(equal(draft,current))return fresh();
 return {draft,metadata:{revision:draft.revision,base:null,dirty:true}};
}
