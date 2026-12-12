import {meleeAdditions} from './armory-expansion.mjs';
export const gadgets={
 shock:{name:'ショックウェーブ',description:'長押しで狙い、放して投げる。爆風で跳べる'},
 glider:{name:'グライダー',description:'上昇して滑空。ジャンプ操作で閉じる'},
 grapple:{name:'グラップラー',description:'照準を合わせた壁や屋上に引き寄せられる'},
 pearl:{name:'エンダーパール',description:'長押しで狙い、放して投げる。落下地点に移動'}
};
export const gadgetCooldown=25000;
const normalReach=range=>Math.round(range*1300)/1000;
const profiles=[
 ['Twin Blades','双刃',42,2.6,38,16,2400,true,0xb5e7f7],
 ['Crescent','小鎌',57,3.1,46,20,3400,false,0xe16eac],
 ['Prism','エネルギー剣',50,2.8,58,28,4000,true,0x7ec4ff],
 ['Volta','電撃グローブ',38,2.1,47,11,2900,false,0xe7c15c],
 ['Atlas','ハンマー',76,2.9,64,9,4900,false,0xf39664],
 ['Vector','トンファー',45,2.5,38,13,2800,true,0x65dfbb],
 ['Ember','斧',67,2.75,55,17,4100,false,0xf58168],
 ['Thread','ワイヤーブレード',49,3.5,42,23,3500,true,0xc7a1ff],
 ['Orbit','旋回刃',48,2.45,58,24,4200,false,0x70ddff],
 ['Pike','パルス槍',54,4.2,61,19,3900,false,0xffb565]
];
export const meleeWeapons=Object.fromEntries(profiles.map(([id,label,damage,range,specialDamage,specialRange,cooldown,doubleJump,color],variant)=>[id,{
 id,label,damage,range:normalReach(range),specialDamage,specialRange,cooldown,doubleJump,color,variant,
 family:'melee',price:150+variant*25,interval:320+variant*41,magazine:1,length:.32,reload:0,recoil:0,pellets:1,speed:30+variant*3
}]));

for(const [index,[id,label,model,ability,damage,range,specialDamage,specialRange,cooldown,color]] of meleeAdditions.entries()){
 meleeWeapons[id]={id,label,model,ability,damage,range:normalReach(range),specialDamage,specialRange,cooldown,color,variant:profiles.length+index,
  doubleJump:['wing','dagger','claw','rings'].includes(model),family:'melee',price:180+index*12,
  interval:Math.round(180+damage*4.6),magazine:1,length:range*.122,reload:0,recoil:0,pellets:1,speed:35+index%5*4};
}
