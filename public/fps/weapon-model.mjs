import * as T from 'three';

const metal=c=>new T.MeshStandardMaterial({color:c,roughness:.39,metalness:.66});
const steel=metal(0x545c66),dark=metal(0x252a30),trim=metal(0x928d7e);
const grip=new T.MeshStandardMaterial({color:0x24282a,roughness:.91});
const wood=new T.MeshStandardMaterial({color:0x795039,roughness:.63});
const glass=new T.MeshStandardMaterial({color:0x67b2bc,roughness:.12,metalness:.18,transparent:true,opacity:.24,depthWrite:false});
function box(parent,material,x,y,z,w,h,d){
 const mesh=new T.Mesh(new T.BoxGeometry(w,h,d),material);
 mesh.position.set(x,y,z);parent.add(mesh);return mesh;
}
function tube(parent,material,x,y,z,r,length,outer=r){
 const mesh=new T.Mesh(new T.CylinderGeometry(r,outer,length,16),material);
 mesh.rotation.x=Math.PI/2;mesh.position.set(x,y,z);parent.add(mesh);return mesh;
}
function ring(parent,material,x,y,z,r,w){
 const mesh=new T.Mesh(new T.TorusGeometry(r,w,9,28),material);
 mesh.position.set(x,y,z);parent.add(mesh);return mesh;
}
function receiver(parent,material,w,h,length,shape){
 const bevel=.014+shape*.001,p=new T.Shape();
 p.moveTo(-w/2+bevel,-h/2);
 p.lineTo(w/2-bevel,-h/2);p.lineTo(w/2,-h/2+bevel);
 p.lineTo(w/2,h/2-bevel);p.lineTo(w/2-bevel,h/2);
 p.lineTo(-w/2+bevel,h/2);p.lineTo(-w/2,h/2-bevel);
 p.lineTo(-w/2,-h/2+bevel);p.closePath();
 const mesh=new T.Mesh(new T.ExtrudeGeometry(p,{depth:length,bevelEnabled:false}),material);
 mesh.position.z=-length;parent.add(mesh);
}
export function weaponModel(w){
 const root=new T.Group(),bolt=new T.Group(),mag=new T.Group(),fore=new T.Group(),stock=new T.Group();
 const v=w.variant,hand=w.family==='hg',pump=w.family==='sg',scope=w.family==='sr',compact=w.family==='smg';
 const wBody=(hand?.051:.072)+(v%4)*.006,hBody=(pump?.080:hand?.061:.097)+(v%3)*.009;
 const receiverLength=w.length*(hand?.68:pump?.34:scope?.40:.51),barrel=w.length;
 const finish=v%4===1?steel:dark,handle=pump&&v%3===0?wood:grip;
 root.add(bolt,mag,fore,stock);
 receiver(root,finish,wBody,hBody,receiverLength,v);
 box(root,steel,0,-.044,-receiverLength*.44,wBody*.78,.035,receiverLength*.82);
 const muzzle=tube(root,dark,0,.012,-barrel+.032,hand?.013:.021,.06,hand?.017:.026);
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
   box(stock,finish,0,-.018,depth*.68,.059,.07,depth);
   if(v%2)for(const x of [-1,1])box(stock,trim,x*.026,.026,depth*.62,.009,.018,depth*.81);
   box(stock,grip,0,-.022,depth*1.22,.075,.104,.024+(v%3)*.008);
 }
 const magazine=box(mag,finish,0,-.085,-receiverLength*(hand?.16:.71),hand?.039:.051,hand?.09:.114+(v%5)*.011,.052+(v%3)*.014);
 magazine.rotation.x=(v%5-2)*.11;
 if(pump){
   mag.visible=false;
   const start=-receiverLength-.067;
   fore.position.z=start;
   tube(root,steel,0,-.036,-(receiverLength+barrel)*.5,.017,(barrel-receiverLength)*.84);
   box(fore,handle,0,-.026,0,.078+(v%3)*.009,.068,.134+(v%4)*.036);
   for(let j=0;j<6+v;j++)box(fore,trim,0,-.060,-.062+j*.014,.063,.006,.007);
 }else if(!hand){
   const length=(barrel-receiverLength)*.73;
   box(fore,finish,0,.005,-receiverLength-length*.48,wBody*.93,hBody*.68,length);
   for(const side of [-1,1])for(let j=0;j<3+v;j++)
     box(fore,dark,side*wBody*.48,.008,-receiverLength-((j+1)/(5+v))*length,.005,.012,.025);
 }
 box(bolt,steel,wBody*.47,.014,-receiverLength*.29,.015,.017,receiverLength*.32);
 box(bolt,grip,wBody*.63,.014,-receiverLength*.43,.031,.017,.032);
 for(let j=0;j<(hand?2:6+v);j++)
   box(root,steel,0,hBody*.52,-.028-j*receiverLength/(8+v),wBody*.76,.011,.014);
 const opticY=hand?.045:hBody*.55+.033+(v%3)*.008;
 if(scope||!hand&&!pump&&v%3===1){
   const r=scope?.033+v*.004:.028,d=scope?.19+v*.018:.089;
   box(root,dark,0,opticY-.017,-receiverLength*.52,.044,.038,.10);
   tube(root,dark,0,opticY,-receiverLength*.54,r,d);
   ring(root,steel,0,opticY,-receiverLength*.54-d*.5,r,.005);
   ring(root,steel,0,opticY,-receiverLength*.54+d*.5,r,.005);
   const lens=new T.Mesh(new T.CircleGeometry(r*.91,22),glass);lens.rotation.y=Math.PI;lens.position.set(0,opticY,-receiverLength*.54-d*.503);root.add(lens);
 }else{
   const post=hand?.021:.031;
   for(const s of [-1,1])box(root,finish,s*post,opticY,-.049,.008,.033,.017);
   box(root,trim,0,opticY-.001,-barrel+.038,.008,.024,.015);
   if(!hand&&v%2)ring(root,finish,0,opticY+.005,-barrel+.052,.020,.003);
 }
 const flash=new T.Mesh(new T.IcosahedronGeometry(.060,1),new T.MeshBasicMaterial({color:0xffbc69,transparent:true,opacity:.91}));
 flash.position.set(0,.012,-barrel-.028);flash.scale.z=2.15;flash.visible=false;root.add(flash);
 return {root,bolt,mag,fore,flash,muzzle,opticY,compact,pump,hand};
}
