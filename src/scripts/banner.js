// Code se banne wale profile banners (Canvas). Data purane #profileOverlay se hi padha jata hai.
const W = 1200, H = 460, Y = 170, GOLD = '#ffc45a', CREAM = '#fff4e6';
export const LAYOUTS = { curve:'Curve', center:'Center Photo', pill:'Floating Pill', slant:'Slant', ribbon:'Ribbon', scallop:'Scallop', arch:'Arch', square:'Square', hexagon:'Hexagon', ccurve:'Curve Center', cpill:'Pill Center', cslant:'Slant Center', carch:'Arch Center', old:'Purana Banner' };
export const STYLES = { plain:'Plain', diwali:'Diwali', holi:'Holi', tiranga:'Tiranga', mor:'Mor Pankh', galaxy:'Galaxy', barish:'Barish', sardi:'Sardi', marble:'Marble Gold', geo:'Geometric', lehar:'Lehar', sakura:'Sakura', patang:'Patang' };
const COLORS = { auto:'Poster jaisa', '25,58':'Brown', '222,55':'Blue', '155,55':'Green', '340,55':'Maroon', '268,45':'Purple', '0,0':'Black' };
export const FONTS = {
  poppins:{l:'Poppins',n:['Poppins',700],j:['Courgette',400]},
  playfair:{l:'Playfair',n:['Playfair Display',700],j:['Poppins',400]},
  pacifico:{l:'Pacifico',n:['Pacifico',400],j:['Quicksand',700]},
  meow:{l:'Meow Script',n:['Meow Script',400],j:['Quicksand',700]},
  montserrat:{l:'Montserrat',n:['Montserrat',700],j:['Courgette',400]},
  quicksand:{l:'Quicksand',n:['Quicksand',700],j:['Poppins',400]},
  baloo:{l:'Baloo (Hindi)',n:['Baloo 2',700],j:['Kalam',400]},
  kalam:{l:'Kalam (Hindi)',n:['Kalam',700],j:['Quicksand',700]}
};
const STYLE_FONT = { plain:'poppins', diwali:'playfair', holi:'baloo', tiranga:'baloo', mor:'pacifico', galaxy:'montserrat', barish:'quicksand', sardi:'playfair', marble:'playfair', geo:'montserrat', lehar:'kalam', sakura:'meow', patang:'baloo' };
const fontLabels = { auto:'Auto (style jaisa)', ...Object.fromEntries(Object.entries(FONTS).map(([k,v])=>[k,v.l])) };
const read = (k, d) => { try { return localStorage.getItem(k) || d; } catch { return d; } };
const state = { layout: read('bnLayout','curve'), style: read('bnStyle','diwali'), color: read('bnColor','auto'), font: read('bnFont','auto') };
const $ = id => document.getElementById(id);
let cv, ctx, hits = [], pic = new Image(), queued = false;
const picCache = new Map();
function getPic(src, cb) { let i = picCache.get(src); if (!i) { i = new Image(); i.crossOrigin = 'anonymous'; i.onload = cb; i.src = src; picCache.set(src, i); } return i; }

function posterColor(el) {
  try {
    const c = document.createElement('canvas'); c.width = c.height = 16;
    const x = c.getContext('2d'); x.drawImage(el,0,0,16,16);
    const d = x.getImageData(0,10,16,6).data; let r=0,g=0,b=0;
    for (let i=0;i<d.length;i+=4){ r+=d[i]; g+=d[i+1]; b+=d[i+2]; }
    const n=d.length/4; r/=n*255; g/=n*255; b/=n*255;
    const max=Math.max(r,g,b), df=max-Math.min(r,g,b);
    let h = !df ? 0 : max===r ? ((g-b)/df)%6 : max===g ? (b-r)/df+2 : (r-g)/df+4;
    return [Math.round((h*60+360)%360), df<0.06 ? 8 : 55];
  } catch { return [25,58]; }
}
const fill = c => { ctx.fillStyle = c; ctx.fill(); };
const circle = (x,y,r,c) => { ctx.beginPath(); ctx.arc(x,y,r,0,7); fill(c); };
const poly = (pts,c) => { ctx.beginPath(); pts.forEach((p,i)=> i?ctx.lineTo(...p):ctx.moveTo(...p)); ctx.closePath(); fill(c); };
const stroke = (c,w) => { ctx.strokeStyle=c; ctx.lineWidth=w; ctx.stroke(); };
function text(s,x,y,size,color,{font='Poppins',weight=700,align='left',max=520}={}) {
  ctx.textAlign=align; if(!/[",]/.test(font)) font=`"${font}"`;
  do ctx.font=`${weight} ${size}px ${font}, Poppins, sans-serif`; while (ctx.measureText(s).width>max && (size-=2)>18);
  ctx.fillStyle=color; ctx.fillText(s,x,y);
}
// Line ka shape, har layout ke liye
function edge(layout, px) {
  ctx.moveTo(0, layout==='slant'?Y+60:Y);
  if (layout==='curve') { ctx.lineTo(0,Y); ctx.bezierCurveTo(350,Y-70,800,Y+90,W,Y+30); }
  else if (layout==='hexagon') ctx.bezierCurveTo(350,Y+90,800,Y-70,W,Y);
  else if (layout==='slant') ctx.lineTo(W,Y-20);
  else if (layout==='cslant') ctx.quadraticCurveTo(px,Y-60,W,Y+30);
  else if (layout==='ccurve') { ctx.bezierCurveTo(260,Y+80,px-250,Y-50,px,Y); ctx.bezierCurveTo(px+250,Y-50,940,Y+80,W,Y); }
  else if (layout==='arch'||layout==='carch') { ctx.lineTo(Math.max(0,px-320),Y+20); ctx.bezierCurveTo(px-150,Y+10,px-110,Y-50,px,Y-50); ctx.bezierCurveTo(px+110,Y-50,px+150,Y+10,px+320,Y+20); ctx.lineTo(W,Y+20); }
  else if (layout==='scallop') for (let x=0;x<W;x+=100) ctx.quadraticCurveTo(x+50,Y-45,x+100,Y);
  else ctx.lineTo(W,Y);
}
function motif(s,x,y,i) {
  const c=[GOLD,'#ff9a5c',CREAM,'#ffe3c2'][i%4];
  if (s==='diwali') { ctx.beginPath(); ctx.arc(x,y,30,0,Math.PI); fill('#d0582e'); stroke(GOLD,4); poly([[x,y-48],[x+10,y-18],[x,y-5],[x-10,y-18]],GOLD); }
  else if (s==='holi') for (let k=0;k<9;k++) circle(x+Math.cos(k*2.4)*(k*5),y+Math.sin(k*2.4)*(k*3.5),13-k,['#ff7a59','#ffc45a','#ff5fa2','#4fd1c5'][(k+i)%4]);
  else if (s==='tiranga') ['#ff9933','#fff','#138808'].forEach((k,j)=>{ctx.fillStyle=k;ctx.fillRect(x-42,y-22+j*14,84,14);});
  else if (s==='mor') { ctx.beginPath(); ctx.moveTo(x,y); ctx.lineTo(x,y+45); stroke(GOLD,5); [[30,'#1f9d8a'],[20,GOLD],[12,'#24408e'],[5,CREAM]].forEach(([r,k])=>circle(x,y,r,k)); }
  else if (s==='galaxy'||s==='marble') { const r=22+(i%2)*10; poly([[x,y-r],[x+6,y-6],[x+r,y],[x+6,y+6],[x,y+r],[x-6,y+6],[x-r,y],[x-6,y-6]],c); }
  else if (s==='barish') { ctx.beginPath(); for(let k=-1;k<2;k++){ctx.moveTo(x+k*22+8,y-28);ctx.lineTo(x+k*22-4,y+8);} stroke('#dbefff',5); }
  else if (s==='sardi') for (let k=0;k<3;k++) poly([[x,y-45+k*18],[x+22+k*7,y-18+k*18],[x-22-k*7,y-18+k*18]],CREAM);
  else if (s==='geo'||s==='patang') { poly([[x,y-32],[x+30,y],[x,y+28],[x-30,y]],c); if(s==='patang'){ctx.beginPath();ctx.moveTo(x,y+28);ctx.bezierCurveTo(x+24,y+45,x-24,y+55,x,y+75);stroke(CREAM,3);} }
  else if (s==='lehar') { ctx.beginPath(); ctx.moveTo(x-40,y); ctx.bezierCurveTo(x-15,y-30,x+10,y+30,x+40,y); stroke(c,5); }
  else if (s==='sakura') { for(let k=0;k<5;k++) circle(x+Math.cos(k*1.256)*16,y+Math.sin(k*1.256)*16,14,'#ffc0d0'); circle(x,y,9,GOLD); }
}
function pattern(s,col) {
  ctx.save(); ctx.globalAlpha=0.3;
  let seed=7; const rnd=()=>(seed=(seed*16807)%2147483647)/2147483647;
  if (s==='lehar'||s==='tiranga') for(let k=0;k<3;k++){ const y=Y+150+k*45; ctx.beginPath(); ctx.moveTo(0,y); for(let x=0;x<W;x+=400) ctx.bezierCurveTo(x+130,y-50,x+270,y+50,x+400,y); ctx.lineTo(W,H); ctx.lineTo(0,H); fill(col); }
  else if (s==='geo') for(let x=0;x<W;x+=70) for(let y=Y;y<H;y+=70){ if(rnd()>.4) poly([[x,y],[x+70,y],[x,y+70]],col); }
  else if (s!=='plain') for(let k=0;k<110;k++){ const x=rnd()*W, y=Y+30+rnd()*(H-Y);
    if (s==='barish'){ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(x-7,y+24);stroke(col,3);}
    else if (s==='marble'){ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(x+40,y-10*rnd());ctx.lineTo(x+90,y+15*rnd());stroke(col,2);}
    else if (s==='sardi'&&k<14) poly([[x,y-40],[x+28,y+20],[x-28,y+20]],col);
    else circle(x,y,2+rnd()*(s==='holi'?16:6),col); }
  ctx.restore();
}
// Poster aur banner ek hi dikhein: chhota overlap, seedha rang me ghulta fade (koi blur nahi)
function smoothFade(d, h, s) {
  const c=d.crop||0, f=ctx.createLinearGradient(0,c,0,Y+30);
  [[0,0],[.35,.12],[.7,.45],[1,.9]].forEach(([a,al])=>f.addColorStop(a,`hsla(${h},${s}%,14%,${al})`));
  ctx.fillStyle=f; ctx.fillRect(0,c,W,H-c);
}
function ring(x,y,r,c='rgba(255,255,255,.9)'){ ctx.beginPath(); ctx.arc(x,y,r,0,7); stroke(c,2.5); }
function wa(x,y,r) { // WhatsApp icon
  circle(x,y,r,'#25D366'); ctx.lineCap='round'; ctx.strokeStyle='#fff'; ctx.lineWidth=r*.12;
  ctx.beginPath(); ctx.arc(x,y,r*.6,.75*Math.PI,2.5*Math.PI); ctx.lineTo(x+r*.62,y+r*.62); ctx.lineTo(x+r*.18,y+r*.5); ctx.stroke();
  ctx.lineWidth=r*.26; ctx.beginPath(); ctx.arc(x+r*.5,y-r*.5,r*.7,.55*Math.PI,.95*Math.PI); ctx.stroke(); ctx.lineCap='butt';
}
function soc_(t,x,y,r) { // brand social icons
  if (t==='IG') { const g=ctx.createLinearGradient(x-r,y+r,x+r,y-r); [[0,'#fdc468'],[.35,'#f5426c'],[.7,'#c13584'],[1,'#5851db']].forEach(a=>g.addColorStop(...a)); circle(x,y,r,g);
    ctx.strokeStyle='#fff'; ctx.lineWidth=r*.11; ctx.beginPath(); ctx.roundRect(x-r*.48,y-r*.48,r*.96,r*.96,r*.28); ctx.stroke(); ctx.beginPath(); ctx.arc(x,y,r*.23,0,7); ctx.stroke(); circle(x+r*.3,y-r*.3,r*.07,'#fff'); }
  else if (t==='f') { circle(x,y,r,'#1877F2'); text('f',x+r*.04,y+r*.45,r*1.35,'#fff',{align:'center',max:80}); }
  else if (t==='X') { circle(x,y,r,'#000'); ctx.strokeStyle='#fff'; ctx.lineCap='round'; ctx.lineWidth=r*.13; ctx.beginPath(); ctx.moveTo(x-r*.34,y-r*.38); ctx.lineTo(x+r*.34,y+r*.38); ctx.moveTo(x+r*.34,y-r*.38); ctx.lineTo(x-r*.34,y+r*.38); ctx.stroke(); ctx.lineCap='butt'; }
  else { circle(x,y,r,'#ff0000'); poly([[x-r*.2,y-r*.28],[x+r*.34,y],[x-r*.2,y+r*.28]],'#fff'); }
  ring(x,y,r);
}
function photo(x,y,r,shape,ring) {
  const path = R => { ctx.beginPath();
    if (shape==='hex') for(let i=0;i<6;i++){const a=i*Math.PI/3-Math.PI/2; ctx.lineTo(x+Math.cos(a)*R*1.08,y+Math.sin(a)*R*1.08);}
    else if (shape==='square') ctx.roundRect(x-R,y-R,R*2,R*2,R*.28);
    else ctx.arc(x,y,R,0,7);
    ctx.closePath(); };
  path(r+8); fill(ring||'#3a1f10'); path(r-3); ctx.save(); ctx.clip();
  ctx.fillStyle='#96aac4'; ctx.fillRect(x-r,y-r,r*2,r*2);
  if (pic.complete && pic.naturalWidth) { const m=Math.min(pic.naturalWidth,pic.naturalHeight); ctx.drawImage(pic,(pic.naturalWidth-m)/2,(pic.naturalHeight-m)/2,m,m,x-r,y-r,r*2,r*2); }
  ctx.restore();
  hits.push([x-r,y-r,r*2,r*2,'.profile-pic-container']);
}
function gather() {
  const ov=$('profileOverlay'), img=$('modalProfilePic'); if(!cv||!ov||!img) return null;
  const src=img.getAttribute('src')||'';
  const pt=document.querySelector('#modal .profile-text');
  const custom=pt.style.fontFamily||/font-(playfair|meow|pacifico|quicksand|poppins)/.test(pt.className);
  const nf=custom?getComputedStyle(pt).fontFamily:null;
  const hide=ov.querySelector('.social-media-section').classList.contains('hidden');
  return { layout:state.layout, style:state.style, color:state.color, poster:$('modalImage'), overlap:Y-40, crop:60,
    name:$('modalProfileName').textContent, job:$('modalProfileExtra').textContent, phone:$('modalProfileContact').textContent,
    nf, fontKey:state.font==='auto'?STYLE_FONT[state.style]:state.font, tc:ov.style.color||'#fff', pic:src?getPic(src,queue):null,
    mirror:ov.classList.contains('theme-right'), opacity:+($('cardOpacitySlider')?.value??80),
    socials:hide?[]:[['fa-instagram','IG'],['fa-twitter','X'],['fa-facebook-f','f']].filter(([c])=>document.querySelector('#socialsContainer .'+c)).map(a=>a[1]),
    ringCls:img.classList, ringColor:getComputedStyle(img).borderTopColor, size:parseInt(img.style.width)||80, water:!$('editorWatermark').classList.contains('hidden') };
}
function draw() {
  queued=false; const ov=$('profileOverlay'); if(!cv||!ov) return;
  const old=state.layout==='old';
  if(ov.style.display!==(old?'':'none')) ov.style.display=old?'':'none';
  cv.style.display=old?'none':'block'; if(old) return;
  const d=gather(); if(d) paint(cv,d,true);
}
// Feed aur editor dono isi se banner banate hain
export function paint(canvas, d, editor) {
  const hh=(d.crop?H-d.crop:H)+(d.water?44:0); if(canvas.height!==hh) canvas.height=hh;
  ctx=canvas.getContext('2d'); pic=d.pic||new Image();
  const L=d.layout;
  const sym=L.startsWith('c')&&L!=='curve', right=L==='slant'||L==='hexagon';
  const mirror=!sym && L!=='center' && !!d.mirror;
  const X=x=>mirror?W-x:x;
  const [h,s]=d.color==='auto'?posterColor(d.poster):d.color.split(',').map(Number);
  const dark=`hsl(${h},${s}%,14%)`, mid=`hsl(${h},${s+15}%,42%)`;
  const {name,job,phone,tc,socials:soc}=d, state={style:d.style};
  const F=FONTS[d.fontKey]||FONTS.poppins, nf=d.nf||F.n[0], nw=d.nf?700:F.n[1], jf=d.nf||F.j[0], jw=d.nf?400:F.j[1];
  const ring=d.ringCls?.contains('ring-none')?dark:d.ringCls?.contains('ring-white')?GOLD:(d.ringColor||GOLD);
  const sc=Math.min(1.12,Math.max(.75,d.size/80)), R=135*sc, Rc=118*sc;
  const shape=L==='square'?'square':L==='hexagon'?'hex':d.ringCls?.contains('rounded-none')||d.ringCls?.contains('rounded-2xl')?'square':'circle';
  const centred=sym||L==='center';
  let px=centred?W/2:right?1025:175;
  hits=[]; ctx.clearRect(0,0,W,H+44); ctx.save(); if(d.crop) ctx.translate(0,-d.crop);
  ctx.save(); if(mirror){ctx.translate(W,0);ctx.scale(-1,1);}
  smoothFade(d,h,s);
  const g=ctx.createLinearGradient(0,Y-60,0,Y+110); g.addColorStop(0,`hsla(${h},${s}%,14%,.35)`); g.addColorStop(1,dark);
  ctx.beginPath(); edge(L,px); ctx.lineTo(W,H); ctx.lineTo(0,H); ctx.closePath();
  ctx.save(); ctx.globalAlpha=.55+.45*d.opacity/100; fill(g); ctx.clip(); pattern(d.style,mid); ctx.restore();
  if (L!=='pill'&&L!=='cpill'&&L!=='ribbon') { ctx.beginPath(); edge(L,px); stroke(GOLD,L==='slant'?14:5); }
  ctx.restore();
  // Festival icons upar
  if (d.style!=='plain') { const xs=[0,1,2,3].map(i=>(sym||right!==mirror?60:860)+i*88);
    xs.forEach((x,i)=>{ motif(d.style,x,Y-35,i); if(sym) motif(d.style,W-x,Y-35,i); }); }
  const pill=L==='pill'||L==='cpill', ink=pill?'#3a1f10':tc;
  if (pill) { ctx.beginPath(); ctx.roundRect(30,Y+40,1140,220,110); fill(CREAM); stroke(GOLD,7); }
  const socials=(cx,y)=>{ if(!soc.length) return; const r=29;
    soc.forEach((t,i)=>soc_(t,cx+(i-(soc.length-1)/2)*76,y,r));
    hits.push([cx-120,y-32,240,64,'.social-media-section']); };
  const label=(s,x,y,size,color,sel,o={})=>{ text(s,x,y,size,color,o); const w=Math.min(ctx.measureText(s).width,520); const a=o.align||'left';
    hits.push([x-(a==='center'?w/2:a==='right'?w:0),y-size,w,size+10,sel]); };
  const phoneRow=(x,y,size,color,align,max)=>{ const ir=size*.5, off=ir*2+14; const px0=align==='left'?x+off:align==='center'?x+off/2:x;
    label(phone,px0,y,size,color,P,{align,max:max-off}); const w=Math.min(ctx.measureText(phone).width,max-off);
    const cx=align==='left'?x+ir:align==='center'?px0-w/2-ir-14:x-w-ir-14; wa(cx,y-size*.36,ir); };
  const N='#modalProfileName', J='#modalProfileExtra', P='#modalProfileContact', jc=pill?'#6b3518':GOLD;
  if (sym) {
    label(name,270,Y+135,68,ink,N,{font:nf,weight:nw,align:'center',max:400}); label(job,270,Y+200,42,jc,J,{font:jf,weight:jw,align:'center',max:400});
    phoneRow(930,Y+135,50,ink,'center',420); socials(930,Y+205);
  } else if (L==='center') {
    label(name,px,Y+203,66,ink,N,{font:nf,weight:nw,align:'center'}); label(job,px,Y+256,38,jc,J,{font:jf,weight:jw,align:'center'});
    phoneRow(40,Y+130,42,ink,'left',370); socials(990,Y+130);
  } else if (pill) {
    px=198; label(name,X(350),Y+145,68,ink,N,{font:nf,weight:nw,align:mirror?'right':'left',max:420}); label(job,X(350),Y+205,40,jc,J,{font:jf,weight:jw,align:mirror?'right':'left',max:440});
    phoneRow(X(960),Y+130,42,ink,'center',360); socials(X(960),Y+200);
  } else if (L==='ribbon') {
    ctx.save(); if(mirror){ctx.translate(W,0);ctx.scale(-1,1);} poly([[260,Y+75],[840,Y+75],[790,Y+135],[840,Y+195],[260,Y+195]],GOLD); ctx.restore();
    const al=mirror?'right':'left';
    label(name,X(335),Y+160,66,'#3a1f10',N,{font:nf,weight:nw,align:al,max:430}); label(job,X(335),Y+255,42,GOLD,J,{font:jf,weight:jw,align:al});
    phoneRow(X(1030),Y+120,38,tc,'center',330); socials(X(1030),Y+195);
  } else {
    const tx=right?(L==='slant'?60:845):345, al=(right&&L==='hexagon')!==mirror?'right':'left';
    label(name,X(tx),Y+130,74,tc,N,{font:nf,weight:nw,align:al,max:520}); label(job,X(tx),Y+188,42,GOLD,J,{font:jf,weight:jw,align:al});
    phoneRow(X(60),Y+262,40,tc,mirror?'right':'left',420); socials(X(1040),Y+248);
  }
  photo(X(px), pill?Y+150:L==='ribbon'?Y+135:L==='center'||sym?Y+22:right?Y+60:Y+65, pill?112:(L==='center'||sym)?Rc:R, shape, ring);
  if (d.water) { ctx.fillStyle=`hsl(${h},${s}%,8%)`; ctx.fillRect(0,H,W,44); text('Made with postbnao.com',W/2,H+31,25,'rgba(255,255,255,.92)',{weight:600,align:'center'}); }
  ctx.restore();
}
function queue(){ if(!queued){queued=true; requestAnimationFrame(draw);} }

function init() {
  const ov=$('profileOverlay'), area=$('captureArea'); if(!ov||!area) return;
  const link=document.createElement('link'); link.rel='stylesheet';
  link.href='https://fonts.googleapis.com/css2?family=Courgette&family=Poppins:wght@400;600;700&family=Playfair+Display:wght@700&family=Pacifico&family=Quicksand:wght@500;700&family=Montserrat:wght@700&family=Meow+Script&family=Baloo+2:wght@700&family=Kalam:wght@400;700&display=swap';
  link.onload=()=>Promise.all(['400 20px Courgette','700 20px Poppins','700 20px "Playfair Display"','400 20px Pacifico','700 20px Quicksand','700 20px Montserrat','400 20px "Meow Script"','700 20px "Baloo 2"','400 20px Kalam','700 20px Kalam'].map(f=>document.fonts.load(f,'Aआ'))).then(()=>{queue();document.querySelectorAll('[data-bnx]').forEach(drawFeed);});
  document.head.appendChild(link);
  cv=document.createElement('canvas'); cv.id='bannerCanvas'; cv.width=W; cv.height=H-60; ctx=cv.getContext('2d');
  cv.style.cssText=`width:100%;display:block;position:relative;z-index:20;cursor:pointer;margin-top:-${(Y-40)/W*100}%`;
  area.insertBefore(cv,ov);
  cv.onclick=e=>{ const b=cv.getBoundingClientRect(), x=(e.clientX-b.left)*W/b.width, y=(e.clientY-b.top)*cv.height/b.height+60;
    const hit=[...hits].reverse().find(([a,c,w,h])=>x>=a&&x<=a+w&&y>=c&&y<=c+h); if(hit) document.querySelector('#modal '+hit[4])?.click(); };
  // draw() sirf tab display badalta hai jab zarurat ho, isliye loop nahi banta
  new MutationObserver(m=>{ if(m.some(r=>r.attributeName!=='style'||r.oldValue!==r.target.getAttribute('style'))) queue(); })
    .observe(ov,{subtree:true,childList:true,characterData:true,attributes:true,attributeOldValue:true});
  $('modalImage').addEventListener('load',queue);
  $('cardOpacitySlider')?.addEventListener('input',queue);
  const panel=$('bannerPanel');
  [['layout','bnLayout','Design',LAYOUTS],['font','bnFont','Font',fontLabels],['style','bnStyle','Style / Festival',STYLES],['color','bnColor','Rang',COLORS]].forEach(([key,store,title,list])=>{
    const box=panel.querySelector(`[data-list="${key}"]`);
    Object.entries(list).forEach(([v,n])=>{ const b=document.createElement('button'); b.type='button'; b.textContent=n; b.dataset.v=v;
      const mark=()=>[...box.children].forEach(c=>c.style.outline=c.dataset.v===state[key]?'2px solid #10b981':'');
      b.className='py-2 px-1 text-[10px] font-bold bg-emerald-50 text-emerald-700 rounded-xl border border-emerald-200';
      b.onclick=()=>{ state[key]=v; try{localStorage.setItem(store,v);}catch{} mark(); queue(); };
      box.appendChild(b); if(v===state[key]) b.style.outline='2px solid #10b981'; });
  });
  queue();
}
init();

// ---------- Feed ----------
export const FEED_PRESETS = [['curve','diwali'],['center','holi'],['pill','tiranga'],['slant','mor'],['ribbon','galaxy'],['scallop','barish'],['arch','sardi'],['square','marble'],['hexagon','geo'],['curve','lehar'],['center','sakura'],['pill','patang'],['slant','diwali'],['ribbon','holi'],['scallop','tiranga'],['arch','mor'],['square','galaxy'],['hexagon','barish'],['ccurve','diwali'],['cpill','patang'],['cslant','mor'],['carch','sardi']];
function feedData(card) {
  const u=window.__postyUser?.(); if(!u) return null;
  const [layout,style]=FEED_PRESETS[+card.dataset.bn%FEED_PRESETS.length], sc=u.socials||{};
  const vis=sc.visible!==false;
  return { layout, style, color:'auto', poster:card.querySelector('.main-img'), overlap:Y-40, crop:60, name:u.name, job:u.extra, phone:u.contact,
    nf:null, fontKey:STYLE_FONT[style], tc:'#fff', pic:u.pic?getPic(u.pic,()=>drawFeed(card)):null, mirror:false, opacity:80,
    socials:vis?[sc.insta?.visible&&'IG',sc.twitter?.visible&&'X',sc.fb?.visible&&'f'].filter(Boolean):[], size:80,
    water:!window.__postyIsPro?.() };
}
export function drawFeed(card) {
  const c=card.querySelector('canvas.feed-banner'), d=feedData(card); if(!c||!d) return;
  paint(c,d,false);
}
function hydrate() {
  document.querySelectorAll('[id^="print-area-"]:not([data-bnx])').forEach(card=>{
    const img=card.querySelector('.main-img'), ov=card.querySelector('.poster-overlay-container'); if(!img||!ov) return;
    card.dataset.bnx='1'; card.dataset.bn=card.dataset.styleIndex||'0';
    const c=document.createElement('canvas'); c.className='feed-banner'; c.width=W; c.height=H-60;
    c.style.cssText=`display:block;width:100%;pointer-events:none;position:relative;z-index:25;margin-top:-${(Y-40)/W*100}%`;
    ov.style.display='none'; card.appendChild(c);
    const go=()=>drawFeed(card); go(); if(!img.complete) img.addEventListener('load',go);
    document.fonts?.ready.then(go);
  });
}
export function cycleFeedBanner(card, dir) {
  if(!card.querySelector('canvas.feed-banner')) return false;
  const n=FEED_PRESETS.length; card.dataset.bn=(+card.dataset.bn+(dir==='next'?1:n-1))%n; drawFeed(card); return true;
}
let hq=0; new MutationObserver(()=>{ cancelAnimationFrame(hq); hq=requestAnimationFrame(hydrate); }).observe(document.body,{childList:true,subtree:true});
hydrate();
