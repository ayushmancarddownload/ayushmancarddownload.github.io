// Store ki themes. Nayi theme: is list me ek {id:'theme-...', name, draw} jodo, bas.
// draw(g, W, H, c): c.dark / c.mid / c.ac / c.cr poster ke rang se apne aap bante hain.
const wave=(g,W,H,y,amp,fill)=>{g.beginPath();g.moveTo(0,H);for(let x=0;x<=W;x+=3)g.lineTo(x,y+Math.sin(x/W*7+y)*amp);g.lineTo(W,H);g.fillStyle=fill;g.fill();};
const dot=(g,x,y,r,f)=>{g.beginPath();g.arc(x,y,r,0,7);g.fillStyle=f;g.fill();};
const each=(n,W,H,fn)=>{for(let i=0;i<n;i++)fn((i*83+17)%W,(i*47+9)%H,i);};
const cloud=(g,x,y,s)=>[[0,0,9],[11,-5,12],[24,0,9]].forEach(([dx,dy,r])=>dot(g,x+dx*s,y+dy*s,r*s,'rgba(255,255,255,.3)'));
const hills=(g,W,H,c)=>{wave(g,W,H,H*.62,7,c.mid);wave(g,W,H,H*.82,5,'rgba(0,0,0,.35)');};
export default [
  {id:'theme-aasman',name:'Neela Aasman',draw(g,W,H,c){cloud(g,W*.6,22,1);cloud(g,W*.82,40,.7);cloud(g,14,18,.6);hills(g,W,H,c);}},
  {id:'theme-shaam',name:'Shaam ki Pahadi',draw(g,W,H,c){dot(g,W*.82,30,18,c.ac);hills(g,W,H,c);}},
  {id:'theme-jugnu',name:'Jugnu Raat',draw(g,W,H,c){each(30,W,H*.6,(x,y)=>dot(g,x,y,.8,'#fff'));hills(g,W,H,c);each(14,W,H,(x,y)=>dot(g,x,y,1.8,c.ac));}},
  {id:'theme-jungle',name:'Hara Jungle',draw(g,W,H,c){[.68,.82,.95].forEach((p,i)=>{dot(g,W*p,34+i%2*8,17,c.mid);dot(g,W*p+12,44,12,c.mid);g.fillRect(W*p-2,44,4,H);});hills(g,W,H,c);}},
  {id:'theme-bahaar',name:'Bahaar',draw(g,W,H,c){each(18,W,H,(x,y,i)=>{g.beginPath();g.ellipse(x,y,5,3,i,0,7);g.fillStyle=c.ac;g.globalAlpha=.45;g.fill();g.globalAlpha=1;});hills(g,W,H,c);}},
  {id:'theme-baarish',name:'Baarish',draw(g,W,H,c){cloud(g,W*.62,20,1.2);cloud(g,W*.83,28,1);g.strokeStyle='rgba(255,255,255,.35)';g.lineWidth=1.2;each(36,W,H,(x,y)=>{g.beginPath();g.moveTo(x,y);g.lineTo(x-4,y+9);g.stroke();});hills(g,W,H,c);}},
  {id:'theme-royal',name:'Royal Wave',draw(g,W,H,c){wave(g,W,H,18,6,c.mid);g.beginPath();for(let x=0;x<=W;x+=3)g.lineTo(x,18+Math.sin(x/W*7+18)*6);g.strokeStyle=c.ac;g.lineWidth=3;g.stroke();}},
  {id:'theme-ribbon',name:'Ribbon',draw(g,W,H,c){g.fillStyle=c.ac;g.fillRect(0,12,W,5);g.fillRect(0,H-6,W,6);g.fillStyle=c.mid;g.beginPath();g.moveTo(W*.7,17);g.lineTo(W*.86,H-6);g.lineTo(W,H-6);g.lineTo(W,17);g.fill();}},
  {id:'theme-slant',name:'Modern Slant',draw(g,W,H,c){const q=(a,b,f)=>{g.beginPath();g.moveTo(a,0);g.lineTo(b,0);g.lineTo(b-50,H);g.lineTo(a-50,H);g.fillStyle=f;g.fill();};q(W*.72,W+60,c.mid);q(W*.74,W*.78,c.ac);}},
  {id:'theme-floral',name:'Floral',draw(g,W,H,c){g.globalAlpha=.4;for(let i=0;i<5;i++)dot(g,W-45+Math.cos(i*1.257)*20,H/2+Math.sin(i*1.257)*20,15,c.ac);g.globalAlpha=1;dot(g,W-45,H/2,9,c.cr);}},
];
