// Study is independent of the reward-bearing memory challenge.
window.NEStudy = (() => {
const books = {GAOKAO:'高考 3500', CET4:'四级词汇', CET6:'六级词汇', IELTS:'雅思词汇', TOEFL:'托福词汇', KAOYAN:'考研词汇'};
const names = {...books, explore:'自主拓展', mine:'个人词汇库', search:'搜索词汇', errors:'错题本'};
const esc = s => String(s ?? '').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const button = (cmd,label,primary=false,off=false) => '<button type="button" class="'+(primary?'primary':'')+'" data-cmd="'+cmd+'" '+(off?'disabled':'')+'>'+label+'</button>';
const shuffled = a => {
 for(let i=a.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[a[i],a[j]]=[a[j],a[i]]}
 return a;
};
async function rpc(uid,action,args={}){
 const {data,error}=await neSupabase.rpc('ne_study',{action,payload:{...args,uid}});
 if(error)throw error;
 return data;
}
const exampleFiles = new Map();
function readExamples(word) {
  const part = [...word].reduce((sum, ch) => sum + ch.charCodeAt(0), 0) % 8;
  if (!exampleFiles.has(part)) {
    const request = fetch('./study-examples/' + part + '.json?v=usage2')
      .then(response => {
        if (!response.ok) throw Error('Examples unavailable');
        return response.json();
      })
      .catch(error => {
        exampleFiles.delete(part);
        throw error;
      });
    exampleFiles.set(part, request);
  }
  return exampleFiles.get(part);
}
function formatUsage(word, english, chinese) {
  const pattern = word.replace(/[^a-z '-]/g,'');
  const start = pattern ? english.toLowerCase().search(new RegExp('\\b'+pattern+'s?\\b')) : -1;
  let title = esc(english);
  if (start >= 0) {
    const end = start + word.length;
    title = esc(english.slice(0,start)) + '<mark>' + esc(english.slice(start,end)) + '</mark>' + esc(english.slice(end));
  }
  return '<div class="usage"><b lang="en">' + title + '</b>' + (chinese ? '<span>' + esc(chinese) + '</span>' : '') + '</div>';
}
function usageSources(credits) {
  const refs = [];
  if (credits.some(x => x.includes('tatoeba.org'))) refs.push(
    '<a href="https://tatoeba.org/" target="_blank" rel="noopener">Tatoeba</a> / <a href="https://www.manythings.org/anki/" target="_blank" rel="noopener">ManyThings</a> · <a href="https://creativecommons.org/licenses/by/2.0/fr/" target="_blank" rel="noopener">CC BY 2.0 FR</a>');
  if (credits.some(x => x.includes('WordNet'))) refs.push(
    '<a href="https://huggingface.co/datasets/werty1248/WordNet-synthetic-example-sentences" target="_blank" rel="noopener">werty1248 · WordNet 合成例句</a>');
  if (credits.some(x => x.includes('agentlans'))) refs.push(
    '<a href="https://huggingface.co/datasets/agentlans/high-quality-english-sentences" target="_blank" rel="noopener">agentlans · High-Quality English Sentences</a> · <a href="https://opendatacommons.org/licenses/by/1-0/" target="_blank" rel="noopener">ODC-By</a>');
  return '<details><summary>例句来源</summary><small>项目词库、原创与自动生成的练习句</small><p>' +
    [...credits.map(esc), ...refs].join('<br>') + '</p></details>';
}
async function renderUsage(container, card) {
  const {word, en, cn} = card;
  const original = formatUsage(word, en.replace(/\ba (acute|abstract|annual|English|official|empty|old)\b/g,'an $1'), cn);
  try {
    const rows = await readExamples(word);
    if (!container.isConnected) return;
    if (!Object.hasOwn(rows,word)) {
      container.innerHTML = original;
      return;
    }
    const [examples, phrases, fullSentence, uses = []] = rows[word];
    const credits = [];
    const seen = new Set();
    const key = s => s.toLowerCase().replace(/[.!?]+$/, '').replace(/^(a|an|the) /,'');
    let count = 0;
    function sentence(english, chinese, source) {
      seen.add(key(english));
      count++;
      if (source) credits.push('例句 ' + count + ' · ' + source);
      return formatUsage(word, english, chinese);
    }
    const groups = uses.map(([phrase, meaning, english, chinese, source]) => {
      let heading = '';
      if (phrase) {
        seen.add(key(phrase));
        heading = '<div class="usage-phrase" lang="en">'+esc(phrase) +
          (meaning ? '<span lang="zh-CN">'+esc(meaning)+'</span>' : '')+'</div>';
      }
      return '<div class="usage-group">'+heading+sentence(english,chinese,source)+'</div>';
    });
    const pairs = [], lines = [];
    const isSentence = fullSentence || /[.!?]$/.test(en);
    if (!seen.has(key(en))) {
      if (isSentence) { lines.push(original); count++; }
      else pairs.push(original);
      seen.add(key(en));
    }
    for (const [english, chinese] of phrases) {
      if (!seen.has(key(english))) pairs.push(formatUsage(word,english,chinese));
      seen.add(key(english));
    }
    for (const [english,chinese,source] of examples) {
      if (!seen.has(key(english))) lines.push(sentence(english,chinese,source));
    }
    container.innerHTML = (groups.length ? '<small>搭配与语境</small>' + groups.join('') : '') +
      (pairs.length ? '<small>常用短语</small>' + pairs.join('') : '') +
      (lines.length ? '<small>双语例句</small>' + lines.join('') : '') + usageSources(credits);
  } catch {
    if (container.isConnected) container.innerHTML = original + button('retry-examples','重新加载例句');
  }
}
let catalog, pronunciation;
let audioContext, audioIndex, audioBuffer, audioFile, activeSource;
let playbackRequest = 0;
async function pronounce(word){
 const request = ++playbackRequest;
 if(activeSource){activeSource.stop();activeSource=null;}
 audioContext ??= new AudioContext();
 await audioContext.resume();
 audioIndex ??= await fetch('./study-audio/index.json').then(response=>{
  if(!response.ok)throw Error('Missing audio index');
  return response.json();
 });
 if(!Object.hasOwn(audioIndex,word))throw Error('Missing pronunciation');
 const [file,start,duration]=audioIndex[word];
 if(audioFile!==file){
  const response=await fetch('./study-audio/'+file);
  if(!response.ok)throw Error('Missing audio');
  const buffer=await audioContext.decodeAudioData(await response.arrayBuffer());
  if(request!==playbackRequest)return;
  audioBuffer=buffer;
  audioFile=file;
 }
 if(request!==playbackRequest)return;
 const source=audioContext.createBufferSource();
 source.buffer=audioBuffer;
 source.connect(audioContext.destination);
 activeSource=source;
 source.onended=()=>{if(activeSource===source)activeSource=null;source.disconnect()};
 source.start(0,start,duration);
}
async function load(uid){
 if(catalog)return catalog;
 const rows=[];
 do{
  const page=await rpc(uid,'catalog',{after:rows.at(-1)?.[0]||''});
  rows.push(...page);
  if(page.length<4000)break;
 }while(true);
 catalog=rows.map(([word,zh,en,cn,level,tags],id)=>({word,zh,en,cn,level,tags,id}));
 return catalog;
}
async function memory(q,option,typed,result){
 const uid=(await neSupabase.auth.getSession()).data.session.user.id;
 const typing=q.kind==='typing';
 await rpc(uid,'memory',{word:result.word,prompt:q.prompt,picked:typing?typed:q.options[option],solution:typing?result.word:result.meaning_zh});
 const root=document.querySelector('#ne-study');
 if(root)root.dispatchEvent(new CustomEvent('miss',{detail:['复习',q.prompt,typing?typed:q.options[option],typing?result.word:result.meaning_zh,new Date(),result.word]}));
}
async function mount(){
 const el=document.querySelector('#ne-study');
 if(!el)return;
 el.innerHTML='<p role="status">正在同步词表与个人进度…</p>';
 try{
 const uid=(await neSupabase.auth.getSession()).data.session.user.id;
 const [all,info,ipa]=await Promise.all([load(uid),rpc(uid,'state'),pronunciation||fetch('./study-ipa.json').then(r=>r.json())]);
 pronunciation=ipa;
 if(!el.isConnected)return;
 const progress=new Map(Object.entries(info.progress)),legacy=new Set(info.legacy);
 let offset=Date.parse(info.now)-Date.now();
 const now=()=>Date.now()+offset;
 const stage=x=>progress.get(x.word)?.[0]??(legacy.has(x.word)?4:-1);
 const due=x=>Date.parse(progress.get(x.word)?.[1]);
 const saved=x=>stage(x)>=0&&stage(x)<4;
 const ready=x=>saved(x)&&due(x)<=now();
 const byBook=Object.fromEntries(Object.keys(books).map(k=>[k,all.filter(x=>x.tags.includes(k))]));
 let key='',view='home',page=0,term='',filter='',busy=false,card,question,feedback,remaining=[],done=0,notice='';
 const size=12;
 const list=()=>key==='mine'?all.filter(saved):key==='errors'?info.errors.filter(x=>!filter||x[0]===filter):key==='search'?all.filter(x=>x.word.includes(term)||x.zh.includes(term)).sort((a,b)=>score(b)-score(a)):byBook[key]||all;
 const score=x=>x.word===term?3:x.word.startsWith(term)?2:x.zh===term?1:0;
 const status=x=>stage(x)===4?'已掌握':saved(x)?ready(x)?'待复习':'已收录 · '+stage(x)+'/4':'未学习';
 const bar=()=>'<div class="row">'+button('back',view==='list'||key==='explore'?'‹ 学习中心':'‹ 返回列表')+'<strong>'+names[key]+'</strong></div>';
 const format=t=>new Date(t).toLocaleString('zh-CN',{month:'numeric',day:'numeric',hour:'2-digit',minute:'2-digit'});
 function home(){
  const mine=all.filter(saved), count=mine.filter(ready).length;
  return '<div class="row"><h2>词汇学习</h2>'+button('search','搜索词汇')+button('errors','错题本 · '+info.errors.length)+'</div>'+
  '<div class="feature"><div><small>PERSONAL ARCHIVE</small><h3>个人词汇库 · '+mine.length+'</h3>当前有 '+count+' 个词待复习</div><div class="row">'+button('mine','查看词库')+button('due','开始复习',true)+'</div></div>'+
  '<div class="shelf">'+Object.entries(books).map(([k,name])=>{
    const a=byBook[k],known=a.filter(x=>stage(x)===4).length;
    return button(k,'<small>'+k+'　↗</small><b>'+name+'</b><progress value="'+known+'" max="'+a.length+'"></progress><span>掌握 '+known+' / '+a.length+'　待复习 '+a.filter(ready).length+'</span>');
  }).join('')+'</div>'+button('explore','<b>自主拓展　→</b> 根据词汇评估与掌握情况推荐略高一级的新词',true);
 }
 function browse(){
  const items=list(),last=Math.max(0,Math.ceil(items.length/size)-1);
  page=Math.min(last,page);
  const controls=key==='errors'?['','复习','PK'].map(f=>button('filter:'+f,f||'全部',f===filter)).join(''):
   key==='search'?'<form><input type="search" aria-label="中英文搜索" placeholder="输入英语或中文释义" value="'+esc(term)+'"><button class="primary">搜索</button></form>':
   (key==='mine'?'':button('learn','开始学习',true))+button('review','复习 · '+items.filter(ready).length,key==='mine');
  return bar()+'<div class="row">'+controls+'<small>共 '+items.length+' 条</small></div>'+
   (key==='mine'?'<p>收录后立即可练。连续答对 4 次后毕业，间隔为 1、3、7 天。答错会收入错题本，10 分钟后从第一轮重新开始。</p>':'')+
   (items.slice(page*size,(page+1)*size).map(x=>key==='errors'?
    '<article><small>'+x[0]+' · '+format(x[4])+'</small><b>'+esc(x[1])+'</b>你的答案　'+esc(x[2])+'<br>正确答案　<strong>'+esc(x[3])+'</strong></article>':
    button('open:'+x.id,'<strong>'+esc(x.word)+'</strong><span>'+esc(x.zh)+'</span><small>'+status(x)+'</small>')).map(s=>'<div class="entry">'+s+'</div>').join('')||'<p>'+(key==='mine'?'在词表中收录单词后，就能来这里复习。':key==='errors'?'目前没有错题。':'没有找到匹配词条。')+'</p>')+
   '<div class="row">'+button('prev','上一页',false,!page)+'<label>第 <input type="number" aria-label="跳转页码" min="1" max="'+(last+1)+'" value="'+(page+1)+'"> / '+(last+1)+' 页</label>'+button('next','下一页',false,page===last)+'</div>';
 }
 function detail(x){
  return '<h2>'+esc(x.word)+'</h2>'+button('say','播放 AETHRA 朗读')+'<p data-audio-status role="status"></p><strong title="自动生成的英式音标">'+(Object.hasOwn(ipa,x.word)?'/'+esc(ipa[x.word])+'/':'音标待补充')+'</strong><h3>'+esc(x.zh)+'</h3><article class="word-usage" aria-live="polite">'+formatUsage(x.word,x.en,x.cn)+'</article>';
 }
 function explore(){
  const base=Math.min(5,1+Math.floor((Number(state.vocabularyEstimate)||0)/2500));
  const recent=all.filter(x=>stage(x)===4);
  const target=Math.min(5,Math.round((base*10+recent.reduce((n,x)=>n+x.level,0))/(10+recent.length))+1);
  const candidates=all.filter(x=>stage(x)<0);
  for(const delta of [0,-1,1,-2,2,-3,3,-4,4]){
   const group=candidates.filter(x=>x.level===target+delta);
   if(group.length)return group[Math.floor(Math.random()*group.length)];
  }
 }
 function advance(){
  card=key==='explore'?explore():remaining.shift();
  feedback=null;
  if(!card||view!=='quiz')return;
  const s=stage(card), reverse=s!==0;
  const blank=card.en.replace(new RegExp('\\b'+card.word+'\\b','gi'),'_____');
  const prompt=s===0?card.word:s===1?card.zh:(blank===card.en?'_____':blank)+'　（'+card.cn+'）'+(s===3?' · '+card.zh:'');
  const solution=reverse?card.word:card.zh;
  const options=new Set([solution]);
  const pool=byBook[key]||all;
  for(let i=0;i<100&&options.size<4;i++){
   const x=pool[Math.floor(Math.random()*pool.length)];
   if(x.zh!==card.zh&&x.word!==card.word)options.add(reverse?x.word:x.zh);
  }
  question={stage:s,prompt,solution,options:shuffled([...options])};
 }
 function practice(){
  if(!card){
   const times=list().filter(saved).map(due);
   return bar()+'<article><h3>'+(view==='quiz'?'当前没有到期的词':'本组新词已学完')+'</h3>本次完成 '+done+' 个'+(view==='quiz'&&times.length?' · 下次复习 '+format(Math.min(...times)):'')+'</article>'+button('back','完成',true);
  }
  let body;
  if(view!=='quiz'){
   body=detail(card)+'<div class="row">'+(stage(card)===4?'<strong>已掌握</strong>':button('know','我会了')+(saved(card)?'<span>已收录</span>':button('collect','收录至个人词汇库',true)))+'</div>';
  }else if(feedback){
   body='<h3>'+(feedback.ok?stage(card)===4?'答对了 · 已掌握':'答对了 · '+format(due(card))+' 再复习':'已收入错题本 · 10 分钟后重练')+'</h3>'+detail(card)+button('advance','下一题 →',true);
  }else{
   const q=question;
   body='<small>第 '+(q.stage+1)+' 轮 · '+['英译中','中译英','语境选择','语境拼写'][q.stage]+'</small><h3>'+esc(q.prompt)+'</h3>'+
    (q.stage===3?'<form><input aria-label="英文答案" autocomplete="off" spellcheck="false" maxlength="160" placeholder="填入英文原词或短语" required><button class="primary">确认答案</button></form>':
    '<div class="choices">'+q.options.map((o,i)=>button('answer:'+i,esc(o))).join('')+'</div>');
  }
  return bar()+'<div class="focus"><small>本次完成 '+done+'　·　'+(view==='quiz'?'剩余 '+(remaining.length+1):'难度 '+card.level+' / 5')+'</small>'+body+'</div>';
 }
 function paint(){
  el.innerHTML=(notice?'<p role="alert">'+notice+'</p>':'')+(view==='home'?home():view==='list'?browse():practice());
  const usage = el.querySelector('.word-usage');
  if(usage && card) renderUsage(usage,card);
  if(key==='search'||view==='quiz')el.querySelector('form input')?.focus({preventScroll:true});
 }
 function start(mode){
  done=0;view=mode;
  remaining=key==='explore'?[]:mode==='quiz'?list().filter(ready).sort((a,b)=>due(a)-due(b)):list().filter(x=>stage(x)<0);
  advance();
 }
 async function run(cmd,input){
  if(busy||!cmd)return;
  busy=true;notice='';
  const [op,arg]=cmd.split(':');
  try{
   if(op==='back'){
    if(view==='list'||key==='explore'){view='home';key=''}
    else view='list';
   }else if(op==='due'){key='mine';page=0;start('quiz')}
   else if(Object.hasOwn(names,op)){
    key=op;page=0;filter=term='';view='list';
    if(key==='explore')start('study');
   }else if(op==='filter'){filter=arg;page=0}
   else if(op==='find'){term=input.trim().toLowerCase();page=0}
   else if(op==='prev')page=Math.max(0,page-1);
   else if(op==='next')page++;
   else if(op==='jump')page=Math.max(0,Math.floor(+input||1)-1);
   else if(op==='open'){view='detail';card=all[+arg];done=0}
   else if(op==='learn'||op==='review')start(op==='learn'?'study':'quiz');
   else if(op==='advance'&&feedback)advance();
   else if(['answer','collect','know'].includes(op)){
    const word=card.word;
    let payload={word};
    if(op==='answer'){
     if(feedback||view!=='quiz')return;
     const picked=arg===undefined?input.trim().replace(/\s+/g,' ').toLowerCase():question.options[+arg];
     if(!picked)return;
     payload={word,picked,prompt:question.prompt,solution:question.solution,stage:question.stage};
    }
    const result=await rpc(uid,op,payload);
    progress.set(word,result);offset=Date.parse(result[2])-Date.now();done++;
    if(op==='answer'){
     feedback={ok:payload.picked===payload.solution};
     if(!feedback.ok)info.errors.unshift(['复习',payload.prompt,payload.picked,payload.solution,result[2],word]);
    }else if(view==='detail')view='list';
    else advance();
   }
   paint();
   if(el.getBoundingClientRect().top<0)el.scrollIntoView({block:'start'});
  }catch(err){
   notice='进度未确认，请重新同步后继续。';paint();el.insertAdjacentHTML('afterbegin',button('reload','重新同步'));
  }finally{busy=false}
 }
 el.onclick=e=>{const cmd=e.target.closest('button')?.dataset.cmd;if(cmd==='reload')mount();
  else if(cmd==='retry-examples'&&card) renderUsage(el.querySelector('.word-usage'),card);
  else if(cmd==='say'&&card){
   const status=el.querySelector('[data-audio-status]');
   status.textContent='';
   pronounce(card.word).catch(()=>{status.textContent='朗读暂时无法播放，请重试。'});
  }else run(cmd)};
 el.onsubmit=e=>{e.preventDefault();run(view==='quiz'?'answer':'find',e.target.querySelector('input').value)};
 el.onchange=e=>{if(e.target.type==='number')run('jump',e.target.value)};
 el.addEventListener('miss',e=>{info.errors.unshift(e.detail);if(view==='home'||key==='errors')paint()});
 paint();
 }catch(err){
  el.innerHTML='<p>词库同步失败，请确认已登录并检查网络。</p>'+button('reload','重试');
  el.onclick=()=>mount();
 }
}
return {mount,memory};
})();