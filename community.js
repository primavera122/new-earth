/* NEW EARTH Community + PK client module. Kept separate from the legacy world systems. */
const neCommunity = {
  tab: 'feed', posts: [], friends: [], requests: [], search: [], threads: [],
  activeThread: null, messages: [], myBuildings: [], arenaMatches: [],
  pk: null, pkChannel: null, feedChannel: null, timer: null,
  secondsLeft: 150, loading: false
};

// Panoramic illustrations share a horizon but keep the two sections distinct.
function nePanorama(archive){
  const art=archive?`
    <circle cx="385" cy="81" r="57" fill="url(#neSun)"/>
    <g fill="none" stroke="#ffdeab" opacity=".58"><circle cx="385" cy="81" r="66"/><circle cx="385" cy="81" r="74" stroke-dasharray="1 5"/></g>
    <path fill="#915970" d="M0 116L162 70 201 90 289 58 362 100 440 81 498 55 569 93 640 49V160H0"/>
    <path fill="#573e68" d="M0 120L197 76 247 104 312 80 393 117 519 69 550 86 640 74V160H0"/>
    <g fill="#211e40"><path d="M0 130L209 101 246 118 292 87 348 122 409 121 461 93 533 110 640 83V160H0"/>
      <path d="M244 118L292 87 280 118Z" fill="#be7969"/>
      <g transform="translate(411 24)" stroke="#ffcc88" stroke-width=".7">
        <path d="M-6 34L54 6 114 34V41H-6Z M6 31L54 10 102 31Z" fill-rule="evenodd"/>
        ${Array.from({length:8},(_,i)=>`<path transform="translate(${i*14})" d="M0 41H11L9 46 10 86H1L2 46Z"/>`).join('')}
        <path d="M-6 86H115V92H-6ZM-13 92H122V98H-13Z"/>
      </g>
    </g>
    <path fill="#101831" d="M0 146L201 123 257 137 368 118 510 121 640 97V160H0"/>
    <path fill="#09172a" d="M0 148L135 132 358 150 492 132 589 123 640 129V160H0"/>`:`
    <g fill="none" stroke="#95eaff" stroke-width=".9">
      <path d="M58 157Q264 -30 417 102T674 35M166 140Q396 -114 569 129M256 126Q417 0 640 72M120 119Q430 164 580 -5" opacity=".65"/>
      <ellipse cx="446" cy="105" rx="207" ry="57" transform="rotate(-15 446 105)" stroke-dasharray="2 5"/>
    </g>
    ${[[207,79],[324,28],[417,102],[550,20],[536,55],[301,97],[473,64]].map(([x,y],i)=>`<g transform="translate(${x} ${y})" fill="${i%2?'#ffce92':'#84ffff'}"><circle r="12" opacity=".13"/><circle r="7" opacity=".28"/><circle r="3"/><circle r="1.6" fill="white"/></g>`).join('')}
    <ellipse cx="390" cy="437" rx="523" ry="330" fill="url(#neOcean)" stroke="#b8ffff" stroke-width="2"/>
    <g stroke="#78dfff" fill="none" opacity=".35">
      ${Array.from({length:8},(_,i)=>`<ellipse cx="390" cy="437" rx="${523-i*22}" ry="${330-i*7}"/>`).join('')}
      ${Array.from({length:26},(_,i)=>`<path d="M390 107L${i*48-230} 228"/>`).join('')}
    </g>`;
  return `<svg class="ne-panorama" viewBox="0 0 640 160" aria-hidden="true">
    <defs><linearGradient id="neSun" x2="0" y2="1"><stop stop-color="#fff7bf"/><stop offset="1" stop-color="#ff8061"/></linearGradient>
    <linearGradient id="neOcean" x2="0" y2=".1"><stop stop-color="#88fdff"/><stop offset=".15" stop-color="#2088b2"/><stop offset=".6" stop-color="#133968"/><stop offset="1" stop-color="#071b36"/></linearGradient></defs>
    ${Array.from({length:86},(_,i)=>`<circle cx="${(i*173)%640}" cy="${(i*i*13)%131}" r="${.35+i%4*.22}" fill="#fff" opacity=".65"/>`).join('')}
    ${art}</svg>`;
}
function neNavIcon(key){
  const paths={
    feed:'M3 4h7v7H3zM14 4h7v4h-7zM3 15h7v5H3zM14 12h7v8h-7z',
    friends:'M14 8a4 4 0 1 1-8 0 4 4 0 1 1 8 0ZM3 20a7 6 0 0 1 14 0M17 5q6 3 0 6M18 14q4 1 4 6',
    messages:'M3 5h18v14H3zM3 6l9 7 9-7',
    arena:'M3 3l5 1 12 13-3 3L4 8zM14 19l5-5M19 19l2 2M14 7l2-3 5-1-1 5-3 2M8 14l-5 6M5 14l5 5',
    world:'M3 10h5l12-6v16L8 14H3zM8 10v4M5 14l2 6h3l-2-6',
    study:'M12 6Q7 3 2 5v14q5-2 10 1 5-3 10-1V5q-5-2-10 1v14',
    rules:'M12 2l9 4q0 13-9 16Q3 19 3 6zM8 12l3 3 5-6',
    like:'M12 21 4 13C-2 6 6 0 12 7 18 0 26 6 20 13Z',
    comment:'M21 11a9 8 0 0 1-12 8l-6 2 2-5a9 8 0 1 1 16-5ZM8 11h8'
  };
  return `<svg class="ne-nav-icon" viewBox="0 0 24 24" aria-hidden="true"><path d="${paths[key]}"/></svg>`;
}
function communityPage() {
  queueMicrotask(()=>{if(state.page==='community')communityMountTab(neCommunity.tab);});
  return `<header class="ne-vista ne-commons">
    ${nePanorama(false)}
    <div><small>GLOBAL COMMUNITY</small><h1>世界社区</h1></div>
  </header>`+
    '<nav class="ne-community-tabs">'+
      communityTabButton('feed','动态广场')+
      communityTabButton('friends','好友')+
      communityTabButton('messages','私信')+
      communityTabButton('arena','PK 竞技场')+
    '</nav><div id="neCommunityBody" class="ne-community"><div class="ne-community-empty">正在连接社区网络…</div></div>';
}
function communityTabButton(key,label){
  return '<button type="button" data-tab="'+key+'" class="'+(neCommunity.tab===key?'active':'')+'" onclick="communitySetTab(\''+key+'\')">'+neNavIcon(key)+label+'</button>';
}
// Retain the actual form controls, open replies and scroll position for each tab.
const nePanels=new Map();
function communityRememberTab(){
 const root=document.getElementById('neCommunityBody');
 const saved=nePanels.get(root?.dataset.tab);
 if(root&&saved?.root===root)saved.y=window.scrollY;
}
function communityMountTab(tab){
 const slot=document.getElementById('neCommunityBody');
 if(!slot)return;
 const uid=currentAuthUser?.id;
 if(neCommunity.panelOwner!==uid){nePanels.clear();neCommunity.panelOwner=uid;}
 const saved=nePanels.get(tab);
 const root=saved?.root||slot.cloneNode(false);
 root.dataset.tab=tab;
 if(!saved){
   root.innerHTML='<div class="ne-community-empty" role="status">正在连接社区…</div>';
   nePanels.set(tab,{root});
 }
 slot.replaceWith(root);
 document.querySelectorAll('.ne-community-tabs [data-tab]').forEach(b=>{
   const active=b.dataset.tab===tab;
   b.classList.toggle('active',active);
   b.setAttribute('aria-pressed',String(active));
 });
 communityPaintBadges();
 if(saved?.y!=null)window.scrollTo({top:saved.y,behavior:'instant'});
 else if(root.getBoundingClientRect().top<80)document.querySelector('.ne-community-tabs').scrollIntoView({block:'start',behavior:'instant'});
 communityLoadTab();
}
function communitySetTab(tab){
 if(state.page!=='community'){neCommunity.tab=tab;render('community');return;}
 if(neCommunity.tab===tab)return;
 communityRememberTab();
 neCommunity.tab=tab;
 communityMountTab(tab);
}
function communityCurrent(tab,root){
 return state.page==='community'&&neCommunity.tab===tab&&document.getElementById('neCommunityBody')===root;
}
function communitySetBody(html){
  const root=document.getElementById('neCommunityBody');
  if(root)root.innerHTML=html;
}
function communityRequireAuth(){
  if(!neSupabase||!currentAuthUser||!authReady){toast('请先连接 NEW EARTH 账号。');return false;}
  return true;
}
function communityLoadTab(){
  if(!communityRequireAuth()){communitySetBody('<div class="ne-community-empty">社区需要先连接探索者身份。</div>');return;}
  if(neCommunity.tab==='feed')communityLoadFeed();
  else if(neCommunity.tab==='friends')communityLoadFriends();
  else if(neCommunity.tab==='messages')communityLoadThreads();
  else if(neCommunity.tab==='arena'){if(neCommunity.inviteJoining)return;if(neCommunity.pk&&!neCommunity.pk.result&&!neCommunity.pk.waiting&&neCommunity.timer)communityRenderPk();else communityLoadArena();}
}
function communityCleanup(){
  if(!neCommunity)return;
  if(neCommunity.feedChannel){neSupabase?.removeChannel(neCommunity.feedChannel);neCommunity.feedChannel=null;}
  if(neCommunity.pkChannel){neSupabase?.removeChannel(neCommunity.pkChannel);neCommunity.pkChannel=null;}
  if(neCommunity.timer){clearInterval(neCommunity.timer);neCommunity.timer=null;}
}
function communitySubscribeFeed(){
  if(neCommunity.feedChannel||!neSupabase)return;
  neCommunity.feedChannel=neSupabase.channel('ne-community-feed')
    .on('postgres_changes',{event:'*',schema:'public',table:'community_posts'},event=>{
      const feed=nePanels.get('feed')?.root;
      if(!feed)return;
      const row=event.new||{};
      const card=feed.querySelector('#nePost-'+(row.id||event.old?.id));
      if(event.eventType==='DELETE'||(row.status&&row.status!=='published')){
        card?.remove();
        return;
      }
      // A background event must not replace the visible timeline or its editor.
      if(event.eventType==='INSERT'&&!card&&row.author_user_id!==currentAuthUser?.id){
        const button=feed.querySelector('#neNewPosts');
        if(button)button.hidden=false;
      }
    })
    .subscribe();
}
let neFeedVersion=0;
async function communityLoadFeed(){
  if(!communityRequireAuth())return;
  const root=document.getElementById('neCommunityBody');
  if(!root||!communityCurrent('feed',root))return;
  const request=++neFeedVersion;
  try{
    const res=await neSupabase.from('community_posts').select('*').eq('status','published').order('created_at',{ascending:false}).limit(40);
    if(res.error)throw res.error;
    let posts=res.data||[];
    const ids=posts.map(p=>p.author_explorer_id).filter(Boolean);
    const aiIds=posts.map(p=>p.ai_player_id).filter(Boolean);
    const postIds=posts.map(p=>p.id);
    const buildingIds=posts.map(p=>p.building_id).filter(Boolean);
    const eventIds=posts.map(p=>p.world_event_id).filter(Boolean);
    const jobs=[];
    jobs.push(ids.length?neSupabase.from('community_member_directory').select('auth_user_id,explorer_id,nickname,faction_code,avatar_path').in('explorer_id',ids):Promise.resolve({data:[],error:null}));
    jobs.push(aiIds.length?neSupabase.from('ai_players').select('id,display_name,tagline').in('id',aiIds):Promise.resolve({data:[],error:null}));
    jobs.push(postIds.length?neSupabase.from('community_post_likes').select('post_id,user_id').in('post_id',postIds):Promise.resolve({data:[],error:null}));
    jobs.push(postIds.length?neSupabase.from('community_comments').select('post_id').in('post_id',postIds).eq('status','published'):Promise.resolve({data:[],error:null}));
    jobs.push(buildingIds.length?neSupabase.from('player_buildings').select('id,name,explorer_id,template_type,creator_note,review_status,style,scale,floors,image_paths').in('id',buildingIds).eq('review_status','approved').eq('is_active',true):Promise.resolve({data:[],error:null}));
    jobs.push(neSupabase.from('player_buildings').select('id,name,template_type,creator_note').eq('explorer_id',state.id).eq('review_status','approved').eq('is_active',true).order('created_at',{ascending:false}));
    jobs.push(neSupabase.from('world_events').select('id,event_type,title,body,related_explorer_id,threshold_value,metadata,started_at,ends_at,created_at').order('created_at',{ascending:false}).limit(12));
    jobs.push(neSupabase.from('player_progress').select('community_influence_points').eq('auth_user_id',currentAuthUser.id).maybeSingle());
    jobs.push(eventIds.length?neSupabase.from('world_events').select('id,event_type,title,body,related_explorer_id,threshold_value,metadata,started_at,ends_at,created_at').in('id',eventIds):Promise.resolve({data:[]}));
    jobs.push(neSupabase.rpc('get_friend_vocab_broadcasts'));
    const all=await Promise.all(jobs);
    all.forEach((x,i)=>{if(x.error){if(i===4||i===5||i===6||i>=8){console.warn('Optional community data unavailable',x.error);all[i]={data:[],error:null};}else throw x.error;}});
    const members=all[0].data||[], ai=all[1].data||[], likes=all[2].data||[], comments=all[3].data||[], buildings=all[4].data||[], worldEvents=(all[6].data||[]).filter(e=>e.event_type!=='building_approved'), myInfluence=all[7].data?.community_influence_points||0;
    const memberMap=Object.fromEntries(members.map(x=>[x.explorer_id,x]));
    const eventMap=Object.fromEntries([...worldEvents,...(all[8].data||[])].map(e=>[e.id,e]));
    const friendEvents=Array.isArray(all[9].data)?all[9].data:[];
    posts=posts.filter(p=>eventMap[p.world_event_id]?.event_type!=='building_approved');
    const eventPeople=await neBroadcastContext([...Object.values(eventMap),...friendEvents]);
    if(!communityCurrent('feed',root)||request!==neFeedVersion)return;
    const aiMap=Object.fromEntries(ai.map(x=>[x.id,x]));
    const buildingMap=Object.fromEntries(buildings.map(x=>[x.id,x]));
    const liked=new Set(likes.filter(x=>x.user_id===currentAuthUser.id).map(x=>x.post_id));
    const likeCount={},commentCount={};
    likes.forEach(x=>likeCount[x.post_id]=(likeCount[x.post_id]||0)+1);
    comments.forEach(x=>commentCount[x.post_id]=(commentCount[x.post_id]||0)+1);
    const previous=new Map(neCommunity.posts.map(p=>[p.id,p]));
    neCommunity.posts=posts;
    const overview=communityOverview(myInfluence,worldEvents,friendEvents);
    if(!root.querySelector('#neCommunityFeed')){
      communitySetBody(overview+communityActivityBar()+communityRenderComposer(all[5].data||[])+'<div class="ne-community-stack" id="neCommunityFeed"></div>');
    }else if(!root.querySelector('.ne-overview').contains(document.activeElement)){
      root.querySelector('.ne-overview').outerHTML=overview;
    }
    communityBindOverview(worldEvents,friendEvents,eventPeople);
    root.querySelectorAll('.ne-activity [data-kind]').forEach(b=>b.onclick=()=>communityOpenActivity(b.dataset.kind));
    const refresh=root.querySelector('#neNewPosts');
    refresh.hidden=true;
    refresh.onclick=async()=>{
      await communityLoadFeed();
      if(root.isConnected)root.querySelector('#neCommunityFeed')?.scrollIntoView({block:'start'});
    };
    communityPaintBadges();
    const feed=root.querySelector('#neCommunityFeed');
    const anchor=[...feed.children].find(el=>el.getBoundingClientRect().bottom>80);
    const top=anchor?.getBoundingClientRect().top;
    const activeIds=new Set(posts.map(p=>'nePost-'+p.id));
    for(const node of [...feed.children])if(!activeIds.has(node.id))node.remove();
    let cursor=feed.firstElementChild;
    for(const p of posts){
      let card=document.getElementById('nePost-'+p.id);
      if(!card||previous.get(p.id)?.updated_at!==p.updated_at){
        const html=communityRenderPost(p,memberMap,aiMap,buildingMap,liked,likeCount,commentCount,eventMap[p.world_event_id],eventPeople);
        if(!card){
          if(cursor)cursor.insertAdjacentHTML('beforebegin',html);
          else feed.insertAdjacentHTML('beforeend',html);
        }else{
          const replies=card.querySelector('[id^="neComments-"]');
          card.outerHTML=html;
          if(replies)document.getElementById('neComments-'+p.id)?.replaceWith(replies);
        }
        card=document.getElementById('nePost-'+p.id);
      }else if(!neLikeBusy.has('post'+p.id)){
        communityPaintLike(card.querySelector('[data-post-like]'),liked.has(p.id),likeCount[p.id]||0);
      }
      if(!neCommentBusy.has(p.id))card.querySelector('[data-post-comments]').textContent='评论 '+(commentCount[p.id]||0);
      cursor=card.nextElementSibling;
    }
    if(!posts.length)feed.innerHTML='<div class="ne-community-empty">这里还没有动态。</div>';
    if(anchor?.isConnected&&top<innerHeight&&scrollY>0){
      const offset=anchor.getBoundingClientRect().top-top;
      if(Math.abs(offset)>1)window.scrollBy({top:offset,behavior:'instant'});
    }
    communitySubscribeFeed();
  }catch(e){
    if(!communityCurrent('feed',root)||request!==neFeedVersion)return;
    console.error('Community feed failed',e);
    if(root.querySelector('#neCommunityFeed')){toast('刷新失败，已保留当前内容。');return;}
    communitySetBody('<div class="ne-community-empty">社区动态暂时无法读取：'+escapeHtml(e.message||'网络错误')+'<br><button class="btn" style="margin-top:10px" onclick="communityLoadFeed()">重新加载</button></div>');
  }
}
// Keep every community shortcut above the composer, regardless of feed length.
function communityOverview(influence,world,friends){
  return `<section class="ne-overview" aria-label="社区概览">
    <button class="ne-points" data-info="points" aria-haspopup="dialog">
      <span>我的社区影响力 <i aria-hidden="true">ⓘ</i></span>
      <b>${Number(influence).toLocaleString()}</b>
    </button>
    <div class="ne-rival">
      <span class="ne-community-avatar" aria-hidden="true">AI</span>
      <div><b>NEW EARTH AI</b><small>官方 AI · 10,000 词级别</small></div>
      <button type="button" class="btn secondary" id="neChallengeAI">挑战</button>
    </div>
    <nav class="ne-overview-links" aria-label="社区信息">
      <button data-info="world" aria-haspopup="dialog">${neNavIcon('world')}世界播报</button>
      <button data-info="friends" aria-haspopup="dialog">${neNavIcon('study')}好友学习动态${friends.length?'<small>'+friends.length+'</small>':''}</button>
      <button data-info="rules" aria-haspopup="dialog">${neNavIcon('rules')}社区公约</button>
    </nav>
  </section>`;
}
function communityBindOverview(world,friends,names){
  const root=document.querySelector('#neCommunityBody .ne-overview');
  if(!root)return;
  root.querySelector('#neChallengeAI').onclick=()=>communitySetTab('arena');
  const sections={
    world:['世界播报 · 文明档案',world,'暂时没有世界播报。'],
    friends:['好友学习动态',friends,'暂时没有可见的好友学习进步记录。'],
    points:['我的社区影响力',[],'他人为你的动态或建筑点一次有效赞，社区影响力增加 5 点。取消点赞或删除内容时会扣回对应奖励。'],
    rules:['社区公约',[],'请尊重其他探索者，保护个人隐私。请勿骚扰他人或发布违法、有害内容。遇到不当内容，可以举报或屏蔽相关账号。']
  };
  for(const btn of root.querySelectorAll('[data-info]')){
    btn.onclick=()=>{
      const [title,events,hint]=sections[btn.dataset.info];
      const panel=communityDialog('neOverviewDialog','neOverviewTitle',
        '<div class="ne-friends-heading"><h2 id="neOverviewTitle">'+title+'</h2><button type="button" class="ne-dialog-close" aria-label="关闭" autofocus>×</button></div>'+
        '<div class="ne-info-scroll">'+(events.length?events.map(e=>neBroadcastCard(e,names)).join(''):'<p>'+hint+'</p>')+'</div>');
      if(btn.dataset.info==='world')neWorldArchive(panel,events,names);
      panel.querySelector('.ne-dialog-close').onclick=()=>panel.close();
    };
  }
}
function communityRenderComposer(buildings){
  const opts=['<option value="">不附带建筑作品</option>'].concat((buildings||[]).map(b=>'<option value="'+b.id+'">'+escapeHtml(b.name)+' · '+escapeHtml(b.template_type||'建筑')+'</option>')).join('');
  return '<section class="ne-community-panel"><div style="display:flex;align-items:center;gap:12px;margin-bottom:12px">'+communityProfileAvatar({explorer_id:state.id,nickname:state.player,avatar_path:state.avatar})+'<div><strong>'+escapeHtml(state.player)+'</strong><div class="ne-community-muted">点击头像查看我的公开主页</div></div></div><h3>发布一条动态</h3><textarea id="neCommunityText" class="ne-community-field ne-community-textarea" maxlength="2000" placeholder="分享你的学习进展、想法，或者向其他探索者打个招呼…"></textarea>'+
    '<div class="ne-community-row" style="margin-top:9px"><input id="neCommunityFiles" type="file" accept="image/jpeg,image/png,image/webp,image/gif" multiple class="ne-community-field" style="max-width:100%"><select id="neCommunityBuilding" class="ne-community-field" style="max-width:260px">'+opts+'</select><button class="btn" id="neCommunityPublish" onclick="communitySubmitPost()">发布动态</button></div>'+
    '<div class="ne-community-muted" style="margin-top:7px">最多4张图片，每张不超过8MB。建筑作品是可选附件；图片仅接受 JPG、PNG、WEBP、GIF。</div></section>';
}
function communityRenderPost(p,memberMap,aiMap,buildingMap,liked,likeCount,commentCount,event,eventPeople={}){
  const ai=aiMap[p.ai_player_id],m=memberMap[p.author_explorer_id];
  const name=p.author_type==='ai'?(ai?.display_name||'NEW EARTH AI'):(m?.nickname||p.author_explorer_id||'探索者');
  const meta=p.author_type==='ai'?(ai?.tagline||'官方 AI 竞技玩家'):(m?.faction_code||'NEW EARTH 探索者');
  const building=buildingMap[p.building_id];
  const imageHtml=(p.image_urls||[]).map(url=>'<img src="'+escapeHtml(safeHttpsUrl(url))+'" loading="lazy" alt="社区图片">').join('');
  const typeLabel=p.post_type==='pk_invite'?'PK 邀请':p.post_type==='building'?'建筑分享':p.post_type==='system'?'世界播报':'社区动态';
  return '<article class="ne-community-post" id="nePost-'+p.id+'"><div class="ne-community-posthead">'+(p.author_type==='player'&&p.author_explorer_id?communityProfileAvatar({...m,explorer_id:p.author_explorer_id,nickname:name,avatar_path:m?.avatar_path||(p.author_explorer_id===state.id?state.avatar:'')}):'<div class="ne-community-avatar">'+(p.author_type==='ai'?'AI':escapeHtml((name||'NE').slice(0,2)))+'</div>')+'<div style="min-width:0;flex:1"><div class="ne-community-author">'+escapeHtml(name)+' '+(p.author_type==='ai'?'<span class="ne-community-pill">OFFICIAL AI</span>':'')+'</div><div class="ne-community-meta">'+escapeHtml(meta)+' · '+escapeHtml(communityTime(p.created_at))+' · '+typeLabel+'</div></div>'+(p.author_user_id&&p.author_user_id!==currentAuthUser.id?'<button class="ne-community-actions-btn" onclick="communityReportPost(\''+p.id+'\',\''+p.author_user_id+'\')">举报</button>':'')+'</div>'+
    (event?neBroadcastCard(event,eventPeople):(p.content?'<div class="ne-community-content">'+escapeHtml(p.author_type==='ai'?String(p.content).replaceAll('\\n','\n'):p.content)+'</div>':''))+
    (imageHtml?'<div class="ne-community-images">'+imageHtml+'</div>':'')+
    (building?'<div class="ne-community-panel ne-post-creation">'+communityCreationPreview(building)+'<div class="ne-community-actions"><button data-building-like="'+building.id+'" onclick="communityToggleBuildingLike(\''+building.id+'\')">建筑点赞</button><button data-building-comments="'+building.id+'" onclick="communityToggleBuildingComments(\''+building.id+'\',this)">建筑评论</button></div><div data-discussion="'+building.id+'"></div></div>':'')+
    (p.pk_match_id?'<div class="ne-community-actions"><button onclick="communitySetTab(\'arena\')">前往竞技场查看挑战 →</button></div>':'')+
    '<div class="ne-community-actions"><button data-post-like="'+p.id+'" aria-pressed="'+liked.has(p.id)+'" class="'+(liked.has(p.id)?'active':'')+'" onclick="communityTogglePostLike(\''+p.id+'\')">♡ '+(likeCount[p.id]||0)+' 点赞</button><button data-post-comments="'+p.id+'" onclick="communityToggleComments(\''+p.id+'\')">评论 '+(commentCount[p.id]||0)+'</button>'+(p.author_user_id&&p.author_user_id!==currentAuthUser.id?'<button onclick="communityBlockUser(\''+p.author_user_id+'\')">屏蔽作者</button>':'')+'</div>'+
    '<div id="neComments-'+p.id+'" class="hidden"><div id="neCommentsList-'+p.id+'" class="ne-community-comment-list"></div><div id="neCommentReply-'+p.id+'" class="ne-comment-reply-target" aria-live="polite"></div><div class="ne-community-comment"><input id="neCommentInput-'+p.id+'" class="ne-community-field" maxlength="1000" placeholder="写下友善的评论…"><button class="btn" id="neCommentSend-'+p.id+'" onclick="communityAddComment(\''+p.id+'\')">发送</button></div></div></article>';
}
function communityTime(value){
  try{return new Date(value).toLocaleString('zh-CN',{month:'numeric',day:'numeric',hour:'2-digit',minute:'2-digit'});}catch(e){return '';}
}
async function communityLoadMyBuildings(){
  const {data,error}=await neSupabase.from('player_buildings').select('id,name,template_type,creator_note').eq('explorer_id',state.id).eq('review_status','approved').eq('is_active',true).order('created_at',{ascending:false});
  if(error)throw error;
  neCommunity.myBuildings=data||[];
  return neCommunity.myBuildings;
}
async function communityInsertPost(content,buildingId,images=[]){
  const {error}=await neSupabase.from('community_posts').insert({
    author_type:'player',author_user_id:currentAuthUser.id,author_explorer_id:state.id,
    post_type:buildingId?'building':'post',content,image_urls:images,building_id:buildingId
  });
  if(error)throw error;
}

function communityDialog(id,labelId,content){
  const dlg=document.createElement('dialog');
  dlg.id=id;
  dlg.className='ne-community-dialog';
  dlg.setAttribute('aria-labelledby',labelId);
  dlg.innerHTML=content;
  document.body.appendChild(dlg);
  dlg.addEventListener('close',()=>dlg.remove(),{once:true});
  dlg.showModal();
  return dlg;
}

// Use a lightweight silhouette in the feed. Only load an interactive model on demand.
function communityCreationPreview(x,composing=false){
  const paths={
    spire_ark:'M9 51h46M16 51l7-27 5-4 4-15 4 15 5 4 7 27M32 5v46M23 24l9 8 9-8M22 37l10 7 10-7',
    twin_towers:'M6 51h52M12 51V17l13-7v41M38 51V10l13 7v34M25 30h13m-13 6h13M18 21v25m27 0V21',
    dome_temple:'M6 50h52M10 29h44M13 29a19 19 0 0 1 38 0M25 29q1-14 7-19 6 5 7 19M14 30v20m12-20v20m12-20v20m12-20v20',
    eco_megastructure:'M5 51h54M9 51V39h46v12M14 39V27h36v12M19 27V15h26v12M28 15V8h8v7M23 39V27m18 0v12',
    eastern_palace:'M6 51h52M12 51V36m40 15V36M16 26v-7m32 7v-7M5 34q17-1 27-13 10 12 27 13H5M11 19Q23 17 32 6q9 11 21 13H11M26 51V40h12v11',
    orbital_citadel:'M32 4v52M5 30a27 11 0 1 0 54 0 27 11 0 1 0-54 0M12 30a20 6 0 1 0 40 0 20 6 0 1 0-40 0M24 24l8-14 8 14M22 40l10 10 10-10'
  };
  const photo=x.image_paths?.[0];
  const src=photo?safeHttpsUrl(neSupabase.storage.from('building-images').getPublicUrl(photo).data.publicUrl):'';
  const media=src?'<img alt="建筑作品预览" src="'+escapeHtml(src)+'" loading="lazy">':
    '<svg aria-hidden="true" viewBox="0 0 64 60" stroke="currentColor" stroke-width="1.65" fill="none" stroke-linejoin="round"><path d="'+(paths[x.template_type]||paths.spire_ark)+'"/></svg>';
  const design=x.design_snapshot||x;
  const meta=[design.style,design.scale,design.floors?design.floors+' 层':''].filter(Boolean).join(' · ');
  const open=composing?'':'<button class="ne-view-creation" data-id="'+escapeHtml(x.id)+'" onclick="communityViewCreation(this)">查看作品 →</button>';
  return '<div class="ne-creation-preview"><div class="ne-creation-art">'+media+'</div><div><b>'+escapeHtml(x.name)+'</b><small>'+escapeHtml(meta)+'</small>'+open+'</div></div>'+
    (x.creator_note?'<p class="ne-creator-note"><span>构筑者简介</span>'+escapeHtml(x.creator_note)+'</p>':'');
}
async function communityViewCreation(btn){
  btn.disabled=true;
  try{
    const {data,error}=await neSupabase.from('player_buildings')
      .select('id,explorer_id,name,template_type,style,material,scale,floors,color,creator_note,description,design_snapshot,image_paths,level,total_spent,influence_points')
      .eq('id',btn.dataset.id).eq('review_status','approved').eq('is_active',true).single();
    if(error)throw error;
    if(btn.isConnected)openCreationDetail({...data,nickname:btn.closest('article')?.querySelector('.ne-community-author')?.textContent.trim()});
  }catch(e){toast('作品暂时无法读取，请稍后重试。');}
  finally{btn.disabled=false;}
}
function communityShareFromLibrary(id){
  const x=state.created.find(item=>item.id===id);
  if(x)communityOfferCreation(x,false);
}
function communityOfferCreation(x,newlyBuilt){
  if(!communityRequireAuth()||document.getElementById('neShareDialog'))return;
  if(!x.id||x.review_status!=='approved'||x.is_active===false||x.explorer_id!==state.id){
    toast('仅可分享自己已通过审核的作品。');return;
  }
  const owner=currentAuthUser.id;
  const dlg=communityDialog('neShareDialog','neShareTitle',
    '<div class="ne-community-kicker">NEW EARTH / 建筑工坊</div>'+
    '<h2 id="neShareTitle">建筑落成</h2>'+
    (newlyBuilt?'<p class="ne-build-receipt">已支付 '+Number(x.cost).toLocaleString()+' NEC　·　影响力 +'+Number(x.influence_points).toLocaleString()+'</p>':'')+
    '<div class="ne-share-card">'+communityCreationPreview(x,true)+'</div>'+
    '<p class="ne-share-question">要把这件作品分享至世界社区吗？</p>'+
    '<label class="ne-share-caption" hidden>分享感言（可选）<textarea class="ne-community-field" maxlength="2000" rows="3" placeholder="写下这座建筑的故事…"></textarea></label>'+
    '<div role="alert" class="ne-share-error"></div>'+
    '<div class="ne-dialog-actions"><button class="btn secondary" type="button" autofocus>暂不分享</button><button class="btn" type="button">分享至社区</button></div>');
  const [cancel,action]=dlg.querySelectorAll('.ne-dialog-actions button');
  const caption=dlg.querySelector('.ne-share-caption'),input=caption.querySelector('textarea');
  const error=dlg.querySelector('.ne-share-error');
  function compose(){
    dlg.querySelector('h2').textContent='分享至社区';
    dlg.querySelector('.ne-share-question').hidden=true;
    caption.hidden=false;
    cancel.textContent='取消';
    action.textContent='发布动态';
  }
  if(!newlyBuilt)compose();
  cancel.onclick=()=>dlg.close();
  dlg.oncancel=ev=>{if(action.disabled)ev.preventDefault();};
  action.onclick=async()=>{
    if(caption.hidden){compose();input.focus();return;}
    if(action.disabled)return;
    if(currentAuthUser?.id!==owner||state.id!==x.explorer_id){dlg.close();return;}
    error.textContent='';
    cancel.disabled=action.disabled=input.disabled=true;
    action.textContent='正在发布…';
    try{
      await communityInsertPost(input.value.trim(),x.id);
      dlg.close();
      toast('建筑动态已发布至世界社区。');
    }catch(e){
      error.textContent='动态发布失败，作品已保存。'+(e.message||'请稍后重试。');
      action.textContent='重新发布';
      cancel.disabled=action.disabled=input.disabled=false;
    }
  };
}

async function communitySubmitPost(){
  if(!communityRequireAuth())return;
  const btn=document.getElementById('neCommunityPublish');
  const content=document.getElementById('neCommunityText')?.value.trim()||'';
  const buildingId=document.getElementById('neCommunityBuilding')?.value||null;
  const files=Array.from(document.getElementById('neCommunityFiles')?.files||[]);
  if(!content&&!buildingId&&!files.length){toast('请先写点内容、选择图片或附带建筑作品。');return;}
  if(files.length>4){toast('最多上传4张图片。');return;}
  if(files.some(f=>!['image/jpeg','image/png','image/webp','image/gif'].includes(f.type)||f.size>8*1024*1024)){toast('图片格式不支持，或单张图片超过8MB。');return;}
  if(btn){btn.disabled=true;btn.textContent='正在发布…';}
  const uploaded=[];
  try{
    for(const file of files){
      const safeName=file.name.replace(/[^a-zA-Z0-9._-]/g,'_').slice(-70)||'image';
      const path=currentAuthUser.id+'/'+crypto.randomUUID()+'-'+safeName;
      const up=await neSupabase.storage.from('community-media').upload(path,file,{cacheControl:'3600',upsert:false,contentType:file.type});
      if(up.error)throw up.error;
      uploaded.push(neSupabase.storage.from('community-media').getPublicUrl(path).data.publicUrl);
    }
    await communityInsertPost(content,buildingId,uploaded);
    const panel=btn.closest('.ne-community-panel');
    if(panel.querySelector('#neCommunityText').value.trim()===content)panel.querySelector('#neCommunityText').value='';
    panel.querySelector('#neCommunityFiles').value='';
    panel.querySelector('#neCommunityBuilding').value='';
    toast('动态已发布。');
    communityLoadFeed();
  }catch(e){
    console.error(e);toast('发布失败：'+(e.message||'请稍后重试'));
  }finally{
    if(btn){btn.disabled=false;btn.textContent='发布动态';}
  }
}
const neLikeBusy=new Set();
function communityPaintLike(btn,liked,count){
 if(!btn)return;
 btn.classList.toggle('active',liked);
 btn.setAttribute('aria-pressed',String(liked));
 btn.textContent=(liked?'♥ ':'♡ ')+count+' 点赞';
}
function communityTogglePostLike(id){return communityLike('post',id);}
function communityToggleBuildingLike(id){return communityLike('building',id);}
async function communityLike(kind,id){
 const key=kind+id;
 if(!communityRequireAuth()||neLikeBusy.has(key))return;
 const uid=currentAuthUser.id, column=kind+'_id', table='community_'+kind+'_likes';
 const buttons=[...document.querySelectorAll('[data-'+kind+'-like="'+id+'"]')];
 neLikeBusy.add(key);
 const before=buttons.map(b=>[b,b.classList.contains('active'),b.textContent]);
 for(const [b,on,label] of before){
   b.disabled=true;
   const count=label.match(/[0-9]+/);
   if(count)communityPaintLike(b,!on,Math.max(0,Number(count[0])+(on?-1:1)));
   else b.textContent='处理中…';
 }
 try{
   const existing=await neSupabase.from(table).select(column).eq(column,id).eq('user_id',uid).maybeSingle();
   if(existing.error)throw existing.error;
   const res=existing.data?await neSupabase.from(table).delete().eq(column,id).eq('user_id',uid)
     :await neSupabase.from(table).insert({[column]:id,user_id:uid,...(kind==='post'?{explorer_id:state.id}:{})});
   if(res.error&&res.error.code!=='23505')throw res.error;
   const {data,error}=await neSupabase.from(table).select('user_id').eq(column,id);
   if(error)throw error;
   for(const b of buttons)communityPaintLike(b,data.some(r=>r.user_id===uid),data.length);
 }catch(e){
   for(const [b,on,label] of before){b.classList.toggle('active',on);b.setAttribute('aria-pressed',String(on));b.textContent=label;}
   toast('点赞未更新，'+(e.message||'请稍后重试'));}
 finally{neLikeBusy.delete(key);for(const b of buttons)b.disabled=false;}
}
async function communityToggleComments(postId){
  const panel=document.getElementById('neComments-'+postId);if(!panel)return;
  panel.classList.toggle('hidden');
  if(!panel.classList.contains('hidden'))communityLoadComments(postId);
}

const neCommentBusy=new Set();
function communityCommentTree(rows,names,postId){
 const byId=new Map(rows.map(x=>[x.id,x])),children=new Map(),roots=[],seen=new Set();
 for(const row of rows){const parent=row.parent_comment_id;if(parent&&parent!==row.id&&byId.has(parent)){if(!children.has(parent))children.set(parent,[]);children.get(parent).push(row);}else roots.push(row);}
 const renderRow=(x,depth)=>{
  if(seen.has(x.id))return '';seen.add(x.id);
  const name=names[x.explorer_id]||x.explorer_id||'探索者';
  const parent=byId.get(x.parent_comment_id),parentName=parent?(names[parent.explorer_id]||parent.explorer_id):'';
  return '<div class="ne-comment-thread" style="--reply-depth:'+Math.min(depth,3)+'"><div class="ne-community-comment-item"><div class="ne-comment-meta"><b>'+escapeHtml(name)+'</b><small>'+escapeHtml(communityTime(x.created_at))+'</small></div>'+
   (x.parent_comment_id?'<div class="ne-comment-parent">'+escapeHtml(parent?'回复 '+parentName:'回复原评论（暂不可见）')+'</div>':'')+
   '<div class="ne-comment-content">'+escapeHtml(x.content)+'</div><button type="button" class="ne-comment-reply" data-post="'+escapeHtml(postId)+'" data-parent="'+escapeHtml(x.id)+'" data-name="'+escapeHtml(name)+'" onclick="communitySelectCommentReply(this.dataset.post,this.dataset.parent,this.dataset.name)">回复</button></div></div>'+
   (children.get(x.id)||[]).map(c=>renderRow(c,depth+1)).join('');
 };
 let result=roots.map(x=>renderRow(x,0)).join('');for(const x of rows)if(!seen.has(x.id))result+=renderRow(x,0);
 return result||'<div class="ne-community-muted">还没有评论。</div>';
}
function communitySelectCommentReply(postId,parentId,name){
 const input=document.getElementById('neCommentInput-'+postId);if(!input||neCommentBusy.has(postId))return;
 input.dataset.parent=parentId||'';input.placeholder=parentId?'回复 '+String(name||'探索者')+'…':'写下友善的评论…';
 const label=document.getElementById('neCommentReply-'+postId);
 if(label){label.replaceChildren();if(parentId){const span=document.createElement('span');span.textContent='正在回复 '+String(name||'探索者');const b=document.createElement('button');b.type='button';b.textContent='取消回复';b.addEventListener('click',()=>communitySelectCommentReply(postId,'',''));label.append(span,b);}}
 if(parentId)input.focus();
}
async function communityLoadComments(postId){
 const root=document.getElementById('neCommentsList-'+postId);if(!root)return;
 const version=root.requestVersion=(root.requestVersion||0)+1;
 if(!root.childElementCount)root.innerHTML='<div class="ne-community-muted">正在读取评论…</div>';
 try{
  const {data,error,count}=await neSupabase.from('community_comments').select('id,user_id,explorer_id,parent_comment_id,content,created_at',{count:'exact'}).eq('post_id',postId).eq('status','published').order('created_at',{ascending:false}).order('id',{ascending:false}).limit(100);
  if(error)throw error;
  const rows=(data||[]).slice().reverse(),ids=[...new Set(rows.map(x=>x.explorer_id))];
  const people=ids.length?await neSupabase.from('community_member_directory').select('explorer_id,nickname').in('explorer_id',ids):{data:[]};
  if(root.requestVersion!==version)return;
  const btn=root.closest('article')?.querySelector('[data-post-comments]');
  if(btn)btn.textContent='评论 '+(count??rows.length);
  const names=Object.fromEntries((people.data||[]).map(x=>[x.explorer_id,x.nickname]));
  root.innerHTML=communityCommentTree(rows,names,postId)+(rows.length===100?'<div class="ne-community-muted">显示最近100条可见评论。</div>':'');
 }catch(e){if(root.requestVersion!==version)return;
 if(root.querySelector('.ne-comment-thread'))toast('评论刷新失败，请稍后重试。');
 else root.textContent='评论暂时无法读取，请关闭后重新展开。';console.warn('Comment read failed',e);}
}
async function communityAddComment(postId){
 if(!communityRequireAuth()||neCommentBusy.has(postId))return;
 const input=document.getElementById('neCommentInput-'+postId),content=input?.value.trim();
 if(!content){toast('请先输入评论。');return;}
 if(content.length>1000){toast('评论最多1000字。');return;}
 const button=document.getElementById('neCommentSend-'+postId),parent=input.dataset.parent||null;
 neCommentBusy.add(postId);input.readOnly=true;if(button){button.disabled=true;button.textContent='发送中…';}
 try{
  const {error}=await neSupabase.from('community_comments').insert({post_id:postId,parent_comment_id:parent,user_id:currentAuthUser.id,explorer_id:state.id,content});
  if(error)throw error;
  input.value='';toast('评论已发布。');
 }catch(e){toast('评论失败：'+(e.message||'请稍后重试'));return;}
 finally{neCommentBusy.delete(postId);input.readOnly=false;if(button){button.disabled=false;button.textContent='发送';}}
 if(document.getElementById('neCommentInput-'+postId)===input){communitySelectCommentReply(postId,'','');await communityLoadComments(postId);}
}
function communityToggleBuildingComments(buildingId,button){
 const root=button.closest('.ne-post-creation,.ne-building-community-actions')?.querySelector('[data-discussion]');
 if(!root||root.dataset.discussion!==buildingId)return;
 if(root.childElementCount){
   root.hidden=!root.hidden;
   if(root.hidden)return;
 }else{
   root.innerHTML='<div class="ne-community-comment-list"></div><form class="ne-community-comment"><input class="ne-community-field" maxlength="1000" placeholder="评论这件作品…" required><button class="btn" type="submit">发送</button></form>';
   root.querySelector('form').onsubmit=e=>{e.preventDefault();communityAddBuildingComment(root);};
 }
 communityReadBuildingComments(root);
}
async function communityReadBuildingComments(root){
 const id=root.dataset.discussion,list=root.querySelector('.ne-community-comment-list');
 const version=root.requestVersion=(root.requestVersion||0)+1;
 try{
   const {data,error,count}=await neSupabase.from('community_building_comments').select('explorer_id,content,created_at',{count:'exact'})
     .eq('building_id',id).eq('status','published').order('created_at',{ascending:false}).limit(100);
   if(error)throw error;
   const ids=[...new Set(data.map(x=>x.explorer_id))];
   const people=ids.length?await neSupabase.from('community_member_directory').select('explorer_id,nickname').in('explorer_id',ids):{data:[]};
   if(version!==root.requestVersion)return;
   const map=Object.fromEntries((people.data||[]).map(x=>[x.explorer_id,x.nickname]));
   list.innerHTML=data.reverse().map(x=>'<div class="ne-community-comment-item"><b>'+escapeHtml(map[x.explorer_id]||x.explorer_id)+'</b>'+escapeHtml(x.content)+'</div>').join('')||'<div class="ne-community-muted">暂无评论。</div>';
   document.querySelectorAll('[data-building-comments="'+id+'"]').forEach(btn=>{
     btn.textContent=(btn.closest('.ne-post-creation')?'建筑评论 ':'评论 ')+(count??data.length);
   });
 }catch(e){if(!list.childElementCount)list.textContent='评论暂时无法读取，请重新展开。';}
}
async function communityAddBuildingComment(root){
 const input=root.querySelector('input'),btn=root.querySelector('button'),content=input.value.trim();
 if(btn.disabled||!communityRequireAuth())return;
 if(!content){toast('请先输入评论。');return;}
 btn.disabled=true;btn.textContent='发送中…';input.readOnly=true;
 try{
   const {error}=await neSupabase.from('community_building_comments').insert({building_id:root.dataset.discussion,user_id:currentAuthUser.id,explorer_id:state.id,content});
   if(error)throw error;
   input.value='';toast('建筑评论已发布。');
   await communityReadBuildingComments(root);
 }catch(e){toast('评论未发送，内容已保留。'+(e.code==='42501'?'当前作品不可评论。':e.message||'请稍后重试。'));}
 finally{input.readOnly=false;btn.disabled=false;btn.textContent='发送';}
}
async function communityReportPost(postId,userId){
  const {error}=await neSupabase.from('community_user_reports').insert({reporter_user_id:currentAuthUser.id,target_user_id:userId||null,post_id:postId,reason:'other',details:'由社区动态入口提交的举报。'});
  toast(error?'举报提交失败：'+error.message:'已收到举报，平台将进行审核。');
}
async function communityBlockUser(userId){
  if(!confirm('屏蔽该用户？屏蔽后你们将无法通过社区私信交流。'))return;
  const {error}=await neSupabase.from('community_user_blocks').insert({user_id:currentAuthUser.id,blocked_user_id:userId});
  toast(error?'屏蔽失败：'+error.message:'已屏蔽该用户。');
}
async function communityLoadFriends(){
  const root=document.getElementById('neCommunityBody');
  if(!root||!communityCurrent('friends',root))return;
  const uid=currentAuthUser.id;
  const seq=neCommunity.friendSeq=(neCommunity.friendSeq||0)+1;
  const valid=()=>communityCurrent('friends',root)&&currentAuthUser?.id===uid&&seq===neCommunity.friendSeq;

  try{
    const [fr,req,sent]=await Promise.all([
      neSupabase.from('community_friendships').select('user_low,user_high').or('user_low.eq.'+uid+',user_high.eq.'+uid),
      neSupabase.from('community_friend_requests').select('id,sender_user_id,receiver_user_id,status,created_at').eq('receiver_user_id',uid).eq('status','pending').order('created_at',{ascending:false}),
      neSupabase.from('community_friend_requests').select('receiver_user_id').eq('sender_user_id',uid).eq('status','pending')
    ]);
    if(fr.error)throw fr.error;if(req.error)throw req.error;
    const friendIds=(fr.data||[]).map(x=>x.user_low===uid?x.user_high:x.user_low);
    const ids=[...new Set(friendIds.concat((req.data||[]).map(x=>x.sender_user_id)))];
    // Bound the URL size even when the list contains hundreds of explorers.
    const people=new Map();
    for(let i=0;i<ids.length;i+=80){
      if(!valid())return;
      const {data,error}=await neSupabase.from('community_member_directory').select('*').in('auth_user_id',ids.slice(i,i+80));
      if(error)throw error;
      for(const person of data||[])people.set(person.auth_user_id,person);
    }
    if(!valid())return;
    neCommunity.friends=friendIds.map(id=>people.get(id)).filter(Boolean);
    neCommunity.requests=req.data||[];
    neInbox.friendCount=neCommunity.requests.length;
    neInbox.sent=new Set((sent.data||[]).map(r=>r.receiver_user_id));
    neCommunity.people=people;
    if(!root.querySelector('#neFriendSearch'))communitySetBody('<div class="ne-community-stack"><section class="ne-community-panel"><h3>寻找探索者</h3><div class="ne-community-row"><input id="neFriendSearch" class="ne-community-field" placeholder="搜索昵称或探索者编号"><button class="btn" onclick="communitySearchPlayers()">搜索</button></div><div id="neFriendSearchResults"></div></section>'+
      '<section class="ne-community-panel"><div class="ne-friends-heading"><h3 id="neFriendCount"></h3>'+
      '<button type="button" id="neRequestsButton" aria-haspopup="dialog" title="好友申请">'+
      '<svg viewBox="0 0 24 24" stroke="currentColor" stroke-width="1.7" fill="none" stroke-linecap="round" aria-hidden="true"><circle cx="9" cy="7" r="4"/><path d="M2 21v-2a7 6 0 0 1 14 0v2M19 6v8m-4-4h8"/></svg>申请<span hidden></span></button></div>'+
      '<div id="neFriendsList"></div></section></div>');
    communityRefreshFriends();
    root.querySelector('#neRequestsButton').onclick=()=>communityShowRequests(neCommunity.people);
    root.querySelector('#neFriendSearch').onkeydown=e=>{if(e.key==='Enter'&&!e.isComposing)communitySearchPlayers();};
  }catch(e){if(valid()&&root.querySelector('#neFriendsList'))toast('好友列表刷新失败，已保留原内容。');else if(valid())communitySetBody('<div class="ne-community-empty">好友列表读取失败：'+escapeHtml(e.message||'网络错误')+'</div>');}
}
function communityRefreshFriends(){
  const btn=document.getElementById('neRequestsButton');
  if(!btn)return;
  const n=neCommunity.requests.length,badge=btn.querySelector('span');
  btn.setAttribute('aria-label','好友申请，'+n+' 条待处理');
  badge.textContent=n>99?'99+':n;
  badge.hidden=!n;
  neInbox.friendCount=n;
  communityPaintBadges();
  if(neCommunity.search.length)communitySearchResults();
  document.getElementById('neFriendCount').textContent='好友列表 · '+neCommunity.friends.length;
  document.getElementById('neFriendsList').innerHTML=neCommunity.friends.length?
    neCommunity.friends.map(p=>communityRenderPerson(p,'friend')).join(''):
    '<div class="ne-community-empty">还没有好友。你可以搜索探索者并发送好友申请。</div>';
}
function communityShowRequests(people){
  const dlg=communityDialog('neRequestsDialog','neRequestsTitle',
    '<div class="ne-friends-heading"><h2 id="neRequestsTitle">好友申请</h2><button type="button" class="ne-dialog-close" aria-label="关闭好友申请" autofocus>×</button></div>'+
    '<div class="ne-request-list"></div><div class="ne-request-status" role="status"></div>');
  const list=dlg.querySelector('.ne-request-list'),message=dlg.querySelector('.ne-request-status');
  const close=dlg.querySelector('.ne-dialog-close');
  close.onclick=()=>dlg.close();
  function refresh(){
    const requests=neCommunity.requests;
    dlg.querySelector('h2').textContent='好友申请 · '+requests.length;
    list.innerHTML=requests.length?requests.map(r=>communityRenderRequest(r,people.get(r.sender_user_id))).join(''):
      '<div class="ne-community-empty">暂时没有新的好友申请。</div>';
  }
  refresh();
  list.addEventListener('click',ev=>{
    if(ev.target.closest('.ne-profile-avatar'))dlg.close();
  },true);
  list.onclick=async ev=>{
    const target=ev.target.closest('[data-request]');
    if(!target||target.disabled)return;
    const req=neCommunity.requests.find(r=>r.id===target.dataset.request);
    if(!req||req.receiver_user_id!==currentAuthUser?.id)return;
    const accept=target.dataset.accept==='yes';
    const buttons=list.querySelectorAll('button');
    buttons.forEach(btn=>btn.disabled=true);
    message.textContent='正在处理…';
    try{
      const {error}=await neSupabase.rpc('respond_community_friend_request',{p_request_id:req.id,p_accept:accept});
      if(error)throw error;
      if(currentAuthUser?.id!==req.receiver_user_id)return;
      const person=people.get(req.sender_user_id);
      if(accept&&person&&!neCommunity.friends.some(p=>p.auth_user_id===person.auth_user_id))neCommunity.friends.unshift(person);
      neCommunity.requests=neCommunity.requests.filter(r=>r.id!==req.id);
      communityRefreshFriends();
      communitySyncInbox();
      if(!dlg.open)return;
      refresh();
      message.textContent=accept?'已成为好友。':'已拒绝好友申请。';
      (list.querySelector('button[data-request]')||close).focus({preventScroll:true});
    }catch(error){message.textContent='操作失败：'+error.message;}
    finally{buttons.forEach(btn=>btn.disabled=false);}
  };
}
function communityRenderPerson(p,kind){
  const uid=p.auth_user_id;
  const friend=kind==='friend'||neCommunity.friends.some(f=>f.auth_user_id===uid);
  const incoming=neCommunity.requests.some(r=>r.sender_user_id===uid);
  const action=friend?'<button onclick="communityOpenDm(\''+uid+'\')">私信</button>':
    incoming?'<button onclick="communityShowRequests(neCommunity.people)">查看申请</button>':
    neInbox.sent.has(uid)?'<button disabled>申请已发送</button>':
    '<button onclick="communitySendFriendRequest(\''+uid+'\',this)">加好友</button>';
  return '<div class="ne-community-person">'+communityProfileAvatar(p)+'<div class="ne-community-person-main"><b>'+escapeHtml(p.nickname)+'</b><small>'+escapeHtml(p.explorer_id)+' · '+escapeHtml(p.faction_code||'')+(friend&&kind==='search'?' · 已是好友':'')+'</small></div>'+action+
    (kind==='friend'?'<button onclick="communityCreateFriendChallenge(\''+uid+'\')">PK</button><button onclick="communityRemoveFriend(\''+uid+'\')">删除</button>':'')+'</div>';
}
function communityRenderRequest(r,p){
  const id=escapeHtml(r.id);
  return '<div class="ne-community-person">'+(p?communityProfileAvatar(p):'')+'<div class="ne-community-person-main"><b>'+escapeHtml(p?.nickname||'探索者')+'</b><small>'+escapeHtml(p?.explorer_id||'档案暂不可用')+'</small></div>'+
    '<button type="button" data-request="'+id+'" data-accept="yes">同意</button><button type="button" data-request="'+id+'" data-accept="no">拒绝</button></div>';
}
function communitySearchResults(){
  const root=document.getElementById('neFriendSearchResults');
  if(root)root.innerHTML=neCommunity.search.map(p=>communityRenderPerson(p,'search')).join('')||'<div class="ne-community-muted">没有找到匹配的探索者。</div>';
}
async function communitySearchPlayers(){
  const q=document.getElementById('neFriendSearch')?.value.trim();if(!q)return;
  const root=document.getElementById('neFriendSearchResults');
  const {data,error}=await neSupabase.from('community_member_directory').select('*').or('nickname.ilike.%'+q+'%,explorer_id.ilike.%'+q+'%').limit(20);
  if(!root?.isConnected||q!==document.getElementById('neFriendSearch')?.value.trim())return;
  if(error){toast('搜索失败：'+error.message);return;}
  neCommunity.search=(data||[]).filter(x=>x.auth_user_id!==currentAuthUser.id);
  communitySearchResults();
}
async function communitySendFriendRequest(userId,btn){
  if(btn?.disabled||neInbox.sent.has(userId))return;
  if(btn)btn.disabled=true;
  try{
    const {error}=await neSupabase.from('community_friend_requests').insert({sender_user_id:currentAuthUser.id,receiver_user_id:userId,status:'pending'});
    if(error&&error.code!=='23505')throw error;
    neInbox.sent.add(userId);
    if(btn)btn.textContent='申请已发送';
    toast('好友申请已发送。');
  }catch(e){if(btn)btn.disabled=false;toast('申请未发送。'+e.message);}
}
async function communityRemoveFriend(userId){
  if(!confirm('确定删除这位好友吗？'))return;
  const {error}=await neSupabase.rpc('remove_community_friend',{p_friend_user_id:userId});
  if(error){toast(error.message);return;}toast('好友关系已解除。');communityLoadFriends();
}
async function communityOpenDm(friendId){
  const low=currentAuthUser.id<friendId?currentAuthUser.id:friendId;
  const high=currentAuthUser.id<friendId?friendId:currentAuthUser.id;
  let q=await neSupabase.from('community_dm_threads').select('id').eq('user_low',low).eq('user_high',high).maybeSingle();
  if(q.error){toast(q.error.message);return;}
  if(!q.data){
    q=await neSupabase.from('community_dm_threads').insert({user_low:low,user_high:high}).select('id').single();
    if(q.error&&q.error.code==='23505')q=await neSupabase.from('community_dm_threads').select('id').eq('user_low',low).eq('user_high',high).single();
  }
  if(q.error){toast('无法建立私信：'+q.error.message);return;}
  neCommunity.activeThread=q.data.id;
  communitySetTab('messages');
}
// Unread indicators are scoped to this signed-in explorer. Database RLS limits
// both the counts and the Realtime events to conversations they can access.
const neInbox={
 activity:[],uid:null,channel:null,friendCount:0,sent:new Set(),unread:new Map(),
 version:0,drafts:new Map(),sending:new Set(),reads:new Set(),acknowledged:new Map(),cache:new Map()
};
function communityBadge(button,n,dot=false){
 if(!button)return;
 let badge=button.querySelector('.ne-unread');
 if(!n){badge?.remove();return;}
 if(!badge){
   badge=document.createElement('span');
   badge.className='ne-unread'+(dot?' dot':'');
   button.appendChild(badge);
 }
 badge.textContent=dot?'':n>99?'99+':String(n);
 badge.setAttribute('aria-label',n+' 条待查看');
}
function communityActivityBar(){
 return '<nav class="ne-activity" aria-label="收到的互动">'+
   '<button type="button" data-kind="like" aria-haspopup="dialog">'+neNavIcon('like')+'收到的赞</button>'+
   '<button type="button" data-kind="comment" aria-haspopup="dialog">'+neNavIcon('comment')+'评论与回复</button>'+
   '<button type="button" id="neNewPosts" hidden>查看新动态 ↑</button></nav>';
}
async function communityOpenActivity(kind){
 const uid=currentAuthUser.id;
 const title=kind==='like'?'收到的赞':'评论与回复';
 const dlg=communityDialog('neActivityDialog','neActivityTitle',
   '<div class="ne-friends-heading"><h2 id="neActivityTitle">'+title+'</h2><button class="ne-dialog-close" aria-label="关闭" autofocus>×</button></div>'+
   '<div class="ne-info-scroll">正在读取…</div><small>仅显示最近 50 条可见互动</small>');
 dlg.querySelector('button').onclick=()=>dlg.close();
 const root=dlg.querySelector('.ne-info-scroll');
 const {data,error}=await neSupabase.rpc('community_interactions');
 if(!dlg.open||uid!==currentAuthUser?.id)return;
 if(error){root.textContent='暂时无法读取，请稍后重试。';return;}
 const rows=data.filter(x=>x.kind===kind);
 root.innerHTML=rows.map(x=>'<article class="ne-activity-row"><b>'+escapeHtml(x.actor)+'</b> '+(kind==='like'?'赞了':'评论了')+
   '「'+escapeHtml(x.subject||'作品')+'」'+(x.detail?'<p>'+escapeHtml(x.detail)+'</p>':'')+
   '<small>'+(x.unread?'新 · ':'')+escapeHtml(communityTime(x.happened_at))+'</small></article>').join('')||'<p>暂无'+title+'。</p>';
 if(!rows.some(x=>x.unread))return;
 const through=rows[0].happened_at;
 const result=await neSupabase.from('community_interaction_reads').upsert({user_id:uid,kind,seen_through:through},{onConflict:'user_id,kind'});
 if(uid!==currentAuthUser?.id)return;
 if(result.error){dlg.querySelector(':scope > small').textContent='已读状态同步失败，请稍后重试。';return;}
 neInbox.version++;
 for(const x of neInbox.activity)if(x.kind===kind&&x.happened_at<=through)x.unread=false;
 communityPaintBadges();
}
function communityPaintBadges(){
 const messages=[...neInbox.unread.values()].reduce((total,n)=>total+n,0);
 const arena=neInviteState.rows.filter(m=>m.status==='open'&&m.opponent_user_id===currentAuthUser?.id).length;
 const feed=neInbox.activity.filter(x=>x.unread).length;
 for(const btn of document.querySelectorAll('.ne-activity [data-kind]')){
   communityBadge(btn,neInbox.activity.filter(x=>x.unread&&x.kind===btn.dataset.kind).length);
 }
 const counts={messages,arena,feed,friends:neInbox.friendCount};
 communityBadge(document.querySelector('[data-ne-group="social"]'),messages+arena+counts.friends+feed,true);
 for(const [tab,n] of Object.entries(counts))communityBadge(document.querySelector('.ne-community-tabs [data-tab="'+tab+'"]'),n);
 for(const b of document.querySelectorAll('.ne-community-thread'))communityBadge(b,neInbox.unread.get(b.dataset.thread));
}
function communityEnsureInbox(){
 const uid=currentAuthUser.id;
 if(neInbox.uid===uid)return;
 if(neInbox.channel)neSupabase.removeChannel(neInbox.channel);
 neInbox.uid=uid;neInbox.activity=[];
 for(const key of ['sent','unread','drafts','sending','reads','acknowledged','cache'])neInbox[key].clear();
 Object.assign(neCommunity,{threads:[],requests:[],friends:[],search:[],activeThread:null});
 neInbox.friendCount=0;
 neInbox.channel=neSupabase.channel('community-inbox-'+uid)
  .on('postgres_changes',{event:'*',schema:'public',table:'community_friend_requests'},()=>{
    if(currentAuthUser?.id!==uid)return;
    communitySyncInbox();
    if(document.getElementById('neFriendsList'))communityLoadFriends();
  })
  .on('postgres_changes',{event:'INSERT',schema:'public',table:'community_dm_messages'},({new:row})=>{
    if(currentAuthUser?.id!==uid)return;
    if(document.getElementById('neCommunityMessages')){
      if(!neCommunity.threads.some(t=>t.id===row.thread_id))communityLoadThreads();
      else if(neCommunity.activeThread===row.thread_id)communityLoadMessages(row.thread_id);
    }
    communitySyncInbox();
  }).subscribe();
}
async function communitySyncInbox(){
 if(!authReady||!currentAuthUser||document.hidden)return;
 communityEnsureInbox();
 const uid=currentAuthUser.id,seq=++neInbox.version;
 const [req,unread,activity]=await Promise.all([
   neSupabase.from('community_friend_requests').select('sender_user_id,receiver_user_id').eq('status','pending'),
   neSupabase.rpc('community_unread_counts'),neSupabase.rpc('community_interactions')
 ]);
 if(seq!==neInbox.version||uid!==currentAuthUser?.id)return;
 if(!activity.error)neInbox.activity=activity.data||[];
 if(!req.error){
   const count=req.data.filter(r=>r.receiver_user_id===uid).length;
   if(neInbox.friendCount!==count&&document.getElementById('neFriendsList'))communityLoadFriends();
   neInbox.friendCount=count;
   neInbox.sent=new Set(req.data.filter(r=>r.sender_user_id===uid).map(r=>r.receiver_user_id));
 }
 if(!unread.error){
   const prev=neInbox.unread;
   neInbox.unread=new Map(unread.data.map(x=>[x.thread_id,Number(x.unread_count)]));
   const active=neCommunity.activeThread;
   if(document.getElementById('neCommunityMessages')){
     if([...neInbox.unread.keys()].some(id=>!neCommunity.threads.some(t=>t.id===id)))communityLoadThreads();
     else if((neInbox.unread.get(active)||0)>(prev.get(active)||0))communityLoadMessages(active);
     else communityMarkVisible();
   }
 }
 communityPaintBadges();
}
document.addEventListener('visibilitychange',communitySyncInbox);
setInterval(communitySyncInbox,15000);
window.addEventListener('scroll',communityMarkVisible,{passive:true});
async function communityLoadThreads(){
 const root=document.getElementById('neCommunityBody'),uid=currentAuthUser.id;
 if(!communityCurrent('messages',root))return;
 const seq=root.version=(root.version||0)+1;
 const valid=()=>communityCurrent('messages',root)&&seq===root.version&&uid===currentAuthUser?.id;
 try{
   const {data:threads,error}=await neSupabase.from('community_dm_threads').select('id,user_low,user_high,created_at')
     .or('user_low.eq.'+uid+',user_high.eq.'+uid).order('created_at',{ascending:false});
   if(error)throw error;
   if(!valid())return;
   const ids=threads.map(t=>t.user_low===uid?t.user_high:t.user_low);
   const dir=ids.length?await neSupabase.from('community_member_directory').select('auth_user_id,nickname,explorer_id,avatar_path').in('auth_user_id',ids):{data:[]};
   if(dir.error)throw dir.error;
   if(!valid())return;
   neCommunity.threads=threads;
   neCommunity.threadPeople=Object.fromEntries(dir.data.map(p=>[p.auth_user_id,p]));
   if(!threads.some(t=>t.id===neCommunity.activeThread))neCommunity.activeThread=threads.find(t=>neInbox.unread.has(t.id))?.id||threads[0]?.id||null;
   if(!root.querySelector('.ne-community-chat')){
     communitySetBody(`<div class="ne-community-chat">
       <div class="ne-community-threadlist" aria-label="好友私信"></div>
       <div class="ne-community-chatbody"><div id="neThreadHeader"></div><div id="neDmInvites" class="ne-dm-invites"></div>
         <div id="neCommunityMessages" class="ne-community-messages" role="log"></div>
         <form class="ne-community-chat-compose"><input id="neDmInput" class="ne-community-field" maxlength="2000" autocomplete="off" placeholder="发送一条消息…" aria-label="私信内容">
         <button class="btn" id="neDmSend" type="submit">发送</button></form>
         <div role="status" id="neDmStatus"></div>
       </div></div>`);
     const input=root.querySelector('#neDmInput');
     input.oninput=()=>neInbox.drafts.set(input.dataset.thread,input.value);
     input.form.onsubmit=e=>{e.preventDefault();communitySendDm();};
     root.querySelector('#neCommunityMessages').onscroll=communityMarkVisible;
   }
   const list=root.querySelector('.ne-community-threadlist');
   const html=threads.map(t=>{
     const p=neCommunity.threadPeople[t.user_low===uid?t.user_high:t.user_low];
     return '<button class="ne-community-thread" data-thread="'+t.id+'"><b>'+escapeHtml(p?.nickname||'探索者')+'</b><small>'+escapeHtml(p?.explorer_id||'')+'</small></button>';
   }).join('');
   if(list.lastHTML!==html){
     list.innerHTML=html||'<div class="ne-community-muted">还没有会话</div>';
     list.lastHTML=html;
     list.onclick=e=>{const btn=e.target.closest('[data-thread]');if(btn)communitySelectThread(btn.dataset.thread);};
   }
   communitySelectThread(neCommunity.activeThread);
   communityPollFriendPk();
 }catch(e){
   if(!valid())return;
   if(root.querySelector('.ne-community-chat'))toast('私信刷新失败，保留原会话。');
   else communitySetBody('<div class="ne-community-empty">私信暂时无法读取。<button onclick="communityLoadThreads()">重试</button></div>');
 }
}
function communitySelectThread(id){
 const input=document.getElementById('neDmInput'),log=document.getElementById('neCommunityMessages');
 const t=neCommunity.threads.find(t=>t.id===id);
 const other=t&&(t.user_low===currentAuthUser.id?t.user_high:t.user_low);
 const p=neCommunity.threadPeople[other];
 neCommunity.activeThread=id;
 for(const b of document.querySelectorAll('.ne-community-thread'))b.classList.toggle('active',b.dataset.thread===id);
 communityPaintBadges();
 if(input.dataset.thread!==(id||'')){
   const selected=document.querySelector('.ne-community-thread.active');
   if(selected){
     const container=selected.parentElement;
     if(innerWidth<=760)container.scrollLeft+=selected.getBoundingClientRect().left-container.getBoundingClientRect().left-8;
   }
   input.dataset.thread=id||'';
   input.value=neInbox.drafts.get(id)||'';
   document.getElementById('neDmStatus').textContent='';
   document.getElementById('neThreadHeader').innerHTML=p?
     '<div class="ne-chat-profile">'+communityProfileAvatar(p)+'<b>'+escapeHtml(p.nickname||'探索者')+'</b><button type="button" class="btn secondary" data-user="'+escapeHtml(other)+'" onclick="communityCreateFriendChallenge(this.dataset.user)">发起 PK</button></div>':'';
   log.replaceChildren();
   if(!t)log.innerHTML='<div class="ne-community-muted">从好友列表点「私信」开始聊天。</div>';
   else if(neInbox.cache.has(id))communityPaintMessages(log,neInbox.cache.get(id),true);
   else log.innerHTML='<div class="ne-community-muted">正在读取这段对话…</div>';
 }
 input.disabled=!t;
 communitySendState();
 communityRefreshInviteCards();
 if(t)communityLoadMessages(id);
}
function communitySendState(){
 const btn=document.getElementById('neDmSend');
 if(!btn)return;
 const busy=neInbox.sending.has(neCommunity.activeThread);
 btn.disabled=busy||!neCommunity.activeThread;
 btn.textContent=busy?'发送中…':'发送';
}
function communityAtBottom(root){return root.scrollHeight-root.clientHeight-root.scrollTop<35;}
function communityPaintMessages(root,rows,jump){
 const follow=jump||communityAtBottom(root);
 const oldTop=root.scrollTop;
 if(!rows.length){
   root.innerHTML='<div class="ne-community-muted">会话已建立，发送第一条消息吧。</div>';
   return;
 }
 const current=new Map([...root.children].map(node=>[node.dataset.id,node]));
 const ids=new Set(rows.map(r=>r.id));
 for(const [id,node] of current)if(!ids.has(id))node.remove();
 let next=root.firstElementChild;
 for(const row of rows){
   let node=current.get(row.id);
   if(!node){
     node=document.createElement('div');
     node.className='ne-community-bubble'+(row.sender_user_id===currentAuthUser.id?' mine':'');
     node.dataset.id=row.id;
     node.textContent=row.content;
     const date=document.createElement('div');
     date.className='ne-community-meta';date.textContent=communityTime(row.created_at);node.appendChild(date);
     root.insertBefore(node,next);
   }
   next=node.nextElementSibling;
 }
 root.scrollTop=follow?root.scrollHeight:oldTop;
}
async function communityLoadMessages(id,jump=false){
 const root=document.getElementById('neCommunityMessages');
 if(!root||neCommunity.activeThread!==id)return;
 const seq=root.version=(root.version||0)+1;
 const {data,error}=await neSupabase.from('community_dm_messages').select('id,sender_user_id,content,created_at,read_at')
   .eq('thread_id',id).order('created_at',{ascending:false}).order('id',{ascending:false}).limit(100);
 if(!root.isConnected||neCommunity.activeThread!==id||seq!==root.version)return;
 if(error){document.getElementById('neDmStatus').textContent='消息加载失败。请重新选择会话。';return;}
 const rows=data.reverse();
 neInbox.cache.set(id,rows);
 communityPaintMessages(root,rows,jump);
 communityMarkVisible();
}
async function communityMarkVisible(){
 const id=neCommunity.activeThread,log=document.getElementById('neCommunityMessages');
 if(!id||!log||document.hidden||neInbox.reads.has(id)||!communityAtBottom(log))return;
 const rows=neInbox.cache.get(id),uid=currentAuthUser?.id;
 const incoming=rows?.findLast(m=>m.sender_user_id!==uid&&!m.read_at);
 if(!incoming||neInbox.acknowledged.get(id)===incoming.id)return;
 const rect=log.lastElementChild?.getBoundingClientRect();
 const nav=document.querySelector('.ne-mobile-nav')?.getBoundingClientRect();
 if(!rect||rect.bottom<75||rect.top>=(innerWidth<=600&&nav?nav.top:innerHeight))return;
 neInbox.reads.add(id);
 try{
   const last=rows.at(-1),now=new Date().toISOString();
   const {error}=await neSupabase.from('community_dm_messages').update({read_at:now})
     .eq('thread_id',id).neq('sender_user_id',uid).is('read_at',null).lte('created_at',last.created_at);
   if(error)throw error;
   if(currentAuthUser?.id!==uid)return;
   // Ignore a stale read from an overlapping fetch. The next inbox poll reconciles
   // counts without recursively loading this same thread and writing again.
   neInbox.acknowledged.set(id,incoming.id);
   const latest=neInbox.cache.get(id)||rows;
   for(const row of latest)if(row.sender_user_id!==uid&&!row.read_at&&row.created_at<=last.created_at)row.read_at=now;
   if(latest.some(m=>m.sender_user_id!==uid&&!m.read_at)){
     requestAnimationFrame(communityMarkVisible);
     return;
   }
   neInbox.version++;
   neInbox.unread.delete(id);
   communityPaintBadges();
 }catch(e){console.warn('Read status unavailable',e);}
 finally{neInbox.reads.delete(id);}
}
async function communitySendDm(){
 const input=document.getElementById('neDmInput'),id=neCommunity.activeThread;
 const draft=input?.value||'',content=draft.trim();
 if(!input||!id||input.dataset.thread!==id){toast('请先从好友列表选择私信对象。');return;}
 if(!content){toast('请先输入消息。');return;}
 if(neInbox.sending.has(id))return;
 const uid=currentAuthUser.id;
 neInbox.sending.add(id);
 communitySendState();
 const status=document.getElementById('neDmStatus');
 status.textContent='';
 try{
   const {error}=await neSupabase.from('community_dm_messages').insert({thread_id:id,sender_user_id:uid,content});
   if(error)throw error;
   if(uid!==currentAuthUser?.id)return;
   if(neInbox.drafts.get(id)===draft)neInbox.drafts.delete(id);
   if(input.dataset.thread===id&&input.value===draft)input.value='';
   if(neCommunity.activeThread===id)communityLoadMessages(id,true);
 }catch(e){
   const msg='消息发送失败，请检查连接和好友关系后重试。';
   if(input.dataset.thread===id)status.textContent=msg;
   else toast(msg);
 }finally{neInbox.sending.delete(id);communitySendState();}
}
async function communityLoadArena(){
  const arena=document.getElementById('neCommunityBody');
  const uid=currentAuthUser.id;
  const {data,error}=await neSupabase.from('pk_matches').select('id,challenger_user_id,opponent_user_id,challenge_type,status,max_vocab_level,created_at').or('challenger_user_id.eq.'+uid+',opponent_user_id.eq.'+uid).in('status',['open','in_progress']).order('created_at',{ascending:false}).limit(30);
  if(!communityCurrent('arena',arena))return;
  if(error){communitySetBody('<div class="ne-community-empty">竞技场暂时无法读取：'+escapeHtml(error.message)+'</div>');return;}
  neCommunity.arenaMatches=data||[];
  const open=neCommunity.arenaMatches.filter(m=>m.status==='open'&&m.challenger_user_id!==uid);
  const own=neCommunity.arenaMatches.filter(m=>m.challenger_user_id===uid&&m.status==='open');
  const active=neCommunity.arenaMatches.filter(m=>m.status==='in_progress');
  const dirIds=[...new Set(neCommunity.arenaMatches.flatMap(m=>[m.challenger_user_id,m.opponent_user_id]).filter(Boolean))];
  const dir=dirIds.length?await neSupabase.from('community_member_directory').select('auth_user_id,nickname,explorer_id').in('auth_user_id',dirIds):{data:[]};
  const people=Object.fromEntries((dir.data||[]).map(x=>[x.auth_user_id,x]));
  const aiRes=await neSupabase.from('ai_players').select('code,display_name,vocabulary_level').eq('is_official',true).eq('is_active',true).order('vocabulary_level');
  if(!communityCurrent('arena',arena)||neCommunity.timer)return;
  const tiers=(aiRes.data||[]).filter(a=>['PATHFINDER','SENTINEL','ARCHITECT','NEW_EARTH_AI'].includes(a.code));
  const tierCards=tiers.map((a,i)=>'<button type="button" class="ne-ai-tier tier-'+i+'" onclick="communityStartAiPk(\''+a.code+'\')"><span class="ne-ai-orb" aria-hidden="true">0'+(i+1)+'</span><span class="ne-ai-code">LEVEL 0'+(i+1)+' / AI SIMULATOR</span><b>'+escapeHtml(a.display_name)+'</b><strong>'+Number(a.vocabulary_level).toLocaleString()+'</strong><small>模拟词汇等级 · '+['入门','进阶','高阶','顶级'][i]+'</small><span class="ne-ai-action">挑战 →</span></button>').join('');
  communitySetBody('<div class="ne-community-layout"><div class="ne-community-stack"><section class="ne-community-panel ne-ai-command"><div class="ne-community-kicker">OFFICIAL AI CHALLENGE / 竞技控制中心</div><h3>选择你的 AI 对手</h3><p class="ne-community-muted">四个独立的服务器端竞技模拟器，拥有不同的模拟正确率与反应速度。</p><div class="ne-ai-grid">'+(tierCards||'<div class="ne-community-empty">AI 列表暂时无法读取，请重新进入竞技场。</div>')+'</div><p class="ne-community-muted">20题 · 150秒 · 12词义 + 8阅读。题库现有119个词条，题目难度档为2,000 / 5,000 / 10,000；8,000档AI暂以现有题库出题。等级不等于实际词库规模。</p></section>'+
    '<section class="ne-community-panel"><h3>公开挑战</h3><div class="ne-community-muted">发起公开挑战，其他探索者可以加入。每天最多完成5局，好友与公开赛共用额度。</div><button class="btn" style="margin-top:10px" onclick="communityCreatePublicChallenge()">发起公开双人PK</button>'+
    (open.length?open.map(m=>'<div class="ne-community-person"><div class="ne-community-avatar">PK</div><div class="ne-community-person-main"><b>'+escapeHtml(people[m.challenger_user_id]?.nickname||'探索者')+' 发起挑战</b><small>'+escapeHtml(m.id.slice(0,8))+' · 等级上限将在双方加入后确定</small></div><button onclick="communityAcceptPk(\''+m.id+'\')">加入</button></div>').join(''):'<div class="ne-community-empty" style="margin-top:10px">目前没有等待加入的公开挑战。</div>')+
    '</section><section class="ne-community-panel"><h3>好友挑战与进行中的比赛</h3>'+
    (active.length?active.map(m=>'<div class="ne-community-person"><div class="ne-community-avatar">⚔</div><div class="ne-community-person-main"><b>进行中的 '+(m.challenge_type==='ai'?'AI挑战':'双人PK')+'</b><small>'+escapeHtml(m.id.slice(0,8))+' · '+Number(m.max_vocab_level).toLocaleString()+'级</small></div><button onclick="communityResumePk(\''+m.id+'\',\''+m.challenge_type+'\')">继续</button></div>').join(''):'<div class="ne-community-muted">当前没有进行中的双人比赛。</div>')+
    (own.length?own.map(m=>'<div class="ne-community-person"><div class="ne-community-avatar">⌛</div><div class="ne-community-person-main"><b>等待对手加入</b><small>'+escapeHtml(m.id.slice(0,8))+'</small></div><button onclick="communityCancelChallenge(\''+m.id+'\')">取消</button></div>').join(''):'')+
    '</section></div><aside class="ne-community-panel"><h3>竞技规则</h3><div class="ne-community-muted">• 每日最多完成5局，好友赛和公开赛共用额度。<br>• 每局20题，限时150秒。<br>• 12道英文选中文义，8道阅读语境选词填空。<br>• 难度上限为双方较高词汇量，最高10,000。<br>• 正确率优先，答题速度作为次级因素。<br>• 胜者获得100 NEC；失败者不扣币。<br>• 服务器故障或题库不足时比赛作废，不扣奖励。</div></aside></div>');
}
async function communityCreatePublicChallenge(){
  const {data,error}=await neSupabase.rpc('create_community_pk_challenge',{p_opponent_user_id:null});
  if(error){toast('挑战创建失败：'+error.message);return;}
  await neSupabase.from('community_posts').insert({author_type:'player',author_user_id:currentAuthUser.id,author_explorer_id:state.id,post_type:'pk_invite',content:'我发起了一场公开双人词汇PK，欢迎加入竞技场挑战我！',pk_match_id:data.match_id});
  toast('公开挑战已发布到社区。');communityLoadArena();
}
async function communityCreateFriendChallenge(userId){
  const {data,error}=await neSupabase.rpc('create_community_pk_challenge',{p_opponent_user_id:userId});
  if(error){toast('好友挑战创建失败：'+error.message);return;}
  toast('好友挑战邀请已发送。');await communityPollFriendPk();
  if(state.page==='community'&&neCommunity.tab==='messages'){communityRefreshInviteCards();return;}
  if((state.page==='community'&&neCommunity.tab==='friends')||state.page==='playerPublic')await communityOpenDm(userId);
}
async function communityAcceptPk(matchId){
  const {data,error}=await neSupabase.rpc('accept_community_pk_challenge',{p_match_id:matchId});
  if(error){toast('加入挑战失败：'+error.message);communityLoadArena();return;}
  communityStartHumanPk(matchId,data.max_vocab_level);
}
async function communityCancelChallenge(matchId){
  const {error}=await neSupabase.rpc('cancel_community_pk_challenge',{p_match_id:matchId});
  if(error){toast(error.message);return;}toast('挑战已取消。');communityLoadArena();
}
async function communityStartAiPk(code='NEW_EARTH_AI'){
  const {data,error}=await neSupabase.rpc('create_ai_pk_match',{p_ai_code:code});
  if(error){toast('暂时无法开始 AI PK：'+error.message);return;}
  communityStartPkQuestions(data.match_id,'ai',data.max_vocab_level);
}
async function communityResumePk(matchId,type){
  const {data,error}=await neSupabase.rpc('get_pk_match_questions',{p_match_id:matchId});
  if(error){toast(error.message);return;}
  communitySetPkState(matchId,type,data.max_vocab_level,data.questions||[],data.answered_count||0,data.started_at,data.ai_name);
}
async function communityStartHumanPk(matchId,level){
  const {data,error}=await neSupabase.rpc('get_pk_match_questions',{p_match_id:matchId});
  if(error){toast(error.message);return;}
  communitySetPkState(matchId,'human',level||data.max_vocab_level,data.questions||[],data.answered_count||0,data.started_at,data.ai_name);
}
async function communityStartPkQuestions(matchId,type,level){
  const {data,error}=await neSupabase.rpc('get_pk_match_questions',{p_match_id:matchId});
  if(error){toast(error.message);return;}
  communitySetPkState(matchId,type,level||data.max_vocab_level,data.questions||[],data.answered_count||0,data.started_at,data.ai_name);
}
function communitySetPkState(matchId,type,level,questions,answeredCount,startedAt,aiName){
  if(!questions||questions.length!==20){toast('比赛题目不完整，无法开始。');return;}
  const startMs=startedAt?new Date(startedAt).getTime():Date.now();
  neCommunity.secondsLeft=Math.max(0,150-Math.floor((Date.now()-startMs)/1000));
  neCommunity.pk={matchId:matchId,type:type,level:level,questions:questions,index:Math.min(20,answeredCount||0),startedAt:startMs,answers:[],waiting:false,result:null,submitting:false,aiName:aiName||'NEW EARTH AI'};
  if(neCommunity.tab!=='arena')communitySetTab('arena');
  communityRenderPk();
  if(neCommunity.timer)clearInterval(neCommunity.timer);
  neCommunity.timer=setInterval(function(){
    if(!neCommunity.pk)return;
    const elapsed=Math.floor((Date.now()-neCommunity.pk.startedAt)/1000);
    neCommunity.secondsLeft=Math.max(0,150-elapsed);
    const t=document.getElementById('nePkTimer');if(t)t.textContent=neCommunity.secondsLeft+'s';
    if(neCommunity.secondsLeft<=0){clearInterval(neCommunity.timer);neCommunity.timer=null;communityFinishPk();}
  },500);
}
function communityRenderPk(){
  if(state.page!=='community'||neCommunity.tab!=='arena')return;
  if(neBroadcastSession.active)neStopTicker();
  const pk=neCommunity.pk;if(!pk)return;
  const q=pk.questions[pk.index];
  if(pk.result){communitySetBody(communityRenderPkResult(pk.result,pk.type));return;}
  if(pk.waiting){communitySetBody('<section class="ne-community-result"><div class="ne-community-kicker">ANSWER SUBMITTED</div><h3>你的答卷已提交。</h3><p class="ne-community-muted">正在等待对手完成比赛。双方成绩将由服务器统一结算。</p><button class="btn" onclick="communityLoadArena()">返回竞技场</button></section>');return;}
  if(!q){communityFinishPk();return;}
  const opts=(q.options||[]).map((o,i)=>'<button class="ne-community-option" onclick="communityAnswerPk('+i+')">'+String.fromCharCode(65+i)+'. '+escapeHtml(NEVocabulary.display(o))+'</button>').join('');
  communitySetBody('<div class="ne-community-row" style="justify-content:space-between"><span class="ne-community-pill">'+(pk.type==='ai'?'VS '+escapeHtml(pk.aiName):'DUEL MATCH')+'</span><span class="ne-community-pill">难度上限 '+Number(pk.level).toLocaleString()+'</span><span class="ne-community-pill">第 '+(pk.index+1)+' / 20 题</span><span class="ne-community-pill" id="nePkTimer">'+neCommunity.secondsLeft+'s</span></div><section class="ne-community-pkquestion"><div class="ne-community-kicker">'+(q.question_type==='reading'?'READING IN CONTEXT · 阅读语境':'WORD MEANING · 词义识别')+'</div><div class="ne-community-muted">'+(q.question_type==='reading'?'选择最适合填入句子空格的英文单词。':'选择这个英文单词最恰当的中文意思。')+'</div><div class="ne-community-pkprompt">'+escapeHtml(NEVocabulary.display(q.prompt))+'</div><div id="nePkOptions">'+opts+'</div></section><div class="ne-community-muted" style="text-align:center">每题只能提交一次。答案由服务器核验，比赛结束后统一公布成绩。</div>');
}
async function communityAnswerPk(option){
  const pk=neCommunity.pk;if(!pk||pk.waiting||pk.result||pk.submitting)return;
  pk.submitting=true;
  if(document.activeElement?.classList.contains('ne-community-option'))document.activeElement.blur();
  document.querySelectorAll('.ne-community-option').forEach(b=>b.disabled=true);
  const q=pk.questions[pk.index];
  const {error}=await neSupabase.rpc('submit_pk_answer',{p_match_id:pk.matchId,p_question_no:q.question_no,p_selected_option:option});
  pk.submitting=false;
  if(error){toast('答案提交失败：'+error.message);document.querySelectorAll('.ne-community-option').forEach(b=>b.disabled=false);return;}
  pk.answers.push(option);pk.index++;
  if(pk.index>=20){if(neCommunity.timer)clearInterval(neCommunity.timer);neCommunity.timer=null;communityFinishPk();}
  else communityRenderPk();
}
async function communityFinishPk(){
  const pk=neCommunity.pk;if(!pk||pk.result||pk.waiting)return;
  if(neCommunity.timer){clearInterval(neCommunity.timer);neCommunity.timer=null;}
  const rpc=pk.type==='ai'?'finish_ai_pk_match':'finish_community_pk_match';
  const arg=pk.type==='ai'?{p_match_id:pk.matchId}:{p_match_id:pk.matchId};
  const {data,error}=await neSupabase.rpc(rpc,arg);
  if(error){
    if(pk.type==='human'&&String(error.message).includes('双方尚未完成')){
      pk.waiting=true;
      if(state.page==='community'&&neCommunity.tab==='arena')communitySetBody('<section class="ne-community-result"><div class="ne-community-kicker">WAITING FOR OPPONENT</div><h3>你的答卷已提交。</h3><p class="ne-community-muted">对手尚未完成答题，比赛结束后会自动显示最终成绩。</p></section>');
      communityWatchHumanPk(pk.matchId);return;
    }
    toast('比赛结算失败：'+error.message);return;
  }
  pk.result=data;communityRenderPk();
  if(pk.type==='human')communityWatchHumanPk(pk.matchId);
}
function communityWatchHumanPk(matchId){
  if(neCommunity.pkChannel){neSupabase.removeChannel(neCommunity.pkChannel);neCommunity.pkChannel=null;}
  neCommunity.pkChannel=neSupabase.channel('ne-pk-'+matchId).on('postgres_changes',{event:'UPDATE',schema:'public',table:'pk_matches',filter:'id=eq.'+matchId},function(payload){
    if(payload.new?.status==='completed'&&neCommunity.pk?.matchId===matchId){neCommunity.pk.result=payload.new.result_card;neCommunity.pk.waiting=false;communityRenderPk();}
  }).subscribe();
}
function communityRenderPkResult(result,type){
  const challengerIsMe=type==='ai'?true:result.challenger_user_id===currentAuthUser.id;
  const myCorrect=type==='ai'?result.human_correct:(challengerIsMe?result.challenger_correct:result.opponent_correct);
  const otherCorrect=type==='ai'?result.ai_correct:(challengerIsMe?result.opponent_correct:result.challenger_correct);
  const myScore=type==='ai'?result.human_score:(challengerIsMe?result.challenger_score:result.opponent_score);
  const otherScore=type==='ai'?result.ai_score:(challengerIsMe?result.ai_score:result.challenger_score);
  const myElapsed=type==='ai'?result.human_elapsed_ms:(challengerIsMe?result.challenger_elapsed_ms:result.opponent_elapsed_ms);
  const otherElapsed=type==='ai'?result.ai_elapsed_ms:(challengerIsMe?result.opponent_elapsed_ms:result.challenger_elapsed_ms);
  const humanWon=type==='ai'?result.winner==='player':result.winner_user_id===currentAuthUser.id;
  const tie=type==='human'&&!result.winner_user_id;
  window.neAudio?.result(neCommunity.pk.matchId,humanWon,tie);
  const title=tie?'平局':humanWon?'挑战成功':'对手胜出';
  const opponent=type==='ai'?escapeHtml(result.opponent||'NEW EARTH AI'):'对战探索者';
  return '<section class="ne-community-result"><div class="ne-community-kicker">OFFICIAL MATCH RESULT</div><h3>'+title+'</h3><div class="ne-community-muted">对手：'+opponent+' · 最高难度：'+Number(result.max_vocab_level||0).toLocaleString()+'词级</div><div class="grid three" style="margin-top:16px"><div><div class="metric">'+(myCorrect||0)+'</div><div class="metric-label">你的正确题数</div></div><div><div class="metric">'+(otherCorrect||0)+'</div><div class="metric-label">对手正确题数</div></div><div><div class="metric">'+(result.nec_reward||0)+'</div><div class="metric-label">NEC 奖励</div></div></div><div class="divider"></div><div class="ne-community-muted">你的积分：'+(myScore||0)+' · 对手积分：'+(otherScore||0)+'<br>你的用时：'+Math.round((myElapsed||0)/1000)+' 秒 · 对手用时：'+Math.round((otherElapsed||0)/1000)+' 秒<br>NEC 奖励只发给胜者，失败者不扣币。</div><button class="btn" style="margin-top:14px" onclick="communityLoadArena()">返回竞技场</button></section>';
}

pages.community=communityPage;
const neOriginalRender=render;
render=function(page){
  if(page==='community'&&state.page===page&&document.getElementById('neCommunityBody')?.dataset.tab===neCommunity.tab){
    communityPaintBadges();
    return;
  }
  if(state.page==='community')communityRememberTab();
  if(page!=='community')communityCleanup();
  const result=neOriginalRender(page);
  if(page==='rankings')setTimeout(communityEnhanceRankings,0);
  setTimeout(communityPollFriendPk,0);
  if(neInbox.uid!==currentAuthUser?.id||page==='community')setTimeout(communitySyncInbox,0);
  setTimeout(nePollGlobalBroadcast,0);
  return result;
};
async function communityEnhanceRankings(){
  /* Rankings and community share one building_id-based reaction ledger. */
  const main=document.getElementById('main');if(!main||state.page!=='rankings'||!neSupabase||!authReady)return;
  const cards=Array.from(main.querySelectorAll('[data-building-id]'));
  const ids=cards.map(card=>card.getAttribute('data-building-id')).filter(Boolean);
  if(!ids.length)return;
  const [likes,comments]=await Promise.all([
    neSupabase.from('community_building_likes').select('building_id,user_id').in('building_id',ids),
    neSupabase.from('community_building_comments').select('building_id').in('building_id',ids).eq('status','published')
  ]);
  if(likes.error||comments.error){console.warn('Building interaction stats unavailable',likes.error||comments.error);return;}
  const counts={},commentCounts={},mine=new Set();
  (likes.data||[]).forEach(x=>{counts[x.building_id]=(counts[x.building_id]||0)+1;if(x.user_id===currentAuthUser.id)mine.add(x.building_id);});
  (comments.data||[]).forEach(x=>commentCounts[x.building_id]=(commentCounts[x.building_id]||0)+1);
  cards.forEach(card=>{
    const id=card.getAttribute('data-building-id');if(!id)return;
    const old=card.querySelector('.ne-building-community-actions');
    if(old){
      communityPaintLike(old.querySelector('[data-building-like]'),mine.has(id),counts[id]||0);
      old.querySelector('[data-building-comments]').textContent='评论 '+(commentCounts[id]||0);
      return;
    }
    const box=document.createElement('div');box.className='ne-building-community-actions ne-community-actions';box.style.gridColumn='1/-1';
    box.innerHTML='<button data-building-like="'+id+'" class="'+(mine.has(id)?'active':'')+'" onclick="event.stopPropagation();communityToggleBuildingLike(\''+id+'\')">♡ '+(counts[id]||0)+' 点赞</button><button data-building-comments="'+id+'" onclick="event.stopPropagation();communityToggleBuildingComments(\''+id+'\',this)">评论 '+(commentCounts[id]||0)+'</button><div data-discussion="'+id+'" style="grid-column:1/-1"></div>';
    box.addEventListener('click',function(e){e.stopPropagation();});
    card.appendChild(box);
  });
}

/* Player public pages and participant-only PK invitations. */
function communityProfileAvatar(p,portrait=false){
 const nick=String(p.nickname||'NE'), id=String(p.explorer_id||'');
 const raw=avatarImageUrl(String(p.avatar_path||''));
 const url=raw?safeHttpsUrl(raw):'';
 const body=url?'<img src="'+escapeHtml(url)+'" alt="" loading="lazy" referrerpolicy="no-referrer">':escapeHtml(nick.slice(0,2));
 if(portrait)return '<span class="ne-profile-avatar">'+body+'</span>';
 return '<button type="button" class="ne-profile-avatar" data-explorer="'+escapeHtml(id)+'" aria-label="查看 '+escapeHtml(nick)+' 的主页" title="查看玩家主页" onclick="event.stopPropagation();neOpenHonorProfile(this.dataset.explorer)" onkeydown="event.stopPropagation()">'+body+'</button>';
}
let neProfileData=null,neProfileBack='rankings',neProfileGeneration=0;
function neCollectionArt(x){
 const name=x.name_en||x.name_zh||'';
 let skyline='',theme='dawn';
 if(/Versailles|凡尔赛/i.test(name)){
  skyline=`<path d="M4 90V55L9 45H151L156 55V90ZM51 87V45L58 32H102L109 45V87Z"/>
  <path fill="#ffd698" d="M49 47L80 33 111 47ZM5 55H155V57H5ZM4 78H156V80H4Z"/>
  <path stroke="#ffcf86" stroke-width="11" stroke-dasharray="4 5" d="M10 67H154"/>
  <path stroke="#ffddab" stroke-width="13" stroke-dasharray="2 7" d="M54 48H107"/>
  <path d="M14 91V34L6 78H22ZM144 91V30L135 79H153Z"/>`;
 }else if(/Michel|米歇尔/i.test(name)){
  theme='dusk';
  skyline=`<path d="M0 96L30 77V68H43V57L50 49 57 57V44L66 36H74L77 26 80 3 83 26 87 36H93L101 45V56L110 50 117 57V66H125V77L160 96Z"/>
  <path fill="#ffe8a3" d="M65 45L76 34 80 15 79 37ZM48 61L65 50 59 59ZM90 75L110 54 103 66Z"/>
  <path stroke="#ffdd92" stroke-width="5" stroke-dasharray="2 5" d="M64 49H95M43 70H84M90 78H123"/>
  <path fill="#15243e" d="M0 95L48 75 90 85 123 72 160 95Z"/>`;
 }else if(/Stonehenge|巨石阵/i.test(name)){
  skyline='<path d="M8 90L11 53H22L27 90ZM39 90V36H55L53 90ZM67 90L69 34H82V90ZM34 24H88V38H35ZM97 90L94 45H109L113 90ZM126 90V43H140V90ZM91 34H144V45H91ZM0 85L87 80 160 88V96H0Z"/>';
 }else{
  const site=buildings.find(b=>(x.site_id&&b.siteUuid===x.site_id)||(x.name_zh&&b.cn===x.name_zh)||(x.name_en&&b.name===x.name_en));
  const photo=site?.img&&safeHttpsUrl(site.img);
  return `<div class="ne-plate landscape">${photo?`<img loading="lazy" referrerpolicy="no-referrer" src="${escapeHtml(photo)}" alt="" onerror="this.hidden=true">`:''}</div>`;
 }
 return `<div class="ne-plate ${theme}"><svg viewBox="0 0 160 105" aria-hidden="true"><circle cx="106" cy="45" r="31" fill="#fff1c0"/><circle cx="106" cy="45" r="36" fill="none" stroke="#ffebba" stroke-width=".6"/>
 <path fill="#735876" d="M0 72L21 46 68 76 113 65 160 47V96H0Z"/>
 <g fill="#26213c">${skyline}</g><path fill="#13203a" d="M0 89H160V105H0Z"/><path fill="#ffce89" d="M46 89H139L101 91ZM70 95H118L96 96Z"/></svg></div>`;
}
function communityPublicProfilePage(p=neProfileData,own=false){
 if(!p)return '<section class="ne-community-panel"><button class="btn secondary" onclick="communityLeavePlayerProfile()">← 返回</button><h2>正在读取探索者主页…</h2></section>';
 if(p.error)return '<section class="ne-community-panel"><button class="btn secondary" onclick="communityLeavePlayerProfile()">← 返回</button><h2>档案暂不可用</h2><p>'+escapeHtml(p.error)+'</p></section>';
 const n=v=>Number(v||0).toLocaleString();
 const user=escapeHtml(p.user_id),nick=escapeHtml(p.nickname||'探索者');
 const actions=p.is_self?'':p.is_friend?`<button data-user="${user}" onclick="communityOpenDm(this.dataset.user)">${neNavIcon('messages')} 私信</button><button data-user="${user}" onclick="communityCreateFriendChallenge(this.dataset.user)">${neNavIcon('arena')} 发起 PK</button>`:
   `<button data-user="${user}" onclick="communitySendFriendRequest(this.dataset.user,this)" ${neInbox.sent.has(p.user_id)?'disabled>申请已发送':'>＋ 加好友'}</button>`;
 const heritage=p.heritage||[],creations=p.creations||[];
 const gallery=(title,en,list,draw)=>list.length?`<section class="ne-gallery"><h2>${title}<small>${en}</small></h2>
   <div class="ne-shelves">${list.map(draw).join('')}</div></section>`:
   `<div class="ne-shelf-empty"><b>${title}</b>暂无公开记录</div>`;
 const sites=gallery('世界遗产','WORLD HERITAGE',heritage,x=>`
   <article class="ne-collectible">${neCollectionArt(x)}
   <div><h3>${escapeHtml(x.name_zh||x.name_en)}</h3><em lang="en">${escapeHtml(x.name_en)}</em>
   <span>✦ 影响力 <b>+${n(x.game_influence)}</b></span>${x.site_id?`<button type="button" class="ne-collection-open" data-site="${escapeHtml(x.site_id)}" onclick="neOpenHonorSite(this.dataset.site)">查阅遗产档案 <span aria-hidden="true">↗</span></button>`:""}</div></article>`);
 const works=gallery('个人造物','CREATIONS',creations,x=>`
   <article class="ne-collectible ne-project"><div class="ne-blueprint" aria-hidden="true">
   <svg viewBox="0 0 100 100" fill="none" stroke="currentColor"><path d="M6 73L50 48 94 73 50 98ZM35 81V23L54 12 73 23V80L54 91ZM35 23L54 34 73 23M54 34V91M14 74V45L32 35 50 45V84L32 94ZM14 45L32 55 50 45M32 55V94M54 12V1M44 6H64"/></svg></div>
   <div><h3>${escapeHtml(x.name)}</h3><em>${escapeHtml(x.style)} · Lv. ${n(x.level)}</em>
   <span>影响力 <b>+${n(x.influence_points)}</b></span>${x.id?`<button type="button" class="ne-collection-open" data-id="${escapeHtml(x.id)}" onclick="neOpenProfileCreation(this)">查看建筑作品 <span aria-hidden="true">↗</span></button>`:""}</div></article>`);
 const portrait=communityProfileAvatar(p,true);
 return `<div class="ne-public-profile">
   <header class="ne-passport">
    <div class="ne-cover">
     ${own?'<div class="ne-own-kicker">MY EXPLORER ARCHIVE / 我的文明档案</div>':'<button class="ne-pass-back" onclick="communityLeavePlayerProfile()">← 返回上一页</button>'}
     <div class="ne-pass-id">${portrait}
      <div><small>EXPLORER &nbsp; / &nbsp; ${escapeHtml(p.faction_code)}</small>
       <h1>${nick}</h1><code>${escapeHtml(p.explorer_id)}</code>
       <div class="ne-visit"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" aria-hidden="true"><path d="M2 12Q12-4 22 12 12 28 2 12Z"/><circle cx="12" cy="12" r="3"/></svg>主页浏览量 <b>${p.profile_views==null?'—':n(p.profile_views)}</b></div></div>
     </div>
     ${actions?`<div class="ne-pass-actions">${actions}<button data-user="${user}" onclick="communityBlockUser(this.dataset.user)">屏蔽</button></div>`:''}
    </div>
    <div class="ne-influence-insignia"><div><small>PERSONAL CIVILIZATION INFLUENCE</small><h2>个人总影响力</h2></div><strong>${n(p.total_influence??(Number(p.heritage_influence||0)+Number(p.creation_influence||0)))}</strong><span class="ne-gold-seal" aria-hidden="true">✦</span></div>
    <dl class="ne-pass-scores">
     <div><dt>词汇量估算</dt><dd>${p.assessment_completed?n(p.vocabulary_estimate):'未测评'}</dd></div>
     <div><dt>遗产影响力</dt><dd>${n(p.heritage_influence)}</dd></div>
     <div><dt>造物影响力</dt><dd>${n(p.creation_influence)}</dd></div>
    </dl>
   </header>${neRankHonorGallery(p.rank_honors)}${heritage.length?sites+works:works+sites}</div>`;

}
pages.playerPublic=communityPublicProfilePage;
async function communityOpenPlayerProfile(explorerId){
 if(!communityRequireAuth()||!explorerId)return;
 if(state.page!=='playerPublic')neProfileBack=state.page;
 const generation=++neProfileGeneration;neProfileData=null;
 render('playerPublic');
 try{
  const {data,error}=await neSupabase.rpc('get_ne_honor_profile',{p_explorer_id:explorerId});
  if(error)throw error;
  if(generation!==neProfileGeneration||state.page!=='playerPublic')return;
  neProfileData=data;
   try{const views=await neSupabase.rpc('record_community_profile_view',{p_explorer_id:explorerId});if(!views.error&&generation===neProfileGeneration&&state.page==='playerPublic')neProfileData={...data,profile_views:views.data};}catch(e){console.warn('Profile views unavailable',e);}
   if(generation!==neProfileGeneration||state.page!=='playerPublic')return;
 }catch(e){if(generation!==neProfileGeneration||state.page!=='playerPublic')return;neProfileData={error:e.message||'连接失败'};}
 const main=document.getElementById('main');if(main&&state.page==='playerPublic')main.innerHTML=communityPublicProfilePage();
}
function communityLeavePlayerProfile(){++neProfileGeneration;render(pages[neProfileBack]?neProfileBack:'rankings')}
const neInviteState={rows:[],seen:new Set(),polling:false,uid:null,channel:null,acting:false,shown:null};
function communityInviteActions(m){
 const id=escapeHtml(m.id),mine=m.challenger_user_id===currentAuthUser.id;
 const button=(label,action)=>'<button type="button" class="btn '+(action==='accept'||action==='join'?'':'secondary')+'" data-match="'+id+'" onclick="communityRespondInvite(this.dataset.match,\''+action+'\')">'+label+'</button>';
 if(m.status==='open')return mine?button('取消邀请','cancel'):button('接受挑战','accept')+button('拒绝','decline');
 if(m.status==='in_progress'&&m.started_at&&Date.now()-new Date(m.started_at).getTime()<150000)return button('进入比赛','join');
 return '';
}
function communityInviteCard(m){
 const mine=m.challenger_user_id===currentAuthUser.id, status={open:mine?'等待对方回应':'等待你的回应',in_progress:'比赛已开始',completed:'比赛已完成',cancelled:'邀请已关闭',invalid:'比赛已失效',ready:'准备中'}[m.status]||'状态已更新';
 return '<article class="ne-invite-card"><div class="ne-community-kicker">FRIEND DUEL / 好友挑战</div><b>'+(mine?'你发起了词汇 PK':escapeHtml(m.other_name||'好友')+' 邀请你进行词汇 PK')+'</b><small>'+escapeHtml(status)+' · '+escapeHtml(communityTime(m.created_at))+'</small><div class="ne-invite-actions">'+communityInviteActions(m)+'</div></article>';
}
function communityRefreshInviteCards(){
 const root=document.getElementById('neDmInvites');if(!root||state.page!=='community'||neCommunity.tab!=='messages')return;
 const t=neCommunity.threads.find(x=>x.id===neCommunity.activeThread);if(!t){root.innerHTML='';return;}
 const uid=currentAuthUser.id,other=t.user_low===uid?t.user_high:t.user_low;
 const rows=neInviteState.rows.filter(m=>m.other_user_id===other).slice(0,10).reverse();
 const signature=JSON.stringify(rows);if(root.inviteSignature===signature)return;root.inviteSignature=signature;
 root.innerHTML=rows.length?'<div class="ne-community-muted">对战邀请记录</div>'+rows.map(communityInviteCard).join(''):'';
}
function communityDismissInvite(){
 if(neInviteState.shown)neInviteState.seen.add(neInviteState.shown);
 neInviteState.shown=null;document.getElementById('neFriendPkPopup')?.remove();
}
function communityMaybeShowInvite(){
 const app=document.getElementById('app');
 if(!app||app.classList.contains('hidden')||document.visibilityState==='hidden'||neCommunity.inviteJoining||neInviteState.acting)return;
 if(state.page==='community'&&neCommunity.tab==='arena'&&neCommunity.pk&&!neCommunity.pk.result&&!neCommunity.pk.waiting&&neCommunity.timer)return;
 const uid=currentAuthUser.id;
 const candidate=neInviteState.rows.find(m=>{
  if(m.status==='open')return m.opponent_user_id===uid&&!neInviteState.seen.has(m.id+':open');
  if(m.status==='in_progress')return m.challenger_user_id===uid&&m.started_at&&Date.now()-new Date(m.started_at).getTime()<150000&&!neInviteState.seen.has(m.id+':in_progress');
  return false;
 });
 if(!candidate){if(neInviteState.shown)communityDismissInvite();return;}
 const key=candidate.id+':'+candidate.status;
 if(neInviteState.shown===key)return;
 communityDismissInvite();neInviteState.shown=key;
 const popup=document.createElement('aside');popup.id='neFriendPkPopup';popup.className='ne-pk-popup';popup.setAttribute('role','region');popup.setAttribute('aria-label','好友 PK 邀请');popup.innerHTML='<div class="ne-pk-popup-top"><span>⚔ 好友竞技邀请</span><button type="button" aria-label="关闭提醒" onclick="communityDismissInvite()">×</button></div><div role="status">'+communityInviteCard(candidate)+'</div><p class="ne-community-muted">也可在好友私信中处理，关闭提醒不会自动接受。</p>';
 document.body.appendChild(popup);
}
async function communityPollFriendPk(){
 if(!authReady||!neSupabase||!currentAuthUser||document.visibilityState==='hidden'||neInviteState.polling)return;
 const uid=currentAuthUser.id;
 if(neInviteState.uid!==uid){
  if(neInviteState.channel)neSupabase.removeChannel(neInviteState.channel);
  communityDismissInvite();neInviteState.uid=uid;neInviteState.rows=[];neInviteState.seen.clear();
  neInviteState.channel=neSupabase.channel('ne-friend-invites-'+uid).on('postgres_changes',{event:'*',schema:'public',table:'pk_matches',filter:'opponent_user_id=eq.'+uid},()=>communityPollFriendPk()).on('postgres_changes',{event:'*',schema:'public',table:'pk_matches',filter:'challenger_user_id=eq.'+uid},()=>communityPollFriendPk()).subscribe();
 }
 neInviteState.polling=true;
 try{
  const {data,error}=await neSupabase.rpc('get_friend_pk_inbox');
  if(error)throw error;
  if(currentAuthUser?.id!==uid)return;
  neInviteState.rows=Array.isArray(data)?data:[];communityPaintBadges();communityRefreshInviteCards();communityMaybeShowInvite();
 }catch(e){console.warn('Friend invite sync unavailable',e);}
 finally{neInviteState.polling=false;}
}
async function communityRespondInvite(id,action){
 if(neInviteState.acting||!communityRequireAuth())return;
 neInviteState.acting=true;
 try{
  if(action==='decline'||action==='cancel'){
   const {error}=await neSupabase.rpc(action==='decline'?'decline_community_pk_challenge':'cancel_community_pk_challenge',{p_match_id:id});
   if(error)throw error;
   communityDismissInvite();toast(action==='decline'?'已拒绝挑战。':'邀请已取消。');return;
  }
  if(action!=='accept'&&action!=='join')return;
  if(action==='accept'){
   const {error}=await neSupabase.rpc('accept_community_pk_challenge',{p_match_id:id});
   if(error)throw error;
  }
  const {data,error}=await neSupabase.rpc('get_pk_match_questions',{p_match_id:id});if(error)throw error;
  if(!data.questions||data.questions.length!==20)throw Error('比赛题目尚未准备好。');
  communityDismissInvite();neCommunity.inviteJoining=true;
  communitySetTab('arena');
  communitySetPkState(id,'human',data.max_vocab_level,data.questions,data.answered_count||0,data.started_at,data.ai_name);
 }catch(e){toast('邀请操作未完成：'+(e.message||'请稍后重试'));}
 finally{neCommunity.inviteJoining=false;neInviteState.acting=false;communityPollFriendPk();}
}
document.addEventListener('visibilitychange',()=>{if(document.visibilityState==='visible')communityPollFriendPk();});
setInterval(communityPollFriendPk,15000);

/* Broadcast presentation: authentic stored events, never generated client-side. */
function neHeritageQuery(active=false){
  let q=neSupabase.from('world_events').select('id,event_type,title,body,related_explorer_id,metadata,started_at,ends_at,created_at')
    .eq('event_type','heritage_approved').order('created_at',{ascending:false});
  if(active)q=q.gt('ends_at',new Date().toISOString());
  return q.limit(active?100:50);
}
async function neWorldArchive(panel,recent,names){
  const list=panel.querySelector('.ne-info-scroll');
  const nav=document.createElement('div');
  nav.className='ne-archive-tabs';
  nav.innerHTML='<button aria-pressed="true">最新播报</button><button aria-pressed="false">✦ 世界遗迹</button>';
  list.before(nav);
  const [latest,archive]=nav.children;
  let relics=recent.filter(e=>e.event_type==='heritage_approved'),pending=true,failed=false;
  function show(only){
    latest.setAttribute('aria-pressed',String(!only));
    archive.setAttribute('aria-pressed',String(only));
    const rows=only?relics:[...relics.slice(0,1),...recent.filter(e=>e.id!==relics[0]?.id)];
    list.innerHTML=rows.map(e=>neBroadcastCard(e,names)).join('')||
      '<p>'+(pending?'正在读取文明档案…':failed?'档案读取失败，请重新打开。':'暂无记录。')+'</p>';
  }
  latest.onclick=()=>{show(false);list.scrollTop=0;};
  archive.onclick=()=>{show(true);list.scrollTop=0;};
  show(false);
  const {data,error}=await neHeritageQuery();
  if(!panel.open)return;
  failed=!!error;
  if(!error){
    relics=data||[];
    names={...names,...await neBroadcastContext(relics)};
  }
  pending=false;
  if(panel.open)show(archive.getAttribute('aria-pressed')==='true');
}
function neHeritageSite(e){
  return String(e.title||'').replace(/^文明遗址档案重建完成[：:]/,'').trim()||'世界遗迹';
}
async function neBroadcastContext(events){
  const names=neBroadcastNames(events);
  if(events.some(e=>e.event_type==='heritage_approved')&&heritageSitesLoadStatus!=='loaded'){
    await loadWorldHeritageSites();
  }
  return names;
}
function neEventSite(e){
  return buildings.find(b=>b.siteUuid===e.metadata?.site_id)||
    buildings.find(b=>b.cn===neHeritageSite(e));
}
function neEnglishBroadcast(e,names){
  const who=names[e.related_explorer_id]?.nickname||e.related_explorer_id||'An explorer';
  const value=Number(e.threshold_value||e.metadata?.influence_total||e.metadata?.vocabulary_estimate).toLocaleString('en-US');
  switch(e.event_type){
    case 'heritage_approved':{
      const site=neEventSite(e);
      return who+' has secured exclusive registration of '+(site?.name||'a World Heritage site')+'.'+
        (site?.score?' +'+site.score.toLocaleString('en-US')+' influence points.':'');
    }
    case 'world_first_vocabulary':return who+' is the first player in NEW EARTH to reach a vocabulary of '+value+' words!';
    case 'leader_changed':return who+' has taken first place on the global influence leaderboard!';
    case 'vocabulary_milestone':return who+' has reached a vocabulary of '+value+' words for the first time!'+
      ({10000:' Welcome to the 10,000-word club.',15000:' New horizons are opening up.',20000:' A milestone for our shared civilization.'}[e.threshold_value]||'');
    case 'influence_milestone':return who+' has reached '+value+' influence points and earned a place in NEW EARTH history.';
  }
}
function neBroadcastProfile(p,id){
 if(!id)return '';
 const person={...p,explorer_id:id,nickname:p?.nickname||id};
 return '<div class="ne-honor-person">'+communityProfileAvatar(person)+'<button type="button" class="ne-honor-link" data-explorer="'+escapeHtml(id)+'" onclick="neOpenHonorProfile(this.dataset.explorer)">'+escapeHtml(person.nickname)+' <span>↗</span></button></div>';
}
function neCloseHonorDialog(){const d=document.getElementById('neOverviewDialog');if(d?.open)d.close();if(typeof closeModal==='function')closeModal();}
function neOpenHonorProfile(id){neCloseHonorDialog();communityOpenPlayerProfile(id);}
async function neOpenHonorSite(id){
 neCloseHonorDialog();
 if(!buildings.some(b=>b.siteUuid===id))await loadWorldHeritageSites();
 const b=buildings.find(x=>x.siteUuid===id);
 if(!b){toast('遗产档案暂不可用，请稍后重试。');return;}
 openBuildingById(b.unescoId);
}
function neHeritageCard(e,names={}){
 const id=e.metadata?.site_id,site=names['site:'+id],person=names[e.related_explorer_id];
 const img=normalizeHeritageImageUrl(site?.image_url||'');
 const attrs=' data-site="'+escapeHtml(id||'')+'" onclick="neOpenHonorSite(this.dataset.site)"';
 const photo=img?'<button type="button" class="ne-honor-photo"'+attrs+'><img src="'+escapeHtml(img)+'" alt="'+escapeHtml(site?.name_zh||neHeritageSite(e))+'" loading="lazy" referrerpolicy="no-referrer" onerror="this.hidden=true"></button>':'';
 return '<article class="ne-relic ne-honor-relic">'+photo+'<div class="ne-relic-rank">♛ WORLD HERITAGE / 文明复兴荣誉</div><div class="ne-relic-name">'+escapeHtml(site?.name_zh||neHeritageSite(e))+'</div><div class="ne-honor-caption">'+escapeHtml(site?.name_en||'')+'</div><div class="ne-honor-stats"><span>遗产等级 <b>'+escapeHtml(['','I','II','III','IV'][site?.game_tier]||'—')+'</b></span><span>文明影响力 <b>'+ (site?.game_influence!=null?Number(site.game_influence).toLocaleString():'—')+'</b></span></div><div class="ne-relic-owner">'+neBroadcastProfile(person,e.related_explorer_id)+'<small>全球唯一遗产收复者</small></div>'+(id?'<button type="button" class="ne-honor-cta"'+attrs+'>查阅文明遗产完整档案 ↗</button>':'')+'<footer>文明复兴记录 <span>✦</span> '+escapeHtml(communityTime(e.created_at))+'</footer></article>';
}
function neBroadcastSpec(e){
 const t=Number(e.threshold_value||e.metadata?.vocabulary_estimate||0);
 switch(e.event_type){
  case 'world_first_vocabulary':return {tone:'stargold',scope:'全球 · 历史成就',icon:'✦',priority:100};
  case 'leader_changed':return {tone:'champagne',scope:'全球 · 榜首易主',icon:'♛',priority:85};
  case 'heritage_approved':return {tone:'imperial',scope:'全球 · 世界遗迹',icon:'♛',priority:120};
  case 'vocabulary_milestone':
   return {tone:t===20000?'stargold':t===15000?'violetblue':'iceblue',scope:'全球 · 词汇成就',icon:'✧',priority:t===20000?95:t===15000?75:t===10000?65:30};
  case 'influence_milestone':return {tone:'iceblue',scope:'全球 · 影响力成就',icon:'✧',priority:25};
  case 'building_approved':return {tone:'violet',scope:'好友及社区 · 造物',icon:'◇',priority:0};
  case 'vocabulary_progress':return {tone:'lightblue',scope:'好友动态 · 学习进步',icon:'○',priority:0};
  default:return {tone:'lightblue',scope:'社区 · 竞技记录',icon:'◇',priority:0};
 }
}
async function neBroadcastNames(events){
 const ids=[...new Set(events.map(e=>e.related_explorer_id).filter(Boolean))];
 const sites=[...new Set(events.map(e=>e.metadata?.site_id).filter(Boolean))];
 const out={};
 const [people,relics]=await Promise.allSettled([
 ids.length?neSupabase.from('community_member_directory').select('explorer_id,nickname,avatar_path').in('explorer_id',ids):Promise.resolve({data:[]}),
 sites.length?neSupabase.from('world_heritage_sites').select('id,name_zh,name_en,image_url,game_tier,game_influence').eq('status','published').in('id',sites):Promise.resolve({data:[]})
 ]);
 if(people.status==='fulfilled'&&!people.value.error)for(const p of people.value.data||[])out[p.explorer_id]=p;
 if(relics.status==='fulfilled'&&!relics.value.error)for(const b of relics.value.data||[])out['site:'+b.id]=b;
 return out;
}
function neBroadcastMessage(e,names={}){
 const nick=names[e.related_explorer_id]?.nickname,who=nick?'探索者「'+nick+'」':null;
 const threshold=Number(e.threshold_value||e.metadata?.vocabulary_estimate||0);
 if(e.event_type==='vocabulary_milestone'&&who&&threshold>0)return who+'的测评词汇量首次达到 '+threshold.toLocaleString()+' 词。'+(threshold===10000?'迈入万词时代。':threshold===15000?'知识边界正在扩展。':threshold===20000?'文明记忆迎来新的里程碑。':'');
 if(e.event_type==='heritage_approved'){
  const score=neEventSite(e)?.score;
  return (who||e.related_explorer_id||'探索者')+'成功收录世界遗产「'+neHeritageSite(e)+'」，成为其全球唯一注册者。'+(score?'影响力 +'+score.toLocaleString('en-US')+'。':'');
 }
 if(e.event_type==='leader_changed'&&who)return who+'登顶全球个人影响力排行榜。';
 if(e.event_type==='building_approved'&&who&&e.metadata?.building_name)return who+'完成个人造物「'+e.metadata.building_name+'」的建造。';
 return e.body||'';
}
function neBroadcastCard(e,names={}){
 if(e.event_type==='heritage_approved')return neHeritageCard(e,names);
 const spec=neBroadcastSpec(e),active=new Date(e.ends_at)>new Date();
 return '<article class="ne-broadcast ne-broadcast-'+spec.tone+'"><div class="ne-broadcast-kicker"><span aria-hidden="true">'+spec.icon+'</span>'+escapeHtml(spec.scope)+'</div><div class="ne-broadcast-title">'+escapeHtml(e.title||'文明成就')+'</div><div class="ne-broadcast-body">'+escapeHtml(neBroadcastMessage(e,names))+'</div>'+neBroadcastProfile(names[e.related_explorer_id],e.related_explorer_id)+'<small>'+escapeHtml(active?'播报进行中':'成就记录')+' · '+escapeHtml(communityTime(e.created_at))+'</small></article>';
}
// Play each global event once per signed-in page, without interrupting the player.
const neBroadcastSession={uid:null,seen:new Set(),busy:false,active:null,queue:[],timer:null,nextPoll:0};
function neBroadcastAllowed(){
  if(!authReady||!neSupabase||!currentAuthUser||document.hidden||!document.querySelector('#app:not(.hidden) .topbar'))return false;
  if(state.page==='vocabulary'&&state.quizRunId&&!state.quizDone)return false;
  if(state.page==='learning'&&state.dailyWords?.length)return false;
  if(state.page==='community'&&neCommunity.tab==='arena'&&neCommunity.pk&&!neCommunity.pk.result&&!neCommunity.pk.waiting)return false;
  return true;
}
function neStopTicker(completed=false){
  const s=neBroadcastSession;
  clearTimeout(s.timer);
  if(s.active){
    if(completed)s.seen.add(s.active.id);
    else s.queue.unshift(s.active);
    s.active=null;
  }
  document.getElementById('neGlobalBroadcast')?.remove();
  document.querySelector('.topbar')?.classList.remove('ne-on-air');
}
function nePlayTicker(){
  const s=neBroadcastSession;
  if(!neBroadcastAllowed()||s.uid!==currentAuthUser.id||s.active)return;
  s.queue=s.queue.filter(e=>!s.seen.has(e.id)&&Date.parse(e.ends_at)>Date.now());
  const e=s.queue.shift();
  if(!e)return;
  s.active=e;
  const spec=neBroadcastSpec(e),bar=document.querySelector('#app .topbar');
  const root=document.createElement('aside');
  root.id='neGlobalBroadcast';
  root.className='ne-global-broadcast ne-broadcast-'+spec.tone;
  root.setAttribute('role','status');
  root.setAttribute('aria-label','世界播报');
  root.innerHTML='<strong></strong><div class="ne-ticker-track"></div>';
   if(e.related_explorer_id){
    const person=document.createElement('div');person.className='ne-ticker-person';
    person.innerHTML=neBroadcastProfile(e.person,e.related_explorer_id);root.appendChild(person);
   }
   if(e.metadata?.site_id){
    const link=document.createElement('button');link.type='button';link.className='ne-ticker-site';link.title='查看遗产档案';
    const img=normalizeHeritageImageUrl(e.site?.image_url||'');
    if(img){const picture=document.createElement('img');picture.src=img;picture.alt='遗产档案';link.appendChild(picture);}else link.textContent='档案 ↗';
    link.onclick=()=>neOpenHonorSite(e.metadata.site_id);root.insertBefore(link,root.querySelector('.ne-ticker-track'));
   }
  bar.classList.add('ne-on-air');
  bar.appendChild(root);
  const labels={heritage_approved:'HERITAGE',leader_changed:'RANK 1',influence_milestone:'INFLUENCE',vocabulary_milestone:'VOCAB',world_first_vocabulary:'WORLD FIRST'};
  function play(en){
    const message=en?e.english:e.message;
    root.lang=en?'en':'zh-CN';
    root.querySelector('strong').textContent=spec.icon+' '+(en?labels[e.event_type]:spec.scope.split(' · ').pop());
    const line=document.createElement('span');
    line.textContent=message;
    root.querySelector('.ne-ticker-track').replaceChildren(line);
    const done=()=>{
      if(s.active!==e||!line.isConnected)return;
      clearTimeout(s.timer);
      if(!en&&e.english){play(true);return;}
      neStopTicker(true);
      nePlayTicker();
    };
    if(matchMedia('(prefers-reduced-motion: reduce)').matches){
      const remaining=Array.from(message);
      const next=()=>{
        if(s.active!==e)return;
        if(!remaining.length){done();return;}
        line.textContent=remaining.shift();
        while(remaining.length){
          const before=line.textContent;
          line.textContent+=remaining[0];
          if(line.scrollWidth>line.clientWidth){line.textContent=before;break;}
          remaining.shift();
        }
        if(en&&remaining.length){
          const space=line.textContent.lastIndexOf(' ');
          if(space>0){
            remaining.unshift(...Array.from(line.textContent.slice(space+1)));
            line.textContent=line.textContent.slice(0,space);
          }
        }
        s.timer=setTimeout(next,Math.max(3000,Math.min(9500,line.textContent.length*(en?80:180))));
      };
      next();
    }else{
      const duration=Math.max(7500,line.offsetWidth/(en?69:74)*1000);
      line.style.animationDuration=duration+'ms';
      line.addEventListener('animationend',done,{once:true});
      s.timer=setTimeout(done,duration+500);
    }
  }
  play(false);
}
async function nePollGlobalBroadcast(){
  const s=neBroadcastSession,uid=currentAuthUser?.id;
  if(s.uid!==uid){
    neStopTicker();
    s.uid=uid;s.queue=[];s.seen.clear();s.nextPoll=0;
  }
  if(!neBroadcastAllowed()){neStopTicker();return;}
  if(s.active&&Date.parse(s.active.ends_at)<=Date.now())neStopTicker(true);
  nePlayTicker();
  if(s.busy||Date.now()<s.nextPoll)return;
  s.busy=true;
  s.nextPoll=Date.now()+15000;
  try{
    const [general,relics]=await Promise.all([
      neSupabase.from('world_events').select('id,event_type,title,body,related_explorer_id,threshold_value,metadata,started_at,ends_at,created_at').gt('ends_at',new Date().toISOString()).in('event_type',['world_first_vocabulary','leader_changed','heritage_approved','vocabulary_milestone','influence_milestone']).order('created_at',{ascending:false}).limit(30),
      neHeritageQuery(true)
    ]);
    if(general.error&&relics.error)throw general.error;
    const data=[...new Map([...(relics.data||[]),...(general.data||[])].map(e=>[e.id,e])).values()];
    if(currentAuthUser?.id!==uid)return;
    const rows=(data||[]).filter(e=>!s.seen.has(e.id)&&neBroadcastSpec(e).priority>0&&(!e.started_at||Date.parse(e.started_at)<=Date.now()));
    const names=await neBroadcastContext(rows);
    if(currentAuthUser?.id!==uid||s.uid!==uid)return;
    s.queue=rows.filter(e=>e.id!==s.active?.id&&!s.seen.has(e.id))
      .sort((a,b)=>neBroadcastSpec(b).priority-neBroadcastSpec(a).priority)
      .map(e=>({...e,person:names[e.related_explorer_id],site:names['site:'+e.metadata?.site_id],english:neEnglishBroadcast(e,names),message:neBroadcastMessage(e,names)||e.title||'文明成就'}));
    nePlayTicker();
  }catch(e){console.warn('Global broadcast unavailable',e);}
  finally{s.busy=false;if(!s.nextPoll)nePollGlobalBroadcast();}
}
document.addEventListener('visibilitychange',nePollGlobalBroadcast);
setInterval(nePollGlobalBroadcast,15000);
function neHeritageRegistered(site,receipt){
  if(receipt?.registration?.status==='approved')neQueueHonor({kind:'heritage',key:'heritage:'+receipt.registration.site_id,title:'文明复兴 · 荣耀授予',en:'THE CIVILIZATION RESTORED',name:site?.cn||'世界遗产',nameEn:site?.name||'World Heritage',points:Number(receipt.influence||0)});
  neBroadcastSession.nextPoll=0;
  nePollGlobalBroadcast();
}

/* Isolated public profile honors and confirmed achievement ceremonies. */
const neHonorBoards={
 personal_total:['个人总影响力榜','TOTAL INFLUENCE'],
 heritage:['世界遗产复刻榜','WORLD HERITAGE'],
 personal_creations:['个人造物榜','CREATIONS'],
 vocabulary:['全球词汇量榜','VOCABULARY']
};
function neRankHonorGallery(records){
 if(!Array.isArray(records))return '<section class="ne-rank-records"><h2>荣耀档案 <small>HALL OF HONORS</small></h2><p>排名档案暂不可用。</p></section>';
 return '<section class="ne-rank-records"><h2>荣耀档案 <small>HALL OF HONORS</small></h2><div class="ne-rank-record-grid">'+records.filter(x=>neHonorBoards[x.board]).map(x=>{
 const [cn,en]=neHonorBoards[x.board],current=x.current_rank,best=x.best_rank;
 return '<article class="ne-rank-record '+(best?'has-honor':'')+'"><span class="ne-rank-medal" aria-hidden="true">'+(best?'✦':'◇')+'</span><div><small>'+en+'</small><h3>'+cn+'</h3><div class="ne-rank-record-numbers"><span>当前 <b>'+(current?'NO. '+Number(current):'未上榜')+'</b></span><span>历史最佳 <b>'+(best?'NO. '+Number(best):'暂无记录')+'</b></span></div></div></article>';
 }).join('')+'</div><p>历史最佳自 2026-12-17 荣耀档案启用后记录；造物与遗产榜取该玩家最靠前的作品名次。</p></section>';
}
async function neOpenProfileCreation(btn){
 if(btn.disabled||!btn.dataset.id)return;
 const own=state.page==='profile',profile=own?neMyProfileData:neProfileData,gen=own?neMyProfileGeneration:neProfileGeneration,uid=currentAuthUser?.id;
 if(!profile?.explorer_id)return;
 btn.disabled=true;
 try{
  const {data,error}=await neSupabase.from('player_buildings').select('id,explorer_id,name,template_type,style,material,scale,floors,color,creator_note,description,design_snapshot,image_paths,level,total_spent,influence_points').eq('id',btn.dataset.id).eq('explorer_id',profile.explorer_id).eq('review_status','approved').eq('is_active',true).single();
  if(error)throw error;
  if(btn.isConnected&&gen===(own?neMyProfileGeneration:neProfileGeneration)&&currentAuthUser?.id===uid){
   window.neProfileCreationDetail={...data,nickname:profile.nickname};
   window.activeRankedCreationId=data.id;openCreationDetail(window.neProfileCreationDetail);
  }
 }catch(e){toast('作品暂时无法读取，请稍后重试。');}finally{btn.disabled=false;}
}
const neHonorQueue=[],neHonorSeen=new Set();
let neRankHonorBusy=false,neRankHonorUid=null,neRankHonorMemory=null,neRankSnapshotVersion=0,neRankHonorNextPoll=0,neRankHonorSequence=0;
function neQueueHonor(item){
 if(!currentAuthUser?.id||!item?.key)return;
 const key=currentAuthUser.id+':'+item.key;
 if(neHonorSeen.has(key))return;neHonorSeen.add(key);
 const entry={...item,uid:currentAuthUser.id};neHonorQueue.push(entry);
 if(item.kind==='rank')nePersistRankNotice(entry);
 neShowNextHonor();
}
function neShowNextHonor(){
 if(!authReady||document.visibilityState==='hidden'||document.getElementById('app')?.classList.contains('hidden')||document.getElementById('neHonorCeremony')||document.querySelector('dialog[open]'))return;
 if(state.page==='community'&&neCommunity.tab==='arena'&&neCommunity.pk&&!neCommunity.pk.result&&!neCommunity.pk.waiting&&neCommunity.timer)return;
 while(neHonorQueue.length&&neHonorQueue[0].uid!==currentAuthUser?.id)neHonorQueue.shift();
 const item=neHonorQueue.shift();if(!item)return;
 const d=document.createElement('dialog');d.id='neHonorCeremony';d.className='ne-honor-ceremony';d.setAttribute('aria-labelledby','neCeremonyTitle');
 const heritage=item.kind==='heritage',nick=escapeHtml(state.player||'探索者');
 const detail=heritage?'<div class="ne-ceremony-achievement"><strong>'+escapeHtml(item.name)+'</strong><em lang="en">'+escapeHtml(item.nameEn)+'</em><b>+'+Number(item.points).toLocaleString()+' <small>文明影响力 / INFLUENCE</small></b></div>':'<div class="ne-ceremony-achievement ne-ceremony-ranks">'+item.changes.map(x=>'<div><small>'+escapeHtml(neHonorBoards[x.board][0])+' / '+escapeHtml(neHonorBoards[x.board][1])+'</small><strong>'+(x.old?'NO. '+x.old+' → ':'')+'NO. '+x.rank+'</strong></div>').join('')+'</div>';
 const cn=heritage?'探索者 '+nick+'，你以知识与行动让一段文明记忆重新归于世界。你的贡献已载入复兴档案，愿这份荣誉见证你走过的旅程。':'探索者 '+nick+'，你在文明档案中的名次迎来了新的进展。每一次学习与创造，都为这段旅程写下新的篇章。';
 const en=heritage?'Through knowledge and action, you have returned a piece of our shared heritage to the world. Your contribution is recorded in the archives of renewal. May this honor mark your journey.':'Your place in the civilization archives has reached a new milestone. Every act of learning and creation writes another chapter in your journey.';
 d.innerHTML='<div class="ne-ceremony-inner"><button type="button" class="ne-ceremony-close" aria-label="关闭 / Close">×</button><div class="ne-ceremony-landscape" aria-hidden="true"></div><div class="ne-ceremony-mark" aria-hidden="true"><svg viewBox="0 0 180 100" fill="none" xmlns="http://www.w3.org/2000/svg"><g stroke="currentColor" stroke-width="1.3"><ellipse cx="90" cy="49" rx="53" ry="34" stroke-dasharray="2 4"/><path d="M90 10 99 36 126 49 99 60 90 86 81 60 54 49 81 36Z" fill="#b6873c" stroke="#fff0c4"/><path d="M90 20V78M65 49H115" stroke="#fff4d1"/><path d="M76 85Q25 83 18 22M104 85Q155 83 162 22"/></g><g fill="#e9bd73" stroke="#fff1c4" stroke-width=".65"><path d="M18 24q-13 -12 -11 -21q13 5 11 21q5 -15 15 -17q-1 13 -15 17Z"/><path transform="translate(180 0) scale(-1 1)" d="M18 24q-13 -12 -11 -21q13 5 11 21q5 -15 15 -17q-1 13 -15 17Z"/><path d="M18.95 33q-13 -12 -11 -21q13 5 11 21q5 -15 15 -17q-1 13 -15 17Z"/><path transform="translate(180 0) scale(-1 1)" d="M18.95 33q-13 -12 -11 -21q13 5 11 21q5 -15 15 -17q-1 13 -15 17Z"/><path d="M21.8 42q-13 -12 -11 -21q13 5 11 21q5 -15 15 -17q-1 13 -15 17Z"/><path transform="translate(180 0) scale(-1 1)" d="M21.8 42q-13 -12 -11 -21q13 5 11 21q5 -15 15 -17q-1 13 -15 17Z"/><path d="M26.549999999999997 51q-13 -12 -11 -21q13 5 11 21q5 -15 15 -17q-1 13 -15 17Z"/><path transform="translate(180 0) scale(-1 1)" d="M26.549999999999997 51q-13 -12 -11 -21q13 5 11 21q5 -15 15 -17q-1 13 -15 17Z"/><path d="M33.2 60q-13 -12 -11 -21q13 5 11 21q5 -15 15 -17q-1 13 -15 17Z"/><path transform="translate(180 0) scale(-1 1)" d="M33.2 60q-13 -12 -11 -21q13 5 11 21q5 -15 15 -17q-1 13 -15 17Z"/><path d="M41.75 69q-13 -12 -11 -21q13 5 11 21q5 -15 15 -17q-1 13 -15 17Z"/><path transform="translate(180 0) scale(-1 1)" d="M41.75 69q-13 -12 -11 -21q13 5 11 21q5 -15 15 -17q-1 13 -15 17Z"/><path d="M52.199999999999996 78q-13 -12 -11 -21q13 5 11 21q5 -15 15 -17q-1 13 -15 17Z"/><path transform="translate(180 0) scale(-1 1)" d="M52.199999999999996 78q-13 -12 -11 -21q13 5 11 21q5 -15 15 -17q-1 13 -15 17Z"/></g><circle cx="90" cy="49" r="4" fill="#fff7d6"/></svg></div><div class="ne-ceremony-kicker">NEW EARTH · THE ARCHIVES OF RENEWAL</div><h2 id="neCeremonyTitle">'+escapeHtml(item.title)+'</h2><div class="ne-ceremony-en" lang="en">'+escapeHtml(item.en)+'</div>'+detail+'<p>'+cn+'</p><p lang="en" class="ne-ceremony-message-en">'+en+'</p><button type="button" class="ne-ceremony-confirm">铭记此刻 / ACKNOWLEDGE</button></div>';
 d.querySelector('.ne-ceremony-close').onclick=()=>d.close();d.querySelector('.ne-ceremony-confirm').onclick=()=>d.close();
 d.addEventListener('close',()=>{if(item.kind==='rank')neForgetRankNotice(item);d.remove();setTimeout(neShowNextHonor,250);},{once:true});document.body.append(d);
 try{d.showModal()}catch(e){d.remove();neHonorQueue.unshift(item);return;}
  if(heritage)window.neAudio?.restore();
}

function neRankNoticeKey(uid){return 'ne.rank.notices.v2.'+uid}
function neReadRankNotices(uid){try{const a=JSON.parse(localStorage.getItem(neRankNoticeKey(uid))||'[]');return Array.isArray(a)?a.filter(x=>x&&x.uid===uid&&x.kind==='rank'&&typeof x.key==='string'&&Array.isArray(x.changes)&&x.changes.length&&x.changes.every(v=>Object.prototype.hasOwnProperty.call(neHonorBoards,v.board)&&Number.isInteger(v.rank)&&v.rank>=1&&v.rank<=50&&(v.old==null||(Number.isInteger(v.old)&&v.old>=1&&v.old<=50)))):[]}catch(e){return []}}
function nePersistRankNotice(item){try{const a=neReadRankNotices(item.uid).filter(x=>x.key!==item.key);a.push(item);localStorage.setItem(neRankNoticeKey(item.uid),JSON.stringify(a.slice(-8)))}catch(e){}}
function neForgetRankNotice(item){try{localStorage.setItem(neRankNoticeKey(item.uid),JSON.stringify(neReadRankNotices(item.uid).filter(x=>x.key!==item.key)))}catch(e){}}
function neRankInit(uid){
 if(neRankHonorUid===uid)return;
 neRankHonorUid=uid;neRankHonorMemory=null;
 try{const saved=JSON.parse(localStorage.getItem('ne.rank.honors.v1.'+uid)||'null');if(saved&&typeof saved==='object'&&!Array.isArray(saved))neRankHonorMemory=saved}catch(e){}
 for(const item of neReadRankNotices(uid)){
  const key=uid+':'+item.key;if(!neHonorSeen.has(key)){neHonorSeen.add(key);neHonorQueue.push(item);}
 }
}
function neAcceptRankRows(rows,uid){
 if(uid!==currentAuthUser?.id||!Array.isArray(rows)||!uid)return;
 neRankInit(uid);
 const old=neRankHonorMemory,next={},changes=[];
 for(const row of rows){
  if(!Object.prototype.hasOwnProperty.call(neHonorBoards,row.board))continue;
  const rank=Number(row.current_rank)||null,previous=Number(old?.[row.board])||null;
  next[row.board]=rank;
  if(old&&Object.prototype.hasOwnProperty.call(old,row.board)&&rank&&(!previous||rank<previous))changes.push({board:row.board,rank,old:previous});
 }
 if(Object.keys(next).length!==Object.keys(neHonorBoards).length)return;
 neRankSnapshotVersion++;
 neRankHonorMemory=next;
 try{localStorage.setItem('ne.rank.honors.v1.'+uid,JSON.stringify(next))}catch(e){}
 if(changes.length)neQueueHonor({kind:'rank',key:'rank:'+Date.now()+':'+(++neRankHonorSequence),title:changes.some(x=>!x.old)?'荣耀登榜 · 新的篇章':'荣耀晋升 · 文明之阶',en:changes.some(x=>!x.old)?'A NEW CHAPTER OF HONOR':'ASCENSION OF HONOR',changes});
 neShowNextHonor();
}
function neObserveRanks(rankings){
 const uid=currentAuthUser?.id,id=state.id;if(!uid||!id||!rankings)return;
 const rows=Object.keys(neHonorBoards).map(board=>{const a=rankings[board]||(board==='personal_creations'?rankings.buildings:null);if(!Array.isArray(a))return null;const i=a.findIndex(x=>String(x.explorer_id)===String(id));return {board,current_rank:i<0?null:i+1}});
 if(rows.some(x=>!x))return;
 neAcceptRankRows(rows,uid);
}

async function neEnsureRankBaseline(){
 const uid=currentAuthUser?.id;if(!uid||!neSupabase)return;
 neRankInit(uid);if(neRankHonorMemory)return;
 try{const {data,error}=await neSupabase.rpc('get_global_rankings');if(!error&&uid===currentAuthUser?.id&&!neRankHonorMemory)neObserveRanks(data)}catch(e){console.warn('Rank baseline unavailable',e);}
}
async function nePollRankHonors(force=false){
 const uid=currentAuthUser?.id;
 if(!uid||!authReady||!neSupabase||document.hidden||neRankHonorBusy||(!force&&Date.now()<neRankHonorNextPoll))return;
 neRankHonorBusy=true;neRankHonorNextPoll=Date.now()+60000;
 const version=neRankSnapshotVersion;
 try{
  const {data,error}=await neSupabase.rpc('get_ne_my_rank_honors');
  if(error)throw error;
  if(version===neRankSnapshotVersion&&uid===currentAuthUser?.id)neAcceptRankRows(data,uid);
 }catch(e){console.warn('Rank honor snapshot unavailable',e);}finally{neRankHonorBusy=false;}
}
document.addEventListener('visibilitychange',()=>{neShowNextHonor();if(!document.hidden)nePollRankHonors()});
setInterval(neShowNextHonor,5000);
setInterval(nePollRankHonors,60000);
let neMyProfileData=null,neMyProfileGeneration=0;
function neMyProfilePage(){
 const gen=++neMyProfileGeneration,uid=currentAuthUser?.id;
 neMyProfileData=null;
 queueMicrotask(()=>neLoadMyProfile(gen,uid));
 return '<div class="ne-my-profile-shell"><div id="neMyProfileHero" class="ne-my-profile-hero"><div class="ne-own-loading">正在同步个人文明档案…</div></div><details class="ne-own-settings"><summary><span>账户与身份设置 <small>ACCOUNT &amp; IDENTITY</small></span><span aria-hidden="true">＋</span></summary><div class="ne-own-settings-body"><button class="btn secondary" onclick="window.inheritance?.replay()">重看序章 · 最后的遗产</button>'+profilePage(true)+'</div></details></div>';
}
async function neLoadMyProfile(gen,uid){
 const root=document.getElementById('neMyProfileHero');
 const still=()=>root?.isConnected&&state.page==='profile'&&gen===neMyProfileGeneration&&uid===currentAuthUser?.id;
 if(!root||!uid)return;
 try{
  const {data,error}=await neSupabase.rpc('get_ne_honor_profile',{p_explorer_id:state.id});
  if(error)throw error;
  if(!still())return;
  neMyProfileData=data;
  try{const v=await neSupabase.rpc('record_community_profile_view',{p_explorer_id:state.id});if(!v.error&&still())neMyProfileData={...data,profile_views:v.data}}catch(e){}
  if(still())root.innerHTML=communityPublicProfilePage(neMyProfileData,true);
  nePollRankHonors();
 }catch(e){if(still())root.innerHTML='<div class="notice">个人档案暂不可用。<button type="button" class="btn secondary" onclick="neLoadMyProfile(neMyProfileGeneration,currentAuthUser?.id)">重试</button></div>';}
}
pages.profile=neMyProfilePage;

