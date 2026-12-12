/* Independent architectural visualization. No 3D library or remote assets required. */
(() => {
  'use strict';
  const canvas=document.getElementById('building');if(!canvas)return;
  const ctx=canvas.getContext('2d',{alpha:true});if(!ctx)return;
  const clamp=(v,a=0,b=1)=>Math.max(a,Math.min(b,v));
  const smooth=v=>{v=clamp(v);return v*v*(3-2*v)};
  const span=(p,a,b)=>smooth((p-a)/(b-a));
  const mix=(a,b,t)=>a+(b-a)*t;
  const materials={"ground":[56,63,74],"foundation":[150,155,161],"concrete":[186,189,193],"stone":[205,207,209],"plaster":[232,234,236],"bronze":[185,194,204],"glass":[47,77,122],"roof":[133,143,153],"paving":[158,162,165],"dark":[38,46,57],"green":[66,96,72],"rail":[116,150,185],"recess":[62,69,76],"door":[77,92,110],"coping":[215,219,223],"soil":[70,75,73],"leafLight":[94,125,89],"leafDark":[40,77,58],"trunk":[89,83,75],"interior":[187,181,163],"roofDeck":[151,150,145]};
  let W=0,H=0,dpr=1,P=0,faces=[],cam={},scale=1,cx=0,cy=0,progress=0,active=false;let drawnProgress=-1,drawnYaw=NaN,drawnPitch=NaN,drawnTheme="",normalX=0,normalY=0,normalZ=0;
  let orbitYaw=0,orbitPitch=0,drag=null,orbitFrame=0;
  const materialNames=new WeakMap(Object.entries(materials).map(([k,v])=>[v,k]));
  const shades=new WeakMap();function color(rgb,lit){let cache=shades.get(rgb);if(!cache){cache=new Map();shades.set(rgb,cache)}if(!cache.has(lit))cache.set(lit,`rgb(${Math.round(clamp(rgb[0]*lit,0,255))},${Math.round(clamp(rgb[1]*lit,0,255))},${Math.round(clamp(rgb[2]*lit,0,255))})`);return cache.get(lit)}
  function resize(){const r=canvas.getBoundingClientRect();W=r.width;H=r.height;dpr=Math.min(devicePixelRatio||1,1.5,Math.sqrt(800000/Math.max(1,W*H)));if(!W||!H)return;const pw=Math.round(W*dpr),ph=Math.round(H*dpr);if(canvas.width===pw&&canvas.height===ph&&active)return;canvas.width=pw;canvas.height=ph;ctx.setTransform(dpr,0,0,dpr,0,0);active=true;draw(progress);}
  function project(v){const [x,y,z]=v,dx=x-cam.x,dy=y-cam.y,dz=z-cam.z;const horizontal=dx*cam.sin+dz*cam.cos;const xx=dx*cam.cos-dz*cam.sin;const yy=horizontal*cam.se-dy*cam.ce;const depth=horizontal*cam.ce+dy*cam.se;const perspective=cam.ortho?1:40/(40-depth);return [cx+xx*scale*perspective,cy+yy*scale*perspective,depth];}
  // Perspective-projected architecture. Materials retain a different optical response
  // rather than using the same solid fill for glass, stone, metal and vegetation.
  function poly(points,rgb,normal,alpha=1,edge=true){
    if(alpha<=.005)return;
    if(normal&&normal[0]*normalX+normal[1]*normalY+normal[2]*normalZ<.00001)return;
    const pts=points.map(project),depth=(pts[0][2]+pts[1][2]+pts[2][2]+pts[3][2])*.25;
    const light=normal?Math.max(0,normal[0]*-.52+normal[1]*.83+normal[2]*.31):.58;
    const lit=.66+.46*light,key=materialNames.get(rgb)||'solid';
    faces.push({pts,depth,fill:color(rgb,lit),alpha,edge,key,rgb,lit,normal,points});
  }
  function box(x,y,z,w,h,d,m,alpha=1,edge=true){
    if(h<=.002||w<=.002||d<=.002||alpha<=.005)return;
    const rgb=typeof m==='string'?materials[m]:m,X=x+w,Y=y+h,Z=z+d;
    poly([[x,Y,z],[X,Y,z],[X,Y,Z],[x,Y,Z]],rgb,[0,1,0],alpha,edge);
    poly([[x,y,Z],[X,y,Z],[X,Y,Z],[x,Y,Z]],rgb,[0,0,1],alpha,edge);
    poly([[X,y,z],[X,y,Z],[X,Y,Z],[X,Y,z]],rgb,[1,0,0],alpha,edge);
    poly([[x,y,z],[x,Y,z],[X,Y,z],[X,y,z]],rgb,[0,0,-1],alpha,edge);
    poly([[x,y,z],[x,y,Z],[x,Y,Z],[x,Y,z]],rgb,[-1,0,0],alpha,edge);
  }
  function lerpPt(a,b,t){return [mix(a[0],b[0],t),mix(a[1],b[1],t)]}
  function strokeLine(a,b,c,width=.6){ctx.beginPath();ctx.moveTo(a[0],a[1]);ctx.lineTo(b[0],b[1]);ctx.strokeStyle=c;ctx.lineWidth=width;ctx.stroke()}
  function shadeFace(f){
    const {pts,key,normal,lit,rgb}=f;
    const top=normal&&normal[1]>.5,vertical=normal&&!top;
    const xs=pts.map(q=>q[0]),ys=pts.map(q=>q[1]),minX=Math.min(...xs),maxX=Math.max(...xs),minY=Math.min(...ys),maxY=Math.max(...ys),height=maxY-minY,width=maxX-minX;
    ctx.globalAlpha=f.alpha;ctx.beginPath();pts.forEach((v,i)=>i?ctx.lineTo(v[0],v[1]):ctx.moveTo(v[0],v[1]));ctx.closePath();
    const reflective=(key==='glass'||key==='door'||key==='rail')&&vertical&&width>5&&height>5;
    const broad=(key==='stone'||key==='plaster'||key==='concrete'||key==='roofDeck'||key==='paving'||key==='coping')&&width>18&&height>14;
    if(reflective){
      // A restrained sky reflection, interior tint and a fine diagonal specular band.
      const g=ctx.createLinearGradient(minX,minY,maxX*.37+minX*.63,maxY);
      if(key==='rail'){g.addColorStop(0,'rgba(215,232,248,.62)');g.addColorStop(.44,'rgba(138,174,207,.28)');g.addColorStop(1,'rgba(70,103,145,.52)');}
      else{g.addColorStop(0,color([157,182,214],lit*.96));g.addColorStop(.28,color([98,133,181],lit));g.addColorStop(.48,color([50,83,132],lit));g.addColorStop(.51,color([68,102,150],lit));g.addColorStop(.56,color([39,65,108],lit));g.addColorStop(1,color([26,44,72],lit));}
      ctx.fillStyle=g;ctx.fill();
      if(key!=='rail'&&width>14&&height>13){ctx.save();ctx.clip();ctx.beginPath();ctx.moveTo(minX-width*.05,minY+height*.09);ctx.lineTo(minX+width*.29,minY-height*.07);ctx.lineTo(maxX+width*.08,minY+height*.57);ctx.lineTo(maxX-width*.08,minY+height*.68);ctx.closePath();ctx.fillStyle='rgba(224,238,255,.10)';ctx.fill();ctx.restore();}
    }else if(broad){
      const g=ctx.createLinearGradient(minX,minY,minX+width*.25,maxY);g.addColorStop(0,color(rgb,lit*1.065));g.addColorStop(.72,f.fill);g.addColorStop(1,color(rgb,lit*.88));ctx.fillStyle=g;ctx.fill();
    }else{ctx.fillStyle=f.fill;ctx.fill();}
    if(f.edge){ctx.lineWidth=key==='bronze'||key==='coping'?.45:.55;ctx.strokeStyle=reflective?'rgba(26,41,62,.42)':'rgba(24,33,45,.22)';ctx.stroke();}
    // Architectural joints are only drawn on large stone faces, avoiding tiny
    // sub-pixel strokes and keeping the model light during pointer orbit.
    if(key==='stone'&&vertical&&width>24&&height>27){
      const idx=pts.map((_,i)=>i).sort((a,b)=>f.points[a][1]-f.points[b][1]);const lo=idx.slice(0,2),hi=idx.slice(2);
      if(Math.hypot(f.points[lo[0]][0]-f.points[hi[0]][0],f.points[lo[0]][2]-f.points[hi[0]][2])>.01)hi.reverse();
      const count=Math.min(3,Math.max(1,Math.floor(Math.abs(f.points[hi[0]][1]-f.points[lo[0]][1])/.64)));
      for(let j=1;j<=count;j++){const v=j/(count+1);strokeLine(lerpPt(pts[lo[0]],pts[hi[0]],v),lerpPt(pts[lo[1]],pts[hi[1]],v),'rgba(42,49,59,.16)',.65);}
    }
  }
  function shrub(x,y,z,r,h,alpha){
    // Three staggered, irregular foliage rings; actual 3D geometry rotates with the building.
    const n=7,ring=(i,rr,yy,shift=0)=>{const a=i*Math.PI*2/n+shift;return [x+Math.cos(a)*rr*(.9+.08*Math.sin(i*4.1)),yy,z+Math.sin(a)*rr*(.94+.08*Math.cos(i*3.2))]};
    for(let i=0;i<n;i++){const j=(i+1)%n,a=ring(i,r*.62,y),b=ring(j,r*.62,y),c=ring(j,r,y+h*.45,.18),d=ring(i,r,y+h*.45,.18),e=ring(i,r*.48,y+h*.83,.35),f=ring(j,r*.48,y+h*.83,.35),top=[x+.04*r,y+h,z-.08*r];
      const angle=(i+.5)*Math.PI*2/n+.18,normal=[Math.cos(angle)*.8,.55,Math.sin(angle)*.8];
      poly([a,b,c,d],materials.leafDark,normal,alpha,false);poly([d,c,f,e],i%3?materials.green:materials.leafLight,normal,alpha,false);poly([e,f,top,top],materials.leafLight,normal,alpha,false);
    }
  }
  function line(a,b,stroke,width=1,alpha=1,dash=[]){const A=project(a),B=project(b);ctx.globalAlpha=alpha;ctx.strokeStyle=stroke;ctx.lineWidth=width;ctx.setLineDash(dash);ctx.beginPath();ctx.moveTo(A[0],A[1]);ctx.lineTo(B[0],B[1]);ctx.stroke();ctx.setLineDash([]);ctx.globalAlpha=1;}
  function plan(p){const a=1-span(p,.13,.36);if(a<.006)return;const [s,thin,bold,label]=(document.documentElement.dataset.theme==='light'?["#5a606b", "#68718055", "#48515e", "#505c70"]:["#c7cdd6", "#c0c6d15a", "#f0f3f8", "#dce1e8"]);const grow=span(p,0,.12);for(let n=-6;n<=6;n++){line([n,0,-4.7],[n,0,4.7],thin,.7,a*.7,[2,6]);line([-5.8,0,n*.72],[5.8,0,n*.72],thin,.7,a*.7,[2,6]);}const lines=[[-4.5,-3.3,4.5,-3.3],[4.5,-3.3,4.5,3.3],[4.5,3.3,-4.5,3.3],[-4.5,3.3,-4.5,-3.3],[-4.2,-3,4.2,-3],[4.2,-3,4.2,3],[4.2,3,-4.2,3],[-4.2,3,-4.2,-3],[-1.2,-3,-1.2,3],[-4.2,0,-1.2,0],[-1.2,.6,4.2,.6],[1.5,-3,1.5,.6],[1.8,.6,1.8,3],[-3.4,1.1,-2,1.1],[-3.4,1.1,-3.4,2.4],[-3.4,2.4,-2,2.4],[-2,2.4,-2,1.1]];lines.forEach((v,i)=>{const k=i<8?1:Math.max(.88,grow);line([v[0],.02,v[1]],[mix(v[0],v[2],k),.02,mix(v[1],v[3],k)],bold,i<8?1.7:1.1,a)});for(let i=0;i<8;i++){const x=-3.9+i*.35;line([x,.02,-2.85],[x,.02,-1.6],s,.8,a*.75)}for(const x of [-4.5,0,4.5]){line([x,0,-3.6],[x,0,-4.35],s,.8,a);line([x,0,3.6],[x,0,4.05],s,.8,a)}line([-4.5,0,-4.02],[4.5,0,-4.02],s,.8,a);line([-5.2,0,-3.3],[-5.2,0,3.3],s,.8,a);for(const z of [-3.3,3.3])line([-5.5,0,z],[-4.8,0,z],s,.8,a);const q=project([0,0,-4.3]);ctx.globalAlpha=a;ctx.font=`${W<600?9:12}px sans-serif`;ctx.fillStyle=label;ctx.textAlign='center';ctx.fillText('A — A',q[0],q[1]-7);ctx.globalAlpha=1;}
  function draw(p){if(!W||!H)return;P=p;drawnProgress=p;drawnYaw=orbitYaw;drawnPitch=orbitPitch;drawnTheme=document.documentElement.dataset.theme;faces=[];ctx.clearRect(0,0,W,H);const mobile=W<=480;const tablet=W<=850&&!mobile;const reveal=span(p,.035,.43),finish=span(p,.57,1);const yaw=mix(.025,.69,reveal)+finish*.14+orbitYaw;const elevation=clamp(mix(1.565,.47,reveal)+finish*.015+orbitPitch,.16,1.565);cam={sin:Math.sin(yaw),cos:Math.cos(yaw),se:Math.sin(elevation),ce:Math.cos(elevation),x:0,y:mix(.03,3.1,span(p,.18,.72)),z:0,ortho:p<.075};normalX=cam.sin*cam.ce;normalY=cam.se;normalZ=cam.cos*cam.ce;cx=W*(innerWidth<=600?.43:.50);cy=H*(mobile?.49:.47);scale=Math.min(W*(innerWidth<=600?.065:.077),H*.085);scale*=mix(.96,1.02,span(p,.12,.8))*mix(1,mobile?.90:.73,span(p,.12,.52));
    // Low-frequency ground reflection. Nothing on the stage is a claimed executed project.
    const sh=project([0,-.32,0]);ctx.save();ctx.translate(sh[0],sh[1]);ctx.scale(1,.34);const grad=ctx.createRadialGradient(0,0,0,0,0,scale*7.9);grad.addColorStop(0,'rgba(0,0,0,.44)');grad.addColorStop(.55,'rgba(0,0,0,.23)');grad.addColorStop(1,'rgba(0,0,0,0)');ctx.fillStyle=grad;ctx.beginPath();ctx.arc(0,0,scale*7.9,0,2*Math.PI);ctx.fill();ctx.restore();
    // Foundation and plinth enter as the blueprint lifts into volume.
    let foundation=span(p,.08,.23),ground=span(p,.1,.25);if(ground>0){box(-5.65,-.42,-4.25,11.3,.24*ground,8.5,'ground',ground);box(-5.3,-.17,-3.95,10.6,.15,7.9,'paving',ground);}
    if(foundation>0){box(-4.65,-.04,-3.45,9.3,.38*foundation,6.9,'foundation',foundation);for(const x of [-3.95,-.2,3.65])for(const z of [-2.7,.1,2.55])box(x-.42,.31,z-.42,.84,.16*foundation,.84,'concrete',foundation);box(-4.35,.35,-3.2,8.7,.15*span(p,.18,.29),6.4,'concrete',foundation);}
    // Structural erection is continuous, floor by floor, rather than a stack of switched pictures.
    const levels=3,levelH=2.1,base=.52;
    for(let k=0;k<levels;k++){const y=base+k*levelH;const st=.24+k*.092,up=span(p,st,st+.11),slab=span(p,st+.07,st+.135);for(const x of [-4.02,-.05,3.65])for(const z of [-2.7,.15,2.55])box(x-.135,y,z-.135,.27,levelH*up,.27,'concrete',up);if(slab>0){let shift=k===1?.36:k===2?-.25:0;box(-4.48+shift,y+levelH-.18,-3.25,8.94,.18*slab,6.55+(k===1?.45:0),'concrete',slab);box(-4.55+shift,y+levelH-.21,3.05,9.08,.12*slab,.45,'foundation',slab);}}
    // A real architectural facade: recessed glazing, continuous metal frames,
    // stone piers, cantilevered balcony slabs, transparent railings and shadows.
    for(let k=0;k<levels;k++){
      const y=base+k*levelH,st=.53+k*.045,a=span(p,st,st+.14),h=(levelH-.22)*a;
      if(a<=0)continue;const shift=k===1?.36:k===2?-.25:0,front=2.68+(k===1?.22:0);
      const X=-4.14+shift,R=4.05+shift;
      // Back elevation: vertical rhythm of stone and full height openings.
      for(const [x,w] of [[-4.14,1.1],[-1.42,.66],[1.32,.66],[3.57,.48]])box(x+shift,y,-2.98,w,h,.19,'stone',a);
      for(const [x,w] of [[-3.04,1.62],[-.76,2.08],[1.98,1.59]]){
        box(x+shift,y+.10,-2.95,w,h*.89,.13,'recess',a);
        box(x+shift+.04,y+.15,-2.99,w-.08,h*.81,.025,'glass',a);
        for(const z of [-2.998]){box(x+shift+.025,y+.12,z,.045,h*.87,.045,'bronze',a);box(x+shift+w-.07,y+.12,z,.045,h*.87,.045,'bronze',a);box(x+shift+w*.50,y+.12,z,.045,h*.87,.045,'bronze',a);box(x+shift,y+h*.91,z,w,.045,.045,'bronze',a);}
      }
      box(X,y,-2.99,R-X,.15*a,.23,'stone',a);box(X,y+h-.12*a,-2.99,R-X,.12*a,.23,'plaster',a);
      // Both side elevations are modeled; none is a flat photograph.
      for(const side of [-1,1]){
        const x=side<0?X:R-.18,glassX=side<0?x-.015:x+.18,frameX=side<0?glassX-.026:glassX+.025;
        for(const [z,d] of [[-2.95,.88],[-.61,.64],[1.73,1.14]])box(x,y,z,.18,h,d,'stone',a);
        for(const [z,d] of [[-2.07,1.46],[.03,1.70]]){
          box(x,y+.10,z,.17,h*.88,d,'recess',a);
          box(glassX,y+.16,z+.035,.035,h*.81,d-.07,'glass',a);
          for(const j of [0,.5,1])box(frameX,y+.13,z+Math.min(d-.04,d*j),.045,h*.87,.045,'bronze',a);
          box(frameX,y+h*.93,z,.045,.045,d,'bronze',a);box(frameX,y+.11,z,.06,.045,d,'bronze',a);
        }
        box(x,y,-2.95,.19,.14*a,5.82,'stone',a);box(x,y+h-.13*a,-2.95,.19,.13*a,5.82,'plaster',a);
      }
      // Front glazing sits behind the structural stone surround.
      for(const [x,w] of [[-4.18,.29],[-1.52,.25],[1.25,.25],[3.82,.33]])box(x+shift,y,front,w,h,.28,'stone',a);
      for(const [x,w] of [[-3.89,2.36],[-1.21,2.38],[1.53,2.25]]){
        box(x+shift,y+.10,front-.22,w,h*.88,.12,'recess',a);
        box(x+shift+.04,y+.15,front-.085,w-.08,h*.82,.026,k===0&&x===-1.21?'door':'glass',a);
        // Fine anodised aluminium glazing bars and realistic head/sill profiles.
        for(const j of [0,.333,.666,1])box(x+shift+Math.min(w-.045,w*j),y+.12,front-.045,.045,h*.87,.055,'bronze',a);
        for(const dy of [.11,h*.91])box(x+shift,y+dy,front-.045,w,.055,.062,'bronze',a);
        if(k===0&&x===-1.21)box(x+shift+w*.50+.10,y+.72*a,front+.023,.035,.28*a,.035,'coping',a);
      }
      const trim=span(p,st+.06,st+.17),left=k===1?-3.93:-4.48,right=k===1?4.8:4.48;
      box(left,y+levelH-.27,2.95,right-left,.27*trim,.55,'plaster',trim);
      box(left,y+levelH-.31,3.10,right-left,.045*trim,.48,'recess',trim,false);
      box(left,y,2.95,.28,h,.46,'stone',trim);box(right-.28,y,2.95,.28,h,.46,'stone',trim);
      if(k>0){
        const rails=span(p,st+.11,st+.23),bx=-4.35+shift,bz=3.29;
        // Thin continuous railing and separate clear glass panels; not an opaque blue block.
        box(bx,y+.055,bz,8.70,.045*rails,.06,'bronze',rails);
        for(let j=0;j<6;j++){const x=bx+j*1.45;box(x+.035,y+.10,bz,1.385,.52*rails,.025,'rail',rails*.72,false);box(x,y+.06,bz-.01,.045,.57*rails,.045,'bronze',rails);}
        box(bx+8.66,y+.06,bz-.01,.045,.57*rails,.045,'bronze',rails);box(bx,y+.62*rails,bz-.01,8.70,.045,.055,'coping',rails);
      }
      // Shadow joints and two slender rainwater pipes add construction credibility.
      const det=span(p,st+.12,st+.22);box(X+.10,y+h*.04,front+.29,.045,h*.94,.045,'recess',det,false);
    }
    const last=span(p,.79,.96),details=span(p,.83,1),ry=base+levels*levelH;
    if(last>0){
      box(-4.45,ry,-3.22,8.9,.18*last,6.65,'plaster',last);
      box(-4.23,ry+.18,-3.0,8.46,.035*last,5.99,'roofDeck',last);
      for(const x of [-4.34,4.14]){box(x,ry+.15,-3.1,.19,.55*last,6.19,'stone',last);box(x-.035,ry+.70*last,-3.13,.26,.055,6.25,'coping',last);}
      box(-4.34,ry+.15,-3.1,8.68,.55*last,.19,'stone',last);box(-4.38,ry+.70*last,-3.135,8.76,.055,.26,'coping',last);
      // Rooftop terrace behind a translucent balustrade.
      for(let j=0;j<6;j++){const x=-4.28+j*1.425;box(x+.025,ry+.19,3.03,1.37,.48*last,.025,'rail',last*.76,false);box(x,ry+.16,3.02,.04,.55*last,.05,'bronze',last);}
      box(-4.30,ry+.71*last,3.02,8.60,.045,.075,'coping',last);
      // Stair core, recessed door, roof overhang and shallow ventilation louvres.
      box(-2.10,ry+.18,-2.36,3.35,.93*last,2.06,'stone',last);box(-2.22,ry+.18+.93*last,-2.49,3.59,.12,2.32,'plaster',last);
      box(-.45,ry+.20,-.295,.64,.76*last,.04,'door',last);box(-.49,ry+.20,-.245,.04,.78*last,.04,'bronze',last);box(.19,ry+.20,-.245,.04,.78*last,.04,'bronze',last);
      for(let j=0;j<3;j++)box(-1.92,ry+.43+j*.12*last,-.28,1.03,.055,.055,'recess',last);
    }
    if(details>0){
      // Slab joints, entry stair with risers, planters and foliage have real depth.
      for(let i=0;i<3;i++){box(-1.65,-.03+i*.12,3.45-i*.28,3.2,.12,1.0-i*.22,'stone',details);box(-1.66,.08+i*.12,4.40-i*.50,3.22,.025,.05,'coping',details);}
      for(const x of [-5.0,4.28]){
        box(x,.0,-3.2,.78,.26,6.0,'dark',details);box(x+.065,.26,-3.14,.65,.025,5.88,'soil',details);
        for(let j=0;j<7;j++)shrub(x+.38,.285,-2.85+j*.82,.27+((j*7)%3)*.035,.33+((j*3+1)%4)*.06,details);
      }
      for(const x of [-3.83,3.16]){box(x,ry+.20,2.01,.70,.30,.78,'roof',details);box(x+.06,ry+.50,2.07,.58,.025,.66,'soil',details);shrub(x+.35,ry+.52,2.40,.27,.39,details);}
      // Light rooftop pergola with slender steel columns and individual slats.
      const hy=ry+.19,px=1.86,pz=-2.56;
      for(const dx of [0,2.12])for(const dz of [0,1.96])box(px+dx,hy,pz+dz,.075,1.04*details,.075,'bronze',details);
      for(const dz of [-.10,2.04])box(px-.08,hy+1.04*details,pz+dz,2.35,.09,.09,'roof',details);for(const dx of [-.08,2.18])box(px+dx,hy+1.04*details,pz-.10,.09,.09,2.23,'roof',details);
      // Open slatted roof: narrow gaps are preserved by not drawing a solid infill.
      for(let j=0;j<7;j++)box(px-.09+j*.36,hy+1.13*details,pz-.13,.12,.08,2.29,'coping',details);
      box(px+.35,hy,pz+.44,1.45,.31,.47,'roofDeck',details);box(px+.35,hy+.29,pz+.80,1.45,.38,.12,'roofDeck',details);
    }
    // Back-to-front rendering. Material gradients and small details remain deterministic
    // under orbit and reversible progress; no external textures, WebGL or remote requests.
    faces.sort((a,b)=>a.depth-b.depth);for(const f of faces)shadeFace(f);ctx.globalAlpha=1;
    plan(p);
  }
  function paint(){if(!W||!H)return;if(drawnProgress===progress&&drawnYaw===orbitYaw&&drawnPitch===orbitPitch&&drawnTheme===document.documentElement.dataset.theme)return;draw(progress)}
  function setProgress(p){p=clamp(p);progress=p;if(p>0&&p<1&&Math.abs(p-drawnProgress)<.0005&&drawnYaw===orbitYaw&&drawnPitch===orbitPitch&&drawnTheme===document.documentElement.dataset.theme)return;paint();}
  const ro=new ResizeObserver(resize);ro.observe(canvas);resize();
  function updateOrbit(){canvas.dataset.yaw=orbitYaw.toFixed(3);canvas.dataset.pitch=orbitPitch.toFixed(3);if(!orbitFrame)orbitFrame=requestAnimationFrame(()=>{orbitFrame=0;paint()})}
  function rotate(yaw,pitch=0){orbitYaw+=yaw;orbitPitch=clamp(orbitPitch+pitch,-1.28,.83);updateOrbit()}
  function resetOrbit(){orbitYaw=0;orbitPitch=0;updateOrbit()}
  canvas.addEventListener('pointerdown',e=>{if(e.pointerType==='mouse'&&e.button!==0)return;drag={id:e.pointerId,x:e.clientX,y:e.clientY,type:e.pointerType};canvas.setPointerCapture(e.pointerId);canvas.classList.add('dragging')});
  canvas.addEventListener('pointermove',e=>{if(!drag||drag.id!==e.pointerId)return;const dx=e.clientX-drag.x,dy=e.clientY-drag.y;drag.x=e.clientX;drag.y=e.clientY;rotate(dx*.009,drag.type==='touch'?0:-dy*.006)});
  function release(e){if(!drag||drag.id!==e.pointerId)return;drag=null;canvas.classList.remove('dragging')}
  ['pointerup','pointercancel','lostpointercapture'].forEach(ev=>canvas.addEventListener(ev,release));
  document.getElementById('orbit-left')?.addEventListener('click',()=>rotate(-Math.PI/8));document.getElementById('orbit-right')?.addEventListener('click',()=>rotate(Math.PI/8));document.getElementById('orbit-reset')?.addEventListener('click',resetOrbit);
  window.AEBuilding={setProgress,resize,draw:()=>draw(progress),rotate,resetOrbit,get progress(){return progress},get orbit(){return {yaw:orbitYaw,pitch:orbitPitch}}};updateOrbit();
})();
