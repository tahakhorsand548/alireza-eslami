/* Lumina: native compositor scrolling; one demand-driven frame queue. */
(() => {
  'use strict';
  const pending=new Set();let raf=0;
  function flush(now){raf=0;const jobs=[...pending];pending.clear();for(const job of jobs)job(now);if(pending.size&&!raf)raf=requestAnimationFrame(flush)}
  function request(job){pending.add(job);if(!raf)raf=requestAnimationFrame(flush);return 1}
  // Wheel, trackpad, scrollbar, touch and keyboard belong to the browser. No wheel listener.
  window.AEFrame={request};
  const hero=document.querySelector('.hero-stage');
  if(hero&&'IntersectionObserver'in window)new IntersectionObserver(([entry])=>hero.classList.toggle('motion-offscreen',!entry.isIntersecting),{rootMargin:'100px'}).observe(hero);
})();

/* Tiny luminous packets on the original architectural paths. GPU-friendly transform animation. */
(() => {
 const bg=document.querySelector('.hero-background'),svg=bg?.querySelector(':scope > svg');if(!svg||!Element.prototype.animate)return;
 const reduced=matchMedia('(prefers-reduced-motion: reduce)'),paths=[...svg.querySelectorAll('.hero-sparks .spark-core')];
 const hero=bg.closest('.hero-stage'),packets=[];let anims=[],visible=true,lastSize='',raf=0;
 function pause(){for(const a of anims)visible&&!document.hidden?a.play():a.pause()}
 function build(){
  raf=0;const w=svg.clientWidth,h=svg.clientHeight,phone=innerWidth<=600,key=[w,h,phone,reduced.matches].join('|');if(lastSize===key)return;lastSize=key;
  anims.forEach(a=>a.cancel());anims=[];packets.splice(0).forEach(n=>n.remove());bg.classList.remove('compositor-sparks');
  if(reduced.matches||!w||!h||!paths.length)return;
  const vb=svg.viewBox.baseVal,s= Math.max(w/vb.width,h/vb.height),sx=phone?w/vb.width:s,sy=phone?h/vb.height:s,ox=(w-vb.width*sx)/2,oy=(h-vb.height*sy)/2;
  function point(path,d){const p=path.getPointAtLength(d);return [(p.x-vb.x)*sx+ox,(p.y-vb.y)*sy+oy]}
  paths.forEach((path,i)=>{
   const el=document.createElement('span');el.className='compositor-spark';el.setAttribute('aria-hidden','true');bg.append(el);packets.push(el);
   const total=path.getTotalLength(),keys=[],steps=110;
   for(let j=0;j<=steps;j++){const f=j/steps,d=total*f,a=point(path,d),b=point(path,Math.min(total,d+1)),c=point(path,Math.max(0,d-1));const angle=Math.atan2(b[1]-c[1],b[0]-c[0])*180/Math.PI;
    keys.push({offset:f,transform:`translate3d(${a[0]}px,${a[1]}px,0) rotate(${angle}deg) translate(-50%,-50%)`,opacity:Math.min(1,f*28,(1-f)*28)});
   }
   const animation=el.animate(keys,{duration:19000,delay:-i*4750,iterations:Infinity,easing:'linear'});anims.push(animation);
  });
  bg.classList.add('compositor-sparks');pause();
 }
 function schedule(){if(!raf)raf=requestAnimationFrame(build)}
 if('ResizeObserver'in window)new ResizeObserver(schedule).observe(svg);
 if('IntersectionObserver'in window)new IntersectionObserver(([entry])=>{visible=entry.isIntersecting;pause()},{rootMargin:'60px'}).observe(hero);
 window.addEventListener('resize',schedule,{passive:true});reduced.addEventListener('change',schedule);document.addEventListener('visibilitychange',pause);schedule();
})();
/* Native smooth wheel requests for coarse wheels; the browser owns interpolation. */
(() => {
 const reduced=matchMedia('(prefers-reduced-motion: reduce)'),fine=matchMedia('(hover:hover) and (pointer:fine)');
 let destination=null,lastEvent=0,sign=0;
 function reset(){destination=null;lastEvent=0;sign=0}
 function nested(e,dy){for(const node of e.composedPath()){
  if(!(node instanceof HTMLElement)||node===document.body||node===document.documentElement)continue;
  if(node.matches('textarea,select,input,[contenteditable=true]'))return true;
  if(node.scrollHeight>node.clientHeight+2&&/auto|scroll/.test(getComputedStyle(node).overflowY)){
   if(dy<0&&node.scrollTop>0||dy>0&&node.scrollTop+node.clientHeight<node.scrollHeight-1)return true;
  }
 }return false}
 window.addEventListener('wheel',e=>{
  if(reduced.matches||!fine.matches||!e.cancelable||e.defaultPrevented||e.ctrlKey||e.metaKey||e.shiftKey||!e.deltaY||Math.abs(e.deltaX)>Math.abs(e.deltaY)*.45){reset();return}
  // Native trackpad momentum is already fluid; do not smooth it a second time.
  if(e.deltaMode===0&&(Math.abs(e.deltaY)<45||Math.abs(e.deltaY%1)>.001)){reset();return}
  const dy=e.deltaY*(e.deltaMode===1?18:e.deltaMode===2?innerHeight:1),now=performance.now(),dir=Math.sign(dy);
  if(nested(e,dy)){reset();return}
  e.preventDefault();
  if(destination===null||now-lastEvent>650||Math.abs(scrollY-destination)<2||dir!==sign)destination=scrollY;
  destination=Math.max(0,Math.min(document.documentElement.scrollHeight-innerHeight,destination+Math.max(-innerHeight*.9,Math.min(innerHeight*.9,dy))));
  lastEvent=now;sign=dir;
  // Unlike the old loop, only one scroll request per wheel event. Compositor-controlled timing.
  scrollTo({top:destination,behavior:'smooth'});
 },{passive:false});
 for(const ev of ['pointerdown','touchstart','keydown','hashchange','pagehide'])window.addEventListener(ev,reset,{passive:true});
 reduced.addEventListener('change',()=>{reset();if(reduced.matches)scrollTo({top:scrollY,behavior:'instant'})});
})();
