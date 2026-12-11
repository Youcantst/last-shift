export const weapons={
 shotgun:{name:'ショットガン',ammo:'shell',capacity:5,range:18,aim:.94,damage:85,delay:840},
 pistol:{name:'ハンドガン',ammo:'pistolAmmo',capacity:12,range:24,aim:.988,damage:35,delay:345},
 rifle:{name:'アサルトライフル',ammo:'rifleAmmo',capacity:25,range:36,aim:.987,damage:29,delay:190},
 smg:{name:'サブマシンガン',ammo:'pistolAmmo',capacity:30,range:21,aim:.98,damage:23,delay:120},
 sniper:{name:'狙撃銃',ammo:'rifleAmmo',capacity:5,range:58,aim:.996,damage:110,delay:1100},
 knife:{name:'ナイフ',range:1.9,aim:.61,damage:33,delay:430},
 axe:{name:'斧',range:2.3,aim:.60,damage:64,delay:850}
};
export const ammoTypes={
 shell:{name:'ショットガン弾',stack:12},
 pistolAmmo:{name:'小口径弾',stack:24},
 rifleAmmo:{name:'ライフル弾',stack:24}
};
export const variantNames=['人型','四足型','這う型'];
export const layouts=[
 [['壁紙の継ぎ目','wall',6],['崩れた吹き抜け','drop',1],['蛍光灯の隠し通路','portal',1],['動く間仕切り','switch','蛍光灯の隠し通路'],['屋根裏の物資庫','stash','pistol']],
 [['死のウォータースライダー','slide',2],['排水弁','switch','死のウォータースライダー'],['水中の四角いポータル','portal',2],['飛び込み台の床抜け','drop',6],['点検水門','switch','水中の四角いポータル']],
 [['無人列車','hazard',47],['線路脇の退避所','refuge',20],['券売機の裏','wall',0],['保守線の信号','portal',3],['車両の物資','stash','rifle']],
 [['蒸気噴出','hazard',37],['送風機の停止盤','switch','蒸気噴出'],['配管の上の迂回路','portal',0],['金網床の崩落','drop',4],['工具庫','stash','axe']],
 [['同じ部屋番号','hazard',25],['隠し客室','wall',3],['途中階のエレベーター','portal',5],['渡り廊下の崩落','drop',1],['客室金庫','stash','teleporter']],
 [['倒れる商品棚','hazard',35],['冷凍庫の非常開錠','switch','倒れる商品棚'],['停電した売り場','refuge',16],['荷受け場の床リフト','drop',6],['店内放送','lure',8]],
 [['浮いた書類箱の水路','portal',7],['移動書架','hazard',38],['浸水した地下室','drop',1],['上階の連絡橋','refuge',12],['排水後の脱出門','portal',8]],
 [['霧の薄い交差点','refuge',15],['非常階段','portal',8],['沈む道路','drop',2],['街灯のスイッチ','lure',11],['路地裏の補給所','stash','smg']],
 [['反射に映らない入口','portal',9],['鏡の向こう','wall',4],['回転する仕切り','hazard',40],['ガラス歩廊の下','drop',6],['監視室の補給棚','stash','sniper']],
 [['停電する搭乗橋','hazard',50],['搬送床','drop',3],['検査レーンの遮断','switch','停電する搭乗橋'],['非常電源','stash','rifleAmmo'],['外への四角いポータル','portal','escape']]
];
export function levelFeatures(level,center){
 const xy=[[1,0],[2,1],[2,2],[1,3],[3,1]];
 const specials=layouts[level].map(([name,kind,value],i)=>({id:'f'+i,name,kind,value,...center(...xy[i])}));
 // The standard route is always marked. Rare exits remain independent of it.
 return [{id:'main',name:level===9?'地上への出口':'Lv.'+(level+2)+' 正規出口',kind:'portal',value:level===9?'escape':level+1,...center(4,3)},...specials];
}
