import * as T from 'three';
import {laneX,lip,rampY,snowY} from './course.mjs';
const material=(color,roughness=.65,metalness=0)=>new T.MeshStandardMaterial({color,roughness,metalness});
const snow=material(0xf0f7ff,.91),ice=material(0xd1edf6,.42),trim=material(0x49dbea,.50,.22),steel=material(0x273c50,.59,.29);
const dark=material(0x132337),sand=material(0xedac65),visor=material(0x193c58,.18,.55),bib=material(0xf3f9fb),glove=material(0x202934);
const cube=new T.BoxGeometry(1,1,1);
function box(parent,m,x,y,z,w,h,d){
 const o=new T.Mesh(cube,m);o.position.set(x,y,z);o.scale.set(w,h,d);o.castShadow=o.receiveShadow=true;parent.add(o);return o;
}
function strip(group,m,cx,width,a,b,dy,y){
 const geometry=new T.BufferGeometry(),values=[],indices=[];
 for(let i=0;i<=100;i++){
   const z=a+(b-a)*i/100;
   values.push(cx-width/2,y(z)+dy,-z,cx+width/2,y(z)+dy,-z);
   if(i){const j=(i-1)*2;indices.push(j,j+1,j+2,j+1,j+3,j+2);}
 }
 geometry.setAttribute('position',new T.Float32BufferAttribute(values,3));geometry.setIndex(indices);geometry.computeVertexNormals();
 const mesh=new T.Mesh(geometry,m);mesh.receiveShadow=true;group.add(mesh);
}
function mountain(group,x,z,width,h,seed){
 const g=new T.ConeGeometry(width,h,7,3);g.translate(0,h/2,0);
 const p=g.attributes.position,color=[];
 for(let j=0;j<p.count;j++){
   const py=p.getY(j),px=p.getX(j),pz=p.getZ(j),wave=1+Math.sin(px*.21+pz*.38+py*.36+seed)*.18;
   p.setXYZ(j,px*wave,py+Math.sin(px*.31+pz*.18+seed)*Math.min(3,py*.13),pz*wave);
   const c=py>h*.63+Math.sin(px*.7+pz*.19)*h*.13?new T.Color(0xe0edfa):new T.Color(0x58748f);
   c.multiplyScalar(.82+.18*wave);color.push(c.r,c.g,c.b);
 }
 g.setAttribute('color',new T.Float32BufferAttribute(color,3));g.computeVertexNormals();
 const mountain=new T.Mesh(g,new T.MeshStandardMaterial({vertexColors:true,flatShading:true}));mountain.position.set(x,-31,z);group.add(mountain);
}
export function buildVenue(scene,count){
 const group=new T.Group();scene.add(group);
 box(group,snow,0,-30,-105,350,2,425);
 for(let i=0;i<32;i++){
   const a=i*Math.PI*2/32,r=183+18*(i%5);
   mountain(group,Math.sin(a)*r,-105+Math.cos(a)*r,21+(i*17%24),40+(i*37%80),i);
 }
 for(let lane=0;lane<count;lane++){
   const x=laneX(lane,count);
   strip(group,ice,x,6.9,0,lip,0,rampY);
   strip(group,snow,x,7.86,lip,lip+171,0,snowY);
   for(const side of [-1,1]){
     strip(group,trim,x+side*3.36,.10,0,lip,.12,rampY);
     strip(group,steel,x+side*3.52,.17,0,lip,.61,rampY);
     strip(group,ice,x+side*1.12,.055,0,lip,.024,rampY);
     strip(group,trim,x+side*3.85,.075,lip,lip+153,.019,snowY);
     for(let z=0;z<lip;z+=3.85)box(group,steel,x+side*3.51,rampY(z)+.35,-z,.08,.70,.10);
     for(let z=13;z<lip;z+=8){
       const height=rampY(z)+28;
       box(group,steel,x+side*2.8,-28+height/2,-z,.42,height,.44);
       box(group,steel,x,rampY(z)-.66,-z,6,.38,.46);
     }
     for(let d=40;d<=140;d+=10){
       const z=lip+d;
       box(group,d%20===0?sand:trim,x+side*3.65,snowY(z)+.24,-z,.14,.52,.12);
     }
   }
   box(group,steel,x,rampY(0)-.34,.6,7.7,.70,5.2);
   for(const side of [-1,1])box(group,trim,x+side*2.7,rampY(0)+1,.65,.18,2.1,.22);
   box(group,steel,x,rampY(0)+2.1,.65,5.6,.18,.27);
 }
 const end=snowY(lip+156);
 box(group,ice,0,end-.35,-226,count*8+13,.70,22);
 box(group,dark,0,end+2,-236,count*8+12,4.7,6);
 box(group,visor,0,end+2,-232.9,count*8+9,2.16,.22);
 const audience=Array.from({length:6},(_,i)=>material([0x60ccd9,0xffa572,0x6b85cd,0xe4eefa,0xb3494e,0x69787d][i]));
 for(const side of [-1,1]){
   const x=side*(count*4+6);
   for(let row=0;row<6;row++){
     box(group,steel,x+side*row*.52,end+.28*row-.14,-190,1.15,.65,29);
     for(let n=0;n<32;n++)if((row*7+n*11)%5!==0){
       const o=box(group,audience[(row*13+n*7)%6],x+side*row*.52,end+.28*row+.55,-204+n*.87,.29,.50,.28);
       o.castShadow=false;
     }
   }
   for(const z of [-174,-218]){
     box(group,steel,x,end+5.9,z,.24,12,.28);
     box(group,bib,x,end+12,z,2.45,.85,.35);
     box(group,trim,x+side*1.8,end+1.9,z,.17,3.8,.18);
   }
 }
 return group;
}
const ball=new T.SphereGeometry(1,14,10);
function limb(group,m,x,y,z,sx,sy,sz){
 const piece=new T.Mesh(ball,m);piece.position.set(x,y,z);piece.scale.set(sx,sy,sz);
 piece.castShadow=true;group.add(piece);return piece;
}
function pivot(group,x,y,z){
 const o=new T.Group();o.position.set(x,y,z);group.add(o);return o;
}
export function skier(scene,index){
 const root=new T.Group();scene.add(root);
 const torso=pivot(root,0,.78,0),suit=material([0xdb573f,0x397eb3,0xaf5dbe,0xe89e39][index%4]);
 limb(torso,suit,0,.24,0,.29,.43,.19);
 box(torso,bib,0,.31,.133,.43,.30,.13);
 limb(torso,suit,0,.74,-.03,.19,.22,.20);
 limb(torso,visor,0,.755,-.165,.18,.101,.085);
 const boots=[],legs=[],arms=[],boardMaterial=material(0x38d5de,.33,.32);
 for(const side of [-1,1]){
   const leg=pivot(root,side*.14,.74,0),knee=pivot(leg,0,-.31,0);
   limb(leg,suit,0,-.14,0,.113,.20,.113);
   limb(knee,suit,0,-.16,0,.092,.21,.091);
   const arm=pivot(torso,side*.27,.48,0);
   limb(arm,suit,0,-.13,0,.087,.22,.08);
   limb(arm,glove,0,-.34,0,.072,.14,.075);
   arms.push(arm);legs.push([leg,knee]);
   const ski=pivot(root,side*.145,0,0);
   box(ski,boardMaterial,0,.038,-.19,.13,.055,2.08);
   box(ski,boardMaterial,0,.07,-1.24,.125,.055,.19).rotation.x=-.24;
   box(ski,dark,0,.12,0,.13,.15,.33);
   boots.push(ski);
 }
 return {root,boardMaterial,pose(p,dt){
   const air=p.phase==='air',crash=p.phase==='crash',cheer=p.phase==='cheer';
   const blend=1-Math.exp(-dt*12);
   torso.rotation.x=T.MathUtils.lerp(torso.rotation.x,air?-.92-p.lean*.25:cheer?.03:-.44-p.lean*.12,blend);
   root.rotation.z=T.MathUtils.lerp(root.rotation.z,crash?1.34:p.x*.025,blend);
   root.rotation.x=T.MathUtils.lerp(root.rotation.x,air?.09:crash?.50:0,blend);
   for(let i=0;i<2;i++){
     const side=i===0?-1:1,[leg,knee]=legs[i];
     leg.rotation.x=T.MathUtils.lerp(leg.rotation.x,air?.08:cheer?0:.38,blend);
     knee.rotation.x=T.MathUtils.lerp(knee.rotation.x,air?0:cheer?-.01:-.72,blend);
     boots[i].rotation.y=T.MathUtils.lerp(boots[i].rotation.y,air?-side*.29:0,blend);
     arms[i].rotation.x=T.MathUtils.lerp(arms[i].rotation.x,cheer?-2.5:air?.9:.43,blend);
     arms[i].rotation.z=T.MathUtils.lerp(arms[i].rotation.z,side*(cheer?.6:air?.30:.13),blend);
   }
 }};
}
