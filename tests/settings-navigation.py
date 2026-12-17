"""Run with python tests/settings-navigation.py after installing Playwright and Chromium.
Optional argument: path to another UNARA checkout for comparison. No external network.
"""
from pathlib import Path
from urllib.parse import urlparse
import os
import sys

from playwright.sync_api import sync_playwright, expect

# Only the SDK boundary is simulated. Load the actual index, bootstrap and portal modules.
sdk = """export function createClient(){
const id="11111111-2222-4444-8555-000000000001",user={id,email:'test1@example.invalid',is_anonymous:false,user_metadata:{}};
const ok=data=>({data,error:null}),time=()=>new Date().toISOString();
const firms=['vision_accounts','legalkey','northreach','amplify','umber','smartketing','casa_norte'];
const au={getUser:async()=>ok({user}),getSession:async()=>ok({session:{user}}),getClaims:async()=>ok({claims:{sub:id,aal:'aal2',session_id:id}}),onAuthStateChange:()=>({data:{subscription:{unsubscribe(){}}}}),mfa:{getAuthenticatorAssuranceLevel:async()=>ok({currentLevel:'aal2'}),listFactors:async()=>ok({totp:[{id,status:'verified'}]})}};
return {auth:au,functions:{invoke:async()=>({error:{}})},from(){throw Error('unexpected table')},storage:{from(){return {download:async()=>({error:{message:'not found'}})}}},rpc:async(name,args)=>{
if(name==='unara_v1_session_window')return ok({active:true,server_now:time(),expires_at:new Date(Date.now()+3600000).toISOString()});
if(name.endsWith('team_v2_self_access'))return ok({schema_version:1,user_id:id,kind:'scoped',activation_ready:true,subject_revision:1,permission_fingerprint:'b'.repeat(64),server_now:time(),memberships:firms.map(firm_key=>({firm_key,role_id:id,role_revision:1,level:'company_admin',capabilities:['operations.read','tasks.status.write','clients.read','members.assign']}))});
if(name.endsWith('team_v2_workspace_canonical'))return ok({schema_version:1,firm_key:args.p_firm_key,server_now:time(),projects:[],services:[],stages:[],tasks:[],clients:[]});
if(name.includes('operational_tasks_')){
const info={schema_version:1,owner_id:id,firm_key:args.p_firm_key,permission_fingerprint:'b'.repeat(64),can_read:true,can_change_status:true,can_manage_operational_tasks:true,server_now:time()};
return ok(name.includes('read_v1')?{...info,complete:true,tasks:[],projects:[],assignee_options:[]}:info)
}
if(name.endsWith('profile_photo_load'))await new Promise(resolve=>window.finishRead=resolve);
return {error:{code:'42501'}}
}}}"""

def check(browser, case):
    mobile = case == 'touch'
    page = browser.new_page(viewport={'width': 390 if mobile else 1280, 'height': 700},
                            has_touch=mobile, service_workers='block')
    errors = []
    page.on('console',lambda m:errors.append(m.text[:180]) if m.type=='error' and 'Content Security Policy' in m.text else None)
    page.on('pageerror', lambda e: errors.append(str(e)))

    def serve(route):
        url = urlparse(route.request.url)
        if url.hostname != '127.0.0.1':
            return route.abort()
        src = (base / url.path.lstrip('/')).resolve()
        if src.is_dir():
            src = src / 'index.html'
        if not src.is_file() or base not in src.parents:
            return route.abort()
        if src.name.startswith('supabase-js-'):
            mock = sdk
            if case in ('workspace_error', 'workspace_loading'):
                result = "return {error:{code:'PGRST202'}};" if case == 'workspace_error' else "return new Promise(()=>{});"
                marker = "if(name.endsWith('team_v2_workspace_canonical'))"
                mock = sdk.replace(marker, marker + result + "\n" + marker)
            return route.fulfill(body=mock, content_type='text/javascript')
        route.fulfill(path=str(src), content_type='text/javascript' if src.suffix == '.mjs' else None)

    page.route('**/*', serve)
    page.set_default_timeout(3500)
    page.goto('http://127.0.0.1:56392/portal/')
    heading = {'workspace_error': 'Actualiza tu acceso', 'workspace_loading': 'Cargando tu espacio'}.get(case, 'Requiere atención')
    home = page.get_by_text(heading, exact=True).first
    home.wait_for()
    account = page.locator('.unara-account')
    target = page.get_by_role('button', name='Settings', exact=True)
    profile = page.locator('.unara-settings-heading h1')
    expect(account).to_contain_text('Admin')
    page.evaluate('window.scrollTo(0, document.body.scrollHeight)')
    if case in ('click', 'keyboard'):
        page.evaluate('window.finishRead()')
    account.click()
    expect(target).to_be_visible()
    if case in ('delayed', 'cancel', 'space', 'enter'):
        initial = target.element_handle()
        if case in ('delayed', 'cancel'):
            target.hover()
            page.mouse.down()
        if case == 'space':
            page.keyboard.down('Space')
        page.evaluate('window.finishRead()')
        page.evaluate('new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(()=>resolve())))')
        if case == 'space':
            page.keyboard.up('Space')
        elif case == 'enter':
            initial.wait_for_element_state('hidden')
            expect(target).to_be_focused()
            page.keyboard.press('Enter')
        else:
            if case == 'cancel':
                page.mouse.move(1100, 50)
            page.mouse.up()
            if case == 'cancel':
                initial.wait_for_element_state('hidden')
                expect(profile).to_have_count(0)
                page.keyboard.press('Escape')
                expect(target).to_be_hidden()
                account.click()
                target.click()
    elif case == 'keyboard':
        expect(target).to_be_focused()
        page.keyboard.press('Enter')
    elif mobile:
        target.tap()
    else:
        target.click()
    expect(profile).to_have_text('Perfil', timeout=1800)
    expect(profile).to_be_in_viewport()
    first = page.locator('input[name="first_name"]')
    expect(first).to_be_editable()
    first.fill('Prueba')
    expect(first).to_have_value('Prueba')
    expect(page.locator('input[name="effective_access"]')).to_have_value('Permisos por empresa')
    page.get_by_role('button', name='Volver al portal').click()
    home.wait_for()
    assert not errors, errors
    page.close()

if __name__ == '__main__':
    base = ((Path(sys.argv[1]) if len(sys.argv) > 1 else Path(__file__).resolve().parents[1]) / 'dist').resolve()
    with sync_playwright() as pw:
        for case in sys.argv[2:] or ('delayed', 'click', 'keyboard', 'enter', 'space', 'cancel', 'touch', 'workspace_error', 'workspace_loading'):
            browser = pw.chromium.launch(executable_path=os.getenv('CHROMIUM'))
            try:
                check(browser, case)
                print('PASS', case, flush=True)
            finally:
                browser.close()
