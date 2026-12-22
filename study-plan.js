// 示例首轮计划；修改起始日期可适配自己的考试周。
export const studyModules=['finals','edge','quant','xigai','fineng','trans'];
export const starts={xigai:'2026-12-16',fineng:'2026-12-22',trans:'2026-12-22'};
const dayAt=(start,i)=>new Date(Date.parse(start)+i*86400000).toISOString().slice(0,10);
function planIndex(date,start,len){return Math.max(0,Math.min(len-1,Math.floor((Date.parse(date)-Date.parse(start))/86400000)||0))}
export const xigDate=i=>dayAt(starts.xigai,i);
const xigRecords=[
 ['四个自信'],
 ['中国式现代化'],
 ['人民对美好生活的向往'],
 ['开放的大门越开越大'],
 ['新发展理念与高质量发展'],
 ['统一战线为什么是强大法宝'],
 ['为什么祖国完全统一一定要实现、也一定能够实现'],
 ['前三题复背'],['后四题复背'],['七题关键词总复背']
];
function xigIndex(day){return planIndex(day,starts.xigai,xigRecords.length)}
function xigDay(day){return xigRecords[xigIndex(day)]}
const finRows=[
 ['Unit 1 · 个人理财与损失厌恶','15 项重点词汇；预算、现金流、风险与再平衡','开放题练习：答一题、其余列提纲'],
 ['Unit 2 · 理财决策与长期储蓄','15 项重点词汇；复利、机会成本、选择效应与因果','开放题练习：按场景归类'],
 ['Unit 3 · 开设与描述企业','30 项重点词汇；企业结构与部门、责任、融资','开放题练习：比较表答题'],
 ['Unit 4 · 营销与营收','18 项重点词汇；细分、数字营销、CLV、定价','开放题练习：练习营收与成本因果链'],
 ['78 项重点词汇闭卷验收','逐项英译中、中译英、无词库语境填空','混合阅读：段落标题、判断、单选与解释'],
 ['查漏与限时验收','错词复测、阅读查漏、开放题三步骨架','限时写两题并订正']
];
const finChecks=['词汇：双向回忆及语境填空','阅读：原文与教材题','开放题：三步骨架或正文','订正：错词／错题回收'];
const finDate=i=>dayAt(starts.fineng,i);
const finIds=i=>finChecks.map((_,j)=>'fin-'+i+'-'+j);
const finDayDone=(p,i)=>finIds(i).every(id=>(p.fineng_checks||[]).includes(id));
function toggleFinDay(p,i){
 const ids=finIds(i), current=p.fineng_checks||[];
 p.fineng_checks=finDayDone(p,i)?current.filter(id=>!ids.includes(id)):[...new Set([...current,...ids])];
}
function finTodayIndex(date){return planIndex(date,starts.fineng,finRows.length)}

const transRows=[
 ['第2–3单元 · 策略、方法与增减译','策略／方法／技巧三个层次；SL/TL、ST/TT；施莱尔马赫二分、纽马克语义／交际、韦努蒂异化／归化。异化四法（零译、音译、逐词、直译），归化三法（意译、改译、创译）；增译与减译各三类（结构、意义、修辞）。','练习A 汉译英：文化主题短文，先列信息点与句子结构。'],
 ['第4–5单元 · 转换、主语与谓语','名词／动词、介词／动词、形容词／动词、形容词／名词，视角、意象及惯用表达转换；公示语简洁、可读、文明规范。英汉主语显著／话题显著、有灵／无灵、主谓一致、尾重、重定主语、无主句三法及谓语搭配。','练习A 首轮完整汉译英，逐句检查主谓搭配、并列和文化用词。'],
 ['第6–7单元 · 前置与后置、形合与意合','定语定义、成分和位置、分隔定语；汉译英一致法和位置调整；英译汉前置、后置、融合、定状转化。形合／意合、衔接／连贯、树式／竹式、显隐转换、连谓处理、关系词／连词／介词。','练习B 英译汉：文化教育类短文，先拆长句及关系链，逐段首译。'],
 ['第8–9单元 · 主动与被动、肯定与否定','显性／隐性被动、主动被动互换四类、无主句／泛指主语；否定形式和范围、否定转移、全否与部分否定、双重否定、正说正译／反说反译／反说正译／正说反译，隐性否定词及句型。','练习B 完整英译汉；检查定语从句、被动、否定、数字及逻辑信息。'],
 ['第10单元 · 意象与意义','隐喻与明喻、客体／意象／意义、认知与修辞用途、普遍隐喻／文化限定性隐喻／假朋友；纽马克七种方法及保留、替换、舍弃意象三类。','两篇练习逐句订正，建立词组和易漏信息清单。'],
 ['模拟与终轮验收','自行准备 10 道混合概念选择题，逐项解释错项，目标 10/10；第2–10单元关键词查漏。','两篇练习限时闭卷重译；只看原文，不看参考译文。']
];
const transChecks=['概念：能准确区分近义术语','选择题：已独立完成并订正','翻译：完成本日翻译训练','错题：已闭卷回收或复测'];
const transDate=i=>dayAt(starts.trans,i);
const transIds=i=>transChecks.map((_,j)=>'trans-'+i+'-'+j);
const transDayDone=(p,i)=>transIds(i).every(id=>(p.trans_checks||[]).includes(id));
function toggleTransDay(p,i){
 const ids=transIds(i), current=p.trans_checks||[];
 p.trans_checks=transDayDone(p,i)?current.filter(id=>!ids.includes(id)):[...new Set([...current,...ids])];
}
function transTodayIndex(date){return planIndex(date,starts.trans,transRows.length)}

export {xigRecords,xigIndex,xigDay,finRows,finChecks,finDate,finIds,finDayDone,toggleFinDay,finTodayIndex,transRows,transChecks,transDate,transIds,transDayDone,toggleTransDay,transTodayIndex};
export const xigIds=xigRecords.map((_,i)=>'day-'+(i+1));
export const allFinIds=finRows.flatMap((_,i)=>finIds(i));
export const allTransIds=transRows.flatMap((_,i)=>transIds(i));
