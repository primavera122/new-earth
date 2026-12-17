/* NEW EARTH Community + PK client module. Kept separate from the legacy world systems. */
const neCommunity = {
  tab: 'feed', posts: [], friends: [], requests: [], search: [], threads: [],
  activeThread: null, messages: [], myBuildings: [], arenaMatches: [],
  pk: null, pkChannel: null, dmChannel: null, feedChannel: null, timer: null,
  secondsLeft: 150, loading: false
};

function communityPage() {
  Promise.resolve().then(function(){ communityLoadTab(); });
  return ''+
    '<div class="pagehead"><div><div class="eyebrow">CIVILIZATION NETWORK / COMMUNITY</div><h1>世界社区。</h1><div class="sub">在这里交流、分享、结识伙伴，并进入文明竞技场。</div></div><span class="ne-community-pill">LIVE COMMUNITY</span></div>'+
    '<section class="ne-community-hero"><div class="ne-community-kicker">THE COMMONS · 文明交流广场</div><h2>让新世界真正活起来。</h2><p>发布动态、分享学习、展示作品、结识好友。社区是所有探索者共同使用的公共广场，建筑只是动态的一种附件。</p></section>'+
    '<nav class="ne-community-tabs">'+
      communityTabButton('feed','动态广场','◉')+
      communityTabButton('friends','好友','✧')+
      communityTabButton('messages','私信','▤')+
      communityTabButton('arena','PK 竞技场','⚔')+
    '</nav><div id="neCommunityBody" class="ne-community"><div class="ne-community-empty">正在连接社区网络…</div></div>';
}
function communityTabButton(key,label,icon){
  return '<button type="button" class="'+(neCommunity.tab===key?'active':'')+'" onclick="communitySetTab(\''+key+'\')">'+icon+' '+label+'</button>';
}
function communitySetTab(tab){
  neCommunity.tab=tab;
  if(neCommunity.dmChannel){neSupabase.removeChannel(neCommunity.dmChannel);neCommunity.dmChannel=null;}
  render('community');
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
  if(neCommunity.dmChannel){neSupabase?.removeChannel(neCommunity.dmChannel);neCommunity.dmChannel=null;}
  if(neCommunity.feedChannel){neSupabase?.removeChannel(neCommunity.feedChannel);neCommunity.feedChannel=null;}
  if(neCommunity.pkChannel){neSupabase?.removeChannel(neCommunity.pkChannel);neCommunity.pkChannel=null;}
  if(neCommunity.timer){clearInterval(neCommunity.timer);neCommunity.timer=null;}
}
function communitySubscribeFeed(){
  if(neCommunity.feedChannel||!neSupabase)return;
  neCommunity.feedChannel=neSupabase.channel('ne-community-feed')
    .on('postgres_changes',{event:'*',schema:'public',table:'community_posts'},function(){
      if(state.page==='community'&&neCommunity.tab==='feed')communityLoadFeed();
    })
    .subscribe();
}
async function communityLoadFeed(){
  if(!communityRequireAuth())return;
  communitySetBody('<div class="ne-community-empty">正在读取社区动态…</div>');
  try{
    const res=await neSupabase.from('community_posts').select('*').eq('status','published').order('created_at',{ascending:false}).limit(40);
    if(res.error)throw res.error;
    const posts=res.data||[];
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
    const members=all[0].data||[], ai=all[1].data||[], likes=all[2].data||[], comments=all[3].data||[], buildings=all[4].data||[], worldEvents=all[6].data||[], myInfluence=all[7].data?.community_influence_points||0;
    const memberMap=Object.fromEntries(members.map(x=>[x.explorer_id,x]));
    const eventMap=Object.fromEntries([...worldEvents,...(all[8].data||[])].map(e=>[e.id,e]));
    const friendEvents=Array.isArray(all[9].data)?all[9].data:[];
    const eventPeople=await neBroadcastNames([...Object.values(eventMap),...friendEvents]);
    if(state.page!=='community'||neCommunity.tab!=='feed')return;
    const aiMap=Object.fromEntries(ai.map(x=>[x.id,x]));
    const buildingMap=Object.fromEntries(buildings.map(x=>[x.id,x]));
    const liked=new Set(likes.filter(x=>x.user_id===currentAuthUser.id).map(x=>x.post_id));
    const likeCount={},commentCount={};
    likes.forEach(x=>likeCount[x.post_id]=(likeCount[x.post_id]||0)+1);
    comments.forEach(x=>commentCount[x.post_id]=(commentCount[x.post_id]||0)+1);
    neCommunity.posts=posts;
    communitySetBody(communityOverview(myInfluence,worldEvents,friendEvents)+
      communityRenderComposer(all[5].data||[])+
      '<div class="ne-community-stack" id="neCommunityFeed">'+
      (posts.length?posts.map(p=>communityRenderPost(p,memberMap,aiMap,buildingMap,liked,likeCount,commentCount,eventMap[p.world_event_id],eventPeople)).join(''):'<div class="ne-community-empty">这里还没有动态。发布第一条消息，开启 NEW EARTH 的社区生活。</div>')+
      '</div>');
    communityBindOverview(worldEvents,friendEvents,eventPeople);
    communitySubscribeFeed();
  }catch(e){
    console.error('Community feed failed',e);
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
      <button data-info="world" aria-haspopup="dialog"><span>世界播报</span>${world.length?'<small>'+world.length+'</small>':''}</button>
      <button data-info="friends" aria-haspopup="dialog"><span>好友学习动态</span>${friends.length?'<small>'+friends.length+'</small>':''}</button>
      <button data-info="rules" aria-haspopup="dialog">社区公约</button>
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
    (event?neBroadcastCard(event,eventPeople):(p.content?'<div class="ne-community-content">'+escapeHtml(p.content)+'</div>':''))+
    (imageHtml?'<div class="ne-community-images">'+imageHtml+'</div>':'')+
    (building?'<div class="ne-community-panel ne-post-creation">'+communityCreationPreview(building)+'<div class="ne-community-actions"><button onclick="communityToggleBuildingLike(\''+building.id+'\')">建筑点赞</button><button onclick="communityToggleBuildingComments(\''+building.id+'\')">建筑评论</button></div><div id="neBuildingComments-'+building.id+'"></div></div>':'')+
    (p.pk_match_id?'<div class="ne-community-actions"><button onclick="communitySetTab(\'arena\')">前往竞技场查看挑战 →</button></div>':'')+
    '<div class="ne-community-actions"><button class="'+(liked.has(p.id)?'active':'')+'" onclick="communityTogglePostLike(\''+p.id+'\')">♡ '+(likeCount[p.id]||0)+' 点赞</button><button onclick="communityToggleComments(\''+p.id+'\')">评论 '+(commentCount[p.id]||0)+'</button>'+(p.author_user_id&&p.author_user_id!==currentAuthUser.id?'<button onclick="communityBlockUser(\''+p.author_user_id+'\')">屏蔽作者</button>':'')+'</div>'+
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
    toast('动态已发布。');
    communityLoadFeed();
  }catch(e){
    console.error(e);toast('发布失败：'+(e.message||'请稍后重试'));
  }finally{
    if(btn){btn.disabled=false;btn.textContent='发布动态';}
  }
}
async function communityTogglePostLike(postId){
  if(!communityRequireAuth())return;
  const existing=await neSupabase.from('community_post_likes').select('post_id').eq('post_id',postId).eq('user_id',currentAuthUser.id).maybeSingle();
  if(existing.error){toast(existing.error.message);return;}
  const res=existing.data
    ?await neSupabase.from('community_post_likes').delete().eq('post_id',postId).eq('user_id',currentAuthUser.id)
    :await neSupabase.from('community_post_likes').insert({post_id:postId,user_id:currentAuthUser.id,explorer_id:state.id});
  if(res.error){toast('点赞操作失败：'+res.error.message);return;}
  communityLoadFeed();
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
 root.innerHTML='<div class="ne-community-muted">正在读取评论…</div>';
 try{
  const {data,error}=await neSupabase.from('community_comments').select('id,user_id,explorer_id,parent_comment_id,content,created_at').eq('post_id',postId).eq('status','published').order('created_at',{ascending:false}).order('id',{ascending:false}).limit(100);
  if(error)throw error;
  const rows=(data||[]).slice().reverse(),ids=[...new Set(rows.map(x=>x.explorer_id))];
  const people=ids.length?await neSupabase.from('community_member_directory').select('explorer_id,nickname').in('explorer_id',ids):{data:[]};
  if(document.getElementById('neCommentsList-'+postId)!==root)return;
  const names=Object.fromEntries((people.data||[]).map(x=>[x.explorer_id,x.nickname]));
  root.innerHTML=communityCommentTree(rows,names,postId)+(rows.length===100?'<div class="ne-community-muted">显示最近100条可见评论。</div>':'');
 }catch(e){if(document.getElementById('neCommentsList-'+postId)===root)root.textContent='评论暂时无法读取，请关闭后重新展开。';console.warn('Comment read failed',e);}
}
async function communityAddComment(postId){
 if(!communityRequireAuth()||neCommentBusy.has(postId))return;
 const input=document.getElementById('neCommentInput-'+postId),content=input?.value.trim();
 if(!content)return;
 if(content.length>1000){toast('评论最多1000字。');return;}
 const button=document.getElementById('neCommentSend-'+postId),parent=input.dataset.parent||null;
 neCommentBusy.add(postId);input.disabled=true;if(button)button.disabled=true;
 try{
  const {error}=await neSupabase.from('community_comments').insert({post_id:postId,parent_comment_id:parent,user_id:currentAuthUser.id,explorer_id:state.id,content});
  if(error)throw error;
  input.value='';toast('评论已发布。');
 }catch(e){toast('评论失败：'+(e.message||'请稍后重试'));return;}
 finally{neCommentBusy.delete(postId);input.disabled=false;if(button)button.disabled=false;}
 if(document.getElementById('neCommentInput-'+postId)===input){communitySelectCommentReply(postId,'','');await communityLoadComments(postId);}
}
async function communityToggleBuildingLike(buildingId){
  const existing=await neSupabase.from('community_building_likes').select('building_id').eq('building_id',buildingId).eq('user_id',currentAuthUser.id).maybeSingle();
  if(existing.error){toast(existing.error.message);return;}
  const res=existing.data?await neSupabase.from('community_building_likes').delete().eq('building_id',buildingId).eq('user_id',currentAuthUser.id)
    :await neSupabase.from('community_building_likes').insert({building_id:buildingId,user_id:currentAuthUser.id});
  if(res.error){toast('建筑点赞失败：'+res.error.message);return;}
  toast(existing.data?'已取消建筑点赞。':'已点赞建筑，作者获得5点影响力。');if(state.page==='rankings')communityEnhanceRankings();
}
async function communityToggleBuildingComments(buildingId){
  const root=document.getElementById('neBuildingComments-'+buildingId);if(!root)return;
  if(root.dataset.loaded==='yes'){root.classList.toggle('hidden');return;}
  root.dataset.loaded='yes';
  root.innerHTML='<div class="ne-community-comment-list" id="neBuildingCommentList-'+buildingId+'"></div><div class="ne-community-comment"><input id="neBuildingCommentInput-'+buildingId+'" class="ne-community-field" maxlength="1000" placeholder="评论这件作品…"><button class="btn" onclick="communityAddBuildingComment(\''+buildingId+'\')">发送</button></div>';
  const {data,error}=await neSupabase.from('community_building_comments').select('explorer_id,content,created_at').eq('building_id',buildingId).eq('status','published').order('created_at',{ascending:true}).limit(40);
  const list=document.getElementById('neBuildingCommentList-'+buildingId);
  if(error){list.textContent='评论暂时无法读取。';return;}
  const ids=[...new Set((data||[]).map(x=>x.explorer_id))];
  const ppl=ids.length?await neSupabase.from('community_member_directory').select('explorer_id,nickname').in('explorer_id',ids):{data:[]};
  const map=Object.fromEntries((ppl.data||[]).map(x=>[x.explorer_id,x.nickname]));
  list.innerHTML=(data||[]).map(x=>'<div class="ne-community-comment-item"><b>'+escapeHtml(map[x.explorer_id]||x.explorer_id)+'</b>'+escapeHtml(x.content)+'</div>').join('')||'<div class="ne-community-muted">暂无评论。</div>';
}
async function communityAddBuildingComment(buildingId){
  const input=document.getElementById('neBuildingCommentInput-'+buildingId);const content=input?.value.trim();if(!content)return;
  const {error}=await neSupabase.from('community_building_comments').insert({building_id:buildingId,user_id:currentAuthUser.id,explorer_id:state.id,content});
  if(error){toast('评论失败：'+error.message);return;}
  input.value='';const root=document.getElementById('neBuildingComments-'+buildingId);if(root){root.dataset.loaded='no';root.innerHTML='';}communityToggleBuildingComments(buildingId);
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
  if(!root)return;
  const uid=currentAuthUser.id;
  const valid=()=>root.isConnected&&currentAuthUser?.id===uid;
  communitySetBody('<div class="ne-community-empty">正在读取好友关系…</div>');
  try{
    const [fr,req]=await Promise.all([
      neSupabase.from('community_friendships').select('user_low,user_high').or('user_low.eq.'+uid+',user_high.eq.'+uid),
      neSupabase.from('community_friend_requests').select('id,sender_user_id,receiver_user_id,status,created_at').eq('receiver_user_id',uid).eq('status','pending').order('created_at',{ascending:false})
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
    communitySetBody('<div class="ne-community-stack"><section class="ne-community-panel"><h3>寻找探索者</h3><div class="ne-community-row"><input id="neFriendSearch" class="ne-community-field" placeholder="搜索昵称或探索者编号"><button class="btn" onclick="communitySearchPlayers()">搜索</button></div><div id="neFriendSearchResults"></div></section>'+
      '<section class="ne-community-panel"><div class="ne-friends-heading"><h3 id="neFriendCount"></h3>'+
      '<button type="button" id="neRequestsButton" aria-haspopup="dialog" title="好友申请">'+
      '<svg viewBox="0 0 24 24" stroke="currentColor" stroke-width="1.7" fill="none" stroke-linecap="round" aria-hidden="true"><circle cx="9" cy="7" r="4"/><path d="M2 21v-2a7 6 0 0 1 14 0v2M19 6v8m-4-4h8"/></svg>申请<span hidden></span></button></div>'+
      '<div id="neFriendsList"></div></section></div>');
    communityRefreshFriends();
    root.querySelector('#neRequestsButton').onclick=()=>communityShowRequests(people);
  }catch(e){if(valid())communitySetBody('<div class="ne-community-empty">好友列表读取失败：'+escapeHtml(e.message||'网络错误')+'</div>');}
}
function communityRefreshFriends(){
  const btn=document.getElementById('neRequestsButton');
  if(!btn)return;
  const n=neCommunity.requests.length,badge=btn.querySelector('span');
  btn.setAttribute('aria-label','好友申请，'+n+' 条待处理');
  badge.textContent=n>99?'99+':n;
  badge.hidden=!n;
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
      if(!dlg.open)return;
      refresh();
      message.textContent=accept?'已成为好友。':'已拒绝好友申请。';
      (list.querySelector('button[data-request]')||close).focus({preventScroll:true});
    }catch(error){message.textContent='操作失败：'+error.message;}
    finally{buttons.forEach(btn=>btn.disabled=false);}
  };
}
function communityRenderPerson(p,kind){
  return '<div class="ne-community-person">'+communityProfileAvatar(p)+'<div class="ne-community-person-main"><b>'+escapeHtml(p.nickname)+'</b><small>'+escapeHtml(p.explorer_id)+' · '+escapeHtml(p.faction_code||'')+'</small></div>'+
    (kind==='friend'?'<button onclick="communityOpenDm(\''+p.auth_user_id+'\')">私信</button><button onclick="communityCreateFriendChallenge(\''+p.auth_user_id+'\')">PK</button><button onclick="communityRemoveFriend(\''+p.auth_user_id+'\')">删除</button>':'<button onclick="communitySendFriendRequest(\''+p.auth_user_id+'\')">加好友</button>')+'</div>';
}
function communityRenderRequest(r,p){
  const id=escapeHtml(r.id);
  return '<div class="ne-community-person">'+(p?communityProfileAvatar(p):'')+'<div class="ne-community-person-main"><b>'+escapeHtml(p?.nickname||'探索者')+'</b><small>'+escapeHtml(p?.explorer_id||'档案暂不可用')+'</small></div>'+
    '<button type="button" data-request="'+id+'" data-accept="yes">同意</button><button type="button" data-request="'+id+'" data-accept="no">拒绝</button></div>';
}
async function communitySearchPlayers(){
  const q=document.getElementById('neFriendSearch')?.value.trim();if(!q)return;
  const root=document.getElementById('neFriendSearchResults');if(root)root.innerHTML='<div class="ne-community-muted">搜索中…</div>';
  const {data,error}=await neSupabase.from('community_member_directory').select('*').or('nickname.ilike.%'+q+'%,explorer_id.ilike.%'+q+'%').limit(20);
  if(error){if(root)root.textContent='搜索失败：'+error.message;return;}
  const rows=(data||[]).filter(x=>x.auth_user_id!==currentAuthUser.id);
  if(root)root.innerHTML=rows.map(p=>communityRenderPerson(p,'search')).join('')||'<div class="ne-community-muted">没有找到匹配的探索者。</div>';
}
async function communitySendFriendRequest(userId){
  const {error}=await neSupabase.from('community_friend_requests').insert({sender_user_id:currentAuthUser.id,receiver_user_id:userId,status:'pending'});
  if(error){toast(error.code==='23505'?'好友申请已经发送。':'发送失败：'+error.message);return;}
  toast('好友申请已发送。');communityLoadFriends();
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
  neCommunity.activeThread=q.data.id;neCommunity.tab='messages';render('community');
}
async function communityLoadThreads(){
  communitySetBody('<div class="ne-community-empty">正在读取私信…</div>');
  const uid=currentAuthUser.id;
  const {data,error}=await neSupabase.from('community_dm_threads').select('id,user_low,user_high,created_at').or('user_low.eq.'+uid+',user_high.eq.'+uid).order('created_at',{ascending:false});
  if(error){communitySetBody('<div class="ne-community-empty">私信读取失败：'+escapeHtml(error.message)+'</div>');return;}
  const threads=data||[];const ids=threads.map(t=>t.user_low===uid?t.user_high:t.user_low);
  const dir=ids.length?await neSupabase.from('community_member_directory').select('auth_user_id,nickname,explorer_id,avatar_path').in('auth_user_id',ids):{data:[],error:null};
  const people=Object.fromEntries((dir.data||[]).map(x=>[x.auth_user_id,x]));
  neCommunity.threads=threads;neCommunity.threadPeople=people;
  if(!threads.some(t=>t.id===neCommunity.activeThread))neCommunity.activeThread=threads[0]?.id||null;
  if(state.page!=='community'||neCommunity.tab!=='messages')return;
  communityRenderThreads(people);communityRefreshInviteCards();communityPollFriendPk();
  if(neCommunity.activeThread)communityLoadMessages(neCommunity.activeThread);
}
function communityRenderThreads(people){
  const uid=currentAuthUser.id;
  const current=neCommunity.threads.find(t=>t.id===neCommunity.activeThread);
  const other=current?(current.user_low===uid?current.user_high:current.user_low):null;
  const partner=people[other];
  const chatHeader=partner?'<div class="ne-chat-profile">'+communityProfileAvatar(partner)+'<b>'+escapeHtml(partner.nickname||'探索者')+'</b><button type="button" class="btn secondary" data-user="'+escapeHtml(other)+'" onclick="communityCreateFriendChallenge(this.dataset.user)">发起 PK</button></div>':'';
  const list=neCommunity.threads.map(t=>{
    const other=t.user_low===uid?t.user_high:t.user_low;const p=people[other]||{};
    return '<button class="ne-community-thread '+(t.id===neCommunity.activeThread?'active':'')+'" onclick="communitySelectThread(\''+t.id+'\')">'+escapeHtml(p.nickname||'探索者')+'<br><small>'+escapeHtml(p.explorer_id||'')+'</small></button>';
  }).join('');
  communitySetBody('<div class="ne-community-chat"><div class="ne-community-threadlist"><div class="ne-community-muted" style="padding:6px">好友私信</div>'+list+'<div class="ne-community-muted" style="padding:8px 4px">私信仅对会话双方可见。屏蔽后无法继续互发消息。</div></div><div class="ne-community-chatbody">'+chatHeader+'<div id="neDmInvites" class="ne-dm-invites"></div><div id="neCommunityMessages" class="ne-community-messages"><div class="ne-community-muted">选择一个会话。</div></div><div class="ne-community-chat-compose"><input id="neDmInput" class="ne-community-field" maxlength="2000" placeholder="发送一条消息…"><button class="btn" onclick="communitySendDm()">发送</button></div></div></div>');
}
function communitySelectThread(id){
  neCommunity.activeThread=id;communityLoadThreads();
}
async function communityLoadMessages(threadId){
  if(neCommunity.dmChannel){neSupabase.removeChannel(neCommunity.dmChannel);neCommunity.dmChannel=null;}
  const {data,error}=await neSupabase.from('community_dm_messages').select('id,sender_user_id,content,created_at').eq('thread_id',threadId).order('created_at',{ascending:true}).limit(100);
  const root=document.getElementById('neCommunityMessages');if(!root||state.page!=='community'||neCommunity.tab!=='messages'||neCommunity.activeThread!==threadId)return;
  if(error){root.textContent='消息读取失败：'+error.message;return;}
  root.innerHTML=(data||[]).map(m=>'<div class="ne-community-bubble '+(m.sender_user_id===currentAuthUser.id?'mine':'')+'">'+escapeHtml(m.content)+'<div class="ne-community-meta">'+escapeHtml(communityTime(m.created_at))+'</div></div>').join('')||'<div class="ne-community-muted">会话已建立，发送第一条消息吧。</div>';
  root.scrollTop=root.scrollHeight;
  neCommunity.dmChannel=neSupabase.channel('ne-dm-'+threadId).on('postgres_changes',{event:'INSERT',schema:'public',table:'community_dm_messages',filter:'thread_id=eq.'+threadId},function(){if(state.page==='community'&&neCommunity.tab==='messages')communityLoadMessages(threadId);}).subscribe();
}
async function communitySendDm(){
  const input=document.getElementById('neDmInput');const content=input?.value.trim();if(!content||!neCommunity.activeThread)return;
  const {error}=await neSupabase.from('community_dm_messages').insert({thread_id:neCommunity.activeThread,sender_user_id:currentAuthUser.id,content});
  if(error){toast('消息发送失败：'+error.message);return;}
  input.value='';communityLoadMessages(neCommunity.activeThread);
}
async function communityLoadArena(){
  communitySetBody('<div class="ne-community-empty">正在连接文明竞技场…</div>');
  const uid=currentAuthUser.id;
  const {data,error}=await neSupabase.from('pk_matches').select('id,challenger_user_id,opponent_user_id,challenge_type,status,max_vocab_level,created_at').or('challenger_user_id.eq.'+uid+',opponent_user_id.eq.'+uid).in('status',['open','in_progress']).order('created_at',{ascending:false}).limit(30);
  if(error){communitySetBody('<div class="ne-community-empty">竞技场暂时无法读取：'+escapeHtml(error.message)+'</div>');return;}
  neCommunity.arenaMatches=data||[];
  const open=neCommunity.arenaMatches.filter(m=>m.status==='open'&&m.challenger_user_id!==uid);
  const own=neCommunity.arenaMatches.filter(m=>m.challenger_user_id===uid&&m.status==='open');
  const active=neCommunity.arenaMatches.filter(m=>m.status==='in_progress');
  const dirIds=[...new Set(neCommunity.arenaMatches.flatMap(m=>[m.challenger_user_id,m.opponent_user_id]).filter(Boolean))];
  const dir=dirIds.length?await neSupabase.from('community_member_directory').select('auth_user_id,nickname,explorer_id').in('auth_user_id',dirIds):{data:[]};
  const people=Object.fromEntries((dir.data||[]).map(x=>[x.auth_user_id,x]));
  const aiRes=await neSupabase.from('ai_players').select('code,display_name,vocabulary_level').eq('is_official',true).eq('is_active',true).order('vocabulary_level');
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
  neCommunity.tab='arena';communityRenderPk();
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
  if(neBroadcastSession.active)neStopTicker();
  const pk=neCommunity.pk;if(!pk)return;
  const q=pk.questions[pk.index];
  if(pk.result){communitySetBody(communityRenderPkResult(pk.result,pk.type));return;}
  if(pk.waiting){communitySetBody('<section class="ne-community-result"><div class="ne-community-kicker">ANSWER SUBMITTED</div><h3>你的答卷已提交。</h3><p class="ne-community-muted">正在等待对手完成比赛。双方成绩将由服务器统一结算。</p><button class="btn" onclick="communityLoadArena()">返回竞技场</button></section>');return;}
  if(!q){communityFinishPk();return;}
  const opts=(q.options||[]).map((o,i)=>'<button class="ne-community-option" onclick="communityAnswerPk('+i+')">'+String.fromCharCode(65+i)+'. '+escapeHtml(o)+'</button>').join('');
  communitySetBody('<div class="ne-community-row" style="justify-content:space-between"><span class="ne-community-pill">'+(pk.type==='ai'?'VS '+escapeHtml(pk.aiName):'DUEL MATCH')+'</span><span class="ne-community-pill">难度上限 '+Number(pk.level).toLocaleString()+'</span><span class="ne-community-pill">第 '+(pk.index+1)+' / 20 题</span><span class="ne-community-pill" id="nePkTimer">'+neCommunity.secondsLeft+'s</span></div><section class="ne-community-pkquestion"><div class="ne-community-kicker">'+(q.question_type==='reading'?'READING IN CONTEXT · 阅读语境':'WORD MEANING · 词义识别')+'</div><div class="ne-community-muted">'+(q.question_type==='reading'?'选择最适合填入句子空格的英文单词。':'选择这个英文单词最恰当的中文意思。')+'</div><div class="ne-community-pkprompt">'+escapeHtml(q.prompt)+'</div><div id="nePkOptions">'+opts+'</div></section><div class="ne-community-muted" style="text-align:center">每题只能提交一次。答案由服务器核验，比赛结束后统一公布成绩。</div>');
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
      communitySetBody('<section class="ne-community-result"><div class="ne-community-kicker">WAITING FOR OPPONENT</div><h3>你的答卷已提交。</h3><p class="ne-community-muted">对手尚未完成答题，比赛结束后会自动显示最终成绩。</p></section>');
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
  const title=tie?'平局':humanWon?'挑战成功':'对手胜出';
  const opponent=type==='ai'?escapeHtml(result.opponent||'NEW EARTH AI'):'对战探索者';
  return '<section class="ne-community-result"><div class="ne-community-kicker">OFFICIAL MATCH RESULT</div><h3>'+title+'</h3><div class="ne-community-muted">对手：'+opponent+' · 最高难度：'+Number(result.max_vocab_level||0).toLocaleString()+'词级</div><div class="grid three" style="margin-top:16px"><div><div class="metric">'+(myCorrect||0)+'</div><div class="metric-label">你的正确题数</div></div><div><div class="metric">'+(otherCorrect||0)+'</div><div class="metric-label">对手正确题数</div></div><div><div class="metric">'+(result.nec_reward||0)+'</div><div class="metric-label">NEC 奖励</div></div></div><div class="divider"></div><div class="ne-community-muted">你的积分：'+(myScore||0)+' · 对手积分：'+(otherScore||0)+'<br>你的用时：'+Math.round((myElapsed||0)/1000)+' 秒 · 对手用时：'+Math.round((otherElapsed||0)/1000)+' 秒<br>NEC 奖励只发给胜者，失败者不扣币。</div><button class="btn" style="margin-top:14px" onclick="communityLoadArena()">返回竞技场</button></section>';
}

pages.community=communityPage;
const neOriginalRender=render;
render=function(page){
  if(page!=='community')communityCleanup();
  const result=neOriginalRender(page);
  if(page==='rankings')setTimeout(communityEnhanceRankings,0);
  setTimeout(communityPollFriendPk,0);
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
    const old=card.querySelector('.ne-building-community-actions');if(old)old.remove();
    const box=document.createElement('div');box.className='ne-building-community-actions ne-community-actions';box.style.gridColumn='1/-1';
    box.innerHTML='<button class="'+(mine.has(id)?'active':'')+'" onclick="event.stopPropagation();communityToggleBuildingLike(\''+id+'\')">♡ '+(counts[id]||0)+' 点赞</button><button onclick="event.stopPropagation();communityToggleBuildingComments(\''+id+'\')">评论 '+(commentCounts[id]||0)+'</button><div id="neBuildingComments-'+id+'" style="grid-column:1/-1"></div>';
    box.addEventListener('click',function(e){e.stopPropagation();});
    card.appendChild(box);
  });
}

/* Player public pages and participant-only PK invitations. */
function communityProfileAvatar(p){
 const nick=String(p.nickname||'NE'), id=String(p.explorer_id||'');
 const raw=avatarImageUrl(String(p.avatar_path||''));
 const url=raw?safeHttpsUrl(raw):'';
 const body=url?'<img src="'+escapeHtml(url)+'" alt="" loading="lazy" referrerpolicy="no-referrer">':escapeHtml(nick.slice(0,2));
 return '<button type="button" class="ne-profile-avatar" data-explorer="'+escapeHtml(id)+'" aria-label="查看 '+escapeHtml(nick)+' 的主页" title="查看玩家主页" onclick="event.stopPropagation();communityOpenPlayerProfile(this.dataset.explorer)" onkeydown="event.stopPropagation()">'+body+'</button>';
}
let neProfileData=null,neProfileBack='rankings',neProfileGeneration=0;
function communityPublicProfilePage(){
 const p=neProfileData;
 if(!p)return '<section class="ne-community-panel"><button class="btn secondary" onclick="communityLeavePlayerProfile()">← 返回</button><h2>正在读取探索者主页…</h2></section>';
 if(p.error)return '<section class="ne-community-panel"><button class="btn secondary" onclick="communityLeavePlayerProfile()">← 返回</button><h2>档案暂不可用</h2><p>'+escapeHtml(p.error)+'</p></section>';
 const n=v=>Number(v||0).toLocaleString();
 const items=(arr,fn)=>arr?.length?arr.map(fn).join(''):'<p class="ne-community-muted">暂无公开记录。</p>';
 const actions=p.is_self?'':p.is_friend?'<button class="btn" data-user="'+escapeHtml(p.user_id)+'" onclick="communityOpenDm(this.dataset.user)">私信</button><button class="btn secondary" data-user="'+escapeHtml(p.user_id)+'" onclick="communityCreateFriendChallenge(this.dataset.user)">发起 PK</button>':'<button class="btn" data-user="'+escapeHtml(p.user_id)+'" onclick="communitySendProfileFriend(this.dataset.user)">加好友</button>';
 return '<div class="ne-public-profile"><button class="btn secondary" onclick="communityLeavePlayerProfile()">← 返回上一页</button><section class="ne-profile-hero"><div class="ne-community-kicker">EXPLORER DOSSIER / 玩家主页</div><div class="ne-profile-identity">'+communityProfileAvatar(p)+'<div><h2>'+escapeHtml(p.nickname)+'</h2><p>'+escapeHtml(p.explorer_id)+' · '+escapeHtml(p.faction_code||'')+'</p></div></div><div class="ne-community-row">'+actions+(!p.is_self?'<button class="btn secondary" data-user="'+escapeHtml(p.user_id)+'" onclick="communityBlockUser(this.dataset.user)">屏蔽</button>':'')+'</div></section><div class="grid three ne-profile-metrics"><div class="panel"><div class="eyebrow">词汇估算</div><div class="metric">'+(p.assessment_completed?n(p.vocabulary_estimate):'未测评')+'</div></div><div class="panel"><div class="eyebrow">个人造物影响力</div><div class="metric">'+n(p.creation_influence)+'</div></div><div class="panel"><div class="eyebrow">世界遗产影响力</div><div class="metric">'+n(p.heritage_influence)+'</div></div></div><div class="grid two"><section class="ne-community-panel"><h3>个人造物</h3>'+items(p.creations,x=>'<div class="leader"><div><strong>'+escapeHtml(x.name)+'</strong><small>'+escapeHtml(x.style||'')+' · '+n(x.level)+'级</small></div><span class="score">'+n(x.influence_points)+'</span></div>')+'</section><section class="ne-community-panel"><h3>已重建世界遗产</h3>'+items(p.heritage,x=>'<div class="leader"><div><strong>'+escapeHtml(x.name_zh||x.name_en)+'</strong></div><span class="score">'+n(x.game_influence)+'</span></div>')+'</section></div></div>';
}
pages.playerPublic=communityPublicProfilePage;
async function communityOpenPlayerProfile(explorerId){
 if(!communityRequireAuth()||!explorerId)return;
 if(state.page!=='playerPublic')neProfileBack=state.page;
 const generation=++neProfileGeneration;neProfileData=null;
 render('playerPublic');
 try{
  const {data,error}=await neSupabase.rpc('get_community_player_profile',{p_explorer_id:explorerId});
  if(error)throw error;
  if(generation!==neProfileGeneration||state.page!=='playerPublic')return;
  neProfileData=data;
 }catch(e){if(generation!==neProfileGeneration||state.page!=='playerPublic')return;neProfileData={error:e.message||'连接失败'};}
 const main=document.getElementById('main');if(main&&state.page==='playerPublic')main.innerHTML=communityPublicProfilePage();
}
function communityLeavePlayerProfile(){++neProfileGeneration;render(pages[neProfileBack]?neProfileBack:'rankings')}
async function communitySendProfileFriend(uid){
 const {error}=await neSupabase.from('community_friend_requests').insert({sender_user_id:currentAuthUser.id,receiver_user_id:uid,status:'pending'});
 toast(error?(error.code==='23505'?'好友申请已经发送。':'申请未发送。'):'好友申请已发送。');
}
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
  neInviteState.rows=Array.isArray(data)?data:[];communityRefreshInviteCards();communityMaybeShowInvite();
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
  neCommunity.tab='arena';render('community');
  communitySetPkState(id,'human',data.max_vocab_level,data.questions,data.answered_count||0,data.started_at,data.ai_name);
 }catch(e){toast('邀请操作未完成：'+(e.message||'请稍后重试'));}
 finally{neCommunity.inviteJoining=false;neInviteState.acting=false;communityPollFriendPk();}
}
document.addEventListener('visibilitychange',()=>{if(document.visibilityState==='visible')communityPollFriendPk();});
setInterval(communityPollFriendPk,15000);

/* Broadcast presentation: authentic stored events, never generated client-side. */
function neBroadcastSpec(e){
 const t=Number(e.threshold_value||e.metadata?.vocabulary_estimate||0);
 switch(e.event_type){
  case 'world_first_vocabulary':return {tone:'stargold',scope:'全球 · 历史成就',icon:'✦',priority:100};
  case 'leader_changed':return {tone:'champagne',scope:'全球 · 榜首易主',icon:'♛',priority:85};
  case 'heritage_approved':return {tone:'emerald',scope:'全球 · 遗产收录',icon:'◈',priority:80};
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
 if(!ids.length)return {};
 try{
  const {data,error}=await neSupabase.from('community_member_directory').select('explorer_id,nickname').in('explorer_id',ids);
  if(error)throw error;
  return Object.fromEntries((data||[]).map(x=>[x.explorer_id,x.nickname]));
 }catch(e){return {};}
}
function neBroadcastMessage(e,names={}){
 const nick=names[e.related_explorer_id],who=nick?'探索者「'+nick+'」':null;
 const threshold=Number(e.threshold_value||e.metadata?.vocabulary_estimate||0);
 if(e.event_type==='vocabulary_milestone'&&who&&threshold>0)return who+'的测评词汇量首次达到 '+threshold.toLocaleString()+' 词。'+(threshold===10000?'迈入万词时代。':threshold===15000?'知识边界正在扩展。':threshold===20000?'文明记忆迎来新的里程碑。':'');
 if(e.event_type==='heritage_approved'&&who){
  const site=String(e.title||'').replace(/^文明遗址档案重建完成[：:]/,'').trim();
  if(site)return who+'成功收录世界遗产「'+site+'」，成为其全球唯一注册者。';
 }
 if(e.event_type==='leader_changed'&&who)return who+'登顶全球个人影响力排行榜。';
 if(e.event_type==='building_approved'&&who&&e.metadata?.building_name)return who+'完成个人造物「'+e.metadata.building_name+'」的建造。';
 return e.body||'';
}
function neBroadcastCard(e,names={}){
 const spec=neBroadcastSpec(e),active=new Date(e.ends_at)>new Date();
 return '<article class="ne-broadcast ne-broadcast-'+spec.tone+'"><div class="ne-broadcast-kicker"><span aria-hidden="true">'+spec.icon+'</span>'+escapeHtml(spec.scope)+'</div><div class="ne-broadcast-title">'+escapeHtml(e.title||'文明成就')+'</div><div class="ne-broadcast-body">'+escapeHtml(neBroadcastMessage(e,names))+'</div><small>'+escapeHtml(active?'播报进行中':'成就记录')+' · '+escapeHtml(communityTime(e.created_at))+'</small></article>';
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
  root.innerHTML='<strong></strong><div class="ne-ticker-track"><span></span></div>';
  root.querySelector('strong').textContent=spec.icon+' '+spec.scope.split(' · ').pop();
  const line=root.querySelector('span');
  line.textContent=e.message;
  bar.classList.add('ne-on-air');
  bar.appendChild(root);
  const done=()=>{
    if(s.active!==e)return;
    neStopTicker(true);
    nePlayTicker();
  };
  if(matchMedia('(prefers-reduced-motion: reduce)').matches){
    // Show short static phrases in sequence instead of scrolling.
    const remaining=Array.from(e.message);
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
      s.timer=setTimeout(next,Math.max(3000,Math.min(6500,line.textContent.length*200)));
    };
    next();
  }else{
    const duration=Math.max(7000,Math.min(24000,line.offsetWidth/78*1000));
    line.style.animationDuration=duration+'ms';
    line.addEventListener('animationend',done,{once:true});
    s.timer=setTimeout(done,duration+300);
  }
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
  s.nextPoll=Date.now()+30000;
  try{
    const {data,error}=await neSupabase.from('world_events').select('id,event_type,title,body,related_explorer_id,threshold_value,metadata,started_at,ends_at,created_at').gt('ends_at',new Date().toISOString()).in('event_type',['world_first_vocabulary','leader_changed','heritage_approved','vocabulary_milestone','influence_milestone']).order('created_at',{ascending:false}).limit(30);
    if(error)throw error;
    if(currentAuthUser?.id!==uid)return;
    const rows=(data||[]).filter(e=>!s.seen.has(e.id)&&neBroadcastSpec(e).priority>0&&(!e.started_at||Date.parse(e.started_at)<=Date.now()));
    const names=await neBroadcastNames(rows);
    if(currentAuthUser?.id!==uid||s.uid!==uid)return;
    s.queue=rows.filter(e=>e.id!==s.active?.id&&!s.seen.has(e.id))
      .sort((a,b)=>neBroadcastSpec(b).priority-neBroadcastSpec(a).priority)
      .map(e=>({...e,message:neBroadcastMessage(e,names)||e.title||'文明成就'}));
    nePlayTicker();
  }catch(e){console.warn('Global broadcast unavailable',e);}
  finally{s.busy=false;}
}
document.addEventListener('visibilitychange',nePollGlobalBroadcast);
setInterval(nePollGlobalBroadcast,30000);
