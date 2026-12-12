import * as T from 'three';

// Shared material textures. Fine variation avoids uniform flat highlights.
function surfaceMap(finish){
 const size=128,pixels=new Uint8Array(size*size*4);
 for(let y=0;y<size;y++)for(let x=0;x<size;x++){
   const noise=((x*1973+y*9277+x*y*13)^((x+57)*(y+19)*59))&255;
   const toolLines=Math.sin(y*.9+.09*Math.sin(x*.07))*9;
   const height=finish==='polymer'?95+noise*.38:118+noise*.15+toolLines;
   const i=(y*size+x)*4;
   pixels.set([height,height,height,255],i);
 }
 const texture=new T.DataTexture(pixels,size,size);
 texture.wrapS=texture.wrapT=T.RepeatWrapping;
 texture.magFilter=T.LinearFilter;texture.minFilter=T.LinearMipmapLinear;
 texture.generateMipmaps=true;texture.needsUpdate=true;
 return texture;
}
const machined=surfaceMap('metal'),stippled=surfaceMap('polymer');
const metal=c=>new T.MeshStandardMaterial({color:c,roughness:.57,metalness:.67,roughnessMap:machined,bumpMap:machined,bumpScale:.0018});
const steel=metal(0x545c66),dark=metal(0x252a30),trim=metal(0x928d7e);
const grip=new T.MeshStandardMaterial({color:0x24282a,roughness:.91,bumpMap:stippled,bumpScale:.004});
const grainPixels=new Uint8Array(64*64*4);
for(let y=0;y<64;y++)for(let x=0;x<64;x++){
 const line=Math.sin(x*.84+1.5*Math.sin(y*.13+x*.31))*.15+Math.sin(x*2.9+y*.11)*.07;
 const glow=.83+line;
 grainPixels.set([Math.round(154*glow),Math.round(96*glow),Math.round(57*glow),255],(y*64+x)*4);
}
const grain=new T.DataTexture(grainPixels,64,64);
grain.colorSpace=T.SRGBColorSpace;grain.magFilter=T.LinearFilter;grain.needsUpdate=true;
const wood=new T.MeshStandardMaterial({color:0xe6c5a8,map:grain,roughness:.63});
const brass=metal(0xa48045);
const polymer=new T.MeshStandardMaterial({color:0x60594d,roughness:.83,bumpMap:stippled,bumpScale:.003});
const glass=new T.MeshStandardMaterial({color:0x67b2bc,roughness:.12,metalness:.18,transparent:true,opacity:.24,depthWrite:false});
function box(parent,material,x,y,z,w,h,d){
 const mesh=new T.Mesh(new T.BoxGeometry(w,h,d),material);
 mesh.position.set(x,y,z);parent.add(mesh);return mesh;
}
function tube(parent,material,x,y,z,r,length,outer=r,open=false){
 const mesh=new T.Mesh(new T.CylinderGeometry(r,outer,length,24,1,open),material);
 mesh.rotation.x=Math.PI/2;mesh.position.set(x,y,z);parent.add(mesh);return mesh;
}
function ring(parent,material,x,y,z,r,w){
 const mesh=new T.Mesh(new T.TorusGeometry(r,w,9,28),material);
 mesh.position.set(x,y,z);parent.add(mesh);return mesh;
}
function receiver(parent,material,w,h,length,shape){
 const bevel=Math.min(w,h)*(.14+shape*.014),p=new T.Shape();
 p.moveTo(-w/2+bevel,-h/2);
 p.lineTo(w/2-bevel,-h/2);p.lineTo(w/2,-h/2+bevel);
 p.lineTo(w/2,h/2-bevel);p.lineTo(w/2-bevel,h/2);
 p.lineTo(-w/2+bevel,h/2);p.lineTo(-w/2,h/2-bevel);
 p.lineTo(-w/2,-h/2+bevel);p.closePath();
 const mesh=new T.Mesh(new T.ExtrudeGeometry(p,{depth:length,bevelEnabled:true,bevelSegments:3,bevelSize:.0045,bevelThickness:.002}),material);
 mesh.position.z=-length;parent.add(mesh);
}
// Pip has its own proportions and a full moving slide. Local forward is -Z.
function pipModel(){
 const root=new T.Group(),bolt=new T.Group(),mag=new T.Group(),fore=new T.Group(),shell=new T.Group();
 const slideMetal=new T.MeshStandardMaterial({color:0x848e96,metalness:.55,roughness:.47,roughnessMap:machined,bumpMap:machined,bumpScale:.0014});
 const frame=new T.MeshStandardMaterial({color:0x3d4143,roughness:.76,bumpMap:stippled,bumpScale:.002});
 function profile(parent,material,points,width,bevel=.003){
   const shape=new T.Shape();
   for(const [i,[z,y]] of points.entries())shape[i?'lineTo':'moveTo'](-z,y);
   shape.closePath();
   const geometry=new T.ExtrudeGeometry(shape,{depth:width,bevelEnabled:true,bevelSize:bevel,bevelThickness:bevel,bevelSegments:2});
   geometry.rotateY(Math.PI/2);
   const piece=new T.Mesh(geometry,material);piece.position.x=-width*.5;parent.add(piece);
 }
 root.add(bolt,mag,fore,shell);
 profile(root,frame,[[.022,-.004],[-.164,-.004],[-.176,-.018],[-.158,-.038],[-.054,-.038],[-.041,-.084],[-.011,-.133],[.044,-.126],[.034,-.044],[.056,-.020]],.044);
 profile(bolt,slideMetal,[[.037,.002],[-.211,.002],[-.234,.012],[-.219,.045],[-.205,.055],[.022,.055],[.040,.042]],.044);
 profile(root,grip,[[.032,-.048],[-.020,-.048],[-.010,-.125],[.038,-.118]],.048,.002);
 for(const side of [-1,1]){
   for(let i=0;i<8;i++){
     const cut=box(bolt,dark,side*.024,.030,.020-i*.008,.003,.023,.0028);
     cut.rotation.x=-.21;
   }
   for(let row=0;row<4;row++)for(let col=0;col<3;col++){
     box(root,frame,side*.026,-.064-row*.014,.022-col*.009,.003,.004,.004);
   }
   box(bolt,dark,side*.024,.029,-.106,.003,.018,.052);
   box(bolt,steel,side*.026,.028,-.104,.003,.008,.034);
   box(root,steel,side*.025,-.020,-.048,.004,.009,.029);
   box(root,dark,side*.026,-.036,-.030,.004,.012,.008);
 }
 const muzzle=tube(root,dark,0,.026,-.216,.010,.038,.010,true);
 ring(bolt,steel,0,.026,-.234,.012,.0026);
 ring(bolt,dark,0,.015,-.234,.006,.0013);
 ring(root,dark,0,-.053,-.073,.030,.004).rotation.y=Math.PI/2;
 box(root,steel,0,-.041,-.068,.007,.022,.009).rotation.x=-.26;
 box(mag,steel,.003,-.092,.014,.028,.065,.033);
 box(mag,grip,.003,-.132,.014,.047,.011,.046);
 for(const side of [-1,1])box(bolt,dark,side*.013,.061,.021,.009,.019,.020);
 box(bolt,dark,0,.060,-.207,.009,.015,.015);
 box(bolt,new T.MeshBasicMaterial({color:0xc9eab8}),0,.063,-.199,.004,.006,.002);
 const flash=new T.Mesh(new T.IcosahedronGeometry(.045,1),new T.MeshBasicMaterial({color:0xffc17d,transparent:true,opacity:.88}));
 flash.position.set(0,.026,-.257);flash.scale.z=2.1;flash.visible=false;root.add(flash);
 shell.visible=false;
 return {root,bolt,mag,fore,flash,muzzle,opticY:.066,shell,compact:false,pump:false,hand:true,action:'box',pip:true};
}
export function weaponModel(w){
 if(w.family==='melee')return meleeModel(w);
 if(w.id==='Pip')return pipModel();
 const root=new T.Group(),bolt=new T.Group(),mag=new T.Group(),fore=new T.Group(),stock=new T.Group();
 const v=w.variant,hand=w.family==='hg',pump=w.family==='sg',scope=w.family==='sr',compact=w.family==='smg';
 const wBody=(hand?.051:.072)+(v%4)*.006,hBody=(pump?.080:hand?.061:.097)+(v%3)*.009;
 const receiverLength=w.length*(hand?.68:pump?.34:scope?.40:.51),barrel=w.length;
 const finish=[dark,steel,dark,trim][v%4],handle=pump&&v%3===0?wood:v%4===3?polymer:grip;
 const action=pump?'tube':scope?'bolt':hand&&v===6?'cylinder':'box';
 root.add(bolt,mag,fore,stock);
 receiver(root,finish,wBody,hBody,receiverLength,v);
 box(root,steel,0,-.044,-receiverLength*.44,wBody*.78,.035,receiverLength*.82);
 const muzzle=tube(root,dark,0,.012,-barrel+.032,hand?.013:.021,.06,hand?.017:.026,true);
 for(const side of [-1,1]){
   box(root,trim,side*wBody*.51,-hBody*.30,-receiverLength*.40,.003,.008,receiverLength*.70);
   for(let j=0;j<3+v%5;j++)box(root,dark,side*wBody*.53,hBody*.23,-.022-j*.011,.005,.022,.0035).rotation.x=.27;
   for(const z of [-.026,-receiverLength*.64]){
     const pin=tube(root,steel,side*wBody*.535,.011,z,.0055,.004);
     pin.rotation.set(0,0,Math.PI/2);
   }
 }
 if(!pump){
   const portZ=-receiverLength*.42;
   box(root,dark,wBody*.5+.004,hBody*.16,portZ,.004,hBody*.35,receiverLength*.36);
   box(bolt,steel,wBody*.5+.006,hBody*.16,portZ-.004,.005,hBody*.17,receiverLength*.19);
   box(root,dark,-wBody*.5-.004,-hBody*.20,-.052,.007,.012,.024);
   const control=tube(root,steel,-wBody*.55,-hBody*.15,-.078,.009,.006);
   control.rotation.set(0,0,Math.PI/2);
 }
 const triggerGuard=ring(root,finish,0,-.059,-.081,.034,.004);
 triggerGuard.rotation.y=Math.PI/2;triggerGuard.scale.y=.71;
 box(root,trim,0,-.043,-.071,.006,.029,.013).rotation.x=.25;
 tube(root,steel,0,.012,-(receiverLength+barrel)*.5,hand?.011:.015,barrel-receiverLength);
 ring(root,trim,0,.012,-barrel-.003,hand?.012:.017,.003);
 if(v%3===1){
   tube(root,finish,0,.012,-barrel+.07,.023+(v%5)*.002,.145);
   for(const x of [-1,1])for(let j=0;j<4;j++)box(root,steel,x*.023,.012,-barrel+.03+j*.021,.006,.012,.009);
 }else if(v%3===2){
   for(let j=0;j<3;j++)ring(root,steel,0,.012,-barrel+.022+j*.025,.021,.0035);
 }
 const handleMesh=box(root,handle,0,-.105,-.035,wBody*.77,hand?.106:.12,.063+(v%4)*.006);
 handleMesh.rotation.x=-.22-v%4*.04;
 if(!hand){
   const depth=.115+(v%5)*.014;
   if(pump&&v%3===0){
     const shoulder=new T.Mesh(new T.CapsuleGeometry(.039,depth*.87,8,20),wood);
     shoulder.scale.set(.85,1,1.35);shoulder.rotation.set(Math.PI/2-.18,0,0);
     shoulder.position.set(0,-.018,depth*.51);stock.add(shoulder);
     stock.position.z=0;
   }else if(v%3===1){
     for(const x of [-1,1])box(stock,trim,x*.024,-.021,depth*.65,.013,.019,depth);
     box(stock,handle,0,.015,depth*.91,.055,.016,depth*.57);
   }else if(v%3===2){
     box(stock,finish,0,.021,depth*.62,.049,.029,depth*1.12);
     box(stock,finish,0,-.038,depth*.68,.04,.024,depth*.8).rotation.x=-.28;
     box(stock,handle,0,-.004,depth*.99,.044,.079,.026);
   }else receiver(stock,handle,.064,.068,depth*.92,v);
   stock.position.z=v%3===0&&!pump?depth:0;
   box(stock,grip,0,-.023,v%3===0&&!pump?depth*.12:depth*1.22,.075,.104,.024+(v%3)*.008);
 }
 const magazine=box(mag,finish,0,-.085,-receiverLength*(hand?.16:.71),hand?.039:.051,hand?.09:.114+(v%5)*.011,.052+(v%3)*.014);
 magazine.rotation.x=(v%5-2)*.11;
 for(let j=0;j<4;j++)for(const side of [-1,1])
   box(mag,steel,side*(hand?.020:.026),-.054-j*.014,magazine.position.z,.003,.009,.034);
 box(mag,grip,0,-.125-(v%5)*.005,magazine.position.z,hand?.049:.063,.014,.069);
 if(action==='cylinder'){
   mag.visible=false;
   const cylinder=tube(bolt,steel,0,.006,-.093,.033,.074);
   cylinder.scale.x=1.13;
   for(let j=0;j<6;j++){
     const a=j*Math.PI/3;
     tube(bolt,dark,.024*Math.cos(a),.006+.024*Math.sin(a),-.055,.0045,.003);
   }
 }
 const shell=new T.Group();shell.visible=false;root.add(shell);
 tube(shell,brass,0,0,.020,.008,.016);
 tube(shell,handle,0,0,-.003,.008,.035);
 if(pump){
   mag.visible=false;
   const start=-receiverLength-.067;
   fore.position.z=start;
   tube(root,steel,0,-.036,-(receiverLength+barrel)*.5,.017,(barrel-receiverLength)*.84);
   const foreLength=.155+(v%4)*.024, radius=.033+(v%3)*.003;
   const pumpGrip=new T.Mesh(new T.CapsuleGeometry(radius,foreLength-radius*2,8,24),v%3===1?handle:wood);
   pumpGrip.rotation.x=Math.PI/2;pumpGrip.position.y=-.026;fore.add(pumpGrip);
   for(let j=0;j<7+v;j++)ring(fore,handle,0,-.026,foreLength*((j+1)/(9+v)-.5),radius-.001,.0015);
 }else if(!hand){
   const length=(barrel-receiverLength)*.73;
   box(fore,finish,0,.005,-receiverLength-length*.48,wBody*.93,hBody*.68,length);
   for(const side of [-1,1])for(let j=0;j<3+v;j++){
     const z=-receiverLength-((j+1)/(5+v))*length;
     box(fore,dark,side*wBody*.48,.008,z,.005,.012,.025);
     box(fore,steel,side*wBody*.489,.015,z,.005,.002,.025);
   }
   for(let z=-receiverLength;z>-receiverLength-length*.87;z-=.022)
     box(fore,finish,0,hBody*.38,z,wBody*.51,.008,.011);
 }
 box(bolt,steel,wBody*.47,.014,-receiverLength*.29,.015,.017,receiverLength*.32);
 box(bolt,grip,wBody*.63,.014,-receiverLength*.43,.031,.017,.032);
 for(let j=0;j<(hand?2:6+v);j++)
   box(root,steel,0,hBody*.52,-.028-j*receiverLength/(8+v),wBody*.76,.011,.014);
 const railTop=hBody*.52+.011/2;
 const railZ=-receiverLength*.54;
 const railLength=receiverLength*.82;
 box(root,dark,0,railTop-.007,railZ,wBody*.63,.014,railLength);
 let opticY;
 if(scope||w.magnified||!hand&&!pump&&v%3===1){
   const r=w.magnified?.036:scope?.033+v*.004:.028,d=w.magnified?.178:scope?.19+v*.018:.089;
   const mountHeight=scope?.027:.014;
   opticY=railTop+mountHeight+r;
   for(const z of [railZ-railLength*.26,railZ+railLength*.26]){
     box(root,dark,0,railTop+mountHeight*.5,z,r*1.50,mountHeight+.008,.022);
     ring(root,steel,0,opticY,z,r,.004);
     for(const side of [-1,1]){
       box(root,steel,side*r*.71,railTop+.009,z,.007,.007,.017);
     }
   }
   tube(root,dark,0,opticY,railZ,r,d,r,true);
   ring(root,steel,0,opticY,railZ-d*.5,r,.005);
   ring(root,steel,0,opticY,railZ+d*.5,r,.005);
   const lens=new T.Mesh(new T.CircleGeometry(r*.91,22),glass);
   lens.rotation.y=Math.PI;lens.position.set(0,opticY,railZ-d*.503);root.add(lens);
   if(w.magnified){
     const mark=new T.MeshBasicMaterial({color:0xd74727});
     const z=railZ-d*.503-.001;
     box(root,mark,0,opticY,z,.020,.001,.001);
     box(root,mark,0,opticY,z,.001,.020,.001);
     box(root,dark,.039,opticY,railZ,.023,.031,.031);
     box(root,dark,0,opticY+.04,railZ,.031,.025,.031);
   }
 }else{
   opticY=railTop+(hand?.019:.024);
   const post=hand?.017:.022, rearZ=-.042;
   box(root,dark,0,railTop+.003,rearZ,post*2+.014,.010,.033);
   for(const side of [-1,1])box(root,finish,side*post,(opticY+railTop)*.5,rearZ,.009,opticY-railTop+.014,.022);
   const frontZ=-barrel+.043,barrelTop=.012+(hand?.014:.023);
   const rampHeight=Math.max(.01,opticY-barrelTop-.010);
   box(root,finish,0,barrelTop+rampHeight*.5,frontZ,hand?.021:.029,rampHeight+.006,.045);
   box(root,trim,0,opticY-.007,frontZ,.007,.020,.013);
 }

 const flash=new T.Mesh(new T.IcosahedronGeometry(.060,1),new T.MeshBasicMaterial({color:0xffbc69,transparent:true,opacity:.91}));
 flash.position.set(0,.012,-barrel-.028);flash.scale.z=2.15;flash.visible=false;root.add(flash);
 return {root,bolt,mag,fore,flash,muzzle,opticY,magnified:w.magnified,compact,pump,hand,action,shell};
}

function meleeModel(w){
 const root=new T.Group(),muzzle=new T.Group(),flash=new T.Group();
 const blade=new T.MeshStandardMaterial({color:w.color,metalness:.65,roughness:.25,emissive:w.color,emissiveIntensity:w.variant===2?.38:.04});
 const point=(x,y,z)=>new T.Vector3(x,y,z);
 function rod(a,b,r,material){
   const from=point(...a),to=point(...b),delta=to.clone().sub(from);
   const mesh=new T.Mesh(new T.CylinderGeometry(r,r,delta.length(),8),material);
   mesh.position.copy(from).lerp(to,.5);mesh.quaternion.setFromUnitVectors(point(0,1,0),delta.normalize());root.add(mesh);
 }
 function edge(outline,x=0){
   const shape=new T.Shape();
   outline.forEach(([z,y],i)=>i?shape.lineTo(-z,y):shape.moveTo(-z,y));
   shape.closePath();
   const shapeGeometry=new T.ExtrudeGeometry(shape,{depth:.014,bevelEnabled:true,bevelSegments:1,bevelSize:.006,bevelThickness:.005});
   const mesh=new T.Mesh(shapeGeometry,blade);mesh.rotation.y=Math.PI/2;mesh.position.x=x;root.add(mesh);
 }
 rod([0,-.07,.05],[0,-.035,-.23],.029,grip);
 switch(w.variant){
   case 0:for(const x of [-.095,.02])edge([[.12,-.05],[.38,-.038],[.47,0],[.30,.044],[.12,.016]],x);break;
   case 1:edge([[.20,-.04],[.34,-.055],[.55,.06],[.61,.16],[.47,.119],[.33,.035],[.22,.035]]);break;
   case 2:edge([[.14,-.09],[.63,-.048],[.73,0],[.59,.052],[.14,.061]]);break;
   case 3:for(let i=0;i<4;i++)rod([-.045+i*.03,-.02,-.14],[-.045+i*.03,.016,-.25],.012,blade);break;
   case 4:box(root,blade,0,0,-.39,.23,.19,.16);rod([0,-.04,-.18],[0,-.04,-.4],.038,steel);break;
   case 5:rod([0,-.044,.1],[0,-.044,-.53],.029,blade);rod([0,-.05,-.17],[0,-.13,-.17],.027,grip);break;
   case 6:edge([[.31,-.064],[.52,-.15],[.61,-.05],[.60,.105],[.37,.064],[.31,.02]]);break;
   case 7:for(let i=0;i<7;i++)rod([Math.sin(i*.54)*.14,0,-.18-i*.067],[Math.sin((i+1)*.54)*.14,0,-.247-i*.067],.012,blade);break;
 }
 muzzle.position.set(0,0,-.48);root.add(muzzle,flash);flash.visible=false;
 return {root,muzzle,flash};
}
