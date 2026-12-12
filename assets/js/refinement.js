/* Lumina 2. Native, reversible scroll choreography. One owner per property. */
(() => {
'use strict';
const $=(s,r=document)=>r.querySelector(s), $$=(s,r=document)=>Array.from(r.querySelectorAll(s));
const queue=window.AEFrame?.request||requestAnimationFrame;
const root=document.documentElement,reduce=matchMedia('(prefers-reduced-motion: reduce)');
const clamp=(v,a=0,b=1)=>Math.max(a,Math.min(b,v)),smooth=v=>{v=clamp(v);return v*v*(3-2*v)},out=v=>1-Math.pow(1-clamp(v),3),mix=(a,b,t)=>a+(b-a)*t;
const flight=$('.portrait-flight'),plane=$('.flight-plane'),source=$('.portrait-reveal'),dest=$('.photo-window'),hero=$('.hero-track'),heroStage=$('.hero-stage'),heroPhoto=$('.portrait-reveal img'),destPhoto=$('.photo-window img'),front=$('.flight-source'),back=$('.flight-destination');
const statement=$('.statement'),words=$$('span',statement),copy=$('.editorial-copy'),paragraphs=$$('.editorial-body p'),copyLink=$('.editorial-copy>.text-action');
const disciplines=$$('.discipline'),strip=$('.principle-strip'),folio=$('#folio'),leaves=$$('.folio-leaf'),services=$$('.service-list .service'),collab=$('.collab-layout'),brief=$('.brief-panel');
const regular=[['.about-heading',50,1],['.work-intro',45,1],['.archive-heading',42,-1],['.archive-foot',20,1],['.collab-intro',40,1],['.contact-main',45,1],['.contact-links',45,-1],['.social-links',18,1],['.footer',20,1]].flatMap(([sel,dist,side])=>$$(sel).map(el=>({el,dist,side})));
const layers=[...regular.map(x=>x.el),...paragraphs,copyLink];layers.forEach(el=>el.classList.add('scroll-layer'));root.classList.add('motion-ready');
const css=(el,vars)=>{for(const [k,v] of Object.entries(vars)){const value=String(v);if(el.style.getPropertyValue(k)!==value)el.style.setProperty(k,value)}};
const data=(el,k,v)=>{v=String(v);if(el.dataset[k]!==v)el.dataset[k]=v};
// Use offset geometry for reveals; reading transformed bounds creates feedback/jitter.
let tops=new Map(),layout=null,phases=new Map();
function changed(k,p){const old=phases.get(k);if(old===p)return false;phases.set(k,p);return true}
function invalidate(){tops.clear();layout=null;phases.clear();schedule()}
function docTop(el){if(tops.has(el))return tops.get(el);let y=0;for(let p=el;p;p=p.offsetParent)y+=p.offsetTop;tops.set(el,y);return y}
let scrollLimit=Infinity;
function viewportP(el,vh,sy,start=.93,end=.33){
 // A reveal must finish inside the available scroll range. Near the end, shift
 // its start just enough to keep the original duration, without adding blank space.
 const top=docTop(el),duration=vh*(start-end),finish=Math.min(top-vh*end,scrollLimit),begin=finish-duration;
 return sy>=scrollLimit-1?1:clamp((sy-begin)/Math.max(1,duration));
}
function reveal(el,p,x=0,y=0,mask=true){p=smooth(p);if(!changed(el,p))return;css(el,{'--motion-x':`${(1-p)*x}px`,'--motion-y':`${(1-p)*y}px`,'--motion-opacity':p,'--motion-clip':mask&&p<.999?`inset(0 0 ${((1-p)*45).toFixed(2)}% 0)`:'none'});data(el,'reveal',p.toFixed(3))}
// A mobile shared element takes the outer lane, then settles into the actual receiving frame.
// The lane is measured from the readable copy. The source remains the same image until arrival.
const heroCopy=$('.hero-text'),aboutHeading=$('.about-heading h2'),heroShell=$('.hero-shell');
const titleRange=document.createRange();titleRange.selectNodeContents(aboutHeading);
function mobileGeometry(a,b,sy,start,land,t,geometry){
 const {shell,c,title}=geometry,rtl=root.dir==='rtl';
 const room=rtl?c.left-shell.left:shell.right-c.right,headRoom=rtl?title.left-shell.left:shell.right-title.right;
 const laneW=Math.max(36,Math.min(room-10,Math.max(36,headRoom-9),innerWidth*.19));
 const laneX=rtl?shell.left+3:shell.right-laneW-3;
 const narrow=out(clamp(t/.29)),expand=smooth(clamp((t-.80)/.20));
 const w=mix(mix(a.width,laneW,narrow),b.width,expand),h=mix(mix(a.height,laneW*1.35,narrow),b.height,expand);
 const x=mix(mix(a.left,laneX,narrow),b.left,expand);
 // The document-space path advances faster than the viewport, so it travels down, rather than disappearing upward.
 const sourceDocY=sy+a.top,destDocY=sy+b.top;
 let y=mix(sourceDocY,destDocY,clamp(t/.80))-sy;
 // While the first face is still wider than the lane, keep its bottom above the name and role.
 if(t<.29){const ceiling=c.top-h-5;y=mix(Math.min(y,ceiling),y,smooth(clamp((t-.20)/.09)));}
 return {x,y,w,h};
}
function stopFlight(){if(!flight.classList.contains('active'))return;flight.classList.remove('active');root.classList.remove('flight-running','mobile-flight-docked');dest.style.removeProperty('--destination-behind');flight.removeAttribute('data-progress');plane.style.transform='none';}
function reset(){root.classList.remove('page-end');phases.clear();stopFlight();heroPhoto.style.removeProperty('--mobile-photo-shift');root.classList.remove('flight-awaiting');root.classList.remove('motion-ready');for(const el of [...layers,...words,statement,...disciplines,...leaves,...services,brief]){for(const key of Array.from(el.style))if(key.startsWith('--motion-')||key.startsWith('--word-')||key.startsWith('--statement-')||key.startsWith('--discipline-')||key.startsWith('--deck-')||key.startsWith('--diagram-')||key.startsWith('--folio-')||key.startsWith('--service-')||key.startsWith('--brief-x')||key.startsWith('--brief-opacity')||key.startsWith('--brief-clip'))el.style.removeProperty(key);el.removeAttribute('data-reveal')};}
let raf=0;function schedule(){if(!raf)raf=queue(render)}

function render(){raf=0;if(reduce.matches){reset();return}root.classList.add('motion-ready');const vh=innerHeight,sy=scrollY,mobile=innerWidth<=600;
 // Cache invariant geometry. Sticky source movement is derived from scroll, not remeasured.
 if(!layout){
   tops.clear();const first=disciplines[0],sourceRect=source.getBoundingClientRect(),stageRect=heroStage.getBoundingClientRect(),destRect=dest.getBoundingClientRect(),copyRect=heroCopy.getBoundingClientRect();
   const heroDocTop=docTop(hero),heroHeight=hero.offsetHeight,stageHeight=heroStage.offsetHeight;
   const title=titleRange.getBoundingClientRect(),shell=heroShell.getBoundingClientRect();
   const plain=r=>({left:r.left,right:r.right,width:r.width,height:r.height,top:r.top});
   layout={full:root.scrollHeight,heroDocTop,heroBottom:heroDocTop+heroHeight,stageHeight,source:plain(sourceRect),localY:sourceRect.top-stageRect.top,dest:plain(destRect),destTop:sy+destRect.top,copy:plain(copyRect),copyTop:sy+copyRect.top,title:plain(title),shell:plain(shell),destRadius:getComputedStyle(dest).borderRadius,frontPos:getComputedStyle(heroPhoto).objectPosition,backPos:getComputedStyle(destPhoto).objectPosition,deckOffsets:disciplines.map((el,i)=>[i?first.offsetLeft-el.offsetLeft:0,i?first.offsetTop-el.offsetTop:0])};
   [hero,copy,strip,folio,collab,brief,...paragraphs,copyLink,...leaves,...regular.map(x=>x.el)].forEach(docTop);
 }
 const {full,heroDocTop,heroBottom,stageHeight,destTop,deckOffsets}=layout;
 // ResizeObserver handles stable layout; read the actual document range only
 // near the footer, where transformed descendants can affect scrollHeight.
 scrollLimit=Math.max(0,((sy>=full-vh*2.5)?(document.scrollingElement||root).scrollHeight:full)-vh);
 const atEnd=sy>=scrollLimit-1;
 root.classList.toggle('page-end',atEnd);
 const heroStageY=mobile?heroDocTop-sy:Math.min(Math.max(0,heroDocTop-sy),heroBottom-stageHeight-sy);
 const a={...layout.source,top:heroStageY+layout.localY},b={...layout.dest,top:destTop-sy};
 const start=mobile?heroDocTop+12:Math.max(heroDocTop,heroBottom-stageHeight-vh*.07);
 const land=Math.max(start+vh*.30,destTop-vh*(mobile?.55:.64)),flipDistance=vh*(mobile?.40:.54),finish=land+flipDistance;
 const t=clamp((sy-start)/Math.max(1,land-start)),f=clamp((sy-land)/flipDistance),u=smooth(t);
 const sourceY=layout.localY+Math.min(0,heroBottom-stageHeight-start),landY=destTop-land;
 const flying=sy>=start&&sy<finish&&a.width>0&&b.width>0&&a.height>0&&b.height>0;
 const mg0=mobile&&flying&&sy<land?mobileGeometry(a,b,sy,start,land,t,{shell:layout.shell,c:{...layout.copy,top:layout.copyTop-sy},title:layout.title}):null;
 const flightRadius=layout.destRadius,frontPos=layout.frontPos,backPos=layout.backPos;
 root.classList.toggle('flight-awaiting',sy<finish);
 if(flying){
   flight.classList.add('active');root.classList.add('flight-running');const settled=sy>=land;
   root.classList.toggle('mobile-flight-docked',mobile&&settled);
   if(mobile&&settled)dest.style.setProperty('--destination-behind',String(smooth(clamp((f-.07)/.35))));else dest.style.removeProperty('--destination-behind');
   const mg=mg0;
   const x=settled?b.left:mg?mg.x:mix(a.left,b.left,u),y=settled?b.top:mg?mg.y:mix(sourceY,landY,u)-Math.sin(u*Math.PI)*34,w=settled?b.width:mg?mg.w:mix(a.width,b.width,u),h=settled?b.height:mg?mg.h:mix(a.height,b.height,u);
   flight.style.transform=`translate3d(${x}px,${y}px,0)`;flight.style.width=`${w}px`;flight.style.height=`${h}px`;flight.style.borderRadius=settled?flightRadius:`${mix(mobile?20:30,mobile?18:24,u)}px ${mix(8,6,u)}px ${mix(mobile?20:30,mobile?18:24,u)}px ${mix(8,6,u)}px`;
   if(front.style.objectPosition!==frontPos)front.style.objectPosition=frontPos;if(back.style.objectPosition!==backPos)back.style.objectPosition=backPos;
   // A docked card first lifts, turns on its long axis, then settles flush.
   const turn=smooth(clamp((f-.10)/.80)),lift=Math.sin(Math.PI*f),angle=180*turn;
   const tilt=Math.sin(Math.PI*turn)*(mobile?4.5:7),scale=1+lift*(mobile?.025:.065);
   plane.style.transform=settled?`translate3d(0,${-lift*(mobile?7:15)}px,${lift*(mobile?18:45)}px) rotateZ(${-tilt*.38}deg) rotateY(${angle}deg) rotateX(${tilt*Math.cos(Math.PI*turn)}deg) scale(${scale})`:'rotateY(0deg)';
   css(flight,{'--flip-light':Math.sin(Math.PI*turn)*.48,'--flip-sheen':`${-145+290*turn}%`});data(flight,'progress',t.toFixed(3));data(flight,'flip',f.toFixed(3));data(flight,'phase',settled?'flip':'travel');
 }else{stopFlight();data(flight,'phase',sy>=finish?'complete':'waiting');data(flight,'flip',sy>=finish?'1':'0')}
 data(root,'portraitLand',String(Math.round(land)));data(root,'portraitFinish',String(Math.round(finish)));data(root,'portraitStart',String(Math.round(start)));
 // The adjacent copy begins only after the receiving frame has flipped. Words and paragraph lines then scrub in sequence.
 const textStart=mobile?Math.max(finish-vh*.18,docTop(copy)-vh*.95):Math.max(finish-vh*.045,docTop(copy)-vh*.92),textP=clamp((sy-textStart)/(vh*(mobile?.32:.25)));
 if(changed('text',textP)){words.forEach((word,i)=>{const p=smooth(clamp((textP-i/Math.max(1,words.length)*.48)/.25));css(word,{'--word-opacity':mobile?.68+.32*p:p,'--word-y':`${(1-p)*(mobile?7:26)}px`})});css(statement,{'--statement-x':`${(1-smooth(textP))*32}px`});data(statement,'reveal',textP.toFixed(3));}
 paragraphs.forEach((el,i)=>reveal(el,mobile?Math.max(.7,viewportP(el,vh,sy,.95,.60)):clamp((textP-.28-i*.16)/.40),mobile?0:42,mobile?7:16,!mobile));reveal(copyLink,mobile?Math.max(.75,viewportP(copyLink,vh,sy,.95,.65)):clamp((textP-.72)/.28),mobile?0:24,8,false);
 // The first card arrives; the following cards slide out from the same deck.
 const dp=viewportP(strip,vh,sy,.98,.18);if(changed('deck',dp))disciplines.forEach((el,i)=>{
   const p=clamp((dp-[0,.30,.53][i])/[.33,.40,.43][i]),q=smooth(p),draw=smooth(clamp((p-.27)/.73));
   const [dx,dy]=deckOffsets[i];
   css(el,{'--discipline-x':`${(1-q)*dx}px`,'--discipline-y':`${(1-q)*(i?dy:44)-Math.sin(q*Math.PI)*(mobile?3:9)}px`,'--discipline-rotate':`${(1-q)*(i?0:-9)}deg`,'--discipline-opacity':i?smooth(clamp((dp-[0,.15,.23][i])/.09)):smooth(clamp(p*2.7)),'--deck-scale':i?.96+.04*q:.93+.07*q,'--deck-z':3-i,'--diagram-scale':.79+.21*q,'--diagram-draw':1-draw,'--diagram-nodes':smooth(clamp((p-.64)/.36)),'--diagram-sheen':`${-130+260*draw}%`});data(el,'reveal',p.toFixed(3))
 });
 // The project folio arrives in three unmistakable, independently timed architectural folds.
 const fp=viewportP(folio,vh,sy,.96,.20);leaves.forEach((el,i)=>{const local=mobile?viewportP(el,vh,sy,.96,.48):clamp((fp-i*.19)/.60),p=out(local);if(!changed(el,local))return;css(el,{'--folio-x':`${(1-p)*(mobile?72:(i===2?-74:110-i*35))}px`,'--folio-y':`${(1-p)*(48+i*16)}px`,'--folio-turn':`${(1-p)*(i===2?24:-26)}deg`,'--folio-size':.85+.15*p,'--folio-opacity':smooth(clamp(local*2.5)),'--folio-clip':local<.998?`inset(${(1-p)*7}% ${(1-p)*18}% ${(1-p)*7}% 0 round 24px 8px 24px 8px)`:'none','--folio-detail-y':`${(1-smooth(clamp((local-.22)/.78)))*32}px`,'--folio-reveal':p});data(el,'reveal',local.toFixed(3))});
 // Five services enter sequentially from the physical right. The opposite panel is gated by completion of row five.
 const cp=viewportP(collab,vh,sy,.97,.22),step=.155,span=.155;
 if(changed('services',cp))services.forEach((el,i)=>{const local=clamp((cp-i*step)/span),p=out(local);css(el,{'--service-x':`${(1-p)*(mobile?90:200)}px`,'--service-opacity':smooth(local),'--service-clip':local<.999?`inset(0 0 0 ${(1-p)*70}% round 14px)`:'none','--service-icon-angle':`${(1-p)*32}deg`});data(el,'reveal',local.toFixed(3))});
 const bp=clamp((cp-5*step)/(1-5*step)),bpView=mobile?viewportP(brief,vh,sy,.98,.62):1,blocal=Math.min(bp,bpView),bq=out(blocal);if(changed('brief',blocal)){css(brief,{'--brief-x':`${-(1-bq)*(mobile?100:230)}px`,'--brief-opacity':smooth(blocal),'--brief-clip':blocal<.999?`inset(0 ${(1-bq)*75}% 0 0 round 26px 8px 26px 8px)`:'none'});data(brief,'reveal',blocal.toFixed(3));}
 for(const {el,dist,side} of regular){const p=atEnd?1:viewportP(el,vh,sy,.96,.42);reveal(el,mobile&&el.classList.contains('about-heading')?1:p,dist*side,dist*.45,false)}
}
window.addEventListener('scroll',schedule,{passive:true});window.addEventListener('scrollend',schedule,{passive:true});window.addEventListener('pageshow',invalidate);window.addEventListener('resize',invalidate,{passive:true});reduce.addEventListener('change',invalidate);document.fonts?.ready.then(invalidate);window.addEventListener('load',invalidate,{once:true});
 if('ResizeObserver'in window){const ro=new ResizeObserver(invalidate);[hero,heroStage,heroShell,source,dest,strip,folio,collab,brief,copy,document.body].forEach(el=>ro.observe(el));}schedule();
const scene=$('.hero-construction');if(scene&&'IntersectionObserver'in window){new IntersectionObserver(es=>{scene.classList.toggle('scene-paused',!es[0].isIntersecting)},{threshold:0}).observe(heroStage)}
})();
