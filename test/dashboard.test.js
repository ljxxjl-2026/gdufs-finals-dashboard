import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {makeApi} from '../storage.js';
const records=JSON.parse(fs.readFileSync(new URL('../data/catalog.json',import.meta.url)));
test('课程数据保留；忽略私有链接和运行状态',()=>{
 assert.ok(records.finals.length>=6);
 assert.ok(records.edge.every(x=>x.summary));
 assert.equal(records.quant.filter(x=>x.body).length,4);
 assert.doesNotMatch(JSON.stringify(records),/chatgpt\.com\/c\/|messageId=|chatgpt\.site|ljxxjl|Jacy/i);
});
test('按完成解锁，名称/归档保存并在重新打开时保留',async()=>{
 const memory=new Map(), storage={getItem:k=>memory.get(k),setItem:(k,v)=>memory.set(k,v)};
 const env={storage,loadRecords:async()=>records};
 const api=makeApi(env);
 const get=async()=>await (await api('/api/summaries')).json();
 const lesson=n=>api('/api/quant-lesson?id=quant-day-0'+n);
 const save=preferences=>api('/api/preferences',{method:'PUT',body:JSON.stringify(preferences)});
 const first=(await get()).preferences;
 assert.deepEqual(first.completed,[]);
 assert.equal((await lesson(1)).status,200);
 assert.equal((await lesson(2)).status,403);
 assert.equal((await save({...first,completed:['quant-day-02']})).status,409);
 const r=await (await save({...first,display_name:' 小林 ',github_name:'octocat',archived:['finals'],completed:['quant-day-01']})).json();
 assert.equal(r.quant_unlocked.id,'quant-day-02');
 assert.equal((await lesson(2)).status,200);
 assert.equal((await lesson(3)).status,403);
 const fresh=await (await makeApi(env)('/api/summaries')).json();
 assert.equal(fresh.preferences.display_name,'小林');
 assert.equal(fresh.preferences.github_name,'octocat');
 assert.deepEqual(fresh.preferences.archived,['finals']);
 assert.deepEqual(fresh.preferences.completed,['quant-day-01']);
});
test('静态页面及脚本不含原账号或私有站点',()=>{
 for(const file of ['index.html','client.js','dashboard.css','history.js','storage.js']){
  const src=fs.readFileSync(new URL('../'+file,import.meta.url),'utf8');
  assert.doesNotMatch(src,/Jacy|ljxxjl|chatgpt\.site|chatgpt\.com\/c\/|__CLIENT__|__STYLE__/i);
 }
});
