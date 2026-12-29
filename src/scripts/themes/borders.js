// Photo border. Naya border: {id:'border-...', name, shape, deco}. Canvas 100x100 ka hai.
const HEART=new Path2D('M50 88C20 67 8 52 8 34C8 21 17 13 29 13C39 13 46 19 50 27C54 19 61 13 71 13C83 13 92 21 92 34C92 52 80 67 50 88Z');
const HEX=new Path2D('M50 6L89 28V72L50 94L11 72V28Z');
const circle=(r)=>{const p=new Path2D();p.arc(50,50,r,0,7);return p;};
const ring=(n,R,fn)=>{for(let i=0;i<n;i++){const a=i/n*6.2832;fn(50+R*Math.cos(a),50+R*Math.sin(a));}};
const fill=(g,p,col)=>{g.fillStyle=col;g.fill(p);};
const line=(g,p,col,w,dash=[])=>{g.strokeStyle=col;g.lineWidth=w;g.setLineDash(dash);g.stroke(p);g.setLineDash([]);};
const at=(x,y,r)=>{const p=new Path2D();p.arc(x,y,r,0,7);return p;};
export default [
  {id:'border-bindi',name:'Bindi',shape:circle(37),deco:(g,c)=>ring(22,44,(x,y)=>fill(g,at(x,y,4),c.ac))},
  {id:'border-dil',name:'Dil Shape',shape:HEART,deco:(g,c)=>line(g,HEART,c.ac,6)},
  {id:'border-phool',name:'Phool',shape:circle(36),under:(g,c)=>ring(14,40,(x,y)=>fill(g,at(x,y,9),c.ac))},
  {id:'border-double',name:'Double Ring',shape:circle(36),deco:(g,c)=>{line(g,circle(39),c.ac,4);line(g,circle(47),c.cr,2,[14,7]);}},
  {id:'border-dilbindi',name:'Dil Bindi',shape:circle(35),deco:(g,c)=>ring(12,43,(x,y)=>{g.save();g.translate(x-6,y-6);g.scale(.12,.12);fill(g,HEART,c.ac);g.restore();})},
  {id:'border-hex',name:'Hexagon',shape:HEX,deco:(g,c)=>line(g,HEX,c.ac,5)},
];
