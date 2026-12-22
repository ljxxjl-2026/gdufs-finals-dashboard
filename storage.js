import {studyModules,xigIds,allFinIds,allTransIds} from './study-plan.js';
import {historyToday} from './history.js';
export const storageKey='personal-study-dashboard:v1:'+new URL('.',import.meta.url).pathname;
const modules=studyModules;
const subset=(v,allowed)=>Array.isArray(v)?[...new Set(v.filter(x=>allowed.includes(x)))]:[];
export function normalize(p={},records={}){
  const ids=(records.quant||[]).map(x=>x.id).filter(x=>/^quant-day-\d{2}$/.test(x));
  const raw=subset(p.completed,ids);
  const firstOpen=ids.findIndex(x=>!raw.includes(x));
  const completed=ids.slice(0,firstOpen<0?ids.length:firstOpen);
  const todos=modules.filter(x=>x!=='quant').flatMap(x=>(records[x]||[]).map(y=>x+':'+y.date+':'+y.slot));
  return {display_name:typeof p.display_name==='string'?Array.from(p.display_name.trim()).slice(0,30).join(''):'',
    github_name:typeof p.github_name==='string'&&/^[a-z0-9](?:[a-z0-9-]{0,37}[a-z0-9])?$/i.test(p.github_name.trim())?p.github_name.trim():'',
    order:[...new Set([...subset(p.order,modules),...modules])],hidden:subset(p.hidden,modules),archived:subset(p.archived,modules),completed,
    xigai_practiced:subset(p.xigai_practiced,xigIds),fineng_checks:subset(p.fineng_checks,allFinIds),trans_checks:subset(p.trans_checks,allTransIds),
    todo_completed:subset(p.todo_completed,todos),quant_done_dates:Object.fromEntries(completed.filter(id=>/^\d{4}-\d{2}-\d{2}$/.test(p.quant_done_dates?.[id])).map(id=>[id,p.quant_done_dates[id]]))};
}
const load=()=>fetch(new URL('./data/catalog.json',import.meta.url)).then(r=>{if(!r.ok)throw Error('catalog');return r.json()});
let catalogPromise;
export function makeApi({storage,loadRecords=load,history=historyToday}){
 let catalog;
 function prefs(records){try{return normalize(JSON.parse(storage.getItem(storageKey)||'{}')||{},records)}catch{return normalize({},records)}}
 return async (path,options={})=>{
  const u=new URL(path,'https://local.invalid');
  if(u.pathname==='/api/history')return Response.json(await history());
  const records=await (catalog??=loadRecords().catch(e=>{catalog=null;throw e}));
  const old=prefs(records);
  const list=records.quant.filter(x=>/^quant-day-\d{2}$/.test(x.id));
  const next=list.find(x=>!old.completed.includes(x.id));
  if(u.pathname==='/api/summaries'){
   const summaries=Object.fromEntries(modules.map(k=>[k,(records[k]||[]).map(({body,...item})=>item)]));
   return Response.json({records:summaries,preferences:old,can_save:true});
  }
  if(u.pathname==='/api/quant-lesson'){
   const id=u.searchParams.get('id'), rec=records.quant.find(x=>x.id===id);
   return rec&&(id==='quant-plan'||next?.id===id||old.completed.includes(id))?Response.json({...rec,can_complete:next?.id===id}):Response.json({}, {status:403});
  }
  if(u.pathname==='/api/preferences'&&options.method==='PUT'){
   const proposed=JSON.parse(options.body);
   const requested=subset(proposed.completed,list.map(x=>x.id));
   if(requested.some(x=>!old.completed.includes(x)&&x!==next?.id))return Response.json({}, {status:409});
   const preferences=normalize(proposed,records);
   const unlocked=next&&preferences.completed.includes(next.id)?list.find(x=>!preferences.completed.includes(x.id)):null;
   storage.setItem(storageKey,JSON.stringify(preferences));
   return Response.json({preferences,quant_unlocked:unlocked?{id:unlocked.id,title:unlocked.title}:null});
  }
  return Response.json({}, {status:404});
 };
}
export const api=(...args)=>{catalogPromise??=makeApi({storage:globalThis.localStorage});return catalogPromise(...args);};
