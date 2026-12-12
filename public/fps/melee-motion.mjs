import {meleeWeapons} from './gear.mjs';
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
 const w=meleeWeapons[id],form=forms[w?.model];
 let [idle,start,finish,duration]=profiles[id]||profiles.Prism;
 if(form){
   const [pitch,turn,roll,reach]=form;
   idle=[.24,-.24,-.49,pitch*.41,turn*.24,roll*.49];
   start=[.30,-.19+pitch*.11,-.38,pitch,turn,roll];
   finish=[.24-reach*.25,-.24-pitch*.085,-.51-reach*.17,-pitch*.45,reach,roll*-.74];
   duration=w.interval*.83;
 }
 const sweeping=id!=='Pike'&&id!=='Volta'&&!['trident','claw','dagger','shield'].includes(w?.model);
 const horizontal=sweeping&&combo===1&&!special, vertical=sweeping&&combo===2;
 const wind=vertical?[start[0]*.55,start[1]*.22+.018,start[2]-.08,1.06+start[3]*.39,start[4]*.29,-1.14-start[5]*.28]
   :horizontal?[-start[0]*.58,start[1]*.83,start[2]-.04,start[3]*.54,-start[4]*1.12+.31,-start[5]*.94]:start;
 const cut=vertical?[finish[0]*.43+.08,finish[1]-.17,finish[2]-.055,-.34+finish[3]*.69,finish[4]*.24,-1.48+finish[5]*.28]
   :horizontal?[.17-finish[0]*.91,finish[1]-.025,finish[2]-.03,finish[3]*.52,-finish[4]*.93-.08,-finish[5]*1.07]:finish;
 const t=Math.max(0,elapsed/(duration*(special?1.16:1)));
 let pose;
 const windEnd=.15+Math.abs(start[3])*.13;
 const cutEnd=windEnd+.19+Math.abs(finish[4])*.06;
 if(t<windEnd)pose=blend(idle,wind,smooth(t/windEnd));
 else if(t<cutEnd)pose=blend(wind,cut,smooth((t-windEnd)/(cutEnd-windEnd)));
 else pose=blend(cut,idle,smooth((t-cutEnd)/(1-cutEnd)));
 pose=blend(pose,guard,blocking);
 pose[1]-=draw*.16;pose[3]-=draw*.35;
 return pose;
}

const forms={
 curved:[.70,-.82,.56,1.28],great:[1.35,-.56,.74,.69],trident:[.38,-.22,.19,.34],
 staff:[.64,-1.31,.64,1.12],shear:[.56,-.73,.40,1.04],hook:[1.04,-.46,.62,.71],
 maul:[1.58,-.14,.49,.57],saw:[.43,-.95,.67,1.05],mace:[1.19,-.38,.41,.75],
 claw:[.33,-.30,.25,.27],wing:[.73,-1.26,.83,1.39],shield:[.45,-.27,.54,.38],
 chain:[.85,-1.40,.68,1.67],dagger:[.33,-.40,.20,.35],halberd:[1.42,-.49,.79,.68],rings:[.68,-1.05,.48,1.16]
};
