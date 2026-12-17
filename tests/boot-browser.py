"""Boot the shipped HTML and SDK through a local asset router. Never contact external hosts."""
import os,sys
from pathlib import Path
from urllib.parse import urlparse
from playwright.sync_api import sync_playwright,expect

base=((Path(sys.argv[1]) if len(sys.argv)>1 else Path(__file__).resolve().parents[1])/'dist').resolve()
with sync_playwright() as pw:
    b=pw.chromium.launch(executable_path=os.getenv("CHROMIUM"))
    page=b.new_page(service_workers="block")
    errors=[]
    page.on('pageerror',lambda e:errors.append(str(e)))
    page.on('console',lambda m:errors.append(m.text[:120]) if m.type=='error' else None)
    def route(r):
        url=urlparse(r.request.url)
        if url.hostname!='127.0.0.1':
            errors.append('external request')
            return r.abort()
        f=(base/url.path.lstrip('/')).resolve()
        if f.is_dir():f=f/'index.html'
        if base not in f.parents or not f.is_file():
            errors.append(url.path)
            return r.abort()
        r.fulfill(path=str(f),content_type='text/javascript' if f.suffix=='.mjs' else None)
    page.route('**/*',route)
    try:
        for width in (1280,390):
            page.set_viewport_size({'width':width,'height':780})
            page.goto('http://127.0.0.1:56392/portal/')
            expect(page.get_by_role('button',name='Entrar',exact=True)).to_be_enabled(timeout=4000)
            assert not errors,errors
            print('PASS signed out',width,page.title())
    finally:
        if errors:print(errors[:3])
        print(page.locator('body').inner_text()[:142])
        b.close()
