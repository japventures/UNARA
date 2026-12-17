"""Deterministic cache replay. Pass the path of a local checkout of 6646a6b."""
import os
import runpy
import sys
from pathlib import Path
from urllib.parse import urlparse
from playwright.sync_api import sync_playwright, expect

here = Path(__file__).resolve().parent
sdk = runpy.run_path(str(here / 'settings-navigation.py'))['sdk']
old = (Path(sys.argv[1]) / 'dist').resolve()
new = (here.parent / 'dist').resolve()
origin = 'http://127.0.0.1:56392'
assert 'Portal 1.3.6' in (old / 'portal/index.html').read_text()

def check(browser, width, via_notice):
    page = browser.new_page(viewport={'width':width, 'height':790},
                            has_touch=width<500, service_workers='block')
    cache, errors, reused, fresh = {}, [], set(), set()
    base = old
    page.on('pageerror', lambda e: errors.append(str(e)))
    def serve(route):
        url = urlparse(route.request.url)
        if url.scheme+'://'+url.netloc != origin:
            errors.append(url.hostname)
            return route.abort()
        path = (base / url.path.lstrip('/')).resolve()
        if path.is_dir():
            path = path / 'index.html'
        if not path.is_file() or base not in path.parents:
            errors.append(url.path)
            return route.abort()
        if path.name.startswith('supabase-js-'):
            return route.fulfill(body=sdk, content_type='text/javascript')
        if path.suffix in ('.css','.mjs'):
            key = route.request.url
            if base==new and key in cache:
                reused.add(path.name)
                if cache[key]!=path.read_bytes():
                    errors.append('stale '+key)
            else:
                cache[key]=path.read_bytes()
                if base==new:
                    fresh.add(path.name)
            mime='text/javascript' if path.suffix=='.mjs' else 'text/css'
            return route.fulfill(body=cache[key],content_type=mime)
        route.fulfill(path=str(path))
    page.route('**/*', serve)
    page.set_default_timeout(6500)
    page.goto(origin+'/portal/')
    home = page.get_by_text('Requiere atención',exact=True)
    home.wait_for()
    version = page.locator('.unara-rail-version')
    expect(version).to_have_text('v1.3.6')
    base = new
    if via_notice:
        page.evaluate("""() => {
            const prev = Date.now
            Date.now = () => prev()+310000
            window.dispatchEvent(new Event('online'))
        }""")
        link=page.locator('.unara-release-notice a')
        expect(link).to_have_attribute('href',origin+'/portal/?v=1.3.8')
        link.click()
    else:
        page.reload()
    expect(version).to_have_text('v1.3.8')
    home.wait_for()
    assert reused, 'no cache hits'
    needed={'portal-shell.mjs','scoped-portal-v2.mjs','bootstrap.mjs','app.mjs','portal.mjs','client-data.mjs','client-admin.mjs','client-view.mjs','release-notice.mjs'}
    assert not errors and needed<=fresh, (errors,needed-fresh)
    page.locator('.unara-account').click()
    target=page.get_by_role('button',name='Settings',exact=True)
    if width<500:
        target.tap()
    else:
        target.hover()
        page.mouse.down()
        page.evaluate('window.finishRead()')
        page.evaluate('new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)))')
        page.mouse.up()
    expect(page.locator('.unara-settings-heading h1')).to_have_text('Perfil')
    expect(page.locator('input[name="first_name"]')).to_be_editable()
    expect(page.locator('input[name="effective_access"]')).to_have_value('Permisos por empresa')
    page.get_by_role('button',name='Volver al portal').click()
    home.wait_for()
    assert not errors, errors
    print('PASS','notice' if via_notice else 'reload',width,len(reused),'reused assets',flush=True)
    page.close()

with sync_playwright() as pw:
    browser=pw.chromium.launch(executable_path=os.getenv('CHROMIUM'))
    for width in (1280,390):
        for notice in (True,False):
            check(browser,width,notice)
    browser.close()
