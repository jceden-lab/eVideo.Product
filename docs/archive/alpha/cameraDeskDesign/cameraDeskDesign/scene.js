// A drawing for design review, not a scene document or a call to TrumanMap.
// Local coordinates: X across the quay, Y up, Z towards the water. Both diagrams read one pose.
const cameraDrawing = (() => {
  const W=800,H=450, rad=n=>n*Math.PI/180, round=n=>Number(n.toFixed(2));
  const add=(a,b)=>a.map((v,i)=>v+b[i]), sub=(a,b)=>a.map((v,i)=>v-b[i]);
  const dot=(a,b)=>a.reduce((n,v,i)=>n+v*b[i],0), unit=a=>a.map(v=>v/(Math.hypot(...a)||1));
  const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
  const stage=[];
  function addMesh(polys,base){for(const pts of polys){const n=unit(cross(sub(pts[1],pts[0]),sub(pts[2],pts[0])));stage.push({pts,n,base});}}
  function block(x,y,z,w,h,d,c){const a=[x-w/2,y,z-d/2],b=[x+w/2,y,z-d/2],cc=[x+w/2,y,z+d/2],e=[x-w/2,y,z+d/2],rise=v=>add(v,[0,h,0]);const A=rise(a),B=rise(b),C=rise(cc),E=rise(e);addMesh([[a,A,B,b],[b,B,C,cc],[cc,C,E,e],[e,E,A,a],[A,E,C,B]],c);}
  function tube(x,y,z,h,r0,r1,c,N=16){const ring=(r,k)=>Array.from({length:N},(_,i)=>[x+r*Math.cos(i*2*Math.PI/N),y+k,z+r*Math.sin(i*2*Math.PI/N)]);const a=ring(r0,0),b=ring(r1,h);const sides=a.map((v,i)=>[v,b[i],b[(i+1)%N],a[(i+1)%N]]);addMesh([...sides,[...b].reverse()],c);}
  const stone=[202,203,191], chalk=[223,222,208], shadow=[112,126,126], rail=[101,116,113], green=[121,141,132], skin=[191,176,154];
  // Pier, lighthouse, landing and bollards are diagram primitives, not new project media.
  block(0,-.55,-1.45,14,.55,10,stone);
  const pier=stage.splice(0);
  for(let i=0;i<4;i++)block(1.7,0,-1.68-i*.48,2.45,.17*(i+1),.5,chalk);
  const tower=[1.7,-4];tube(...[tower[0],0,tower[1],.54,1.18,1.18,stone]);tube(1.7,.54,-4,2.45,1.02,.76,chalk);tube(1.7,2.99,-4,.42,.76,.71,green);tube(1.7,3.41,-4,.55,.71,.67,chalk);
  tube(1.7,3.96,-4,.14,.95,.95,stone);tube(1.7,4.10,-4,.65,.52,.52,[221,194,136],8);for(let i=0;i<8;i++){const a=i*Math.PI/4;tube(1.7+.53*Math.cos(a),4.10,-4+.53*Math.sin(a),.66,.038,.038,rail,6);}tube(1.7,4.76,-4,.46,.91,.05,shadow,8);tube(1.7,5.22,-4,.21,.045,.02,rail,8);
  for(let i=0;i<10;i++){let a=i*2*Math.PI/10;tube(1.7+.86*Math.cos(a),4.09,-4+.86*Math.sin(a),.28,.028,.028,rail,6);}
  // The door is on the quay side of the light; steps lead to it.
  block(1.7,.6,-3.04,.42,1.0,.085,shadow);
  block(-3.3,0,-4.5,2.5,1.26,1.55,stone);block(-3.3,1.26,-4.5,2.78,.18,1.78,chalk);block(-3.35,.2,-3.7,.49,.98,.05,rail);
  for(const x of [-5.7,-3.5,-1.25,1.2,3.7,5.7]){tube(x,0,2.91,.37,.11,.13,rail,10);tube(x,.37,2.91,.06,.17,.17,shadow,10);}
  for(const x of [-5.5,-3.0,4.5])block(x,-.03,-.05,.17,.06,5.8,[177,183,173]);
  // Simplified figure / cloak with one arm reaching toward the letter.
  const ax=-.82,az=-.12;
  for(const dx of [-.105,.105]){block(ax+dx,.015,az+.018,.165,.67,.19,rail);block(ax+dx,.015,az+.105,.18,.11,.29,shadow);}
  tube(ax,.62,az,.63,.305,.23,green,10);tube(ax,1.23,az,.16,.23,.12,green,10);tube(ax,1.38,az,.255,.135,.139,skin,12);tube(ax,1.60,az,.09,.158,.14,rail,12);block(ax,1.615,az+.12,.26,.026,.13,rail);block(ax-.24,.77,az,.11,.49,.14,green);block(ax+.225,1.02,az+.025,.115,.24,.14,green);block(ax+.275,.99,az+.13,.14,.14,.25,green);block(ax+.28,.986,az+.285,.22,.025,.15,[234,225,199]);
  const presets=[{label:'平视远景',desc:'交代灯塔与人物',mm:28,yaw:-16,dist:10.1,height:2.55,aim:[.12,1.80,-1.55]}, {label:'贴近主体',desc:'观察人物与信件',mm:65,yaw:-8,dist:4.65,height:1.55,aim:[ax,1.03,az]}, {label:'偏侧取景',desc:'拉开人物与石阶',mm:40,yaw:53,dist:6.7,height:2.00,aim:[-.37,1.3,-.74]}];
  function pose(i,mm,offset,shot){const c=presets[i];const target=shot===0?[1.7,2.45,-4]:c.aim;const distance=shot===0?c.dist+1.6:c.dist;const bearing=rad(c.yaw+offset);const eye=[target[0]+Math.sin(bearing)*distance,c.height+(shot===0?.85:0),target[2]+Math.cos(bearing)*distance];const forward=unit(sub(target,eye)),right=unit(cross(forward,[0,1,0])),up=cross(right,forward);return {index:i,eye,target,forward,right,up,mm,angle:c.yaw+offset,fov:2*Math.atan(18/mm)}}
  function monitor(p,guides){const f=W*p.mm/36;const view=v=>{const off=sub(v,p.eye);return [dot(off,p.right),dot(off,p.up),dot(off,p.forward)]};const screen=v=>[W/2+v[0]*f/v[2],H/2-v[1]*f/v[2]];
    function clip(pts){const a=pts.map(view), b=[];for(let i=0;i<a.length;i++){const A=a[i],B=a[(i+1)%a.length],ina=A[2]>=.24,inb=B[2]>=.24;if(ina)b.push(A);if(ina!==inb){const t=(.24-A[2])/(B[2]-A[2]);b.push(A.map((v,k)=>v+t*(B[k]-v)))}}return b;}
    const coords=a=>a.map(v=>screen(v).map(round).join(',')).join(' ');const light=unit([-.58,1,.62]);
    const polygons=mesh=>mesh.flatMap(({pts,n,base})=>{if(dot(n,sub(p.eye,pts[0]))<=0)return [];const v=clip(pts);if(v.length<3)return [];const intensity=.73+.27*Math.max(0,dot(n,light));return [{depth:v.reduce((s,j)=>s+j[2],0)/v.length,color:`rgb(${base.map(k=>Math.round(k*intensity)).join(' ')})`,points:coords(v)}]}).sort((a,b)=>b.depth-a.depth);
    const draw=mesh=>polygons(mesh).map(a=>`<polygon points="${a.points}" fill="${a.color}" stroke="${a.color}" stroke-width=".45"/>`).join('');
    const horizon=Math.max(0,Math.min(H,H/2+p.forward[1]*f/Math.hypot(p.forward[0],p.forward[2])));
    let body=`<defs><linearGradient id="camSky" x2="0" y2="1"><stop stop-color="#92a7a5"/><stop offset="1" stop-color="#dce0cf"/></linearGradient><linearGradient id="camWater" x2="0" y2="1"><stop stop-color="#91a5a1"/><stop offset="1" stop-color="#677f7d"/></linearGradient></defs><rect width="800" height="450" fill="url(#camSky)"/><rect y="${round(horizon)}" width="800" height="450" fill="url(#camWater)"/>${draw(pier)}`;
    for (const outline of [[[.72,.012,-3.6],[2.65,.012,-3.6],[4.15,.012,-5.7],[2.35,.012,-5.8]],[[ax-.26,.012,az+.16],[ax+.23,.012,az+.12],[ax+.82,.012,az-.66],[ax+.64,.012,az-.78]]]) {
      const shape=clip(outline);if(shape.length>2)body+=`<polygon points="${coords(shape)}" fill="#59635a" opacity=".20"/>`;
    }
    body+=draw(stage);
    if(guides)body+=`<path d="M266.67 0v450m266.66-450v450M0 150h800M0 300h800" stroke="white" stroke-opacity=".36" stroke-width="1" fill="none"/>`;
    return `<svg role="img" aria-label="${presets[p.index].label}的白模构图示意，${p.mm} 毫米" viewBox="0 0 800 450" preserveAspectRatio="xMidYMid meet">${body}<path d="M18 45V18h27m710 0h27v27M18 405v27h27m710 0h27v-27" stroke="#fff" opacity=".65" fill="none" stroke-width="2"/></svg>`;
  }
  function plan(p,active,offsets,lenses,shot){const k=17.4, map=([x,z])=>[205+x*k,127+z*k], xy=p=>p.map(round).join(','), poly=ps=>ps.map(v=>xy(map(v))).join(' ');const e=[p.eye[0],p.eye[2]],t=[p.target[0],p.target[2]],dx=t[0]-e[0],dz=t[1]-e[1],len=Math.hypot(dx,dz),far=len+1.1,width=far*Math.tan(p.fov/2);const edge=sign=>[e[0]+(far*dx+sign*width*dz)/len,e[1]+(far*dz-sign*width*dx)/len];
    const rect=(x,z,w,d,attr)=>`<rect x="${round(map([x,z])[0])}" y="${round(map([x,z])[1])}" width="${w*k}" height="${d*k}" ${attr}/>`;
    let base=`<defs><pattern id="planGrid" width="${k}" height="${k}" patternUnits="userSpaceOnUse"><path d="M${k} 0H0V${k}" stroke="#627671" opacity=".24" fill="none"/></pattern></defs><rect width="420" height="300" fill="#182524"/><rect width="420" height="300" fill="url(#planGrid)"/>${rect(-7,-6.45,14,10,'fill="#43534c" fill-opacity=".53" stroke="#75867a" stroke-width="1"')}<polygon points="${poly([e,edge(1),edge(-1)])}" fill="#ddbf78" fill-opacity=".16" stroke="#d7b86f" stroke-width="1.3"/><line x1="${map(e)[0]}" y1="${map(e)[1]}" x2="${map(t)[0]}" y2="${map(t)[1]}" stroke="#e1c47f" stroke-dasharray="4 4"/>${rect(-4.55,-5.28,2.5,1.55,'fill="#76847b" stroke="#95a495"')}<circle cx="${map([1.7,-4])[0]}" cy="${map([1.7,-4])[1]}" r="${1.18*k}" fill="#8b9687" stroke="#b0b6a4"/><circle cx="${map([1.7,-4])[0]}" cy="${map([1.7,-4])[1]}" r="${.67*k}" fill="none" stroke="#c2c7af"/>`;
    for(let i=0;i<4;i++)base+=rect(.48,-2.0-i*.48,2.45,.35,'fill="#7f8c7c" stroke="#a4aa96" stroke-width=".7"');
    const a=map([ax,az]);base+=`<circle cx="${a[0]}" cy="${a[1]}" r="6" fill="#ddbd7a" stroke="#182524" stroke-width="2"/><g fill="#d5ded2" font-size="12" font-family="Microsoft YaHei, sans-serif"><text x="${a[0]-13}" y="${a[1]+3}" text-anchor="end">守灯人</text><text x="${map([1.7,-4])[0]+26}" y="${map([1.7,-4])[1]+3}">灯塔</text></g><path d="M385 49V26l-4 8m4-8 4 8" fill="none" stroke="#b2c2b9"/><text x="385" y="21" text-anchor="middle" fill="#c8d6ca" font-size="10">N</text>`;
    for(const i of [0,1,2].filter(v=>v!==active).concat(active)){const c=pose(i,lenses[i],offsets[i],shot),[x,y]=map([c.eye[0],c.eye[2]]),sel=i===active;base+=`<g transform="translate(${round(x)} ${round(y)})" data-cam="${i}" role="button" tabindex="0" aria-label="俯视图选择 C${i+1}" aria-pressed="${sel}"><title>C${i+1} · ${presets[i].label}</title><circle class="hit" r="18" fill="transparent"/><circle r="12" fill="${sel?'#e7c98a':'#263634'}" stroke="${sel?'#fff1c8':'#90a69a'}" stroke-width="1.5"/><text y="3.5" text-anchor="middle" font-size="9.8" font-weight="bold" font-family="Consolas,monospace" fill="${sel?'#29251a':'#e5e9dd'}">C${i+1}</text></g>`;}
    return `<svg role="group" aria-label="俯视摆位与机位选择" viewBox="0 0 420 300">${base}</svg>`;
  }
  return {presets,pose,monitor,plan};
})();
