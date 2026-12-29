// Your head, your hands, your voice. Everything is converted to stage space.
import * as T from '../vendor/three.js';
const V=()=>new T.Vector3();
export class Hand{constructor(side){this.side=side;this.pos=V();this.vel=V();this.q=new T.Quaternion();this.hist=[];this.on=false;this.armed=true;this.peak=0;this.lost=0;this.kind='pad';this.btn={};this.pinch=false;this.ray=null;this.last=V();}
  push(p,q,t,dt){this.last.copy(this.pos);this.pos.copy(p);if(q)this.q.copy(q);this.hist.push({t,p:p.clone()});while(this.hist.length>2&&t-this.hist[0].t>.13)this.hist.shift();
    const a=this.hist.find(h=>t-h.t<=.065)||this.hist[0],d=Math.max(t-a.t,.004);if(this.hist.length>1)this.vel.subVectors(p,a.p).divideScalar(d);this.on=true;this.lost=0;}}
export class Input{
  constructor(renderer,stage){this.r=renderer;this.stage=stage;this.head=V();this.headQ=new T.Quaternion();this.hands={left:new Hand('left'),right:new Hand('right')};this.inv=new T.Matrix4();this.sel=[];this.press=[];this.src={};this.fake=null;}
  update(frame,camera,t,dt){
    this.inv.copy(this.stage.matrixWorld).invert();const iq=new T.Quaternion().setFromRotationMatrix(this.inv);
    camera.getWorldPosition(this.head).applyMatrix4(this.inv);camera.getWorldQuaternion(this.headQ).premultiply(iq);
    if(this.fake){for(const s of['left','right'])this.hands[s].push(this.fake[s],null,t,dt);return;}
    const ses=this.r.xr.getSession(),ref=this.r.xr.getReferenceSpace();if(!ses||!frame||!ref)return;
    const seen={};
    for(const src of ses.inputSources){const h=this.hands[src.handedness];if(!h||seen[src.handedness])continue;let p,q,m=null;
      if(src.hand&&frame.getJointPose){const j=src.hand.get('middle-finger-phalanx-proximal'),w=src.hand.get('wrist'),a=j&&frame.getJointPose(j,ref),b=w&&frame.getJointPose(w,ref);if(!a||!b)continue;h.kind='hand';p=V().copy(a.transform.position);q=new T.Quaternion().copy(b.transform.orientation);
        const x=frame.getJointPose(src.hand.get('index-finger-tip'),ref),y=frame.getJointPose(src.hand.get('thumb-tip'),ref);if(x&&y){const d=V().copy(x.transform.position).distanceTo(V().copy(y.transform.position)),was=h.pinch;h.pinch=was?d<.032:d<.018;if(h.pinch&&!was)this.press.push({side:h.side,b:'trigger'});}}
      else if(src.gripSpace){const g=frame.getPose(src.gripSpace,ref);if(!g)continue;h.kind='pad';q=new T.Quaternion().copy(g.transform.orientation);p=V().set(0,-.01,-.045).applyQuaternion(q).add(g.transform.position);
        const gp=src.gamepad;if(gp)gp.buttons.forEach((b,i)=>{const n=['trigger','squeeze',,'stick','a','b'][i];if(n&&b.pressed&&!h.btn[i])this.press.push({side:h.side,b:n});h.btn[i]=b.pressed;});if(gp){h.axis=gp.axes[2]||0;h.axisY=gp.axes[3]||0;}}
      else continue;
      if(src.targetRaySpace){const r=frame.getPose(src.targetRaySpace,ref);if(r)h.ray={o:V().copy(r.transform.position),d:V().set(0,0,-1).applyQuaternion(new T.Quaternion().copy(r.transform.orientation))};}
      seen[src.handedness]=1;this.src[src.handedness]=src;h.push(p.applyMatrix4(this.inv),q.premultiply(iq),t,dt);}
    for(const s of['left','right'])if(!seen[s]){const h=this.hands[s];h.ray=null;h.lost+=dt;if(h.lost<.12&&h.on&&h.vel.length()>1.2){const p=h.pos.clone().addScaledVector(h.vel,dt);h.hist.push({t,p:p.clone()});h.last.copy(h.pos);h.pos.copy(p);}else if(h.lost>.12)h.on=false;}
  }
  buzz(side,v=.8,ms=60){try{const g=this.src[side]?.gamepad;(g?.hapticActuators?.[0]||g?.vibrationActuator)?.pulse?.(v,ms);}catch{}}
}
/* ---- voice: say "low kick", "right body kick", "head kick", "front kick", "knee", "check" ---- */
const WORDS=[['check',/\b(check|czech|chuck|jack|shin)/],['teep',/\b(teep|front|tip|deep|keep|push|teeth)/],['knee',/\b(knee|nee|need|niche|neat)/],['low',/\b(low|lo|leg|calf|local|loki|slow|logic)/],['mid',/\b(body|buddy|bodies|rib|ribs|middle|mid)/],['high',/\b(head|high|hi|hide|ahead)/]];
export function parseKick(s){s=s.toLowerCase();let best=null;for(const[k,re]of WORDS){const all=[...s.matchAll(new RegExp(re.source,'g'))],m=all[all.length-1];if(m&&(!best||m.index>best.i))best={k,i:m.index};}
  if(!best)return null;const re=/(left|right|write|rite)(?!.*(left|right|write|rite))/,side=s.slice(0,best.i).match(re)||s.match(re);return{k:best.k,side:side?(side[1]==='left'?'L':'R'):null};}
export class Voice{
  constructor(cb){this.cb=cb;this.SR=window.SpeechRecognition||window.webkitSpeechRecognition;this.state=this.SR?'idle':'none';this.heard='';this.fired=-1;this.want=false;this.fails=0;}
  start(){if(!this.SR||this.want)return;this.want=true;const r=this.rec=new this.SR();r.continuous=true;r.interimResults=true;r.lang='en-US';r.maxAlternatives=3;
    r.onstart=()=>{this.state='on';this.fired=-1;this.t0=performance.now();};r.onresult=e=>{this.ok=true;this.fails=0;for(let i=e.resultIndex;i<e.results.length;i++){if(i<=this.fired)continue;for(const a of e.results[i]){this.heard=a.transcript.trim();const k=parseKick(a.transcript)||(this.ask&&/\b(left|right|write|rite)\b/.test(a.transcript.toLowerCase())?{k:this.ask,side:/left/i.test(a.transcript)?'L':'R'}:null);if(k){this.fired=i;this.cb(k);break;}}}};
    r.onerror=e=>{this.err=e.error;if(e.error==='not-allowed'||e.error==='service-not-allowed'||e.error==='audio-capture'){this.want=false;this.state='blocked';}else if(e.error!=='no-speech'&&e.error!=='aborted')this.fails++;};
    r.onend=()=>{if(!this.want)return;if(this.fails>4){this.want=false;this.state='blocked';return;}setTimeout(()=>{if(this.want)try{r.start();}catch{}},150+this.fails*400);};
    try{r.start();}catch{this.want=false;this.state='blocked';}}
  stop(){this.want=false;try{this.rec&&this.rec.stop();}catch{}if(this.state==='on')this.state='idle';}
  get live(){return this.state==='on';}
}
// Name a punch by how far the swing bends away from a straight line out of your shoulder.
// d = last moments of the swing, line = shoulder to target, both in your frame (x right, y up, z at him)
// want = the best answer right now; a borderline swing gets the benefit of the doubt.
export function namePunch(side,d,line,body,want=''){const L=side==='left',k=L?1:-1,a=d.length()||1,b=line.length()||1,x=(d.x/a-line.x/b)*k,y=d.y/a-line.y/b,me=want[0]===(L?'l':'r')||want===(L?'jab':'cross')||(L&&want==='jbody');
  const up=me&&want.endsWith('up')?.2:me?.48:.36,hk=me&&(want.endsWith('hook')||want==='lbody')?.11:me?.38:.27;
  if(!body&&y>up&&d.y/a>up+.08&&y>=x*.8)return L?'lup':'rup';
  if(x>hk)return body?(L?'lbody':'rbody'):(L?'lhook':'rhook');
  if(body)return L?(y>.3||want==='lbody'&&x>.05?'lbody':'jbody'):'rbody';return L?'jab':'cross';}
