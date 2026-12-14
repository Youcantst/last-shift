export const strongSecret=d=>d.rank===5&&d.base>=20_000_000;
export const premium=d=>d.rank>=6||strongSecret(d);
export function buildLanePools(lane){
 const ranks=Array.from({length:9},(_,rank)=>lane.filter(d=>d.rank===rank));
 const nearby=ranks[6].filter(d=>d.base>=64e6&&d.base<=78e6);
 const high=ranks[6].filter(d=>d.base>=145e6);
 return {ranks,nearby,high};
}
export function chooseLane(pools,green,tier,random=Math.random){
 const luck=green?Math.max(0,Math.min(13,tier)):0, interval=green?5:3;
 const scale=green?Math.pow((luck+1)/14,3):.035;
 const bands=[
   [scale*interval/(300*3600),pools.ranks[8]],
   [scale*interval/(160*3600),pools.ranks[7]],
   [scale*interval/(160*3600),pools.high],
   [scale*interval/(.5*3600),pools.nearby],
   [.012+luck*.002,pools.ranks[5]], [.10,pools.ranks[4]], [.12,pools.ranks[3]],
   [.15,pools.ranks[2]], [.20,pools.ranks[1]],
 ];
 let roll=random();
 for(const [chance,pool] of bands){if((roll-=chance)<0&&pool.length)return pool[Math.floor(random()*pool.length)];}
 return pools.ranks[0][Math.floor(random()*pools.ranks[0].length)];
}
export function candyWindow(now){
 const hour=Math.floor(now/3_600_000)*3_600_000;
 return now<hour+900_000?{attribute:'candy',mutation:'',boost:0,duration:15,end:hour+900_000}:null;
}
export function fusionTraits(inputs,eventAttribute,random=Math.random){
 const attrs=[...new Set(inputs.map(o=>o.attr).filter(a=>a&&a!=='normal'))];
 const mutations=[...new Set(inputs.flatMap(o=>o.mut??[]))];
 const inherited=attrs.filter(()=>random()<.15);
 const eventWins=Boolean(eventAttribute&&eventAttribute!=='normal'&&random()<.15);
 return {attr:eventWins?eventAttribute:inherited.length?inherited[Math.floor(random()*inherited.length)]:'normal',
   mut:mutations.filter(()=>random()<.15)};
}
