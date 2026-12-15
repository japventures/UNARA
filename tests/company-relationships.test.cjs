const test = require('node:test');
const assert = require('node:assert/strict');
const {randomUUID} = require('node:crypto');

async function readDirectory(label, overrides = {}) {
  const {createCompanyRecordsData} = await import('../dist/portal/v1/ui-1.3.1/company-records-data.mjs');
  const owner = randomUUID(), firmKey = 'amplify';
  const row = {access:'minimal', can_edit:false, can_archive:false, can_restore:false, can_merge:false};
  const client = {...row,id:randomUUID(),kind:'business',display_name:'Example'};
  const person = {...row,id:randomUUID(),kind:'person',display_name:'Contact'};
  const link = {id:randomUUID(),client_id:client.id,person_id:person.id,revision:1};
  if (label !== undefined) link.role_label = label;
  const api = createCompanyRecordsData({
    auth:{getUser:async()=>({data:{user:{id:owner}}})},
    rpc:async (name, args)=>{
      assert.equal(name,'unara_v1_company_crm_directory');
      assert.equal(args.p_firm_key,firmKey);
      return {data:{schema_version:1,owner_id:owner,firm_key:firmKey,server_now:new Date().toISOString(),
        permission_fingerprint:'read',clients:[client],people:[person],links:[link],...overrides}};
    }
  });
  return api.read({owner,firmKey},()=>true);
}

test('CRM accepts an unspecified relationship without assigning a role', async () => {
  for (const role of [null, '', 'Owner', 'Admin', 'Staff']) {
    const directory = await readDirectory(role);
    assert.equal(directory.links[0].role_label,role);
    assert.equal(directory.people[0].can_edit,false);
  }
});

test('CRM still rejects malformed links and unrelated directories', async () => {
  for (const role of [undefined, false, 0, {}, 'x'.repeat(241)]) {
    await assert.rejects(readDirectory(role),{code:'invalid_response'});
  }
  for (const mismatch of [{firm_key:'umber'}, {owner_id:randomUUID()}, {people:[]}]) {
    await assert.rejects(readDirectory(null,mismatch),{code:'invalid_response'});
  }
});
