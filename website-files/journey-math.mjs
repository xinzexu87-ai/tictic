export const clamp=(v,min=0,max=1)=>Math.max(min,Math.min(max,v));
export const lerp=(a,b,p)=>a+(b-a)*p;
export const smooth=p=>{const t=clamp(p);return t*t*(3-2*t);};

/** The whole document is the playhead. The tank has a short pinned chapter;
 * its drain then continues over the remaining page, all the way to the garden.
 */
export function journeyState(scroll,g) {
  const tank=clamp((scroll-g.tankTop)/g.tankTravel);
  const releaseStart=g.tankTop+g.tankTravel*.70;
  const tankEnd=g.tankTop+g.tankTravel;
  const garden=clamp((scroll-g.gardenTop)/g.gardenTravel);
  const fill=smooth((tank-.04)/.50);
  const drain=smooth((scroll-releaseStart)/Math.max(1,g.gardenTop+g.gardenTravel*.9-releaseStart));
  const growth=smooth((garden-.22)/.68);
  let dropY,dropAlpha=1;
  if(scroll<g.tankTop) {
    dropY=lerp(g.start.y,g.tankTop+g.intake.y,clamp(scroll/g.tankTop));
  } else if(scroll<releaseStart) {
    dropY=scroll+g.intake.y;
    dropAlpha=1-smooth(tank/.1);
  } else if(scroll<tankEnd) {
    dropY=scroll+lerp(g.outlet.y,g.height*.80,smooth((tank-.70)/.30));
  } else if(scroll<g.gardenTop) {
    dropY=lerp(tankEnd+g.height*.80,g.gardenTop+g.height*.44,clamp((scroll-tankEnd)/(g.gardenTop-tankEnd)));
  } else {
    dropY=scroll+lerp(g.height*.44,g.soil,smooth(garden/.3));
    dropAlpha=1-smooth((garden-.24)/.1);
  }
  return {tank,garden,fill,drain,level:fill*(1-drain),growth,dropY,dropAlpha,
    released:scroll>=releaseStart,
    inlet:1-smooth((tank-.58)/.12),
    stage:tank<.04?'arriving':tank<.54?'filling':tank<.70?'stored':'releasing'};
}
export function plantState(growth,index) {
  const local=smooth((growth-(index%3)*.055)/.89);
  return {height:lerp(.45,1,local),leaves:lerp(.55,1,smooth(local/.78)),green:local,bloom:smooth((local-.52)/.48)};
}
/** Paths join real DOM anchor points. Their bends stay in the outer gutter. */
export function incomingPoint(y,g,frameTop) {
  const startTurn=smooth((y-g.start.y)/Math.max(1,g.heroBottom-g.start.y+110));
  const gutter=g.gutter+Math.sin(y/270)*Math.min(9,g.width*.012);
  const intakeY=frameTop+g.intake.y;
  const bend=g.height*(g.width<768?.30:.65);
  const tankTurn=smooth((y-(intakeY-bend))/bend);
  return {x:lerp(lerp(g.start.x,gutter,startTurn),g.intake.x,tankTurn),y};
}
export function outgoingPoint(y,g,frameTop) {
  const outletY=frameTop+g.outlet.y;
  const gutter=g.gutter+Math.sin(y/270)*Math.min(9,g.width*.012);
  const turn=smooth((y-outletY)/(g.height*.55));
  const gardenTurn=smooth((y-(g.gardenTop-g.height*.5))/(g.height*.94));
  return {x:lerp(lerp(g.outlet.x,gutter,turn),g.width*.5,gardenTurn),y};
}
