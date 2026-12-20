// Answers, deck, progress and reward eligibility stay on the server.
window.NEVocabulary = (() => {
  let scan = null, pending = false, failed = false, owner = null;
  // Keep original reference keys stable while presenting standard orthography.
  const forms=new Map(Object.entries({
    softdrink:'soft drink',zipcode:'zip code',handtruck:'hand truck',beancurd:'bean curd',
    gettogether:'get-together',boatrace:'boat race',coldblooded:'cold-blooded',
    'step-mother':'stepmother','see-saw':'seesaw','night-club':'nightclub','trolley-bus':'trolleybus',
    'mid-autumn':'Mid-Autumn','t-shirt':'T-shirt','cd-rom':'CD-ROM',
    walkman:'Walkman',cd:'CD',dvd:'DVD',tv:'TV',bc:'BC',i:'I',aids:'AIDS',ok:'OK'
  }));
  for(const w of 'department-store dining-room ice-cream letter-box pen-friend pencil-box pencil-sharpener phone-booth ring-road service-charge telephone-booth waiting-room washing-machine zebra-crossing'.split(' '))forms.set(w,w.replace('-',' '));
  for(const w of 'africa african america american antarctic antarctica arab arabic arctic asia asian atlantic australia australian belgium britain british buddhist buddhism canada canadian catholic china chinese christian christmas easter egypt egyptian england english english-speaking europe european france french frenchman german germany greece greek iceland india indian ireland irish italian italy japan japanese london mexican mexico moscow moslem olympic ottawa pacific paris russia russian scotland scottish shanghai spain spanish swiss switzerland tibet tibetan tokyo january february march april may june july august september october november december monday tuesday wednesday thursday friday saturday sunday'.split(' ')){
    if(!['march','may'].includes(w))forms.set(w,w[0].toUpperCase()+w.slice(1));
  }
  const reverse=new Map([...forms].map(([key,val])=>[val.toLowerCase(),key]));
  const display=w=>forms.get(w)||w;
  const spelling=s=>reverse.get(String(s||'').trim().toLowerCase())||s;
  const example=s=>s?.replace(/\b[a-z]+(?:-[a-z]+)*\b/g,t=>forms.has(t)&&/[ -]/.test(display(t))?display(t):t);
  const fmt = n => Number(n).toLocaleString('zh-CN');
  let bestOwner, bestValue;
  function showBest(uid,n){
    if(uid!==currentAuthUser?.id)return;
    if(bestOwner!==uid){bestOwner=uid;bestValue=null}
    if(n!=null)bestValue=Math.max(bestValue??0,Number(n));
    document.querySelectorAll('[data-vocab-best]').forEach(node=>{
      node.textContent=bestValue==null?'尚未完成测试':fmt(bestValue)+' 词';
    });
  }
  async function refreshBest(){
    const uid=currentAuthUser?.id;
    if(!uid||!neSupabase)return;
    if(bestOwner===uid)showBest(uid,bestValue);
    try{
      const {data,error}=await neSupabase.rpc('ne_vocabulary_scan',{p_action:'best'});
      if(error)throw error;
      showBest(uid,data.best);
    }catch{
      if(uid===currentAuthUser?.id&&bestOwner!==uid)
        document.querySelectorAll('[data-vocab-best]').forEach(n=>n.textContent='暂未同步');
    }
  }
  function entry(){
    return `<div style="display:flex;align-items:center;justify-content:space-between;flex-wrap:wrap;gap:12px;padding:14px 18px;margin:12px 0;border:1px solid #78cddd44;border-radius:14px;background:#10293a88">
      <div><small style="display:block;color:#a6ccdc">个人词汇总量</small>
      <strong data-vocab-best style="font-size:22px;color:#e3f7ff" aria-live="polite">同步中…</strong></div>
      <button class="btn secondary" onclick="NEVocabulary.enter()">${state.initialRewardClaimed?'重测词汇量':'测试词汇量'} →</button></div>`;
  }
  function enter(){
    state.quizRunId=null;
    render('vocabulary');
    document.querySelector('#vscan [data-step="open"]')?.click();
  }
  const button = (action, title, secondary=false) =>
    `<button type="button" class="btn ${secondary?'secondary':''}" data-step="${action}">${title}</button>`;
  const meter = (a) => {
    const n = a?.asked || 0;
    const stage = a?.finished ? '测验报告' : a?.verify ? '追加验证' :
      n<10 ? '基础探测' : n<26 ? '自适应定位' : n<41 ? '边界验证' : '交叉验证';
    const stop = a?.verify ? 60 : 50;
    const detail = a?.finished ? '模型参考范围 '+fmt(a.lo)+'–'+fmt(a.hi)+' 词' :
      a?.verify ? '本次初估比原纪录高出 15% 以上，完成 10 道验证题后结算。' : '根据中文释义选择英文单词。';
    return `<header class="vs-meter">
      <div class="vs-tag"><i></i> NEW EARTH　/　VOCABULARY</div>
      <div class="vs-total" aria-live="polite">${!a?.finished ? '<h1>中译英测试</h1>' :
        `<span>本次预估词汇量</span><div><b>${a.estimate==null?'—':fmt(a.estimate)}</b> 词</div>`}
      </div>
      ${detail?`<p>${detail}</p>`:''}
      <div class="vs-row"><strong>${stage}</strong><span>${a?.finished?'已完成 '+n+' 题':n+' / '+stop+' 题'}</span></div>
      <progress aria-label="答题进度" max="${stop}" value="${n}"></progress>
    </header>`;
  };
  const outcomes = {all:'全部', wrong:'答错', skipped:'不认识', right:'答对'};
  function outcome(row){
    if(row.picked === -1) return 'skipped';
    return row.picked === row.correct ? 'right' : 'wrong';
  }
  function answerRow(row){
    const type = outcome(row);
    const option = i => 'ABCD'[i] + ' · ' + escapeHtml(display(row.options[i]));
    const choices = row.options.map((_, i) => {
      const tag = i === row.correct ? '正确答案' : i === row.picked ? '你的选择' : '';
      return '<li>' + option(i) + ' ' + tag + '</li>';
    }).join('');
    return `<article data-outcome="${type}">
      <small>第 ${row.number} 题 · 难度 ${row.level} · ${outcomes[type]}</small>
      <h4 lang="zh-CN">${escapeHtml(row.word)}</h4>
      ${type==='wrong'?'<div>你的选择　'+option(row.picked)+'</div>':''}
      <strong>正确答案　${option(row.correct)}</strong>
      <details><summary>查看全部选项</summary><ul>${choices}</ul></details>
    </article>`;
  }
  function breakdown(rows){
    return [1,4,7,10,13].map(start=>{
      const group=rows.filter(row=>row.level>=start && row.level<start+3);
      const hits=group.filter(row=>outcome(row)==='right').length;
      const label=group.length ? hits+' / '+group.length : '未抽到';
      return `<div class="vs-band"><span>难度 ${start}–${start+2}</span>
        <progress aria-label="本轮答对比例" value="${hits}" max="${group.length||1}"></progress><span>${label}</span></div>`;
    }).join('');
  }
  function report(a){
    const rows = a.answers || [];
    if(!rows.length) return '<p>此报告仅保存了汇总成绩。新测试可查看逐题作答。</p>';
    const filters = Object.entries(outcomes).map(([key,label])=>{
      const count = key==='all' ? rows.length : rows.filter(row=>outcome(row)===key).length;
      return `<button type="button" data-filter="${key}" aria-pressed="${key==='all'}" ${count?'':'disabled'}>${label} ${count}</button>`;
    }).join('');
    return `<section class="vs-review"><h3>分段表现 · 答对 / 作答</h3>${breakdown(rows)}<h3>答题明细</h3>
      ${rows.length<a.asked?'<p>本次测试从第 '+rows[0].number+' 题开始保存明细。</p>':''}
      <div class="vs-filters">${filters}</div>
      <div class="vs-list" tabindex="0" aria-label="按题号排列的作答记录">${rows.map(answerRow).join('')}</div>
    </section>`;
  }
  function body(a){
    if(failed) return `<h2>进度待同步</h2><p>网络中断或本题已在其他页面提交。重新读取服务器记录即可继续。</p>${button('open','恢复进度')}`;
    if(!a) return `<h2>50 题自适应测试</h2>
      <p>从最简单的单词开始，系统根据每次作答调整难度。遇到生词可选「不认识」。若初估比已有纪录高出 15% 以上，将追加 10 题验证。</p>
      <div class="vs-note">${state.initialRewardClaimed?'可随时重测。本次估算更高时，更新个人词汇总量。':'首次完成可得 500–20,000 NEC 评估奖励，基地启动补助另计一次 500 NEC。'}</div>
      ${button('open','开始测试 / 恢复进度 →')}`;
    if(a.item){
      const opts = a.options.map((s,i)=>`<button type="button" data-choice="${i}"><span>${'ABCD'[i]}</span>${escapeHtml(display(s))}</button>`).join('');
      return `<div class="vs-row"><span>选择对应的英文单词</span><span>第 ${a.asked+1} 题${a.level?' · 难度 '+a.level+' / 15':''}</span></div>
        <h2 class="vs-word" lang="zh-CN" tabindex="-1">${escapeHtml(a.word)}</h2>
        <div class="vs-answers">${opts}</div>
        <button type="button" data-choice="-1" class="vs-unknown">不认识，下一题 →</button>
        ${a.asked>0?button('restart','重新抽题，从头测试',true):''}
        `;
    }
    const amount = a.reward+a.subsidy;
    const score = a.estimate;
    const previous = a.previous_personal_total;
    const result = previous==null
      ? '个人词汇总量 '+fmt(a.best??score)+' 词'
      : a.best>previous
        ? '已更新个人词汇总量，现为 '+fmt(a.best)+' 词'
        : '已保留原有测试记录，个人词汇总量仍为 '+fmt(a.best)+' 词';
    return `<h2>本次测验已完成</h2>
      <div class="vs-stats"><div>答对<strong>${a.hits}</strong></div><div>答错<strong>${a.asked-a.hits-a.skipped}</strong></div><div>不认识<strong>${a.skipped}</strong></div></div>
      <div class="vs-note">${result}<br>基础答对 ${a.base_hits} / 50${a.verify?'　验证答对 '+(a.hits-a.base_hits)+' / 10':''}<br>
      ${amount?'本次已到账 '+fmt(amount)+' NEC（评估 '+fmt(a.reward)+'，基地补助 '+fmt(a.subsidy)+'）':'本次重测不重复发奖。'}</div>
      ${button('new','重新测试',true)+button('home','返回学习')}${report(a)}`;
  }
  function content(){
    return `${meter(scan)}<div class="vs-card">${body(scan)}</div>
      <details class="vs-info"><summary>词汇量如何估算？</summary>
      <p>单词按词频、考试词表和已有难度分为 15 级。系统根据各级答题记录和猜测概率，估算你在本词库中能识别的英文单词数量。参考范围表示模型给出的不确定性，题目难度仍需用实际作答数据校准。</p></details>`;
  }
  function page(){
    if(owner!==currentAuthUser?.id){owner=currentAuthUser?.id;scan=null;failed=false;}
    return `<section id="vscan" aria-busy="${pending}" onclick="NEVocabulary.handle(event)">${content()}</section>`;
  }
  async function handle(e){
    const filter=e.target.closest('[data-filter]');
    if(filter){
      const section=filter.closest('.vs-review');
      section.querySelectorAll('[data-filter]').forEach(b=>b.setAttribute('aria-pressed',String(b===filter)));
      section.querySelectorAll('[data-outcome]').forEach(row=>{
        row.hidden=filter.dataset.filter!=='all' && row.dataset.outcome!==filter.dataset.filter;
      });
      section.querySelector('.vs-list').scrollTop=0;
      return;
    }
    const el=e.target.closest('[data-step],[data-choice]');
    if(!el || pending)return;
    if(!authReady || !currentAuthUser || !neSupabase){toast('正在连接服务器，请稍后再试。');return;}
    if(owner!==currentAuthUser.id){render('vocabulary');return;}
    const action=el.dataset.step || 'answer', uid=owner;
    if(action==='home'){scan=null;render('learning');return;}
    if(action==='restart' && scan.item && !window.confirm('重新抽题将结束本次未完成的答题。已结算的个人词汇总量会保留。继续吗？'))return;
    pending=true;
    const root=e.currentTarget;
    root.setAttribute('aria-busy','true');
    root.querySelectorAll('button').forEach(b=>b.disabled=true);
    el.classList.add('vs-picked');
    try{
      const {data,error}=await neSupabase.rpc('ne_vocabulary_scan',{
        p_action:action,p_id:scan?.id||null,p_item:scan?.item||null,
        p_choice:action==='answer'?Number(el.dataset.choice):null
      });
      if(error || !data?.id)throw error||Error('No session');
      if(uid!==currentAuthUser?.id)return;
      failed=false;
      const settled=data.finished && data.asked!==scan?.asked;
      scan=data;
      showBest(uid,data.best);
      if(settled){
        Promise.allSettled([loadPlayerProgress(),loadGlobalRankings()]).then(()=>{if(uid===currentAuthUser?.id)sync()});
      }
    }catch(err){
      failed=true;
    }finally{
      pending=false;
      const active=document.getElementById('vscan');
      if(active && uid===currentAuthUser?.id){
        active.innerHTML=content();
        active.setAttribute('aria-busy','false');
        if(active.getBoundingClientRect().top < -80)active.scrollIntoView({block:'start'});
        active.querySelector('.vs-word')?.focus({preventScroll:true});
      }
    }
  }
  return {entry,enter,refreshBest,page,handle,display,spelling,example};
})();
