import {dressExpansion} from './avatar-shapes.mjs';
import * as T from 'three';

export function makeOriginalSuit(suit,design,color,{mat,box,rounded,sphere},skeleton=false){
   const limbs=[];
   const shell=design.shell, trim=0x26313d;
   color=design.accent??color;
   function capsule(radius,length,c,x,y,z,owner){
     const mesh=new T.Mesh(new T.CapsuleGeometry(radius,length,5,12),mat(c));
     mesh.position.set(x,y,z);owner.add(mesh);return mesh;
   }
   const pelvis=skeleton?bone('pelvis',suit,0,1.02,0):suit;
   const spine=skeleton?bone('spine_02',pelvis,0,.23,0):suit;
   const chest=skeleton?bone('spine_03',spine,0,.22,0):suit;
   const neck=skeleton?bone('neck_01',chest,0,.32,0):suit;
   const head=skeleton?bone('head',neck,0,.19,0):suit;
   const yRoot=1.02,yChest=1.47,yHead=1.98;
   function bone(name,parent,x,y,z){
     const node=new T.Bone();node.name=name;node.position.set(x,y,z);parent.add(node);return node;
   }
   function moveParts(group,items,shift){
     if(!skeleton)return;
     for(const item of items){group.add(item);item.position.y-=shift;}
   }
   const torso=capsule(.30,.46,trim,0,1.37,0,suit);torso.scale.set(1.13,1.02,.62);
   rounded(.53,.43,.14,shell,0,1.49,.151,suit);
   rounded(.47,.12,.124,shell,0,1.22,.144,suit);
   for(const y of [1.18,1.245])box(.31,.012,.020,trim,0,y,.214,suit);
   box(.057,.24,.019,color,.17,1.48,.23,suit,.20);
   rounded(.61,.09,.29,trim,0,1.11,0,suit);
   rounded(.224,.122,.046,0x283532,-.055,1.51,.247,suit);
   for(let n=0;n<3;n++)box(.045,.012,.014,n===0?0x96b792:0x5e7262,-.112+n*.057,1.538,.277,suit,.41);
   for(const s of [-1,1]){
     rounded(.079,.37,.068,0x515457,s*.211,1.37,.136,suit).rotation.z=s*.12;
     rounded(.172,.053,.076,color,s*.20,1.123,.10,suit);
   }
   rounded(.47,.43,.247,0x383f44,0,1.49,-.237,suit);
   rounded(.272,.19,.068,0x505458,0,1.54,-.386,suit);
   box(.23,.028,.02,color,0,1.567,-.429,suit,.37);
   for(const x of [-.192,.192])capsule(.055,.29,0x777a77,x,1.47,-.314,suit);
   capsule(.22,.14,0x2c3f4b,0,.99,0,suit).scale.set(1.2,.68,.85);
   capsule(.095,.12,0x203440,0,1.79,0,suit);
   if(design.variant){
     dressExpansion(suit,design,{mat,box,rounded,sphere});
     for(const part of suit.children)if(part.isMesh&&part.position.y>1.16&&part.position.y<1.8){part.position.x*=design.width;part.scale.x*=design.width;}
   }else{
   const helmet=sphere(.241,shell,0,1.98,.007,suit);helmet.scale.set(.98,1.13,1);
   if(design.shape===1)rounded(.41,.09,.19,shell,0,2.108,.157,suit);
   if(design.shape===2){
     rounded(.076,.146,.085,trim,.192,2.066,.117,suit);
     box(.016,.047,.024,color,.229,2.078,.141,suit,1.1);
   }
   sphere(.216,design.visor,0,1.985,.177,suit).scale.set(.94,.58,.52);
   const glint=sphere(.110,0x8abfd9,-.036,2.027,.262,suit,.35);
   glint.scale.set(1.12,.078,.105);glint.rotation.z=-.055;
   for(const side of [-1,1]){
     const cap=sphere(.061,0x303341,side*.219,1.965,.013,suit);cap.scale.set(.69,1.16,.96);
     box(.061,.043,.032,0xe8c380,side*.157,1.52,.245,suit,.31);
   }
   if(design.shape>=3){
     if(design.shape===3){
       rounded(.32,.092,.14,0x25313d,0,2.085,.20,suit);
       for(const x of [-.097,.097])sphere(.04,color,x,2.085,.28,suit,.28);
     }else if(design.shape===4){
       rounded(.17,.080,.14,0x243749,0,1.897,.244,suit);
       for(const x of [-.139,.139])sphere(.044,color,x,1.899,.227,suit,.14);
     }else if(design.shape===5){
       for(const x of [-.187,.187])rounded(.049,.221,.224,color,x,2.012,.059,suit);
       box(.23,.021,.035,color,0,2.173,.133,suit,.29);
     }else if(design.shape===6){
       rounded(.31,.12,.146,color,0,2.138,.102,suit);
       sphere(.050,0xd6eeff,.09,2.14,.188,suit,.45);
     }else{
       rounded(.15,.18,.148,color,.16,1.913,.19,suit);
       box(.031,.089,.042,0x263744,.22,2.16,.04,suit);
     }
     box(.16,.025,.035,color,-.14,1.59,.24,suit,.27);
   }
   }
   for(const part of [...suit.children]){
     if(!part.isMesh)continue;
     if(part.position.y>=1.82)moveParts(head,[part],yHead);
     else if(part.position.y>=1.15)moveParts(chest,[part],yChest);
     else moveParts(pelvis,[part],yRoot);
   }
   for(const s of [-1,1]){
     const side=s>0?'l':'r';
     const width=design.width??1;
     const leg=skeleton?bone('thigh_'+side,pelvis,s*.17*width,0,0):new T.Group();
     if(!skeleton){leg.position.set(s*.17*width,1.02,0);suit.add(leg);}
     capsule(.106*width,.27,shell,0,-.216,0,leg);
     const knee=skeleton?bone('calf_'+side,leg,0,-.43,0):new T.Group();if(!skeleton){knee.position.y=-.43;leg.add(knee);}
     capsule(.087*width,.29,design.variant?shell:0x354b59,0,-.209,0,knee);
     box(.17,.16,.11,0x4f6473,0,.01,.073,knee);
     const ankle=skeleton?bone('foot_'+side,knee,0,-.456,0):new T.Group();if(!skeleton){ankle.position.y=-.456;knee.add(ankle);}
     if(skeleton)bone('ball_'+side,ankle,0,-.09,.18);
     rounded(.183,.145,.31,0x31383b,0,-.047,.083,ankle);
     rounded(.186,.031,.32,0x202322,0,-.124,.087,ankle);
     for(let bar=0;bar<3;bar++)box(.102,.012,.013,0x666a61,0,.02,.063+bar*.037,ankle);
     const arm=skeleton?bone('upperarm_'+side,chest,s*.36*width,.20,0):new T.Group();if(!skeleton){arm.position.set(s*.36*width,1.67,0);suit.add(arm);}
     rounded(.239,.227,.29,shell,0,-.01,0,arm);
     box(.176,.028,.025,color,0,-.035,.152,arm,.22);
     capsule(.081,.19,trim,0,-.16,0,arm);
     const elbow=skeleton?bone('lowerarm_'+side,arm,0,-.31,0):new T.Group();if(!skeleton){elbow.position.y=-.31;arm.add(elbow);}
     if(skeleton)bone('hand_'+side,elbow,0,-.30,.028);
     capsule(.069*width,.17,design.variant?shell:0x344d58,0,-.14,0,elbow);
     capsule(.06,.08,0x172b37,0,-.30,.028,elbow);
     limbs.push({leg,knee,ankle,arm,elbow,s});
   }
   return limbs;
}

const materialCache=new Map(),geometryCache=new Map();
function materialFor(color,glow=0){
 const key=color+':'+glow;
 if(!materialCache.has(key))materialCache.set(key,new T.MeshStandardMaterial({color,roughness:.58,metalness:.24,emissive:glow?color:0,emissiveIntensity:glow}));
 return materialCache.get(key);
}
function primitive(key,construct,c,x,y,z,parent,glow=0){
 if(!geometryCache.has(key))geometryCache.set(key,construct());
 const mesh=new T.Mesh(geometryCache.get(key),materialFor(c,glow));
 mesh.position.set(x,y,z);mesh.castShadow=mesh.receiveShadow=true;parent.add(mesh);return mesh;
}
const primitives={
 mat:materialFor,
 box(w,h,d,c,x,y,z,parent,glow){
   return primitive('b:'+ [w,h,d],()=>new T.BoxGeometry(w,h,d),c,x,y,z,parent,glow);
 },
 rounded(w,h,d,c,x,y,z,parent,glow){
   return primitive('r:'+ [w,h,d],()=>{
     const bevel=Math.min(w,h,d)*.15,hw=w/2-bevel,hh=h/2-bevel;
     const shape=new T.Shape();
     shape.moveTo(-hw,-hh);shape.lineTo(hw,-hh);shape.lineTo(hw,hh);shape.lineTo(-hw,hh);shape.closePath();
     return new T.ExtrudeGeometry(shape,{depth:d-2*bevel,bevelSize:bevel,bevelThickness:bevel,bevelSegments:3,curveSegments:3}).translate(0,0,-d/2+bevel);
   },c,x,y,z,parent,glow);
 },
 sphere(radius,c,x,y,z,parent,glow){
   return primitive('s:'+radius,()=>new T.SphereGeometry(radius,20,14),c,x,y,z,parent,glow);
 },
};
export function originalSuitModel(design,accent=0x7de3df){
 const frame=new T.Group();
 makeOriginalSuit(frame,design,accent,primitives,true);
 return frame;
}
