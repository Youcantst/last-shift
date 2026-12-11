import * as T from 'three';

function beveled(){
 const shape=new T.Shape(),r=.12,x=.38,y=.38;
 shape.moveTo(-x,-.5);shape.lineTo(x,-.5);shape.quadraticCurveTo(.5,-.5,.5,-y);
 shape.lineTo(.5,y);shape.quadraticCurveTo(.5,.5,x,.5);shape.lineTo(-x,.5);
 shape.quadraticCurveTo(-.5,.5,-.5,y);shape.lineTo(-.5,-y);shape.quadraticCurveTo(-.5,-.5,-x,-.5);
 const mesh=new T.ExtrudeGeometry(shape,{depth:1-r,bevelEnabled:true,bevelThickness:r/2,bevelSize:r/4,bevelSegments:2,curveSegments:5});
 return mesh.translate(0,0,-(1-r)/2);
}

const geometry={
 cube:new T.BoxGeometry(1,1,1),
 round:beveled(),
 tube:new T.CylinderGeometry(.5,.5,1,18),
 sphere:new T.SphereGeometry(.5,20,12),
 cap:new T.CapsuleGeometry(.25,.5,5,13)
};
const palette=new Map();
export function material(color,metalness=0,roughness=.65){
 const id=[color,metalness,roughness].join(':');
 if(!palette.has(id))palette.set(id,new T.MeshStandardMaterial({color,metalness,roughness}));
 return palette.get(id);
}
export function mesh(root,shape,mat,x,y,z,sx,sy,sz){
 const model=new T.Mesh(geometry[shape],mat);
 model.position.set(x,y,z);model.scale.set(sx,sy,sz);root.add(model);return model;
}
const blue=material(0x527f85,.15,.30),steel=material(0x77848b,.72,.30);
const black=material(0x232821,.30,.70),olive=material(0x8e7843,0,.87);
const wood=material(0x523626,.12,.67),darkSteel=material(0x313a3c,.72,.42);
const shade=material(0x131c19),bone=material(0x172c29,0,.91),can=material(0x9da3a0,.72,.39);
const cube=(g,m,x,y,z,w,h,d)=>mesh(g,'cube',m,x,y,z,w,h,d);
const tube=(g,m,x,y,z,w,h,d)=>mesh(g,'tube',m,x,y,z,w,h,d);
const ball=(g,m,x,y,z,w,h,d)=>mesh(g,'sphere',m,x,y,z,w,h,d);
function cap(g,m,x,y,z,w,h,d){
 return mesh(g,'cap',m,x,y,z,w,h,d);
}
function paintLabel(text,fill,ink,w=256,h=128){
 const canvas=document.createElement('canvas');canvas.width=w;canvas.height=h;
 const ctx=canvas.getContext('2d');
 ctx.fillStyle=fill;ctx.fillRect(0,0,w,h);
 ctx.fillStyle=ink;ctx.font='bold 29px sans-serif';ctx.textAlign='center';ctx.textBaseline='middle';
 ctx.fillText(text,w/2,h/2,w*.89);
 return canvas;
}
function labelMaterial(text,fill,ink){
 const map=new T.CanvasTexture(paintLabel(text,fill,ink));
 map.colorSpace=T.SRGBColorSpace;
 return new T.MeshBasicMaterial({map});
}
const labels=new Map();
function label(g,text,fill,ink,w,h,x,y,z){
 const id=text+fill+ink;
 if(!labels.has(id))labels.set(id,labelMaterial(text,fill,ink));
 const face=new T.Mesh(new T.PlaneGeometry(w,h),labels.get(id));
 face.userData.uniqueGeometry=true;
 face.position.set(x,y,z);g.add(face);return face;
}
function shotgun(g){
 mesh(g,'round',wood,0,-.031,.262,.095,.129,.36).rotation.x=.17;
 cap(g,wood,0,-.055,.43,.21,.19,.22).rotation.x=Math.PI/2;
 mesh(g,'round',darkSteel,0,.013,.018,.081,.102,.24);
 for(const [y,length] of [[.055,.72],[.009,.52]])tube(g,darkSteel,0,y,-length/2,.049,length,.049).rotation.x=Math.PI/2;
 const front=new T.Mesh(new T.TorusGeometry(.026,.005,8,18),steel);
 front.userData.uniqueGeometry=true;front.position.set(0,.055,-.726);g.add(front);
 const pump=new T.Group();pump.position.z=-.25;g.add(pump);g.userData.pump=pump;
 cap(pump,wood,0,-.003,0,.151,.30,.154).rotation.x=Math.PI/2;
 for(let i=0;i<8;i++)cube(pump,darkSteel,0,.036,.10-i*.026,.057,.008,.011);

 const guard=new T.Mesh(new T.TorusGeometry(.061,.008,7,16),darkSteel);
 guard.userData.uniqueGeometry=true;guard.rotation.y=Math.PI/2;guard.scale.set(1,.7,1);guard.position.set(0,-.068,.067);g.add(guard);
 cube(g,darkSteel,0,-.051,.069,.017,.060,.014).rotation.x=.30;
 cube(g,steel,0,.087,-.655,.017,.036,.037);
 cube(g,steel,.049,.023,.052,.016,.021,.061);
}
export function itemModel(type){
 const g=new T.Group();
 switch(type){
 case 'shotgun':shotgun(g);break;
 case 'pistol':
 case 'rifle':
 case 'smg':
 case 'sniper': {
   const compact=type==='pistol',length=compact?.25:type==='smg'?.49:type==='rifle'?.78:1.02;
   mesh(g,'round',darkSteel,0,.027,-length*.28,.086,.085,length*.76);
   tube(g,black,0,.038,-length*.67,.042,length*.58,.042).rotation.x=Math.PI/2;
   mesh(g,'round',wood,0,-.078,.013,.070,.16,.086).rotation.x=-.21;
   if(!compact){
     mesh(g,'round',black,0,-.08,-length*.29,.071,type==='smg'?.23:.18,.095).rotation.x=.19;
     cube(g,darkSteel,0,0,.17,.072,.085,.29);
   }
   if(type==='sniper')tube(g,black,0,.11,-.26,.083,.26,.083).rotation.x=Math.PI/2;
   break;}
 case 'knife':
   mesh(g,'round',black,0,0,.025,.044,.047,.16);
   mesh(g,'round',steel,0,0,-.16,.064,.019,.21);break;
 case 'axe':
   mesh(g,'round',wood,0,0,-.12,.046,.046,.56);
   mesh(g,'round',steel,0,.073,-.32,.042,.19,.19);break;
 case 'teleporter': {
   mesh(g,'round',darkSteel,0,0,.03,.082,.083,.21);
   const purple=new T.MeshStandardMaterial({color:0xb879ff,emissive:0x7e33c8,emissiveIntensity:1.3});
   cube(g,purple,0,.047,.018,.047,.013,.135);
   const blade=mesh(g,'round',purple,0,0,-.19,.045,.016,.28);blade.visible=false;g.userData.blade=blade;
   g.userData.privateMaterial=purple;break;}

 case 'flashlight':
   tube(g,black,0,0,0,.084,.25,.084).rotation.x=Math.PI/2;
   for(let i=0;i<9;i++)tube(g,darkSteel,0,0,.078-i*.017,.088,.008,.088).rotation.x=Math.PI/2;
   tube(g,steel,0,0,-.13,.125,.096,.125).rotation.x=Math.PI/2;
   tube(g,material(0xcae3d9,.35,.12),0,0,-.18,.092,.010,.092).rotation.x=Math.PI/2;
   break;
 case 'water': {
   const liquid=material(0x89976d,.15,.32),capMat=material(0xc1bba0,.15,.48);
   tube(g,liquid,0,.12,0,.119,.228,.115);
   ball(g,liquid,0,.219,0,.112,.089,.112);
   g.userData.cap=tube(g,capMat,0,.267,0,.054,.040,.054);
   for(let y=.056;y<.21;y+=.127)tube(g,blue,0,y,0,.122,.011,.116);
   label(g,'ALMOND','#d8d0a8','#393c2d',.099,.067,0,.135,.062);
   break;}
 case 'tin':
   tube(g,can,0,.044,0,.14,.086,.14);
   tube(g,steel,0,.088,0,.146,.012,.146);
   tube(g,steel,0,.005,0,.146,.012,.146);
   g.userData.tab=cube(g,steel,0,.097,.014,.042,.007,.049);
   label(g,'FOOD','#814b39','#f6e9c7',.11,.055,0,.045,.072);
   break;
 case 'pistolAmmo':
 case 'rifleAmmo':
 case 'shell':
   for(let i=0;i<4;i++){
     const x=(i-1.5)*.027;
     tube(g,material(0x82443e,.13,.46),x,.049,0,.024,.079,.024);
     tube(g,material(0xa98d47,.69,.33),x,.013,0,.026,.023,.026);
   }
   break;
 case 'battery':
   tube(g,material(0x507349,.25,.42),0,.070,0,.054,.14,.054);
   tube(g,steel,0,.145,0,.026,.017,.026);break;
 case 'marker':
   tube(g,material(0xe6b94b,.25,.39),0,.081,0,.039,.16,.039);
   tube(g,black,0,.155,0,.042,.027,.042);
   break;
 }
 return g;
}

function creatureModel(variant){
 const g=new T.Group(),arms=[],legs=[],stalker=variant===1;
 const hide=material(stalker?0x4c4e39:0x34423a,0,.88),rib=material(stalker?0x757765:0x536451,0,.67);
 const height=stalker?.93:.36,span=stalker?.75:.58;
 ball(g,hide,0,height,-.08,.58,stalker?.59:.36,1.21);
 ball(g,hide,0,height+.02,.50,.41,.34,.47);
 ball(g,black,0,height-.04,.69,.26,.14,.25);
 for(const side of [-1,1]){
   ball(g,rib,side*.148,height+.11,.61,.084,.049,.048);
   for(let i=0;i<4;i++){
     const ridge=cap(g,rib,side*.20,height+.15,-.39+i*.18,.16,.27,.115);ridge.rotation.z=side*.77;
   }
   for(let row=0;row<(stalker?2:4);row++){
     const leg=new T.Group(),z=(row-(stalker?.5:1.5))*span*(stalker?1:.48);
     leg.position.set(side*.22,height-.12,z);g.add(leg);
     cap(leg,hide,side*.15,-height*.23,0,.19,height*.57,.17).rotation.z=side*.89;
     cap(leg,rib,side*(stalker?.34:.43),-height*.67,.11,.13,height*.65,.16).rotation.z=-side*.32;
     ball(leg,black,side*(stalker?.37:.46),-height*.94,.18,.19,.082,.23);
     (row%2?legs:arms).push(leg);
   }
 }
 return {g,arms,legs};
}

export function actorModel(kind,variant=0){
 if(kind==='npc'&&variant>0)return creatureModel(variant);
 const g=new T.Group(),arms=[],legs=[];
 const isHuman=kind==='human',skin=isHuman?material(0x836e4f,0,.71):bone;
 const cloth=isHuman?olive:[shade,material(0x504138,0,.9),material(0x333849,0,.78)][variant];
 const torso=cap(g,cloth,0,.99,0,isHuman?1.14:.65,isHuman?.77:1.07,.70);
 torso.rotation.x=-.09;
 const neck=cap(g,skin,0,isHuman?1.37:1.75,0,.32,.35,.37);
 if(isHuman){
   ball(g,olive,0,1.58,-.021,.41,.41,.36);
   ball(g,skin,0,1.56,.094,.25,.26,.15);
   cube(g,black,0,1.57,.157,.267,.086,.038);
   cube(g,black,0,1.06,-.23,.38,.53,.25);
   for(const s of [-1,1])cube(g,steel,s*.12,1.10,-.362,.035,.39,.013);
 }else{
   neck.rotation.x=.17;
   ball(g,bone,0,1.96,.036,variant===1?.33:.232,.36,.245);
   if(variant===2)for(const s of [-1,1]){
     cap(g,cloth,s*.145,2.01,.06,.12,.21,.14).rotation.z=s*.36;
     ball(g,material(0xa2bfa8,.2,.41),s*.056,1.997,.139,.025,.039,.022);
   }
   if(variant===1)for(const s of [-1,1])cap(g,cloth,s*.26,1.44,0,.4,.32,.36);

   ball(g,shade,0,1.905,.139,.136,.213,.073);
   for(const side of [-1,1])for(let i=0;i<5;i++){
     const rib=cap(g,bone,side*.113,1.06+i*.064,.092,.29,.064,.19);
     rib.rotation.z=side*.45;
   }
 }
 for(const sign of [-1,1]){
   const arm=new T.Group();arm.position.set(sign*(isHuman?.245:.178),isHuman?1.28:1.52,0);g.add(arm);
   cap(arm,cloth,0,-(isHuman?.12:.18),0,isHuman?.33:.23,isHuman?.34:.50,.28);
   cap(arm,skin,0,-(isHuman?.41:.64),.014,isHuman?.25:.19,isHuman?.38:.60,.23);
   ball(arm,black,0,-(isHuman?.56:.92),.018,.118,.17,.12);
   const leg=new T.Group();leg.position.set(sign*.115,isHuman?.77:.92,0);g.add(leg);
   cap(leg,black,0,-.21,0,isHuman?.38:.27,isHuman?.49:.56,.32);
   cap(leg,black,0,-(isHuman?.59:.72),0,.26,.45,.25);
   cube(leg,black,0,-(isHuman?.72:.9),.044,.127,.10,.23);
   arms.push(arm);legs.push(leg);
 }
 if(!isHuman)g.scale.setScalar(variant===1?1.32:variant===2?1.18:1.23);
 return {g,arms,legs};
}

export function handsModel(entity=false){
 const group=new T.Group();
 const fabric=material(entity?0x202b24:0x3b3b31,0,.93);
 const leather=material(entity?0x171e19:0x222523,.04,.81);
 const seams=material(entity?0x3c453b:0x44473d,0,.90);
 for(const side of [-1,1]){
   const x=side===1?.114:-.088,z=side===1?.07:-.20,y=side===1?-.13:-.083;
   const hand=new T.Group();group.add(hand);group.userData[side===1?'right':'left']=hand;
   const wrist=cap(hand,fabric,x,y-.038,z+.158,.243,entity?.57:.36,.253);
   wrist.rotation.set(1.36,0,side*.12);
   const cuff=tube(hand,seams,x,y-.02,z+.055,.118,.058,.111);cuff.rotation.x=Math.PI*.48;
   const palm=ball(hand,leather,x,y,z,.139,.078,.176);palm.rotation.y=side*.12;
   for(let finger=0;finger<4;finger++){
     const px=x+(finger-1.5)*.026,len=entity?.126:.068;
     const joint=cap(hand,leather,px,y+.014,z-.068,.05,len,.05);joint.rotation.x=1.40+(finger%3)*.19;
     const pad=ball(hand,seams,px,y+.042,z-.083,.024,.011,.029);pad.rotation.x=.29;
     const tip=ball(hand,leather,px,y+.005,z-.096-(entity?.055:.015),.025,.064,.027);tip.rotation.x=.58;
   }
   const thumb=cap(hand,leather,x-side*.075,y+.013,z-.02,.061,.079,.067);thumb.rotation.set(.86,0,side*.59);
 }
 return group;
}

export function disposeModel(root){
 root.traverse(part=>{if(part.userData.uniqueGeometry)part.geometry.dispose();});
 root.userData.privateMaterial?.dispose();
 root.removeFromParent();
}
