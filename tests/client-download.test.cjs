const {test} = require('node:test');
const assert = require('node:assert/strict');

async function setup() {
  const {createClientData} = await import('../dist/portal/v1/1.5.43/client-data.mjs');
  const user_id = '00000000-0000-4000-8000-000000000001';
  const project_id = '00000000-0000-4000-8000-000000000002';
  const id = '00000000-0000-4000-8000-000000000003';
  const doc = {id, project_id, service_id:null, file_name:'test.pdf', title:'Test1',
    media_type:'application/pdf', size_bytes:3, bucket_id:'unara-v1-private',
    object_path:project_id+'/'+id+'/test.pdf', active:true, shared_with_client:true};
  const tables = {
    project_members:[{user_id,project_id,active:true}],
    projects:[{id:project_id,title:'Test1',status:'active',development_route:null,disposition:'retain'}],
    services:[], client_task_shares:[], documents:[doc]
  };
  const reads = [];
  const api = createClientData({
    from(name) {
      let data = tables[name.replace(/^unara_v1_/,'')].map(row=>({...row}));
      return {select(){return this},order(){return this},in(){return this},
        eq(key,value){data=data.filter(r=>r[key]===value);return this},get data(){return data}};
    },
    storage:{from(bucket){return {async download(path){
      reads.push([bucket,path]);
      return {data:new Blob(['abc'],{type:'application/pdf'})};
    }}}}
  });
  const loaded = await api.load(user_id);
  return {fetch:()=>api.downloadDocument(loaded.documents[0]), doc, tables, reads};
}
test('shared private file uses the active Storage policy and original path',async()=>{
  const {fetch,doc,reads}=await setup();
  assert.equal(await (await fetch()).text(),'abc');
  assert.deepEqual(reads,[[doc.bucket_id,doc.object_path]]);
});
for(const change of ['hidden','unshared','inactive','replaced']) {
  test('old listing prevents a download after the document is '+change,async()=>{
    const {fetch,doc,tables,reads}=await setup();
    if(change==='hidden') tables.documents=[];
    if(change==='unshared') doc.shared_with_client=false;
    if(change==='inactive') doc.active=false;
    if(change==='replaced') doc.object_path='different';
    await assert.rejects(fetch,/expediente/);
    assert.deepEqual(reads,[]);
  });
}
