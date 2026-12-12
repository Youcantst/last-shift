// Position and Euler rotation of the gripping hand and weapon, in view space.
const profiles={
 'Twin Blades':[[.25,-.22,-.46,.24,-.21,.16],[.35,-.20,-.39,.55,-.85,.55],[-.14,-.21,-.63,-.05,1.12,-.45],285],
 Crescent:[[.28,-.25,-.51,.22,-.26,.28],[.38,-.22,-.39,.24,-1.10,.38],[-.21,-.19,-.60,.05,1.37,-.23],350],
 Prism:[[.26,-.23,-.47,.85,-.20,.18],[.31,-.13,-.39,1.29,-.64,.49],[-.17,-.26,-.61,.02,1.19,-.48],340],
 Volta:[[.25,-.22,-.43,.31,-.14,.13],[.33,-.25,-.32,.36,-.35,.25],[.09,-.15,-.75,.02,.05,-.07],270],
 Atlas:[[.29,-.29,-.56,.55,-.29,.48],[.27,-.03,-.47,1.48,-.16,.35],[.02,-.36,-.72,-.53,.24,.10],455],
 Vector:[[.26,-.23,-.49,.37,-.18,.24],[.36,-.19,-.37,.72,-.80,.80],[.03,-.19,-.70,-.07,.53,-.65],325],
 Ember:[[.30,-.27,-.52,.60,-.28,.44],[.38,-.04,-.39,1.27,-.67,.73],[-.15,-.31,-.68,-.40,.89,-.45],415],
 Thread:[[.26,-.24,-.50,.28,-.24,.28],[.35,-.19,-.37,.54,-.96,.70],[-.20,-.18,-.65,-.03,1.16,-.36],370],
 Orbit:[[.29,-.25,-.45,.50,-.32,.42],[.36,-.10,-.37,.67,-1.0,.56],[-.17,-.21,-.65,.13,1.2,-.23],365],
 Pike:[[.28,-.26,-.44,.36,-.19,.18],[.33,-.21,-.36,.43,-.32,.26],[.08,-.22,-.80,.06,.15,-.08],390]
};
const guard=[.075,-.21,-.48,.39,.47,-1.11];
const smooth=t=>{const a=Math.max(0,Math.min(1,t));return a*a*(3-2*a);};
const blend=(a,b,t)=>a.map((x,i)=>x+(b[i]-x)*t);
export function meleePose(id,elapsed,special,blocking,draw,combo=0){
 const [idle,start,finish,duration]=profiles[id]||profiles.Prism;
 const sweeping=id!=='Pike'&&id!=='Volta';
 const horizontal=sweeping&&combo===1&&!special, vertical=sweeping&&combo===2;
 const wind=vertical?[.22,.01,-.47,1.52,-.12,.23]:horizontal?[-.19,-.16,-.47,.31,1.14,-.52]:start;
 const cut=vertical?[.07,-.43,-.73,-.51,.15,-.12]:horizontal?[.39,-.25,-.60,-.02,-1.04,.48]:finish;
 const t=Math.max(0,elapsed/(duration*(special?1.16:1)));
 let pose;
 if(t<.25)pose=blend(idle,wind,smooth(t/.25));
 else if(t<.53)pose=blend(wind,cut,smooth((t-.25)/.28));
 else pose=blend(cut,idle,smooth((t-.53)/.47));
 pose=blend(pose,guard,blocking);
 pose[1]-=draw*.16;pose[3]-=draw*.35;
 return pose;
}
