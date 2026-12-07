const day=value=>Number.isInteger(value)&&value>=0&&value<=3650;
const invalidDay=value=>value!=null&&!day(value);
const sum=(a,b)=>Number.isSafeInteger(a)&&Number.isSafeInteger(b)&&Number.isSafeInteger(a+b)&&a+b>=0?a+b:null;
/** Relative-day estimate only. Never changes template offsets or actual task dates.
 * Day zero is inclusive. A zero dependency lag uses the predecessor's completion
 * day, matching the server; an unknown predecessor deadline remains unknown.
 */
export function deriveCatalogSchedule(model={}){
 const stages=Array.isArray(model.stages)?model.stages:[],tasks=new Map(),stagePlans=new Map(),counts=new Map(),rows=[];
 for(const stage of stages){if(typeof stage?.key==='string')counts.set(stage.key,(counts.get(stage.key)||0)+1);for(const task of Array.isArray(stage?.tasks)?stage.tasks:[]){rows.push({stage,task});if(typeof task?.key==='string')counts.set(task.key,(counts.get(task.key)||0)+1);}}
 const planned=[];
 for(const {stage,task} of rows){
  const key=task?.key,linked=task?.depends_on_task_key!=null;
  let startDay=null,dueDay=null,reason=null;
  if(typeof stage?.key!=='string'||!stage.key||counts.get(stage.key)!==1)reason='invalid_stage_key';
  else if(typeof key!=='string'||!key||counts.get(key)!==1)reason='invalid_task_key';
  else if(invalidDay(task.starts_after_days)||invalidDay(task.due_after_days))reason='invalid_window';
  else if(linked){
   const predecessor=tasks.get(task.depends_on_task_key);
   if(typeof task.depends_on_task_key!=='string'||!task.depends_on_task_key||!predecessor||counts.get(task.depends_on_task_key)!==1)reason='invalid_dependency';
   else if(predecessor.dueDay===null)reason='predecessor_due_missing';
   else{
    startDay=sum(predecessor.dueDay,task.starts_after_days==null?0:day(task.starts_after_days)?task.starts_after_days:null);
    dueDay=sum(predecessor.dueDay,day(task.due_after_days)?task.due_after_days:null);
    if(startDay===null)reason='task_start_missing';else if(dueDay===null)reason='task_due_missing';
   }
  }else if(!day(stage?.offset_days))reason='stage_start_missing';
  else{
   startDay=sum(stage.offset_days,day(task.starts_after_days)?task.starts_after_days:null);
   dueDay=sum(stage.offset_days,day(task.due_after_days)?task.due_after_days:null);
   if(startDay===null)reason='task_start_missing';else if(dueDay===null)reason='task_due_missing';
  }
  if(startDay!==null&&dueDay!==null&&dueDay<startDay){startDay=null;dueDay=null;reason='invalid_window';}
  const row=Object.freeze({startDay,dueDay,linked,reason});planned.push(row);if(typeof key==='string')tasks.set(key,row);
 }
 let cursor=0;
 for(const stage of stages){
  const count=Array.isArray(stage?.tasks)?stage.tasks.length:0,own=planned.slice(cursor,cursor+count);cursor+=count;
  if(typeof stage?.key!=='string'||!stage.key||counts.get(stage.key)!==1){stagePlans.set(stage?.key,Object.freeze({startDay:null,dueDay:null,allLinked:false,hasIndependent:false,completeStart:false,completeDue:false,taskCount:count}));continue;}
  const completeStart=count>0&&own.every(row=>row.startDay!==null),completeDue=count>0&&own.every(row=>row.dueDay!==null);
  stagePlans.set(stage?.key,Object.freeze({startDay:completeStart?Math.min(...own.map(row=>row.startDay)):null,dueDay:completeDue?Math.max(...own.map(row=>row.dueDay)):null,
   allLinked:count>0&&own.every(row=>row.linked),hasIndependent:own.some(row=>!row.linked),completeStart,completeDue,taskCount:count}));
 }
 const knownDue=planned.filter(row=>row.dueDay!==null).map(row=>row.dueDay),lastKnownDueDay=knownDue.length?Math.max(...knownDue):null;
 const complete=planned.length>0&&planned.every(row=>row.startDay!==null&&row.dueDay!==null);
 return Object.freeze({tasks,stages:stagePlans,totalDays:complete?lastKnownDueDay+1:null,lastKnownDueDay});
}
