import * as T from 'three';

const smooth=(value,start,end)=>{
 const t=T.MathUtils.clamp((value-start)/(end-start),0,1);
 return t*t*(3-2*t);
};

export function createMedAnimation(parent){
 const root=new T.Group(),kit=new T.Group(),lid=new T.Group();
 const bottle=new T.Group(),patch=new T.Group(),roll=new T.Group(),wrap=new T.Group();
 root.add(kit,bottle,patch,roll,wrap);kit.add(lid);parent.add(root);root.visible=false;
 const material=(color,roughness=.72)=>new T.MeshStandardMaterial({color,roughness});
 const fabric=material(0x733432),lining=material(0x322e29),white=material(0xe2dfc7),tape=material(0xc6a28a);
 const green=material(0x40ba53,.36),cap=material(0x254d38,.55);
 function mesh(group,geometry,mat,x,y,z){
   const object=new T.Mesh(geometry,mat);object.position.set(x,y,z);group.add(object);return object;
 }
 function box(group,mat,x,y,z,w,h,d){return mesh(group,new T.BoxGeometry(w,h,d),mat,x,y,z);}
 kit.position.set(-.085,-.225,-.53);
 box(kit,fabric,0,0,0,.225,.052,.154);
 box(kit,lining,0,.026,0,.203,.004,.133);
 lid.position.set(0,.026,-.077);
 box(lid,fabric,0,.007,.077,.225,.018,.154);
 box(lid,white,0,.017,.077,.053,.002,.017);
 box(lid,white,0,.018,.077,.017,.002,.053);
 mesh(bottle,new T.CylinderGeometry(.024,.027,.084,18),green,0,0,0);
 mesh(bottle,new T.CylinderGeometry(.013,.013,.025,16),cap,0,.048,0);
 box(bottle,white,0,.003,.025,.029,.034,.003);
 box(patch,tape,0,0,0,.054,.006,.025);
 box(patch,white,0,.003,0,.022,.006,.020);
 const spool=mesh(roll,new T.CylinderGeometry(.023,.023,.033,18),white,0,0,0);
 spool.rotation.z=Math.PI/2;
 mesh(roll,new T.TorusGeometry(.012,.004,8,16),lining,.017,0,0).rotation.y=Math.PI/2;
 const turns=[];
 for(let i=0;i<8;i++){
   const loop=mesh(wrap,new T.TorusGeometry(.034,.006,6,20),white,0,0,-i*.008);
   turns.push(loop);
 }
 const liquid=Array.from({length:7},()=>mesh(root,new T.SphereGeometry(.005,6,4),green,0,0,0));
 function pose(progress,now,poseHands){
   root.visible=true;
   const open=smooth(progress,.03,.19),drop=smooth(progress,.91,1);
   kit.position.y=-.36+open*.135-drop*.20;
   lid.rotation.x=-open*1.92*(1-drop);
   const wrist=[.100,-.155,-.55];
   const armPivot=[.116,-.187,-.485];
   const spill=smooth(progress,.21,.37)*(1-smooth(progress,.48,.55));
   bottle.position.set(-.085+spill*.19,kit.position.y+.065+spill*.21,-.53);
   bottle.rotation.z=spill*2.15;
   bottle.visible=progress<.56;
   for(const [i,droplet] of liquid.entries()){
     const fall=(now*.008+i/liquid.length)%1;
     droplet.visible=progress>.34&&progress<.50;
     droplet.position.set(.067+fall*.033,-.045-fall*.129,-.55+Math.sin(i*1.8)*.012);
   }
   const stick=smooth(progress,.55,.68);
   patch.position.set(-.075+stick*.175,-.210+stick*.066,-.55);
   patch.visible=progress>.53;
   wrap.position.set(...armPivot);
   wrap.rotation.x=-.47;
   const wind=smooth(progress,.72,.95);
   for(const [i,loop] of turns.entries())loop.visible=wind>(i+1)/9;
   const angle=wind*Math.PI*4;
   roll.position.set(armPivot[0]+Math.cos(angle)*.061,armPivot[1]+Math.sin(angle)*.052,armPivot[2]+.025-wind*.08);
   roll.rotation.x=angle;
   roll.visible=progress>.71&&progress<.98;
   const active=[-.099,kit.position.y+.048,-.44];
   const motions=[
     [bottle.position,.12,.21],
     [patch.position,.52,.59],
     [roll.position,.68,.76]
   ];
   for(const [target,start,end] of motions){
     const blend=smooth(progress,start,end);
     for(const [axis,value] of target.toArray().entries())active[axis]=T.MathUtils.lerp(active[axis],value,blend);
   }
   poseHands(wrist,active);
 }
 return {root,pose};
}
