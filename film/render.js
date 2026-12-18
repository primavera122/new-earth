window.makeFilm=canvas=>{
 const c=canvas.getContext('2d',{alpha:false}),{sin,cos,PI,abs,sqrt,max,min,pow}=Math,T=2*PI;
 const clamp=x=>max(0,min(1,x)),ease=x=>clamp(x)**2*(3-2*clamp(x)),rand=n=>abs(sin(n*316.737)*6473.453)%1;
 const gold='#e5bd76',blue='#72d9ff',ice='#dce5eb',aqua='#8bfff1';
 let W,H,U,X,Y,t,m,p,I,D,imgs={},current=-1,fail;
 const sets=[['earth.jpg','night.png','cloud.png'],['exile.webp'],['camp.webp'],[],['pen.webp','earth.jpg','night.png','cloud.png'],['hall.webp'],['earth.jpg','night.png','cloud.png'],['arrival.webp','hall.webp','a.webp','earth.jpg','night.png','cloud.png']];
 function warm(i){for(let n of sets[i])if(!imgs[n]){
   let a=imgs[n]=new Image();a.onload=()=>{if(n==='earth.jpg')planetCache=null};
   a.onerror=()=>{delete imgs[n];if(sets[current]?.includes(n))fail()};a.src='./film/'+n;
 }}
 function load(i,f){current=i;fail=f;for(let n in imgs)if(!sets[i].includes(n))delete imgs[n];planetCache=null;warm(i)}
 function layer(alpha,fn){if(alpha<=0)return;c.save();c.globalAlpha*=clamp(alpha);fn();c.restore()}
 function rect(x,y,w,h,color){c.fillStyle=color;c.fillRect(x,y,w,h)}
 function glow(x,y,r,col,a=1){
  if(r<.1||a<=0)return;
  const g=c.createRadialGradient(x,y,0,x,y,r);g.addColorStop(0,col);g.addColorStop(1,col+'00');
  layer(a,()=>rect(x-r,y-r,2*r,2*r,g))
 }
 function line(x,y,u,v,col,w=1){c.beginPath();c.moveTo(x,y);c.lineTo(u,v);c.strokeStyle=col;c.lineWidth=w;c.stroke()}
 function label(s,x,y,size,color=ice,font='monospace'){c.fillStyle=color;c.font=size+'px '+font;c.textAlign='center';c.fillText(s,x,y)}
 function ring(x,y,r,col,w=1,h=r,a=T){c.beginPath();c.ellipse(x,y,r,h,0,0,a);c.strokeStyle=col;c.lineWidth=w;c.stroke()}
 function ember(x,y,r=1,col=gold){
  c.save();c.globalCompositeOperation='lighter';glow(x,y,r*50,col,.18);glow(x,y,r*13,col,.6);glow(x,y,4*r,'#fff9e2');line(x-r*22,y,x+r*22,y,col+'55');c.restore()
 }
 function dust(n,color,speed=1){
  c.fillStyle=color;
  for(let j=1;j<=n;j++){
   const k=rand(j+6),x=((rand(j)+m*.012*speed*(.25+k))%1)*W,y=((rand(j+13)+m*.008*k)%1)*H;
   layer(.48+.4*sin(j+m),()=>c.fillRect(x,y,(.4+k*1.6)*max(1,speed*.18),.4+k*1.2))
  }
 }
 function plate(n,w,cy,fy=.5,cx=.5){
  const a=imgs[n];if(!a?.naturalWidth)return;
  const h=w*a.height/a.width;c.drawImage(a,X-w*cx,cy-h*fy,w,h)
 }
 // Texture a rotating sphere in camera space, including its nightside and atmospheric limb.
 let planetCache=null;
 const temp=document.createElement('canvas'),g=temp.getContext('2d',{willReadFrequently:true});
 function planet(x,y,r,fire=0,light=1,rock=false){
  if(!planetCache&&['earth.jpg','night.png','cloud.png'].every(n=>imgs[n]?.naturalWidth)){
   temp.width=1024;temp.height=512;
   planetCache=['earth.jpg','night.png','cloud.png'].map(n=>{g.clearRect(0,0,1024,512);g.drawImage(imgs[n],0,0,1024,512);return g.getImageData(0,0,1024,512).data})
  }
  if(!planetCache){glow(x,y,r*1.08,blue,.23);return}
  const [day,night,cloud]=planetCache,N=min(innerWidth<650?320:600,Math.ceil(r*2)),S=N/2;
  if(temp.width!==N){temp.width=temp.height=N}
  const frame=g.createImageData(N,N),b=frame.data,spin=320+Math.floor(t*4);
  for(let j=0;j<N;j++){
   let v=j/S-1,row=1024*Math.floor(255+162*Math.asin(v)),edge=sqrt(1-v*v);
   for(let i=Math.ceil(S*(1-edge));i<S*(1+edge);i++){
    let u=i/S-1,z=sqrt(max(0,1-v*v-u*u)),k=(j*N+i)*4,l=(row+((spin+Math.floor(Math.atan2(u,z)*163))&1023))*4;
    let rim=(1-z)**3,sh=clamp((-v*.82-u*.45+z*.3)*light),city=night[l]*clamp(1-sh*3)*max(0,light),q=cloud[l]*cloud[l+3]*.00096;
    let d=sqrt((u+.42)**2+(v+.48)**2+(z-.77)**2),burn=fire?clamp((fire-d)*6):0,wave=fire?clamp(1-abs(d-fire)*48):0;
    let noise=day[l]+cloud[l]*cloud[l+3]*.0018;
    if(rock){burn=1;noise=abs(noise-117)<6?210:noise*.15;rim*=.3}
    for(let o=0;o<3;o++){
     let base=(day[l+o]+q)*(.035+sh*.94)+city*[1,.68,.31][o]+rim*[65,163,245][o];
     b[k+o]=base*(1-burn)+burn*(noise*[1.65,.43,.09][o]+rim*80)+wave*[255,191,104][o]
    }
    b[k+3]=255
   }
  }
  g.putImageData(frame,0,0);glow(x,y,r*1.16,fire?'#f06438':blue,.47);c.drawImage(temp,x-r,y-r,2*r,2*r)
 }
 function impact(s){
  const f=t-s.impact,b=ease((t-2)/6),close=ease((t-10)/3)*(1-ease(f/4)),r=U*(.4+close*.37)+H*2.8*(1-b),y=Y+r*(1-b)*1.12+close*.15*H;
  layer(ease((t-1.6)/2),()=>{
    dust(550,'#a1cfff',.04);
    planet(X,y,r,max(0,f*.49),1-.91*ease((t-7)/8));
    let rr=U*(.18+ease((t-8)/7)*.15),x=X-.42*r-(1-ease((t-7)/(s.impact-7)))*W*.89;
    if(t>7&&f<.25)planet(x,y-r*.56,rr,0,1,true);
    if(f>0){
     let a=X-r*.42,b=y-r*.48;
     for(let j=1;j<360;j++){let v=rand(j)*r*sqrt(f)*1.35;rect(a+cos(j)*v,b+sin(j)*v,2+rand(j)*4,1.8,gold)}
     glow(a,b,U*.7,'#ff8135',1-f*.2);layer(1-f*2.3,()=>rect(0,0,W,H,'#fff9eb'));
     ember(a+r*f*.13,b-r*.15*sin(f),1+f)
    }
  })
 }
 // Perspective mesh projection and depth sorted polygon rasterization
 let faces=[],yaw,pitch,scale,ox,oy,perspective;
 function camera(x,y,s,a,b,lens=.08){faces=[];yaw=a;pitch=b;scale=s;ox=x;oy=y;perspective=lens}
 function project([x,y,z]){
  let u=x*cos(yaw)-z*sin(yaw),v=z*cos(yaw)+x*sin(yaw),d=v*cos(pitch)+y*sin(pitch),k=scale/(1-d*perspective);
  return [ox+u*k,oy+(v*sin(pitch)-y*cos(pitch))*k,d]
 }
 function face(vertices,fill,stroke){
  const pts=vertices.map(project);
  faces.push([pts.reduce((a,b)=>a+b[2],0)/pts.length,pts,fill,stroke])
 }
 function paint(){
  faces.sort((a,b)=>a[0]-b[0]);
  for(let [,pts,fill,stroke] of faces){
    c.beginPath();for(let [x,y] of pts)c.lineTo(x,y);c.closePath();
    if(fill){c.fillStyle=fill;c.fill()}if(stroke){c.lineWidth=.68;c.strokeStyle=stroke;c.stroke()}
  }
 }
 function block(x,y,z,w,h,d,color,edge){
  let base=[[x-w/2,y,z-d/2],[x+w/2,y,z-d/2],[x+w/2,y,z+d/2],[x-w/2,y,z+d/2]],top=base.map(([a,b,c])=>[a,b+h,c]);
  for(let j=0;j<4;j++){let k=(j+1)%4;face([base[j],base[k],top[k],top[j]],color[j%2],edge)}
  face(top,color[2],edge)
 }
 const bronze=['#a37b49','#50371f','#deb875'],steel=['#234258','#122030','#6496a5'];
 function pyramid(x,y,z,w,h,detail=25,flat=0){
  for(let j=0;j<detail;j++){
   const r=w*(1-j/detail),a=y+h*j/detail;
   block(x,a,z,r,h/detail,r,flat?['#735735','#3a2b17','#876435']:['#ae8753','#60422b','#d5ac71'],flat?gold+'aa':'#f6d78e4d')
   if(detail===48&&!flat){
    for(let k=0;k<12;k++){
     const x0=r*((k+.14*(j%2))/12-.5),x1=x0+r*.078;
     face([[x0,a,r/2+.002],[x1,a,r/2+.002],[x1,a+h/detail,r/2+.002],[x0,a+h/detail,r/2+.002]],rand(j*12+k)>.54?'#36150033':'#ffce821f','#42241555')
    }
   }
  }
 }
 function relic(id,a,cy=Y,s=U*.25){
  camera(X,cy+s*.58,s,a,.27);
  if(id===1){pyramid(0,0,0,1.72,1.44);pyramid(-1.3,0,-.8,.85,.67);pyramid(1.2,0,-.72,.69,.5)}
  if(id===0)for(let j=-22;j<=22;j++){
   let y=.15*sin(j*.28),z=sin(j*.22)*.61;
   block(j*.085,y,z,.135,.32,.28,bronze,gold+'66');
   block(j*.085,y+.32,z+.12,.052,.08,.04,bronze);
   if(j%11===0)block(j*.085,y,z,.35,.61,.41,bronze,gold)
  }
  if(id===2)for(let j=0;j<44;j++){
   let x=1.34*cos(j*T/44),z=sin(j*T/44);
   for(let k=0;k<(z>.1?2:4);k++){block(x,k*.29,z,.104,.28,.105,bronze);block(x,k*.29+.22,z,.215,.081,.19,bronze)}
  }
  if(id===3||id===4){
   block(0,0,0,2.4,.15,1.4,bronze);
   for(let j=-2;j<=2;j++){
    let h=j===0?1.38:.97,x=j*.53;
    block(x,.15,0,.39,h*.64,.61,bronze);
    for(let k=0;k<15;k++){let r=(id===3?sqrt(1-(k/15)**2):1-k/16)*(j===0?.73:.41);block(x,h*.64+.15+k*.029,0,r,.032,r,bronze)}
    block(x,h*.64+.58,0,.035,.16,.035,bronze)
   }
  }
  if(id===5){
   for(let i=0;i<4;i++)block(0,i*.05,0,2.5-i*.1,.05,1.6-i*.1,bronze);
   for(let j=-4;j<=4;j++)for(let z of [-.54,.54])block(j*.25,.2,z,.135,.87,.135,bronze,gold+'80');
   block(0,1.07,0,2.31,.16,1.45,bronze);pyramid(0,1.23,0,2.18,.27,12)
  }
  if(id===6)for(let j=0;j<13;j++){block(-.04*j,j*.075,0,2.8-j*.17,.08,1.57-j*.08,bronze,gold+'66');if(j%3===0)block(.8-j*.106,j*.075,.32,.28,.24,.31,bronze)}
  paint()
 }

function exile(){
  const w=max(W,H*1.35)*(1+.39*(1-ease(t/11)));
  plate('exile.webp',w,Y,.51+.18*(1-ease(t/7)));
  for(let j=0;j<20;j++){
   let f=(m*.18+j*.173)%1;
   glow(X-w*.255+f*w*.12,Y+H*.09-f*H*.24,w*.065,'#fce5cc',.15*(1-f))
  }
  layer(.38*(ease((t-12)/2)-ease((t-19)/2)),()=>{
    c.globalCompositeOperation='lighter';relic(0,.15,H*.54,U*.18);relic(1,.33,H*.49,U*.17)
  });
  dust(1100,'#ffdea6',13);glow(X,Y,U,ease((t-24)/2)>.1?blue:'#b78961',.16)
 }
 function coin(x,y,r,a){
  c.save();c.translate(x,y);c.scale(.075+.925*abs(cos(a)),1);
  let g=c.createLinearGradient(-r,-r,r,r);
  ['#68442b','#efc981','#fff3c6','#96703a','#ffdf98'].forEach((col,i)=>g.addColorStop(i/4,col));
  for(let j=9;j>=0;j--){c.beginPath();c.arc(-j,0,r,0,T);c.fillStyle=j?'#694321':g;c.fill()}
  for(let k=0;k<60;k++){let a=k*T/60;line(r*.84*cos(a),r*.84*sin(a),r*.96*cos(a),r*.96*sin(a),'#735026',1.3)}
  ring(0,0,r*.78,'#624624',2);label('NEC',0,r*.12,r*.44,'#52321b','serif');c.restore()
 }
 const words=['EARTH','MEMORY','SURVIVAL','RESILIENCE','CIVILIZATION','PERSEVERANCE','TRANSCENDENCE','HERITAGE','KNOWLEDGE'];
 function language(){
  const width=max(W,min(H*1.35,W*1.65)),w=width*.526,h=width*.196,y=H<W?width*.032:Y-h*.85;
  const top=H<W?0:Y-width*.32;
  plate('camp.webp',width,Y,H<W?.475:.32);
  const mid=Y-width*(H<W?.34:.185),b=ease(t/4);
  layer(.9*(1-b),()=>rect(0,0,W,H,'#020408'));
  layer(b,()=>{
    const sy=mid+h*(.5-b);
    line(X-w*.5,sy,X+w*.5,sy,blue,2);glow(X,sy,w*.54,blue,.29);
    for(let j=0;j<20;j++)label(words[(j+Math.floor(t*4))%9]+'  /  '+Math.floor(55343*rand(j))+'  '+words[j%9],X,mid+(j-9)*h/21,h/23,'#72d9ff33');
    layer(ease((t-3)/2)-ease((t-10)/2),()=>{
     label('NEW EARTH',X,mid,w*.11,ice,'Arial');label('CIVILIZATION RESTORATION PROTOCOL',X,mid+h*.21,w*.022,blue)
    });
  });
  layer(ease((t-9)/3),()=>{for(let j=0;j<55;j++){
    let f=(m*.18+rand(j))%1;if(f>.79)continue;label(words[j%9],X+w*.65*cos(j*32+m*.23)*(1-f),Y+H*.47*sin(j)*(1-f),9+f*10,blue+'88')
  }});
  layer(ease((t-13)/3),()=>{glow(X,Y,w*.47,'#082239');coin(X,Y-U*.045,U*.19,t*1.67)})
 }
 function build(){
  let storm=ease((t-10)/3)-ease((t-17)/3),rise=ease((t-1)/7);
  glow(X,Y,H,'#78614c',.48);glow(X,Y,H*.74,aqua,.23);dust(360,ice,1+storm*16);
  const s=U*.21;
  camera(X,Y+s*1.35*rise,s,m*.26,1.34-rise*1.02);
  for(let j=-15;j<=15;j++){
   const a=j*.34;
   for(let k of [true,false]){
    let u=project(k?[a,0,-5]:[-5,0,a]),v=project(k?[a,0,5]:[5,0,a]);
    line(u[0],u[1],v[0],v[1],'#8bfff138')
   }
  }
  for(let j=0;j<6;j++)ring(X,oy,s*(1.4+j*.06)*ease(t/2),aqua+'9a',1,s*(1.4+j*.06)*sin(pitch)*ease(t/2));
  function part(at,x,y,z,w,h,d){
   let f=ease((t-at)/1.14);if(!f)return;
   block(x,y,z,w,h*f,d,f<.66?['#8bfff111','#8bfff117','#8bfff144']:steel,f<1?aqua:'#89ced695');
   if(f<1){let u=project([x,y+h*f,z]);ember(u[0],u[1],1,aqua)}
  }
  part(1,0,0,0,2,.19,2);part(2,0,.19,0,.35,2.85,.35);
  for(let j of [-1,1])for(let k of [-1,1])part(3,j*.52,.2,k*.52,.09,2.48,.09);
  for(let j=0;j<14;j++){
   let y=.2+j*.175,w=1.38-.027*j;
   part(3.6+j*.27,0,y,0,w,.045,w);
   for(let k of [-1,1]){
    part(6+j*.19,0,y,k*w*.49,w,.15,.035);
    part(6+j*.19,k*w*.49,y,0,.035,.15,w)
   }
  }
  part(8,0,2.65,0,1.17,.23,1.17);part(8.7,0,2.9,0,.04,.78,.04);
  for(let j=0;j<18;j++)part(17+j*.42,sin(j*7)*4,0,cos(j*7)*3,.45,.6+rand(j)*1.53,.45);
  paint();
  layer(ease((t-9)/2)*(.25+.7*storm),()=>{
   let r=s*2.03;glow(X,Y,r,blue,.39);ring(X,Y,r,aqua,2);
   c.clip();
   for(let j=-7;j<=7;j++)for(let k=-7;k<=7;k++){
    let a=X+j*r*.165,b=Y+(k+(j%2)*.5)*r*.19;
    c.beginPath();for(let l=0;l<=6;l++)c.lineTo(a+r*.11*cos(l*PI/3),b+r*.11*sin(l*PI/3));c.strokeStyle='#8bfff17b';c.stroke()
   }
   ring(X+r*.65,Y-r*.55,r*(m%1),ice,2)
  });
  if(storm&&sin(t*12)>.73){let a=W*.9,b=0;for(let i=1;i<=13;i++){let x=W*.9+(X+s*1.35-W*.9)*i/13+rand(i)*21,y=i*H*.03;line(a,b,x,y,ice,2);a=x;b=y}glow(a,b,s,ice)}
  layer(1-rise,()=>label('N  27.49°     /     FOUNDATION    500 NEC',X,Y+s*.6,U*.028,aqua))
 }
 // Continuous nib position sampled from the same stroke geometry used for the ink.
 const strokes=['M0 71 Q19 83 63 1 Q50 40 56 70 Q60 81 70 61','M11 55 Q37 40 76 44','M72 46 C59 87 78 66 89 47 Q75 92 103 43 Q96 60 113 45 Q98 78 137 52 Q143 39 130 47 C104 83 155 70 174 11 C174 -18 124 90 170 63 L181 45 Q159 89 204 48 C203 40 176 60 187 68 Q197 72 211 44 Q191 86 236 52','M182 36 l2 -2','M237 18 Q255 -2 257 51 L259 72 Q300 7 325 1 Q305 3 294 24','M306 48 C281 48 281 86 303 61 Q320 39 303 48 Q304 64 335 42 Q311 50 326 58 C342 74 298 74 324 64 L359 42 Q339 51 354 60 C364 72 325 74 352 67 Q386 53 400 58','M77 91 Q227 66 426 83'].map(d=>{
  const path=document.createElementNS('http://www.w3.org/2000/svg','path');path.setAttribute('d',d);return [path,new Path2D(d),path.getTotalLength()]
 });
 function book(){
  let f=ease((t-16)/4),w=min(W*.86,H*1.45),y=Y-U*.15*f;
  layer(f,()=>{
   rect(X-w*.48,0,w*.96,H,'#181410');glow(X,Y,w*.73,'#644736',.51);
   for(let j=0;j<6000;j++)rect(X+w*(rand(j)-.5)*.95,H*rand(j+443),rand(j+13)*6,1,j%2?'#ffffff0d':'#00000029');
   for(let j of [-1,1])for(let k of [.43,.438,.46])line(X+w*k*j,0,X+w*k*j,H,gold+'88',k===.46?4:1);
   for(let j=0;j<4;j++)ring(X,y,U*(.117+j*.009),gold,j===2?2:1);
   for(let j=0;j<64;j++){let a=j*T/64;line(X+cos(a)*U*.15,y+sin(a)*U*.15,X+cos(a)*U*.157,y+sin(a)*U*.157,gold)}
   label('G I Z A    ·    M E M P H I S',X,y+U*.21,U*.021,gold,'serif')
  });
  let size=U*(.4-.31*f);
  camera(X,y+size*.43,size,.66+(.4*t-.66-6.28)*(1-f),.26-.16*f,.08*(1-f));
  pyramid(0,0,0,1.65,1.37,48,f>.45);paint();
  if(t<20)return;
  let progress=clamp((t-20)/6.6),distance=strokes.reduce((a,b)=>a+b[2],0)*progress;
  c.save();c.translate(X-w*.253,Y+U*.086);c.scale(w/790,w/790);
  c.lineCap='round';c.lineJoin='round';c.strokeStyle='#ffdc8a';c.lineWidth=2.7;
  for(let [path,shape,len] of strokes){
   c.setLineDash([min(distance,len),len+1]);c.stroke(shape);c.setLineDash([]);
   if(distance<=len){
    let pt=path.getPointAtLength(distance),pen=imgs['pen.webp'];
    ember(pt.x,pt.y,1.48);
    if(pen?.naturalWidth)layer((1-progress)*11,()=>c.drawImage(pen,pt.x-44,pt.y-489,750,500));break
   }
   distance-=len
  }
  c.restore();
  if(t>26.55)ring(X,Y+U*.16,U*(t-26.55),gold,1.6)
 }
 function archive(){
  glow(X,Y,U,'#92612b',.26);
  if(t<14){
   let id=Math.floor(t/2),f=t%2;
   const names=['THE GREAT WALL','GIZA','COLOSSEUM','TAJ MAHAL','ANGKOR WAT','ACROPOLIS','MACHU PICCHU'];
   layer(.2+.8*(ease(f/.32)-ease((f-1.6)/.4)),()=>{relic(id,.48+.4*f);label(names[id],X,H*.165,U*.026,gold,'serif')});
   layer(ease((f-1.25)/.66),()=>dust(1400,gold,6))
  }else if(t<27.4)book();
  else{planet(X,H*.92,U*.76,0,.1+ease((t-27.4)/3));for(let j=1;j<145*ease((t-27)/3);j++)ember(X+U*(rand(j)-.5),H*.48+U*(rand(j+7)-.5)*.29,.34)}
  dust(390,gold,1)
 }

function honors(){
 const names=['AURELIA VOSS','ELIAS THORNE','SERAPHINE','ADRIAN VALE','CASSIAN RHEA'];
 plate('hall.webp',max(W,H*2.35),Y);rect(0,0,W,H,'#02040866');dust(360,gold);
 for(let k=0;k<4;k++){
  let focus=min(3,Math.floor(t/3)),offset=k-focus+1-ease((t%3)/.65);
  if(t<.65||t>=12)offset=k-focus;
  let w=min(W*.83,H*.94),x=X+w*offset*1.1;
  if(x+w/2<0||x-w/2>W)continue;
  const col=[blue,aqua,gold,'#e69549'][k],sz=w/33;
  layer(abs(offset)>.55?.33:1,()=>{
   glow(x,Y,w*.66,'#020408');
   label(['GLOBAL VOCABULARY','INDIVIDUAL CREATIONS','GLOBAL INFLUENCE','WORLD HERITAGE RESTORATION'][k],x,Y-w*.25,sz*1.42,col,'serif');
   let shift=ease((t-11)/3);
   for(let j=0;j<5;j++){
    let q=j===0?4*(1-shift):j-1+shift,y=Y+w*(-.136+.083*q);
    line(x-w*.46,y+sz,x+w*.46,y+sz,col+'66');
    label('0'+(1+Math.round(q)),x-w*.4,y,sz,col);
    label(names[j],x-w*.06,y,sz*1.06,j===0&&shift===1?gold:ice);
    label((j===0?15200+Math.round(3220*shift):18500-j*535).toLocaleString('en-US'),x+w*.34,y,sz,col)
   }
   if(k===0)for(let j=0;j<25;j++)label('MEMORY'[j%6],x+cos(j+m*.3)*w*.36,Y-w*.38+sin(j)*sz,sz*.7,blue);
   if(k===1)for(let j=0;j<20;j++)rect(x+(j-10)*sz*.51,Y-w*.31,sz*.36,-w*.12*rand(j),aqua+'aa');
   if(k===2)ring(x,Y-w*.37,w*.05,gold);
   if(k===3){for(let j of [-1,1])for(let n=0;n<12*shift;n++){
     let a=n*.117;line(x+j*w*.14*sin(a),Y-w*(.32+.09*(1-cos(a))),x+j*w*(.14*sin(a)+.03),Y-w*(.35+.09*(1-cos(a))),gold,sz*.23)
   }}
  })
 }
 }
 function assess(){
  const f=ease((t-6)/5),h=ease((t-22)/4),r=U*.305;
  glow(X,Y,U*.82,'#315680',.6);
  c.font='11px monospace';c.fillStyle='#bcecff';
  for(let j=0;j<(W<800?1250:3200);j++){
   let v=rand(j)*2-1,a=j*2.39+m*.26,k=sqrt(1-v*v),z=cos(a)*k,b=1/(1-z*.32),q=(rand(j+18)+m*.21)%1;
   let u=X+r*((1-f)*k*sin(a)*b+f*cos(j)*(.55+q*q*2.8)),y=Y+r*((1-f)*v*b+f*sin(j)*(.55+q*q*2.8));
   if(h){let shape=1+.09*sin(11*a)+.11*abs(cos(a));u+=h*(X+r*k*cos(a)*shape*1.1-u);y+=h*(Y+r*v*.71*shape-y)}
   c.globalAlpha=.38+.29*z;c.fillText(String.fromCharCode(65+j%26),u,y)
  }c.globalAlpha=1;
  if(t<7)line(X-r,Y-r+2*r*t/7,X+r,Y-r+2*r*t/7,ice,2);
  if(t>7&&t<15)label(words[Math.floor((t-7)*.86)],X,Y,U*.047,ice);
  if(t>=15&&t<23){
   label(t<18?Math.floor(t*1417)%20001:'YOUR VOCABULARY — ?',X,Y,U*.045,ice);
   for(let j=0;j<3;j++)coin(X+(j-1)*U*.12,Y+U*.1,U*.047,m*2+j)
  }
  if(t<27)label(['INITIAL ASSESSMENT    40 QUESTIONS','EXTENDED ASSESSMENT    UP TO 120','INITIAL REWARD    500–20,000 NEC','BASE SUBSIDY    500 NEC'][min(3,Math.floor(t/6.75))],X,Y-U*.39,U*.023,aqua);
  layer(ease((t-25)/3),()=>planet(X,Y,U*.31));
  if(t>29)layer(ease((t-29)/2),()=>{glow(X,Y,H,'#020408');ring(X,Y,U*.12,blue,2);glow(X,Y,U*.1,blue)})
 }
 function custodian(){
  let f=ease(t/3),exit=ease((t-28.7)/1.75),send=ease((t-22)/7),w=W<H?W*(2.33-.96*ease((t-14)/4)):W*(1.15-.15*ease((t-14)/4)),h=w/2.3;
  const portrait=H>W,cy=portrait?Y-h*.23:H*.25,fx=.507;
  const close=ease((t-5)/1.45);
  layer(1-close,()=>{plate('arrival.webp',max(W,H*2.38),H*.5);rect(0,0,W,H*(1-f),'#020408');dust(730,blue)});
  if(portrait)layer(close*(1-exit)*.43,()=>plate('hall.webp',H*2.38,Y));
  layer(1-exit,()=>{
   glow(X,cy,H*.7,blue,.11);
   layer(close,()=>{
    plate('a.webp',w,cy,.246,fx);
    if(portrait)for(let k of [-1,1]){
     const v=cy+h*(k<0?-.246:.754),gr=c.createLinearGradient(0,v,0,v-k*h*.22);
     gr.addColorStop(0,'#020408');gr.addColorStop(1,'#02040800');rect(0,v,W,-k*h*.22,gr)
    }
   });
   for(let i=0;i<H;i+=4)rect(0,i,W,1,'#72d9ff13');
   layer(1-f,()=>{dust(4400,ice,4);glow(X,H*(1-f),U*.51,blue)});
   if(t>2&&t<7)label('A E T H R A',X,Y+.185*U,U*.046,ice,'serif')
  });
  for(let j of [-1,1])glow(X+j*w*.0374,cy,w*.009,blue,close*(1-ease((t-30)/.9))*(.32+.12*sin(m*3)));
  if(t>16&&t<31){
   let x=X-max(0,min(.23*w,X*.68))*(1-send),y=cy+.365*h;
   ember(x,y+(Y-y)*send,1.8+send*5);
   glow(x,y+(Y-y)*send,U*.65,gold,ease((t-28)/2))
  }
  if(exit)layer(exit,()=>{planet(X,H*1.26,U*.93,0,1.2);glow(X,H*.36,U*.43,blue,.3);dust(320,ice)})
 }
 function draw(i,time,clock,s){
  W=canvas.width;H=canvas.height;U=min(W,H);X=W/2;Y=H*.475;t=time;m=clock;D=s.d;I=i;p=t/D;
  c.save();rect(0,0,W,H,'#020408');
  [impact,exile,language,build,archive,honors,assess,custodian][i](s);
  let v=c.createRadialGradient(X,Y,U*.28,X,Y,max(W,H)*.65);v.addColorStop(0,'#00000000');v.addColorStop(1,'#000000b5');rect(0,0,W,H,v);
  if(i>0&&i<7){
   let a=ease((t-D+2)/2);if(!(i===4&&t>19&&t<27))ember(X+U*(1-a)*.32*sin(m*.48),Y+U*(1-a)*.26*cos(m*.57),1.2+a*2,i===2||i===3?aqua:gold)
  }
  if(i<7&&t>D-.72)layer(ease((t-D+.72)/.72),()=>{rect(0,0,W,H,'#020408');ember(X,Y,3)});
  if(i>0)layer(1-ease(t/.75),()=>{rect(0,0,W,H,'#020408');ember(X,Y,3)});
  c.restore()
 }
 return {draw,load,warm,dispose(){imgs={};planetCache=null;temp.width=temp.height=1;canvas.width=1}}
}