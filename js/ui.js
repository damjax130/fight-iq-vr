import * as T from '../vendor/three.js';
export const C={bg:'rgba(10,13,18,.93)',ink:'#f4efe4',dim:'#9aa3ad',gold:'#f5c542',red:'#e2362c',green:'#52c46a',line:'#2b333d',card:'#1a2129',hot:'#2d3946'};
export class Panel{
  constructor(w,h,ppm=720){this.w=w;this.h=h;const c=this.cv=document.createElement('canvas');c.width=Math.round(w*ppm);c.height=Math.round(h*ppm);this.g=c.getContext('2d');this.tex=new T.CanvasTexture(c);this.tex.colorSpace=T.SRGBColorSpace;this.tex.generateMipmaps=false;this.tex.minFilter=T.LinearFilter;this.tex.anisotropy=4;
    this.mesh=new T.Mesh(new T.PlaneGeometry(w,h),new T.MeshBasicMaterial({map:this.tex,transparent:true,depthWrite:false,fog:false}));this.mesh.renderOrder=5;this.mesh.visible=false;this.btn=[];this.hot=-1;this.fn=null;}
  show(fn){this.fn=fn;this.hot=-1;this.mesh.visible=true;this.draw();}
  hide(){this.mesh.visible=false;this.fn=null;this.btn=[];}
  draw(){if(!this.fn)return;const g=this.g;g.clearRect(0,0,this.cv.width,this.cv.height);this.btn=[];g.textBaseline='alphabetic';g.textAlign='left';this.fn(this,this.cv.width,this.cv.height);this.tex.needsUpdate=true;}
  back(col=C.bg,edge=C.line){const g=this.g,W=this.cv.width,H=this.cv.height;g.fillStyle=col;g.fillRect(0,0,W,H);g.strokeStyle=edge;g.lineWidth=6;g.strokeRect(3,3,W-6,H-6);}
  text(s,x,y,size,col=C.ink,{b=true,a='left',max}={}){const g=this.g;g.textAlign=a;g.fillStyle=col;g.font=`${b?800:600} ${size}px Saira, sans-serif`;if(max)while(g.measureText(s).width>max&&size>12){size-=1;g.font=`${b?800:600} ${size}px Saira, sans-serif`;}g.fillText(s,x,y);return g.measureText(s).width;}
  wrap(s,x,y,width,size,col=C.ink,o={}){const g=this.g;g.font=`${o.b===false?600:800} ${size}px Saira, sans-serif`;let line='';for(const w of s.split(' ')){const t=line?line+' '+w:w;if(g.measureText(t).width>width&&line){this.text(line,x,y,size,col,o);y+=size*1.18;line=w;}else line=t;}if(line){this.text(line,x,y,size,col,o);y+=size*1.18;}return y;}
  button(label,x,y,w,h,cb,o={}){const g=this.g,i=this.btn.length,hot=this.hot===i&&!o.off;this.btn.push({x,y,w,h,cb:o.off?null:cb,label});g.fillStyle=o.off?'#12171d':hot?C.gold:o.on?C.red:C.card;g.fillRect(x,y,w,h);g.strokeStyle=hot?C.gold:o.on?C.red:'#3a4653';g.lineWidth=3;g.strokeRect(x,y,w,h);
    const col=o.off?'#56606b':hot?'#111':C.ink,sz=o.size||h*.46;if(o.sub){this.text(label,x+18,y+h*.46,sz,col,{max:w-36});this.text(o.sub,x+18,y+h*.8,h*.24,o.off?'#56606b':hot?'#333':C.dim,{b:false,max:w-36});}else this.text(label,x+w/2,y+h/2+sz*.35,sz,col,{a:'center',max:w-20});}
  hit(o,d){ // ray in stage space -> button index
    const q=this.mesh.quaternion.clone().invert(),O=o.clone().sub(this.mesh.position).applyQuaternion(q),D=d.clone().applyQuaternion(q);if(Math.abs(D.z)<1e-4)return null;const t=-O.z/D.z;if(t<0)return null;const x=O.x+D.x*t,y=O.y+D.y*t;if(Math.abs(x)>this.w/2+.1||Math.abs(y)>this.h/2+.1)return null;
    const X=(x/this.w+.5)*this.cv.width,Y=(.5-y/this.h)*this.cv.height;return{t,i:this.btn.findIndex(b=>X>=b.x&&X<=b.x+b.w&&Y>=b.y&&Y<=b.y+b.h)};}
}
