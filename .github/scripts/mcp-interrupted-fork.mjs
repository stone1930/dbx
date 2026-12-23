import {readFileSync, writeFileSync} from 'node:fs';
import {spawnSync} from 'node:child_process';
import {join} from 'node:path';
import assert from 'node:assert/strict';
const messages=readFileSync(join(process.env.RUNNER_TEMP,'build.jsonl'),'utf8').trim().split(/\r?\n/).map(line=>JSON.parse(line));
const exe=messages.find(a=>a.target?.name==='dbx_lib' && a.profile?.test && a.executable)?.executable;
assert(exe);
const src=readFileSync('.github/scripts/install-mcp-cmd.test.mjs','utf8');
const pos=src.indexOf('  const original = readFileSync(exe);');
assert(pos>0);
const path='.github/scripts/interrupted-fixture.test.mjs';
writeFileSync(path,src.slice(0,pos)+`
  function desktop(action){
    const name='commands::mcp::native_installation::windows::transaction::fork_interrupted_update';
    const result=spawnSync(process.env.MCP_TEST,['--exact',name,'--ignored','--nocapture'],{
      env:{...process.env,MCP_FIXTURE:join(root,'dbx-mcp.exe'),USERPROFILE:home,MCP_ACTION:action},
      encoding:'utf8',timeout:45000});
    console.log(result.stdout,result.stderr);
    assert.equal(result.status,0);
    assert.match(result.stdout,/1 passed/);
  }
  for(const [next,newer,action] of [['0.4.10','0.4.11','install'],['0.4.12','0.4.13','uninstall']]) {
    release(next);
    desktop('interrupt');
    release(newer);
    install(newer,true);
    assert.equal(readFileSync(marker,'utf8').trim(),newer);
    desktop(action);
  }
});
`);
const env={...process.env,MCP_TEST:exe};
const k=Object.keys(env).find(x=>x.toLowerCase()==='path');
env[k]=env[k].split(';').filter(x=>!/powershell|pwsh/i.test(x)).join(';');
const run=spawnSync(process.execPath,['--test',path],{env,stdio:'inherit'});
assert.equal(run.status,0);
