const lessonSlots=['07:30','12:30','20:30'];

function canShowTodo(preferences,module){
  return !preferences.hidden.includes(module)&&!preferences.archived.includes(module);
}

function makeTodo(item,module,label,preferences,date=item.date){
  const quant=module==='quant';
  const field=quant?'completed':'todo_completed';
  const id=quant?item.id:module+':'+item.date+':'+item.slot;
  return {item,label,field,id,date,done:(preferences[field]||[]).includes(id)};
}

function dailyTodos(records,preferences,include){
  const results=[];
  if(canShowTodo(preferences,'finals')){
    const lessons=(records.finals||[]).filter(item=>include(item.date)&&lessonSlots.includes(item.slot))
      .sort((a,b)=>a.slot.localeCompare(b.slot));
    for(const item of lessons)results.push(makeTodo(item,'finals',item.slot+' · 期末三课',preferences));
  }
  if(canShowTodo(preferences,'edge')){
    for(const issue of records.edge||[]){
      if(include(issue.date))results.push(makeTodo(issue,'edge','EdgeLab',preferences));
    }
  }
  return results;
}

function quantTodos(records,preferences,today){
  if(!canShowTodo(preferences,'quant'))return {completed:[],next:null};
  const lessons=(records.quant||[]).filter(item=>item.id!=='quant-plan'&&(!item.date||item.date<=today));
  const completed=lessons.filter(item=>preferences.quant_done_dates?.[item.id]===today&&preferences.completed.includes(item.id))
    .map(item=>makeTodo(item,'quant','Quant 90',preferences,today));
  const index=lessons.findIndex(item=>!preferences.completed.includes(item.id));
  if(index<0)return {completed,next:null};
  const item=lessons[index];
  const unlocked=preferences.quant_done_dates?.[lessons[index-1]?.id]||'';
  const date=item.date>unlocked?item.date:unlocked||item.date;
  return {completed,next:makeTodo(item,'quant','Quant 90',preferences,date)};
}

function getTodayTodos(records,preferences,today){
  const results=dailyTodos(records,preferences,date=>date===today);
  const {completed,next}=quantTodos(records,preferences,today);
  results.push(...completed);
  if(next&&(!next.date||next.date===today))results.push(next);
  return results;
}

function getPastDueTodos(records,preferences,today){
  const results=dailyTodos(records,preferences,date=>!!date&&date<today).filter(todo=>!todo.done);
  const {next}=quantTodos(records,preferences,today);
  if(next?.date&&next.date<today)results.push(next);
  return results.sort((a,b)=>b.date.localeCompare(a.date));
}

export {lessonSlots,getTodayTodos,getPastDueTodos};
