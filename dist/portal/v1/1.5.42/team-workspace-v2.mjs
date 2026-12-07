// Team v2 presentation only. Server-normalized eligibility, roles and ceilings are authoritative.
// No network, Auth, invitation delivery, credential input or implicit access changes.
const object=value=>value!==null&&typeof value==='object'&&!Array.isArray(value);
const text=value=>typeof value==='string'&&!/[\u0000-\u001f\u007f]/.test(value)?value.trim():'';
const rev=value=>Number.isSafeInteger(value)&&value>=0;
const rows=value=>Array.isArray(value)?value:[];
const tabs=[['users','Users'],['teams','Teams'],['roles','Roles'],['access','Access and permissions']];
const unique=value=>[...new Set(rows(value).filter(item=>typeof item==='string'))].sort();
const permissions=value=>rows(value).filter(item=>object(item)&&text(item.key)&&typeof item.allowed==='boolean').map(item=>({key:item.key,allowed:item.allowed})).sort((a,b)=>a.key.localeCompare(b.key));
export function teamRoleDraftKey(plan={}){
 return JSON.stringify({profileId:plan.profileId??null,expectedRevision:plan.expectedRevision,label:text(plan.label),description:text(plan.description),level:text(plan.level),allowedFirms:unique(plan.allowedFirms),permissions:permissions(plan.permissions)});
}
function securityReasonMessage(code,user){
 if(code==='account_unavailable'){
  if(user.setupPending===true)return "Finish this account's activation before reviewing password or 2FA recovery options.";
  if(user.identityStatus==='blocked')return "This account's current status prevents recovery. Review its status before continuing.";
  if(user.globalRoleLabel==='Super Admin')return 'This protected account requires a separate recovery process.';
  return 'Security actions are not currently available for this account.';
 }
 if(code==='operation_pending')return 'A security action for this account is already awaiting confirmation.';
 return "This security action is unavailable. Refresh or review the account's status.";
}
let sequence=0;
export function renderTeamWorkspaceV2({
 document,snapshot=null,status='idle',view={},directory=null,busy=false,writeBlocked=false,message='',
 securityState={},slots={},onViewChange,onReload,onPageChange,onLookupUser,onInvite,onCreateUser,
 onSaveAssignments,onSaveAllAssignments,onDiscardAllAssignments,assignmentBatch=null,onSecurityAction,onSaveProfile,onArchiveProfile,onPreviewProfile,onSavePermissions
}={}){
 if(!document?.createElement)throw new TypeError('Team document is required.');
 const el=(tag,props={},...children)=>{
  const node=document.createElement(tag);
  for(const[key,value]of Object.entries(props)){
   if(key==='text')node.textContent=value;
   else if(key==='class')node.className=value;
   else if(['disabled','checked','hidden','open'].includes(key))node[key]=value===true;
   else if(value!==undefined&&value!==null)node.setAttribute(key,String(value));
  }
  for(const child of children.flat(Infinity))if(child!=null)node.append(typeof child==='string'?document.createTextNode(child):child);
  return node;
 };
 const ready=status==='ready'&&object(snapshot),actor=ready&&object(snapshot.actor)?snapshot.actor:{};
 const companies=ready?rows(snapshot.companies).filter(item=>object(item)&&text(item.key)&&text(item.label)):[];
 const profiles=ready?rows(snapshot.profiles).filter(item=>object(item)&&text(item.id)&&text(item.label)):[];
 const levels=ready?rows(snapshot.levels).filter(item=>object(item)&&text(item.key)&&text(item.label)):[];
 const users=ready?rows(snapshot.users).filter(item=>object(item)&&text(item.key)):[];
 const profileMap=new Map(profiles.map(item=>[item.id,item])),companyMap=new Map(companies.map(item=>[item.key,item]));
 const initial=object(view)?view:{};
 let current={...initial,tab:tabs.some(([key])=>key===initial.tab)?initial.tab:'users',query:typeof initial.query==='string'?initial.query:'',selectedUserKey:text(initial.selectedUserKey)||null,selectedCompanyKey:text(initial.selectedCompanyKey)||null,selectedProfileId:text(initial.selectedProfileId)||null,inviteOpen:initial.inviteOpen===true,inviteEmail:typeof initial.inviteEmail==='string'?initial.inviteEmail:'',assignmentDrafts:object(initial.assignmentDrafts)?structuredClone(initial.assignmentDrafts):{},roleDraft:object(initial.roleDraft)?structuredClone(initial.roleDraft):null};
 const page=object(directory)?directory:object(snapshot?.directory)?snapshot.directory:{},id='tw2-'+(++sequence);
 let submitted=false;
 const locked=busy||writeBlocked||!ready;
 const root=el('section',{class:'tw2-workspace unara-settings-panel','aria-label':'User and access administration','aria-busy':String(busy||status==='loading')});
 const remember=patch=>{if(busy)return;current={...current,...patch};try{onViewChange?.({...current,assignmentDrafts:structuredClone(current.assignmentDrafts),roleDraft:current.roleDraft?structuredClone(current.roleDraft):null});}catch{}};
 const button=(label,key,callback,{disabled=false,primary=false}={})=>{
  const node=el('button',{type:'button',class:primary?'sp-primary':'sp-secondary',text:label,disabled:disabled||typeof callback!=='function','data-settings-action':key});
  node.addEventListener('click',()=>{if(!node.disabled&&typeof callback==='function')callback();});return node;
 };
 const write=(callback,payload)=>{
  if(locked||submitted||typeof callback!=='function')return;
  submitted=true;for(const node of root.querySelectorAll('[data-write-control]'))node.disabled=true;
  try{const result=callback(payload);if(result&&typeof result.catch==='function')result.catch(()=>{});}catch{}
 };
 const writeButton=(label,key,callback,payload,eligible)=>{
  const node=button(label,key,()=>write(callback,typeof payload==='function'?payload():payload),{primary:true,disabled:locked||!eligible||typeof callback!=='function'});node.setAttribute('data-write-control','true');return node;
 };
 const badge=(value,kind='')=>el('span',{class:'tw2-badge'+(kind?' is-'+kind:''),text:value});
 const appendSlot=(target,node)=>{if(node?.nodeType)target.append(node);};
 const userEmail=user=>text(user.email)||'Email not available';
 const userName=user=>text(user.displayName)||text(user.display_name)||text(user.email)||'Unnamed user';
 const canonicalUser=object(snapshot?.selectedUser)&&snapshot.selectedUser.key===current.selectedUserKey?snapshot.selectedUser:users.find(user=>user.key===current.selectedUserKey);
 const chooseUser=(key,tab='users')=>{
  remember({selectedUserKey:key,tab,securityConfirm:null});
  queueMicrotask(()=>{
   const heading=[...document.querySelectorAll('[data-settings-focus="tw2-user-detail"]')].find(node=>node.getAttribute('data-user-key')===key);
   if(heading?.isConnected&&!heading.closest('[inert]')){heading.focus();heading.scrollIntoView?.({block:'nearest'});}
  });
 };
 const top=el('div',{class:'tw2-top'}),nav=el('div',{class:'tw2-tabs',role:'tablist','aria-label':'Access administration'});
 for(const[key,label]of tabs){
  const selected=current.tab===key;
  const tab=button(label,'tw2-tab-'+key,()=>remember({tab:key}),{disabled:busy});tab.id=id+'-tab-'+key;tab.setAttribute('role','tab');tab.setAttribute('aria-selected',String(selected));tab.setAttribute('aria-controls',id+'-panel-'+key);tab.tabIndex=selected?0:-1;
  tab.addEventListener('keydown',event=>{
   const i=tabs.findIndex(([value])=>value===key),next=event.key==='ArrowRight'?(i+1)%tabs.length:event.key==='ArrowLeft'?(i+tabs.length-1)%tabs.length:event.key==='Home'?0:event.key==='End'?tabs.length-1:null;
   if(next===null)return;event.preventDefault();nav.querySelectorAll('[role="tab"]')[next]?.focus();
  });nav.append(tab);
 }
 top.append(nav,button(status==='loading'?'Refreshing…':'Refresh','tw2-refresh',onReload,{disabled:busy||status==='loading'}));root.append(top);
 const notices=el('div',{class:'tw2-notices','aria-live':'polite'});
 if(text(message))notices.append(el('p',{class:'sp-status',role:status==='error'?'alert':'status',text:text(message)}));
 if(writeBlocked)notices.append(el('p',{class:'sp-status',role:'status',text:'A previous operation is awaiting confirmation. Check its result before saving another change.'}));
 appendSlot(notices,slots.pendingOperation);appendSlot(notices,slots.inviteReceipt);appendSlot(notices,slots.securityReceipt);root.append(notices);
 const panel=el('div',{class:'tw2-panel',role:'tabpanel',id:id+'-panel-'+current.tab,'aria-labelledby':id+'-tab-'+current.tab});root.append(panel);
 if(!ready){panel.append(el('p',{class:'sp-empty',text:status==='loading'?'Loading…':'The current access information is unavailable.'}));return root;}
 function assignmentTable(user){
  const actual=rows(user.assignmentRows||user.assignments),drafts=object(current.assignmentDrafts[user.key])?current.assignmentDrafts[user.key]:{};
  const batch=object(assignmentBatch)&&assignmentBatch.userKey===user.key?assignmentBatch:null;
  const batchStates={waiting:batch?.state==='saving'?'Waiting':'Not sent',saving:'Saving…',saved:'Saved',failed:'Needs review',uncertain:'Result unconfirmed'};
  const batchBar=el('div',{class:'tw2-row-actions'}),draftCount=el('span',{class:'sp-help'}),batchGuidance=el('p',{class:'sp-help',hidden:true});
  function dirtyDrafts(){
   const mine=object(current.assignmentDrafts[user.key])?current.assignmentDrafts[user.key]:{},found=[];
   for(const[companyKey,stored]of Object.entries(mine)){
    if(!object(stored))continue;
    const saved=actual.find(item=>item.companyKey===companyKey)||null,oldProfile=saved?.profileId??null;
    const target=stored.profileId===null||stored.profileId===undefined||stored.profileId===''?null:stored.profileId;
    if(target===oldProfile)continue;
    const expected=saved?.expectedRevision??saved?.membershipRevision??saved?.revision,profile=typeof target==='string'?profileMap.get(target):null;
    const stale=!rev(expected)||stored.expectedRevision!==expected||target!==null&&profile?.revision!==stored.expectedRoleRevision;
    const targetValid=target===null?stored.profileId===null&&saved?.canUnassign===true&&stored.expectedRoleRevision===null:typeof target==='string'&&unique(saved?.allowedProfileIds).includes(target)&&profile&&profile.scope!=='global'&&rev(profile.revision);
    const allowed=Boolean(companyMap.has(companyKey)&&saved?.canEdit===true&&text(user.userId||user.user_id)&&!user.protected);
    found.push({companyKey,stale,valid:Boolean(!stale&&targetValid&&allowed)});
   }
   return found;
  }
  const saveAll=writeButton('Save all','tw2-save-all-assignments-'+encodeURIComponent(user.key),onSaveAllAssignments,{userKey:user.key},false);
  const discardAll=button('Discard all','tw2-discard-all-assignments-'+encodeURIComponent(user.key),()=>{
   if(locked||submitted||typeof onDiscardAllAssignments!=='function')return;
   discardAll.disabled=true;
   try{const result=onDiscardAllAssignments({userKey:user.key});if(result&&typeof result.catch==='function')result.catch(()=>{});}catch{}
  },{disabled:true});
  discardAll.setAttribute('data-write-control','true');
  batchBar.append(draftCount,saveAll,discardAll);
  function updateBatch(){
   const dirty=dirtyDrafts(),mine=object(current.assignmentDrafts[user.key])?current.assignmentDrafts[user.key]:{},hasDrafts=Object.values(mine).some(item=>object(item));
   draftCount.textContent=dirty.length+' unsaved company '+(dirty.length===1?'change':'changes');
   saveAll.disabled=locked||submitted||dirty.length===0||dirty.some(item=>!item.valid)||typeof onSaveAllAssignments!=='function';
   discardAll.disabled=locked||submitted||!hasDrafts||typeof onDiscardAllAssignments!=='function';
   const stale=dirty.some(item=>item.stale),invalid=dirty.some(item=>!item.valid);
   const guidance=!busy&&!writeBlocked&&dirty.length&&invalid?(stale?'A company assignment or role changed. Review or discard the affected drafts before saving all.':'Review unavailable or invalid company drafts before saving all.'):'';
   batchGuidance.textContent=guidance;batchGuidance.hidden=!guidance;
  }
  const body=el('tbody'),table=el('table',{class:'tw2-table tw2-assignment-table'},el('thead',{},el('tr',{},...['Company','Role',''].map(label=>el('th',{scope:'col',text:label})))),body);
  for(const company of companies){
   const saved=actual.find(item=>item.companyKey===company.key)||null,stored=object(drafts[company.key])?drafts[company.key]:null;
   const expected=saved?.expectedRevision??saved?.membershipRevision??saved?.revision,oldProfile=saved?.profileId??null;
   const stale=Boolean(stored&&stored.expectedRevision!==expected),options=unique(saved?.allowedProfileIds),allowed=Boolean(saved?.canEdit===true&&text(user.userId||user.user_id)&&rev(expected)&&!user.protected&&!locked);
   const select=el('select',{'aria-label':'Role in '+company.label,disabled:!allowed,'data-settings-field':'tw2-assignment-'+encodeURIComponent(user.key)+'-'+company.key,'data-write-control':'true'});
   select.append(el('option',{value:'',text:text(saved?.nullLabel)||'Unassigned',disabled:saved?.canUnassign!==true}));
   for(const key of options){const profile=profileMap.get(key);if(profile&&profile.scope!=='global')select.append(el('option',{value:key,text:profile.label}));}
   const selected=stored?stored.profileId:oldProfile;
   if(selected&&!options.includes(selected))select.append(el('option',{value:selected,text:profileMap.get(selected)?.label||'Current role',disabled:true}));
   select.value=selected||'';
   const feedback=el('small',{class:'tw2-warning',hidden:!stale,text:'This assignment changed. Discard this draft and review the current role.'});
   const actions=el('div',{class:'tw2-row-actions'});let local=stored?{...stored}:null;
   const persist=()=>{const all=structuredClone(current.assignmentDrafts),mine=object(all[user.key])?all[user.key]:{};if(local)mine[company.key]={...local};else delete mine[company.key];if(Object.keys(mine).length)all[user.key]=mine;else delete all[user.key];remember({assignmentDrafts:all});updateBatch();};
   const save=writeButton('Save','tw2-save-assignment-'+encodeURIComponent(user.key)+'-'+company.key,onSaveAssignments,()=>({userKey:user.key,companyKey:company.key,profileId:select.value||null,expectedRevision:local.expectedRevision,expectedRoleRevision:local.expectedRoleRevision}),false);
   const discard=button('Discard','tw2-discard-assignment-'+encodeURIComponent(user.key)+'-'+company.key,()=>{local=null;select.value=oldProfile||'';persist();update();},{disabled:!local||locked});
   function update(){
    const role=select.value?profileMap.get(select.value):null,valid=select.value?options.includes(select.value)&&role&&rev(role.revision):saved?.canUnassign===true;
    save.disabled=!allowed||!local||stale||select.value===(oldProfile||'')||!valid||typeof onSaveAssignments!=='function';discard.disabled=locked||!local;feedback.hidden=!stale;
   }
   select.addEventListener('change',()=>{if(!allowed)return;const profile=select.value?profileMap.get(select.value):null;local={profileId:select.value||null,expectedRevision:local?.expectedRevision??expected,expectedRoleRevision:profile?.revision??null};update();persist();});
   update();actions.append(save,discard,feedback);
   const batchRow=rows(batch?.rows).find(item=>object(item)&&item.companyKey===company.key);
   if(batchRow&&batchStates[batchRow.state])actions.append(el('small',{class:'sp-help',text:batchStates[batchRow.state]}));
   body.append(el('tr',{},el('td',{},el('strong',{text:company.label}),saved?.reason?el('small',{text:text(saved.reason)}):null),el('td',{},select),el('td',{},actions)));
  }
  updateBatch();
  const section=el('section',{class:'tw2-subsection'},el('h3',{text:'Company roles'}),el('p',{class:'sp-help',text:'Assignments and effective access are evaluated separately.'}),batchBar,batchGuidance,el('p',{class:'sp-help',text:'Each company is saved separately; changes already saved remain if another fails.'}));
  if(batch){
   const countValid=Number.isSafeInteger(batch.total)&&batch.total>=0&&Number.isSafeInteger(batch.saved)&&batch.saved>=0&&batch.saved<=batch.total;
   const fallback=({saving:countValid?'Saving companies: '+batch.saved+' / '+batch.total:'Saving company changes…',partial:'Some company changes were saved. Review the remaining drafts.',saved:'Company changes saved.',uncertain:'A company result needs confirmation before continuing.',rejected:'Review the company change before trying again.'})[batch.state]||'';
   if(text(batch.message)||fallback)section.append(el('p',{class:'sp-status',role:'status','aria-live':'polite',text:text(batch.message)||fallback}));
  }
  section.append(el('div',{class:'tw2-scroll',tabIndex:0},table));return section;
 }
 function securityActions(user){
  const security=object(user.security)?user.security:{},isSuper=actor.isSuperAdmin===true,revision=security.expectedRevision??security.revision;
  const box=el('section',{class:'tw2-subsection'},el('h3',{text:'Account security'}));
  if(!isSuper){box.append(el('p',{class:'sp-help',text:'Security administration requires Super Admin.'}));return box;}
  const available={reset_password:security.canResetPassword===true,reset_mfa:security.canResetMfa===true};
  const sameUser=text(user.userId||user.user_id)===text(actor.userId),can=kind=>available[kind]&&rev(revision)&&!sameUser&&!locked&&(kind!=='reset_password'||Boolean(text(user.email)))&&typeof onSecurityAction==='function';
  const open=kind=>remember({securityConfirm:{userKey:user.key,kind,reason:''}});
  box.append(el('div',{class:'tw2-row-actions'},
   button('Reset password','tw2-reset-password-'+encodeURIComponent(user.key),()=>open('reset_password'),{disabled:!can('reset_password')}),
   button('Reset 2FA','tw2-reset-mfa-'+encodeURIComponent(user.key),()=>open('reset_mfa'),{disabled:!can('reset_mfa')||!text(security.mfaEffect)})));
  if(sameUser)box.append(el('p',{class:'sp-help',text:'Use your personal Security settings to change your own password or authenticator.'}));
  const reasonCodes=[text(security.passwordReason),text(security.mfaReason)].filter(Boolean);
  const orderedReasons=user.setupPending===true?[...reasonCodes.filter(code=>code==='account_unavailable'),...reasonCodes.filter(code=>code!=='account_unavailable')]:reasonCodes;
  for(const message of new Set(orderedReasons.map(code=>securityReasonMessage(code,user))))box.append(el('p',{class:'sp-help',text:message}));
  const confirm=object(current.securityConfirm)&&current.securityConfirm.userKey===user.key?current.securityConfirm:null;
  if(confirm&&['reset_password','reset_mfa'].includes(confirm.kind)){
   const kind=confirm.kind,dialog=el('div',{class:'tw2-confirm',role:'group','aria-label':'Confirm account security action'});
   dialog.append(el('strong',{text:kind==='reset_password'?'Send password recovery?':'Reset this authenticator?'}),el('p',{text:userName(user)+' · '+userEmail(user)}),
    el('p',{class:'sp-help',text:kind==='reset_password'?'A recovery email will be sent to this recipient. They set their own new password.':text(security.mfaEffect)}));
   const reason=el('textarea',{maxLength:500,rows:2,'aria-label':'Reason for the security action','data-settings-field':'tw2-security-reason',disabled:locked});reason.value=typeof confirm.reason==='string'?confirm.reason:'';
   const needsReason=security.requiresReason===true;
   if(needsReason){dialog.append(el('label',{class:'sp-field'},el('span',{text:'Reason'}),reason));reason.addEventListener('input',()=>{remember({securityConfirm:{...confirm,reason:reason.value}});update();});}
   const submit=writeButton(kind==='reset_password'?'Confirm recovery email':'Confirm 2FA reset','tw2-confirm-security-'+kind,onSecurityAction,()=>({userKey:user.key,action:kind,expectedRevision:revision,reason:reason.value.trim()}),can(kind));
   function update(){submit.disabled=!can(kind)||needsReason&&!reason.value.trim()||kind==='reset_mfa'&&!text(security.mfaEffect);}
   update();dialog.append(el('div',{class:'tw2-row-actions'},submit,button('Cancel','tw2-cancel-security',()=>remember({securityConfirm:null}),{disabled:busy})));box.append(dialog);
  }
  if(text(securityState.message))box.append(el('p',{class:'sp-status',role:'status',text:text(securityState.message)}));return box;
 }
 function userDetail(user){
  const card=el('section',{class:'sp-card tw2-user-detail','aria-label':'Selected user'});
  if(!user){card.append(el('h2',{text:'Select a user'}),el('p',{class:'sp-help',text:'Choose a person to review account setup, company roles and available actions.'}));return card;}
  card.append(el('h2',{text:userName(user),tabindex:'-1','data-settings-focus':'tw2-user-detail','data-user-key':user.key}),el('p',{class:'sp-help',text:userEmail(user)}));
  const statuses=el('div',{class:'tw2-badges'});
  if(text(user.statusLabel))statuses.append(badge(user.statusLabel));
  if(text(user.accessLabel))statuses.append(badge(user.accessLabel));
  if(text(user.globalRoleLabel))statuses.append(badge(user.globalRoleLabel));
  card.append(statuses);appendSlot(card,slots.invitationWindow);
  const setup=el('details',{class:'tw2-subsection'},el('summary',{text:'Setup and invitation recovery'}));appendSlot(setup,slots.userActions);card.append(setup);
  card.append(assignmentTable(user),securityActions(user));return card;
 }
 function inviteForm(){
  const callback=onInvite,eligible=actor.canInvite===true;
  const form=el('form',{class:'sp-card tw2-invite'});form.noValidate=true;
  const email=el('input',{type:'email',name:'email',autocomplete:'email',maxLength:254,placeholder:'name@company.com','aria-label':'User email','data-settings-field':'tw2-invite-email',disabled:locked});email.value=current.inviteEmail;
  email.addEventListener('input',()=>remember({inviteEmail:email.value}));
  const send=el('button',{type:'submit',class:'sp-primary',text:'Create and invite',disabled:locked||!eligible||typeof callback!=='function','data-write-control':'true','data-settings-action':'tw2-invite-submit'});
  const feedback=el('p',{class:'tw2-warning',role:'alert',hidden:true});
  form.append(el('label',{class:'sp-field'},el('span',{text:'Email'}),email),el('div',{class:'tw2-row-actions'},send,button('Cancel','tw2-invite-close',()=>remember({inviteOpen:false}),{disabled:busy})),el('p',{class:'sp-help',text:'Sends an individual activation email. New users start with No access and choose their own password and 2FA.'}),feedback);
  form.addEventListener('submit',event=>{
   event.preventDefault();if(send.disabled||submitted)return;const value=email.value.trim().toLowerCase();
   if(!value||value.length>254||/[\u0000-\u001f\u007f]/.test(value)||!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value)){feedback.textContent='Enter a valid email address.';feedback.hidden=false;email.focus();return;}write(callback,{email:value});
  });return form;
 }
 function rolePlan(){
  const selected=profileMap.get(current.selectedProfileId),editor=object(snapshot.permissionEditor)?snapshot.permissionEditor:null;
  const matches=editor&&(editor.profileId??null)===(current.roleDraft?.profileId??selected?.id??null);
  if(current.roleDraft)return {...current.roleDraft,allowedFirms:unique(current.roleDraft.allowedFirms),permissions:permissions(current.roleDraft.permissions)};
  if(!selected)return null;
  return {profileId:selected.id,expectedRevision:selected.revision,label:selected.label,description:text(selected.description),level:text(selected.level),allowedFirms:unique(selected.allowedFirms),permissions:permissions(selected.permissions||matches&&editor.rows?.map(row=>({key:row.key,allowed:row.allowed===true})))};
 }
 function roleEditorState(){
  const plan=rolePlan(),profile=plan?.profileId?profileMap.get(plan.profileId):null,editor=object(snapshot.permissionEditor)?snapshot.permissionEditor:null;
  const matches=Boolean(plan&&editor&&(editor.profileId??null)===(plan.profileId??null)&&editor.expectedRevision===plan.expectedRevision);
  const canEdit=Boolean(plan&&!locked&&(plan.profileId?profile?.canEdit===true:actor.canCreateProfile===true)&&rev(plan.expectedRevision)&&matches&&editor.canEdit===true);
  const stale=Boolean(plan?.profileId&&profile&&profile.revision!==plan.expectedRevision);
  return {plan,profile,editor:matches?editor:null,canEdit:canEdit&&!stale,stale};
 }
 function beginProfile(profile=null){
  if(locked)return;
  if(profile&&profile.canEdit!==true||!profile&&actor.canCreateProfile!==true)return;
  remember({selectedProfileId:profile?.id||null,roleDraft:profile?{profileId:profile.id,expectedRevision:profile.revision,label:profile.label,description:text(profile.description),level:text(profile.level),allowedFirms:unique(profile.allowedFirms),permissions:permissions(profile.permissions)}:{profileId:null,expectedRevision:0,label:'',description:'',level:'',allowedFirms:[],permissions:[]},archiveConfirmId:null});
 }
 function savePlanBlock(callback,kind){
  const{plan,profile,editor,canEdit,stale}=roleEditorState(),box=el('div',{class:'tw2-role-save'});
  if(!plan)return box;
  const key=teamRoleDraftKey(plan),preview=object(editor?.preview)?editor.preview:null;
  const previewMatches=Boolean(preview?.status==='ready'&&(preview.profileId??null)===(plan.profileId??null)&&preview.expectedRevision===plan.expectedRevision&&preview.draftKey===key),matching=previewMatches&&preview.canSave===true;
  const valid=Boolean(text(plan.label)&&text(plan.label).length<=80&&text(plan.description).length<=500&&text(plan.level)&&levels.some(level=>level.key===plan.level&&(plan.profileId!==null||level.canCreate!==false&&level.key!=='no_access'))&&plan.allowedFirms.length&&plan.allowedFirms.every(firm=>companyMap.has(firm)));
  if(stale)box.append(el('p',{class:'tw2-warning',text:'This role changed after editing started. Discard this draft and review it again.'}));
  box.append(button('Preview affected assignments','tw2-preview-'+kind,()=>{if(canEdit&&valid&&typeof onPreviewProfile==='function')onPreviewProfile({...plan,draftKey:key});},{disabled:!canEdit||!valid||typeof onPreviewProfile!=='function'}));
  if(preview?.status==='loading')box.append(el('p',{class:'sp-help',role:'status',text:'Loading the preview…'}));
  else if(preview?.status==='ready'){
   box.append(el('div',{class:'tw2-preview'},el('strong',{text:matching?'Preview matches this draft':previewMatches?'This draft has restrictions to resolve':'Preview is out of date'}),Number.isSafeInteger(preview.affectedCount)?el('p',{class:'sp-help',text:preview.affectedCount+' affected '+(preview.affectedCount===1?'user':'users')}):null));
   if(Array.isArray(preview.assignments)&&preview.assignments.length)box.lastElementChild.append(el('ul',{},...preview.assignments.map(row=>el('li',{text:typeof row==='string'?row:[text(row.userLabel),text(row.companyLabel),text(row.effect)].filter(Boolean).join(' · ')}))));
  }
  const save=writeButton(plan.profileId?'Save role':'Create role','tw2-save-'+kind,callback,()=>({...plan,draftKey:key,previewId:preview?.previewId??null}),canEdit&&valid&&matching);
  box.append(el('div',{class:'tw2-row-actions'},save,button('Discard draft','tw2-discard-role',()=>remember({roleDraft:null,archiveConfirmId:null}),{disabled:busy||!current.roleDraft})));
  return box;
 }
 function profileSelector(){
  const select=el('select',{'aria-label':'Role profile','data-settings-field':'tw2-profile-selector',disabled:busy});
  select.append(el('option',{value:'',text:'Select a role'}),...profiles.map(profile=>el('option',{value:profile.id,text:profile.label+(profile.archived?' · Archived':'')})));select.value=current.selectedProfileId||'';
  select.addEventListener('change',()=>{if(!busy)remember({selectedProfileId:select.value||null,roleDraft:null,archiveConfirmId:null});});return select;
 }
 if(current.tab==='users'){
  const search=el('input',{type:'search',placeholder:'Filter this page','aria-label':'Filter users on this page',maxLength:254,'data-settings-field':'tw2-user-search',disabled:busy});search.value=current.query;
  const lookupEmail=()=>search.value.trim().toLowerCase(),validLookup=()=>{const value=lookupEmail();return value.length<=254&&!/[\u0000-\u001f\u007f]/.test(value)&&/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value);};
  const lookup=button('Find by email','tw2-user-email-lookup',()=>{if(!validLookup()||typeof onLookupUser!=='function')return;lookup.disabled=true;try{const result=onLookupUser({email:lookupEmail()});if(result&&typeof result.catch==='function')result.catch(()=>{});}catch{}},{disabled:busy||typeof onLookupUser!=='function'||!validLookup()});
  search.addEventListener('input',()=>{lookup.disabled=busy||typeof onLookupUser!=='function'||!validLookup();remember({query:search.value});});
  panel.append(el('div',{class:'tw2-toolbar'},search,el('div',{class:'tw2-row-actions'},lookup,
   button('Create / invite user','tw2-invite-open',()=>remember({inviteOpen:true}),{primary:true,disabled:locked||actor.canInvite!==true||typeof onInvite!=='function'}))));
  if(current.inviteOpen)panel.append(inviteForm());
  const body=el('tbody'),query=current.query.trim().toLowerCase(),visible=users.filter(user=>(userName(user)+' '+text(user.email)).toLowerCase().includes(query));
  for(const user of visible){
   const summary=text(user.teamsSummary)||rows(user.assignments).map(row=>companyMap.get(row.companyKey)?.label).filter(Boolean).join(', ')||'Not assigned';
   body.append(el('tr',{class:user.key===current.selectedUserKey?'is-selected':''},el('td',{},el('strong',{text:userName(user)}),el('small',{text:userEmail(user)})),el('td',{text:text(user.statusLabel)||'Not provided'}),el('td',{text:summary}),el('td',{},button('View','tw2-view-user-'+encodeURIComponent(user.key),()=>chooseUser(user.key),{disabled:busy}))));
  }
  const roster=el('section',{class:'sp-card tw2-roster','aria-label':'All platform users'},el('h2',{text:'Users'}));
  if(visible.length)roster.append(el('div',{class:'tw2-scroll tw2-roster-scroll',tabIndex:0},el('table',{class:'tw2-table'},el('thead',{},el('tr',{},...['Name / email','Status','Teams','Actions'].map(label=>el('th',{scope:'col',text:label})))),body)));
  else roster.append(el('p',{class:'sp-empty',text:users.length?'No matching users on this page.':'No users are listed on this page.'}));
  const paging=el('div',{class:'tw2-paging'});
  if(Number.isSafeInteger(page.totalCount))paging.append(el('span',{class:'sp-help',text:page.totalCount+' users'}));
  paging.append(button('Previous','tw2-page-previous',()=>onPageChange?.({cursor:page.previousCursor,direction:'previous'}),{disabled:busy||!page.previousCursor||typeof onPageChange!=='function'}),button('Next','tw2-page-next',()=>onPageChange?.({cursor:page.nextCursor,direction:'next'}),{disabled:busy||!page.nextCursor||typeof onPageChange!=='function'}));roster.append(paging);
  panel.append(el('div',{class:'tw2-users-layout'},roster,userDetail(canonicalUser)));
 }else if(current.tab==='teams'){
  const picker=el('select',{'aria-label':'Company team','data-settings-field':'tw2-company-selector',disabled:busy});
  picker.append(el('option',{value:'',text:'Select a company'}),...companies.map(company=>el('option',{value:company.key,text:company.label})));picker.value=current.selectedCompanyKey||'';
  picker.addEventListener('change',()=>remember({selectedCompanyKey:picker.value||null}));panel.append(el('div',{class:'tw2-toolbar'},picker));
  const company=companyMap.get(current.selectedCompanyKey),card=el('section',{class:'sp-card'});
  if(!company)card.append(el('h2',{text:'Company membership'}),el('p',{class:'sp-help',text:'Select a company to review its current membership.'}));
  else{
   card.append(el('h2',{text:company.label}));
   const membership=rows(snapshot.teamMemberships).filter(row=>row.companyKey===company.key);
   if(!membership.length)card.append(el('p',{class:'sp-empty',text:'No memberships are available for this company.'}));
   else card.append(el('div',{class:'tw2-scroll',tabIndex:0},el('table',{class:'tw2-table'},el('thead',{},el('tr',{},...['User','Role','Effective access',''].map(label=>el('th',{scope:'col',text:label})))),el('tbody',{},...membership.map(row=>el('tr',{},el('td',{},el('strong',{text:text(row.userLabel)||text(row.email)}),el('small',{text:text(row.email)})),el('td',{text:text(row.roleLabel)||'Not provided'}),el('td',{text:text(row.accessLabel)||'Not provided'}),el('td',{},button('View user','tw2-team-user-'+encodeURIComponent(row.userKey),()=>chooseUser(row.userKey),{disabled:busy||!text(row.userKey)}))))))));
  }const paging=el('div',{class:'tw2-paging'},el('span',{class:'sp-help',text:'Company members on this page'}),button('Previous','tw2-team-page-previous',()=>onPageChange?.({cursor:page.previousCursor,direction:'previous'}),{disabled:busy||!page.previousCursor||typeof onPageChange!=='function'}),button('Next','tw2-team-page-next',()=>onPageChange?.({cursor:page.nextCursor,direction:'next'}),{disabled:busy||!page.nextCursor||typeof onPageChange!=='function'}));card.append(paging);panel.append(card);
 }else if(current.tab==='roles'){
  panel.append(el('div',{class:'tw2-toolbar'},el('h2',{text:'Role profiles'}),button('Create custom role','tw2-create-profile',()=>beginProfile(),{primary:true,disabled:locked||actor.canCreateProfile!==true||typeof onSaveProfile!=='function'})));
  const list=el('section',{class:'sp-card tw2-profile-list','aria-label':'Role profiles'});
  for(const profile of profiles){
   const row=el('div',{class:'tw2-profile-row'+(profile.id===current.selectedProfileId?' is-selected':'')},el('div',{},el('strong',{text:profile.label}),el('p',{class:'sp-help',text:text(profile.description)})),el('div',{class:'tw2-badges'},badge(profile.builtin?'Built in':'Custom'),profile.archived?badge('Archived'):null));
   row.append(button('View','tw2-view-profile-'+profile.id,()=>remember({selectedProfileId:profile.id,roleDraft:null,archiveConfirmId:null}),{disabled:busy}));list.append(row);
  }
  const detail=el('section',{class:'sp-card tw2-role-detail'}),selected=profileMap.get(current.selectedProfileId),state=roleEditorState(),plan=state.plan;
  if(!selected&&!current.roleDraft)detail.append(el('h2',{text:'Select a role'}),el('p',{class:'sp-help',text:'Role profiles define access per company.'}));
  else{
   detail.append(el('h2',{text:plan?.profileId?plan.label:'New custom role'}));
   if(!current.roleDraft&&selected)detail.append(el('p',{class:'sp-help',text:text(selected.description)}),el('div',{class:'tw2-row-actions'},
    button('Edit profile','tw2-edit-profile',()=>beginProfile(selected),{disabled:locked||selected.canEdit!==true}),
    button('Access and permissions','tw2-open-permissions',()=>remember({tab:'access'}),{disabled:busy}),
    button('Archive','tw2-archive-open',()=>remember({archiveConfirmId:selected.id}),{disabled:locked||selected.canArchive!==true||typeof onArchiveProfile!=='function'})));
   if(current.roleDraft&&plan){
    const canWrite=!locked&&(plan.profileId?selected?.canEdit===true:actor.canCreateProfile===true);
    const label=el('input',{type:'text',maxLength:80,'aria-label':'Role name','data-settings-field':'tw2-role-name',disabled:!canWrite});label.value=plan.label||'';
    const description=el('textarea',{maxLength:500,rows:3,'aria-label':'Role description','data-settings-field':'tw2-role-description',disabled:!canWrite});description.value=plan.description||'';
    const level=el('select',{'aria-label':'Company role level','data-settings-field':'tw2-role-level',disabled:!canWrite});level.append(el('option',{value:'',text:'Select a level'}),...levels.filter(item=>plan.profileId!==null||item.canCreate!==false&&item.key!=='no_access').map(item=>el('option',{value:item.key,text:item.label})));level.value=plan.level||'';
    const update=patch=>remember({roleDraft:{...rolePlan(),...patch}});
    label.addEventListener('input',()=>update({label:label.value}));description.addEventListener('input',()=>update({description:description.value}));level.addEventListener('change',()=>{const plan=rolePlan();const patch={level:level.value};if(level.value==='no_access'){const keys=unique([...permissions(plan.permissions).map(item=>item.key),...rows(snapshot.permissionEditor?.rows).map(item=>item.key)]);patch.permissions=keys.map(key=>({key,allowed:false}));}update(patch);});
    const firms=el('fieldset',{class:'tw2-firm-checks'},el('legend',{text:'Allowed companies'}));
    for(const company of companies){const checkbox=el('input',{type:'checkbox',checked:plan.allowedFirms.includes(company.key),disabled:!canWrite,'data-settings-field':'tw2-role-firm-'+company.key});checkbox.addEventListener('change',()=>{const next=new Set(rolePlan().allowedFirms);if(checkbox.checked)next.add(company.key);else next.delete(company.key);update({allowedFirms:[...next].sort()});});firms.append(el('label',{},checkbox,el('span',{text:company.label})));}
    detail.append(el('div',{class:'tw2-fields'},el('label',{class:'sp-field'},el('span',{text:'Name'}),label),el('label',{class:'sp-field'},el('span',{text:'Level'}),level),el('label',{class:'sp-field tw2-wide'},el('span',{text:'Description'}),description)),firms,button('Edit permissions','tw2-edit-permissions',()=>remember({tab:'access'}),{disabled:busy}),savePlanBlock(onSaveProfile,'profile'));
   }
   if(selected&&current.archiveConfirmId===selected.id){
    const confirm=el('div',{class:'tw2-confirm',role:'group','aria-label':'Confirm role archive'},el('strong',{text:'Archive '+selected.label+'?'}),text(selected.archiveEffect)?el('p',{class:'sp-help',text:selected.archiveEffect}):el('p',{class:'sp-help',text:'Review whether this role can be archived.'}));
    confirm.append(el('div',{class:'tw2-row-actions'},writeButton('Confirm archive','tw2-archive-confirm',onArchiveProfile,{profileId:selected.id,expectedRevision:selected.revision},selected.canArchive===true&&rev(selected.revision)),button('Cancel','tw2-archive-cancel',()=>remember({archiveConfirmId:null}),{disabled:busy})));detail.append(confirm);
   }
  }
  panel.append(el('div',{class:'tw2-role-layout'},list,detail));
 }else{
  panel.append(el('div',{class:'tw2-toolbar'},profileSelector()));
  const card=el('section',{class:'sp-card'}),state=roleEditorState(),plan=state.plan;
  if(!plan){card.append(el('h2',{text:'Access and permissions'}),el('p',{class:'sp-help',text:'Select a role profile to review its current permissions and limits.'}));panel.append(card);return root;}
  card.append(el('h2',{text:plan.label||'New custom role'}),el('p',{class:'sp-help',text:'Edit available permissions within this role level. Preview affected assignments before saving.'}));
  const capabilityRows=rows(state.editor?.rows),configured=new Map(permissions(plan.permissions).map(item=>[item.key,item.allowed]));
  const body=el('tbody');
  for(const row of capabilityRows){
   if(!object(row)||!text(row.key))continue;
   const allowed=configured.has(row.key)?configured.get(row.key):row.allowed===true,supported=row.supported===true,ceiling=row.ceiling===true;
   const checkbox=el('input',{type:'checkbox',checked:allowed,disabled:!state.canEdit||plan.level==='no_access'||!supported||row.editable!==true||!ceiling&&!allowed,'aria-label':text(row.label)||row.key,'data-settings-field':'tw2-capability-'+row.key,'data-write-control':'true'});
   checkbox.addEventListener('change',()=>{
    if(!state.canEdit||plan.level==='no_access'||!supported||row.editable!==true)return;if(checkbox.checked&&!ceiling){checkbox.checked=false;return;}
    const currentPlan=rolePlan(),map=new Map(permissions(currentPlan.permissions).map(item=>[item.key,item.allowed]));map.set(row.key,checkbox.checked===true);
    remember({roleDraft:{...currentPlan,permissions:[...map].map(([key,allowed])=>({key,allowed})).sort((a,b)=>a.key.localeCompare(b.key))}});
   });
   body.append(el('tr',{},el('td',{},el('strong',{text:text(row.label)||row.key}),text(row.group)?el('small',{text:row.group}):null),el('td',{},checkbox),el('td',{text:supported?'Available':'Not available'}),el('td',{text:!supported?'Not enabled':typeof row.effective==='boolean'?(row.effective?'Enabled':'Not enabled'):'Unavailable'}),el('td',{text:supported?(ceiling?'Allowed for this level':'Restricted for this level'):'Unavailable'}),el('td',{text:text(row.reason)||''})));
  }
  if(capabilityRows.length)card.append(el('div',{class:'tw2-scroll',tabIndex:0},el('table',{class:'tw2-table tw2-permission-table'},el('thead',{},el('tr',{},...['Permission','Selected','Availability','Effective access','Role limit','Details'].map(label=>el('th',{scope:'col',text:label})))),body)));
  else card.append(el('p',{class:'sp-empty',text:'Current permissions are unavailable.'}));
  card.append(savePlanBlock(onSavePermissions,'permissions'));panel.append(card);
 }
 return root;
}
