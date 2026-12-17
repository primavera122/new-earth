/* Independent presentation layer. Calls existing routes; never rewrites render or data handlers. */
(function(){
 'use strict';
 const sidebar=document.querySelector('.sidebar'),main=document.getElementById('main'),app=document.getElementById('app');
 if(!sidebar||!main||!app)return;
 const groups=[
  {key:'today',label:'今日',home:'world',icon:'<path d="M3 10.5 12 3l9 7.5V21H3Z"/><path d="M9 21v-7h6v7"/>',items:[['world','世界首页'],['learning','学习中心'],['learning','每日复习','memoryPractice']]},
  {key:'explore',label:'探索',home:'encyclopedia',icon:'<circle cx="12" cy="12" r="9"/><path d="m15.5 8.5-2 5-5 2 2-5Z"/>',items:[['encyclopedia','3D地球 · 世界建筑大典']]},
  {key:'build',label:'建造',home:'base',icon:'<path d="m12 3 9 5v8l-9 5-9-5V8Z"/><path d="m3 8 9 5 9-5M12 13v8"/>',items:[['base','我的基地'],['workshop','建筑工坊'],['workshop','作品库','myCreationCollection']]},
  {key:'social',label:'社区',home:'community',icon:'<path d="M21 11a7 7 0 0 1-7 7H9l-5 3 1-5a7 7 0 0 1 1-11 10 10 0 0 1 8-2 7 7 0 0 1 7 8Z"/><path d="M8 11h.01M12 11h.01M16 11h.01"/>',items:[['community','动态 · 好友 · 私信 · PK'],['rankings','全球排行榜']]},
  {key:'mine',label:'我的',home:'profile',icon:'<circle cx="12" cy="8" r="4"/><path d="M4 21v-2a8 8 0 0 1 16 0v2"/>',items:[['profile','个人档案'],['vocabulary','词汇测试'],['rules','世界法则']]}
 ];
 const nav=document.createElement('nav');nav.className='ne-mobile-nav';nav.setAttribute('aria-label','主导航');
 const secondary=document.createElement('div');secondary.className='ne-mobile-secondary';secondary.setAttribute('aria-label','当前分区功能');
 const primary=document.createElement('div');primary.className='ne-mobile-primary';
 const desktop=matchMedia('(min-width:901px)');
 nav.append(secondary,primary);sidebar.insertBefore(nav,sidebar.querySelector('.sidebottom'));
 let selectedAnchor='',lastPage='',lastGroup='',secondaryButtons=[];
 function groupFor(page){return groups.find(g=>g.items.some(i=>i[0]===page))||groups.find(g=>g.key===(page==='playerPublic'?'social':'today'));}
 function navigate(page,anchor=''){
  if(!pages[page])return;
  selectedAnchor=anchor;
  if(state.page!==page)render(page);
  if(anchor)requestAnimationFrame(()=>{if(state.page===page)document.getElementById(anchor)?.scrollIntoView({block:'start',behavior:'auto'});});
  syncNav();
 }
 for(const group of groups){
  const button=document.createElement('button');button.type='button';button.dataset.neGroup=group.key;
  button.innerHTML='<svg viewBox="0 0 24 24" aria-hidden="true">'+group.icon+'</svg><span>'+group.label+'</span>';
  button.addEventListener('click',()=>{if(groupFor(state.page).key!==group.key||state.page==='playerPublic'||desktop.matches)navigate(group.home);});
  primary.appendChild(button);
 }
 function syncNav(){
  const page=state.page,g=groupFor(page);
  if(page!==lastPage){if(!g.items.some(i=>i[0]===page&&i[2]===selectedAnchor))selectedAnchor='';lastPage=page;}
  if(lastGroup!==g.key){
   lastGroup=g.key;secondary.replaceChildren();secondaryButtons=[];
   // Explore already contains both globe and index in one page.
   if(g.items.length>1)for(const item of g.items){
    const b=document.createElement('button');b.type='button';b.textContent=item[1];b.addEventListener('click',()=>navigate(item[0],item[2]||''));secondary.appendChild(b);secondaryButtons.push([b,item]);
   }
  }
  for(const b of primary.querySelectorAll('[data-ne-group]')){
   const active=b.dataset.neGroup===g.key;
   b.classList.toggle('active',active);
   if(active){
    b.setAttribute('aria-current','true');
    if(desktop.matches&&b.nextElementSibling!==secondary)b.after(secondary);
   }else b.removeAttribute('aria-current');
  }
  if(!desktop.matches&&secondary.parentNode!==nav)nav.insertBefore(secondary,primary);
  for(const [b,item] of secondaryButtons){const active=(item[0]===page||(page==='playerPublic'&&item[0]==='community'))&&(item[2]||'')===selectedAnchor;b.classList.toggle('active',active);if(active)b.setAttribute('aria-current','page');else b.removeAttribute('aria-current');}
 }
 desktop.addEventListener('change',syncNav);
 function fold(panel,label){
  if(!panel||panel.querySelector(':scope > .ne-ui-fold'))return;
  const details=document.createElement('details');details.className='ne-ui-fold';
  const summary=document.createElement('summary');summary.textContent=label;
  const body=document.createElement('div');
  while(panel.firstChild)body.appendChild(panel.firstChild);
  details.append(summary,body);panel.appendChild(details);
 }
 function refinePage(){
  const page=state.page;
  main.dataset.neView=page;syncNav();
  if(page==='learning'&&state.initialRewardClaimed&&state.baseSubsidyClaimed){
   const metrics=main.querySelector('.learning-modules');
   const card=metrics?.nextElementSibling?.firstElementChild;
   if(card&&card.querySelector('.eyebrow')?.textContent.includes('WORD ASSESSMENT'))fold(card,'词汇评估 · 初始奖励已领取');
  }
  if(page==='workshop'){
   // Preserve the actual input nodes and all existing event handlers.
   fold(main.querySelector('.arch-component-panel'),'高级编辑 · 自由构件与坐标');
   for(const panel of main.querySelectorAll('.panel')){
    if(panel.querySelector('h3')?.textContent.trim()==='建筑概念效果图')panel.remove();
   }
   const hud=main.querySelector('.arch3d-hud > span');
   if(hud)hud.textContent='LIVE ARCHITECTURE / 三维预览';
   const sub=main.querySelector('.pagehead .sub');
   if(sub)sub.textContent='设计建筑、预览造型，并保存你的个人作品。自定义图片通过审核后展示。';
  }
  if(page==='base'){
   const note=main.querySelector('.base-storm-note');
   if(note){note.textContent='风暴预报 · 暂不自动结算';note.classList.add('ne-ui-preview-note');}
  }
 }
 // Only observe top-level page replacements. Never touch the globe canvas or its children.
 const observer=new MutationObserver(()=>{try{refinePage();}catch(e){console.warn('Optional presentation layer:',e);}});
 observer.observe(main,{childList:true});
 try{refinePage();sidebar.classList.add('ne-shell-ready');app.classList.add('ne-mobile-shell-ready');}catch(e){observer.disconnect();nav.remove();console.warn('Optional navigation unavailable:',e);}
})();
