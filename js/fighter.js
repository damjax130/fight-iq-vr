// A life-size opponent: one skinned mesh, one texture, one draw call.
// Local space: +Z faces the player, +X is HIS left, feet on y=0.
import * as T from '../vendor/three.js';
const V = (x=0,y=0,z=0) => new T.Vector3(x,y,z);
const UA=.285, FA=.265, TH=.44, SH=.42;          // limb lengths
const BN=['pelvis','chest','head','uaL','faL','haL','uaR','faR','haR','thL','shL','ftL','thR','shR','ftR'];
const B=Object.fromEntries(BN.map((n,i)=>[n,i]));
const BIND={pelvis:[0,.95,0],chest:[0,1.12,0],head:[0,1.53,0],
  uaL:[.205,1.46,0],faL:[.205,1.46-UA,0],haL:[.205,1.46-UA-FA,0],uaR:[-.205,1.46,0],faR:[-.205,1.46-UA,0],haR:[-.205,1.46-UA-FA,0],
  thL:[.1,.9,0],shL:[.1,.9-TH,0],ftL:[.1,.9-TH-SH,0],thR:[-.1,.9,0],shR:[-.1,.9-TH,0],ftR:[-.1,.9-TH-SH,0]};
const S=512, REG={torso:[0,0,256,256],head:[256,0,256,192],shorts:[0,256,256,128],leg:[256,192,128,192],arm:[384,192,128,192],glove:[0,384,128,128],foot:[128,384,128,128],hair:[256,384,64,64],trim:[320,384,64,64]};

/* ---------- mesh ---------- */
class Skin{
  constructor(){this.p=[];this.uv=[];this.si=[];this.sw=[];this.ix=[];this.seams=[];}
  vert(x,y,z,u,v,w){this.p.push(x,y,z);this.uv.push(u,v);
    const a=w.slice(0,2);while(a.length<4)a.push([0,0]);this.si.push(...a.map(q=>q[0]));this.sw.push(...a.map(q=>q[1]));return this.p.length/3-1;}
  // rings top to bottom: {y,rx,rz,cx,cz,w,sq}
  tube(rings,seg,reg,opt={}){
    const [X,Y,W,H]=REG[reg],base=this.p.length/3,n=rings.length,y0=rings[0].y,y1=rings[n-1].y;
    rings.forEach((r,i)=>{for(let k=0;k<=seg;k++){
      const a=-Math.PI+k/seg*Math.PI*2,sq=r.sq||0,s=Math.sin(a),c=Math.cos(a);
      const m=1/Math.pow(Math.pow(Math.abs(s),2+sq)+Math.pow(Math.abs(c),2+sq),1/(2+sq));
      let x=s*m*r.rx+(r.cx||0),z=c*m*(c>0?(r.rf||r.rz):r.rz)+(r.cz||0),y=r.y;
      if(opt.fn){const q=opt.fn(x,y,z,a,i);x=q[0];y=q[1];z=q[2];}
      const v=r.v!==undefined?r.v:(y0-r.y)/(y0-y1);
      this.vert(x,y,z,(X+1+(W-2)*k/seg)/S,(Y+1+(H-2)*v)/S,r.w);}});
    for(let i=0;i<n-1;i++)for(let k=0;k<seg;k++){const a=base+i*(seg+1)+k,b=a+1,c=a+seg+1,d=c+1;this.ix.push(a,c,b,b,c,d);}
    for(let i=0;i<n;i++)this.seams.push([base+i*(seg+1),base+i*(seg+1)+seg]);
  }
  box(cx,cy,cz,sx,sy,sz,reg,w,taper=1){
    const [X,Y,W,H]=REG[reg],P=[];for(const y of[1,-1])for(const[x,z]of[[-1,1],[1,1],[1,-1],[-1,-1]]){const t=y>0?taper:1;P.push([cx+x*sx/2*t,cy+y*sy/2,cz+z*sz/2*t]);}
    for(const f of[[0,4,5,1],[1,5,6,2],[2,6,7,3],[3,7,4,0],[3,0,1,2],[4,7,6,5]]){
      const i=f.map((q,k)=>this.vert(...P[q],(X+W*(k>1?.8:.2))/S,(Y+H*(k%3?.8:.2))/S,w));this.ix.push(i[0],i[1],i[2],i[0],i[2],i[3]);}
  }
  build(){const g=new T.BufferGeometry();
    g.setAttribute('position',new T.Float32BufferAttribute(this.p,3));g.setAttribute('uv',new T.Float32BufferAttribute(this.uv,2));
    g.setAttribute('skinIndex',new T.Uint16BufferAttribute(this.si,4));g.setAttribute('skinWeight',new T.Float32BufferAttribute(this.sw,4));
    g.setIndex(this.ix);g.computeVertexNormals();const N=g.attributes.normal;
    for(const[a,b]of this.seams){const n=V(N.getX(a)+N.getX(b),N.getY(a)+N.getY(b),N.getZ(a)+N.getZ(b)).normalize();N.setXYZ(a,n.x,n.y,n.z);N.setXYZ(b,n.x,n.y,n.z);}
    return g;}
}
const mix=(a,b,t)=>[[a,1-t],[b,t]];
function buildMesh(look,sport){
  const s=new Skin(),w=look.build||1,P=B.pelvis,C=B.chest;
  // torso
  const tw=y=>y<1.0?[[P,1]]:y>1.2?[[C,1]]:mix(P,C,(y-1)/.2);
  s.tube([[1.565,.058,.06,-.005],[1.53,.075,.07,-.005],[1.505,.135,.085,-.005],[1.475,.185,.1,0],[1.42,.198,.118,.004],[1.36,.19,.13,.008],[1.29,.172,.122,.006],[1.2,.152,.108,.004],[1.11,.14,.1,.004],[1.03,.143,.103,.002],[.95,.158,.113,0],[.88,.15,.11,0]]
    .map(([y,rx,rz,cz])=>({y,rx:rx*(y<1.5?w:1),rz:rz*(y<1.5?w:1),cz,sq:.5,w:tw(y)})),14,'torso');
  // head
  const hw=[[B.head,1]],hy=1.53;
  s.tube([[.252,.001,.001,-.008],[.246,.036,.045,-.01],[.226,.06,.076,-.008],[.192,.074,.093,-.006],[.155,.0765,.097,-.004],[.125,.075,.094,-.002],[.095,.072,.09,.002],[.062,.066,.084,.006],[.034,.057,.076,.012],[.012,.042,.06,.018],[-.004,.03,.045,.01],[-.012,.05,.05,-.012]]
    .map(([y,rx,rz,cz])=>({y:hy+y,rx,rz,cz,sq:.25,w:hw})),14,'head',{fn:(x,y,z,a)=>{const h=y-hy,f=Math.max(0,Math.cos(a));
      if(h>.09&&h<.14)z-=.012*Math.max(0,Math.cos(a*1.0))**6*(Math.abs(Math.sin(a))>.2?1:.3);   // eye sockets
      if(h>.14&&h<.17)z+=.006*f**4; if(h>=.03&&h<.05)z+=.004*f**6; return[x,y,z];}});
  // nose + ears
  { const [X,Y,W,H]=REG.head,uv=(u,v)=>[(X+W*u)/S,(Y+H*v)/S],pt=[[0,.135,.088],[-.017,.078,.09],[.017,.078,.09],[0,.082,.118],[0,.07,.092]],u=[[.5,.44],[.475,.62],[.525,.62],[.5,.59],[.5,.645]];
    for(const f of[[0,1,3],[0,3,2],[1,4,3],[3,4,2]]){const i=f.map(k=>s.vert(pt[k][0],hy+pt[k][1],pt[k][2],...uv(...u[k]),hw));s.ix.push(...i);} }
  for(const x of[-1,1])s.box(x*.08,hy+.112,-.012,.014,.052,.03,'arm',hw);
  hair(s,look,hy,hw);
  // arms
  for(const[sd,x]of[['L',.205],['R',-.205]]){const u=B['ua'+sd],f=B['fa'+sd],h=B['ha'+sd],y=1.46,e=y-UA,wr=e-FA,X=x*(w*.4+.6);
    s.tube([[y+.052,.004,.004,mix(C,u,.55)],[y+.046,.036,.04,mix(C,u,.6)],[y+.018,.064,.068,mix(C,u,.75)],[y-.05,.066,.068,[[u,1]]],[y-.13,.054,.06,[[u,1]]],[y-.2,.047,.05,[[u,1]]],[e+.03,.04,.042,mix(u,f,.25)],[e-.015,.042,.043,mix(u,f,.75)],[e-.07,.046,.046,[[f,1]]],[e-.15,.038,.038,[[f,1]]],[wr+.01,.029,.027,[[f,1]]]]
      .map(([Y,rx,rz,W])=>({y:Y,rx:rx*w,rz:rz*w,cx:x+(x>0?-1:1)*(1-1)*0,w:W})),10,'arm');
    const g=[[h,1]];
    if(sport==='A'){ // open-finger gloves
      s.tube([[wr+.035,.034,.032],[wr-.005,.037,.034],[wr-.045,.047,.036],[wr-.085,.05,.038],[wr-.112,.042,.034],[wr-.12,.02,.018],[wr-.122,.0008,.0008]].map(([Y,rx,rz])=>({y:Y,rx,rz,cx:x,sq:1.5,w:g})),10,'glove');
      s.box(x+(x>0?-1:1)*.034,wr-.065,.03,.026,.06,.03,'arm',g);
    } else {
      s.tube([[wr+.055,.04,.04],[wr+.0,.043,.042],[wr-.015,.046,.046],[wr-.05,.064,.066],[wr-.1,.07,.076],[wr-.14,.063,.07],[wr-.17,.04,.045],[wr-.176,.018,.02],[wr-.178,.0008,.0008]].map(([Y,rx,rz])=>({y:Y,rx,rz,cx:x,cz:.008,sq:.6,w:g})),10,'glove');
      s.box(x+(x>0?-1:1)*.06,wr-.065,.035,.034,.085,.04,'glove',g,.8);
    }}
  // legs, shorts, feet
  const boots=sport==='B',long=sport==='B'?.17:sport==='M'?.02:.06;
  for(const[sd,x]of[['L',.1],['R',-.1]]){const t=B['th'+sd],h=B['sh'+sd],f=B['ft'+sd],y=.9,k=y-TH,an=k-SH;
    s.tube([[y+.03,.086,.1,mix(P,t,.5)],[y-.06,.086,.098,[[t,1]]],[y-.16,.078,.088,[[t,1]]],[y-.27,.066,.073,[[t,1]]],[k+.06,.054,.058,[[t,1]]],[k+.01,.052,.058,mix(t,h,.4)],[k-.05,.048,.053,mix(t,h,.85)],[k-.12,.055,.06,[[h,1]]],[k-.22,.045,.05,[[h,1]]],[k-.34,.032,.036,[[h,1]]],[an-.01,.034,.04,[[h,.6],[f,.4]]]]
      .map(([Y,rx,rz,W],i)=>({y:Y,rx:rx*w,rz:rz*w,cx:x,cz:i==7?-.012:i==8?-.008:0,w:W})),10,'leg');
    const lo=k+long;
    s.tube([[y+.05,.105,.125,mix(P,t,.35)],[y-.06,.107,.122,mix(P,t,.8)],[y-.18,.103,.113,[[t,1]]],[lo+.05,.1,.106,[[t,1]]],[lo,.103,.108,[[t,1]]],[lo+.004,.07,.075,[[t,1]]]].map(([Y,rx,rz,W],i)=>({y:Y,rx:rx*w,rz:rz*w,cx:x*1.04,w:W,v:[.25,.45,.65,.88,1,1][i]})),12,'shorts');
    const fw=[[f,1]],b=boots?1.12:1;
    s.tube([[.115,.035,.042,-.01],[.085,.038,.05,0],[.05,.042,.09,.03],[.022,.045,.118,.045],[.0,.043,.115,.045],[-.001,.001,.001,.04]].map(([Y,rx,rz,cz])=>({y:Y-.0+an-.04,rx:rx*b,rz:rz*b,cx:x,cz,sq:.8,w:fw})),10,'foot');
    if(boots)s.tube([[an+.2,.047,.05],[an+.1,.041,.046],[an+.02,.043,.05]].map(([Y,rx,rz])=>({y:Y,rx,rz,cx:x,w:[[h,1]]})),10,'foot');
  }
  s.tube([[1.05,.152,.112,[[P,.7],[C,.3]],0],[1.0,.157,.118,[[P,1]],.1],[.99,.162,.124,[[P,1]],.12],[.93,.178,.132,[[P,1]],.3],[.86,.18,.134,[[P,1]],.45],[.8,.12,.1,[[P,1]],.6]].map(([y,rx,rz,W,v])=>({y,rx:rx*w,rz:rz*w,sq:.6,w:W,v})),14,'shorts');
  return s.build();
}
function hair(s,k,hy,w){
  if(k.hair==='bald'||k.hair==='fade')return;
  const cap=(o,low)=>s.tube([[.262,.0005,.0005,-.01],[.254,.045,.052,-.012],[.232,.069,.084,-.014],[.197,.08,.098,-.016],[low,.083,.098,-.022]].map(([y,rx,rz,cz])=>({y:hy+y,rx:rx+o,rz:rz+o,cz,w})),12,'hair',{fn:(x,y,z,a,i)=>i>=3&&Math.cos(a)>.2?[x,Math.max(y,hy+.198),z]:[x,y,z]});
  if(k.hair==='short')cap(.001,.12);
  if(k.hair==='mohawk')for(let i=0;i<6;i++){const a=-.5+i*.42;s.box(0,hy+.16+Math.cos(a)*.1,-Math.sin(a)*.095-.005,.026,.05,.045,'hair',w,.6);}
  if(k.hair==='dreads'){cap(.004,.1);for(let i=0;i<11;i++){const a=.95+i/10*4.4,x=Math.sin(a)*.082,z=Math.cos(a)*.1-.02,l=.13+(i%3)*.02;s.box(x*1.08,hy+.15-l/2,z,.02,l,.02,'hair',w,1.2);}}
  if(k.hair==='bun'){cap(.001,.1);s.box(0,hy+.255,-.05,.05,.045,.05,'hair',w,.7);}
}

/* ---------- texture ---------- */
const hex=(c)=>'#'+c.toString(16).padStart(6,'0');
function shade(c,k){const r=(c>>16)*k,g=(c>>8&255)*k,b=(c&255)*k,q=x=>Math.max(0,Math.min(255,x|0));return`rgb(${q(r)},${q(g)},${q(b)})`;}
function paint(cv,k,sport,dmg){
  const g=cv.getContext('2d');let seed=7;const rnd=()=>(seed=(seed*16807)%2147483647)/2147483647;
  const box=(r,c)=>{g.fillStyle=c;g.fillRect(...REG[r]);};
  const grain=(r,n,a)=>{const[X,Y,W,H]=REG[r];for(let i=0;i<n;i++){g.fillStyle=rnd()>.5?`rgba(255,255,255,${a})`:`rgba(0,0,0,${a*1.3})`;g.fillRect(X+(rnd()*W|0),Y+(rnd()*H|0),2,2);}};
  const el=(x,y,rx,ry,c)=>{g.fillStyle=c;g.beginPath();g.ellipse(x,y,rx,ry,0,0,7);g.fill();};
  const soft=(x,y,rx,ry,c,a)=>{for(let i=4;i>0;i--){g.globalAlpha=a/3;el(x,y,rx*i/4,ry*i/4,c);}g.globalAlpha=1;};
  const sk=k.skin,dk=shade(sk,.66),dd=shade(sk,.45),lt=shade(sk,1.17);
  g.fillStyle='#000';g.fillRect(0,0,S,S);
  // torso
  box('torso',hex(sk));{const vg=g.createLinearGradient(0,0,0,256);vg.addColorStop(0,'rgba(0,0,0,.22)');vg.addColorStop(.14,'rgba(0,0,0,0)');vg.addColorStop(.6,'rgba(0,0,0,.04)');vg.addColorStop(1,'rgba(0,0,0,.35)');g.fillStyle=vg;g.fillRect(0,0,256,256);
    soft(64,120,26,110,dk,.5);soft(192,120,26,110,dk,.5);                 // sides
    for(const s of[-1,1]){soft(128+s*24,70,24,22,lt,.55);g.strokeStyle=dd;g.lineWidth=2.5;g.globalAlpha=.75;g.beginPath();g.ellipse(128+s*24,72,25,21,0,s>0?.1:.9,s>0?2.3:3.05);g.stroke();
      for(let i=0;i<3;i++){soft(128+s*10,112+i*20,9,8,lt,.5);g.beginPath();g.moveTo(128+s*3,122+i*20);g.lineTo(128+s*20,120+i*20);g.stroke();}
      for(let i=0;i<4;i++){g.globalAlpha=.4;g.beginPath();g.moveTo(128+s*38,104+i*11);g.lineTo(128+s*52,98+i*11);g.stroke();}
      g.globalAlpha=.55;g.beginPath();g.moveTo(128+s*22,196);g.lineTo(128+s*36,166);g.stroke();g.globalAlpha=1;el(128+s*28,82,3,2.5,shade(sk,.55));
      g.globalAlpha=.7;g.beginPath();g.moveTo(128+s*4,28);g.lineTo(128+s*40,20);g.stroke();g.globalAlpha=1;}
    g.fillStyle=dd;g.globalAlpha=.7;g.fillRect(127,56,2,34);g.fillRect(127,100,2,72);g.globalAlpha=1;el(128,178,2.5,3.5,'#201010');
    for(const x of[0,256]){g.globalAlpha=.55;g.fillStyle=dd;g.fillRect(x-2,30,4,170);for(const s of[-1,1]){soft(x+s*26,66,20,28,lt,.4);}g.globalAlpha=1;}
    if(k.tat){g.globalAlpha=.7;g.strokeStyle='#17222e';g.lineWidth=4;if(k.tat===1){for(let i=0;i<5;i++){g.beginPath();g.arc(166,58,6+i*6,2,5.3);g.stroke();}}else{g.beginPath();for(let i=0;i<7;i++){g.moveTo(92+i*12,44);g.lineTo(98+i*12,60);g.lineTo(104+i*12,44);}g.stroke();g.fillStyle='#17222e';g.fillRect(100,138,56,5);g.fillRect(108,148,40,4);}g.globalAlpha=1;}
  }
  // head
  {const[X,Y,W,H]=REG.head,cx=X+W/2;box('head',hex(sk));soft(cx,Y+100,44,70,lt,.25);soft(cx-60,Y+90,26,70,dk,.5);soft(cx+60,Y+90,26,70,dk,.5);
    g.fillStyle='rgba(0,0,0,.35)';g.fillRect(X,Y+168,W,24);
    const hc=hex(k.hairc||0x1a1310);
    if(k.hair!=='bald'){g.fillStyle=hc;g.globalAlpha=k.hair==='mohawk'?.35:k.hair==='fade'?.85:1;g.fillRect(X,Y,W,38);g.fillRect(X,Y,cx-44-X,100);g.fillRect(cx+44,Y,cx-44-X,100);g.globalAlpha=k.hair==='mohawk'?.25:.45;g.fillRect(X,Y+100,cx-54-X,14);g.fillRect(cx+54,Y+100,cx-54-X,14);g.globalAlpha=1;}
    for(const s of[-1,1]){const ex=cx+s*18,ey=Y+82;soft(ex,ey,14,9,dd,.8);
      el(ex,ey+1,8,4,'#e9e2d6');el(ex,ey+1,3.6,4,k.eye?hex(k.eye):'#2c1a10');el(ex,ey+1,1.7,2,'#000');g.fillStyle='#fff';g.fillRect(ex+1,ey-1,2,1);
      g.strokeStyle='#120b08';g.lineWidth=2;g.beginPath();g.moveTo(ex-9,ey);g.quadraticCurveTo(ex,ey-6,ex+9,ey);g.stroke();
      g.strokeStyle=k.hairc!==undefined?shade(k.hairc,.8):'#1a1008';g.lineWidth=5;g.beginPath();g.moveTo(ex-s*10,ey-7);g.lineTo(ex+s*9,ey-14);g.stroke();
      g.strokeStyle=dd;g.lineWidth=2;g.globalAlpha=.6;g.beginPath();g.moveTo(cx+s*11,Y+116);g.lineTo(cx+s*20,Y+134);g.stroke();g.globalAlpha=1;soft(cx+s*30,Y+112,9,16,dk,.5);}
    el(cx-5,Y+122,2.5,2,'#1a0c08');el(cx+5,Y+122,2.5,2,'#1a0c08');
    if(k.beard){g.fillStyle=hc;g.globalAlpha=k.beard===1?.45:.92;g.beginPath();g.moveTo(cx-56,Y+100);g.lineTo(cx-34,Y+126);g.lineTo(cx-16,Y+127);g.lineTo(cx+16,Y+127);g.lineTo(cx+34,Y+126);g.lineTo(cx+56,Y+100);g.lineTo(cx+50,Y+168);g.lineTo(cx-50,Y+168);g.fill();g.globalAlpha=1;}
    el(cx,Y+138,13,4,shade(sk,.62));g.fillStyle='#2a0d0a';g.fillRect(cx-13,Y+136,26,2);
    if(k.scar){g.strokeStyle=shade(sk,1.4);g.lineWidth=2;g.beginPath();g.moveTo(cx+24,Y+58);g.lineTo(cx+16,Y+104);g.stroke();}
    if(dmg>0){soft(cx+18,Y+92,15,9,'#5a1238',.5*Math.min(2,dmg));}
    if(dmg>1){soft(cx-34,Y+112,14,12,'#8a1c2c',.6);g.fillStyle='#a30f14';g.fillRect(cx-7,Y+124,4,12);g.fillRect(cx-9,Y+134,5,14);}
    if(dmg>2){soft(cx-18,Y+78,16,12,'#4a0f30',.9);g.fillStyle='#b01015';g.fillRect(cx+22,Y+66,4,34);g.fillRect(cx+20,Y+96,3,26);g.fillRect(cx+2,Y+141,4,20);}
  }
  // shorts
  {const[X,Y,W,H]=REG.shorts;box('shorts',hex(k.shorts));g.fillStyle='rgba(0,0,0,.2)';for(let i=0;i<9;i++)g.fillRect(X+i*29+8,Y+30,5,90);
    g.fillStyle=hex(k.trim);g.fillRect(X,Y,W,15);g.fillRect(X,Y+H-9,W,9);g.fillRect(X+58,Y+15,12,H);g.fillRect(X+186,Y+15,12,H);g.fillStyle='rgba(0,0,0,.35)';g.fillRect(X,Y+15,W,3);
    if(sport==='M'){g.fillStyle=hex(k.trim);for(let i=0;i<8;i++){g.beginPath();g.arc(X+16+i*32,Y+62,7,0,7);g.fill();}}}
  for(const r of['leg','arm']){const[X,Y,W,H]=REG[r];box(r,hex(sk));soft(X+64,Y+50,26,46,lt,.5);soft(X+64,Y+140,20,34,lt,.4);soft(X+8,Y+96,16,96,dk,.6);soft(X+120,Y+96,16,96,dk,.6);
    if(r==='leg'){soft(X+64,Y+94,16,10,dk,.7);soft(X+64,Y+92,9,6,lt,.6);}
    if(r==='arm'&&k.tat){g.globalAlpha=.6;g.fillStyle='#17222e';for(let i=0;i<5;i++)g.fillRect(X,Y+44+i*9,W,4);g.globalAlpha=1;}}
  {const[X,Y,W,H]=REG.glove;box('glove',hex(k.glove));soft(X+64,Y+80,40,30,shade(k.glove,1.35),.5);g.fillStyle=sport==='A'?'#111':'#e8e4da';g.fillRect(X,Y,W,sport==='A'?30:34);g.fillStyle=hex(k.trim);g.fillRect(X,Y+(sport==='A'?26:12),W,6);if(sport==='A'){g.fillStyle=hex(sk);g.fillRect(X,Y+104,W,24);}}
  {const[X,Y,W,H]=REG.foot;const bt=sport==='B';box('foot',bt?hex(k.boot||0xe6e2d8):hex(sk));if(bt){g.fillStyle=hex(k.trim);g.fillRect(X,Y,W,12);g.fillRect(X+54,Y+12,20,80);g.fillStyle='#fff';for(let i=0;i<5;i++)g.fillRect(X+56,Y+20+i*13,16,3);g.fillStyle='#222';g.fillRect(X,Y+100,W,28);}
    else if(sport!=='A'){g.fillStyle='#ece7dc';g.fillRect(X,Y,W,40);}else{g.fillStyle='rgba(0,0,0,.25)';for(let i=0;i<4;i++)g.fillRect(X+50+i*8,Y+60,2,30);}}
  {const[X,Y,W,H]=REG.hair;box('hair',hex(k.hairc||0x1a1310));g.fillStyle='rgba(255,255,255,.12)';for(let i=0;i<8;i++)g.fillRect(X+i*8,Y,2,H);}
  for(const r of['torso','leg','arm','shorts','glove'])grain(r,500,.045);grain('head',260,.04);
}

/* ---------- poses ----------
 h pelvis pos | y pelvis yaw | b chest pitch,yaw,roll | hd head pitch,yaw,roll | L,R fists in the chest frame | LF,RF ankles | eL,eR elbow flare
 lw,rw,lfw,rfw how much that limb goes to this.tgt instead */
export const G={h:[0,.91,0],y:-.55,b:[.14,-.05,0],hd:[.1,0,0],L:[.1,.45,.37],R:[-.085,.43,.22],LF:[.12,.08,.24],RF:[-.15,.09,-.25],eL:0,eR:0,lw:0,rw:0,lfw:0,rfw:0};
const KEYS=['h','y','b','hd','L','R','LF','RF','eL','eR','lw','rw','lfw','rfw'];
const flat=p=>KEYS.flatMap(k=>p[k]!==undefined?p[k]:G[k]);
export const P=(o,b=G)=>({...b,...o});
const ease={out:t=>1-(1-t)**3,in:t=>t*t,io:t=>t*t*(3-2*t),lin:t=>t};
const q1=new T.Quaternion(),e1=new T.Euler(),m1=new T.Matrix4(),X=V(),Y=V(),Z=V();
function aim(q,dir,ref){Y.copy(dir).negate().normalize();Z.copy(ref).addScaledVector(Y,-ref.dot(Y));if(Z.lengthSq()<1e-6)Z.set(0,0,1);Z.normalize();X.crossVectors(Y,Z);m1.makeBasis(X,Y,Z);q.setFromRotationMatrix(m1);}
export function ik(s,t,a,b,pole,mid,end){ // two-bone reach
  const d=V().subVectors(t,s);let L=d.length()||1e-4;d.divideScalar(L);L=Math.min(L,(a+b)*.998);L=Math.max(L,Math.abs(a-b)+.02);
  const c=(a*a+L*L-b*b)/(2*a*L),p=pole.clone().addScaledVector(d,-pole.dot(d)).normalize();
  mid.copy(s).addScaledVector(d,a*c).addScaledVector(p,a*Math.sqrt(Math.max(0,1-c*c)));end.copy(s).addScaledVector(d,L);}

export class Fighter{
  constructor(){this.root=new T.Group();this.tgt={L:V(),R:V(),LF:V(),RF:V()};this.cur=flat(G);this.q=[];this.seg=null;this.time=0;this.bob=1;this.stride=0;this.pace=0;this.scale=1;
    this.hs={p:V(),v:V()};this.cs={p:V(),v:V()};this.head=V();this.chest=V();this.pelvis=V();this.fL=V();this.fR=V();this.knee=V();this.shin=V();this.dmg=0;
    const c=document.createElement('canvas');c.width=c.height=S;this.cv=c;this.tex=new T.CanvasTexture(c);this.tex.flipY=false;this.tex.colorSpace=T.SRGBColorSpace;this.tex.magFilter=T.NearestFilter;this.tex.minFilter=T.LinearMipmapLinearFilter;this.tex.anisotropy=4;
    this.mat=new T.MeshLambertMaterial({map:this.tex});this.bones=BN.map(n=>{const b=new T.Bone();b.position.set(...BIND[n]);this.root.add(b);return b;});}
  dress(look,sport){this.look=look;this.sport=sport;this.dmg=0;paint(this.cv,look,sport,0);this.tex.needsUpdate=true;
    if(this.mesh){this.root.remove(this.mesh);this.mesh.geometry.dispose();this.mesh.skeleton.dispose();}
    BN.forEach((n,i)=>{this.bones[i].position.set(...BIND[n]);this.bones[i].quaternion.identity();});
    const o=this.root.position.clone(),r=this.root.quaternion.clone(),sc=this.root.scale.clone();this.root.position.set(0,0,0);this.root.quaternion.identity();this.root.scale.set(1,1,1);
    const par=this.root.parent;if(par)par.remove(this.root);this.root.updateMatrixWorld(true);
    this.mesh=new T.SkinnedMesh(buildMesh(look,sport),this.mat);this.mesh.frustumCulled=false;this.root.add(this.mesh);this.mesh.bind(new T.Skeleton(this.bones));
    this.root.position.copy(o);this.root.quaternion.copy(r);this.root.scale.copy(sc);if(par)par.add(this.root);this.scale=look.h||1;this.snap(G);}
  hurt(n){n=Math.min(3,n);if(n!==this.dmg){this.dmg=n;paint(this.cv,this.look,this.sport,n);this.tex.needsUpdate=true;}}
  stance(southpaw){this.root.scale.set(southpaw?-this.scale:this.scale,this.scale,this.scale);}
  snap(p){this.cur=flat(p);this.q=[];this.seg=null;this.solve(0);}
  // keys: [pose, seconds, ease?, callback?]
  play(keys){this.q=keys.slice();this.seg=null;}
  add(...k){this.q.push(...k);}
  get busy(){return!!this.seg||this.q.length>0;}
  jolt(yaw,pitch,roll=0,body=.4){this.hs.v.add(V(pitch,yaw,roll).multiplyScalar(13));this.cs.v.add(V(pitch,yaw,roll).multiplyScalar(13*body));}
  update(dt,real=dt){
    this.time+=dt;let left=dt;
    while(left>0){if(!this.seg){const k=this.q.shift();if(!k)break;this.seg={a:this.cur.slice(),b:flat(k[0]),t:0,d:Math.max(k[1],.001),e:ease[k[2]||'io'],cb:k[3]};}
      const s=this.seg,use=Math.min(left,s.d-s.t);s.t+=use;left-=use;const f=s.e(Math.min(1,s.t/s.d));for(let i=0;i<s.a.length;i++)this.cur[i]=s.a[i]+(s.b[i]-s.a[i])*f;
      if(s.t>=s.d-1e-6){this.seg=null;s.cb&&s.cb();}}
    for(const s of[this.hs,this.cs]){const h=Math.min(real,.03);s.v.addScaledVector(s.p,-170*h).multiplyScalar(Math.exp(-11*h));s.p.addScaledVector(s.v,h);}
    this.solve(1);}
  solve(){
    const c=this.cur,t=this.time,b=this.bob,bo=Math.sin(t*5.2)*.012*b,sw=Math.sin(t*2.6)*.014*b,B_=this.bones;
    const pel=V(c[0]+sw,c[1]+bo,c[2]),yaw=c[3],pi=c[4],by=c[5],ro=c[6],cs=this.cs.p;
    const pq=B_[0].quaternion.setFromEuler(e1.set(pi*.35,yaw,ro*.35,'YXZ'));B_[0].position.copy(pel);
    const ch=V(0,.17,0).applyQuaternion(pq).add(pel),uq=new T.Quaternion().setFromEuler(e1.set(pi+cs.x*.6,cs.y*.6,ro+cs.z*.6,'YXZ'));
    const cq=B_[1].quaternion.copy(uq).multiply(q1.setFromEuler(e1.set(0,yaw+by,0)));B_[1].position.copy(ch);
    const hs=this.hs.p;B_[2].position.set(0,.41,.01).applyQuaternion(cq).add(ch);B_[2].quaternion.setFromEuler(e1.set(c[7]+hs.x,c[8]+hs.y,c[9]+hs.z,'YXZ'));
    this.head.set(0,.13,.01).applyQuaternion(B_[2].quaternion).add(B_[2].position);this.chest.set(0,.2,.03).applyQuaternion(cq).add(ch);this.pelvis.copy(pel);
    const mid=V(),end=V(),pole=V(),ref=V(),tg=V();
    [['L',1,10,22,24,3],['R',-1,13,23,25,6]].forEach(([n,s,o,ef,lw,bi])=>{
      const sh=V(s*.205,.34,0).applyQuaternion(cq).add(ch);
      tg.set(c[o]+Math.sin(t*3.1+s)*.008*b,c[o+1]+Math.sin(t*4.3+s*2)*.01*b,c[o+2]).applyQuaternion(uq).add(ch);tg.lerp(this.tgt[n],c[lw]);
      const rch=V().subVectors(tg,sh),ex=rch.length()-(UA+FA);if(ex>-.03)sh.addScaledVector(rch.normalize(),Math.min(.09,ex+.03));
      const fl=c[ef];pole.set(s*(.45+fl*.9),-1+fl*.95,-.25).applyQuaternion(uq);
      const w=V().subVectors(tg,sh);w.setLength(Math.max(.05,w.length()-.09));tg.copy(sh).add(w);
      ik(sh,tg,UA,FA,pole,mid,end);ref.copy(pole).negate();
      B_[bi].position.copy(sh);aim(B_[bi].quaternion,V().subVectors(mid,sh),ref);B_[bi+1].position.copy(mid);aim(B_[bi+1].quaternion,V().subVectors(end,mid),ref);
      B_[bi+2].position.copy(end);B_[bi+2].quaternion.copy(B_[bi+1].quaternion);
      (n==='L'?this.fL:this.fR).copy(V(0,-.08,0).applyQuaternion(B_[bi+2].quaternion)).add(end);});
    [['LF',1,16,26,9],['RF',-1,19,27,12]].forEach(([n,s,o,fw,bi])=>{
      const hp=V(s*.1,-.05,0).applyQuaternion(pq).add(pel);tg.set(c[o],c[o+1]+Math.max(0,Math.sin(this.stride+(s>0?0:Math.PI)))*.055*this.pace*(1-c[fw]),c[o+2]);tg.lerp(this.tgt[n],c[fw]);
      const up=Math.min(1,Math.max(0,(tg.y-.15)/.4)),kick=c[fw];
      pole.set(s*(.25+.5*up*(kick?1:.2)),.15+up*.8,1).normalize();ik(hp,tg,TH,SH,pole,mid,end);
      B_[bi].position.copy(hp);aim(B_[bi].quaternion,V().subVectors(mid,hp),pole);B_[bi+1].position.copy(mid);aim(B_[bi+1].quaternion,V().subVectors(end,mid),pole);
      B_[bi+2].position.copy(end);
      if(up<.02)B_[bi+2].quaternion.setFromEuler(e1.set(0,s>0?-.15:-.75,0));else{q1.setFromEuler(e1.set(.5*up,s>0?-.15:-.75,0));B_[bi+2].quaternion.copy(q1).slerp(B_[bi+1].quaternion,up);}
      if(n==='LF'){this.knee.copy(mid);this.shin.copy(end);}});
  }
  world(v,out=V()){return out.copy(v).applyMatrix4(this.root.matrix);} // fighter space -> stage space
  local(v,out=V()){return out.copy(v).applyMatrix4(m1.copy(this.root.matrix).invert());}
}
