import {gunAdditions} from './armory-expansion.mjs';
import {meleeWeapons} from './gear.mjs';
const families=[
 ['ar','アサルト',[[ 'Aster',200,29,129,30,.72,1.78],['Bastion',245,31,154,25,.80,2.05],['Kite',270,26,104,33,.62,1.6],['Rill',285,33,186,21,.83,1.92],['Talon',300,31,132,26,.71,1.83],['Verge',310,29,119,32,.68,2.08],['Mesa',325,35,189,20,.88,2.13],['Osprey',340,28,101,34,.66,1.96],['Forge',355,34,159,24,.79,2.18],['Strata',370,32,127,27,.76,1.73],['Cinder',385,37,205,19,.91,2.11],['Meridian',400,34,143,28,.84,1.88]]],
 ['sg','ショットガン',[['Mallet',500,13,810,5,.75,2.55],['Tern',525,11,630,6,.65,2.75],['Rook',550,12,710,5,.70,2.38],['Quarry',575,15,970,4,.84,2.9],['Sable',610,12,565,7,.67,2.56],['Furnace',660,14,795,6,.82,2.8],['Breakwater',700,16,940,5,.90,3.04]]],
 ['sr','スナイパー',[['Lynx',400,67,780,6,.92,2.35],['Glacier',510,84,1050,5,1.03,2.6],['Palisade',660,95,1240,4,1.18,2.82],['Vesper',800,105,1450,4,1.26,3.18]]],
 ['hg','ハンドガン',[['Pip',0,18,170,9,.25,1.25],['Flint',80,22,345,10,.29,1.21],['Dart',105,20,245,14,.27,1.46],['Reed',130,25,370,11,.32,1.37],['Onyx',150,33,490,7,.34,1.66],['Sparrow',175,24,265,13,.31,1.55],['Tusk',195,42,590,6,.38,1.94]]],
 ['smg','SMG',[['Wren',200,18,90,25,.42,1.42],['Hush',220,17,83,29,.38,1.51],['Vine',240,20,102,24,.46,1.47],['Pulse',260,16,73,33,.40,1.69],['Rush',285,21,109,26,.49,1.61],['Latch',310,19,85,31,.44,1.8],['Midge',330,22,116,25,.52,1.56],['Switchback',350,20,89,32,.48,1.71]]]
];
export const starter='Pip',medPrice=100;
const recoilBase={hg:.71,smg:.54,ar:.95,sg:1.69,sr:1.51};
export const groups=families.map(([family,label])=>({family,label}));
export const weapons=Object.fromEntries(families.flatMap(([family,,rows])=>rows.map(([id,price,damage,interval,magazine,length,reload],variant)=>{
 const handgun=family==='hg',shotgun=family==='sg',sniper=family==='sr';
 return [id,{id,price,damage,interval,magazine,length,reload:reload*1000,family,variant,magnified:family==='ar'&&[1,6,11].includes(variant),recoil:recoilBase[family]*(.82+damage/170+interval/4300),pellets:shotgun?9:1,
   range:shotgun?30:handgun?70:sniper?160:95,speed:shotgun?380:sniper?472:handgun?216:family==='smg'?244:332,
   spread:shotgun?.082:sniper?.004:family==='smg'?.024:.012,auto:handgun||family==='ar'||family==='smg'||shotgun&&variant===4}];
})));

// These variants have dedicated silhouettes and action behavior in weapon-model.mjs.
const additional=[
 [ 'Timber','sg','wood-pump',575,14,840,5,.86,2.87,9,30,.078,false ],
 [ 'Crosscut','sg','twin-barrel',640,16,520,2,.66,1.68,10,25,.091,false ],
 [ 'Kiln','sg','box-fed',685,11,360,9,.74,2.46,8,28,.087,true ],
 [ 'Kestrel','ar','bullpup',365,32,132,28,.68,1.85,1,95,.013,true ],
 [ 'Coil','smg','helical',345,17,77,42,.39,2.04,1,92,.026,true ],
 [ 'Northstar','sr','precision',790,102,1300,3,1.39,3.12,1,160,.003,false ],
 [ 'Brassline','hg','revolver',190,47,620,5,.36,2.12,1,70,.014,false ]
];
for(const [id,family,model,price,damage,interval,magazine,length,reload,pellets,range,spread,auto] of additional){
 const variant=Object.values(weapons).filter(w=>w.family===family).length;
 const speed={sg:380,ar:332,smg:244,sr:472,hg:216}[family];
 weapons[id]={id,family,model,price,damage,interval,magazine,length,reload:reload*1000,pellets,range,spread,auto,variant,speed,
   recoil:recoilBase[family]*(.82+damage/170+interval/4300),magnified:model==='bullpup'};
}
for(const [family,rows] of Object.entries(gunAdditions)){
 const first=Object.values(weapons).filter(w=>w.family===family).length;
 for(const [index,[id,model,price,damage,interval,magazine,length,reload]] of rows.entries()){
   const variant=first+index,shotgun=family==='sg',sniper=family==='sr';
   const feed=['drum','box-fed','bullpup','helical'].includes(model),breakAction=['twin-barrel','over-under'].includes(model);
   weapons[id]={id,family,model,price,damage,interval,magazine,length,reload:reload*1000,variant,
     pellets:shotgun?(breakAction?10:9):1,range:shotgun?30:sniper?160:family==='hg'?70:95,
     speed:{sg:380,sr:472,hg:216,smg:244,ar:332}[family],
     spread:shotgun?.074+index*.002:sniper?.003+index*.00017:family==='smg'?.021+index*.001:.009+index*.00065,
     recoil:recoilBase[family]*(.72+damage/135+length*.14+(index%3)*.09),
     auto:family==='hg'||['ar','smg'].includes(family)&&model!=='marksman'||shotgun&&feed,
     magnified:['bullpup','marksman','optic-pistol'].includes(model)&&!shotgun};
 }
}
Object.assign(weapons,meleeWeapons);
groups.push({family:'melee',label:'近接'});
