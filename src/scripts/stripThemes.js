// Profile strip designs: 12 layout + theme, auto color, left/right/center
const SHAPES=['curve','pill','slant','arch','scallop','ribbon'];
const THEMES=['diya','holi','tiranga','mor','star','barish','ped','marble','geo','lehar','phool','patang'];
export const DESIGN_COUNT=THEMES.length+1; // last = purani photo background

function hue(img){
  try{
    const c=document.createElement('canvas');c.width=c.height=1;
    const g=c.getContext('2d'),h=img.naturalHeight;
    g.drawImage(img,0,h*0.8,img.naturalWidth,h*0.2,0,0,1,1);
    const [r,gr,b]=g.getImageData(0,0,1,1).data,M=Math.max(r,gr,b),d=M-Math.min(r,gr,b);
    if(!d)return 220;
    const x=M===r?((gr-b)/d)%6:M===gr?(b-r)/d+2:(r-gr)/d+4;
    return Math.round((x*60+360)%360);
  }catch(e){return 25;}
}
function motif(g,t,x,y,s,col){
  const P=(pts,f)=>{g.beginPath();pts.forEach((p,i)=>g[i?'lineTo':'moveTo'](x+p[0]*s,y+p[1]*s));g.fillStyle=f;g.fill();};
  const C=(dx,dy,r,f,a=0,b=7)=>{g.beginPath();g.arc(x+dx*s,y+dy*s,r*s,a,b);g.fillStyle=f;g.fill();};
  const L=(pts,c,w=.25)=>{g.beginPath();pts.forEach((p,i)=>g[i?'lineTo':'moveTo'](x+p[0]*s,y+p[1]*s));g.strokeStyle=c;g.lineWidth=w*s;g.stroke();};
  const [ac,cr]=col;
  if(t==='diya'){C(0,0,1,'#c8552d',0,Math.PI);P([[0,-1.5],[-.4,-.5],[0,-.1],[.4,-.5]],ac);}
  if(t==='holi')[[-.6,0,'#ff5a8a'],[.5,-.4,ac],[.2,.6,'#35c6c0'],[-.2,-.8,'#9b7bff']].forEach(c=>C(c[0],c[1],.45,c[2]));
  if(t==='tiranga')['#ff9933','#fff','#138808'].forEach((c,i)=>L([[-1,-.6+i*.45],[1,-.6+i*.45]],c,.45));
  if(t==='mor'){L([[0,1.2],[0,0]],ac,.12);[[1,'#2a9d6f'],[.7,ac],[.45,'#00a8c0'],[.22,'#20207a']].forEach(c=>C(0,-.3,c[0],c[1]));}
  if(t==='star')P([[0,-1.3],[.3,-.3],[1.3,0],[.3,.3],[0,1.3],[-.3,.3],[-1.3,0],[-.3,-.3]],ac);
  if(t==='barish')[-.8,0,.8].forEach((d,i)=>L([[d+.2,-1+i%2*.5],[d-.2,0+i%2*.5]],cr,.18));
  if(t==='ped')[0,1,2].forEach(i=>P([[0,-1.3+i*.55],[-.5-i*.2,-.5+i*.6],[.5+i*.2,-.5+i*.6]],cr));
  if(t==='marble')L([[-1.3,.3],[-.5,-.6],[.2,.1],[1.3,-.7]],ac,.14);
  if(t==='geo')P([[0,-1.2],[.9,0],[0,1],[-.9,0]],ac);
  if(t==='lehar')L([...Array(13)].map((_,i)=>[i/6-1,Math.sin(i/2)*.4]),cr,.2);
  if(t==='phool'){[0,1,2,3,4].forEach(k=>C(Math.cos(k*1.257)*.65,Math.sin(k*1.257)*.65,.55,'#ffc4d2'));C(0,0,.4,ac);}
  if(t==='patang'){P([[0,-1.3],[.9,-.3],[0,.6],[-.9,-.3]],ac);L([[0,.6],[.3,1],[-.2,1.4]],cr,.1);}
}
function paint(o){
  const card=o.closest('[data-style-index]');
  const i=+(o.dataset.design??card?.dataset.styleIndex??0)%DESIGN_COUNT;
  const img=o.id==='profileOverlay'?document.getElementById('modalImage'):card?.querySelector('img:not(.poster-overlay-container img)');
  if(i===THEMES.length){['has-design','design-pill','design-ribbon'].forEach(c=>o.classList.toggle(c,false));o.dataset.sig='';return;}
  const align=['left','right','center'].find(a=>o.classList.contains('theme-'+a))||'left';
  const shape=SHAPES[i%SHAPES.length],t=THEMES[i];
  o.classList.toggle('has-design',true);
  o.classList.toggle('design-pill',shape==='pill');
  o.classList.toggle('design-ribbon',shape==='ribbon');
  const box=o.getBoundingClientRect(),W=o.offsetWidth,H=o.offsetHeight;
  if(!W||!H)return;
  const k=W/box.width;
  const rel=el=>{const r=el.getBoundingClientRect();return{x:(r.left-box.left)*k,y:(r.top-box.top)*k,w:r.width*k,h:r.height*k};};
  const pic=o.querySelector('.profile-pic-container'),name=o.querySelector('h3');
  const a=pic?rel(pic):{x:0,w:56},ax=a.x+a.w/2,n=name?rel(name):null;
  const h=img?.complete&&img.naturalWidth?hue(img):25;
  const sig=[i,align,W,H,h,Math.round(ax),n&&Math.round(n.w)].join();
  if(o.dataset.sig===sig&&o.style.backgroundImage.includes('data:'))return;
  const dark=`hsl(${h},60%,14%)`,mid=`hsl(${h},60%,22%)`,ac=`hsl(${h},95%,68%)`,cr=`hsl(${h},90%,95%)`;
  o.style.setProperty('--strip',dark);o.style.setProperty('--accent',ac);
  const c=document.createElement('canvas');c.width=W*3;c.height=H*3;
  const g=c.getContext('2d');g.scale(3,3);
  g.fillStyle=dark;g.fillRect(0,0,W,H);
  // halka pattern
  g.globalAlpha=.14;
  for(let r=0;r<H/34;r++)for(let x=(r%2)*24+12;x<W;x+=48)motif(g,t,x,30+r*34,7,[ac,cr]);
  g.globalAlpha=1;
  if(shape==='pill'){g.fillStyle=cr;g.strokeStyle=ac;g.lineWidth=2;g.beginPath();g.roundRect(5,22,W-10,H-37,28);g.fill();g.stroke();}
  else{
    const top=x=>{
      const u=align==='right'?W-x:x;
      if(shape==='curve')return align==='center'?18-5*Math.sin(Math.abs(x-ax)/W*12):18-6*Math.sin(u/W*5+.5);
      if(shape==='slant')return align==='center'?10+Math.abs(x-ax)/W*24:10+u/W*13;
      if(shape==='arch')return 21-15*Math.exp(-(((x-ax)/50)**2));
      if(shape==='scallop')return 20-7*Math.abs(Math.sin(x/W*Math.PI*9));
      return 20;
    };
    g.beginPath();g.moveTo(0,H);for(let x=0;x<=W;x+=2)g.lineTo(x,top(x));g.lineTo(W,H);g.fillStyle=mid;g.globalAlpha=.55;g.fill();g.globalAlpha=1;
    g.beginPath();for(let x=0;x<=W;x+=2)g.lineTo(x,top(x));g.strokeStyle=ac;g.lineWidth=2;g.stroke();
  }
  if(shape==='ribbon'&&n){
    const l=n.x-8,r=n.x+n.w+8,y=n.y-4,b=n.y+n.h+4;
    g.fillStyle=ac;g.beginPath();g.moveTo(l,y);g.lineTo(r,y);g.lineTo(r-6,(y+b)/2);g.lineTo(r,b);g.lineTo(l,b);g.lineTo(l+6,(y+b)/2);g.fill();
  }
  // kone ki sajawat: photo ke ulte taraf, center me dono taraf
  const xs=[18,40,62];
  const draw=m=>xs.forEach((x,j)=>motif(g,t,m?W-x:x,12,j===1?7:5.5,[ac,cr]));
  if(align!=='left')draw(false);
  if(align!=='right')draw(true);
  o.dataset.sig=sig;
  o.style.setProperty('background-image',`url(${c.toDataURL()})`);
}
let queued=false;
function schedule(){
  if(queued)return;queued=true;
  requestAnimationFrame(()=>{queued=false;document.querySelectorAll('.poster-overlay-container').forEach(paint);});
}
new MutationObserver(schedule).observe(document.body,{subtree:true,childList:true,characterData:true,attributes:true,attributeFilter:['class','style','src','data-style-index','data-design']});
document.addEventListener('load',schedule,true);
window.addEventListener('resize',schedule);
document.fonts?.ready.then(schedule);
schedule();
