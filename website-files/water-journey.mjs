import { clamp, lerp, smooth, journeyState, plantState, incomingPoint, outgoingPoint } from './journey-math.mjs?v=page-tank-3';

/** One viewport canvas connects the shower, midpoint tank and final garden.
 * Document geometry is cached on resize; scrolling changes only drawing and
 * plant transforms. A held scroll position always holds the same story state.
 */
export class WaterJourney {
  constructor({canvas,scene,head,tank,track,hero,garden,plants,caption,status}) {
    Object.assign(this,{canvas,scene,head,tank,track,hero,garden,plants,caption,status});
    this.ctx=canvas.getContext('2d',{alpha:true});
    this.introStart=performance.now();this.lastStage='';this.lastGrowth=-1;
  }
  introActive(now){return now-this.introStart<2200;}
  measure(scroll) {
    if(!this.ctx)return;
    const width=window.innerWidth,height=window.innerHeight;
    const head=this.head.getBoundingClientRect(),hero=this.hero.getBoundingClientRect();
    const tank=this.tank.getBoundingClientRect(),track=this.track.getBoundingClientRect();
    const scene=this.scene.getBoundingClientRect(),garden=this.garden.getBoundingClientRect();
    const page=document.querySelector('.page').getBoundingClientRect();
    const dpr=Math.min(2,window.devicePixelRatio||1);
    this.canvas.width=Math.round(width*dpr);this.canvas.height=Math.round(height*dpr);
    this.ctx.setTransform(dpr,0,0,dpr,0,0);
    const local=(x,y)=>({x:tank.left+tank.width*x,y:tank.top-scene.top+tank.height*y});
    this.geometry={width,height,start:{x:head.left+head.width*.5,y:head.top+scroll+head.height*.805},
      sourceWidth:head.width*.70,sourceCurve:head.height*.115,heroBottom:hero.bottom+scroll,
      gutter:Math.min(width-16,page.right-25),tankTop:track.top+scroll,tankTravel:Math.max(1,track.height-scene.height),
      intake:local(.40,.145),outlet:local(.954,.407),
      reservoir:[local(.046,.496),local(.702,.563),local(.703,.947),local(.046,.824)],
      gardenTop:garden.top+scroll,gardenTravel:Math.max(1,garden.height-height),soil:height*.785};
  }
  drop(x,y,r=1.4,stretch=1.7,alpha=.8) {
    const c=this.ctx;
    c.save();c.translate(x,y);c.scale(1,stretch);c.globalAlpha=alpha;
    const fill=c.createRadialGradient(-r*.3,-r*.35,r*.1,0,0,r);
    fill.addColorStop(0,'#ffffff');fill.addColorStop(.38,'#d5f1ff');fill.addColorStop(1,'#76b8d7');
    c.fillStyle=fill;c.beginPath();c.ellipse(0,0,r,r,0,0,Math.PI*2);c.fill();c.restore();
  }
  drawTank(level,phase,offset,reservoir) {
    const c=this.ctx, points=reservoir.map(p=>({x:p.x,y:p.y+offset}));
    const [tl,tr,br,bl]=points;
    c.save();c.beginPath();points.forEach((q,i)=>i?c.lineTo(q.x,q.y):c.moveTo(q.x,q.y));c.closePath();c.clip();
    const low=Math.max(bl.y,br.y), high=Math.min(tl.y,tr.y);
    const waterY=lerp(low,high,level);
    const fill=c.createLinearGradient(0,waterY,0,low);
    fill.addColorStop(0,'rgba(108,192,226,.55)');fill.addColorStop(.28,'rgba(94,173,210,.37)');fill.addColorStop(1,'rgba(42,123,169,.55)');
    c.fillStyle=fill;c.fillRect(tl.x-2,waterY,tr.x-tl.x+4,low-waterY+2);
    // Restrained surface ripple; the phase is tied to scroll, not elapsed time.
    if(level>.015) {
      c.beginPath();
      for(let i=0;i<=40;i++) {
        const x=lerp(tl.x,tr.x,i/40),y=waterY+Math.sin(i/40*Math.PI*3+phase)*1.1;
        if(i===0)c.moveTo(x,y);else c.lineTo(x,y);
      }
      c.strokeStyle='rgba(229,251,255,.94)';c.lineWidth=1.7;c.stroke();
      c.fillStyle='rgba(245,253,255,.18)';c.fillRect(tl.x+8,waterY+3,3,low-waterY);
    }
    c.restore();
  }
  drawSource(scroll, clock) {
    const { ctx, geometry: g } = this;
    const sourceY = g.start.y - scroll;
    if (sourceY < -460 || sourceY > g.height) return;
    // Each filament separates into accelerating droplets. Scroll is the playhead
    // after a brief introductory pour; there is no perpetual render loop.
    for (let lane = 0; lane < 13; lane++) {
      const spread = (lane - 6) / 6;
      const x = g.start.x + spread * g.sourceWidth * .5;
      const startY = sourceY - g.sourceCurve * (1 - Math.sqrt(1 - spread * spread));
      const fall = 120 + (1 - Math.abs(spread)) * 120;
      const line = ctx.createLinearGradient(x, startY, x, startY + fall);
      line.addColorStop(0, 'rgba(127,194,221,.58)'); line.addColorStop(.35, 'rgba(145,213,237,.42)'); line.addColorStop(1, 'rgba(124,201,232,0)');
      ctx.strokeStyle = line; ctx.lineWidth = .7 + (lane % 3) * .22;
      ctx.beginPath(); ctx.moveTo(x, startY); ctx.quadraticCurveTo(x + spread * 4, startY + 70, x + spread * 11, startY + fall); ctx.stroke();
      for (let i = 0; i < 4; i++) {
        const t = ((i / 4 + lane * .137 + clock) % 1 + 1) % 1;
        const d = 16 + t * t * (280 + lane % 3 * 32);
        this.drop(x + spread * t * 14, startY + d, .75 + lane % 3 * .25, 1.7 + t * .8, (1 - t) * .8);
      }
    }
  }
  drawPath(start,end,scroll,path,alpha=1) {
    const c=this.ctx;
    if(end<=start)return;
    for(let line=0;line<3;line++) {
      c.beginPath();
      for(let y=start;y<=end;y+=7){const q=path(y);const x=q.x+(line-1)*2;
        if(y===start)c.moveTo(x,y-scroll);else c.lineTo(x,y-scroll);}
      c.strokeStyle=`rgba(74,166,209,${alpha*(line===1?.38:.15)})`;
      c.lineWidth=line===1?1.35:.65;c.stroke();
    }
    const step=this.geometry.width<768?70:58,phase=(scroll*.38)%step;
    for(let y=start-step+phase;y<end;y+=step){if(y<start)continue;const q=path(y);this.drop(q.x,y-scroll,1.65,1.8,alpha*.8);}
  }
  render(scroll,now,reduced=false) {
    if(!this.geometry||!this.ctx)return;
    let g=this.geometry;
    let frameTop=clamp(scroll,g.tankTop,g.tankTop+g.tankTravel);
    // Read the visible sticky tank before any style writes. The fill and both
    // pipe anchors stay attached even during browser scroll anchoring/reflow.
    if(!reduced && scroll>g.tankTop-g.height && scroll<g.tankTop+g.tankTravel+g.height){
      const image=this.tank.getBoundingClientRect(),frame=this.scene.getBoundingClientRect();
      const local=(x,y)=>({x:image.left+image.width*x,y:image.top-frame.top+image.height*y});
      g={...g,intake:local(.40,.145),outlet:local(.954,.407),reservoir:[local(.046,.496),local(.702,.563),local(.703,.947),local(.046,.824)]};
      frameTop=frame.top+scroll;
    }
    const c=this.ctx,state=journeyState(scroll,g);
    c.clearRect(0,0,g.width,g.height);
    const growth=reduced?1:state.growth;
    this.scene.style.setProperty('--saved-level',(reduced?.45:state.level).toFixed(4));
    if(growth!==this.lastGrowth){this.lastGrowth=growth;this.garden.style.setProperty('--growth',growth.toFixed(4));
      this.garden.dataset.stage=growth<.12?'waiting':growth<.8?'growing':'blooming';
      this.plants.forEach((el,i)=>{const p=plantState(growth,i);
        for(const [key,v] of Object.entries({'--plant-height':p.height,'--leaf-width':p.leaves,'--green':p.green,'--bloom':p.bloom}))el.style.setProperty(key,v.toFixed(4));});}
    const stage=reduced?'releasing':state.stage;
    if(stage!==this.lastStage){this.lastStage=stage;this.scene.dataset.stage=stage;
      this.caption.textContent={arriving:'The first water arrives.',filling:'Little by little. Water worth keeping.',stored:'Full. Saved. Ready for a second life.',releasing:'Onward, to a little more life.'}[stage];
      this.status.textContent={arriving:'Ready to collect',filling:'Collecting warm-up water',stored:'Full · ready to reuse',releasing:'Releasing saved water'}[stage];}
    if(reduced)return;
    const offset=frameTop-scroll;
    this.drawTank(state.level,state.tank*12,offset,g.reservoir);
    const incoming=y=>incomingPoint(y,g,frameTop),outgoing=y=>outgoingPoint(y,g,frameTop);
    this.drawSource(scroll,scroll/180+Math.min(2200,now-this.introStart)/1700);
    const intakeY=frameTop+g.intake.y,outletY=frameTop+g.outlet.y;
    this.drawPath(Math.max(g.start.y+110,scroll-30),Math.min(scroll+g.height+30,intakeY),scroll,incoming,state.inlet);
    if(state.released)this.drawPath(Math.max(outletY,scroll-30),Math.min(scroll+g.height+30,g.gardenTop+g.height*.44),scroll,outgoing);
    if(state.dropAlpha>.005){
      const q=state.released?outgoing(state.dropY):incoming(state.dropY);
      this.drop(q.x,state.dropY-scroll,g.width<768?4.7:6.5,1.43,state.dropAlpha);
    }
    // The release reaches the soil before leaves and blooms start opening.
    if(state.garden>.1&&scroll<g.gardenTop+g.gardenTravel+g.height*.15){
      const rain=clamp((state.garden-.1)/.12)*(1-smooth((state.garden-.88)/.12));
      for(let i=0;i<19;i++){const t=(state.garden*5+i*.173)%1;
        const x=g.width*(.2+.6*((i*.618)%1)),y=lerp(g.height*.34,g.soil,t*t);
        this.drop(x,y,1.2+i%3*.35,1.5+t,rain*.7);
        if(t>.77){c.strokeStyle=`rgba(122,207,204,${rain*(1-t)*2})`;c.lineWidth=.8;c.beginPath();c.ellipse(x,g.soil,(t-.77)*90,(t-.77)*16,0,0,Math.PI*2);c.stroke();}}
    }
  }
}
