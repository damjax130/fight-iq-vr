import * as T from '../vendor/three.js';
import {Fighter,P,G,ik} from './fighter.js';
import {OPEN,DRIFT,HIT,FALL,REEL} from './cues.js';
import {READS,ACT,PUNCH,KICK,DEF,SPORTS,FOES,PUNISH} from './reads.js';
import {buildArena} from './arenas.js';
import {Panel,C} from './ui.js';
import {Input,Voice,namePunch} from './input.js';
import {sfx,wake,mute,crowdLevel} from './sound.js';
const V=(x=0,y=0,z=0)=>new T.Vector3(x,y,z),UP=V(0,1,0),clamp=(v,a,b)=>Math.max(a,Math.min(b,v)),pick=a=>a[Math.random()*a.length|0],shuffle=a=>{a=a.slice();for(let i=a.length-1;i>0;i--){const j=Math.random()*(i+1)|0;[a[i],a[j]]=[a[j],a[i]];}return a;};

/* ---------- saved progress (its own key, separate from the phone game) ---------- */
const KEY='fight-iq-vr-1',D0={m:{},beat:{B:0,K:0,M:0,A:0},set:{south:false,choices:'fade',kicks:'voice',sound:true},sport:'B',foe:0,seen:false};
let S;try{S={...D0,...JSON.parse(localStorage.getItem(KEY)||'{}')};S.set={...D0.set,...S.set};S.beat={...D0.beat,...S.beat};}catch{S=structuredClone(D0);}
const save=()=>{try{localStorage.setItem(KEY,JSON.stringify(S));}catch{}};
const mem=id=>S.m[id]||(S.m[id]={m:0,due:0,n:0,ok:0,rt:0});
const DAY=864e5;

/* ---------- scene ---------- */
const canvas=document.getElementById('c');
const R=new T.WebGLRenderer({canvas,antialias:true,powerPreference:'high-performance'});R.setPixelRatio(Math.min(devicePixelRatio,1.5));R.xr.enabled=true;R.xr.setReferenceSpaceType('local-floor');R.xr.setFramebufferScaleFactor(1);R.xr.setFoveation(.8);
const scene=new T.Scene(),stage=new T.Group(),cam=new T.PerspectiveCamera(58,1,.03,120);scene.add(stage,cam);
const hemi=new T.HemisphereLight(0xffffff,0x444444,1.5),sun=new T.DirectionalLight(0xffffff,2);sun.position.set(1.2,3.5,1.8);stage.add(hemi,sun,sun.target);sun.target.position.set(0,1,-.8);
const foe=new Fighter();stage.add(foe.root);
const uTime={value:0};let arena=null,arenaKind='';
function setArena(k){if(k===arenaKind)return;arenaKind=k;if(arena){stage.remove(arena.group);arena.dispose();}arena=buildArena(k,uTime);stage.add(arena.group);const m=arena.mood;hemi.color.set(m[0]);hemi.groundColor.set(m[1]);hemi.intensity=m[2];sun.color.set(m[3]);sun.intensity=m[4];}
// soft shadow under him
const blob=(()=>{const c=document.createElement('canvas');c.width=c.height=64;const g=c.getContext('2d'),r=g.createRadialGradient(32,32,4,32,32,32);r.addColorStop(0,'rgba(0,0,0,.6)');r.addColorStop(1,'rgba(0,0,0,0)');g.fillStyle=r;g.fillRect(0,0,64,64);const m=new T.Mesh(new T.PlaneGeometry(1.15,1.15),new T.MeshBasicMaterial({map:new T.CanvasTexture(c),transparent:true,depthWrite:false}));m.rotation.x=-Math.PI/2;stage.add(m);return m;})();
// your gloves
function gloveGeo(){const s=new T.SphereGeometry(.068,12,9);s.scale(.95,.98,1.25);const c=new T.CylinderGeometry(.043,.047,.09,10);c.rotateX(Math.PI/2);c.translate(0,0,.105);const th=new T.SphereGeometry(.03,8,6);th.scale(.9,.9,1.7);th.translate(.052,.012,-.005);
  const out={p:[],n:[],c:[]};[[s,1],[c,0],[th,1]].forEach(([g,k])=>{g=g.toNonIndexed();const p=g.attributes.position,n=g.attributes.normal;for(let i=0;i<p.count;i++){out.p.push(p.getX(i),p.getY(i),p.getZ(i));out.n.push(n.getX(i),n.getY(i),n.getZ(i));k?out.c.push(1,1,1):out.c.push(4,4,3.6);}});
  const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(out.p,3));g.setAttribute('normal',new T.Float32BufferAttribute(out.n,3));g.setAttribute('color',new T.Float32BufferAttribute(out.c,3));return g;}
const gGeo=gloveGeo(),gMat=new T.MeshLambertMaterial({color:0x1f4fb0,vertexColors:true}),ghostMat=new T.MeshBasicMaterial({color:0xffc93a,transparent:true,opacity:.62,depthWrite:false,fog:false});
const gloves={left:new T.Mesh(gGeo,gMat),right:new T.Mesh(gGeo,gMat)};gloves.right.scale.x=1;gloves.left.scale.x=1;gloves.right.scale.x=-1;stage.add(gloves.left,gloves.right);
const lineG=new T.BufferGeometry().setFromPoints([V(),V(0,0,-1)]),beams=['left','right'].map(()=>{const l=new T.Line(lineG,new T.LineBasicMaterial({color:0xffd35a,transparent:true,opacity:.7}));l.visible=false;stage.add(l);return l;}),dot=new T.Mesh(new T.SphereGeometry(.011,8,6),new T.MeshBasicMaterial({color:0xffd35a,fog:false}));dot.visible=false;stage.add(dot);
// legs (yours, and the ghost's)
class Leg{constructor(mat){this.g=new T.Group();const mk=(a,b,l)=>{const g=new T.CylinderGeometry(a,b,l,10);g.translate(0,-l/2,0);return new T.Mesh(g,mat);};this.th=mk(.085,.058,.45);this.sh=mk(.058,.036,.42);const f=new T.BoxGeometry(.085,.07,.24);f.translate(0,-.45,.07);this.sh.add(new T.Mesh(f,mat));this.g.add(this.th,this.sh);this.g.visible=false;stage.add(this.g);}
  set(hip,foot,pole){const m=V(),e=V();ik(hip,foot,.45,.42,pole,m,e);const o=(M,a,b)=>{M.position.copy(a);const y=V().subVectors(a,b).normalize(),z=pole.clone().addScaledVector(y,-pole.dot(y)).normalize();M.quaternion.setFromRotationMatrix(new T.Matrix4().makeBasis(V().crossVectors(y,z),y,z));};o(this.th,hip,m);o(this.sh,m,e);}}
const myLeg=new Leg(new T.MeshLambertMaterial({color:0x20242c})),ghostLeg=new Leg(ghostMat);
const ghost=new T.Mesh(gGeo,ghostMat);ghost.visible=false;ghost.renderOrder=4;stage.add(ghost);
const ring=new T.Mesh(new T.TorusGeometry(.13,.014,6,24),new T.MeshBasicMaterial({color:0xffc93a,transparent:true,opacity:.95,depthTest:false,fog:false}));ring.visible=false;ring.renderOrder=6;stage.add(ring);
const arrow=(()=>{const s=new T.Shape();s.moveTo(-.16,-.035);s.lineTo(.04,-.035);s.lineTo(.04,-.1);s.lineTo(.18,0);s.lineTo(.04,.1);s.lineTo(.04,.035);s.lineTo(-.16,.035);const m=new T.Mesh(new T.ShapeGeometry(s),new T.MeshBasicMaterial({color:0xffc93a,side:2,transparent:true,opacity:.95,depthTest:false,fog:false}));m.visible=false;m.renderOrder=6;stage.add(m);return m;})();
// flying bits
const N=70,bits=new T.InstancedMesh(new T.BoxGeometry(.016,.016,.016),new T.MeshBasicMaterial({color:0xffffff}),N),bit=[...Array(N)].map(()=>({p:V(0,-9,0),v:V(),l:0}));bits.frustumCulled=false;stage.add(bits);let bi=0;const M4=new T.Matrix4(),Q0=new T.Quaternion();bits.setColorAt(0,new T.Color());
function spray(at,dir,n,col,sp=2.2){const c=new T.Color(col);for(let i=0;i<n;i++){const b=bit[bi],k=bi;bi=(bi+1)%N;b.p.copy(at);b.v.copy(dir).multiplyScalar(sp*(.3+Math.random())).add(V((Math.random()-.5)*2,Math.random()*1.8,(Math.random()-.5)*2));b.l=.5+Math.random()*.6;bits.setColorAt(k,c);}bits.instanceColor.needsUpdate=true;}
// red flash when you get hit
const flash=(()=>{const c=document.createElement('canvas');c.width=c.height=64;const g=c.getContext('2d'),r=g.createRadialGradient(32,32,10,32,32,34);r.addColorStop(0,'rgba(190,10,10,.15)');r.addColorStop(1,'rgba(190,0,0,1)');g.fillStyle=r;g.fillRect(0,0,64,64);const m=new T.Mesh(new T.PlaneGeometry(1.1,1.1),new T.MeshBasicMaterial({map:new T.CanvasTexture(c),transparent:true,opacity:0,depthTest:false,depthWrite:false,fog:false}));m.position.z=-.25;m.renderOrder=20;m.visible=false;cam.add(m);return m;})();
/* ---------- panels ---------- */
const menu=new Panel(1.7,1.06,700),hud=new Panel(1.5,.3,520),info=new Panel(.86,.8,760),tag=new Panel(1.1,.16,560),pauseP=new Panel(.26,.1,600);
for(const p of[menu,hud,info,tag,pauseP])stage.add(p.mesh);
menu.mesh.position.set(-.12,1.42,-1.55);hud.mesh.position.set(0,2.45,-2.5);hud.mesh.rotation.x=.18;pauseP.mesh.position.set(-.55,.8,-.62);pauseP.mesh.rotation.set(-.7,.5,0,'YXZ');
const I=new Input(R,stage),mx=()=>S.set.south?-1:1;
const swapLR=s=>S.set.south?s.replace(/\b(left|right|Left|Right)\b/g,w=>({left:'right',right:'left',Left:'Right',Right:'Left'})[w]):s;
const name=a=>{let s=swapLR(ACT[a]);if(a==='cross')s=S.set.south?'Straight left':'Straight right';return s;};

/* ---------- the game ---------- */
class Quit extends Error{}
const g={now:0,ts:1,waits:[],token:0,mode:'menu',phase:'none',hearts:3,act:null,dist:1.35,drift:V(),base:V(),fwd:V(0,0,-1),right:V(1,0,0),heard:0,kickT:-9,fastT:-9};
const until=(fn,max=1e9)=>new Promise((ok,no)=>g.waits.push({fn,end:g.now+max,ok,no,k:g.token}));
const wait=s=>until(()=>false,s);
function stop(){g.token++;const w=g.waits;g.waits=[];w.forEach(q=>q.no(new Quit()));}
const run=f=>{stop();f().catch(e=>{if(!(e instanceof Quit))console.error(e);});};
const headW=()=>foe.world(foe.head),bodyW=()=>foe.world(V(0,-.1,0).add(foe.chest));
const flipX=v=>v; // his mirrored root scale handles southpaw
const foeH=()=>foe.look?.h||1;

/* --- moving him around you --- */
let fly=null;
function moveFoe(dt){
  const h=I.head,rp=foe.root.position;
  if(g.phase==='film'||g.phase==='down'||g.mode==='menu'){return;}
  const sway=Math.sin(g.now*.45)*.16,want=V(Math.sin(sway),0,-Math.cos(sway));
  g.fwd.lerp(want,1-Math.exp(-2*dt)).setY(0).normalize();g.right.crossVectors(g.fwd,UP).normalize();
  const t=V(h.x,0,h.z).addScaledVector(g.fwd,g.dist).addScaledVector(g.right,g.drift.x*mx()).addScaledVector(g.fwd,g.drift.z);
  const k=1-Math.exp(-(g.phase==='tell'||g.phase==='strike'?11:5)*dt);rp.x+=(t.x-rp.x)*k;rp.z+=(t.z-rp.z)*k;rp.x=clamp(rp.x,-1.6,1.6);rp.z=clamp(rp.z,-3,.6);
  const yaw=Math.atan2(h.x-rp.x,h.z-rp.z);let d=yaw-foe.root.rotation.y;d=Math.atan2(Math.sin(d),Math.cos(d));foe.root.rotation.y+=d*(1-Math.exp(-9*dt));foe.root.updateMatrix();
}
function launch(st,speed=1){ // throw it at where your head was
  const s=HIT[st],l=s.limb,i={L:24,R:25,LF:26,RF:27}[l],a={L:foe.fL,R:foe.fR}[l]?.clone()||V(foe.cur[l==='LF'?16:19],foe.cur[l==='LF'?17:20],foe.cur[l==='LF'?18:21]);
  const y=s.lvl==='head'?g.base.y-.05:s.lvl==='body'?g.base.y-.5:.42,to=V(g.base.x,y,g.base.z);const back=V().subVectors(foe.root.position,to).setY(0).normalize();to.addScaledVector(back,s.lvl==='head'?.13:.2);
  const b=foe.local(to),mid=a.clone().lerp(b,.55);if(s.arc)mid.x+=(s.lat<0?-1:1)*(s.lat?1:0)*s.arc*(s.limb==='R'||s.limb==='RF'?1:1);if(s.rise)mid.y-=.28;
  foe.cur[i]=1;foe.tgt[l].copy(a);fly={a,mid,b,t:0,d:s.fly/speed,l};foe.play([[s.hit,s.fly/speed,'in'],[s.hit,.07],[P({h:[0,.9,0]}),.34,'io']]);sfx.whoosh(s.limb.length>1?1:.6);
  return s.fly/speed;}
/* --- what you are doing right now, in right-hander terms --- */
const canHand=c=>I.hands[(c==='L')===(mx()>0)?'left':'right'];
function defense(base=g.base){
  const d=V().subVectors(I.head,base),r=d.dot(g.right)*mx(),u=d.y,f=d.dot(g.fwd);
  if(u<-.17&&-u>Math.abs(r)*.9)return'duck';if(Math.abs(r)>.12)return r<0?'slipL':'slipR';if(f<-.15)return'back';
  const near=c=>{const h=canHand(c);if(!h.on)return'';const v=V().subVectors(h.pos,I.head),hz=Math.hypot(v.x,v.z);return hz<.25&&v.y>-.24&&v.y<.14?'high':hz<.34&&v.y<=-.36&&v.y>-.8?'low':'';},L=near('L'),Rr=near('R');
  const can=[];if(L==='high'&&Rr==='high')can.push('guard');if(L==='high')can.push('covL');if(Rr==='high')can.push('covR');if(L==='low')can.push('ribL');if(Rr==='low')can.push('ribR');
  const w=g.read?.best;return can.includes(w)?w:can[0]||null;}
// would that defense really have saved you?
function saves(d,st){const s=HIT[st];if(!d)return false;if(s.lvl==='leg')return d==='back';if(d==='back')return true;
  if(s.lvl==='head'){if(d==='guard')return true;if(d==='duck')return st!=='upR';if(d==='slipL')return s.lat!==-1;if(d==='slipR')return s.lat!==1;if(d==='covL')return s.lat===-1;if(d==='covR')return s.lat===1;return false;}
  if(st==='teep')return['slipL','slipR','ribL','ribR'].includes(d);return d==='ribL'?s.lat===-1:d==='ribR'?s.lat===1:false;}
const same=(a,b)=>a===b||(a==='guard'&&(b==='covL'||b==='covR'))||(b==='rbody'&&a==='rbody');
function grade(r,a){
  if(same(a,r.best))return{g:'best'};if(r.opt[a])return{g:r.opt[a].good?'good':'bad',why:r.opt[a].why};
  if(r.atk){if(DEF.includes(a))return saves(a,r.cue)?{g:'good',why:'That kept you safe. There was a better answer.'}:{g:'bad',why:`${name(a)} doesn't stop this one.`};return{g:'bad',why:'You attacked while his shot was already on its way.'};}
  if(DEF.includes(a))return{g:'bad',why:'He gave you an opening and you let it go.'};return{g:'good',why:'It can score, but there was a bigger opening.'};}

/* --- your punches and kicks --- */
function onPunch(side,contact,d,where){
  const h=I.hands[side],sh=I.head.clone().addScaledVector(g.right,side==='left'?-.17:.17);sh.y-=.22;const rel=v=>V(v.dot(g.right)*mx(),v.y,v.dot(g.fwd));
  const want=g.phase==='follow'||g.phase==='combo'?g.ghost||'':g.read?.best||'';const loc=rel(d),rise=loc.y/(loc.length()||1);let body=contact?where==='body':d.y<-.15&&h.pos.y<headW().y-.28;if(body&&rise>(want.endsWith('up')?.25:.5)&&h.pos.y>bodyW().y-.12)body=false; // coming up the middle
  const a=namePunch(mx()>0?side:side==='left'?'right':'left',loc,rel(V().subVectors(body?bodyW():headW(),sh)),body,want),p=clamp(h.vel.length()/4,.35,1);g.fastT=g.now;
  const live=['tell','slow','follow','combo','coach'].includes(g.phase);
  if(contact){I.buzz(side,.4+.6*p,70);if(g.phase==='idle'||g.phase==='fake'&&!g.act){sfx.block();foe.jolt(loc.x>0?.25:-.25,-.12,0,.3);}else if(live&&g.phase!=='coach'){impact(a,p,I.hands[side].pos);}else sfx.block();}else sfx.whoosh(.4);
  if(live||g.phase==='fake')g.act={a,p,t:g.now};}
function impact(a,p,at){
  const m=mx(),yaw={jab:.1,cross:-.15,lhook:.9,rhook:-.9,lup:.1,rup:-.1,highR:-1.2,highL:1.2}[a]||0,up=a==='lup'||a==='rup',body=['lbody','rbody','jbody','midL','midR','teep'].includes(a),leg=a==='lowR'||a==='lowL';
  if(body){sfx.body(p);foe.jolt(0,.5*p,(a==='lbody'||a==='midL'?.2:-.2)*m,1.5);}else if(leg){sfx.body(p);foe.jolt(.1,.15,.2*m,1);}else{sfx.hit(p);foe.jolt(yaw*p*1.1*-m,-(up?1:.55)*p,yaw*.25*m*p,.35);}
  const dir=g.fwd.clone();if(!leg)spray(at,dir,body?5:9,0xdfeaf2,1.6);if(!body&&!leg)spray(at,dir.add(V(0,.3,0)),5+foe.dmg*4,0xb3121a);}
function kick(k,side){
  if(g.now-g.kickT<.7||!['tell','slow','follow','combo','coach','idle','fake'].includes(g.phase))return;
  if(!side&&g.phase==='slow'&&['low','mid','high'].includes(k)&&g.read&&[g.read.best,...Object.keys(g.read.opt)].filter(x=>x.slice(0,-1)===k&&KICK.includes(x)).length>1){voice.ask=k;say('Left or right?',2,C.gold);return;}voice.ask=null;g.kickT=g.now;
  let a=k;if(['low','mid','high'].includes(k)){const best=g.read?.best,sd=side?(mx()>0?side:side==='L'?'R':'L'):null;const known=[best,...Object.keys(g.read?.opt||{})].find(x=>x&&x.slice(0,-1)===k&&KICK.includes(x));a=sd?k+sd:known||k+'R';}
  if(a==='check'){sfx.whoosh(.4);g.checkT=g.now;if(['tell','slow','coach','fake'].includes(g.phase))g.act={a,p:1,t:g.now};return;}
  const L=(a.endsWith('L')?'L':'R')===(mx()>0?'L':'R')?-1:1,sx=a==='teep'||a==='knee'?1*mx():L; // -1 = your left leg
  const lv=a.slice(0,-1),to=lv==='high'?headW():lv==='low'?foe.world(foe.knee):bodyW();
  const hip=V(I.head.x,I.head.y-.78,I.head.z).addScaledVector(g.fwd,-.02).addScaledVector(g.right,.13*sx),st=V(hip.x,.1,hip.z).addScaledVector(g.fwd,-.25);
  const mid=st.clone().lerp(to,.5).addScaledVector(g.right,(a==='teep'||a==='knee'?0:.5)*sx);mid.y=Math.max(mid.y,a==='teep'?1.05:.5);
  g.leg={hip,st,mid,to,t:0,sx,a,done:false};sfx.whoosh(1);}
function moveLeg(dt){const l=g.leg;if(!l){myLeg.g.visible=false;return;}l.t+=dt;const f=l.t<.24?l.t/.24:Math.max(0,1-(l.t-.3)/.22);if(l.t>.52){g.leg=null;return;}
  const e=f*f*(3-2*f),p=l.st.clone().multiplyScalar((1-e)**2).addScaledVector(l.mid,2*e*(1-e)).addScaledVector(l.to,e*e);if(l.a==='knee')p.lerp(l.hip.clone().addScaledVector(g.fwd,.12).setY(l.hip.y-.36),e*.9);
  myLeg.g.visible=true;myLeg.set(l.hip,p,g.fwd.clone().addScaledVector(g.right,l.sx*.4).add(V(0,.8,0)).normalize());
  if(!l.done&&l.t>=.24){l.done=true;I.buzz('left',.5,60);I.buzz('right',.5,60);if(['tell','slow','follow','combo'].includes(g.phase))impact(l.a,1,l.to);else sfx.block();if(['tell','slow','follow','combo','coach','fake'].includes(g.phase))g.act={a:l.a,p:1,t:g.now};}}
function watchHands(dt){
  const hw=headW(),bw=bodyW(),pw=foe.world(foe.pelvis);
  for(const s of['left','right']){const h=I.hands[s];if(!h.on)continue;const v=h.vel.length(),fw=h.vel.dot(g.fwd);
    if(!h.armed&&!h.pend){const back=h.vel.dot(g.fwd)<-.35||v<.35;h.cool=(h.cool||0)-dt;if(back&&h.cool<=0){h.armed=true;h.peak=0;}continue;}
    h.peak=Math.max(h.peak*(1-dt*2.2),fw>-.3*v?v:0);
    // nearest point on this frame's path to him
    const seg=V().subVectors(h.pos,h.last),near=(c)=>{const t=clamp(V().subVectors(c,h.last).dot(seg)/(seg.lengthSq()||1),0,1);return h.last.clone().addScaledVector(seg,t).distanceTo(c);};
    const dh=near(hw)-.13,db=Math.min(near(bw)-.18,near(V().lerpVectors(bw,pw,.55))-.17),m=Math.min(dh,db);
    const k=h.hist.length,d=V().subVectors(h.pos,(h.hist.find(q=>g.nowT-q.t<=.06)||h.hist[k-2]||h.hist[0]).p);
    if(h.pend){const q=h.pend;q.t+=dt;if(m<q.m){q.m=m;q.d=d;q.w=dh<=db?'head':'body';}const up=h.vel.y>.45*v&&q.w==='body'&&h.pos.y<hw.y;if(!up&&(m>q.m+.02||m<-.07||q.t>.1)||q.t>.2||v<.8){if(up||h.vel.y>.45*v&&dh<.1)q.w='head';h.pend=null;onPunch(s,true,q.d,q.w);}continue;} // judge it where it was closest to him
    if(m<.075&&v>1&&fw>-.35*v&&h.vel.y>-.7*v){const w=dh<=db?'head':'body';h.armed=false;h.cool=.14;h.pend={t:0,m,d,w};continue;}
    const ext=V().subVectors(h.pos,I.head).setY(0).length();
    if(h.peak>2.1&&v<h.peak*.45&&ext>.36&&d.length()>.12){h.armed=false;h.cool=.2;if(m<.3)onPunch(s,true,d,dh<=db?'head':'body');else{sfx.whoosh(.4);if(['slow','tell','follow','coach','combo'].includes(g.phase))say('Too far. Step in.',1.1);}}
  }}

/* --- text around him --- */
let tagT=0;
function say(s,sec=1.4,col=C.ink){tagT=g.now+sec;tag.show((p,W,H)=>{p.back('rgba(8,10,14,.82)','rgba(0,0,0,0)');p.text(s,W/2,H*.7,H*.56,col,{a:'center',max:W-30});});}
function drawHud(){hud.show((p,W,H)=>{const f=g.foe,hp=clamp(g.hp/f.hp,0,1);p.text(f.n.toUpperCase(),0,54,54,C.ink);p.text(g.label||'',W,54,40,C.gold,{a:'right'});const c=p.g;c.fillStyle='#000a';c.fillRect(0,70,W,34);c.fillStyle=C.red;c.fillRect(3,73,(W-6)*hp,28);
  for(let i=0;i<3;i++){const x=22+i*56,y=132;c.fillStyle=i<g.hearts?C.red:'#3a3f46';c.beginPath();c.moveTo(x,y+30);c.bezierCurveTo(x-34,y+4,x-18,y-16,x,y);c.bezierCurveTo(x+18,y-16,x+34,y+4,x,y+30);c.fill();}
  p.text(g.score||'',W,150,36,C.dim,{a:'right',b:false});});}
function placeSide(){const s=1,p=headW();const at=V(I.head.x,0,I.head.z).addScaledVector(g.fwd,1.3).addScaledVector(g.right,.8*s);info.mesh.position.set(at.x,Math.max(1.3,I.head.y-.08),at.z);info.mesh.lookAt(stage.localToWorld(I.head.clone()));tag.mesh.position.set(I.head.x,0,I.head.z).addScaledVector(g.fwd,1.5).setY(2.02*Math.max(.95,foeH()));tag.mesh.lookAt(stage.localToWorld(I.head.clone()));}
function showChoices(r,list){info.show((p,W,H)=>{p.back();let y=p.wrap(swapLR(r.tell),30,64,W-60,44);y+=4;p.text('Do one:',30,y+8,28,C.dim,{b:false});y+=30;const h=(H-y-26)/4;list.forEach((a,i)=>{const c=p.g;c.fillStyle=C.card;c.fillRect(24,y,W-48,h-12);c.fillStyle=C.gold;c.fillRect(24,y,8,h-12);p.text(name(a),52,y+(h-12)*.66,Math.min(46,h*.5),C.ink,{max:W-110});y+=h;});});}
function showTell(r){info.show((p,W,H)=>{p.g.fillStyle=C.bg;const h=170;p.g.fillRect(0,0,W,h);p.wrap(swapLR(r.tell),28,62,W-56,44);});}

/* --- ghost that shows the right move --- */
function demo(a,t){
  ghost.visible=ghostLeg.g.visible=arrow.visible=ring.visible=false;if(!a)return;const m=mx(),h=I.head,at=(r,u,f)=>V(h.x,h.y+u,h.z).addScaledVector(g.right,r*m).addScaledVector(g.fwd,f),f=clamp((t%1.5)/.75,0,1),e=f*f*(3-2*f);
  if(PUNCH.includes(a)){const L=a[0]==='l'||a[0]==='j',s=L?-1:1,body=a.endsWith('body'),to=body?bodyW():headW(),st=at(.13*s,-.2,.22);let mid=st.clone().lerp(to,.5);if(a.includes('hook')||a==='lbody')mid.addScaledVector(g.right,.42*s*m);if(a.endsWith('up')){mid=st.clone().lerp(to,.6);mid.y=to.y-.45;st.y-=.12;}if(body&&a!=='lbody')mid.y-=.05;
    to.addScaledVector(g.fwd,-.14);const p=st.clone().multiplyScalar((1-e)**2).addScaledVector(mid,2*e*(1-e)).addScaledVector(to,e*e),n=st.clone().multiplyScalar(-2*(1-e)).addScaledVector(mid,2*(1-2*e)).addScaledVector(to,2*e);
    ghost.visible=true;ghost.scale.x=L===(m>0)?1:-1;ghost.position.copy(p);ghost.quaternion.setFromUnitVectors(V(0,0,-1),n.normalize());ring.visible=true;ring.position.copy(to);ring.lookAt(stage.localToWorld(h.clone()));}
  else if(a==='slipL'||a==='slipR'||a==='duck'||a==='back'){arrow.visible=true;const o=at(0,-.02,.95),k=.14*Math.sin(e*Math.PI/2);if(a==='duck'){arrow.position.copy(o).setY(o.y-k);arrow.lookAt(stage.localToWorld(h.clone()));arrow.rotateZ(-Math.PI/2);}else if(a==='back'){arrow.position.copy(at(0,-.42,.75-k*1.6));arrow.rotation.set(-Math.PI/2,0,0);arrow.rotateZ(-Math.PI/2);}else{const s=(a==='slipL'?-1:1)*m;arrow.position.copy(o).addScaledVector(g.right,s*k);arrow.lookAt(stage.localToWorld(h.clone()));if(s<0)arrow.rotateZ(Math.PI);}}
  else if(DEF.includes(a)){const s=a.endsWith('L')?-1:1,low=a.startsWith('rib'),to=at(.16*s,low?-.5:-.03,.1),st=at(.18*s,-.25,.35);ghost.visible=true;ghost.scale.x=(s<0)===(m>0)?1:-1;ghost.position.lerpVectors(st,to,e);ghost.rotation.set(low?-.5:1.3,0,0);}
  else{const s=(a.endsWith('L')?-1:1)*m,lv=a.slice(0,-1),hip=at(.13*s*m,-.78,.0),st=at(.2*s*m,-1.5,.05);let to=lv==='high'?headW():lv==='low'?foe.world(foe.knee):bodyW();if(a==='check'){to=hip.clone().addScaledVector(g.fwd,.38).addScaledVector(g.right,-.2*m).setY(hip.y-.32);hip.addScaledVector(g.right,-.26*m);}if(a==='knee')to=hip.clone().addScaledVector(g.fwd,.15).setY(hip.y-.35);
    const mid=st.clone().lerp(to,.5);if('low mid high'.includes(lv))mid.addScaledVector(g.right,.5*s);const p=st.multiplyScalar((1-e)**2).addScaledVector(mid,2*e*(1-e)).addScaledVector(to,e*e);ghostLeg.g.visible=true;ghostLeg.set(hip,p,g.fwd.clone().add(V(0,.8,0)).normalize());}
}

/* --- one position, start to finish --- */
const clearText=()=>{info.hide();g.ghost=null;};
async function holdDefense(accept,max){ // slow time: a defense counts once you hold it a moment
  const first=defense();let cur=null,since=g.now,t0=g.now;return until(()=>{if(g.act)return true;const d=defense();if(d!==cur){cur=d;since=g.now;}if(!d||!accept(d)||g.now-g.fastT<.4)return false;if(g.now-since>(d===first&&!['slipL','slipR','duck','back'].includes(d)?2.6:.26)&&g.now-t0>.35){g.act={a:d,p:1,t:g.now};return true;}return false;},max);}
function damage(n){g.hp-=n;const k=1-g.hp/g.foe.hp;if(S.sport!=='x')foe.hurt(k>.8?3:k>.5?2:k>.25?1:0);if(g.mode==='fight')drawHud();}
async function getHit(st,fresh){ // he lands one on you
  g.phase='strike';g.ts=1;if(fresh){g.base.copy(I.head);g.dist=HIT[st].limb.length>1?.95:.72;await wait(.12);await wait(launch(st,1.2)*.95);}
  sfx.ouch();I.buzz('left',1,160);I.buzz('right',1,160);flash.material.opacity=.95;if(g.mode==='fight'){g.hearts--;drawHud();}g.streak=0;await wait(.45);}
async function reel(a,big){const k=['lbody','rbody','jbody','midL','midR','teep'].includes(a)?'body':a?.startsWith('low')?'leg':'head';foe.play([[REEL[k],.09,'out'],[REEL[k],big?.3:.12],[P({}),.4,'io']]);g.dist=1.05;}
async function doRead(r,last){
  const m=mem(r.id),mode=S.set.choices,choices=mode==='always'||mode==='fade'&&m.m<2,sp=g.foe.speed;g.read=null;g.act=null;g.drift.set(0,0,0);g.dist=1.32;g.phase='idle';g.ts=1;fly=null;foe.bob=1;
  await wait((choices?.9:.7+Math.random()*1.3)/Math.min(sp,1.2));
  if(!choices&&g.mode==='fight'&&Math.random()<g.foe.fake)await fake();
  g.read=r;g.act=null;const s=r.atk?HIT[r.cue]:null;g.base.copy(I.head);g.phase='tell';g.dist=s?(s.limb.length>1?.98:.76):r.cue==='far'?.95:.78;const t0=g.now;
  if(!choices&&m.m<4&&mode!=='never')showTell(r);let tell=0;
  if(s){tell=s.tell/sp;foe.play([[s.w,tell,'out']]);}else{const k=OPEN[r.cue].map(([p,t])=>[p,t/sp,'out']);foe.play(k);tell=k.reduce((a,b)=>a+b[1],0);const d=DRIFT[r.cue];if(d)g.drift.set(d.dx||0,0,d.dz||0);}
  let res=null,used='';
  if(choices){
    await wait(tell*(s?.92:1));g.base.copy(I.head);g.phase='slow';g.ts=.1;foe.bob=.4;const list=shuffle([r.best,...Object.keys(r.opt)]);showChoices(r,list);sfx.tick();
    const needs=s||r.opt.back;await holdDefense(d=>!!s||d==='back',needs?25:25);const a=g.act;clearText();g.ts=1;
    if(!a){used='none';res={g:'bad',why:'You ran out of time.'};}else{used=a.a;res=grade(r,used);}
    if(s&&res.g!=='bad'&&!PUNCH.includes(used)){g.phase='strike';await wait(launch(r.cue,1));whiff(used);await wait(.1);}
    if(res.g==='bad'){foe.play([[s?s.w:P({}),.15]]);await wait(.16);await getHit(s?r.cue:pick(PUNISH[S.sport]),true);}
  }else if(s){
    // real time: get out of the way before it lands
    await until(()=>g.now-t0>tell*.35);g.base.copy(I.head);const early=()=>g.act;
    await until(early,tell*.65);
    if(!g.act||DEF.includes(g.act.a)||g.act.a==='check'){const pre=g.act;const d=launch(r.cue,sp);await until(()=>g.act&&g.act!==pre&&PUNCH.includes(g.act.a),d*.96);if(g.act===pre&&pre?.a!=='check')g.act=null;}
    const a=g.act;if(a&&a.a!=='check'){used=a.a;res=grade(r,used);if(res.g==='bad')await getHit(r.cue,!fly);}
    else{const checked=g.checkT&&g.now-g.checkT<1.1;let d=checked&&s.lvl==='leg'?'check':defense();if(d&&d!==r.best&&!same(d,r.best)&&!saves(d,r.cue)&&d!=='check')res=grade(r,d).g==='bad'?grade(r,d):{g:'bad',why:`${name(d)} doesn't stop this one.`};used=d||'none';res=res||(d?grade(r,d):{g:'bad',why:'You didn\'t move in time.'});if(res.g==='bad')await getHit(r.cue,false);else{whiff(used);await wait(.08);}}
  }else{
    const win=Math.max(1.5,(3.1-m.m*.22)/sp);await until(()=>g.act,tell+win);used=g.act?.a||'none';res=g.act?grade(r,used):{g:'bad',why:'You waited too long and the opening closed.'};if(res.g==='bad'){info.hide();await getHit(pick(PUNISH[S.sport]),true);}
  }
  info.hide();const rt=g.now-t0;m.n++;
  if(res.g==='best'){m.ok++;m.m=Math.min(6,m.m+1);m.due=Date.now()+[0,0,.4,1,3,7,14][m.m]*DAY;if(!choices){m.rt=m.rt?m.rt*.7+rt*.3:rt;}
    g.right_++;g.streak++;const attack=PUNCH.includes(used)||KICK.includes(used)&&used!=='check';g.phase='hit';
    if(attack){damage(11);reel(used,true);say(choices?'Clean':`Clean  ${rt.toFixed(1)}s`,1,C.green);sfx.roar();await wait(.35);}else say(choices?'Nice':'Nice defense',.9,C.green);
    if(r.then&&g.hp>0)await follow(r.then,choices,last);
  }else if(res.g==='good'){m.m=Math.max(m.m,1);g.phase='hit';if(!DEF.includes(used)&&used!=='check'){damage(4);reel(used);}g.okay++;await coach(r,res,used,false);}
  else{m.m=Math.max(0,m.m-2);m.due=0;if(g.mode==='fight'&&g.hearts<=0){save();return;}await coach(r,res,used,true);}
  save();}
function whiff(d){if(['guard','covL','covR','ribL','ribR','check'].includes(d)){sfx.block();I.buzz('left',.7,60);I.buzz('right',.7,60);}else{sfx.whoosh(1);}}
async function follow(a,slow,last){g.phase='follow';g.act=null;g.dist=.76;g.ts=slow?.3:.8;g.ghost=a;g.gt=g.now;tagT=g.now+9;say(`Now: ${name(a)}`,9,C.gold);
  const ok=await until(()=>g.act,slow?6:2.2);g.ghost=null;tagT=0;g.ts=1;if(!ok)return;const hitR=g.act.a===a;g.phase='hit';damage(hitR?9:5);reel(a,true);if(hitR){sfx.good();sfx.roar();}say(hitR?'Clean':'That lands too',.8,C.green);await wait(.4);
  if(g.hp>0&&!slow&&g.mode==='fight'&&Math.random()<.4)await combo();}
async function combo(){const list=pick([['jab','cross','lhook'],['lbody','lhook','cross'],['jab','rbody','lhook'],['cross','lhook','cross'],['rup','lhook','cross']]);foe.play([[OPEN.hurt[0][0],.3]]);say('He\'s hurt. Go!',.7,C.red);await wait(.5);
  for(const a of list){g.phase='combo';g.act=null;g.dist=.76;g.ghost=a;g.gt=g.now;say(name(a),2,C.gold);if(!await until(()=>g.act,1.9))break;damage(4);foe.play([[REEL[a.endsWith('body')?'body':'head'],.07,'out'],[OPEN.hurt[0][0],.25]]);if(g.hp<=0)break;await wait(.12);}
  g.ghost=null;tagT=0;g.phase='hit';foe.play([[P({}),.4]]);}
async function fake(){const f=pick(['jab','cross','lowR','wideR','hookL'].filter(x=>S.sport!=='B'||x!=='lowR')),s=HIT[f];g.phase='fake';g.act=null;g.base.copy(I.head);g.dist=.95;foe.play([[s.w,.26,'out'],[P({}),.2,'out']]);
  await until(()=>g.act,.55);if(g.act){say('That was a fake',1.2,C.red);g.bit++;await getHit(S.sport==='B'?'cross':pick(['cross','lowR']),true);if(g.hearts<=0)throw new Quit('lost');}g.phase='idle';g.dist=1.3;await wait(.35);}
async function coach(r,res,used,bad){
  g.phase='coach';g.act=null;g.ts=.25;fly=null;g.base.copy(I.head);const s=r.atk?HIT[r.cue]:null;foe.play(s?[[s.w,.35]]:OPEN[r.cue].map(([p,t])=>[p,t*.6]));g.dist=r.best==='teep'||KICK.includes(r.best)&&r.best!=='knee'?.95:.78;g.ghost=r.best;g.gt=g.now;
  info.show((p,W,H)=>{p.back(C.bg,bad?C.red:C.gold);let y=58;p.text(bad?'That got you hit':'Good, not best',28,y,40,bad?C.red:C.gold);y+=44;if(used!=='none')y=p.wrap(`${name(used)}: ${swapLR(res.why)}`,28,y,W-56,29,C.dim,{b:false});else y=p.wrap(swapLR(res.why),28,y,W-56,29,C.dim,{b:false});y+=24;p.text('Now do this:',28,y,28,C.dim,{b:false});y+=50;p.text(name(r.best),28,y,50,C.gold,{max:W-56});y+=42;p.wrap(swapLR(r.why),28,y,W-56,31,C.ink,{b:false});if(KICK.includes(r.best))p.text(kickHint(r.best),28,H-24,27,C.green,{b:false,max:W-56});});
  await wait(.5);const end=g.now+16;while(g.now<end){g.act=null;g.fastT=-9;g.base.lerp(I.head,.0);await holdDefense(d=>same(d,r.best),end-g.now);if(!g.act)break;if(same(g.act.a,r.best)){sfx.good();say('That\'s it',.8,C.green);break;}say(`Try: ${name(r.best)}`,1.2);}
  clearText();g.ts=1;foe.play([[P({}),.35]]);await wait(.35);}
const buttons=()=>S.set.kicks==='buttons'||!voice.live;
const kickHint=a=>{const k=a.slice(0,-1);if(!buttons())return a==='teep'?'Say "front kick"':a==='knee'?'Say "knee"':a==='check'?'Say "check"':`Say "${(a.endsWith('L')===(mx()>0))?'left':'right'} ${k==='mid'?'body':k==='high'?'head':'low'} kick"`;return a==='teep'?'Press A or X':a==='knee'?'Press B or Y':a==='check'?'Squeeze the grip':`Point at his ${k==='mid'?'body':k==='high'?'head':'leg'}, pull the trigger`;};

/* --- picking what comes next --- */
function pool(sp=S.sport){const pad=I.hands.left.kind==='pad'||!buttons();return READS.filter(r=>r.sports.includes(sp)&&(pad||!['teep','knee','check'].includes(r.best)));}
function nextRead(){const f=g.foe,all=pool().filter(r=>!g.used.includes(r.id));if(!all.length){g.used=g.used.slice(-4);return nextRead();}
  if(f.habit&&g.mode==='fight'&&Math.random()<.35){const h=all.filter(r=>f.habit.includes(r.id));if(h.length){const r=pick(h);g.used.push(r.id);return r;}}
  const t=Date.now(),sc=r=>{const m=mem(r.id);return(m.n===0?1.1:m.due<t?2-m.m*.15+(1-m.ok/m.n):.2)+Math.random()*.9;};const r=all.map(r=>[sc(r),r]).sort((a,b)=>b[0]-a[0])[0][1];g.used.push(r.id);return r;}
function setFoe(i){g.foe=FOES[i];foe.dress(g.foe.look,S.sport);foe.stance(S.set.south);g.hp=g.foe.hp;}
function begin(){menu.hide();clearText();recenter();g.used=[];g.hearts=3;g.right_=g.okay=g.bit=0;g.streak=0;g.dist=1.4;g.fwd.set(0,0,-1);g.phase='idle';g.ghost=null;g.drift.set(0,0,0);foe.snap(P({}));foe.root.position.set(I.head.x,0,I.head.z-1.7);foe.root.visible=true;pauseP.show(p=>p.button('Pause',0,0,p.cv.width,p.cv.height,()=>pause()));}
function recenter(){const xr=R.xr.isPresenting;if(!xr)return;const p=cam.getWorldPosition(V()),d=cam.getWorldDirection(V());stage.position.set(p.x,0,p.z);stage.rotation.y=Math.atan2(-d.x,-d.z);stage.updateMatrixWorld(true);I.head.set(0,p.y,0);}
async function fight(i){
  g.mode='fight';S.foe=i;save();setArena(FOES[i].place);setFoe(i);begin();g.label='';g.score='';drawHud();crowdLevel(.09);let lost=false;
  try{
    say(g.foe.n,2.2,C.gold);await wait(2.2);
    for(let rd=1;rd<=3&&!lost;rd++){g.label=rd===3?'FINAL ROUND':`ROUND ${rd}`;drawHud();say(g.label,1.3,C.gold);sfx.bell(1);await wait(1.2);
      for(let k=0;k<4;k++){await doRead(nextRead(),rd===3&&k===3);g.score=`${g.right_} clean`;drawHud();if(g.hearts<=0){lost=true;break;}if(g.hp<=0)break;}
      if(g.hp<=0||lost)break;if(rd<3){sfx.bell(2);g.phase='idle';g.dist=1.6;info.hide();const tip=g.foe.tip&&rd===1?g.foe.tip:g.bit?'Don\'t bite on the fakes. Wait for the real one.':'Hands back to your face after every punch.';info.show((p,W,H)=>{p.back(C.bg,C.gold);p.text('Your corner',28,66,44,C.gold);p.wrap(swapLR(tip),28,130,W-56,42,C.ink,{b:false});p.text(`${g.right_} clean, ${g.okay} good`,28,H-30,32,C.dim,{b:false});});await wait(4.5);info.hide();}}
  }catch(e){if(e.message!=='lost')throw e;lost=true;}
  clearText();g.phase='down';g.ts=1;tagT=0;const ko=g.hp<=0;
  if(lost){sfx.bell(3);say('He got you',2.4,C.red);foe.play([[P({L:[.3,.75,.05],R:[-.3,.75,.05],b:[-.15,0,0],hd:[-.2,0,0]}),.4],[P({L:[.3,.7,.05],R:[-.3,.7,.05],b:[-.1,0,0]}),1.4],[P({}),.5]]);await wait(2.4);}
  else if(ko){g.ts=.3;foe.play([[REEL.head,.12,'out'],...FALL[Math.random()<.65?'back':'crumple']]);sfx.roar();sfx.fall();spray(headW(),g.fwd.clone().add(V(0,.6,0)),26,0xb3121a,2.4);await wait(.9);g.ts=1;say('KNOCKOUT',2.6,C.gold);sfx.bell(3);sfx.roar();foe.bob=0;await wait(2.8);}
  else{sfx.bell(3);say('You win on points',2.6,C.gold);sfx.roar();foe.play([[OPEN.tired[0][0],.6]]);await wait(2.6);}
  const up=!lost&&S.beat[S.sport]<=i;if(up)S.beat[S.sport]=i+1;if(!lost&&i<4)S.foe=i+1;save();result(lost,ko,i,up);}
async function practice(){g.mode='practice';setArena(FOES[S.foe].place);setFoe(S.foe);g.hp=1e9;begin();hud.hide();crowdLevel(.02);say('Practice. No hearts.',1.8,C.gold);await wait(1.8);for(;;){await doRead(nextRead());g.hp=1e9;}}
function film(k=0){stop();g.mode='film';const list=pool();k=(k+list.length)%list.length;const r=g.read=list[k];if(g.phase!=='film'){setArena(FOES[S.foe].place);setFoe(S.foe);begin();pauseP.hide();hud.hide();}g.phase='film';g.film=k;foe.bob=.5;g.ts=.5;menu.hide();
  foe.root.position.set(.55,0,-1.35);foe.root.rotation.y=g.spin||0;foe.root.updateMatrix();g.fwd.set(0,0,-1);g.right.set(1,0,0);g.ghost=g.show?r.best:null;g.gt=g.now;const s=r.atk?HIT[r.cue]:null;
  menu.mesh.position.set(-.85,1.42,-1.35);menu.mesh.rotation.y=.5;
  menu.show((p,W,H)=>{p.back();p.text(`Film room  ${k+1} of ${list.length}`,40,64,38,C.dim,{b:false});let y=p.wrap(swapLR(r.tell),40,140,W-80,62);if(g.show){p.text(name(r.best),40,y+34,54,C.gold);p.wrap(swapLR(r.why),40,y+86,W-80,36,C.ink,{b:false});}
    const b=H-130,w=(W-80-60)/4;p.button('Back',40,b,w,90,()=>film(k-1));p.button('Next',60+w,b,w,90,()=>film(k+1));p.button(g.show?'Hide answer':'Show answer',80+2*w,b,w,90,()=>{g.show=!g.show;film(k);},{on:g.show});p.button('Menu',100+3*w,b,w,90,()=>home());p.button('Turn him',W-260,40,220,74,()=>{g.spin=(g.spin||0)+Math.PI/4;film(k);});});
  run(async()=>{for(;;){foe.play([[P({}),.4]]);await wait(.9);if(s){foe.play([[s.w,s.tell,'out']]);await wait(s.tell*2+.9);g.base.copy(foe.world(V(0,1.62,.8)));launch(r.cue,1);await wait(1.6);}else{foe.play(OPEN[r.cue]);await wait(4);}}});}

/* ---------- menus ---------- */
function toMenu(){stop();g.mode='menu';g.phase='none';g.ts=1;fly=null;g.leg=null;g.ghost=null;clearText();hud.hide();tag.hide();pauseP.hide();menu.mesh.position.set(-.3,1.42,-1.5);menu.mesh.rotation.set(0,.12,0);crowdLevel(.03);}
function pose3(){foe.root.visible=true;foe.bob=1;foe.snap(P({}));foe.root.position.set(1.05,0,-1.75);foe.root.rotation.y=-.45;foe.root.updateMatrix();}
function home(first){toMenu();if(first)recenter();setArena(FOES[S.foe].place);setFoe(S.foe);pose3();g.spin=0;
  menu.show((p,W,H)=>{p.back();p.text('FIGHT IQ VR',40,78,66,C.gold);const pl=pool(),lk=pl.filter(r=>mem(r.id).m>=3).length;p.text(`${lk} of ${pl.length} ${SPORTS[S.sport]} reads learned`,W-40,70,32,C.dim,{b:false,a:'right'});
    const tw=(W-80-45)/4;Object.entries(SPORTS).forEach(([k,n],i)=>p.button(n,40+i*(tw+15),104,tw,74,()=>{S.sport=k;S.foe=Math.min(S.foe,S.beat[k],4);save();home();},{on:S.sport===k}));
    const lw=W*.55;FOES.forEach((f,i)=>{const lock=i>S.beat[S.sport];p.button(lock?'Locked':f.n,40,200+i*102,lw,90,()=>{S.foe=i;save();home();},{on:S.foe===i,off:lock,size:40,sub:lock?`Beat ${FOES[i-1].n} first`:(i<S.beat[S.sport]?'Beaten. ':'')+f.line});});
    const x=40+lw+20,w=W-x-40;p.button('FIGHT',x,200,w,150,()=>run(()=>fight(S.foe)),{on:true,size:72});p.button('Practice',x,366,w,80,()=>run(practice));p.button('Film room',x,460,w,80,()=>{g.phase='none';g.show=false;film(0);});p.button('Weak spots',x,554,w,72,()=>weak());p.button('Settings',x,638,w,68,()=>settings());});
  if(!S.seen)intro();}
function intro(){menu.show((p,W,H)=>{p.back(C.bg,C.gold);p.text('How this works',50,92,64,C.gold);let y=160;for(const s of['Read him, then really do it. Throw the punch, slip your head, cover up.','New positions freeze and show four choices. The choices go away as you learn them.',voice.live?'Kicks are by voice. Say "right low kick", "left head kick", "body kick", "front kick", "knee" or "check".':'Kicks use the controllers. Point at his leg, body or head and pull the trigger.','Clear the space around you. Punch at him, not through your walls.'])y=p.wrap(s,50,y,W-100,40,C.ink,{b:false})+22;p.button('Got it',W/2-180,H-130,360,92,()=>{S.seen=true;save();home();},{on:true});});}
function weak(){const l=pool().map(r=>[r,mem(r.id)]).filter(([,m])=>m.n).sort((a,b)=>a[1].ok/a[1].n-b[1].ok/b[1].n).slice(0,6);menu.show((p,W,H)=>{p.back();p.text('Weak spots',40,78,60,C.gold);if(!l.length)p.wrap('Nothing yet. Fight or practice, and the positions you miss most show up here.',40,170,W-80,42,C.ink,{b:false});l.forEach(([r,m],i)=>{const y=150+i*84,k=m.ok/m.n;p.text(swapLR(r.tell),40,y,36,C.ink,{b:false,max:W*.66});p.text(`${m.ok} of ${m.n}${m.rt?`, ${m.rt.toFixed(1)}s`:''}`,W-40,y,34,k<.5?C.red:k<.8?C.gold:C.green,{a:'right'});p.g.fillStyle=C.line;p.g.fillRect(40,y+16,W-80,8);p.g.fillStyle=k<.5?C.red:k<.8?C.gold:C.green;p.g.fillRect(40,y+16,(W-80)*k,8);});p.button('Practice these',40,H-116,420,84,()=>run(practice),{on:true,off:!l.length});p.button('Menu',W-300,H-116,260,84,()=>home());});}
function settings(){const st=S.set,ch={fade:'Fade as I learn',always:'Always on',never:'Never'};menu.show((p,W,H)=>{p.back();p.text('Settings',40,78,60,C.gold);const row=(y,l,opts,cur,set)=>{p.text(l,40,y+50,40,C.ink);const w=(W*.66)/opts.length-12;opts.forEach(([v,n],i)=>p.button(n,W*.31+i*(w+12),y,w,78,()=>{set(v);save();settings();},{on:cur===v,size:32}));};
    row(120,'Stance',[[false,'Right-handed'],[true,'Southpaw']],st.south,v=>{st.south=v;foe.stance(v);});row(220,'Choices',Object.entries(ch),st.choices,v=>st.choices=v);row(320,'Kicks',[['voice','Voice'],['buttons','Buttons']],st.kicks,v=>{st.kicks=v;v==='voice'?voice.start():voice.stop();});row(420,'Sound',[[true,'On'],[false,'Off']],st.sound,v=>{st.sound=v;mute(!v);});
    const vs={wait:'Waiting for the mic. Kicks use the buttons until it starts.',on:'Listening. Say a kick to test it.',idle:'Voice is off.',none:'This browser has no speech recognition, so kicks use the buttons.',blocked:'The mic is blocked or offline, so kicks use the buttons.'}[voice.state==='idle'&&voice.want?'wait':voice.state];p.text(vs,40,565,34,voice.live?C.green:C.dim,{b:false,max:W-80});if(voice.heard&&voice.live)p.text(`Heard: ${voice.heard.slice(-40)}`,40,612,34,C.gold,{b:false,max:W-380});p.button('Menu',W-300,H-116,260,84,()=>home());});g.phase='settings';}
function pause(){stop();g.phase='none';g.ts=0;clearText();tag.hide();fly=null;menu.mesh.position.set(I.head.x,1.42,I.head.z).addScaledVector(g.fwd,.7);menu.mesh.lookAt(stage.localToWorld(I.head.clone()));g.mode='menu';pauseP.hide();menu.show((p,W,H)=>{p.back();p.text('Paused',W/2,240,90,C.gold,{a:'center'});p.button('Start over',W/2-420,H-320,400,120,()=>run(()=>hud.fn?fight(S.foe):practice()));p.button('Menu',W/2+20,H-320,400,120,()=>home(),{on:true});});}
function result(lost,ko,i,up){const f=FOES[i];toMenu();const w=pool().map(r=>[r,mem(r.id)]).filter(([r,m])=>g.used.includes(r.id)&&m.m===0)[0];menu.show((p,W,H)=>{p.back(C.bg,lost?C.red:C.gold);p.text(lost?'You lost':ko?'Knockout':'You win',50,120,96,lost?C.red:C.gold);p.text(`${g.right_} clean, ${g.okay} good${g.bit?`, ${g.bit} fakes bitten`:''}`,50,190,44,C.ink,{b:false});let y=270;if(up)y=p.wrap(i<4?`${FOES[i+1].n} is unlocked.`:`You beat The Warden. ${SPORTS[S.sport]} champion.`,50,y,W-100,48,C.green)+20;if(lost&&f.tip)y=p.wrap(`Tip: ${swapLR(f.tip)}`,50,y,W-100,44,C.ink,{b:false})+20;if(w)p.wrap(`Work on this: ${swapLR(w[0].tell)}. ${name(w[0].best)}.`,50,y,W-100,40,C.dim,{b:false});
  p.button(lost?'Rematch':i<4?'Next fight':'Fight again',50,H-150,420,108,()=>run(()=>fight(lost?i:Math.min(4,i+(i<4?1:0)))),{on:true});p.button('Practice',490,H-150,300,108,()=>run(practice));p.button('Menu',810,H-150,300,108,()=>home());});}

/* ---------- voice, buttons, pointers ---------- */
const voice=new Voice(({k,side})=>{g.heard=g.now;if(S.set.kicks==='voice')kick(k,side);if(g.phase==='settings')settings();});
function press({side,b}){
  const h=I.hands[side];if(b==='stick'&&g.mode!=='menu'){g.mode==='film'?home():pause();return;}
  if(b==='trigger'||b==='a'){for(const p of[menu,pauseP]){if(!p.mesh.visible||!h.ray)continue;const q=p.hit(h.ray.o.clone().applyMatrix4(I.inv),h.ray.d.clone().transformDirection(I.inv));if(q&&q.i>=0){const cb=p.btn[q.i].cb;if(cb){sfx.tick();I.buzz(side,.4,30);cb();}return;}}}
  if(g.mode==='menu'||g.mode==='film'||!buttons()||h.vel.length()>1.2)return;
  if(b==='a')kick('teep');else if(b==='b')kick('knee');else if(b==='squeeze'){if(g.read&&(g.read.best==='check'||g.read.opt.check))kick('check');}
  else if(b==='trigger'&&h.ray&&S.sport!=='B'){const o=h.ray.o.clone().applyMatrix4(I.inv),d=h.ray.d.clone().transformDirection(I.inv),t=V().subVectors(foe.root.position,o).setY(0).length()/Math.max(.2,Math.hypot(d.x,d.z)),y=o.y+d.y*t,hy=headW().y;kick(y>hy-.24?'high':y>hy-.95?'mid':'low',side==='left'?'L':'R');}}
function pointers(){let any=false;['left','right'].forEach((s,i)=>{const h=I.hands[s],l=beams[i];l.visible=false;if(!h.on||!h.ray||g.mode!=='menu'&&g.mode!=='film'&&!pauseP.mesh.visible)return;const o=h.ray.o.clone().applyMatrix4(I.inv),d=h.ray.d.clone().transformDirection(I.inv);
    for(const p of[menu,pauseP]){if(!p.mesh.visible)continue;const q=p.hit(o,d);if(!q)continue;l.visible=true;l.position.copy(o);l.quaternion.setFromUnitVectors(V(0,0,-1),d);l.scale.z=q.t;dot.position.copy(o).addScaledVector(d,q.t);any=true;const was=p.hot;if(q.i!==was&&(q.i>=0||p.hotBy===s)){p.hot=q.i;p.hotBy=s;p.draw();if(q.i>=0)I.buzz(s,.15,12);}break;}});dot.visible=any;}

/* ---------- frame ---------- */
let last=0;
function tick(ms,frame){
  const t=g.nowT=ms/1000,real=clamp(t-last,.001,.05);last=t;g.now+=real;uTime.value=t;const dt=real*g.ts,xr=R.xr.isPresenting;
  if(!xr&&!I.fake){const a=t*.12;cam.position.set(Math.sin(a)*.5-.1,1.55,.95);cam.lookAt(.25,1.2,-1.3);stage.position.set(0,0,0);stage.rotation.y=0;}
  scene.updateMatrixWorld();if(xr)R.xr.updateCamera(cam);I.update(frame,cam,t,real);
  for(const p of I.press.splice(0))press(p);
  moveFoe(real);
  if(fly){fly.t+=dt;const f=clamp(fly.t/fly.d,0,1),e=f*f*(2-f);foe.tgt[fly.l].copy(fly.a).multiplyScalar((1-e)**2).addScaledVector(fly.mid,2*e*(1-e)).addScaledVector(fly.b,e*e);if(fly.t>fly.d+.5)fly=null;}
  foe.update(dt,real);foe.root.updateMatrix();blob.position.set(foe.root.position.x,.02,foe.root.position.z);
  if((xr||I.fake)&&g.mode!=='menu'&&g.mode!=='film')watchHands(real);moveLeg(real);
  if(g.ghost)demo(g.ghost,g.now-g.gt);else demo(null);
  const w=g.waits;for(let i=0;i<w.length;i++){const q=w[i];let r=false;try{r=q.fn();}catch(e){console.error(e);}if(r||g.now>=q.end){w.splice(i--,1);q.ok(r);}}
  for(const s of['left','right']){const h=I.hands[s],m=gloves[s];m.visible=h.on&&(xr||!!I.fake);m.position.copy(h.pos);if(I.fake)m.quaternion.identity();else if(h.kind==='hand')m.quaternion.copy(h.q);else m.quaternion.copy(h.q);}
  for(let i=0;i<N;i++){const b=bit[i];if(b.l>0){b.l-=dt;b.v.y-=7*dt;b.p.addScaledVector(b.v,dt);if(b.p.y<.01){b.p.y=.01;b.v.set(0,0,0);}}const s=b.l>0?1:.001;M4.compose(b.p,Q0,V(s,s,s));bits.setMatrixAt(i,M4);}bits.instanceMatrix.needsUpdate=true;
  if(flash.material.opacity>0){flash.material.opacity=Math.max(0,flash.material.opacity-real*2.2);flash.visible=flash.material.opacity>.01;}
  if(tag.mesh.visible&&g.now>tagT)tag.hide();placeSide();pointers();if(!g.dry)R.render(scene,cam);}
R.setAnimationLoop(tick);
function size(){R.setSize(innerWidth,innerHeight,false);cam.aspect=innerWidth/innerHeight;cam.fov=cam.aspect<1?72:52;cam.updateProjectionMatrix();}addEventListener('resize',()=>R.xr.isPresenting||size());size();

/* ---------- the page you see before putting it on ---------- */
const $=id=>document.getElementById(id),btn=$('go'),msg=$('msg');
await document.fonts.load('800 40px Saira').catch(()=>{});await document.fonts.load('600 40px Saira').catch(()=>{});
mute(!S.set.sound);setArena(FOES[S.foe].place);setFoe(S.foe);foe.root.position.set(.55,0,-1.5);foe.root.rotation.y=-.12;foe.root.updateMatrix();
const ok=navigator.xr&&await navigator.xr.isSessionSupported('immersive-vr').catch(()=>false);
if(ok){btn.disabled=false;btn.textContent='Enter VR';msg.textContent='Clear a few steps of space around you first.';}else{btn.textContent='Needs a Quest';msg.textContent='Open this page in the browser on your headset.';}
btn.onclick=async()=>{wake();btn.disabled=true;msg.textContent='Starting...';try{if(S.set.kicks==='voice'){let mic=true;try{const s=await navigator.mediaDevices.getUserMedia({audio:true});s.getTracks().forEach(t=>t.stop());}catch{mic=false;}if(mic)voice.start();else voice.state='blocked';}
    const s=await navigator.xr.requestSession('immersive-vr',{requiredFeatures:['local-floor'],optionalFeatures:['hand-tracking','bounded-floor']});await R.xr.setSession(s);const fr=s.supportedFrameRates;if(fr&&s.updateTargetFrameRate)s.updateTargetFrameRate([...fr].includes(90)?90:72).catch(()=>{});
    s.addEventListener('end',()=>{voice.stop();toMenu();menu.hide();btn.disabled=false;msg.textContent='Welcome back.';foe.root.visible=true;foe.root.position.set(.55,0,-1.5);foe.root.rotation.y=-.12;foe.root.updateMatrix();size();crowdLevel(0);});
    s.addEventListener('visibilitychange',()=>{if(s.visibilityState==='hidden'&&['fight','practice'].includes(g.mode))pause();});
    setTimeout(()=>home(true),350);
  }catch(e){btn.disabled=false;msg.textContent=/activation/i.test(e.message)?'Mic is set. Tap Enter VR again.':'VR didn\'t start. Tap to try again.';console.warn(e.message);}};
if('serviceWorker'in navigator&&location.protocol==='https:')navigator.serviceWorker.register('sw.js').catch(()=>{});
window.__fiq={tick,canHand,g,I,foe,S,READS,FOES,voice,kick,run,fight,practice,film,home,weak,settings,doRead,setFoe,setArena,begin,menu,info,R,scene,cam,stage,cues:{OPEN,HIT},wait,until,press,mem,ready:true};
