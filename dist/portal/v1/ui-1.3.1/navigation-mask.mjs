// Only non-mutating navigation can survive the session continuity check.
// The auth controller alone decides if the same session and permissions survived.
import {createContinuityMask} from '../1.5.31/auth-continuity.mjs'
const links=[
 'button.unara-account','button[data-profile-navigation]','button.unara-rail-link[data-nav]',
 'button[data-am-section]','button.pg-line','button.pg-title-button','button.d-lane',
 '.unara-admin-home .d-tabs button','.unara-admin-home button.d-kpi'
].join(',')
export function navigationMask(root){
 const mask=createContinuityMask(root),doc=root.ownerDocument,win=doc.defaultView
 let press,ready=false,active=false,watch,timer
 function clear(){
  press=null;ready=false;watch?.abort();watch=null
  win.clearTimeout(timer)
 }
 function pick(x,y){
  const matches=Array.from(root.querySelectorAll(links)).filter(n=>{
   if(n.disabled||n.matches(':disabled,[aria-disabled=true]')||n.closest('[hidden]'))return false
   const r=n.getBoundingClientRect()
   return x>=r.left&&x<r.right&&y>=r.top&&y<r.bottom
  })
  return matches.length===1?matches[0]:null
 }
 function apply(){
  if(!ready||!press?.released)return
  const {x,y,node,caption}=press
  clear()
  if(!doc.hasFocus()||doc.hidden||root.inert||!root.isConnected||!node.isConnected||
    !root.contains(node)||node.textContent!==caption||pick(x,y)!==node||
    !node.contains(doc.elementFromPoint(x,y)))return
  node.click()
 }
 function down(ev){
  if(press||!active||!ev.isTrusted||ev.button!==0||!ev.isPrimary||ev.ctrlKey||ev.altKey||ev.metaKey||ev.shiftKey||
     !ev.target.matches('.unara-continuity-mask')||doc.querySelector('dialog[open]')){clear();return}
  const x=ev.clientX,y=ev.clientY,node=pick(x,y)
  if(!node)return
  press={node,x,y,caption:node.textContent,id:ev.pointerId}
  timer=win.setTimeout(clear,3500)
 }
 function up(ev){
  if(!press||!ev.isTrusted||ev.pointerId!==press.id||Math.hypot(ev.clientX-press.x,ev.clientY-press.y)>6||
   ev.button!==0||pick(ev.clientX,ev.clientY)!==press.node){clear();return}
  press.released=true
  if(ready)win.setTimeout(apply,0)
 }
 function show(){
  if(active)return
  clear();active=true
  if(!root.inert){
   watch=new AbortController()
   const opts={capture:true,signal:watch.signal}
   doc.addEventListener('pointerdown',down,opts)
   doc.addEventListener('pointerup',up,opts)
   doc.addEventListener('pointercancel',clear,opts)
   doc.addEventListener('keydown',clear,opts)
   win.addEventListener('blur',clear,opts)
   doc.addEventListener('visibilitychange',clear,opts)
  }
  mask.show()
 }
 function hide(same=false){
  active=false;mask.hide(same)
  if(!same||!press){clear();return}
  ready=true
  queueMicrotask(apply)
 }
 return {show,hide,isShown:mask.isShown,dispose(){active=false;clear();mask.dispose()}}
}
