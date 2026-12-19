// Temporary coordination labels for five demo tasks, resolved only after workspace filtering.
// No identities, permissions, notifications, history or assignment writes use this map.
function slotKey(project,firm,service,task){
 // Stable lookup key for the display layer only, never an authorization check.
 const input=[project,firm,service,task].join('|')
 let a=2166136261,b=5381,c=0
 for(let i=0;i<input.length;i++){
  const n=input.charCodeAt(i)
  a=Math.imul(a^n,16777619)
  b=Math.imul(b,33)^n
  c=Math.imul(c,65599)+n|0
 }
 return [a,b,c].map(n=>(n>>>0).toString(16).padStart(8,'0')).join('')
}
const labels=new Map([
 [
  "7d1bbe5e41a47c3297d2bf55",
  "Nicolás Prado"
 ],
 [
  "5783054850efd8349ba84bed",
  "Nicolás Prado"
 ],
 [
  "4364ba4e41c57fc8d8194261",
  "Clara Montes"
 ],
 [
  "bbed36fbfa2637d76f46ed8e",
  "Inés Ríos"
 ],
 [
  "b54d0bbf425c292dc6991bf4",
  "Clara Montes"
 ]
])
export function demoCoordinator(task,project,service,firm){
 if(!task||!project||!service||!task.id||!['umber','smartketing'].includes(firm))return ''
 if(task.task_kind==='operational'||task.assignee_label||task.assignment?.label||task.assignment?.kind==='client'||task.assignee_id||task.assignee_user_id)return ''
 if(!['pending','in_progress','blocked'].includes(task.status))return ''
 const label=labels.get(slotKey(project,firm,service,task.id))
 return label?label+' · DEMO':''
}
export const previewFor=(task,service)=>service&&demoCoordinator(task,service.project_id,service.id,service.firm_key)||''
