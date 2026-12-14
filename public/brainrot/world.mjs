import * as T from 'three';

export const limits={left:-68,right:94,depth:61};
export const redPath=[[-62,0],[89,0]];
// The courtyard reference uses two quarter-circle bends near the entrance.
const laneOffset=8, radius=3, turnX=-46;
const firstBend=Array.from({length:13},(_,i)=>{
 const theta=Math.PI/2-i*Math.PI/24;
 return [turnX+radius*Math.cos(theta),laneOffset-radius+radius*Math.sin(theta)];
});
const secondBend=Array.from({length:13},(_,i)=>{
 const theta=Math.PI+i*Math.PI/24;
 return [turnX+2*radius+radius*Math.cos(theta),radius+radius*Math.sin(theta)];
});
export const greenPath=[[-62,laneOffset],...firstBend,...secondBend,[89,0]];
export const baseScale={x:1.28,y:1.25,z:1.25};
export const bases=Array.from({length:8},(_,i)=>({x:-33+Math.floor(i/2)*34,z:(i%2?1:-1)*35,dir:i%2?1:-1}));

export function buildDistrict(scene,{box,mesh,sign}){
 const ground=new T.Mesh(new T.BoxGeometry(170,.5,127),new T.MeshStandardMaterial({color:0x54b74b,roughness:1}));
 ground.position.set(13,-.28,0);scene.add(ground);
 box(0x757e83,13,.005,0,158,.07,15);
 box(0x9c3e43,13,.055,0,152,.06,6.3);
 // Clip the green ribbon at the paved red strip so the two edges never cross.
 const edge=(i,side)=>{
   const [x,z]=greenPath[i],a=greenPath[Math.max(i-1,0)],b=greenPath[Math.min(i+1,greenPath.length-1)];
   const dx=b[0]-a[0],dz=b[1]-a[1],span=Math.hypot(dx,dz);
   return [x-dz/span*2.13*side,z+dx/span*2.13*side];
 };
 const polygon=[...greenPath.map((_,i)=>edge(i,1)),...greenPath.map((_,i)=>edge(i,-1)).reverse()];
 const clipped=[];
 for(let i=0;i<polygon.length;i++){
   const a=polygon[i],b=polygon[(i+1)%polygon.length],threshold=3.36;
   if(a[1]>=threshold)clipped.push(a);
   if((a[1]>=threshold)!==(b[1]>=threshold))clipped.push([T.MathUtils.lerp(a[0],b[0],(threshold-a[1])/(b[1]-a[1])),threshold]);
 }
 const outline=new T.Shape(clipped.map(([x,z])=>new T.Vector2(x,-z)));
 const surface=new T.Mesh(new T.ShapeGeometry(outline),new T.MeshStandardMaterial({color:0x299575,roughness:.82,side:T.DoubleSide}));
 surface.rotation.x=-Math.PI/2;surface.position.y=.084;scene.add(surface);
 for(const z of [-3.3,3.3])box(0xf5b99b,13,.10,z,151,.03,.12);
 for(const side of [-1,1]){
   box(0x536761,13,.89,side*59.4,163,1.78,.68);
   box(0xa4aa8d,13,1.82,side*59.4,163,.16,.84);
   for(let x=-62;x<90;x+=8)box(0x56666c,x,1.04,side*59.4,.42,2.08,.90);
   for(let i=0;i<12;i++){
     const x=-70+i*14.8;
     const hill=mesh('diamond',i%2?0x577875:0x67857b,x,-.45,side*(67+(i%3)*4),27,8+(i%5)*3,15);
     hill.rotation.y=i*.53;
   }
 }
 const grey=0x687079, dark=0x252f3a, trim=0xe4e8ec, warm=0xffe0a5, roofs=[];
 const glass=new T.MeshPhysicalMaterial({color:0x82b5bd,transparent:true,opacity:.17,roughness:.18,metalness:.10,depthWrite:false});
 for(const [i,{x,z,dir}] of bases.entries()){
   const building=new T.Group();scene.add(building);
   building.scale.set(baseScale.x,baseScale.y,baseScale.z);
   building.position.set(x*(1-baseScale.x),0,z*(1-baseScale.z));
   const construct=(...args)=>{if(args.length===7)args.push(building);return box(...args);};
   const front=z-dir*6.7;
   construct(0x565f63,x,.14,z,20,.28,13.5);
   construct(0x3e565e,x,.3,z,19.7,.055,13.2);
   construct(0xa63834,x,.343,z,3.1,.031,13.1);
   const back=z+dir*6.58;
   construct(dark,x,.52,back,19.7,.47,.32);
   construct(dark,x,3.56,back,19.7,.59,.32);
   for(const y of [.79,3.21])construct(trim,x,y,back,18.6,.13,.35);
   for(const dx of [-9.25,0,9.25])construct(trim,x+dx,2,back,.13,2.55,.37);
   construct(trim,x,2,back,18.45,2.32,.1).material=glass;

   for(const side of [-1,1]){
     const xx=x+side*9.72;
     construct(dark,xx,.6,z,.4,.64,13.2);
     construct(dark,xx,3.62,z,.4,.62,13.2);
     for(const zz of [z-6.5,z,z+6.5])construct(grey,xx,1.97,zz,.51,3.75,.4);
     for(const zz of [z-3.22,z+3.22]){
       const pane=construct(trim,xx,2.08,zz,.12,2.45,6.03);pane.material=glass;
       for(const y of [.87,3.27])construct(trim,xx,y,zz,.21,.085,6.22);
     }
     construct(dark,x+side*8.17,1.82,front,3.1,3.22,.3);
     for(const y of [.55,3.10])construct(trim,x+side*8.17,y,front-dir*.17,2.8,.072,.12);
   }
   for(const xx of [x-6.48,x+6.48])construct(grey,xx,1.96,front,.45,3.75,.44);
   construct(dark,x,3.47,front,13.4,.48,.45);
   construct(0x75482d,x,3.68,front-dir*.34,8.6,.96,.21);
   sign(i===0?'自分の基地':'基地 '+(i+1),x,3.64,front-dir*.28,5.8,'#ffead3',building);
   const roof=new T.Group();building.add(roof);
   construct(0x4a626f,x,3.98,z,20.55,.36,14.15,roof);
   construct(0x8096a0,x,4.23,z,20.8,.14,14.35,roof);
   for(let k=-4;k<=4;k++)construct(0x58707c,x+k*2.1,4.31,z,.06,.052,13.7,roof);
   for(const dx of [-5,5])for(const dz of [-4.2,0,4.2])construct(warm,x+dx,3.74,z+dz,1.16,.09,.29,roof);
   roofs.push(roof);
   for(const side of [-1,1])for(let slot=0;slot<5;slot++)if(i!==0){
     const xx=x+side*3.45, zz=z-4+slot*1.86;
     construct(0x344750,xx,.39,zz,1.85,.12,1.31);
     construct(0x7c9498,xx,.46,zz,1.70,.036,1.18);
     construct(0x72b389,xx-side*1.31,.342,zz,.76,.029,1.11);
   }
   construct(0x2b3b45,x,2.75,z+dir*6.36,7.2,.42,.21);
   for(let n=-4;n<=4;n++)construct(0x627d80,x+n*.72,2.75,z+dir*6.23,.5,.065,.06);
   construct(0xa79c8b,x,.25,front-dir*.32,4.2,.10,.58);
   construct(0x90999b,x,.045,front-dir*2.4,6.7,.08,3.7);
   construct(0x43cc53,x,.106,front-dir*2.4,6.25,.032,3.2);
   const collectLabel=sign('COLLECT ZONE',x,.15,front-dir*2.4,4.1,'#eaffeb',building);
   // The scene sign remains legible from the approach while the pad stays flush.
   collectLabel.position.y=.50;

 }
 for(let i=0;i<27;i++){
   const x=-65+i*6.1;
   for(const dir of [-1,1]){
     const z=dir*(56+(i%2)*2);
     mesh('cyl',0x675243,x,.93,z,.42,1.9,.42);
     for(let k=0;k<3;k++)mesh('cone',[0x3d6552,0x4d735e,0x548167][k],x,2.14+k*.71,z,2.8-k*.55,2.2,2.8-k*.55);
   }
 }
 for(const x of [-56,-24,9,43,77])for(const z of [-13,13]){
   mesh('cyl',dark,x,2,z,.14,4,.14);
   box(0x324858,x,4,z,.55,.14,.42);
   box(warm,x,3.91,z,.45,.08,.30);
 }
 return {ground,roofs};
}

export function districtWalkable(x,z){
 for(const base of bases){
   const dx=Math.abs(x-base.x)/baseScale.x,dz=(z-base.z)*base.dir/baseScale.z;
   if(dx>10.1||dz< -7.1||dz>7.08)continue;
   if(dx>9.35||dz>6.25||dz< -6.28&&dx>6.16)return false;
 }
 return true;
}
