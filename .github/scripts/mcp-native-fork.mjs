import {existsSync,readdirSync,appendFileSync, readFileSync, mkdtempSync} from 'node:fs';
import {join} from 'node:path';
import {spawnSync} from 'node:child_process';
import assert from 'node:assert/strict';
const mode = process.argv[2];
if (mode === 'prepare') {
  appendFileSync('src-tauri/src/commands/mcp_windows/transaction.rs', '\n'+readFileSync('.github/scripts/mcp-interrupted-fork.rs','utf8'));
  appendFileSync('src-tauri/src/commands/mcp_windows/tests.rs', '\n'+readFileSync('.github/scripts/mcp-native-fork.rs', 'utf8'));
  process.exit(0);
}
const env = {...process.env};
const pathKey = Object.keys(env).find(k => k.toLowerCase() === 'path');
const sys = join(env.SystemRoot, 'System32');
env[pathKey] = mode === 'cmd' ? env[pathKey].split(';').filter(x=>!/powershell|pwsh/i.test(x)).join(';') : sys;
for(const name of ['powershell.exe','pwsh.exe']){
  const result=spawnSync(join(sys,'where.exe'),[name],{env});
  assert.equal(result.status,1,name+' must be absent from PATH');
  console.log(name+' absent from PATH');
}
function run(program,args) {
  const result = spawnSync(program,args,{env,stdio:'inherit'});
  if (result.error) throw result.error;
  assert.equal(result.status,0);
}
if(mode==='cmd') {
  run(process.execPath,['--test','.github/scripts/install-mcp-cmd.test.mjs']);
} else {
  const artifacts=readFileSync(join(env.RUNNER_TEMP,'build.jsonl'),'utf8').trim().split(/\r?\n/).map(line=>JSON.parse(line));
  const exe=artifacts.find(a=>a.target?.name==='dbx_lib' && a.profile?.test && a.executable)?.executable;
  assert(exe,'missing desktop test executable');
  if (mode === 'manifest') {
    // The Tauri lib test imports TaskDialogIndirect. See src-tauri/tests/webview2_location.rs.
    const root = join(process.env['ProgramFiles(x86)'], 'Windows Kits', '10', 'bin');
    const mt = readdirSync(root).sort().reverse().map(v=>join(root,v,'x64','mt.exe')).find(f=>existsSync(f));
    assert(mt, 'Windows SDK manifest tool');
    run(mt,['-nologo','-manifest','.github/scripts/mcp-native-fork.manifest','-outputresource:'+exe+';#1']);
    process.exit(0);
  }
  env.USERPROFILE = mkdtempSync(join(env.RUNNER_TEMP,'MCP 中文 & (test!) ^ %TEMP% '));
  const ns = 'commands::mcp::native_installation::';
  const probe = ns + 'windows::tests::fork_real_windows_releases';
  const args = mode==='online' ? ['--exact',probe] : [ns,'--skip',probe];
  const listing=spawnSync(exe,[...args,'--list'],{env,encoding:'utf8'});
  assert.equal(listing.status,0,listing.stderr || String(listing.status));
  assert(listing.stdout.includes(mode==='online'?probe:'locked_cmd_marker_rolls_back_the_already_replaced_executable'));
  run(exe,[...args,'--nocapture','--test-threads=1']);
}
