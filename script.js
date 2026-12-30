const $=id=>document.getElementById(id);
const gl=$('c').getContext('webgl2',{powerPreference:'high-performance'});
const sub=(a,b)=>[a[0]-b[0],a[1]-b[1],a[2]-b[2]],add=(a,b,s=1)=>[a[0]+b[0]*s,a[1]+b[1]*s,a[2]+b[2]*s],
dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2],
cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]],
norm=a=>{const l=Math.hypot(...a)||1;return a.map(v=>v/l)};
let seed=7;const rnd=(a=0,b=1)=>a+(b-a)*((seed=seed*16807%2147483647)/2147483647);
function prog(vs,fs){const p=gl.createProgram();
 for(const[t,s]of[[gl.VERTEX_SHADER,vs],[gl.FRAGMENT_SHADER,fs]]){const h=gl.createShader(t);
  gl.shaderSource(h,'#version 300 es\nprecision highp float;precision highp int;precision highp sampler2D;\n'+s);gl.compileShader(h);
  if(!gl.getShaderParameter(h,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(h));gl.attachShader(p,h)}
 gl.linkProgram(p);if(!gl.getProgramParameter(p,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(p));
 const c={};return{p,u:n=>c[n]??=gl.getUniformLocation(p,n)}}
function set(P,o){gl.useProgram(P.p);for(const k in o){const v=o[k],l=P.u(k);
 if(v.length==16)gl.uniformMatrix4fv(l,false,v);else if(v.length==3)gl.uniform3fv(l,v);else gl.uniform1f(l,v)}}
function vao(verts,inst){const v=gl.createVertexArray();gl.bindVertexArray(v);
 const buf=d=>{gl.bindBuffer(gl.ARRAY_BUFFER,gl.createBuffer());gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(d),gl.STATIC_DRAW)};
 if(verts.length){buf(verts);for(let i=0;i<3;i++){gl.enableVertexAttribArray(i);gl.vertexAttribPointer(i,3,gl.FLOAT,false,36,i*12)}}
 if(inst){buf(inst);for(let i=0;i<2;i++){gl.enableVertexAttribArray(3+i);gl.vertexAttribPointer(3+i,4,gl.FLOAT,false,32,i*16);gl.vertexAttribDivisor(3+i,1)}}
 return{v,n:verts.length/9,i:inst?inst.length/8:1}}
const draw=m=>{gl.bindVertexArray(m.v);gl.drawArraysInstanced(gl.TRIANGLES,0,m.n,m.i)};
/* bề mặt tham số dùng chung cho cá, đá, thân cây, tàu, địa hình */
function surf(o,nu,nv,f,c){const P=[];
 for(let i=0;i<=nu;i++)for(let j=0;j<=nv;j++){const u=i/nu,v=j/nv,e=.001;
  const n=cross(sub(f(Math.min(u+e,1),v),f(Math.max(u-e,0),v)),sub(f(u,v+e),f(u,v-e)));
  P.push([...f(u,v),...norm(n),...c])}
 for(let i=0;i<nu;i++)for(let j=0;j<nv;j++){const a=i*(nv+1)+j,b=a+nv+1;for(const k of[a,b,a+1,a+1,b,b+1])o.push(...P[k])}}
function tube(o,p,q,r0,r1,c,s=7){const d=sub(q,p),a=norm(cross(d,Math.abs(norm(d)[1])>.9?[1,0,0]:[0,1,0])),b=norm(cross(d,a));
 surf(o,1,s,(u,v)=>{const r=r0+(r1-r0)*u,t=v*6.2832;return add(add(add(p,d,u),a,Math.cos(t)*r),b,Math.sin(t)*r)},c)}
function rock(o,p,R,nu,nv,c){const k=rnd(0,6);surf(o,nu,nv,(u,v)=>{const t=.01+u*3.12,h=v*6.2832,
 r=R*(1+.22*Math.sin(3*h+k)*Math.sin(4*t+k)+.1*Math.sin(7*h)*Math.sin(9*t+k));
 return[p[0]+r*Math.sin(t)*Math.cos(h),p[1]+r*.75*Math.cos(t),p[2]+r*Math.sin(t)*Math.sin(h)]},c)}
const mul=(a,b)=>b.map((_,i)=>[0,1,2,3].reduce((s,k)=>s+a[k*4+i%4]*b[(i>>2)*4+k],0));
function cam(E,f,fov){const F=norm(f),r=norm(cross(F,[0,1,0])),u=cross(r,F),t=Math.tan(fov/2),a=16/9,n=.3,z=600;
 const V=[r[0],u[0],-F[0],0,r[1],u[1],-F[1],0,r[2],u[2],-F[2],0,-dot(r,E),-dot(u,E),dot(F,E),1];
 const P=[1/t/a,0,0,0,0,1/t,0,0,0,0,(z+n)/(n-z),-1,0,0,2*z*n/(n-z),0];
 return{E,F,R:r.map(v=>v*t*a),U:u.map(v=>v*t),VP:mul(P,V)}}
const FULL=`out vec2 q;void main(){q=vec2((gl_VertexID<<1)&2,gl_VertexID&2)*2.-1.;gl_Position=vec4(q,0,1);}`;
const ATTR=`layout(location=0)in vec3 P;layout(location=1)in vec3 N;layout(location=2)in vec3 C;layout(location=3)in vec4 A;layout(location=4)in vec4 B;`;
const NOISE=`float hs(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
float ns(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(hs(i),hs(i+vec2(1,0)),f.x),mix(hs(i+vec2(0,1)),hs(i+1.),f.x),f.y);}`;

/* ===== FISH TANK ===== */
function fishTank(){seed=7;
 const WATER=`uniform vec3 E;uniform float T;
 vec3 water(vec3 c,vec3 N,vec3 W,float gloss){vec3 V=normalize(E-W),S=normalize(vec3(.3,1,.2));
  float ca=pow(1.-abs(sin(W.x*.9+T+sin(W.z*.7-T*.6)*2.)),4.)*max(N.y,0.);
  float spec=pow(max(dot(reflect(-S,N),V),0.),24.)*gloss,rim=pow(1.-max(dot(N,V),0.),3.);
  vec3 r=c*(vec3(.3,.48,.56)+max(dot(N,S),0.)*vec3(.75,.85,.85)+ca*.6)+spec+rim*vec3(.04,.18,.22);
  return mix(r,vec3(.14,.47,.58),1.-exp(-length(E-W)*.022));}`;
 const fish=prog(ATTR+`uniform mat4 VP;uniform float T;out vec3 W,n,L;out float part,kind;
 void main(){float a=A.z+T*A.w;vec3 f=vec3(-sin(a),0,cos(a)),s=cross(f,vec3(0,1,0));mat3 M=mat3(f,vec3(0,1,0),s);
  vec3 p=P;p.z+=sin(P.x*7.-T*9.+B.z)*(.5-P.x)*.07;
  W=vec3(cos(a)*A.x,A.y+sin(T*.7+B.z)*.35,sin(a)*A.x)+M*p*B.x;n=M*N;L=P;part=C.x;kind=B.y;gl_Position=VP*vec4(W,1);}`,
 `in vec3 W,n,L;in float part,kind;out vec4 O;`+WATER+`
 void main(){vec3 N=normalize(n);if(dot(N,E-W)<0.)N=-N;float back=smoothstep(-.02,.09,L.y);vec3 c;
  if(kind<.5){c=mix(vec3(.84,.88,.92),vec3(.07,.12,.25),back);c*=1.-.55*step(.4,sin(L.y*150.))*step(L.y,0.)*step(L.x,.25);}
  else if(kind<1.5){vec2 q=L.xy*vec2(38,48);q.x+=mod(floor(q.y),2.)*.5;c=mix(vec3(.98,.55,.45),vec3(.72,.09,.07),smoothstep(-.1,.08,L.y))*(1.18-length(fract(q)-.5)*.55);}
  else if(kind<2.5)c=mix(vec3(.25,.45,.7),vec3(.02,.08,.27),back);
  else c=mix(vec3(.82,.86,.82),vec3(.22,.36,.38),back);
  if(part>.5)c*=.65+.2*sin((L.x+L.y)*180.);
  float e=length(L.xy-vec2(.4,.015));if(e<.024&&part<.5)c=e<.013?vec3(0):vec3(.95,.88,.6);
  O=vec4(water(c,N,W,.6),1);}`);
 const mesh=(nu,nv)=>{const o=[];
  surf(o,nu,nv,(u,v)=>{const h=.16*Math.pow(Math.max(0,Math.sin(Math.PI*Math.pow(u*.99,.8))),.8)+.018*(1-u),t=v*6.2832;
   return[u*.85-.35,h*Math.cos(t),h*.5*Math.sin(t)]},[0,0,0]);
  const fin=(...p)=>p.forEach(v=>o.push(...v,0,0,1,1,0,0));
  fin([-.33,0,0],[-.57,.18,0],[-.45,0,0]);fin([-.33,0,0],[-.45,0,0],[-.57,-.18,0]);
  fin([.2,.13,0],[-.02,.25,0],[-.16,.08,0]);fin([.08,-.13,0],[-.09,-.21,0],[-.15,-.07,0]);
  for(const s of[1,-1])fin([.2,-.03,.075*s],[.02,-.11,.16*s],[.08,-.01,.082*s]);
  return o};
 const school=(n,r0,r1,y0,y1,s0,s1,kind)=>{const d=[];for(let i=0;i<n;i++){const r=rnd(r0,r1);
  d.push(r,rnd(y0,y1),rnd(0,6.2832),rnd(1.2,2)/r,rnd(s0,s1),kind(),rnd(0,6.28),0)}return d};
 const big=vao(mesh(16,12),school(1400,4.5,15,-1.5,7,.8,1.9,()=>{const k=rnd();return k<.45?0:k<.85?1:2}));
 const small=vao(mesh(6,6),school(12600,13,24,-1.2,3.5,.35,.5,()=>3));
 const o=[];
 surf(o,70,70,(u,v)=>{const x=(u-.5)*100,z=(v-.5)*100;return[x,-6+Math.sin(x*.3)*Math.cos(z*.27)*1.1+Math.sin(x*1.3+z*.8)*.2,z]},[.25,.62,.62]);
 const at=(r0,r1)=>{const a=rnd(0,6.28),r=rnd(r0,r1);return[Math.cos(a)*r,-6,Math.sin(a)*r]};
 for(let i=0;i<55;i++)rock(o,at(12,38),rnd(.8,3),10,14,[.26,.55,.53]);
 const coral=(p,d,l,r,k)=>{const q=add(p,d,l);tube(o,p,q,r,r*.7,[.95,.16,.22],5);
  if(k)for(const s of[-1,1])coral(q,norm([d[0]+s*rnd(.3,.8),d[1],d[2]+rnd(-.5,.5)]),l*.78,r*.7,k-1)};
 for(let i=0;i<34;i++)coral(at(9,28),[0,1,0],rnd(.6,1.3),.17,3);
 for(let i=0;i<14;i++){const p=at(24,30);tube(o,p,add(p,[0,1,0],rnd(3,8)),.45,.4,[.8,.86,.82],12);rock(o,p,.8,5,8,[.6,.7,.68])}
 for(const a of[.55,3.6]){const c=Math.cos(a)*21,s=Math.sin(a)*21,at2=(x,y,z)=>[c-x*Math.sin(a)+z*Math.cos(a),y-4,s+x*Math.cos(a)+z*Math.sin(a)];
  surf(o,20,12,(u,v)=>{const t=.02+u*.96,w=2*Math.sqrt(Math.sin(Math.PI*t));return at2((t-.5)*12,Math.pow(2*t-1,4)*1.6-w*Math.sin(v*3.1416),w*Math.cos(v*3.1416))},[.13,.2,.18]);
  for(const x of[-2,2])tube(o,at2(x,-1,0),at2(x,5,0),.18,.1,[.15,.2,.18])}
 const scene=vao(o);
 const solid=prog(ATTR+`uniform mat4 VP;out vec3 W,n,c;void main(){W=P;n=N;c=C;gl_Position=VP*vec4(P,1);}`,
 `in vec3 W,n,c;out vec4 O;`+WATER+NOISE+`void main(){vec3 N=normalize(n);if(dot(N,E-W)<0.)N=-N;
  O=vec4(water(c*(.65+.45*ns(W.xz*3.+W.y*2.)+.2*ns(W.xy*11.)),N,W,.1),1);}`);
 const sky=prog(FULL,`in vec2 q;uniform vec3 R,U,F;uniform float T;out vec4 O;
 void main(){vec3 d=normalize(F+R*q.x+U*q.y);float az=atan(d.z,d.x),el=asin(d.y),k=az/6.28318;
  vec3 c=mix(vec3(.14,.47,.58),vec3(.3,.76,.92),smoothstep(0.,.8,d.y));
  if(el>.28){float fr=max(smoothstep(.42,.47,abs(fract(k*24.)-.5)),smoothstep(.42,.47,abs(fract(el*8.)-.5)));
   fr=max(fr,.5*smoothstep(.45,.49,abs(fract(k*48.+el*9.)-.5)));
   c=mix(c*1.22,c*.45,fr);c+=smoothstep(1.,1.5,el)*vec3(.25,.4,.4);}
  else c*=.82+.18*step(.18,abs(fract(k*20.)-.5));
  c+=vec3(.12,.22,.25)*max(d.y,0.)*max(0.,sin(az*13.+T*.7)*sin(az*7.-T*.4));O=vec4(c,1);}`);
 const empty=gl.createVertexArray();
 return t=>{const a=t*.07+1.2,C=cam([0,-1,0],[Math.cos(a),.22,Math.sin(a)],1.13);
  gl.bindFramebuffer(gl.FRAMEBUFFER,null);gl.viewport(0,0,1920,1080);gl.disable(gl.BLEND);gl.disable(gl.DEPTH_TEST);
  set(sky,{R:C.R,U:C.U,F:C.F,T:t});gl.bindVertexArray(empty);gl.drawArrays(gl.TRIANGLES,0,3);
  gl.enable(gl.DEPTH_TEST);gl.clear(gl.DEPTH_BUFFER_BIT);
  set(solid,{VP:C.VP,E:C.E,T:t});draw(scene);set(fish,{VP:C.VP,E:C.E,T:t});draw(big);draw(small)}}

/* ===== MEGA FOREST ===== */
function forest(){seed=11;
 const px=z=>Math.sin(z*.05)*3.5;
 const gy=(x,z)=>{const d=x-px(z);return Math.min(9,Math.max(0,Math.abs(d)-2.5)*(d<0?.2:.09))+Math.sin(x*.4)*Math.cos(z*.31)*.3};
 const trees=[];for(const[dx,z,h,w]of[[6,-13,28,2.2],[-6.5,-19,24,1.2],[9,-24,26,1.7],[-7,-8,22,1.5]])trees.push(px(z)+dx,gy(px(z)+dx,z)-.3,z,h,rnd(0,6),w,0,0);
 while(trees.length<25000*8){const x=rnd(-180,180),z=rnd(-540,60);if(Math.abs(x-px(z))<6)continue;
  trees.push(x,gy(x,z)-.3,z,rnd(12,24),rnd(0,6.28),rnd(.7,1.4),0,0)}
 const trunk=[];tube(trunk,[0,0,0],[0,1,0],.024,.004,[0,0,0],8);
 const leaves=[];for(let i=0;i<40;i++){const h=.3+.7*i/40,a=i*2.39996,l=(1.03-h)*.25+.035,c=Math.cos(a),s=Math.sin(a),w=l*.42,
  n=[c*.4,.9,s*.4],tip=[c*l,h-l*.4,s*l];
  leaves.push(0,h,0,...n,0,.5,0, tip[0]-s*w,tip[1],tip[2]+c*w,...n,1,0,0, tip[0]+s*w,tip[1],tip[2]-c*w,...n,1,1,0)}
 const tm=vao(trunk,trees),lm=vao(leaves,trees);
 const rk=[];rock(rk,[0,0,0],1,10,14,[0,0,0]);
 const rocks=[];for(let i=0;i<2500;i++){const z=rnd(-130,8),x=px(z)+(i%3?rnd(-14,14):rnd(-3,3)),s=rnd()<.04?rnd(1,1.9):rnd(.12,.6);
  if(Math.abs(x-px(z))<2.5&&s>.7)continue;rocks.push(x,gy(x,z)+s*.2,z,s,rnd(0,6.28),rnd(.8,1.5),0,0)}
 const rm=vao(rk,rocks);
 const gr=[];surf(gr,100,220,(u,v)=>{const t=u*2-1,z=v*600-540,x=px(z)+t*Math.abs(t)*180;return[x,gy(x,z),z]},[0,0,0]);
 const gm=vao(gr);
 const geo=prog(ATTR+`uniform mat4 M;uniform float T;uniform int K;out vec3 W,n,c;
 void main(){float cs=cos(B.x),sn=sin(B.x);mat3 Y=mat3(cs,0,-sn,0,1,0,sn,0,cs);float w=K==1?.7+.3*B.y:B.y;vec3 p=Y*(P*vec3(w,1,w))*A.w;
  if(K==1){p.x+=sin(T*1.7+A.x*.3+p.y*.4)*.3*C.x;p.z+=cos(T*1.3+A.z*.3)*.2*C.x;p.y+=sin(T*5.+p.x*3.+A.z)*.09*C.x;}
  W=A.xyz+p;n=Y*N;c=C;gl_Position=M*vec4(W,1);}`,
 `in vec3 W,n,c;uniform int K;uniform vec3 E;layout(location=0)out vec4 G0;layout(location=1)out vec4 G1;`+NOISE+`
 void main(){vec3 N=normalize(n),col;float a=0.;if(dot(N,E-W)<0.)N=-N;
  if(K==1){float u=c.x,s=abs(c.y-.5)/max(u*.5,.001);if(s>1.-u*u*u*.8||(s>.13&&fract(u*11.-s*2.5)>.64))discard;
   col=mix(vec3(.07,.13,.055),vec3(.34,.42,.15),ns(W.xz*.4)*.6+u*.4);a=1.;}
  else if(K==0){float b=ns(vec2(atan(N.z,N.x)*14.,W.y*1.6))*.7+ns(vec2(atan(N.z,N.x)*40.,W.y*7.))*.3;
   col=mix(vec3(.07,.05,.035),vec3(.42,.32,.22),b);col=mix(col,vec3(.17,.22,.05),smoothstep(.55,.75,ns(W.xy*1.2+W.z*.7)));}
  else{float g=ns(W.xz*5.)*.6+ns(W.xz*21.+W.y*9.)*.4;
   col=K==2?vec3(.36,.35,.3)*(.45+g):mix(vec3(.11,.08,.05),vec3(.33,.26,.16),g);
   col=mix(col,vec3(.15,.2,.05),smoothstep(.55,.95,N.y)*smoothstep(.45,.65,ns(W.xz*1.4)));
   if(K==3&&ns(W.xz*.55)>.55){vec2 v=fract(W.xz*7.)-.5;float h=hs(floor(W.xz*7.));
    if(length(v)<.3+.15*cos(3.*atan(v.y,v.x)+h*6.))col=vec3(.24,.4,.17)*(.7+h*.6);}
   N=normalize(N+(vec3(ns(W.xz*8.),ns(W.yz*8.),ns(W.xy*8.))-.5)*.5);}
  G0=vec4(col,a);G1=vec4(N*.5+.5,1);}`);
 const tex=(f,w,h)=>{const t=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D,t);gl.texStorage2D(gl.TEXTURE_2D,1,f,w,h);
  for(const[k,v]of[['MIN_FILTER','NEAREST'],['MAG_FILTER','NEAREST'],['WRAP_S','CLAMP_TO_EDGE'],['WRAP_T','CLAMP_TO_EDGE']])gl.texParameteri(gl.TEXTURE_2D,gl['TEXTURE_'+k],gl[v]);return t};
 const g0=tex(gl.RGBA8,1920,1080),g1=tex(gl.RGBA8,1920,1080),dz=tex(gl.DEPTH_COMPONENT24,1920,1080),sm=tex(gl.DEPTH_COMPONENT24,2048,2048);
 const fbo=(colors,d)=>{const f=gl.createFramebuffer();gl.bindFramebuffer(gl.FRAMEBUFFER,f);
  colors.forEach((t,i)=>gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0+i,gl.TEXTURE_2D,t,0));
  gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.DEPTH_ATTACHMENT,gl.TEXTURE_2D,d,0);
  gl.drawBuffers(colors.length?colors.map((_,i)=>gl.COLOR_ATTACHMENT0+i):[gl.NONE]);return f};
 const GB=fbo([g0,g1],dz),SB=fbo([],sm);
 const DEPTH=`uniform sampler2D g0,g1,dz;uniform vec3 E,R,U,F;float lin(float d){return 360./(600.3-(2.*d-1.)*599.7);}`;
 const comp=prog(FULL,`in vec2 q;out vec4 O;uniform sampler2D sm;uniform vec3 S;uniform mat4 LM;`+DEPTH+NOISE+`
 float lit(vec3 p){vec3 c=(LM*vec4(p,1)).xyz*.5+.5;if(any(greaterThan(abs(c-.5),vec3(.5))))return 1.;return step(c.z-.0015,texture(sm,c.xy).r);}
 void main(){vec2 uv=q*.5+.5;float d=texture(dz,uv).r,z=lin(d);vec3 ray=F+R*q.x+U*q.y,p=E+ray*z,rd=normalize(ray);
  float dist=d<1.?length(ray)*z:300.,mu=max(dot(rd,S),0.);
  vec4 a=texture(g0,uv);vec3 N=texture(g1,uv).xyz*2.-1.;
  float sh=0.;for(int i=0;i<4;i++)sh+=lit(p+N*.15+vec3(float(i&1)-.5,0,float(i>>1)-.5)*.12)*.25;
  float dif=max(dot(N,S),0.)+a.a*.4*max(dot(-N,S),0.);
  vec3 col=a.rgb*(vec3(.27,.33,.34)*(.7+.3*N.y)+dif*sh*vec3(2.5,2.15,1.6));
  float v=0.,st=min(dist,60.)/24.,j=hs(gl_FragCoord.xy);for(int i=0;i<24;i++)v+=lit(E+rd*(float(i)+j)*st)/24.;
  vec3 fog=mix(vec3(.19,.25,.23),vec3(.8,.82,.68),pow(mu,2.)*.8+.15);
  col=d<1.?mix(col,fog,1.-exp(-max(dist-8.,0.)*.017)):fog*1.15;
  col+=vec3(.95,.85,.6)*v*(1.-exp(-dist*.03))*.22;
  col=col/(1.+col*.25);col*=1.-.28*dot(q,q)*.6;O=vec4(pow(col,vec3(.95)),1);}`);
 const li=[];for(let i=0;i<1500;i++){const z=rnd(-90,4),x=px(z)+rnd(-14,14),w=rnd()<.6,s=rnd(.25,.55);
  li.push(x,gy(x,z)+rnd(.3,3.5),z,rnd(0,6.28),s,s*(w?.75:1),s*(w?.32:.45),rnd(1.2,2.6))}
 const lv=vao([],li);
 const lights=prog(`layout(location=3)in vec4 A;layout(location=4)in vec4 B;uniform vec3 E,R,U,F;uniform float T;flat out vec3 lp;flat out vec4 lc;
 void main(){lp=A.xyz+vec3(sin(T+A.w),sin(T*1.7+A.w)*.4,cos(T*.8+A.w))*.5;lc=B;vec3 v=lp-E;float z=dot(v,F);
  vec2 k=vec2(gl_VertexID&1,gl_VertexID>>1)*2.-1.,q=k;
  if(z>B.w)q=vec2(dot(v,R)/dot(R,R),dot(v,U)/dot(U,U))/z+k*B.w*1.3/z/vec2(length(R),length(U));
  gl_Position=z<-B.w?vec4(2,2,2,1):vec4(q,0,1);}`,
 `flat in vec3 lp;flat in vec4 lc;out vec4 O;`+DEPTH+`
 void main(){vec2 uv=gl_FragCoord.xy/vec2(1920,1080),s=uv*2.-1.;vec3 ray=F+R*s.x+U*s.y;float z=lin(texture(dz,uv).r);
  vec3 l=lp-(E+ray*z);float d=length(l),at=max(1.-d/lc.w,0.);
  vec3 col=texture(g0,uv).rgb*lc.rgb*at*at*abs(dot(texture(g1,uv).xyz*2.-1.,l/max(d,.001)))*2.5;
  float zl=dot(lp-E,F);if(zl>.5&&zl<z){float g=length(E+ray*zl-lp);col+=lc.rgb*exp(-g*g*1400.);}
  O=vec4(col*exp(-z*.025),0);}`);
 const empty=gl.createVertexArray(),S=norm([.55,.7,-.3]);
 const world=(M,t,E)=>{set(geo,{M,T:t,E});const k=v=>gl.uniform1i(geo.u('K'),v);k(0);draw(tm);k(1);draw(lm);k(2);draw(rm);k(3);draw(gm)};
 return t=>{const z=-t*1.1,E=[px(z),2.4+gy(px(z),z),z],C=cam(E,[px(z-12)-px(z),.7,-12],1.02);
  const c=[E[0],0,z-30],Fl=S.map(v=>-v),r=norm(cross(Fl,[0,1,0])),u=cross(r,Fl),s=50,D=100;
  const LM=[r[0]/s,u[0]/s,Fl[0]/D,0,r[1]/s,u[1]/s,Fl[1]/D,0,r[2]/s,u[2]/s,Fl[2]/D,0,-dot(r,c)/s,-dot(u,c)/s,-dot(Fl,c)/D,1];
  gl.vertexAttrib4f(3,0,0,0,1);gl.vertexAttrib4f(4,0,1,0,0);
  gl.disable(gl.BLEND);gl.enable(gl.DEPTH_TEST);
  gl.bindFramebuffer(gl.FRAMEBUFFER,SB);gl.viewport(0,0,2048,2048);gl.clear(gl.DEPTH_BUFFER_BIT);world(LM,t,E);
  gl.bindFramebuffer(gl.FRAMEBUFFER,GB);gl.viewport(0,0,1920,1080);gl.clearColor(0,0,0,0);gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);world(C.VP,t,E);
  gl.bindFramebuffer(gl.FRAMEBUFFER,null);gl.disable(gl.DEPTH_TEST);
  [g0,g1,dz,sm].forEach((x,i)=>{gl.activeTexture(gl.TEXTURE0+i);gl.bindTexture(gl.TEXTURE_2D,x)});
  const use=(P,o)=>{set(P,o);['g0','g1','dz','sm'].forEach((n,i)=>gl.uniform1i(P.u(n),i))};
  const V={E,R:C.R,U:C.U,F:C.F};
  use(comp,{...V,S,LM});gl.bindVertexArray(empty);gl.drawArrays(gl.TRIANGLES,0,3);
  gl.enable(gl.BLEND);gl.blendFunc(gl.ONE,gl.ONE);use(lights,{...V,T:t});
  gl.bindVertexArray(lv.v);gl.drawArraysInstanced(gl.TRIANGLE_STRIP,0,4,1500);gl.activeTexture(gl.TEXTURE0)}}

/* ===== MEGA CITY ===== */
function city(){seed=23;
 const box=(o,a,b,col)=>{for(let k=0;k<3;k++)for(const s of[0,1]){const n=[0,0,0],i=(k+1)%3,j=(k+2)%3;n[k]=s*2-1;
  for(const[u,v]of[[0,0],[1,0],[0,1],[0,1],[1,0],[1,1]]){const p=[];p[k]=s?b[k]:a[k];p[i]=u?b[i]:a[i];p[j]=v?b[j]:a[j];o.push(...p,...n,col,0,0)}}};
 const bm=[],cm=[],road=[],bi=[],signs=[],ci=[];
 box(bm,[-.5,0,-.5],[.5,1,.5],0);box(cm,[-.9,.3,-2],[.9,.9,2],0);box(cm,[-.75,.9,-1],[.75,1.45,.9],1);
 for(const[x,z]of[[-900,100],[900,100],[-900,-1700],[-900,-1700],[900,100],[900,-1700]])road.push(x,0,z,0,1,0,0,0,0);
 for(let i=0;i<100;i++)for(let j=0;j<100;j++){const s=i<50?-1:1,k=i%50,w=rnd(7,10),d=rnd(10,14),
  h=k?rnd(10,45)+(rnd()<.07?45:0):rnd(12,34);bi.push(s*(11+k*16),0,-j*16,h,w,d,rnd(),0);
  if(!k)for(let m=0;m<2;m++)if(rnd()<.7)signs.push(s*(10.1-w/2),rnd(3.5,11),-j*16+d*(m*.6-.3),rnd(2.6,7),1.6,.2,rnd(),1)}
 for(let i=0;i<5000;i++){const st=i<500?0:Math.round(rnd(-6,6)),dir=i%2?1:-1,
  x=st?Math.sign(st)*(19+(Math.abs(st)-1)*16)+dir*1.1:dir*2.1;ci.push(x,0,rnd(0,1600),-dir*rnd(6,16),rnd(),0,0,2)}
 const B=vao(bm,bi),Sg=vao(bm,signs),Car=vao(cm,ci),Road=vao(road);
 const LAMP=NOISE+`vec3 neon(float h){return h<.4?vec3(1,.08,.55):h<.6?vec3(.6,.22,1):h<.8?vec3(.08,.8,1):vec3(1,.38,.05);}
 vec3 lamp(float x,float z){return x>-2.&&x<1.?vec3(1,.78,.55):neon(hs(vec2(x,z)));}`;
 const main=prog(ATTR+`uniform mat4 VP;uniform float T,flip;out vec3 W,n,L;out float part;flat out vec4 b;
 void main(){vec3 p=P*vec3(B.x,A.w,B.y),o=A.xyz;b=B;
  if(abs(B.w-2.)<.5){p=P;o.z=mod(A.z+T*A.w,1600.)-1590.;b.y=sign(A.w);}
  if(B.w>2.5)p=P;
  L=p;W=o+p;n=N;part=C.x;gl_Position=VP*vec4(W.x,W.y*flip,W.z,1);}`,
 `in vec3 W,n,L;in float part;flat in vec4 b;uniform vec3 E;uniform mat4 LM;uniform sampler2D sm;out vec4 O;`+LAMP+`
 void main(){vec3 N=n,base=vec3(.05),glow=vec3(0);float al=1.;
  if(b.w<.5){float u=abs(N.x)>.5?W.z:W.x;vec2 g=vec2(u/1.5,W.y/2.2),id=floor(g),f=fract(g);float r=hs(id+b.z*37.);
   base=vec3(.11,.11,.13)*(.5+ns(g*2.5)*.8)*(.7+b.z*.7);
   if(abs(N.y)<.5){if(abs(f.x-.5)<.32&&abs(f.y-.52)<.27){base=vec3(.025);
      if(r>.83)glow=mix(vec3(1,.58,.22),vec3(.3,.75,.7),step(.93,r))*(.25+.6*hs(id.yx));}
    float sh=hs(vec2(floor(u/5.),b.z));if(W.y<3.4&&W.y>.4&&sh>.45)glow=neon(hs(vec2(sh,3)))*.55*step(.12,fract(u/1.25))*(.5+.5*step(2.6,W.y));
    if(abs(f.y-.05)<.05)base*=2.;}}
  else if(b.w<1.5){vec3 c=neon(b.z);vec2 g=vec2(L.x/1.35+.5,L.y/1.35),q=fract(g)*5.,id=floor(q)+floor(g)*7.+b.z*91.;
   float st=step(.45,hs(id))*step(abs(fract(q.y)-.5),.2)+step(.65,hs(id+5.))*step(abs(fract(q.x)-.5),.18);
   st*=step(abs(fract(g.x)-.5),.38)*step(abs(fract(g.y)-.5),.4);base=vec3(0);
   glow=abs(N.z)>.5?c*(.14+min(st,1.)*1.5+step(.68,abs(L.x))*1.2)+min(st,1.)*.35:c*.6;}
  else if(b.w<2.5){base=part>.5?vec3(.03,.04,.06):mix(vec3(.05,.1,.3),vec3(.4,.05,.07),step(.5,b.x));
   if(abs(N.z)>.5&&abs(L.x)>.4&&abs(L.y-.7)<.12)glow=N.z*b.y>0.?vec3(1.3,1.25,1.1):vec3(1.3,.04,.02);}
  else{float x=abs(W.x),z=mod(-W.z,64.);base=vec3(.09)*(.6+ns(W.xz*9.)*.5+ns(W.xz*.8)*.4);
   if(x>4.6){vec2 t=fract(W.xz*1.4);base*=.7+.5*step(.06,min(t.x,t.y));if(x<4.9)base=vec3(.25);}
   else{if(abs(x-4.2)<.07||abs(x-4.)<.05)base=vec3(.6,.4,.03);
    if(x<.08&&fract(W.z/6.)<.55)base=vec3(.55);
    if(z<4.&&fract(W.x/1.1)<.5)base=vec3(.6)*(.6+ns(W.xz*5.)*.5);}
   al=mix(.84,.42,smoothstep(.48,.68,ns(W.xz*.35)));}
  vec3 S=normalize(vec3(.45,.8,.35)),s=(LM*vec4(W,1)).xyz*.5+.5;
  float lit=any(greaterThan(abs(s-.5),vec3(.5)))?1.:step(s.z-.0015,texture(sm,s.xy).r);
  vec3 col=base*(vec3(.22,.27,.36)+max(dot(N,S),0.)*lit*vec3(.5,.65,.9));
  float ix=floor((W.x-5.)/10.),iz=floor(-W.z/16.);
  for(int i=0;i<2;i++)for(int j=0;j<2;j++){float gx=ix+float(i),gz=iz+float(j);if(gx<-10.||gx>9.||gz<0.||gz>99.)continue;
   vec3 l=vec3(gx*10.+5.,6,-gz*16.)-W;float at=max(1.-length(l/vec3(10,12,16)),0.);
   col+=(base+.012)*lamp(gx,gz)*at*at*max(dot(N,normalize(l)),0.)*9.;}
  float d=length(E-W);col=mix(col+glow,vec3(.045,.11,.12)+glow*.25,1.-exp(-d*.008));O=vec4(col,al);}`);
 const dots=prog(`uniform mat4 VP;uniform vec3 E;out vec3 c;`+LAMP+`
 void main(){float x=float(gl_VertexID%20)-10.,z=float(gl_VertexID/20);vec3 p=vec3(x*10.+5.,6,-z*16.);
  gl_Position=VP*vec4(p,1);gl_PointSize=min(900./gl_Position.w,64.);c=lamp(x,z)*exp(-length(E-p)*.01);}`,
 `in vec3 c;out vec4 O;void main(){float a=length(gl_PointCoord-.5)*2.;O=vec4(c*(exp(-a*a*7.)*.5+smoothstep(.25,.1,a)),0);}`);
 const sm=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D,sm);gl.texStorage2D(gl.TEXTURE_2D,1,gl.DEPTH_COMPONENT24,2048,2048);
 gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.NEAREST);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.NEAREST);
 const fb=gl.createFramebuffer();gl.bindFramebuffer(gl.FRAMEBUFFER,fb);gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.DEPTH_ATTACHMENT,gl.TEXTURE_2D,sm,0);gl.drawBuffers([gl.NONE]);
 const empty=gl.createVertexArray(),all=()=>{draw(B);draw(Sg);draw(Car)};
 return t=>{const z=-t*8-4,C=cam([0,5,z],[Math.sin(t*.25)*.12,.09,-1],1.08);
  const S=norm([.45,.8,.35]),F=S.map(v=>-v),r=norm(cross(F,[0,1,0])),u=cross(r,F),c=[0,0,z-60],s=90,D=200;
  const LM=[r[0]/s,u[0]/s,F[0]/D,0,r[1]/s,u[1]/s,F[1]/D,0,r[2]/s,u[2]/s,F[2]/D,0,-dot(r,c)/s,-dot(u,c)/s,-dot(F,c)/D,1];
  gl.vertexAttrib4f(3,0,0,0,1);gl.vertexAttrib4f(4,1,1,0,3);
  gl.disable(gl.BLEND);gl.enable(gl.DEPTH_TEST);gl.bindTexture(gl.TEXTURE_2D,null);
  gl.bindFramebuffer(gl.FRAMEBUFFER,fb);gl.viewport(0,0,2048,2048);gl.clear(gl.DEPTH_BUFFER_BIT);
  set(main,{VP:LM,LM,E:C.E,T:t,flip:1});all();
  gl.bindFramebuffer(gl.FRAMEBUFFER,null);gl.bindTexture(gl.TEXTURE_2D,sm);gl.viewport(0,0,1920,1080);
  gl.clearColor(.045,.11,.12,1);gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);
  set(main,{VP:C.VP,flip:-1});all();
  gl.enable(gl.BLEND);gl.blendFunc(gl.SRC_ALPHA,gl.ONE_MINUS_SRC_ALPHA);set(main,{flip:1});draw(Road);
  gl.disable(gl.BLEND);all();
  gl.enable(gl.BLEND);gl.blendFunc(gl.ONE,gl.ONE);gl.depthMask(false);set(dots,{VP:C.VP,E:C.E});
  gl.bindVertexArray(empty);gl.drawArrays(gl.POINTS,0,2000);gl.depthMask(true)}}

/* ===== NEON TUNNEL ===== */
function tunnel(){
 const bg=prog(FULL,`in vec2 q;uniform vec3 R,U,F;uniform float D;out vec4 O;`+NOISE+`
 void main(){vec3 d=normalize(F+R*q.x+U*q.y);float wall=6.3/max(length(d.xy),.001),fl=d.y<0.?-3./d.y:1e9,t=min(wall,fl);
  vec3 p=d*t;float z=D-p.z,k=floor(z/10.+.5),dz=abs(z-k*10.);
  vec3 nc=mod(k,3.)==1.?vec3(.1,.55,1):vec3(.65,.1,1),c;
  if(fl<wall){vec2 g=fract(vec2(p.x/1.6,z/2.5));c=vec3(.008,.005,.022)*step(.03,min(g.x,g.y));
   float curve=abs(dz-p.x*p.x*.12);c+=nc*(exp(-curve*curve*2.)*.2+.015);
   c+=vec3(.7,.1,1)*exp(-abs(abs(p.x)-2.6)*22.)*.9;
   if(abs(p.x)<.22&&fract(z/4.)<.7)c+=vec3(.03,.25,.5)*(.5+step(.9,hs(vec2(floor(z/4.),1))));}
  else{vec2 g=vec2(atan(p.y,p.x)*7.6,z/1.7),f=fract(g);float h=hs(floor(g));
   c=vec3(.018,.008,.05)*(.3+h*1.6)*step(.06,min(f.x,f.y));c+=nc*exp(-dz*dz*.3)*(.05+h*.2);
   if(h>.93&&abs(f.y-.5)<.08)c+=nc*.45;}
  O=vec4(c*exp(-t*.011),1);}`);
 const neon=prog(`uniform mat4 VP;uniform vec3 E;uniform float m;out float v;out vec3 c;
 vec3 pt(int st,int k,float s){float z=-float(st)*10.;
  if(k<16){float a=-.42+(float(k)+s*.95)*.249;return vec3(cos(a)*5.8,sin(a)*5.8,z);}
  return vec3((k%2==0?-1.:1.)*(k<18?4.3:5.1),k<18?-2.8:-1.7,z-s*9.4);}
 void main(){int st=gl_InstanceID/20,k=gl_InstanceID%20;float s=float(gl_VertexID/2)/4.;v=float(gl_VertexID%2)*2.-1.;
  vec3 p=pt(st,k,s),nx=pt(st,k,s+.05);if(m>0.){p.y=-6.-p.y;nx.y=-6.-nx.y;}
  c=(k<16&&st%3==1)?vec3(.08,.65,1):vec3(.72,.1,1);c*=exp(-length(E-p)*.009)*(m>0.?.25:1.);
  gl_Position=VP*vec4(p+normalize(cross(nx-p,E-p))*v*.55,1);}`,
 `in float v;in vec3 c;out vec4 O;void main(){float a=abs(v);
  O=vec4(c*(exp(-a*a*7.)*.55*(1.-a)+smoothstep(.24,.12,a))+smoothstep(.12,0.,a)*length(c)*.45,0);}`);
 const empty=gl.createVertexArray();
 return t=>{const D=t*300/3.6,C=cam([0,0,-D],[0,0,-1],1.2);
  gl.bindFramebuffer(gl.FRAMEBUFFER,null);gl.viewport(0,0,1920,1080);gl.disable(gl.BLEND);gl.disable(gl.DEPTH_TEST);gl.bindVertexArray(empty);
  set(bg,{R:C.R,U:C.U,F:C.F,D});gl.drawArrays(gl.TRIANGLES,0,3);
  gl.enable(gl.BLEND);gl.blendFunc(gl.ONE,gl.ONE);
  for(const m of[1,0]){set(neon,{VP:C.VP,E:C.E,m});gl.drawArraysInstanced(gl.TRIANGLE_STRIP,0,10,20000)}}}

/* ===== MOUNTAIN TERRAIN ===== */
function mountain(){seed=31;
 const N=2001,h=new Float32Array(N*N),wp=new Float32Array(N*N),rg=new Float32Array(N*N),L=new Float32Array(65536).map(()=>rnd());
 const vn=(x,y)=>{const X=x|0,Y=y|0;let a=x-X,b=y-Y;a*=a*(3-2*a);b*=b*(3-2*b);
  const i=X&255,j=(Y&255)<<8,I=(X+1)&255,J=((Y+1)&255)<<8,p=L[j|i],q=L[J|i];return(p+(L[j|I]-p)*a)*(1-b)+(q+(L[J|I]-q)*a)*b};
 for(let j=0,k=0;j<N;j++)for(let i=0;i<N;i++,k++){wp[k]=.65+.5*vn(i*.025,j*.025)+.2*vn(i*.09,j*.09);
  for(let o=0,a=.5,f=.018;o<5;o++,a*=.5,f*=2.1){const n=1-Math.abs(2*vn(i*f+o*17,j*f)-1);rg[k]+=n*n*a}}
 const rx=z=>Math.sin(z*.05)*6;
 for(let m=0;m<500;){const x=m?rnd(-195,195):-22,z=m?rnd(-335,55):-90;if(Math.abs(x-rx(z))<13)continue;
  const H=m?rnd(8,42):52,r=H*rnd(.8,1.4)*5,ci=(x+200)*5,cj=(60-z)*5;
  for(let j=Math.max(0,cj-r|0);j<Math.min(N,cj+r);j++)for(let i=Math.max(0,ci-r|0);i<Math.min(N,ci+r);i++){
   const k=j*N+i,d=Math.sqrt((i-ci)**2+(j-cj)**2)*wp[k]/r;if(d<1){const v=H*Math.pow(1-d,1.35);if(v>h[k])h[k]=v}}m++}
 let top=0;for(let j=0,k=0;j<N;j++){const c=rx(60-j*.2);for(let i=0;i<N;i++,k++){let t=Math.min(1,Math.max(0,(Math.abs(i*.2-200-c)-2)/24));t*=t*(3-2*t);
  h[k]=(h[k]*(.5+rg[k]*.85)+rg[k]*2)*t+wp[k]*.6;if(h[k]>top)top=h[k]}}
 for(let k=0;k<h.length;k++)h[k]*=50/top;
 const tx=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D,tx);gl.texStorage2D(gl.TEXTURE_2D,1,gl.R32F,N,N);
 gl.texSubImage2D(gl.TEXTURE_2D,0,0,0,N,N,gl.RED,gl.FLOAT,h);
 for(const f of[gl.TEXTURE_MIN_FILTER,gl.TEXTURE_MAG_FILTER])gl.texParameteri(gl.TEXTURE_2D,f,gl.NEAREST);
 const land=prog(`uniform mat4 VP;uniform sampler2D H;out vec3 W,n;
 float h(int i,int j){return texelFetch(H,clamp(ivec2(i,j),0,2000),0).r;}
 void main(){int i=gl_VertexID/2,j=gl_InstanceID+gl_VertexID%2;W=vec3(float(i)*.2-200.,h(i,j),60.-float(j)*.2);
  n=vec3((h(i-1,j)-h(i+1,j))*2.5,1,(h(i,j+1)-h(i,j-1))*2.5);gl_Position=VP*vec4(W,1);}`,
 `uniform sampler2D H;uniform vec3 E;uniform float T;in vec3 W,n;out vec4 O;`+NOISE+`
 void main(){vec3 N=normalize(n),S=normalize(vec3(.75,.42,-.15));float g=ns(W.xz*1.3),f=ns(W.xz*6.),y=W.y;
  vec3 rock=mix(vec3(.16,.155,.15),vec3(.4,.34,.27),ns(vec2((W.x+W.z)*1.6,y*2.5)))*(.65+.7*f);
  vec3 grass=mix(vec3(.05,.11,.04),vec3(.23,.29,.08),ns(W.xz*.3))*(.8+.4*f);
  if(y<23.&&ns(W.xz*.22)+g*.2>.55)grass=vec3(.025,.065,.03)*(.4+1.5*hs(floor(W.xz*8.)));
  float green=smoothstep(.45,.72,N.y+(g-.5)*.3)*(1.-smoothstep(23.,34.,y+g*5.));
  vec3 c=mix(rock,grass,green);c=mix(c,vec3(.43,.38,.29),smoothstep(.62,.76,ns(W.xz*.5))*(1.-green)*step(y,30.));
  c=mix(c,vec3(.85,.88,.92),smoothstep(34.,41.,y+f*5.)*smoothstep(.45,.7,N.y)*step(.5,ns(W.xz*.4)));
  if(y<3.&&abs(W.x-sin(W.z*.05)*6.+sin(W.z*.4)*.8)<.25+g*.3)c=vec3(.3,.34,.33);
  N=normalize(N+(vec3(ns(W.xz*5.),g,ns(W.zx*5.+7.))-.5)*(1.-green*.7)*.8);
  float sh=1.,t=.3;for(int i=0;i<36;i++){vec3 p=W+S*t;ivec2 a=ivec2((p.x+200.)*5.,(60.-p.z)*5.);
   sh=min(sh,clamp((p.y-texelFetch(H,clamp(a,0,2000),0).r)*6./t+.6,0.,1.));t*=1.15;}
  float cl=.2+.8*smoothstep(.35,.65,ns(W.xz*.05+T*.04));
  vec3 col=c*(vec3(.2,.29,.42)*(.6+.4*N.y)+max(dot(N,S),0.)*sh*cl*vec3(2.7,2.3,1.6));
  col=mix(col,vec3(.29,.42,.55),1.-exp(-max(length(E-W)-25.,0.)*.0072));O=vec4(pow(col,vec3(.9)),1);}`);
 const sky=prog(FULL,`in vec2 q;uniform vec3 R,U,F;uniform float T;out vec4 O;`+NOISE+`
 void main(){vec3 d=normalize(F+R*q.x+U*q.y);vec2 p=d.xz/(max(d.y,0.)+.08);
  float c=ns(p*.8+T*.02)*.6+ns(p*2.3)*.3+ns(p*6.)*.1;
  vec3 col=mix(vec3(.62,.71,.78),vec3(.35,.45,.58),smoothstep(0.,.3,d.y));
  col=mix(col,mix(vec3(.37,.41,.47),vec3(.98,.94,.86),ns(p*1.3)),smoothstep(.4,.68,c));
  O=vec4(mix(vec3(.29,.42,.55),col,smoothstep(-.04,.09,d.y)),1);}`);
 const empty=gl.createVertexArray();
 return t=>{const z=35-t*1.5,C=cam([rx(z),44,z],[Math.sin(t*.15)*.15,-.27,-1],.95);
  gl.bindFramebuffer(gl.FRAMEBUFFER,null);gl.viewport(0,0,1920,1080);gl.disable(gl.BLEND);gl.disable(gl.DEPTH_TEST);gl.depthMask(true);gl.bindVertexArray(empty);
  set(sky,{R:C.R,U:C.U,F:C.F,T:t});gl.drawArrays(gl.TRIANGLES,0,3);
  gl.enable(gl.DEPTH_TEST);gl.clear(gl.DEPTH_BUFFER_BIT);gl.activeTexture(gl.TEXTURE0);gl.bindTexture(gl.TEXTURE_2D,tx);
  set(land,{VP:C.VP,E:C.E,T:t});gl.drawArraysInstanced(gl.TRIANGLE_STRIP,0,4002,2000)}}

/* ===== ULTIMATE GPU POWER ===== */
function ultimate(){seed=41;const o=[];
 /* vị trí, nửa kích thước, màu, kim loại (<0: phát sáng), e1 (<0: vòng), e2, xoay Y, xoay Z */
 const it=(p,s,c,m=0,e1=.1,e2=.1,ry=0,rz=0)=>o.push({A:[...p,e1],B:[...s,e2],C:[...c,m],r:[ry,rz]});
 const wood=[.22,.11,.05],steel=[.45,.47,.5],brass=[.75,.52,.18],dark=[.05,.05,.055],paper=[.75,.68,.52],red=[.6,.06,.03],sun=[1.35,1.3,1.18];
 it([0,-.1,-2],[7,.1,8],wood);it([0,2.5,-7],[7,2.7,.15],[.2,.1,.07]);it([-5.6,2.5,-2],[.15,2.7,8],[.12,.1,.09]);it([5.6,2.5,-2],[.15,2.7,8],[.13,.11,.1]);
 for(const[x,z,ry]of[[2,-6.8,0],[4,-6.8,0],[5.4,-4.6,1.5708],[5.4,-2.2,1.5708]]){it([x,2.5,z],[.7,1.35,.04],sun,-1,.1,.1,ry);
  const d=ry?[-.06,0]:[0,.06];for(const y of[2,2.9])it([x+d[0],y,z+d[1]],[.75,.04,.03],wood,0,.1,.1,ry);it([x+d[0],2.5,z+d[1]],[.04,1.4,.03],wood,0,.1,.1,ry)}
 it([0,.93,-.3],[2.7,.07,1.55],[.05,.13,.09]);it([0,.9,1.27],[2.75,.11,.07],wood);
 for(const x of[-2.5,2.5])for(const z of[-1.7,1])it([x,.45,z],[.1,.45,.1],wood);
 it([-2,1.7,-3.2],[.6,1.3,.6],steel,.85,.12,1);for(const y of[.6,1.7,2.8])it([-2,y,-3.2],[.66,.06,.66],brass,.8,.2,1);it([-2,3.15,-3.2],[.3,.3,.3],steel,.8,1,1);
 for(let k=0;k<5;k++){const a=k*.785;it([-2+Math.cos(a)*.85,2.75+Math.sin(a)*.7,-3.2],[.15,.35,.15],red,.35,.3,1,0,a-1.5708)}
 it([.1,2.05,-1.4],[.62,.62,.075],steel,.9,-1);it([.1,1.27,-1.4],[.06,.22,.06],dark,.6,.2,1);it([.1,1.04,-1.4],[.35,.05,.35],dark,.6,.3,1);
 it([.1,3.1,-1.4],[.24,.24,.24],brass,1,1,1);it([.1,4.1,-1.4],[.015,.75,.015],dark,.5,.2,1);
 it([1.9,2,-1.5],[.62,.62,.05],steel,.9,-1);for(let k=0;k<6;k++)it([1.9,2,-1.5],[.6,.018,.018],steel,.8,.2,1,0,k*.5236);
 it([1.9,2,-1.5],[.12,.12,.1],brass,1,1,1);it([1.9,1.3,-1.55],[.07,.55,.07],brass,.9,.2,1);it([1.9,1.07,-1.5],[.75,.07,.35],dark,.2);
 it([-1.45,1.18,.55],[.55,.18,.36],dark,.25,.25,.25,.25);for(const x of[-1.65,-1.3])it([x,1.38,.55],[.11,.03,.11],steel,.8,.2,1);
 it([.15,1.03,.4],[.27,.025,.33],paper,0,.3,.2,-.2);it([.68,1.03,.29],[.27,.025,.33],paper,0,.3,.2,-.2);it([1.2,1.006,.55],[.55,.004,.45],paper,0,.1,.1,.3);
 it([-.4,1.08,0],[.08,.75,.08],paper,0,.1,1,.35,1.5708);it([.05,1.09,.85],[.1,.09,.1],[.9,.4,.03],.08,1,1);it([-.55,1.015,.85],[.012,.3,.012],[.1,.25,.2],.3,.1,1,-.6,1.5708);
 [[.55,.4,.08],[.25,.08,.05],[.75,.55,.12]].forEach((c,i)=>it([-1,1.05+i*.1,-.45],[.36-i*.02,.05,.26],c,0,.15,.15,i*.2));
 it([2.05,1.14,.25],[.45,.14,.27],[.5,.47,.38],.4,.25,.25,-.35);
 for(const x of[-2.8,0,2.8]){it([x,3.75,-2.8],[.32,.14,.32],dark,.7,.8,1);it([x,3.65,-2.8],[.1,.08,.1],[1.5,1.1,.6],-1,1,1);it([x,4.4,-2.8],[.012,.6,.012],dark,.3,.2,1)}
 while(o.length<100){const k=o.length,y=1+(k%3)*.7,hh=rnd(.15,.28);it([-5.2,y+hh,rnd(-6.3,.5)],[rnd(.1,.28),hh,rnd(.04,.13)],[rnd(.06,.5),rnd(.04,.25),rnd(.03,.2)],rnd(0,.2),k%4?.1:.3,k%4?.1:1)}
 const obj=prog(`uniform mat4 VP;uniform vec4 A,B;uniform vec2 r,G;out vec3 W,n;
 float pw(float x,float e){return sign(x)*pow(abs(x),e);}
 void main(){float u=float(gl_VertexID/2)/G.x*6.28319-3.14159,v=float(gl_InstanceID+gl_VertexID%2)/G.y;vec3 p,m;
  if(A.w<0.){float w=v*6.28319;vec3 d=vec3(cos(u),sin(u),0);m=d*cos(w)+vec3(0,0,sin(w));p=d*B.x+m*B.z;}
  else{float w=v*3.14159-1.5708,cu=cos(u),su=sin(u),cw=cos(w),sw=sin(w);
   p=vec3(pw(cw,A.w)*pw(cu,B.w),pw(sw,A.w),pw(cw,A.w)*pw(su,B.w))*B.xyz;
   m=vec3(pw(cw,2.-A.w)*pw(cu,2.-B.w),pw(sw,2.-A.w),pw(cw,2.-A.w)*pw(su,2.-B.w))/B.xyz;}
  mat3 Z=mat3(cos(r.y),sin(r.y),0,-sin(r.y),cos(r.y),0,0,0,1),Y=mat3(cos(r.x),0,-sin(r.x),0,1,0,sin(r.x),0,cos(r.x));
  W=A.xyz+Y*Z*p;n=Y*Z*normalize(m);gl_Position=VP*vec4(W,1);}`,
 `uniform vec4 C;uniform vec3 E;uniform float T;uniform mat4 LM;uniform sampler2D sm;in vec3 W,n;out vec4 O;`+NOISE+`
 vec3 env(vec3 d){return mix(vec3(.05,.035,.025),vec3(.28,.27,.28),d.y*.5+.5)+smoothstep(.55,.95,d.x*.8-d.z*.45)*step(-.1,d.y)*vec3(1.6,1.5,1.35);}
 void main(){vec3 N=normalize(n),V=normalize(E-W);if(dot(N,V)<0.)N=-N;
  if(C.w<0.){O=vec4(C.rgb*(.85+.15*ns(W.xy*2.)),1);return;}
  vec3 c=C.rgb*(.7+.4*ns(W.xz*14.+W.y*9.)+.2*ns(vec2(W.x*2.+W.z,W.y*30.+W.z*25.)));
  if(W.z<-6.7){vec2 b=vec2(W.x*3.,W.y*8.);b.x+=mod(floor(b.y),2.)*.5;vec2 f=fract(b);c*=(.6+.8*hs(floor(b)))*(.4+.6*step(.07,min(f.x,f.y*.5)));}
  vec3 S=normalize(vec3(.7,.55,-.25)),s=(LM*vec4(W,1)).xyz*.5+.5;float sh=0.;
  for(int i=0;i<4;i++){vec2 a=(vec2(i&1,i>>1)-.5)/1400.;sh+=any(greaterThan(abs(s-.5),vec3(.5)))?.25:step(s.z-.002,texture(sm,s.xy+a).r)*.25;}
  vec3 li=vec3(.2,.2,.23)+max(dot(N,S),0.)*sh*vec3(1.7,1.55,1.3),cell=vec3(.6,.3,.6),org=vec3(-7.5,0,-10),b=floor((W-org)/cell-.5);
  for(int k=0;k<8;k++){vec3 g=b+vec3(k&1,(k>>1)&1,k>>2);if(any(lessThan(g,vec3(0)))||any(greaterThan(g,vec3(24,15,24))))continue;
   vec3 l=(g+.5)*cell+org-W;float at=max(1.-length(l/cell),0.),h=hs(g.xz+g.y*13.);
   li+=mix(vec3(1,.35,.08),vec3(1,.75,.45),h)*at*at*h*h*(1.5+sin(T*5.+h*40.))*max(dot(N,normalize(l)),0.);}
  vec3 fp[3]=vec3[](vec3(-2,.9,-2.4),vec3(-4.4,1,-5.3),vec3(3.6,.8,-5.6));
  for(int i=0;i<3;i++){vec3 l=fp[i]-W;li+=vec3(1,.42,.1)*(1.8+.3*sin(T*11.+float(i)*2.))/(1.+dot(l,l))*max(dot(N,normalize(l)),0.);}
  float m=C.w;vec3 rf=env(reflect(-V,N)),col=mix(c*li+rf*pow(1.-max(dot(N,V),0.),4.)*.3,c*(rf*1.8+li*.3),m)+pow(max(dot(reflect(-S,N),V),0.),40.)*sh*(.15+m);
  col=col/(1.+col*.3);O=vec4(pow(col,vec3(.85)),1);}`);
 const fire=prog(`uniform mat4 VP;uniform float T;out vec3 c;
 float hh(uint x){x=x*747796405u+2891336453u;x=((x>>((x>>28u)+4u))^x)*277803737u;return float((x>>22u)^x)/4294967295.;}
 void main(){uint i=uint(gl_VertexID);float a=hh(i),b=hh(i+7000001u),d=hh(i+14000003u);int k=gl_VertexID%8;
  vec4 f=k<3?vec4(-2,.6,-2.4,.45):k<5?vec4(-4.4,.3,-5.3,.7):k<6?vec4(3.6,.3,-5.6,.55):k<7?vec4(-5.2,3,-1.5,.17):vec4(5.2,3.2,-5.9,.17);
  float life=fract(a+T*(.55+b*.5)),ang=b*6.283+life*3.,r=f.w*sqrt(d)*(1.-life*.75);
  vec3 p=f.xyz+vec3(cos(ang)*r+sin(T*3.+life*9.+a*6.)*.1*life,life*(life*4.+1.5)*f.w,sin(ang)*r);
  gl_Position=VP*vec4(p,1);gl_PointSize=d<.001?3.:1.5;c=mix(vec3(.012,.008,.002),vec3(.008,.001,0),life)*step(life,.5+d*.5);}`,
 `in vec3 c;out vec4 O;void main(){O=vec4(c,0);}`);
 const sm=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D,sm);gl.texStorage2D(gl.TEXTURE_2D,1,gl.DEPTH_COMPONENT24,2048,2048);
 for(const f of[gl.TEXTURE_MIN_FILTER,gl.TEXTURE_MAG_FILTER])gl.texParameteri(gl.TEXTURE_2D,f,gl.NEAREST);
 const fb=gl.createFramebuffer();gl.bindFramebuffer(gl.FRAMEBUFFER,fb);gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.DEPTH_ATTACHMENT,gl.TEXTURE_2D,sm,0);gl.drawBuffers([gl.NONE]);
 const S=norm([.7,.55,-.25]),F=S.map(v=>-v),r=norm(cross(F,[0,1,0])),u=cross(r,F),q=[0,1,-2],z=9,D=16;
 const LM=[r[0]/z,u[0]/z,F[0]/D,0,r[1]/z,u[1]/z,F[1]/D,0,r[2]/z,u[2]/z,F[2]/D,0,-dot(r,q)/z,-dot(u,q)/z,-dot(F,q)/D,1];
 const empty=gl.createVertexArray(),objects=(first,cols,rows)=>{gl.uniform2f(obj.u('G'),cols,rows);
  for(let i=first;i<o.length;i++){const e=o[i];for(const k of['A','B','C'])gl.uniform4fv(obj.u(k),e[k]);gl.uniform2fv(obj.u('r'),e.r);
   gl.drawArraysInstanced(gl.TRIANGLE_STRIP,0,cols*2+2,rows)}};
 return t=>{const x=Math.sin(t*.13)*1.5,C=cam([x,2.45,3.7],[-x*.8,-1,-4.6],.95);
  gl.disable(gl.BLEND);gl.enable(gl.DEPTH_TEST);gl.depthMask(true);gl.bindVertexArray(empty);gl.activeTexture(gl.TEXTURE0);gl.bindTexture(gl.TEXTURE_2D,null);
  gl.bindFramebuffer(gl.FRAMEBUFFER,fb);gl.viewport(0,0,2048,2048);gl.clear(gl.DEPTH_BUFFER_BIT);set(obj,{VP:LM,LM,E:C.E,T:t});objects(4,48,32);
  gl.bindFramebuffer(gl.FRAMEBUFFER,null);gl.bindTexture(gl.TEXTURE_2D,sm);gl.viewport(0,0,1920,1080);gl.clearColor(.03,.02,.02,1);gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);
  set(obj,{VP:C.VP});objects(0,200,500);
  gl.enable(gl.BLEND);gl.blendFunc(gl.ONE,gl.ONE);gl.depthMask(false);set(fire,{VP:C.VP,T:t});gl.drawArrays(gl.POINTS,0,5000000);gl.depthMask(true)}}

/* ===== VOLUMETRIC LIGHT ===== */
function volumetric(){
 const P=prog(FULL,`in vec2 q;out vec4 O;uniform vec3 E,R,U,F;uniform float T;`+NOISE+`
 const vec3 L=normalize(vec3(-.53,.66,-.53));
 float win(vec2 p){float v=(p.y-3.6)/3.4,s=0.;if(v<0.||v>1.)return 0.;
  for(int i=0;i<2;i++){float u=(p.x-(i==0?-4.85:-2.75))/(i==0?.52:.42);
   if(abs(u)<1.){vec2 g=abs(fract(vec2(u*2.,v*8.))-.5);s=smoothstep(.49,.4,g.x)*smoothstep(.49,.41,g.y);}}return s;}
 float sun(vec3 p){float s=(p.z+11.)/-L.z;return s<0.?0.:win(p.xy+L.xy*s);}
 void box(vec3 d,vec3 a,vec3 b,int k,inout float t,inout vec3 n,inout int id){
  vec3 t0=(a-E)/d,t1=(b-E)/d,mn=min(t0,t1),mx=max(t0,t1);float en=max(max(mn.x,mn.y),mn.z),ex=min(min(mx.x,mx.y),mx.z);
  if(en>0.&&en<ex&&en<t){t=en;id=k;n=-sign(d)*step(vec3(en),mn);}}
 void main(){vec3 d=normalize(F+R*q.x+U*q.y),tx=max((vec3(-7,0,-14)-E)/d,(vec3(7,8,5)-E)/d);
  float t=min(min(tx.x,tx.y),tx.z);vec3 n=-sign(d)*step(tx,vec3(t));int id=0;
  box(d,vec3(-7,0,-14),vec3(-1.3,8,-11),1,t,n,id);
  for(int k=0;k<2;k++){float x=k==0?-4.7:3.5;box(d,vec3(x,0,-7),vec3(x+1.,8,-6.3),2,t,n,id);box(d,vec3(x-.15,0,-7.15),vec3(x+1.15,.4,-6.15),2,t,n,id);}
  box(d,vec3(1.2,0,-8.7),vec3(3.4,.1,-8.45),3,t,n,id);box(d,vec3(-1.3,5.9,-13.2),vec3(7,5.98,-13.1),3,t,n,id);
  vec3 p=E+d*t,em=vec3(0);vec2 uv=abs(n.y)>.5?p.xz:abs(n.x)>.5?p.zy:p.xy;
  float a=ns(uv*1.3)*.6+ns(uv*5.)*.3+ns(uv*21.)*.2,wet=0.;
  vec3 c=vec3(.09,.14,.13)*(.3+1.3*a);c=mix(c,vec3(.13,.075,.045),smoothstep(.55,.72,ns(uv*vec2(1.7,.6)+7.)));
  if(n.y>.5&&p.y<.2){vec2 g=p.xz*1.15;g.x+=floor(g.y)*.37;vec2 f=fract(g),e=min(f,1.-f);
   c=vec3(.16,.155,.13)*(.35+a)*(.6+.8*hs(floor(g)))*(.25+.75*smoothstep(0.,.05,min(e.x,e.y)+ns(p.xz*9.)*.05-.025));wet=smoothstep(.55,.72,ns(p.xz*.7));}
  else if(id==0&&n.z>.5){vec2 f=abs(fract(p.xy/vec2(1.15,1.4))-.5);float m=max(f.x,f.y);
   c=vec3(.17,.075,.035)*(.5+ns(vec2(p.x*16.,p.y*1.5)))*(m>.44?1.4:m>.39?.3:.85);
   if(p.y>5.6-.05*(p.x-3.)*(p.x-3.))c*=.3;if(p.x>2.8&&p.x<6.4&&p.y<4.6)c*=.4;
   vec2 w=(p.xy-vec2(5.9,3.4))/vec2(.42,.75);if(max(abs(w.x),abs(w.y))<1.){vec2 g=abs(fract(w*vec2(1.5,2.5))-.5);c*=.15;
    if(max(g.x,g.y)<.42)em=vec3(.4,.55,.45)*smoothstep(.25,.8,ns(p.xy*11.+T*.15));}}
  else if(id==1&&n.z>.5){float v=(p.y-3.6)/3.4,x=min(abs(p.x+4.85)-.52,abs(p.x+2.75)-.42);
   if(x<.18&&v>-.08&&v<1.04)c=x<0.&&v>0.&&v<1.?vec3(.012):c*2.;
   em=vec3(.95,1.,.86)*win(p.xy)*(.45+1.1*ns(p.xy*5.+T*.1));}
  vec3 direct=vec3(0);float glow=0.;
  /* 128 nguồn sáng thật: 64 điểm trên mỗi cửa sổ */
  for(int k=0;k<128;k++){int j=k%64;bool first=k<64;
   vec3 lp=vec3((first?-4.85:-2.75)+((float(j%4)+.5)*.5-1.)*(first?.52:.42),3.6+(float(j/4)+.5)*.2125,-10.9),l=lp-p,v=lp-E;
   float I=.75+.25*sin(T*1.3+float(k)*2.4),r2=dot(l,l),b=dot(v,d),m=sqrt(max(dot(v,v)-b*b,.02));vec3 ld=l*inversesqrt(r2);
   direct+=I*max(dot(n,ld),0.)*max(-ld.z,0.)/(1.+r2);glow+=I*(atan((t-b)/m)+atan(b/m))/m;}
  float beam=0.,st=min(t,20.)/64.,jt=hs(gl_FragCoord.xy+fract(T));
  for(int k=0;k<64;k++){vec3 s=E+d*(float(k)+jt)*st;float w=sun(s);
   if(w>0.)beam+=w*(.3+2.*ns(s.xy*1.6+vec2(T*.08,-T*.12))*ns(s.zy*2.1-T*.06))*exp(-max(s.z+11.,0.)*.09)*st;}
  float sl=sun(p+n*.01)*max(dot(n,L),0.)*(.25+.75*smoothstep(.3,.6,ns(p.xz*2.5)+.15));
  vec3 col=c*(vec3(.07,.1,.11)+direct*vec3(.55,.72,.64)+sl*vec3(9,7.2,4.2))+em+wet*(sl*vec3(1,.85,.5)+glow*vec3(.0004,.0006,.0005));
  col+=beam*vec3(.075,.095,.072)+glow*vec3(.0011,.0016,.0014);
  col=col/(1.+col*.45);col*=1.-.3*dot(q,q);col+=(hs(gl_FragCoord.xy*1.3+fract(T))-.5)*.022;
  O=vec4(pow(max(col,0.),vec3(.96)),1);}`);
 const empty=gl.createVertexArray();
 return t=>{const C=cam([Math.sin(t*.2)*.35,2,0],[Math.sin(t*.13)*.04,0,-1],.85);
  gl.bindFramebuffer(gl.FRAMEBUFFER,null);gl.viewport(0,0,1920,1080);gl.disable(gl.BLEND);gl.disable(gl.DEPTH_TEST);gl.bindVertexArray(empty);
  set(P,{E:C.E,R:C.R,U:C.U,F:C.F,T:t});gl.drawArrays(gl.TRIANGLES,0,3)}}

/* ===== FIREWORKS: 100.000 hạt ===== */
const HASH=`float H(uint x){x=x*747796405u+2891336453u;x=((x>>((x>>28u)+4u))^x)*277803737u;return float((x>>22u)^x)/4294967295.;}`;
function fireworks(){
 const sky=prog(FULL,`in vec2 q;out vec4 O;uniform float T;`+NOISE+`
 void main(){vec3 c=mix(vec3(.01,.01,.025),vec3(.025,.02,.055),q.y*.5+.5);vec2 m=q-vec2(0,.3);
  c+=vec3(.16,.035,.03)*ns(q*2.5+T*.15)*exp(-dot(m,m)*1.8)*(1.+.3*sin(T*3.));
  float g=-.74+.04*ns(vec2(q.x*9.,1))+.03*ns(vec2(q.x*37.,4));
  if(q.y<g)c=vec3(.005,.005,.008)+vec3(.5,.3,.1)*step(.996,hs(floor(q*vec2(480,270))));
  O=vec4(c,1);}`);
 const P=prog(`uniform float T;out vec3 c;out vec2 uv;flat out float soft;`+HASH+`
 float X(int n){return n==0?-1.65:n==1?-1.35:n==2?-.95:n==3?-.55:n==4?-.1:.2;}
 void main(){int i=gl_InstanceID;uint I=uint(i)*5u;vec2 k=vec2(gl_VertexID&1,gl_VertexID>>1)*2.-1.,pos,ax=vec2(0,1);float sz,len=0.;soft=0.;
  if(i<80000){uint b=uint(i/400);float per=2.4+2.2*H(b*7u+1u),ph=T/per+H(b*7u+2u),life=fract(ph);uint s=b*131u+uint(ph)*7919u+13u;
   float th=H(I)*6.2832,z=H(I+1u)*2.-1.,kind=H(s);bool red=kind<.3;
   float R=(red?.2+.3*H(s+1u):.05+.17*H(s+1u)*H(s+1u))*(1.-exp(-life*5.))*(red?pow(H(I+2u),.33):.85+.15*H(I+2u));
   pos=vec2((H(s+2u)-.5)*3.2,H(s+3u)*1.25-.3)+vec2(cos(th),sin(th))*sqrt(1.-z*z)*R;pos.y-=.14*life*life;
   c=red?vec3(1,.07,.03):kind<.62?vec3(1,.85,.6):kind<.82?vec3(.3,1,.8):kind<.92?vec3(.75,.82,1):vec3(1,.45,.7);
   c*=smoothstep(1.,.45,life)*(.6+.4*sin(T*14.+H(I+3u)*40.))*(1.+3.*exp(-life*14.));sz=.0036;}
  else if(i<99000){int n=i%6;float life=fract(T*(.28+.3*H(I))+H(I+1u));vec2 v=vec2(n<4?-.28:.06,-1.);ax=normalize(v);
   pos=vec2(X(n),.85)+v*life*2.+vec2((H(I+2u)-.5)*(.05+.24*life),0);
   c=mix(vec3(1,.62,.15),vec3(.9,.2,.02),life)*(1.-life*.6)*.85;sz=.0035+.004*H(I+3u)*H(I+3u);len=.025+.022*life;}
  else if(i<99006){soft=1.;pos=vec2(X(i-99000),.85);sz=.085+.012*sin(T*20.+float(i));c=vec3(1,.72,.12);}
  else{soft=1.;float ph=T/(1.5+2.*H(I))+H(I+1u);uint s=I+uint(ph)*7919u;pos=vec2((H(s+2u)-.5)*3.2,H(s+3u)*1.3-.4);
   float a=H(s+4u),e=H(I+2u);sz=.006+.032*e*e*e*e;c=a<.7?vec3(.95,.97,1):a<.8?vec3(1,.5,.95):a<.9?vec3(.3,1,.5):vec3(1,.85,.2);c*=sin(fract(ph)*3.1416);}
  uv=k;gl_Position=vec4((pos+vec2(-ax.y,ax.x)*k.x*sz+ax*k.y*(sz+len))*vec2(.5625,1),0,1);}`,
 `in vec3 c;in vec2 uv;flat in float soft;out vec4 O;void main(){float d=length(uv);if(d>1.)discard;
  float a=soft>0.?smoothstep(1.,.25,d)*.3+smoothstep(.45,.25,d)*.8:exp(-d*d*3.);O=vec4(c*a+smoothstep(.35,0.,d)*dot(c,vec3(.22)),1);}`);
 const empty=gl.createVertexArray();
 return t=>{gl.bindFramebuffer(gl.FRAMEBUFFER,null);gl.viewport(0,0,1920,1080);gl.disable(gl.BLEND);gl.disable(gl.DEPTH_TEST);gl.bindVertexArray(empty);
  set(sky,{T:t});gl.drawArrays(gl.TRIANGLES,0,3);gl.enable(gl.BLEND);gl.blendFunc(gl.ONE,gl.ONE);
  set(P,{T:t});gl.drawArraysInstanced(gl.TRIANGLE_STRIP,0,4,100000)}}

/* ===== BUBBLE RENDERING: 2.000 bong bóng ===== */
function bubbles(){
 const ENV=NOISE+`vec3 env(vec2 p){float tree=.25+.2*ns(vec2(p.x*2.3,3))+.08*ns(vec2(p.x*9.,7));
  vec3 c=mix(vec3(.08,.15,.05),vec3(.23,.37,.13),ns(p*vec2(2.5,9))*.7+ns(p*vec2(8,30))*.3);
  c=mix(c,vec3(.1,.14,.11)+.2*ns(p*vec2(4,8)),smoothstep(-.02,.2,p.y));
  c+=vec3(.18,.12,.07)*exp(-abs(p.y-p.x*.45+1.05)*22.)*step(p.y,-.4);
  c=mix(c,mix(vec3(.48,.57,.55),vec3(1.05),smoothstep(.45,.9,ns(p*vec2(1.6,3))+p.y-.7)),smoothstep(tree,tree+.22,p.y));
  vec2 a=(p-vec2(-.75,1.))*vec2(2,4.5),b=(p-vec2(1.35,.9))*vec2(2.5,5);return c+exp(-dot(a,a))*.8+exp(-dot(b,b))*.7;}`;
 const bg=prog(FULL,`in vec2 q;out vec4 O;uniform float T;`+ENV+`void main(){O=vec4(env(q*vec2(1.78,1)+vec2(sin(T*.1)*.15,0)),1);}`);
 /* thứ tự hạt đi từ xa đến gần nên trong suốt chồng đúng mà không cần sắp xếp lại */
 const P=prog(`uniform float T;out vec2 uv;flat out vec2 info;`+HASH+`
 void main(){int i=gl_InstanceID;uint I=uint(i)*7u;vec2 k=vec2(gl_VertexID&1,gl_VertexID>>1)*2.-1.;
  float z=mix(45.,3.6,pow(float(i)/1999.,1.7)),r=(.16+.3*H(I)*H(I))*1.7/z;
  vec2 p=vec2((H(I+1u)-.5)*3.7+sin(T*.7+H(I+2u)*6.28)*.05,fract(H(I+3u)+T*(.02+.075/z))*2.7-1.35);
  if(i==1999){r=.85;p=vec2(2.05+sin(T*.4)*.06,-.55+sin(T*.55)*.08);}
  float w=sin(T*3.+H(I+4u)*6.28)*.025;uv=k;info=vec2(H(I+5u)*20.,r*540.);
  gl_Position=vec4((p+k*r*vec2(1.+w,1.-w))*vec2(.5625,1),0,1);}`,
 `in vec2 uv;flat in vec2 info;out vec4 O;uniform float T;`+ENV+`
 void main(){float d=length(uv);if(d>1.)discard;vec3 n=vec3(uv,sqrt(1.-d*d));float F=pow(1.-n.z,2.);
  float th=ns(n.xy*2.2+info.x+vec2(T*.25,-T*.4))*1.3+n.y*.55+(1.-n.z)*.9;vec3 iri=.5+.5*cos(6.2832*(th+vec3(0,.33,.67)));
  vec3 R=reflect(vec3(0,0,-1),n);vec2 m=R.xy/(abs(R.z)+.7)*1.7;
  vec3 e1=env(m),e2=env(-m*.8);
  float sp=pow(max(dot(n,normalize(vec3(-.38,.45,.8))),0.),300.)*1.4+pow(max(dot(n,normalize(vec3(.35,-.5,.8))),0.),120.)*.35;
  vec3 rim=mix(vec3(.1,1,.25),vec3(.1,.85,1),smoothstep(-.6,.6,n.y))+vec3(.8,0,.8)*n.x*n.x;
  vec3 col=(e1*e1*e1*.7+e2*e2*e2*.35)*(.25+1.6*iri)+rim*F*.85+iri*F*.3+sp;
  O=vec4(col,clamp(.04+F*.7,0.,1.))*smoothstep(1.,1.-2./info.y,d);}`);
 const empty=gl.createVertexArray();
 return t=>{gl.bindFramebuffer(gl.FRAMEBUFFER,null);gl.viewport(0,0,1920,1080);gl.disable(gl.BLEND);gl.disable(gl.DEPTH_TEST);gl.bindVertexArray(empty);
  set(bg,{T:t});gl.drawArrays(gl.TRIANGLES,0,3);gl.enable(gl.BLEND);gl.blendFunc(gl.ONE,gl.ONE_MINUS_SRC_ALPHA);
  set(P,{T:t});gl.drawArraysInstanced(gl.TRIANGLE_STRIP,0,4,2000)}}

/* ===== GRASS FIELD: 100.000 ngọn cỏ ===== */
function grass(){
 const sky=prog(FULL,`in vec2 q;out vec4 O;uniform vec3 R,U,F;uniform float T;`+NOISE+`
 float fbm(vec2 p){float v=0.,a=.5;for(int i=0;i<6;i++){v+=a*ns(p);p=p*2.1+7.3;a*=.5;}return v;}
 void main(){vec3 d=normalize(F+R*q.x+U*q.y),c=mix(vec3(.64,.77,.85),vec3(.23,.43,.66),smoothstep(0.,.35,d.y));
  vec2 p=vec2(atan(d.x,-d.z)*3.2+T*.03,d.y*8.);float m=fbm(p),lit=smoothstep(-.12,.14,m-fbm(p+vec2(-.25,.4)));
  c=mix(c,mix(vec3(.57,.64,.73),vec3(1,.98,.95),lit),smoothstep(.5,.62,m-d.y*.1));
  for(int i=0;i<8;i++){float k=float(i);vec2 b=vec2(fract(hs(vec2(k,1))+T*.012*(1.+hs(vec2(k,2))))*2.2-1.1,.5+.45*hs(vec2(k,3))+sin(T*2.+k)*.012);
   c*=.25+.75*smoothstep(.002,.005,length((q-b)*vec2(1.78,2.5)));}
  if(d.y<0.)c=mix(vec3(.02,.05,.01),vec3(.11,.19,.05),ns(d.xz/(.02-d.y)*6.));
  O=vec4(c,1);}`);
 const G=prog(`uniform mat4 VP;uniform float T;out vec3 W,n;out vec2 uv;flat out vec2 kind;`+HASH+`
 void main(){uint I=uint(gl_InstanceID)*8u;float s=float(gl_VertexID/2)/8.,side=float(gl_VertexID%2)*2.-1.,d=.7+52.*pow(H(I),1.8);
  vec3 base=vec3((H(I+1u)-.5)*2.*(d*.95+1.2),0,1.2-d);bool head=gl_InstanceID%25==0;
  float h=(.55+.7*H(I+2u)+.35*H(I+3u)*H(I+3u))*(.9+.22*sin(base.x*1.3)*sin(base.z*.9))*(head?1.2:1.);
  float k=1.15*max(.15,.7+.45*sin(T*1.9-base.x*.7-base.z*.4)+.14*sin(T*4.+base.x*2.+H(I+4u)*6.)+.9*H(I+5u)),a=k*s,r=H(I+7u)*2.-1.;
  vec3 dir=normalize(vec3(1,0,(H(I+6u)-.5)*1.1)),tg=dir*sin(a)+vec3(0,cos(a),0),sd=normalize(cross(tg,vec3(sin(r),.25,cos(r))));
  float w=(.006+.007*H(I+2u))*(1.+d*.13)*(1.-s*s*.92);
  if(head)w=s<.6?.004*(1.+d*.13):(.006+.04*sin((s-.6)*7.85))*(1.+d*.03);
  W=base+dir*h*(1.-cos(a))/k+vec3(0,h*sin(a)/k,0)+sd*side*w;
  n=normalize(cross(sd,tg));uv=vec2(side,s);kind=vec2(head?1.:0.,H(I+3u));gl_Position=VP*vec4(W,1);}`,
 `uniform vec3 E;uniform mat4 LM;uniform sampler2D sm;in vec3 W,n;in vec2 uv;flat in vec2 kind;out vec4 O;
 void main(){float s=uv.y;bool ear=kind.x>.5&&s>.62;
  if(ear&&abs(uv.x)>.18&&fract(s*34.-abs(uv.x)*2.2)>.6)discard;
  vec3 N=normalize(n),V=normalize(E-W),L=normalize(vec3(-.4,.75,.5));if(dot(N,V)<0.)N=-N;
  vec3 c=mix(vec3(.012,.045,.006),mix(vec3(.12,.29,.035),vec3(.27,.42,.07),kind.y),s);
  if(ear)c=vec3(.3,.43,.1);if(kind.y>.998)c=vec3(.32,.1,.04)*(.3+s);c*=1.+.3*smoothstep(.16,0.,abs(uv.x));
  vec3 p=(LM*vec4(W,1)).xyz*.5+.5;float sh=1.,ao=.18+.82*s;
  if(all(lessThan(abs(p-.5),vec3(.5)))){sh=0.;for(int i=0;i<4;i++)sh+=step(p.z-.0025,texture(sm,p.xy+(vec2(i&1,i>>1)-.5)/1400.).r)*.25;}
  vec3 col=c*ao*(vec3(.5,.66,.8)+vec3(2.4,2.2,1.5)*(.25+.75*abs(dot(N,L)))*sh)+c*vec3(1.6,2,.5)*pow(max(dot(-V,L),0.),3.)*sh
   +vec3(.75,.85,.7)*pow(max(dot(reflect(-L,N),V),0.),18.)*.22*sh*s;
  col=mix(col,vec3(.36,.48,.42),1.-exp(-max(length(E-W)-6.,0.)*.018));
  O=vec4(pow(col/(1.+col*.2),vec3(.85)),1);}`);
 const sm=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D,sm);gl.texStorage2D(gl.TEXTURE_2D,1,gl.DEPTH_COMPONENT24,2048,2048);
 for(const f of[gl.TEXTURE_MIN_FILTER,gl.TEXTURE_MAG_FILTER])gl.texParameteri(gl.TEXTURE_2D,f,gl.NEAREST);
 const fb=gl.createFramebuffer();gl.bindFramebuffer(gl.FRAMEBUFFER,fb);gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.DEPTH_ATTACHMENT,gl.TEXTURE_2D,sm,0);gl.drawBuffers([gl.NONE]);
 const S=norm([-.4,.75,.5]),F=S.map(v=>-v),r=norm(cross(F,[0,1,0])),u=cross(r,F),q=[0,0,-6],z=9,D=20;
 const LM=[r[0]/z,u[0]/z,F[0]/D,0,r[1]/z,u[1]/z,F[1]/D,0,r[2]/z,u[2]/z,F[2]/D,0,-dot(r,q)/z,-dot(u,q)/z,-dot(F,q)/D,1];
 const empty=gl.createVertexArray(),blades=()=>gl.drawArraysInstanced(gl.TRIANGLE_STRIP,0,18,100000);
 return t=>{const C=cam([Math.sin(t*.2)*.5,1.55,1.6],[Math.sin(t*.11)*.08,-.17,-1],.9);
  gl.disable(gl.BLEND);gl.enable(gl.DEPTH_TEST);gl.depthMask(true);gl.bindVertexArray(empty);gl.activeTexture(gl.TEXTURE0);gl.bindTexture(gl.TEXTURE_2D,null);
  gl.bindFramebuffer(gl.FRAMEBUFFER,fb);gl.viewport(0,0,2048,2048);gl.clear(gl.DEPTH_BUFFER_BIT);set(G,{VP:LM,LM,E:C.E,T:t});blades();
  gl.bindFramebuffer(gl.FRAMEBUFFER,null);gl.bindTexture(gl.TEXTURE_2D,sm);gl.viewport(0,0,1920,1080);
  gl.disable(gl.DEPTH_TEST);set(sky,{R:C.R,U:C.U,F:C.F,T:t});gl.drawArrays(gl.TRIANGLES,0,3);
  gl.enable(gl.DEPTH_TEST);gl.clear(gl.DEPTH_BUFFER_BIT);set(G,{VP:C.VP});blades()}}

/* ===== BỘ ĐO ===== */
function run(render,name){return new Promise(done=>{let last=0,el=0,shown=0,acc=0,n=0;const times=[];
 const hide=()=>last=0;document.addEventListener('visibilitychange',hide);
 const frame=now=>{if(last){const d=now-last;el+=d;acc+=d;n++;times.push(d)}last=now;render(el/1000);
  if(el-shown>400&&n){$('hud').textContent=`${name}\nFPS: ${(n*1000/acc).toFixed(1)}\nFrame Time: ${(acc/n).toFixed(2)} ms\nFrame: ${times.length}\nCòn lại: ${Math.max(0,30-el/1000).toFixed(0)} s`;shown=el;acc=n=0}
  $('bar').style.width=Math.min(100,el/300)+'%';
  if(el<30000)return requestAnimationFrame(frame);
  document.removeEventListener('visibilitychange',hide);
  const worst=[...times].sort((a,b)=>b-a).slice(0,Math.ceil(times.length/100)),fps=times.length*1000/el;
  done({name,fps,ms:el/times.length,frames:times.length,low:1000*worst.length/worst.reduce((a,b)=>a+b),score:gl.isContextLost()?0:Math.round(fps/60*1000)})};
 requestAnimationFrame(frame)})}
const cache=[],sleep=ms=>new Promise(r=>setTimeout(r,ms));
let wake,allowFake=false;
/* Khóa đúng MỘT chiều ngang: nghiêng hay lật máy, màn hình cũng không xoay theo. Trả về '' nếu khóa được. */
async function landscape(){const d=document.documentElement;
 try{await(d.requestFullscreen||d.webkitRequestFullscreen).call(d,{navigationUI:'hide'})}catch{}
 try{wake?.release();wake=await navigator.wakeLock.request('screen')}catch{}
 try{await screen.orientation.lock('landscape-primary');return''}catch(e){return e.name}}
/* Lỡ thoát toàn màn hình khi đang đo: chạm vào màn hình để khóa lại */
$('stage').onclick=()=>{if(document.body.classList.contains('run')&&!(document.fullscreenElement||document.webkitFullscreenElement))landscape()};
function restore(){document.body.classList.remove('run');
 try{screen.orientation.unlock()}catch{}
 if(document.fullscreenElement||document.webkitFullscreenElement)(document.exitFullscreen||document.webkitExitFullscreen).call(document);
 wake?.release();wake=null;
 $('menu').style.display='flex';$('hud').style.display=$('count').style.display='none';$('bar').style.width=0}
$('go').onclick=async()=>{const out=$('out'),count=$('count');$('go').disabled=true;
 try{if(!gl)throw Error('Trình duyệt này không hỗ trợ WebGL 2.');const res=[];
  const err=await landscape();
  if(err&&!allowFake&&matchMedia('(pointer:coarse)').matches){allowFake=true;restore();
   out.textContent=`Chưa khóa xoay ngang thật được (${err}). Hãy mở file bằng Chrome trên Android, không mở trong khung xem trước của ứng dụng. iPhone không cho trang web khóa hướng màn hình.`;
   $('go').textContent='Chạy với xoay giả lập';$('go').disabled=false;return}
  document.body.classList.add('run');$('menu').style.display='none';
  for(const[i,[name,init]]of[['Fish Tank',fishTank],['Mega Forest',forest],['Mega City',city],['Neon Tunnel',tunnel],['Mountain Terrain',mountain],['Volumetric Light',volumetric],['Fireworks Test',fireworks],['Bubble Rendering',bubbles],['Grass Field Test',grass],['Ultimate GPU Power',ultimate]].entries()){
   $('hud').style.display='none';$('bar').style.width=0;
   count.style.display='flex';count.textContent=`Đang dựng cảnh ${name}…`;await sleep(100);
   cache[i]??=init();cache[i](0);
   for(let n=3;n;n--){count.innerHTML=`${name}<b>${n}</b>`;await sleep(1000)}
   count.style.display='none';$('hud').style.display='block';$('hud').textContent=name;
   res.push(await run(cache[i],name))}
  restore();
  const x=gl.getExtension('WEBGL_debug_renderer_info');
  const total=res.reduce((a,r)=>a+r.score,0);
  out.innerHTML='<table><tr><th>Bài test<th>FPS TB<th>Frame Time<th>Frame<th>1% low<th>Điểm</tr>'+
   res.map(r=>`<tr><td>${r.name}<td>${r.fps.toFixed(1)}<td>${r.ms.toFixed(2)} ms<td>${r.frames}<td>${r.low.toFixed(1)}<td>${r.score}</tr>`).join('')+
   `</table><h2>Tổng điểm: ${total.toLocaleString('vi-VN')}</h2><p id="gpu"></p>`;
  $('gpu').textContent='GPU: '+gl.getParameter(x?x.UNMASKED_RENDERER_WEBGL:gl.RENDERER);
  $('go').textContent='Chạy lại';
 }catch(e){restore();out.textContent='Không chạy được: '+e.message}
 $('go').disabled=false};
$('c').addEventListener('webglcontextlost',()=>{$('menu').style.display='flex';$('out').textContent='GPU bị mất kết nối (quá tải). Hãy tải lại trang.'});
