import {PROFILE_FIELDS,validateMergeResolutions} from './merge-dto.mjs';
// Pure presentation helpers. The controller validates owner-bound DTOs before use.
const LABELS=Object.freeze({display_name:'Nombre / Entity name',kind:'Client type',email:'Email',phone:'Mobile phone',address:'Address'});
export const mergeFieldLabel=field=>LABELS[field]||field;
export function initialMergeChoices(preview){
 const conflicting=new Set(preview.conflicts.map(row=>row.field));
 return Object.freeze(Object.fromEntries(PROFILE_FIELDS[preview.kind].map(field=>[field,conflicting.has(field)?'':preview.survivor_id])));
}
export function mergeChoicesReady(choices,preview){try{validateMergeResolutions(choices,preview);return true;}catch{return false;}}
export function mergeRoleConflicts(preview,directory){
 const clientRoots=new Map(directory.clients.flatMap(root=>root.member_ids.map(member=>[member,root.id])));
 const personRoots=new Map(directory.people.flatMap(root=>root.member_ids.map(member=>[member,root.id])));
 const selected=new Set(preview.scope.members),pairs=new Map();
 for(const row of preview.scope.contacts){
  const clientId=preview.kind==='client'&&selected.has(row.client_id)?preview.survivor_id:clientRoots.get(row.client_id);
  const personId=preview.kind==='person'&&selected.has(row.person_id)?preview.survivor_id:personRoots.get(row.person_id);
  const key=clientId+':'+personId;if(!pairs.has(key))pairs.set(key,{client_id:clientId,person_id:personId,associations:[]});pairs.get(key).associations.push(row);
 }
 return Object.freeze([...pairs.values()].filter(group=>new Set(group.associations.map(row=>row.role_label)).size>1).map(group=>Object.freeze({...group,associations:Object.freeze([...group.associations])})));
}
export function mergeImpactSummary(preview,directory){
 return Object.freeze({roots:preview.scope.roots.length,records:preview.scope.records.length,contacts:preview.scope.contacts.length,projects:preview.scope.projects.length,roleConflicts:mergeRoleConflicts(preview,directory).length});
}
export function pageRows(rows,page=0,size=50){
 const last=Math.max(0,Math.ceil(rows.length/size)-1),current=Number.isSafeInteger(page)?Math.max(0,Math.min(last,page)):0;
 return Object.freeze({rows:Object.freeze(rows.slice(current*size,current*size+size)),page:current,last,total:rows.length,size});
}
