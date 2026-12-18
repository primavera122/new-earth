window.makeFilm=canvas=>{
 const c=canvas.getContext('2d',{alpha:false}),{sin,cos,PI,abs,sqrt,max,min,pow}=Math,T=2*PI;
 const clamp=x=>max(0,min(1,x)),ease=x=>clamp(x)**2*(3-2*clamp(x)),rand=n=>abs(sin(n*316.737)*6473.453)%1;
 const gold='#e5bd76',blue='#72d9ff',ice='#dce5eb',aqua='#8bfff1';
 let W,H,U,X,Y,t,m,p,I,D,imgs={},current=-1,fail;
 const sets=[['earth.jpg','night.png','cloud.png'],['exile.webp','memory.webp'],['camp.webp'],['storm.webp'],[],['hall.webp'],['earth.jpg','night.png','cloud.png'],['arrival.webp','hall.webp','a.webp','earth.jpg','night.png','cloud.png']];
 function warm(i){for(let n of sets[i])if(!imgs[n]){
   let a=imgs[n]=new Image();a.onload=()=>{if(n==='earth.jpg')planetCache=null};
   a.onerror=()=>{delete imgs[n];if(sets[current]?.includes(n))fail()};a.src='./film/'+n;
 }}
 function load(i,f){if(i!==0)releaseSurface();if(i!==3)vapor=null;if(i!==4&&i!==5)grain=null;current=i;fail=f;for(let n in imgs)if(!sets[i].includes(n))delete imgs[n];planetCache=null;warm(i)}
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
 let gpu,dead=false,flashed=false;
 function surface(x,y,r,age){
  if(!sets[0].every(n=>imgs[n]?.naturalWidth))return;
  if(!dead&&!gpu)try{
   const el=document.createElement('canvas'),gl=el.getContext('webgl',{alpha:true,premultipliedAlpha:true});
   const program=gl.createProgram();
   function compile(type,src){
    const sh=gl.createShader(type);gl.shaderSource(sh,src);gl.compileShader(sh);
    if(!gl.getShaderParameter(sh,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(sh));
    gl.attachShader(program,sh);gl.deleteShader(sh)
   }
   compile(gl.VERTEX_SHADER,'attribute vec2 v;void main(){gl_Position=vec4(v,0.,1.);}');
   compile(gl.FRAGMENT_SHADER,`precision highp float;
uniform vec2 size;
uniform vec3 globe;
uniform float time,age;
uniform sampler2D day,night,cloud;
float hash(vec2 p){vec3 a=fract(vec3(p.xyx)*.1031);a+=dot(a,a.yzx+33.33);return fract((a.x+a.y)*a.z);}
float noise(vec2 p){
 vec2 a=floor(p),u=fract(p);u=u*u*(3.-2.*u);
 return mix(mix(hash(a),hash(a+vec2(1,0)),u.x),mix(hash(a+vec2(0,1)),hash(a+1.),u.x),u.y);
}
float fb(vec2 p){return .54*noise(p)+.26*noise(2.07*p)+.14*noise(p*4.11)+.06*noise(p*8.15);}
void main(){
 vec2 p=(vec2(gl_FragCoord.x,size.y-gl_FragCoord.y)-globe.xy)/globe.z;
 float r=length(p),px=1./globe.z,a=max(0.,age);
 vec3 dir=normalize(vec3(-.72,-.57,.14));
 vec3 hit=vec3(-.72,-.55,sqrt(1.-.72*.72-.55*.55));
 float z=sqrt(max(0.,1.-r*r));
 vec3 n=normalize(vec3(p,z));
 float l=dot(dir,n),sun=smoothstep(-.23,.57,l);
 float shade=1.-.74*smoothstep(1.,4.7,a);
 vec3 color=vec3(0.);
 float alpha=1.-smoothstep(1.-px,1.+px,r);
 if(r<1.+px){
  vec2 uv=vec2(fract(.28+atan(n.x,n.z)/6.283185+min(time,15.5)*.002),.5+asin(clamp(n.y,-1.,1.))/3.141593);
  vec3 land=texture2D(day,uv).rgb;
  vec4 clouds=texture2D(cloud,uv+vec2(min(time,15.5)*.0005,0));
  float mist=clouds.a*clouds.r;
  vec3 lights=texture2D(night,uv).rgb;
  color=(land*vec3(.85,.96,1.08)+mist*.57)*(.045+sun*(.47+.58*max(l,0.)));
  color+=lights*(1.-sun)*.92*(1.-smoothstep(0.,2.8,a));
  color+=vec3(.09,.24,.45)*pow(1.-z,3.)*(.25+sun);
  float d=acos(clamp(dot(n,hit),-1.,1.));
  if(age>0.){
   vec2 q=vec2(atan(n.x,n.z),asin(n.y))*6.;
   float grit=fb(q*3.1),f=fb(q+vec2(a*.29,-a*.14));
   float wave=d-1.6*log(1.+a*1.6);
   float pulse=exp(-abs(wave)/(.009+.016*a))*exp(-1.6*a);
   color+=vec3(.47,.63,.77)*pulse;
   float dust=smoothstep(.04,.75,a)*(1.-smoothstep(.59*a-.5,.59*a+.12,d-f*.62));
   float hot=exp(-d*d/(.002+.13*a))*exp(-.51*a);
   float cracks=1.-smoothstep(.0,.027,abs(grit+.22*f-.61));
   color=mix(color,vec3(.29,.255,.233)*(.16+.84*f)*(.47+.53*sun),dust*.94);
   color+=vec3(.96,.27,.078)*hot*(.46+grit+cracks*1.3+mist*.6)*(.92+.08*cos(a*6.));
   color*=.48+.52*shade;
  }
 }
 float air=exp(-abs(r-1.)/(.004+px))*(.15+.81*sun)*shade;
 color=color*alpha+air*vec3(.29,.72,1.);
 alpha=max(alpha,air);
 gl_FragColor=vec4(color,alpha);
}`);
   gl.linkProgram(program);gl.useProgram(program);
   const v=gl.getAttribLocation(program,'v'),loc=n=>gl.getUniformLocation(program,n);
   gl.bindBuffer(gl.ARRAY_BUFFER,gl.createBuffer());gl.bufferData(gl.ARRAY_BUFFER,new Float32Array([-1,-1,3,-1,-1,3]),gl.STATIC_DRAW);
   gl.vertexAttribPointer(v,2,gl.FLOAT,false,0,0);gl.enableVertexAttribArray(v);
   sets[0].forEach((n,j)=>{
    gl.activeTexture(gl.TEXTURE0+j);gl.bindTexture(gl.TEXTURE_2D,gl.createTexture());
    gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,imgs[n]);
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR);gl.generateMipmap(gl.TEXTURE_2D);
    gl.uniform1i(loc(['day','night','cloud'][j]),j)
   });
   gpu={el,gl,loc}
  }catch(e){console.warn('Atmosphere fallback',e);dead=true}
  if(!gpu||gpu.gl.isContextLost()){planet(x,y,r,0,1-.75*ease(age/4));return}
  const {el,gl,loc}=gpu;
  if(el.width!==W||el.height!==H){el.width=W;el.height=H;gl.viewport(0,0,W,H)}
  gl.uniform2f(loc('size'),W,H);gl.uniform3f(loc('globe'),x,y,r);gl.uniform1f(loc('age'),age);gl.uniform1f(loc('time'),t);
  gl.drawArrays(gl.TRIANGLES,0,3);c.drawImage(el,0,0)
 }
 function releaseSurface(){gpu?.gl.getExtension('WEBGL_lose_context')?.loseContext();gpu=null;flashed=false}
 function impact(s){
  const age=t-s.impact,a=max(0,age),k=ease((min(t,s.impact-.18)-2)/13);
  const r=U*(.357+.075*k-.032*ease(a/5)),x=X+.057*U,y=Y+.034*U;
  const hx=x-.72*r,hy=y-.55*r;
  const j=.005*U*Math.exp(-4.3*a)*sin(21*a);
  if(age<0)flashed=false;
  layer(ease((t-1.6)/2.6),()=>{
   c.translate(j,j*.48);dust(440,'#96b6ce',.018);
   surface(x,y,r,age);
   if(age<0){
    const f=clamp((t-3)/(s.impact-3.16)),gap=.456*(1-f*f),heat=ease((.105-gap)/.094);
    const u=hx-r*gap*.86,v=hy-r*gap*.51;
    let radius=r*(.009+.046*f*f)*(1-.9*heat);
    c.beginPath();
    for(let i=0;i<32;i++){const angle=T*i/32,dr=radius*(.77+.22*rand(i+9));c.lineTo(u+dr*cos(angle),v+.8*dr*sin(angle))}
    c.closePath();let stone=c.createRadialGradient(u+.56*radius,v+.45*radius,0,u,v,radius);
    stone.addColorStop(0,'#7a8995');stone.addColorStop(.4,'#29333f');stone.addColorStop(1,'#080b11');c.fillStyle=stone;c.fill();
    if(heat>0){
     const length=r*.17*heat,trail=c.createLinearGradient(u,v,u-length,v-length*.59);
     trail.addColorStop(0,'#fffae9');trail.addColorStop(.47,'#ffd9a498');trail.addColorStop(1,'#efc89200');
     layer(heat,()=>{line(u,v,u-length,v-length*.59,trail,max(1,r*.004));glow(u,v,r*.17,'#ffe8c9',.44);glow(u,v,r*.026,'#ffffff')})
    }
   }else{
    if(!flashed&&a<.32){glow(hx,hy,r*.56,'#fff6df',.66);glow(hx,hy,r*.16,'#ffffff');flashed=true}
    glow(hx,hy,r*.25,'#ffc397',Math.exp(-a*4));
    for(let i=1;i<=27;i++){
     let f=a*(.6+.4*rand(i)),dx=-.17-.14*rand(i+24),dy=-.15-.28*rand(i+51);
     glow(hx+r*(dx*f+.027*f*f),hy+r*(dy*f+.039*f*f),max(1,r*.009*rand(i+7)),'#ffb681',.86*ease(a*4)*(1-ease(a/4.7)))
    }
    const u=ease((a-2.6)/2.35);if(u)ember(hx+(X-hx)*u,hy+(Y-hy)*u,3*u)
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
  // Separate memories emerge in the same bank of windblown dust.
  const dissolve=ease((t-16.9)/.95);
  layer(ease((t-13.6)/1.1),()=>{
   const im=imgs['memory.webp'];if(!im?.naturalWidth)return;
   const width=max(W,H*1.72),height=width*.494;
   rect(0,0,W,H,'#241b17');
   const memory=sy=>c.drawImage(im,0,sy,im.width,im.height/2-5,X-width/2,0,width,height);
   if(dissolve<1)memory(2);
   layer(dissolve,()=>memory(im.height/2+2));
   for(let j=0;j<12;j++)glow(W*((rand(j)+m*.056)%1),H*(.51+.4*rand(j+6)),U*.42,'#e1b585',.12);
   const fog=c.createLinearGradient(0,H*.5,0,H*.84);fog.addColorStop(0,'#241b1700');fog.addColorStop(1,'#241b17');rect(0,0,W,H,fog);
   dust(180,gold,7)
  });
  dust(330,'#ffdea6',9);glow(X,Y,U,ease((t-24)/2)>.1?blue:'#b78961',.16)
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
 const display=document.createElement('canvas'),dc=display.getContext('2d');
 display.width=1920;display.height=720;
 function language(){
  const photo=imgs['camp.webp'];if(!photo?.naturalWidth)return;
  const w=min(W*1.71,max(W,H*2)),h=w/2,x=X-w/2,y=max(0,(H-h)*.52);
  c.drawImage(photo,x,y,w,h);
  if(y>0)for(let sign of [1,-1]){
   const edge=sign===1?y:y+h,fade=c.createLinearGradient(0,edge,0,edge+sign*h*.066);
   fade.addColorStop(0,'#020408');fade.addColorStop(1,'#02040800');rect(0,edge,W,sign*h*.066,fade)
  }
  const q=clamp(t/D),cyan='#6EC8E8',bright='#9CE7FF',white='#E8F1F5',key='#E6C67E';
  dc.fillStyle='#020609';dc.fillRect(0,0,1920,720);
  function stroke(u,v,a,b,col=cyan,width=2){
   dc.beginPath();dc.moveTo(u,v);dc.lineTo(a,b);dc.lineWidth=width;dc.strokeStyle=col;dc.stroke()
  }
  function type(str,u,v,size,col=white){
   dc.fillStyle=col;dc.textAlign='center';dc.font='500 '+size+'px "Segoe UI",sans-serif';dc.fillText(str,u,v)
  }
  function mark(u,v,r,col){
   dc.beginPath();dc.arc(u,v,r,0,T);dc.fillStyle=col;dc.fill()
  }
  function decode(str,phase,sz){
   let step=sz*.82;
   for(let j=0;j<str.length;j++){
    const f=clamp(phase*1.45-j*.45/str.length);
    if(str[j]===' '||!f)continue;
    const ch=f>.65?str[j]:String.fromCharCode(65+(j*11+Math.floor(t*13))%26);
    type(ch,960+(j-(str.length-1)/2)*step,401,sz,f<.65?cyan:(str==='NEW EARTH'&&j>3?'#F0E2C2':white))
   }
  }
  const wake=ease(q/.11),out=1-ease((q-.955)/.045);
  dc.globalAlpha=wake;
  for(let j=0;j<=1920;j+=80)stroke(j,0,j,720,'#6ec8e810');
  for(let j=0;j<720;j+=8)stroke(0,j,1920,j,j%80?'#9ce7ff08':'#9ce7ff13',1);
  for(let j=0;j<4;j++){
   dc.globalAlpha=ease((q-.025*j)/.05)*out;
   let a=j%2?1860:60,b=j>1?665:55;
   stroke(a,b,a+(a<960?64:-64),b,bright,4);stroke(a,b,a,b+(b<360?48:-48),bright,4)
  }
  dc.globalAlpha=wake*out;
  type('ARCHIVE   /   03',268,91,29,cyan);type('2749    ·    '+String(Math.floor(100*q)).padStart(2,'0')+'%',1650,91,29,cyan);
  if(q<.2){
   const b=700-680*ease(q/.19);
   dc.shadowColor=cyan;dc.shadowBlur=24;stroke(46,b,1874,b,bright,4);dc.shadowBlur=0;
   dc.globalAlpha=wake*(1-ease((q-.16)/.04));
   type('ARCHIVE LINK   ·   ONLINE',960,355,72);
   type('LANGUAGE CORE     /     INITIALIZING',960,447,39,bright)
  }else if(q<.6){
   let idx=min(3,Math.floor((q-.2)*10)),f=(q-.2)*10-idx;
   const word=['SURVIVAL','MEMORY','KNOWLEDGE','CIVILIZATION'][idx];
   dc.globalAlpha=ease(f/.13)*(1-ease((f-.82)/.18));
   for(let side of [-1,1]){
    let a=960+side*(745-55*ease(f/.2));
    stroke(a,270,a,455);stroke(a,270,a-28*side,270);stroke(a,455,a-28*side,455)
   }
   decode(word,f*2.4,121);
   type('0'+(idx+1)+'    /    04',960,549,38,key)
  }else{
   const collapse=clamp((q-.80)/.062),s=1-collapse;
   dc.globalAlpha=ease((q-.6)/.035)*s;
   const nodes=[[410,355],[960,163],[1510,355],[960,557]];
   for(let k=0;k<4;k++){
    const [u,v]=nodes[k],[a,b]=nodes[(k+1)%4];
    const pos=(u,v)=>[960+(u-960)*s,360+(v-360)*s];
    stroke(...pos(u,v),...pos(a,b),cyan,2);stroke(...pos(u,v),960,360,'#6ec8e88a');
    mark(...pos(u,v),9+3*sin(m*3+k),key);
    if(q<.8)type(['SURVIVAL','MEMORY','KNOWLEDGE','CIVILIZATION'][k],u,v+(k===1?-31:k===3?58:99),42);
    for(let j=1;j<=6;j++){let f=(j/6+m*.12)%1;mark(...pos(u+(a-u)*f,v+(b-v)*f),3,bright)}
   }
   dc.beginPath();dc.ellipse(960,360,338*s,111*s,.15*sin(t),0,T*ease((q-.62)/.12));dc.strokeStyle=cyan;dc.stroke();
   if(q>.86){
    dc.globalAlpha=out*ease((q-.86)/.022);decode('NEW EARTH',(q-.86)*28,156);
    type('L A N G U A G E    R E I G N I T E D',960,510,37,bright)
   }
  }
  if(q>.95){
   dc.globalAlpha=ease((q-.95)/.03);
   for(let j=-10;j<=10;j++)stroke(960+j*70,180,960+j*165,720,'#6ec8e84c');
   for(let j=0;j<=9;j++)stroke(0,180+6*j*j,1920,180+6*j*j,'#6ec8e84c');
  }
  dc.globalAlpha=1;
  // Inner glass corners on the 1774 x 887 camera plate. Project each scanline.
  const pt=(a,b)=>[x+w*a/1774,y+h*b/887];
  const [tl,tr,br,bl]=[[417,61],[1367,61],[1380,415],[404,415]].map(v=>pt(...v));
  c.save();c.beginPath();for(let point of [tl,tr,br,bl])c.lineTo(...point);c.closePath();c.clip();
  const dh=bl[1]-tl[1],rows=Math.ceil(dh),ratio=(br[0]-bl[0])/(tr[0]-tl[0]);
  for(let j=0;j<rows;j++){
   const f=j/rows,sy=f*ratio/(1+f*(ratio-1)),u=tl[0]+(bl[0]-tl[0])*f;
   c.drawImage(display,0,720*sy,1920,720/rows, u,tl[1]+dh*f,tr[0]+(br[0]-tr[0])*f-u,dh/rows+.4)
  }
  c.restore();
  layer(wake*out*.12,()=>{
   c.globalCompositeOperation='screen';
   for(let [a,b] of [bl,br,tl,tr])glow(a,b,w*.09,cyan);
   for(let u of [.22,.39,.51,.69,.83])glow(x+w*u,y+h*.695,w*.06,bright)
  })
 }
 // Local space: a 340-unit shield radius, with the origin on the foundation.
 const brass='#c9a45c',ivory='#f7ebd0',slate='#0b0c10';
 const cubic=x=>1-(1-clamp(x))**3;
 function poly(points,fill,edge,width=1){
  c.beginPath();for(const [x,y] of points)c.lineTo(x,y);c.closePath();
  if(fill){c.fillStyle=fill;c.fill()}if(edge){c.lineWidth=width;c.strokeStyle=edge;c.stroke()}
 }
 function metal(x,w,colors){
  const g=c.createLinearGradient(x,0,x+w,0);colors.forEach((v,i)=>g.addColorStop(i/(colors.length-1),v));return g
 }
 const alloy=['#20303c','#738594','#334553','#152430','#475867','#101e29'];
 function deck(x,y,r,h,lit=false){
  const edge=r*.145;
  rect(x-r,y-h,2*r,h,metal(x-r,r*2,alloy));
  ring(x,y,r,'#617785',1,edge);c.fillStyle=metal(x-r,r*2,alloy);c.fill();
  ring(x,y-h,r,lit?'#bed8d9':'#7a8d98',1.25,edge);c.fillStyle='#192832';c.fill();
  if(lit)ring(x,y-h+2,r*.91,'#ceaf76',1,edge*.9)
 }
 function dome(x,y,r,h,f){
  layer(f,()=>{
   const g=c.createRadialGradient(x-r*.28,y-h*.33,0,x,y,r);g.addColorStop(0,'#709893');g.addColorStop(.58,'#214049');g.addColorStop(1,'#111f2a');
   c.beginPath();c.ellipse(x,y,r,h,0,PI,T);c.fillStyle=g;c.fill();c.strokeStyle='#b9ccce';c.stroke();
   for(let j=1;j<=7;j++){
    const u=j/7,rad=r*sqrt(1-u*u),v=y-h*u;
    line(x-rad,v,x+rad,v,'#a4bbc580',.7);
    for(let i=0;i<12;i++){
     let a=PI*(i+j%2*.5)/12;
     for(let k of [-1,1])line(x+rad*cos(a),v,x+r*sqrt(1-(u-1/7)**2)*cos(a+k*PI/24),v+h/7,'#acc4ca99',.7)
    }
   }
   deck(x,y+3,r+2,3,true)
  })
 }
 function tower(x,y,r,h,start,kind){
  const age=t-start;if(age<=0)return;
  const core=kind===0,span=core?2.45:1.55,lock=cubic(age/.72),rise=cubic((age-.45)/span),glass=clamp((age-1.42)/(span*1.14));
  const n=core?19:Math.ceil(h/8),step=h/n,flank=core?22:10;
  const radius=u=>r*(core?1-.12*Math.floor(u*3.99)-.09*sin(PI*u*4):kind===2?.8-.69*u:kind===3?.89-.22*u:1-.32*sin(u*PI)-.16*Math.floor(u*3)/3);
  const mid=u=>x+(kind===1?r*.39*u:0);
  glow(x,y,r*1.45,'#87b6d2',.23);ring(x,y,r*1.39,'#9cc5d7',1.1,r*.2,T*lock);
  deck(x,y,r*1.23*lock,8*lock,true);if(!rise)return;
  y-=8;
  const top=y-h*rise;
  poly([[x-r*.28,y],[x+r*.28,y],[mid(rise)+r*.14,top],[mid(rise)-r*.14,top]],metal(x-r*.3,r*.6,alloy),'#83939a');
  for(let k=0;k<8;k++){
   let a=PI*k/7;
   for(let j=0;j<n*rise;j++){
    let u=j/n,v=min(rise,(j+1)/n);
    line(mid(u)+cos(a)*radius(u),y-u*h,mid(v)+cos(a)*radius(v),y-v*h,'#91aabfb0',1.3)
   }
  }
  for(let j=0;j<n*glass;j++){
   let u=j/n,v=min(glass,(j+1)/n),b=y-h*u,a=y-h*v,r0=radius(u),r1=radius(v);
   for(let k=0;k<flank;k++){
    const ang=k*PI/flank,ang2=ang+PI/flank;
    const at=(u,r,y,a)=>[mid(u)+r*cos(a),y+r*.135*sin(a)];
    let A=at(u,r0,b,ang),B=at(u,r0,b,ang2),C=at(v,r1,a,ang2),E=at(v,r1,a,ang);
    const light=rand(41*j+k+abs(x)*19),f=12+Math.round(30*pow(sin(ang+.25+t*.013),8)+16*light);
    poly([A,B,C,E],'rgb('+f+','+(f+17)+','+(f+31)+')','#101c28',.76);
    if(light>.54&&glass-v>.05*rand(k+j)){
     line(A[0]*.78+B[0]*.22,A[1]-step*.38,A[0]*.22+B[0]*.78,B[1]-step*.38,light>.77?'#ffe3ab':'#b0d1db',core?2:1.2)
    }
   }
   if(j%5===4||j===n-1)deck(mid(v),a,r1*(kind===1?1.23:1.06),core?3:2,j%2===0);
   else ring(mid(v),a,r1,'#90a4ae85',.75,r1*.135,PI)
  }
  if(glass>0&&glass<1){ring(mid(glass),y-h*glass,radius(glass),'#9cdce7',1.6,radius(glass)*.14);glow(x,y-h*glass,r*.77,'#8dc7e1',.23)}
  if(core){
   for(let i=0;i<=8;i++){
    const k=cos(i*PI/8),z=sin(i*PI/8);let prev;
    for(let j=0;j<=32;j++){
     const v=rise*j/32,b=r*(1.34-.82*v-.23*sin(v*PI));
     const pt=[x+b*k,y-h*v+b*z*.15];
     if(prev){line(...prev,...pt,'#0e1920',5);line(prev[0]-1,prev[1],pt[0]-1,pt[1],'#a2b3bb',2)}
     prev=pt
    }
   }
   dome(x,y-h-5,r*.6,44,ease((age-4.1)/1.3));
   const b=cubic((age-5.22)/1.1);
   if(b){line(x,y-h-48,x,y-h-48-b*38,'#aec7d2',2);glow(x,y-h-48-b*38,8,'#ffdea4',b)}
  }
  if(kind===2&&glass>.93){
   for(let j of [0,1])ring(x,y-h+12+j*8,23-j*5,'#abcad7',1.6,4);
   line(x,y-h,x,y-h-21,'#b3cbd3');glow(x,y-h-21,6,ivory)
  }
 }
 function city(){
  const q=ease(t/2);
  for(let j of [118,134,170,260,307,331]){
   ring(0,0,j,'#648997aa',1,j*.15,T*q);
   ring(0,0,j-4,'#c6af7777',1,j*.15,T*q)
  }
  for(let i=0;i<26*q;i++){
   let a=i*T/26;
   line(110*cos(a),16*sin(a),326*cos(a),49*sin(a),'#86a4b04d');
   if(i%3===0)deck(312*cos(a),47*sin(a),8,7,true)
  }
  // Rear crescent
  layer(.81,()=>{
   tower(-193,-24,24,176,17.1,3);tower(-134,-30,19,221,17.4,3);
   layer(ease((t-20)/.8),()=>{
    for(let j=0;j<7;j++)line(-136,-224,-190+j*9,-146,'#889ba3',.9);
    line(-191,-145,-136,-148,'#273b48',8);line(-191,-143,-136,-146,'#d9c99a',1)
   });
   tower(143,-26,35,206,18,1);tower(214,-13,23,176,18.7,2);
  });
  glow(0,-80,258,'#88a4b4',.1);
  tower(0,0,83,194,1.35,0);
  for(let side of [-1,1]){
   const f=ease((t-6)/1.1);
   layer(f,()=>{
    line(70*side,6,155*side,24,'#526573',10);line(70*side,9,155*side,27,ivory,1);
    deck(155*side,28,30,6,true);ring(155*side,21,17,'#b8c2bf',1,3)
   })
  }
  layer(ease((t-20)/1.4),()=>deck(-239,12,52,10,true));
  dome(-239,2,49,46,ease((t-20.8)/1.4));
  tower(248,7,26,99,20.2,1);
  const k=cubic((t-21)/2.8);
  for(let j=0;j<26*k;j++){
   const a=.57+j*.045,x=174*cos(a),y=51*sin(a);
   line(x,y,x,y-24*k,'#364c5c',8);
   line(x,y-24*k,x-7,y-24*k,'#91a3ae',2);
   if(j%3)line(x,y-16*k,x-4,y-16*k,'#dabc86',2)
  }
  layer(k,()=>{for(let j of [0,6]){c.beginPath();c.ellipse(-110,41,26-j,37-j,0,PI,T);c.strokeStyle=j?'#b8c5c9':'#455c6a';c.lineWidth=j?2:6;c.stroke()}});
  for(let j=0;j<26;j++)glow(520*rand(j)-260+12*sin(t+j),16+22*sin(j),62,'#83a6b6',.054);
 }
const strikes=[[11.13,.77,-.57],[12.96,.5,-.83],[14.73,.86,-.33],[16.19,.67,-.64]];
 function shield(r){
  const gild=ease((t-24.8)/2.9),alive=ease((t-8)/1.4);
  if(!alive)return;
  layer(alive,()=>{
   c.save();c.beginPath();c.arc(0,0,r,PI,T);c.closePath();c.clip();
   const shell=c.createRadialGradient(0,0,r*.76,0,0,r);
   shell.addColorStop(0,'#86cce300');shell.addColorStop(.95,'#86cce30b');shell.addColorStop(1,'#bde6fa66');rect(-r,-r,r*2,r,shell);
   for(let [when,u,v] of [...strikes,[24.8,0,0]]){
    let dt=t-when;if(dt<0||when<24&&dt>1.55)continue;
    let warm=when>24,z=sqrt(1-u*u-v*v);
    if(!warm){
     glow(r*u,r*v,108,'#97d8fb',.5*Math.exp(-dt*3));
     // Refract the rendered surface in narrow bands at the pressure front.
     const tr=c.getTransform(),px=tr.e+u*r*tr.a,py=tr.f+v*r*tr.d;
     c.save();c.setTransform(1,0,0,1,0,0);
     for(let j=-12;j<=12;j++){
      const d=sin(j*.8-dt*18)*4*Math.exp(-dt*3)*tr.a;
      c.drawImage(canvas,px-72,py+j*4,144,4,px-72+d,py+j*4,144,4)
     }c.restore()
    }
    const map=(x,y)=>{let a=Math.hypot(x,y),k=a?sin(a)/a:1;return [x*k,y*k,cos(a)]};
    for(let i=-16;i<=16;i++)for(let j=-14;j<=0;j++){
     let x=i*.108,y=(j-(abs(i)%2)*.5)*.1247;
     if(Math.hypot(x,y)>1.57)continue;
     let [a,b,d]=map(x,y),dist=Math.acos(max(-1,min(1,u*a+v*b+z*d)));
     let power=warm?ease((gild*1.35+b)*4)*.26:Math.exp(-abs(dist-dt*1.18)*9-dt*1.8);
     if(power<.033)continue;
     let pts=[];for(let k=0;k<6;k++){let [p,q]=map(x+.071*cos(k*PI/3),y+.071*sin(k*PI/3));pts.push([p*r,q*r])}
     layer(power,()=>poly(pts,warm?'#c9a45c22':'#98d9ff44',warm?brass:'#b2e3ff',1.45))
    }
    if(!warm){
     const f=clamp((dt-.18)/.89);
     layer(sin(f*PI),()=>{
      const point=h=>[r*u*(1-h)+r*.919*h+13*sin(h*PI),r*v*(1-h)];
      const target=point(1);
      if(f>.72)glow(...target,30,'#9bdefb',ease((f-.72)/.28));
      for(let k=0;k<28;k++){
       line(...point(k/28),...point((k+1)/28),'#9cdcff66',1)
      }
      glow(...point(f),23,'#a7dfff');
     })
    }
   }
   c.restore()
  })
 }
 function wind(r,force){
  layer(force,()=>{
   c.save();c.beginPath();c.rect(-2600,-1200,5200,2200);c.moveTo(r,0);c.arc(0,0,r,0,PI,true);c.ellipse(0,0,r,52,0,PI,0,true);c.clip('evenodd');
   for(let j=0;j<800;j++){
    const f=(t*(.33+.36*rand(j+1))+rand(j+2))%1;
    const x=1260-2520*f,dy=rand(j)*1050-810-x*.21;
    const edge=sqrt(max(0,(r+5)**2-x*x)),lift=dy< -110;
    const y=lift?min(dy,-edge-6-38*rand(j+5)):max(dy,edge*.16+10+39*rand(j+4));
    let slope=abs(x)<r&&abs(y-dy)>1?x/max(45,edge)*(lift?1:-.16):-.21;
    line(x,y,x-4-10*rand(j),y-(4+10*rand(j))*slope,'#dbc5a070',.5+rand(j))
   }
   for(let j=0;j<48;j++){
    const rad=r+3+rand(j)*65;
    c.beginPath();const a=PI+(j*.343-t*.86+310)%2.88;
    c.ellipse(0,0,rad,rad,0,a,min(T,a+.23+rand(j)*.53));c.strokeStyle='#c2d5da29';c.lineWidth=.6+rand(j);c.stroke()
   }
   c.restore()
  })
 }
 let vapor;
 function build(){
  const force=ease((t-9.2)/2.3)-ease((t-16.6)/2.2);
  const base=H*(W<H?.585:.752),unit=min(W/795,H/545)*(1-.078*ease((t-16)/8)),r=340;
  const storm=imgs['storm.webp'],front=ease((t-8.6)/4.3);
  if(storm?.naturalWidth){
   const w=max(W,H*2.4)*1.25;
   layer(.24+.63*force,()=>c.drawImage(storm,-(w-W)*(.16+.48*front+.23*p),-.17*H+.072*H*front,w,1.15*H));
   layer(force*.78,()=>{
    if(!vapor){
     vapor=document.createElement('canvas');vapor.width=1470;vapor.height=650;
     const vc=vapor.getContext('2d'),g=vc.createLinearGradient(0,0,460,260);
     vc.drawImage(storm,0,0,1470,650);
     g.addColorStop(0,'#0000');g.addColorStop(1,'#000');
     vc.globalCompositeOperation='destination-in';vc.fillStyle=g;vc.fillRect(0,0,1470,650)
    }
    c.drawImage(vapor,W*(.88-1.42*front),-H*.21+H*.09*front,max(W*1.83,H*2.7),H*1.07)
   })
  }
  for(const [a,x,y] of [[10.79,.78,.28],[12.73,.58,.13],[14.5,.84,.34],[16.01,.71,.24]]){
   const light=Math.exp(-abs(t-a)*12)+.26*Math.exp(-abs(t-a-.23)*25);
   layer(light*.46,()=>{c.globalCompositeOperation='screen';glow(W*x,H*y,U*.42,'#afb8df')})
  }
  const floor=c.createLinearGradient(0,base-H*.18,0,H);floor.addColorStop(0,'#08101a00');floor.addColorStop(.55,'#09111bea');floor.addColorStop(1,'#020408');
  rect(0,base-H*.18,W,H*.5,floor);
  c.save();c.translate(X,base);c.scale(unit,unit);
  layer(1-ease((t-3)/5),()=>{for(let j=-18;j<=18;j++){line(j*27,-80,j*66,130,'#87cddd44');line(-920,j*10,920,j*10,'#87cddd28')}});
  city();wind(r,force);shield(r);
  c.restore();
  layer(ease(t/.7)-ease((t-6.1)/1.2),()=>{
    glow(X,H*.11,U*.23,'#020408',.89);
    label('N 27.49°    /    FOUNDATION   500 NEC',X,H*.106,min(W*.036,H*.033),'#d0e4eb')
  });
  layer(ease((t-D+1.5)/1.5),()=>{rect(0,0,W,H,slate);seal(X,Y,U*.172)})
 }
 function seal(x,y,r){
  for(let k=0;k<3;k++)ring(x,y,r*(1+k*.052),brass,k===1?1.4:.65);
  for(let k=0;k<72;k++){
   let a=k*T/72;line(x+r*.96*cos(a),y+r*.96*sin(a),x+r*(k%6?.91:.84)*cos(a),y+r*(k%6?.91:.84)*sin(a),brass,.8)
  }
 }
 const strokes=['M0 71 Q19 83 63 1 Q50 40 56 70 Q60 81 70 61','M11 55 Q37 40 76 44','M72 46 C59 87 78 66 89 47 Q75 92 103 43 Q96 60 113 45 Q98 78 137 52 Q143 39 130 47 C104 83 155 70 174 11 C174 -18 124 90 170 63 L181 45 Q159 89 204 48 C203 40 176 60 187 68 Q197 72 211 44 Q191 86 236 52','M182 36 l2 -2','M237 18 Q255 -2 257 51 L259 72 Q300 7 325 1 Q305 3 294 24','M306 48 C281 48 281 86 303 61 Q320 39 303 48 Q304 64 335 42 Q311 50 326 58 C342 74 298 74 324 64 L359 42 Q339 51 354 60 C364 72 325 74 352 67 Q386 53 400 58','M77 91 Q227 66 426 83'].map(d=>{
  const path=document.createElementNS('http://www.w3.org/2000/svg','path');path.setAttribute('d',d);return [path,new Path2D(d),path.getTotalLength()]
 });
 let grain;
 function tablet(){
  rect(0,0,W,H,slate);
  if(!grain){
   grain=document.createElement('canvas');grain.width=grain.height=256;
   const ctx=grain.getContext('2d');
   for(let j=0;j<32000;j++){ctx.fillStyle=j%2?'#f7ebd009':'#00000022';ctx.fillRect(rand(j)*256,rand(j+367)*256,1+rand(j+91)*2,.66)}
  }
  rect(0,0,W,H,c.createPattern(grain,'repeat'));
  const sheen=c.createLinearGradient(0,0,W,H);sheen.addColorStop(0,'#00000022');sheen.addColorStop(.32,'#dec28c16');sheen.addColorStop(.79,'#00000022');rect(0,0,W,H,sheen);
  for(let i of [-1,1])for(let j of [-1,1]){
    let x=X+i*W*.447,y=H*(.5+j*.405);
    line(x,y,x-i*U*.105,y,'#c9a45c88');line(x,y,x,y-j*U*.105,'#c9a45c88')
  }
 }
 function crest(){
  let f=ease((t-15.35)/4.43),lock=ease((t-19.37)/1.13),mobile=W<H;
  const r=U*(.342-.169*f),x=X-(mobile?0:W*.244*f),y=Y-(mobile?U*.25:0)*f;
  const a=.14+.16*(t-14)*(1-f)+.83*f;
  camera(x,y+r*.29,r*.638,a,.16+.21*f,.092*(1-f));
  const apex=project([0,1.22,0]),A=project([-1,0,1]),B=project([1,0,1]),C=project([1,0,-1]);
  // Use exactly the projected vertices for the relief and its construction lines.
  const blend=(a,b,k)=>[a[0]+k*(b[0]-a[0]),a[1]+k*(b[1]-a[1])];
  layer(ease((t-14.65)/1.4),()=>{
   seal(x,y,r);
   layer(1-lock*.83,()=>{
    for(let i of [-.618,0,.618]){line(x-r*1.27,y+r*i,x+r*1.27,y+r*i,'#c9a45c77');line(x+r*i,y-r*1.23,x+r*i,y+r*1.23,'#c9a45c77')}
    ring(x,y,r*.618,brass,.7,r*.618,T*ease((t-15)/2))
   })
  });
  const sweep=clamp((t-19.6)/1.35);
  for(const [u,v,k] of [[A,B,0],[B,C,1]]){
   const fill=metal(x-r+2*r*sweep-r*.69,r*1.38,k?['#79572e','#856337','#c9a45c','#8c6938','#634529']:['#b89451','#c9a45c','#f7ebd0','#c9a45c','#bd9757']);
   layer(1-ease((t-15.2)/2.5),()=>poly([apex,u,v],k?'#48341f':'#997540'));
   layer(lock*.89,()=>poly([apex,u,v],fill));
   poly([apex,u,v],null,brass,1+lock*1.25);
   for(let j=1;j<=38;j++){
    const q=j/39,l=blend(apex,u,q),b=blend(apex,v,q);
    line(...l,...b,j%5?'#f7ebd04d':'#f7ebd094',.7);
    if(j%3===0)line(apex[0],apex[1],...blend(u,v,q),'#0b0c1055',.7)
   }
  }
 }
 const inOut=u=>u<.5?4*u*u*u:1-(-2*u+2)**3/2;
 function engrave(){
  const mobile=W<H,cx=mobile?X:W*.63,cy=mobile?Y+U*.15:Y;
  const size=min(W*(mobile?.79:.46),H*1.14),s=size/450;
  const done=ease((t-28.3)/.93),end=ease((t-30.01)/1.64);
  layer(ease((t-19.3)/1.25)*(1-end),()=>{
   c.save();c.translate(cx,cy);c.scale(s,s);
   label('吉萨金字塔   ·   文明复兴档案',0,-93,19,ivory,'sans-serif');
   label('G I Z A     /     0 0 7 9',0,-62,13,brass);
   c.translate(-205,-36);c.lineCap='round';c.lineJoin='round';
   let elapsed=t-20.72;
   const total=strokes.reduce((a,b)=>a+sqrt(b[2]),0);
   for(const [path,shape,len] of strokes){
    const duration=7.44*sqrt(len)/total;
    if(elapsed<0)break;
    const distance=dt=>{let u=clamp(dt/duration);return len*(.36*u+.64*inOut(u))};
    const lead=distance(elapsed),tail=distance(elapsed-.5);
    c.setLineDash([len,len]);c.lineDashOffset=len-lead;
    c.lineWidth=2.7;c.strokeStyle=ivory;c.stroke(shape);
    c.lineDashOffset=len-tail;c.strokeStyle=metal(0,420,['#af8844','#ebcf8a','#b48b47','#d3ac60','#aa8547']);c.stroke(shape);
    c.setLineDash([]);c.lineDashOffset=0;
    if(elapsed<duration){
     const pt=path.getPointAtLength(lead);
     glow(pt.x,pt.y,10,ivory,.59);glow(pt.x,pt.y,3.8,ivory);
     for(let j=1;j<=6;j++){
      const f=(t*3+rand(j))%1,b=path.getPointAtLength(distance(elapsed-.17*f));
      layer(1-f,()=>rect(b.x+sin(j)*f*6,b.y-f*10,1.25,1.25,ivory))
     }
    }
    elapsed-=duration
   }
   c.restore();
   layer(done,()=>label('HERITAGE ARCHIVE   ·   VERIFIED',cx,cy+s*91,max(13,10*W/390/s*(mobile?1:0)),brass))
  });
  const w=min(W*.83,H*.94),yy=cy+47*s;
  const left=cx+221*s,right=W*.94;
  layer(ease((t-28.12)/.12),()=>{
   const p=left+(X-.46*w-left)*end,q=right+(X+.46*w-right)*end,y=yy+(Y+w*(-.136+1/33)-yy)*end;
   line(p,y,p+(q-p)*done,y,brass,1.3);
   if(done<1)glow(p+(q-p)*done,y,9,ivory)
  })
 }
 function archive(){
  if(t<14){
   glow(X,Y,U,'#92612b',.26);
   const id=Math.floor(t/2),f=t%2;
   const names=['THE GREAT WALL','GIZA','COLOSSEUM','TAJ MAHAL','ANGKOR WAT','ACROPOLIS','MACHU PICCHU'];
   layer(ease(f/.32)-ease((f-1.6)/.4),()=>{relic(id,.48+.4*f);label(names[id],X,H*.165,U*.026,brass,'serif')});
   layer(ease((f-1.25)/.66),()=>dust(800,brass,6));
   dust(220,brass);
   layer(1-ease(t/1.12),()=>{rect(0,0,W,H,slate);seal(X,Y,U*.172)})
  }else{
   layer(ease((t-14)/.55),()=>{tablet();layer(1-ease((t-30)/1.5),crest);engrave()})
  }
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
 function knowledgeOrbit(alpha){
  const radius=min(U*.263,W*.266),cy=H<W?H*.433:H*.412;
  const paths=[],letters=[];
  for(const [tilt,span,lift,speed,phrase,phase] of [
   [-.39,1.56,.31,.215,'KNOWLEDGE  MEMORY  SURVIVAL  RESILIENCE  ',.62],
   [.34,1.75,-.29,-.162,'CIVILIZATION  EARTH  HERITAGE  FUTURE  ',2.7]
  ]){
   function point(angle){
    const u=cos(angle),v=sin(angle)*lift,z=sin(angle)*sqrt(1-lift*lift);
    const k=radius*span/(1-.15*z);
    return {x:X+k*(u*cos(tilt)-v*sin(tilt)),y:cy+k*(u*sin(tilt)+v*cos(tilt)),z}
   }
   for(let side of [-1,1]){
    let path=new Path2D();
    for(let i=0;i<=128;i++){let p=point(side*i*PI/128);path.lineTo(p.x,p.y)}
    paths.push({path,side})
   }
   for(let j=0;j<phrase.length;j++){
    if(phrase[j]===' ')continue;
    let a=-T*j/phrase.length+phase+speed*(t-25);
    letters.push({...point(a),ch:phrase[j],tilt,j})
   }
  }
  letters.sort((a,b)=>a.z-b.z);
  function pass(front){
   for(const p of paths)if((p.side>0)===front){
    c.strokeStyle=front?'#9ce7ff32':'#6ec8e81f';c.lineWidth=max(.7,radius*.006);c.stroke(p.path)
   }
   c.textAlign='center';c.textBaseline='middle';
   for(let {x,y,z,ch,tilt,j} of letters){
    if((z>=0)!==front)continue;
    const size=radius*(.11+.038*z);
    layer((front?.57+.23*z:.39+.09*z)*(.43+.57*ease(abs(z)/.33)),()=>{
     c.translate(x,y);c.rotate(tilt);c.scale(.54+.46*abs(z),1);
     c.font=(front?'500 ':'300 ')+size+'px Arial';
     c.fillStyle=j%13===0?'#ead6a1':j%7===0?'#e7f7ff':front?'#9ce7ff':'#6ec8e8';
     c.shadowColor=front?'#58b1dc':'#427d9d';c.shadowBlur=size*(front?.32:.13);c.fillText(ch,0,0)
    })
   }
  }
  layer(alpha,()=>{pass(false);planet(X,cy,radius);pass(true)})
 }
 function assess(){
  const f=ease((t-6)/5),h=ease((t-22)/4),r=U*.305;
  glow(X,Y,U*.82,'#315680',.6);
  c.font='11px monospace';c.fillStyle='#bcecff';
  const dissolve=ease((t-24.65)/1.52);
  for(let j=0;j<(dissolve===1?0:W<800?1250:3200);j++){
   let v=rand(j)*2-1,a=j*2.39+m*.26,k=sqrt(1-v*v),z=cos(a)*k,b=1/(1-z*.32),q=(rand(j+18)+m*.21)%1;
   let u=X+r*((1-f)*k*sin(a)*b+f*cos(j)*(.55+q*q*2.8)),y=Y+r*((1-f)*v*b+f*sin(j)*(.55+q*q*2.8));
   if(h){let shape=1+.09*sin(11*a)+.11*abs(cos(a));u+=h*(X+r*k*cos(a)*shape*1.1-u);y+=h*(Y+r*v*.71*shape-y)}
   c.globalAlpha=(1-dissolve)*(.38+.29*z);c.fillText(String.fromCharCode(65+j%26),u,y)
  }c.globalAlpha=1;
  if(t<7)line(X-r,Y-r+2*r*t/7,X+r,Y-r+2*r*t/7,ice,2);
  if(t>7&&t<15)label(words[Math.floor((t-7)*.86)],X,Y,U*.047,ice);
  if(t>=15&&t<23){
   label(t<18?Math.floor(t*1417)%20001:'YOUR VOCABULARY — ?',X,Y,U*.045,ice);
   for(let j=0;j<3;j++)coin(X+(j-1)*U*.12,Y+U*.1,U*.047,m*2+j)
  }
  if(t<25)label(['INITIAL ASSESSMENT    40 QUESTIONS','EXTENDED ASSESSMENT    UP TO 120','INITIAL REWARD    500–20,000 NEC','BASE SUBSIDY    500 NEC'][min(3,Math.floor(t/6.75))],X,Y-U*.39,U*.023,aqua);
  if(dissolve)knowledgeOrbit(dissolve*(1-ease((t-29.7)/1.9)));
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
  if(i===1||i===6&&t<24.8){
   let a=ease((t-D+2)/2);ember(X+U*(1-a)*.32*sin(m*.48),Y+U*(1-a)*.26*cos(m*.57),1.2+a*2,i===2||i===3?aqua:gold)
  }
  if((i<2||i===5||i===6)&&t>D-.72)layer(ease((t-D+.72)/.72),()=>{rect(0,0,W,H,'#020408');ember(X,Y,3)});
  if(i===2)layer(max(1-ease(t/.75),ease((t-D+.66)/.66)),()=>rect(0,0,W,H,'#020408'));
  if(i===5)layer(1-ease(t/1.26),()=>{tablet();const w=min(W*.83,H*.94),y=Y+w*(-.136+1/33);line(X-.46*w,y,X+.46*w,y,brass,1.3)});
  if(i===1||i>5)layer(1-ease(t/.75),()=>{rect(0,0,W,H,'#020408');ember(X,Y,3)});
  c.restore()
 }
 return {draw,load,warm,dispose(){grain=vapor=null;releaseSurface();imgs={};planetCache=null;temp.width=temp.height=1;canvas.width=1}}
}