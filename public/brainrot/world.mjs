import * as T from 'three';

export const limits={left:-68,right:94,depth:50};
export const redPath=[[-62,0],[89,0]];
export const greenPath=[[-62,15],[-38,15],[-38,0],[89,0]];
export const bases=Array.from({length:8},(_,i)=>({x:-33+Math.floor(i/2)*34,z:(i%2?1:-1)*27,dir:i%2?1:-1}));

function pavement(){
 const canvas=document.createElement('canvas');
 canvas.width=canvas.height=256;
 const c=canvas.getContext('2d');c.fillStyle='#bcc4bc';c.fillRect(0,0,256,256);
 let n=983;
 for(let i=0;i<9500;i++){
   n=(Math.imul(n,1664525)+1013904223)>>>0;
   const x=n%256,y=n>>>10&255;
   c.fillStyle=i%2?'#252f2b20':'#f1e8cf40';c.fillRect(x,y,1+i%3,1+i%2);
 }
 c.strokeStyle='#48565145';c.lineWidth=2;c.strokeRect(1,1,254,254);
 const t=new T.CanvasTexture(canvas);t.colorSpace=T.SRGBColorSpace;t.wrapS=t.wrapT=T.RepeatWrapping;t.repeat.set(33,24);
 return t;
}
export function buildDistrict(scene,{box,mesh,sign}){
 const ground=box(0x729474,13,-.28,0,170,.5,104);
 const surface=ground.material.clone();surface.map=pavement();ground.material=surface;
 box(0x757e83,13,.005,0,158,.07,15);
 box(0x9c3e43,13,.055,0,152,.06,6.3);box(0x306d53,-50,.058,15,24,.067,5.7);box(0x306d53,-38,.058,9.1,5.7,.067,12);
 for(const z of [-3.3,3.3])box(0xf5b99b,13,.10,z,151,.03,.12);
 for(const x of [2,35,68])for(const side of [-1,1]){
   const z=side*18.3;
   box(0x7a8980,x,.056,z,6.4,.06,2.58);
   box(0x50725c,x,.12,z,6.14,.13,2.27);
   for(let i=0;i<5;i++)mesh('ball',i%2?0x446955:0x668878,x-2.58+i*1.29,.44,z,1.15,.69,1.12);
 }
 for(const side of [-1,1]){
   box(0x778775,13,.38,side*48.4,163,.80,.52);
   for(let i=0;i<12;i++){
     const x=-70+i*14.8;
     const hill=mesh('diamond',i%2?0x577875:0x67857b,x,-.45,side*(56+(i%3)*4),27,8+(i%5)*3,15);
     hill.rotation.y=i*.53;
   }
 }
 const grey=0x6b8290, dark=0x233947, trim=0xb2c6c9, warm=0xffe0a5, roofs=[];
 const glass=new T.MeshPhysicalMaterial({color:0x82b5bd,transparent:true,opacity:.17,roughness:.18,metalness:.10,depthWrite:false});
 for(const [i,{x,z,dir}] of bases.entries()){
   const front=z-dir*6.7;
   box(0x565f63,x,.14,z,20,.28,13.5);
   box(0x3e565e,x,.3,z,19.7,.055,13.2);
   box(0x6b393b,x,.343,z,3.1,.031,13.1);
   box(0x273941,x,2.05,z+dir*6.58,19.7,3.55,.32);
   for(const side of [-1,1]){
     const xx=x+side*9.72;
     box(dark,xx,.6,z,.4,.64,13.2);
     box(dark,xx,3.62,z,.4,.62,13.2);
     for(const zz of [z-6.5,z,z+6.5])box(grey,xx,1.97,zz,.51,3.75,.4);
     for(const zz of [z-3.22,z+3.22]){
       const pane=box(trim,xx,2.08,zz,.12,2.45,6.03);pane.material=glass;
       for(const y of [.87,3.27])box(trim,xx,y,zz,.21,.085,6.22);
     }
     box(dark,x+side*8.17,1.82,front,3.1,3.22,.3);
     for(const y of [.55,3.10])box(trim,x+side*8.17,y,front-dir*.17,2.8,.072,.12);
     box(0x5d6b62,x+side*7.5,.11,front-dir*2.05,3.1,.22,2.4);
     for(let k=0;k<4;k++)mesh('ball',0x527753,x+side*(6.64+k*.55),.44+(k%2)*.15,front-dir*2.05,.9,.72,.91);
   }
   for(const xx of [x-6.48,x+6.48])box(grey,xx,1.96,front,.45,3.75,.44);
   box(dark,x,3.47,front,13.4,.48,.45);
   sign(i===0?'自分の基地':'基地 '+(i+1),x,3.64,front-dir*.28,5.8);
   const roof=new T.Group();scene.add(roof);
   box(0x4a626f,x,3.98,z,20.55,.36,14.15,roof);
   box(0x8096a0,x,4.23,z,20.8,.14,14.35,roof);
   for(let k=-4;k<=4;k++)box(0x58707c,x+k*2.1,4.31,z,.06,.052,13.7,roof);
   for(const dx of [-5,5])for(const dz of [-4.2,0,4.2])box(warm,x+dx,3.74,z+dz,1.16,.09,.29,roof);
   roofs.push(roof);
   box(0xa5a397,x,.045,front-dir*3,10.2,.08,5.6);
   box(0x679a77,x,.106,front-dir*2.0,4.1,.032,1.8);
 }
 for(let i=0;i<27;i++){
   const x=-65+i*6.1;
   for(const dir of [-1,1]){
     const z=dir*(47+(i%2)*2);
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
   const dx=Math.abs(x-base.x),dz=(z-base.z)*base.dir;
   if(dx>10.1||dz< -7.1||dz>7.08)continue;
   if(dx>9.35||dz>6.25||dz< -6.28&&dx>6.16)return false;
 }
 return true;
}
