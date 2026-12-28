let C,out,crowdG,noise;export let muted=false;
export function wake(){if(C){C.resume();return;}C=new(window.AudioContext||webkitAudioContext)();out=C.createGain();out.gain.value=.8;out.connect(C.destination);
  const n=C.sampleRate*2,b=C.createBuffer(1,n,C.sampleRate),d=b.getChannelData(0);for(let i=0;i<n;i++)d[i]=Math.random()*2-1;noise=b;
  const s=C.createBufferSource();s.buffer=b;s.loop=true;const f=C.createBiquadFilter();f.type='bandpass';f.frequency.value=520;f.Q.value=.5;crowdG=C.createGain();crowdG.gain.value=0;s.connect(f).connect(crowdG).connect(out);s.start();}
export function mute(m){muted=m;if(out)out.gain.value=m?0:.8;}
export function crowdLevel(v,t=.6){if(C)crowdG.gain.setTargetAtTime(v,C.currentTime,t);}
function nz(dur,freq,q,vol,type='lowpass',to,at=0){if(!C)return;const t=C.currentTime+at,s=C.createBufferSource();s.buffer=noise;const f=C.createBiquadFilter();f.type=type;f.Q.value=q;f.frequency.setValueAtTime(freq,t);if(to)f.frequency.exponentialRampToValueAtTime(to,t+dur);const g=C.createGain();g.gain.setValueAtTime(vol,t);g.gain.exponentialRampToValueAtTime(.001,t+dur);s.connect(f).connect(g).connect(out);s.start(t,Math.random());s.stop(t+dur);}
function tone(f,to,dur,vol,type='sine',at=0){if(!C)return;const t=C.currentTime+at,o=C.createOscillator(),g=C.createGain();o.type=type;o.frequency.setValueAtTime(f,t);o.frequency.exponentialRampToValueAtTime(to,t+dur);g.gain.setValueAtTime(vol,t);g.gain.exponentialRampToValueAtTime(.001,t+dur);o.connect(g).connect(out);o.start(t);o.stop(t+dur);}
export const sfx={
 hit(p=1){tone(150,45,.16,.9*p);nz(.09,2400,1,.7*p,'lowpass',300);nz(.03,5000,1,.4*p,'highpass');},
 body(p=1){tone(105,38,.24,1*p);nz(.14,900,1,.7*p,'lowpass',150);},
 block(){nz(.08,900,2,.5,'bandpass');tone(180,90,.07,.3);},
 whoosh(p=.5){nz(.2,500,1.5,.35*p,'bandpass',1800);},
 ouch(){tone(90,30,.35,1);nz(.2,1400,1,.8,'lowpass',120);tone(900,880,.7,.05);},
 bell(n=1){for(let i=0;i<n;i++)for(const[f,v]of[[830,.35],[1245,.2],[2090,.12],[3300,.05]])tone(f,f*.995,1.3,v,'sine',i*.32);},
 tick(){tone(1200,900,.05,.15,'square');},good(){tone(520,780,.12,.18,'triangle');tone(780,1040,.16,.18,'triangle',.09);},no(){tone(220,140,.25,.2,'sawtooth');},
 roar(){if(!C)return;crowdG.gain.cancelScheduledValues(C.currentTime);crowdG.gain.setTargetAtTime(.55,C.currentTime,.08);crowdG.gain.setTargetAtTime(.09,C.currentTime+2.2,.8);},
 fall(){tone(70,28,.45,1,'sine',.55);nz(.3,500,1,.8,'lowpass',90,.55);}};
