import {studyModules,xigRecords,xigIndex,xigDay,xigDate,finRows,finChecks,finDate,finDayDone,toggleFinDay,finTodayIndex,transRows,transChecks,transDate,transDayDone,toggleTransDay,transTodayIndex} from './study-plan.js';
import { api } from './storage.js';
import {lessonSlots,getTodayTodos,getPastDueTodos} from './todos.js';
const q=s=>document.querySelector(s), mods=studyModules, labels={all:'今日面板',finals:'期末三课',edge:'EdgeLab',quant:'Quant 90',xigai:'习概论述题',fineng:'金融英语',trans:'笔译复习',archive:'归档'};
const descriptions={all:'期末复习、每日情报和量化训练。',finals:'按日期查看课程简介与往期记录。',edge:'回顾已打包的中文简报摘要。',quant:'从最近的学习位置继续。',xigai:'背诵提纲与打卡记录。',fineng:'四单元词汇、阅读与开放题。',trans:'概念选择题与双向翻译练习。',archive:'归档只影响面板，旧内容仍可阅读和恢复。'};
let route='all', archiveView=null, state={records:{},preferences:{order:mods,hidden:[],archived:[],completed:[]},can_save:false}, busy=false;
const mainNotice=q('#notice'), zones=q('#modules');
const dateKey=new Intl.DateTimeFormat('fr-CA',{timeZone:'Asia/Shanghai',year:'numeric',month:'2-digit',day:'2-digit'});
const dateLabel=new Intl.DateTimeFormat('zh-CN',{timeZone:'Asia/Shanghai',year:'numeric',month:'long',day:'numeric',weekday:'short'});
let today=dateKey.format(new Date());
function updateDateLabel(){
  q('#today').textContent=dateLabel.format(new Date())+' / 北京时间';
  q('.cover img').src='./assets/daily-'+(Math.floor(Date.parse(today)/86400000)%7)+'.webp';
}
updateDateLabel();
const E=(tag,t)=>{const p=document.createElement(tag);if(t)p.textContent=t;return p};
const B=(t,fn)=>{const b=E('button',t);b.type='button';b.onclick=fn;return b};
function conversationLink(item){
  const link=E('a','查看来源');
  link.href=item.source;link.target='_blank';link.rel='noopener noreferrer';
  return link;
}
function toggleCompletion(preferences,field,id){
  const done=preferences[field]||[];
  const remove=done.includes(id);
  preferences[field]=remove?done.filter(x=>x!==id):[...done,id];
  if(field==='completed'){
    preferences.quant_done_dates ||= {};
    if(remove)delete preferences.quant_done_dates[id];
    else preferences.quant_done_dates[id]=today;
  }
}
function todayLessons(){
  return (state.records.finals||[]).filter(item=>item.date===today&&lessonSlots.includes(item.slot))
    .sort((a,b)=>a.slot.localeCompare(b.slot));
}
function quantLessons(){
  return (state.records.quant||[]).filter(item=>item.id!=='quant-plan');
}
function nextQuantLesson(){
  return quantLessons().find(item=>!state.preferences.completed.includes(item.id));
}
function moduleLink(label,key){
  const link=B(label,()=>go(key));
  link.className='module-link';
  return link;
}
let quantLoadCounter=0;
async function openQuantArticle(id){
 const dialog=q('#quant-article'), title=q('#quant-article-title'), body=q('#quant-article-body');
 const ticket=++quantLoadCounter;
 title.textContent='正在打开量化课…';body.replaceChildren();
 if(!dialog.open)dialog.showModal();
 try{
  const res=await api('/api/quant-lesson?id='+encodeURIComponent(id));
  if(ticket!==quantLoadCounter||!dialog.open)return;
  if(!res.ok){title.textContent='课程暂未解锁';body.append(E('p','先完成上一课，再从量化模块打开。'));return;}
  const rec=await res.json();
  if(ticket!==quantLoadCounter||!dialog.open)return;
  title.textContent=rec.title;
  const parts=rec.body.split('```');
  for(let i=0;i<parts.length;i++){
    if(i%2){const code=E('code',parts[i].replace(/^\w+\n/,'').trimEnd());const pre=E('pre');pre.append(code);body.append(pre);continue;}
    for(const line of parts[i].split('\n'))if(line.trim())body.append(/^#{1,4} /.test(line)?E('h3',line.replace(/^#+ /,'')):E('p',line));
  }
  if(rec.can_complete){
   const complete=B('完成本课',async()=>{
     if(complete.disabled)return;
     complete.disabled=true;
     if(state.preferences.completed.includes(id))return;
     if(await saveQuant(id))complete.textContent='本课已完成';
     else complete.disabled=false;
   });
   complete.className='primary';body.append(complete);
  }
  dialog.querySelector('.article-scroll')?.scrollTo(0,0);
 }catch{if(ticket===quantLoadCounter&&dialog.open){title.textContent='暂时打不开这节课';body.append(E('p','请稍后从量化模块重试。'));}}
}
async function saveQuant(id){
 if(!await change(p=>toggleCompletion(p,'completed',id)))return false;
 await load();
 return true;
}
function renderEntry(rec,key){
  const row=E('article'), heading=E('h3');
  row.className='digest';
  heading.className='digest-heading';
  const isClock=/^([01]\d|2[0-3]):[0-5]\d$/.test(rec.slot);
  const slot=E(isClock?'time':'span',rec.slot);
  slot.className='slot digest-slot';
  if(isClock)slot.dateTime=rec.slot;
  heading.append(slot,E('span',rec.title));
  row.append(heading);
  if(rec.summary)row.append(E('p',rec.summary));
  const actions=E('div');
  actions.className='digest-actions';
  if(rec.source)actions.append(conversationLink(rec));
  if(key==='quant'&&rec.id==='quant-plan')actions.append(B('阅读学习路线',()=>openQuantArticle(rec.id)));
  if(key==='quant'&&rec.id!=='quant-plan'){
    const done=state.preferences.completed.includes(rec.id);
    const open=done||nextQuantLesson()?.id===rec.id;
    if(!rec.source){const read=B(open?'阅读本课':'待解锁',()=>openQuantArticle(rec.id));read.disabled=!open;actions.append(read);}
    const toggle=B(done?'撤销完成':'标记完成',()=>saveQuant(rec.id));
    toggle.disabled=!state.can_save||!open;
    actions.append(toggle);
  }
  row.append(actions);
  return row;
}
function makeTodoRow({item,id,field,label,done,date},pastDue=false){
  const row=E('li'), input=E('input'), details=E('label');
  row.className='todo-row';
  input.type='checkbox';
  input.id='todo-'+id;
  input.checked=done;
  input.disabled=!state.can_save;
  input.onchange=async()=>{
    if(!(field==='completed'?await saveQuant(id):await change(p=>field==='fineng_day'?toggleFinDay(p,Number(id.slice(8))):field==='trans_day'?toggleTransDay(p,Number(id.slice(10))):toggleCompletion(p,field,id))))input.checked=done;
  };
  details.htmlFor=input.id;
  details.append(E('span',item.title));
  const context=E('small',label);
  context.className='meta';
  if(pastDue){
    const deadline=E('time',date);
    deadline.dateTime=date;
    context.append(document.createTextNode(' · 拖欠日期 '),deadline);
  }
  details.append(context);
  row.append(input,details);
  if(field==='fineng_day')row.append(moduleLink('查看金融英语','fineng'));
  else if(field==='trans_day')row.append(moduleLink('查看笔译','trans'));
  else if(field==='xigai_practiced')row.append(moduleLink('查看背诵','xigai'));
  else if(item.source)row.append(conversationLink(item));
  else if(item.id?.startsWith('quant-day-'))row.append(B('阅读本课',()=>openQuantArticle(item.id)));
  return row;
}
function renderTodos(){
  const list=q('#todo-list'), empty=q('#todo-empty'), count=q('#todo-count');
  const oldList=q('#todo-history-list'), oldSection=q('#todo-history');
  const active=document.activeElement;
  const focusedId=list.contains(active)||oldList.contains(active)?active.id:'';
  const todos=getTodayTodos(state.records,state.preferences,today);
  const pastDue=getPastDueTodos(state.records,state.preferences,today);
  list.replaceChildren(...todos.map(todo=>makeTodoRow(todo)));
  list.hidden=!todos.length;
  empty.hidden=!!todos.length;
  empty.textContent='内容更新后会自动加入待办。';
  count.textContent=todos.length?'已完成 '+todos.filter(todo=>todo.done).length+' / '+todos.length:'';
  oldList.replaceChildren(...pastDue.map(todo=>makeTodoRow(todo,true)));
  oldSection.hidden=!pastDue.length;
  q('#todo-history-count').textContent=pastDue.length+' 项未完成';
  if(focusedId){
    const destination=document.getElementById(focusedId)||
      (pastDue.length&&oldList.querySelector('input:not(:disabled)'))||q('#todo-heading');
    destination.focus({preventScroll:true});
  }
}
const previewLabels={finals:'查看课程',edge:'查看简报',quant:'查看进度',xigai:'查看打卡',fineng:'查看复习计划',trans:'查看笔译计划'};
let previewKey=null, previewByClick=false;
function setPreview(key,byClick=false){
  previewKey=key;
  previewByClick=byClick;
  for(const zone of zones.querySelectorAll('.compact-module')){
    const open=zone.id===key&&!zone.hidden;
    const trigger=zone.querySelector('.module-trigger');
    const pane=zone.querySelector('.module-preview');
    trigger.setAttribute('aria-expanded',String(open));
    pane.hidden=!open;
    zone.classList.toggle('preview-open',open);
    if(!open)continue;
    const rect=zone.getBoundingClientRect();
    const below=window.innerHeight-rect.bottom;
    const above=rect.top;
    const placeAbove=below<300&&above>below;
    zone.dataset.previewSide=placeAbove?'above':'below';
    pane.style.maxHeight=Math.min(380,Math.max(140,(placeAbove?above:below)-10))+'px';
  }
}
function closePreview(focusTrigger=false){
  const trigger=previewKey&&q('#'+previewKey+' .module-trigger');
  setPreview(null);
  if(focusTrigger&&trigger)trigger.focus({preventScroll:true});
}
document.addEventListener('pointerdown',event=>{
  if(previewKey&&!q('#'+previewKey).contains(event.target))closePreview();
});
zones.addEventListener('focusout',event=>{
  if(previewKey&&event.relatedTarget){
    const zone=q('#'+previewKey);
    if(zone.contains(event.target)&&!zone.contains(event.relatedTarget))closePreview();
  }
});
document.addEventListener('keydown',event=>{
  if(event.key==='Escape'&&previewKey){
    const zone=q('#'+previewKey);
    closePreview(zone.contains(document.activeElement));
    event.preventDefault();
  }
});
function renderPreviewEntries(key,pane,list){
  if(key==='trans'){pane.append(E('p',transRows[transTodayIndex(today)][0]),moduleLink('打开笔译复习','trans'));return;}
  if(key==='fineng'){pane.append(E('p',finRows[finTodayIndex(today)][0]),moduleLink('打开金融英语复习','fineng'));return;}
  if(key==='xigai'){pane.append(E('p',xigDay(today)[0]),moduleLink('打开习概记录','xigai'));return;}

  if(key==='finals'){
    const lessons=todayLessons();
    for(const item of lessons)pane.append(renderEntry(item,key));
    if(!lessons.length)pane.append(E('p','今天没有已收录的课程，可查看往期。'));
    if(list.length){
      const supplemental=list.find(x=>x.slot==='补充'&&x.date===today);
      if(supplemental)pane.append(renderEntry(supplemental,key));
      pane.append(moduleLink('查看课程与历史','finals'));
    }
  }
  if(key==='quant'){
    const next=nextQuantLesson();
    if(next)pane.append(renderEntry(next,key));
    else if(list.length)pane.append(E('p','现有课程已完成'));
    if(list.length)pane.append(moduleLink('打开学习计划','quant'));
  }
  if(key==='edge'&&list.length){
    const latest=E('p','最近一期 · '+list[0].date);
    latest.className='meta';
    pane.append(latest,renderEntry(list[0],key),moduleLink('查看简报历史','edge'));
  }
  if(!list.length&&key!=='finals')pane.append(E('p','暂时没有内容。'));
}
function renderCompactZone(key,zone,head,list){
  zone.classList.add('compact-module');
  const status=E('p');
  status.className='module-status';
  if(key==='finals'){
    const ready=new Set(todayLessons().map(item=>item.slot));
    const slots=E('span');
    slots.className='module-times';
    for(const slot of lessonSlots){
      const time=E('time',slot);
      time.dateTime=slot;
      time.dataset.ready=String(ready.has(slot));
      time.setAttribute('aria-label',slot+(ready.has(slot)?' 已发布':' 待更新'));
      slots.append(time);
    }
    status.append(slots);
  }
  if(key==='edge')status.textContent=list.length?'最近一期 · '+list[0].date:'等待简报更新';
  if(key==='quant')status.textContent=nextQuantLesson()?.title||(list.length?'现有课程已完成':'等待课程更新');
  if(key==='xigai')status.textContent='背诵打卡 '+(state.preferences.xigai_practiced||[]).length+' / '+xigRecords.length;
  if(key==='fineng')status.textContent='78 项示例重点词汇 · '+(state.preferences.fineng_checks||[]).length+' / 24';
  if(key==='trans')status.textContent='概念选择 · 双向翻译 · '+(state.preferences.trans_checks||[]).length+' / 24';
  const trigger=B(previewLabels[key],()=>{
    if(previewKey===key&&previewByClick)closePreview();
    else setPreview(key,true);
  });
  trigger.className='module-trigger';
  trigger.setAttribute('aria-expanded','false');
  trigger.setAttribute('aria-controls','preview-'+key);
  const pane=E('div'), actions=E('div');
  pane.className='module-preview';
  pane.id='preview-'+key;
  pane.hidden=true;
  pane.setAttribute('role','region');
  pane.setAttribute('aria-labelledby','heading-'+key);
  actions.className='module-preview-actions';
  const dismiss=B('收起',()=>closePreview(true));
  if(key==='finals')actions.append(E('span','已发布 '+todayLessons().length+' / 3 节'));
  actions.append(dismiss);
  pane.append(actions);
  renderPreviewEntries(key,pane,list);
  zone.replaceChildren(head,status,trigger,pane);
  zone.onpointerenter=event=>{
    if(event.pointerType==='mouse'&&previewKey!==key)setPreview(key);
  };
  zone.onpointerleave=event=>{
    if(event.pointerType==='mouse'&&previewKey===key&&!previewByClick&&
      !zone.contains(document.activeElement))closePreview();
  };
}
function renderZone(key,zone){
  const list=state.records[key]||[];
  const heading=E('h2',labels[key]);
  heading.id='heading-'+key;
  const head=E('div');
  head.className='module-head';
  head.append(heading);
  if(route==='all'){
    renderCompactZone(key,zone,head,list);
    return;
  }
  zone.classList.remove('compact-module','preview-open');
  zone.onpointerenter=null;
  zone.onpointerleave=null;
  if(key==='finals'){
    const subjects=E('span','概率统计与货币金融学');
    subjects.className='meta';
    head.append(subjects);
  }
  zone.replaceChildren(head);
  if(key==='xigai'){xigRender(zone);return;}
  if(key==='fineng'){finRender(zone);return;}
  if(key==='trans'){transRender(zone);return;}
  let lastDate='';
  for(const rec of list){
    if(rec.date&&lastDate!==rec.date){
      const date=E('p',rec.date);
      date.className='meta history-date';
      zone.append(date);
      lastDate=rec.date;
    }
    zone.append(renderEntry(rec,key));
  }
  if(!list.length)zone.append(E('p','暂时没有内容。'));
}
function go(n){closePreview();history.replaceState(null,'',location.pathname+location.search+(['xigai','fineng','trans'].includes(n)?'#'+n:''));route=n;archiveView=null;render();window.scrollTo(0,0)}
function render(){
 const p=state.preferences;q('main').dataset.route=route;q('#extras').hidden=route!=='all';q('#todo').hidden=route!=='all';if(route==='all')renderTodos();else q('#todo-history').hidden=true;q('#view-title').textContent=labels[route];q('#subtitle').textContent=descriptions[route];
 for(const k of p.order){const z=q('#'+k);zones.append(z);z.hidden=route==='all'?(p.hidden.includes(k)||p.archived.includes(k)):!(route===k||route==='archive'&&archiveView===k);if(!z.hidden)renderZone(k,z)}
 zones.dataset.single=String(route!=='all');
 if(previewKey&&q('#'+previewKey).hidden)closePreview();
 else if(previewKey)setPreview(previewKey,previewByClick);
 q('#archive').hidden=route!=='archive';const a=q('#archives');a.replaceChildren();
 for(const k of p.archived){const row=E('div');row.className='dialog-row';row.append(E('strong',labels[k]),B('查看',()=>{archiveView=k;render()}),B('恢复到首页',()=>change(e=>{e.archived=e.archived.filter(x=>x!==k);e.hidden=e.hidden.filter(x=>x!==k)})));a.append(row)}
 if(!p.archived.length)a.append(E('p','暂时没有归档模块。'));
 for(const b of document.querySelectorAll('[data-view]')){b.hidden=p.archived.includes(b.dataset.view);b.setAttribute('aria-current',b.dataset.view===route?'page':'false')}
 const root=q('#controls');root.replaceChildren();
 for(const [i,k] of p.order.entries()){
  const row=E('div');row.className='dialog-row';const buttons=E('div');buttons.className='row-actions';
  const up=B('上移',()=>change(e=>{[e.order[i-1],e.order[i]]=[e.order[i],e.order[i-1]]}));up.disabled=i===0;
  const down=B('下移',()=>change(e=>{[e.order[i+1],e.order[i]]=[e.order[i],e.order[i+1]]}));down.disabled=i===p.order.length-1;
  buttons.append(up,down,B(p.hidden.includes(k)?'显示':'隐藏',()=>change(e=>{e.hidden=e.hidden.includes(k)?e.hidden.filter(x=>x!==k):[...e.hidden,k]})),B(p.archived.includes(k)?'恢复':'归档',()=>change(e=>{e.archived=e.archived.includes(k)?e.archived.filter(x=>x!==k):[...e.archived,k]})));
  row.append(E('strong',labels[k]),buttons);root.append(row);
 }
}
let preferencesVersion=0;
async function change(fn){
 if(busy)return false;
 if(!state.can_save){mainNotice.textContent='无法访问本浏览器的存储。';return false;}
 busy=true;preferencesVersion++;const next=JSON.parse(JSON.stringify(state.preferences));fn(next);
 try{const r=await api('/api/preferences',{method:'PUT',headers:{'content-type':'application/json'},body:JSON.stringify(next)});if(!r.ok)throw Error();const x=await r.json();state.preferences=x.preferences;applyName();if(state.preferences.archived.includes(route))route='all';if(archiveView&&!state.preferences.archived.includes(archiveView))archiveView=null;render();mainNotice.textContent='设置已保存。';if(x.quant_unlocked){mainNotice.textContent='已解锁 '+x.quant_unlocked.title;void openQuantArticle(x.quant_unlocked.id);}return true;}catch{mainNotice.textContent='设置保存失败，原设置未改动。';return false;}finally{busy=false;}
}
document.querySelectorAll('[data-view]').forEach(b=>b.addEventListener('click',()=>go(b.dataset.view)));
function applyName(){
 const name=state.preferences.display_name||'我的';
 q('#display-name').textContent=name;
 document.title=name+' · 个人学习面板';
 const github=state.preferences.github_name||'';
 q('#github-shortcut').href='https://github.com/'+github;
 if(document.activeElement!==q('#github-name'))q('#github-name').value=github;
 if(document.activeElement!==q('#profile-name'))q('#profile-name').value=state.preferences.display_name||'';
}
q('#name-form').onsubmit=event=>{event.preventDefault();void change(p=>{p.display_name=q('#profile-name').value.trim();p.github_name=q('#github-name').value.trim()});};
q('#manage').onclick=()=>q('#settings').showModal();
let loading=false;
let loaded=false;
function refreshDay(){
  const newDay=dateKey.format(new Date());
  if(newDay===today)return;
  today=newDay;
  updateDateLabel();
  if(loaded)render();
  loadHistory();
}
async function load(){
  refreshDay();
  if(loading||busy)return;
  loading=true;
  const version=preferencesVersion;
  try{
    const response=await api('/api/summaries');
    if(!response.ok)throw Error('Panel unavailable');
    const next=await response.json();
    if(busy||version!==preferencesVersion)return;
    const changed=!loaded||JSON.stringify(next)!==JSON.stringify(state);
    state=next;applyName();
    if(!loaded)mainNotice.textContent='';
    loaded=true;
    zones.hidden=false;
    refreshDay();
    if(changed)render();
  }catch{
    if(!loaded){
      q('#todo-empty').textContent='暂时无法载入待办。';
      mainNotice.textContent='暂时无法载入内容，请稍后重试。';
    }
  }finally{
    loading=false;
    zones.setAttribute('aria-busy','false');
    q('#todo').setAttribute('aria-busy','false');
  }
}
async function loadHistory(){
  const status=q('#history-status'), list=q('#history-events');
  const requestedDay=today;
  const [,month,day]=requestedDay.split('-').map(Number);
  const localDate=month+'月'+day+'日';
  status.hidden=false;
  status.textContent='正在查找今天的历史事件…';
  list.hidden=true;
  list.replaceChildren();
  q('#history-license').hidden=true;
  q('#history-date').textContent=localDate;
  q('#history-source').href='https://zh.wikipedia.org/zh-cn/'+encodeURIComponent(localDate);
  try{
    const response=await api('/api/history');
    if(!response.ok)throw Error('History unavailable');
    const {date,events,source}=await response.json();
    if(requestedDay!==today)return;
    q('#history-date').textContent=date;
    q('#history-source').href=source;
    for(const {year,text} of events){
      const row=E('li'), label=E('span',year+'年');
      label.className='slot';
      row.append(label,E('span',text));
      list.append(row);
    }
    if(events.length){
      list.hidden=false;
      q('#history-license').hidden=false;
      status.textContent='';
      status.hidden=true;
      return;
    }
  }catch{
    // Keep the source link available if the history service cannot be reached.
  }
  if(requestedDay===today)status.textContent='暂时无法载入历史事件，可前往维基百科查看。';
}
load().then(()=>{
 const target=location.hash.slice(1);if(['xigai','fineng','trans'].includes(target)&&!state.preferences.archived.includes(target))go(target);
 const requested=new URLSearchParams(window.location.search).get('lesson');
 if(/^quant-day-\d{2}$/.test(requested||''))void openQuantArticle(requested);
});
loadHistory();
document.addEventListener('visibilitychange',()=>{if(!document.hidden)load()});
window.addEventListener('pageshow',load);
window.addEventListener('focus',load);
setInterval(()=>{if(!document.hidden)load()},60000);
function nextMidnight(){
  const dayMs=86400000;
  const timeInBeijingDay=(Date.now()+8*3600000)%dayMs;
  setTimeout(()=>{load();nextMidnight()},dayMs-timeInBeijingDay);
}
nextMidnight();

function xigRender(zone){
  const current=xigIndex(today), completed=state.preferences.xigai_practiced||[];
  const intro=E('p','使用自己的教材准备背诵卡和自测；这里只记主题和背诵打卡。自测不是打卡条件。建议论述训练 550–650 字。');
  const panel=E('article');panel.className='xig-practice';
  const sessionTitle=today>xigDate(9)?'首轮结束 · 可补记打卡':'今日主题 · 第 '+(current+1)+' / 10 天';
  panel.append(E('p',sessionTitle),E('h3',xigDay(today)[0]),intro,E('p','已打卡 '+completed.length+' / 10 天'));
  zone.append(panel,E('h3','首轮主题与打卡记录'));
  const grid=E('ol');grid.className='xig-list';
  xigRecords.forEach(([title],i)=>{
    const id='day-'+(i+1), done=completed.includes(id), future=i>current;
    const row=E('li'), main=E('div');
    main.append(E('strong',title),E('p',xigDate(i)));
    const a=E('div');
    if(future) a.append(E('span','未到日期'));
    else if(state.can_save) a.append(B(done?'已打卡 · 撤销':'背完打卡',()=>change(p=>toggleCompletion(p,'xigai_practiced',id))));
    else a.append(E('span',done?'已打卡':'未打卡'));
    row.append(main,a);grid.append(row);
  });
  const note=E('p','七个示例主题，另有三轮复背。请以任课老师的范围为准，自行补充。');note.className='meta';
  zone.append(grid,note);
}

function finRender(zone){
 const done=state.preferences.fineng_checks||[];
 const hero=E('article');hero.className='xig-practice';
 hero.append(E('h3','六次复习 · 四个单元'),E('p','示例词汇重点（15 + 15 + 30 + 18）；其他词汇、阅读及开放题按自己的教材补充。'),E('p','已勾选 '+done.length+' / 24 项 · 本浏览器保存'));
 hero.append(E('p','开放题：Define → Example → Connect。练习 90–100 词，考试以试卷要求为准。'));
 zone.append(hero);
 const list=E('div');list.className='fineng-list';
 finRows.forEach(([title,topics,questions],i)=>{
   const card=E('article');card.className='fineng-day';
   card.append(E('p',finDate(i)+' · '+(finDayDone(state.preferences,i)?'已完成':'待完成')),E('h3',title),E('p',topics),E('p',questions));
   finChecks.forEach((check,j)=>{
     const id='fin-'+i+'-'+j,label=E('label'),input=E('input');
     input.type='checkbox';input.checked=done.includes(id);input.disabled=!state.can_save;
     input.onchange=async()=>{if(!await change(p=>toggleCompletion(p,'fineng_checks',id)))input.checked=done.includes(id)};
     label.append(input,E('span',check));card.append(label);
   });
   list.append(card);
 });
 zone.append(list);
}

function transRender(zone){
 const done=state.preferences.trans_checks||[];
 const hero=E('article');hero.className='xig-practice';
 hero.append(E('h3','六次复习 · 笔译概念和实践'),E('p','示例第 2–10 单元概念；建议自编 10 道选择题；英汉互译各一篇，请自备练习材料。'),E('p','已勾选 '+done.length+' / 24 项 · 本浏览器保存'));
 hero.append(E('p','翻译训练：分句读懂 → 独立首译 → 逐句批改 → 隔天闭卷重译。选择题：先分清概念层次，再根据译例识别技巧；使用自己的教材或练习材料。'));
 zone.append(hero);
 const list=E('div');list.className='fineng-list';
 transRows.forEach(([title,topics,questions],i)=>{
   const card=E('article');card.className='fineng-day';
   card.append(E('p',transDate(i)+' · '+(transDayDone(state.preferences,i)?'已完成':'待完成')),E('h3',title),E('p',topics),E('p',questions));
   transChecks.forEach((check,j)=>{
     const id='trans-'+i+'-'+j,label=E('label'),input=E('input');
     input.type='checkbox';input.checked=done.includes(id);input.disabled=!state.can_save;
     input.onchange=async()=>{if(!await change(p=>toggleCompletion(p,'trans_checks',id)))input.checked=done.includes(id)};
     label.append(input,E('span',check));card.append(label);
   });
   list.append(card);
 });
 zone.append(list,E('p','机动日：仅复测错题、两篇练习漏译点和易混术语，不开新课。'));
}
