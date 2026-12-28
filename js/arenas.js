// Four arenas. Light is baked into vertex colours, so each one is two or three draw calls.
import * as T from '../vendor/three.js';
class Set{
  constructor(l,amb){this.p=[];this.c=[];this.l=l;this.amb=new T.Color(amb);this.s=1;}
  r(){this.s=(this.s*16807+11)%2147483647;return this.s/2147483647;}
  lit(p,n,col,glow){if(glow)return[col.r*glow,col.g*glow,col.b*glow];let r=this.amb.r,g=this.amb.g,b=this.amb.b;
    for(const L of this.l){const dx=L.p[0]-p[0],dy=L.p[1]-p[1],dz=L.p[2]-p[2],d=Math.hypot(dx,dy,dz)||.01,k=Math.max(0,(dx*n[0]+dy*n[1]+dz*n[2])/d)*L.i/(1+d*d*(L.f||.12));r+=L.k.r*k;g+=L.k.g*k;b+=L.k.b*k;}
    return[col.r*r,col.g*g,col.b*b];}
  quad(o,u,v,col,{glow=0,nu=1,nv=1,noise=0,fn}={}){const c0=new T.Color(col),n=[u[1]*v[2]-u[2]*v[1],u[2]*v[0]-u[0]*v[2],u[0]*v[1]-u[1]*v[0]],l=Math.hypot(...n)||1;n.forEach((_,i)=>n[i]/=l);
    const at=(a,b)=>[0,1,2].map(i=>o[i]+u[i]*a+v[i]*b);
    for(let i=0;i<nu;i++)for(let j=0;j<nv;j++){const c=c0.clone();if(fn){const f=fn(i,j,at((i+.5)/nu,(j+.5)/nv));if(f===null)continue;if(f!==undefined)typeof f==='number'&&f<=3?c.multiplyScalar(f):c.set(f);}if(noise)c.multiplyScalar(1-noise/2+this.r()*noise);
      const P=[at(i/nu,j/nv),at((i+1)/nu,j/nv),at((i+1)/nu,(j+1)/nv),at(i/nu,(j+1)/nv)],K=P.map(p=>this.lit(p,n,c,glow));for(const k of[0,1,2,0,2,3]){this.p.push(...P[k]);this.c.push(...K[k]);}}}
  box(x,y,z,w,h,d,col,o={}){const a=x-w/2,b=x+w/2,e=y,f=y+h,g=z-d/2,i=z+d/2;
    this.quad([a,e,i],[w,0,0],[0,h,0],col,o);this.quad([b,e,g],[-w,0,0],[0,h,0],col,o);this.quad([b,e,i],[0,0,-d],[0,h,0],col,o);this.quad([a,e,g],[0,0,d],[0,h,0],col,o);this.quad([a,f,i],[w,0,0],[0,0,-d],col,o);if(y>.05)this.quad([a,e,g],[w,0,0],[0,0,d],col,o);}
  cyl(x,y,z,r,h,col,n=8,o={}){for(let k=0;k<n;k++){const a=k/n*6.2832,b=(k+1)/n*6.2832,X=t=>x+Math.sin(t)*r,Z=t=>z+Math.cos(t)*r;this.quad([X(a),y,Z(a)],[X(b)-X(a),0,Z(b)-Z(a)],[0,h,0],col,o);}}
  beam(a,b,t,col,o={}){const d=[b[0]-a[0],b[1]-a[1],b[2]-a[2]],l=Math.hypot(...d),s=Math.abs(d[1])>l*.9?[t,0,0]:[0,t,0],q=[d[1]*s[2]-d[2]*s[1],d[2]*s[0]-d[0]*s[2],d[0]*s[1]-d[1]*s[0]].map(v=>v/l);
    for(const[u,m]of[[s,1],[q,1]])for(const g of[1,-1])this.quad([a[0]-u[0]/2,a[1]-u[1]/2,a[2]-u[2]/2].map((v,i)=>v+(g<0?u[i]:0)),d,u.map(v=>v*g),col,o);}
  mesh(){const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(this.p,3));g.setAttribute('color',new T.Float32BufferAttribute(this.c,3));return new T.Mesh(g,new T.MeshBasicMaterial({vertexColors:true}));}
}
const L=(x,y,z,k,i,f)=>({p:[x,y,z],k:new T.Color(k),i,f});
function sign(txt,w,h,fg,bg,sub){const c=document.createElement('canvas');c.width=256;c.height=Math.round(256*h/w);const g=c.getContext('2d');if(bg){g.fillStyle=bg;g.fillRect(0,0,256,c.height);}g.textAlign='center';g.textBaseline='middle';g.fillStyle=fg;let s=c.height*(sub?.5:.7);g.font=`800 ${s}px Saira`;while(g.measureText(txt).width>236){s-=2;g.font=`800 ${s}px Saira`;}if(!bg){g.shadowColor=fg;g.shadowBlur=14;}g.fillText(txt,128,c.height*(sub?.4:.53));if(sub){g.font=`600 ${c.height*.17}px Saira`;g.fillText(sub,128,c.height*.8);}
  const t=new T.CanvasTexture(c);t.colorSpace=T.SRGBColorSpace;t.magFilter=T.NearestFilter;return new T.Mesh(new T.PlaneGeometry(w,h),new T.MeshBasicMaterial({map:t,transparent:!bg}));}
const put=(m,x,y,z,ry=0)=>{m.position.set(x,y,z);m.rotation.y=ry;return m;};
// fighting happens around (0,0,-.6)
const CZ=-.6;
function crowd(n,ring,tint,time){ // seated and standing people, one draw call
  const s=new Set([L(0,6,0,0xffffff,1.1,.02),L(0,2,6,0xffffff,.9,.02)],0x777777);s.box(0,0,0,.42,.62,.26,0xffffff);s.box(0,-.55,0,.36,.56,.22,0x777788);s.box(0,.66,.01,.2,.25,.21,0xd8b49a);s.box(-.27,.1,.05,.1,.46,.14,0xdddddd);s.box(.27,.1,.05,.1,.46,.14,0xdddddd);
  const g=s.mesh().geometry,m=new T.MeshBasicMaterial({vertexColors:true});m.onBeforeCompile=q=>{q.uniforms.tm=time;q.vertexShader='uniform float tm;\n'+q.vertexShader.replace('#include <begin_vertex>','vec3 transformed=position;float ph=instanceMatrix[3][0]*7.3+instanceMatrix[3][2]*3.1;transformed.y+=max(0.,sin(tm*4.+ph))*.07;transformed.x+=sin(tm*1.7+ph)*.03;');};
  const I=new T.InstancedMesh(g,m,n),M=new T.Matrix4(),Q=new T.Quaternion(),c=new T.Color();let k=0;for(;k<n;k++){const p=ring(k);if(!p)break;Q.setFromAxisAngle(new T.Vector3(0,1,0),Math.atan2(-p[0],CZ-p[2]));const h=.9+s.r()*.25;M.compose(new T.Vector3(...p),Q,new T.Vector3(h,h,h));I.setMatrixAt(k,M);c.set(tint[Math.floor(s.r()*tint.length)]).multiplyScalar(p[3]||1);I.setColorAt(k,c);}
  I.count=k;I.frustumCulled=false;return I;}
const floor=(s,x,z,w,d,col,o)=>s.quad([x-w/2,0,z+d/2],[w,0,0],[0,0,-d],col,o);

export function buildArena(kind,time){
  const G=new T.Group();let s;
  if(kind==='gym'){
    s=new Set([L(-2.4,3.4,-3,0xffd9a0,1.5,.1),L(2.4,3.4,-3,0xffd9a0,1.5,.1),L(0,3.4,1.5,0xffd2a0,1.3,.1),L(-5,2,-6,0x6fa0ff,1,.1)],0x2c2622);
    floor(s,0,-1.5,12,12,0x5b4a3c,{nu:24,nv:24,noise:.25});
    s.quad([-2.6,.015,1.8],[5.2,0,0],[0,0,-5],0x2f4a63,{nu:13,nv:12,noise:.1,fn:(i,j)=>i==0||i==12||j==0||j==11?0xb8372c:undefined});
    const brick=(i,j)=>((j%2?i:i+.5)%3<.5?.8:1);
    s.quad([-6,0,-7.5],[12,0,0],[0,4,0],0x8a4f3a,{nu:30,nv:20,noise:.35,fn:(i,j)=>j<6?0x35505a:brick(i,j)});
    s.quad([-6,0,4.5],[0,0,-12],[0,4,0],0x8a4f3a,{nu:30,nv:20,noise:.35,fn:(i,j)=>j<6?0x35505a:brick(i,j)});s.quad([6,0,-7.5],[0,0,12],[0,4,0],0x8a4f3a,{nu:30,nv:20,noise:.35,fn:(i,j)=>j<6?0x35505a:brick(i,j)});
    s.quad([6,0,4.5],[-12,0,0],[0,4,0],0x6e4030,{nu:20,nv:14,noise:.3});s.quad([-6,4,-7.5],[12,0,0],[0,0,12],0x2a2522,{nu:8,nv:8});
    for(let i=0;i<4;i++)s.box(0,3.75,-6+i*3,12,.18,.16,0x4a3a2e);
    for(const[x,z]of[[-4.2,-4.6],[-4.4,-2.2],[4.2,-4.8]]){s.cyl(x,.75,z,.21,1.35,0x9a2a22,10,{nv:4,noise:.12});s.quad([x-.2,.75,z+.2],[.4,0,0],[0,0,-.4],0x6a1a14);s.box(x,2.1,z,.03,1.7,.03,0x888888);s.box(x,1.1,z,.46,.05,.46,0xd8d0c0);}
    for(const x of[-2.4,2.4])for(const z of[-3,1.5]){s.box(x,3.42,z,1.4,.05,.18,0xfff0cc,{glow:1.6});s.box(x,3.47,z,1.5,.06,.26,0x444444);}
    for(let i=0;i<4;i++){s.box(4.9-i*.1,.0,-1+i*.7,.9-.1*i,.2,.5,0x2b2b30);s.cyl(5.2,.35,-1+i*.7,.12,.1,0x111111,8);} s.box(5.3,.3,.1,.5,.06,2.6,0x5a5a62);
    s.box(-5.2,0,.6,.7,.45,2.2,0x5d3f28);s.box(-5.5,.45,.6,.12,1.4,2.2,0x3a5a66);
    s.quad([-5.96,1.7,-3.2],[0,0,-2.6],[0,1.6,0],0x7fb2ff,{glow:.9,nu:4,nv:3,fn:(i,j)=>(i+j)%3?1:.75});
    G.add(put(sign('NO EXCUSES',3.4,.8,'#f2c230','#1c2a30'),0,2.75,-7.44),put(sign('READ HIM',1.5,1,'#fff','#a3281e','THEN HIT HIM'),-3.6,2.5,-7.43),put(sign('ROUND 3',1.3,.9,'#ff4030','#0a0a0a','00:47'),3.7,2.6,-7.43));
  }
  if(kind==='club'){
    s=new Set([L(0,3.1,CZ-.3,0xffc070,3.4,.22),L(-5,1.6,-5,0xff5020,1.2,.2),L(5,1.6,-5,0xff5020,1.2,.2),L(0,2.5,4,0x3050a0,.8,.1)],0x15110f);
    floor(s,0,CZ,16,16,0x6a635c,{nu:32,nv:32,noise:.4,fn:(i,j,p)=>{const r=Math.hypot(p[0],p[2]-CZ);return r>2.5&&r<2.75?0xc9b13a:undefined;}});
    for(const[a,b]of[[[-8,0,-8],[16,0,0]],[[-8,0,8],[0,0,-16]],[[8,0,-8],[0,0,16]],[[8,0,8],[-16,0,0]]])s.quad(a,b,[0,3.6,0],0x55504c,{nu:20,nv:9,noise:.4,fn:(i,j)=>j===4&&i%4===0?.6:undefined});
    s.quad([-8,3.6,-8],[16,0,0],[0,0,16],0x2c2826,{nu:10,nv:10,noise:.3});
    for(const x of[-4,4])for(const z of[-5,0,4.5])s.box(x,0,z,.55,3.6,.55,0x6b645c,{nv:5,noise:.25});
    for(let i=0;i<5;i++)s.beam([-8,3.35-.12*(i%2),-6+i*2.6],[8,3.35-.12*(i%2),-6+i*2.6],.12,0x6a4a34);
    s.box(0,3,CZ-.3,.08,.6,.08,0x222222);s.cyl(0,2.86,CZ-.3,.3,.14,0x2f4a3a,10);s.box(0,2.8,CZ-.3,.2,.1,.2,0xffe0a0,{glow:1.8});
    for(const x of[-5.3,5.3]){s.cyl(x,0,-5,.36,.95,0x7a4a2a,10,{noise:.3,nv:3});for(let i=0;i<5;i++)s.box(x-.16+i*.08,.95,-5+(i%2)*.12,.07,.18+.1*(i%3),.07,i%2?0xff7a20:0xffc040,{glow:1.5});}
    for(let i=0;i<7;i++)s.box(-6.8+(i%3)*.75,Math.floor(i/3)*.7,3.5+(i%2)*.3,.7,.7,.7,0x7a5a38,{noise:.25});
    const w=[];for(let k=0;k<64;k++){const a=k/64*6.283*(1)+.05,r=3.35+(k%3)*.62;w.push([Math.sin(a)*r,.55+(k%3)*.06,CZ+Math.cos(a)*r,1-.22*(k%3)]);}
    for(let k=w.length-1;k>=0;k--)if(Math.abs(w[k][0])<.9&&w[k][2]>1)w.splice(k,1);
    G.add(crowd(64,k=>w[k],[0x9a7a68,0xa88a68,0x7a86a0,0xb06a58,0x9494a4],time));
    G.add(put(sign('CASH ONLY',1.7,.6,'#ff5a3a',null),-2.6,2.6,-7.9),put(sign('NO COPS NO CRYING',2.6,.6,'#ffd070','#1a1512'),2.3,2.5,-7.9));
  }
  if(kind==='roof'){
    s=new Set([L(-3.5,3,-3.5,0xff2fa0,2.4,.12),L(3.5,3,-3.5,0x20e0ff,2.4,.12),L(0,4,2.5,0x9a6cff,1.8,.1),L(0,3.4,CZ,0xffffff,.8,.15)],0x1a1830);
    floor(s,0,CZ,11,11,0x4a4e60,{nu:26,nv:26,noise:.22,fn:(i,j,p)=>{const r=Math.hypot(p[0],p[2]-CZ);return r>2.35&&r<2.75?0x9a2f8a:undefined;}});
    for(const[a,b]of[[[-5.5,0,-6.1],[11,0,0]],[[-5.5,0,4.9],[0,0,-11]],[[5.5,0,-6.1],[0,0,11]],[[5.5,0,4.9],[-11,0,0]]]){s.quad(a,b,[0,.95,0],0x3c3f52,{nu:12,nv:2,noise:.2});const n=b.map(v=>v/11);s.beam([a[0],.98,a[2]],[a[0]+b[0],.98,a[2]+b[2]],.09,b[0]?0xff2fa0:0x20e0ff,{glow:1.3});}
    let q=5;const rn=()=>(q=(q*16807)%2147483647)/2147483647;
    for(let i=0;i<46;i++){const a=i/46*6.283+rn()*.1,r=17+rn()*22,w=3.5+rn()*4,h=9+rn()*24,x=Math.sin(a)*r,z=Math.cos(a)*r-1,hue=[0x20e0ff,0xff2fa0,0xffc050,0x9a6cff][i%4];
      s.box(x,-14,z,w,14+h*.62,w,0x14142a,{glow:1});
      // lit windows on the side that faces us
      const f=Math.abs(x)>Math.abs(z)?[[x-Math.sign(x)*(w/2+.03),-6,z+Math.sign(x)*-w/2*.9],[0,0,Math.sign(x)*w*.9]]:[[x+Math.sign(z)*w/2*.9,-6,z-Math.sign(z)*(w/2+.03)],[-Math.sign(z)*w*.9,0,0]];
      s.quad(f[0],f[1],[0,h*.62+5,0],0x14142a,{glow:1,nu:7,nv:Math.round(h*.7+6),fn:(a,b)=>a%2&&b%2&&rn()>.45?(rn()>.75?hue:0x8a7a5a):null});
      if(i%5===0)s.box(x,h*.62,z,.15,3,.15,0x33334a,{glow:1});}
    s.box(-4.3,0,-4.8,1.5,1.1,1.1,0x565b70,{noise:.15});s.box(4.4,0,-4.9,1.2,1.5,1,0x565b70,{noise:.15});s.cyl(4.4,1.5,-4.9,.35,.12,0x222232,10);
    for(const x of[-2.7,2.7])s.box(x,0,-5.6,.12,4.7,.12,0x333348);
    G.add(put(sign('NEON KOJO',5,1.1,'#ff4fc0',null),0,4.3,-5.55),put(sign('24H RAMEN',2.4,.7,'#30f0ff',null),-8.5,4.4,-11,.4),put(sign('LUCKY 9',2.4,.9,'#ffd050',null),9,5.5,-11,-.5));
    const sk=new T.SphereGeometry(70,16,10),c=[],p=sk.attributes.position,k=new T.Color();for(let i=0;i<p.count;i++){const y=p.getY(i)/70;k.set(0x070716).lerp(new T.Color(0x5a2470),Math.max(0,1-Math.abs(y)*2.4));c.push(k.r,k.g,k.b);}sk.setAttribute('color',new T.Float32BufferAttribute(c,3));G.add(new T.Mesh(sk,new T.MeshBasicMaterial({vertexColors:true,side:T.BackSide,fog:false})));
  }
  if(kind==='cage'||kind==='title'){
    const ti=kind==='title',R=3.7;
    s=new Set(ti?[L(0,5,CZ,0xffd8d0,2.6,.05),L(-4,4,-4,0xff2020,2.6,.1),L(4,4,-4,0xff2020,2.6,.1)]:[L(0,5,CZ,0xffffff,3,.05),L(-4,4,2,0x9ac0ff,1,.1),L(4,4,-5,0x9ac0ff,1,.1)],ti?0x1a1012:0x2a2c33);
    s.quad([-R-.4,0,CZ+R+.4],[2*R+.8,0,0],[0,0,-2*R-.8],ti?0x8f8a88:0xc4c6c8,{nu:32,nv:32,noise:.07,fn:(i,j,p)=>{const r=Math.hypot(p[0],p[2]-CZ);return r>R+.25?null:r<1.15&&r>.95?(ti?0xb8121a:0x2a4a8a):r>R-.55?(ti?0x1a1a1e:0x30343c):undefined;}});
    const pt=k=>{const a=(k+.5)/8*6.2832;return[Math.sin(a)*R,CZ+Math.cos(a)*R];};
    for(let k=0;k<8;k++){const[a,b]=pt(k),[c,d]=pt(k+1),col=ti?0xb8121a:(k%2?0x2a4a8a:0x1a1c22);s.cyl(a,0,b,.11,1.95,col,8);s.beam([a,1.88,b],[c,1.88,d],.13,col);s.beam([a,.1,b],[c,.1,d],.14,0x1a1c22);
      for(let i=1;i<17;i++){const t=i/17,x=a+(c-a)*t,z=b+(d-b)*t,x2=a+(c-a)*(t+.24),z2=b+(d-b)*(t+.24),x3=a+(c-a)*(t-.24),z3=b+(d-b)*(t-.24);if(t+.24<=1.02)s.beam([x,.15,z],[x2,1.82,z2],.012,0x3c4048);if(t-.24>=-.02)s.beam([x,.15,z],[x3,1.82,z3],.012,0x3c4048);}}
    s.quad([-20,-.5,CZ+20],[40,0,0],[0,0,-40],0x15161a,{nu:8,nv:8});
    for(let i=0;i<4;i++){const a=i*Math.PI/2+Math.PI/4;s.beam([Math.sin(a)*4.5,5.6,CZ+Math.cos(a)*4.5],[Math.sin(a+Math.PI/2)*4.5,5.6,CZ+Math.cos(a+Math.PI/2)*4.5],.2,0x3a3d46);}
    for(let i=0;i<12;i++){const a=i/12*6.283;s.box(Math.sin(a)*3.9,5.35,CZ+Math.cos(a)*3.9,.4,.16,.4,ti&&i%2?0xff3030:0xfff4e0,{glow:1.7});}
    const w=[];for(let r=0;r<6;r++)for(let k=0;k<30+r*4;k++){const a=k/(30+r*4)*6.283+r*.1,d=5.6+r*1.05;w.push([Math.sin(a)*d,-.05+r*.42,CZ+Math.cos(a)*d,1-.13*r]);}
    for(let r=0;r<6;r++)for(let k=0;k<20;k++){const a=k/20*6.283,b=(k+1)/20*6.283,d=5.2+r*1.05;s.quad([Math.sin(b)*d,-.4+r*.42,CZ+Math.cos(b)*d],[(Math.sin(a)-Math.sin(b))*d,0,(Math.cos(a)-Math.cos(b))*d],[0,.42,0],0x1c1d24);}
    G.add(crowd(w.length,k=>w[k],ti?[0xa85050,0x84545c,0xb87068,0x6a5a6a]:[0x8496b8,0xb09884,0x6a7a9a,0xb88080,0x88a498],time));
    for(let i=0;i<4;i++){const a=i*Math.PI/2+Math.PI;G.add(put(sign(ti?'TITLE FIGHT':'FIGHT IQ',3.2,.9,ti?'#ff3a30':'#ffffff','#0a0c14',ti?'THE WARDEN':'CAGE NIGHT'),Math.sin(a)*9,6.4,CZ+Math.cos(a)*9,a+Math.PI));}
  }
  G.add(s.mesh());
  const mood={gym:[0xffe8cc,0x4a3a30,1.5,0xffe0b0,2.1],club:[0xffcf9a,0x2a1a12,.9,0xffb060,3],roof:[0xe0c0ff,0x4a5a90,2.3,0xb0f0ff,2.6],cage:[0xffffff,0x666a72,1.5,0xffffff,2],title:[0xffd0c8,0x501418,1.15,0xffe0d8,2.3]}[kind];
  return{group:G,mood,dispose(){G.traverse(o=>{if(o.geometry)o.geometry.dispose();if(o.material){o.material.map&&o.material.map.dispose();o.material.dispose();}});}};
}
