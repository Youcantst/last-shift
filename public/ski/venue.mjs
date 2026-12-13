import * as T from 'three';
import {batchScenery} from '../static-batches.mjs';
import {laneX,lip,landingStart,landingY,rampY,stadium,windowStart} from './course.mjs';

const material=(color,roughness=.7,metalness=0)=>new T.MeshStandardMaterial({color,roughness,metalness});
const steel=material(0x334b58,.52,.37),teal=material(0x088595,.48,.26),wood=material(0xa36944),chalk=material(0xe3e8ed);
const rubber=material(0x24333b),amber=material(0xf0ad4c),red=material(0xe75d4f);
const deckMetal=new T.MeshStandardMaterial({color:0x6c8b9d,roughness:.52,metalness:.22,emissive:0x284454,emissiveIntensity:.37});
const glass=new T.MeshPhysicalMaterial({color:0x94d6e8,roughness:.11,transparent:true,opacity:.30,depthWrite:false,side:T.DoubleSide});
const light=new T.MeshStandardMaterial({color:0xeafaff,emissive:0xa5dfff,emissiveIntensity:1.6});
const cube=new T.BoxGeometry(1,1,1);
function box(parent,m,x,y,z,w,h,d){
 const o=new T.Mesh(cube,m);o.position.set(x,y,z);o.scale.set(w,h,d);o.castShadow=o.receiveShadow=true;parent.add(o);return o;
}
function beam(group,m,a,b,width){
 const start=new T.Vector3(...a),end=new T.Vector3(...b),mid=start.clone().lerp(end,.5),direction=end.sub(start);
 const mesh=box(group,m,...mid.toArray(),width,direction.length(),width);
 mesh.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),direction.normalize());
}
const hash=n=>{const v=Math.sin(n*127.1+31.7)*43758.5453;return v-Math.floor(v);};
function texture(){
 const pixels=new Uint8Array(128*128*4);
 for(let i=0;i<pixels.length;i+=4){const shade=219+Math.floor(hash(i)*36);pixels.set([shade,shade,shade,255],i);}
 const map=new T.DataTexture(pixels,128,128);map.wrapS=map.wrapT=T.RepeatWrapping;map.colorSpace=T.SRGBColorSpace;
 map.magFilter=T.LinearFilter;map.minFilter=T.LinearMipmapLinearFilter;map.generateMipmaps=true;map.needsUpdate=true;return map;
}
function strip(group,m,cx,width,a,b,dy,y){
 const segments=Math.max(2,Math.ceil((b-a)*1.3)),geometry=new T.BufferGeometry(),values=[],indices=[],uv=[];
 for(let i=0;i<=segments;i++){
   const z=a+(b-a)*i/segments;
   values.push(cx-width/2,y(z)+dy,-z,cx+width/2,y(z)+dy,-z);
   uv.push(0,z*.7,width*.7,z*.7);
   if(i){const j=(i-1)*2;indices.push(j,j+1,j+2,j+1,j+3,j+2);}
 }
 geometry.setAttribute('position',new T.Float32BufferAttribute(values,3));geometry.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
 geometry.setIndex(indices);geometry.computeVertexNormals();
 const mesh=new T.Mesh(geometry,m);mesh.receiveShadow=true;group.add(mesh);
}
function deckShell(group,width){
 const start=-6,end=lip,segments=232,depth=.58;
 const positions=[],faces=[];
 for(let i=0;i<=segments;i++){
   const z=start+(end-start)*i/segments,y=rampY(z)-.06;
   positions.push(-width/2,y,-z,width/2,y,-z,-width/2,y-depth,-z,width/2,y-depth,-z);
   if(i){
     const a=(i-1)*4,b=i*4;
     faces.push(a+2,b+2,a+3,a+3,b+2,b+3); // soffit
     faces.push(a,b,a+2,a+2,b,b+2);
     faces.push(a+1,a+3,b+1,a+3,b+3,b+1);
   }
 }
 const b=segments*4;
 faces.push(0,2,1,1,2,3,b,b+1,b+2,b+1,b+3,b+2);
 const g=new T.BufferGeometry();
 g.setAttribute('position',new T.Float32BufferAttribute(positions,3));g.setIndex(faces);g.computeVertexNormals();
 const shell=new T.Mesh(g,deckMetal);shell.castShadow=shell.receiveShadow=true;group.add(shell);
}
function flankHeight(x,z,edge,end){
 const t=T.MathUtils.clamp((Math.abs(x)-edge-4.8)/130,0,1);
 const rim=z<landingStart?rampY(Math.min(lip,z))-25-6*Math.sin(z*.023):landingY(z)-.20;
 const base=end-1.55;
 const variation=(Math.sin(z*.075+x*.1)*.85+Math.sin(z*.039-x*.15)*1.8)*Math.sin(t*Math.PI);
 return base+(rim-base)*(1-t)**3.2+variation;
}
function flank(group,mat,dir,edge,end){
 const width=130,length=stadium+108,steps=28,rows=172;
 const g=new T.PlaneGeometry(width,length,steps,rows),position=g.attributes.position,uv=g.attributes.uv;
 g.rotateX(-Math.PI/2);
 for(let i=0;i<position.count;i++){
   const x=dir*(edge+4.8)+position.getX(i)+(dir*width*.5);
   const z=length*.5-position.getZ(i)-45;
   position.setXYZ(i,x,flankHeight(x,z,edge,end),-z);
   uv.setXY(i,x*.7,z*.7);
 }
 g.computeVertexNormals();
 const mesh=new T.Mesh(g,mat);mesh.receiveShadow=true;group.add(mesh);
}
function typography(group,text,w,h,x,y,z,angle=0){
 const canvas=document.createElement('canvas');canvas.width=1024;canvas.height=180;
 const ctx=canvas.getContext('2d');ctx.fillStyle='#13343c';ctx.fillRect(0,0,1024,180);ctx.fillStyle='#64e0d6';ctx.fillRect(0,169,1024,11);
 ctx.font='bold 81px sans-serif';ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillStyle='#edf9ff';ctx.fillText(text,512,84,960);
 const map=new T.CanvasTexture(canvas);map.colorSpace=T.SRGBColorSpace;
 const sign=new T.Mesh(new T.PlaneGeometry(w,h),new T.MeshBasicMaterial({map}));sign.position.set(x,y,z);sign.rotation.y=angle;group.add(sign);
}
function ridge(group,cx,cz,width,depth,height,base,seed){
 const g=new T.PlaneGeometry(width,depth,78,50);g.rotateX(-Math.PI/2);
 const p=g.attributes.position,colors=[],snow=new T.Color(0xe7eef7),stone=new T.Color(0x677484),shade=new T.Color();
 for(let i=0;i<p.count;i++){
   const x=p.getX(i),z=p.getZ(i),u=x/(width*.5),v=z/(depth*.5);
   const profile=.57+.24*Math.cos(u*7+seed)+.13*Math.sin(u*17-seed);
   const spine=.17*Math.sin(u*5+seed)+.11*Math.sin(u*12);
   const valley=Math.max(0,1-Math.abs(v-spine)*1.13)**1.65;
   const erosion=.077*Math.sin(x*.049+3*v)*Math.sin(z*.057+seed)+.015*Math.sin(x*.23+z*.18);
   const elevation=Math.max(0,(profile*valley+erosion)*Math.min(1,(1-Math.abs(u))*5,(1-Math.abs(v))*5))*height;
   p.setXYZ(i,x+cx,base+elevation,z+cz);
   const cover=T.MathUtils.smoothstep(elevation/height+.40*valley-.17*Math.sin(x*.15+z*.083),.37,.70);
   shade.copy(stone).lerp(snow,cover).multiplyScalar(.83+.21*hash(i+seed));
   colors.push(shade.r,shade.g,shade.b);
 }
 g.setAttribute('color',new T.Float32BufferAttribute(colors,3));g.computeVertexNormals();
 group.add(new T.Mesh(g,new T.MeshStandardMaterial({vertexColors:true,roughness:.95})));
}
function sky(scene){
 const dome=new T.Mesh(new T.SphereGeometry(1550,48,24),new T.ShaderMaterial({
   side:T.BackSide,depthWrite:false,
   uniforms:{low:{value:new T.Color(0xe0ecf4)},high:{value:new T.Color(0x3375a7)},sun:{value:new T.Color(0xffe4b6)}},
   vertexShader:'varying vec3 dir;void main(){dir=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
   fragmentShader:`varying vec3 dir;uniform vec3 low,high,sun;
   float h(vec2 p){return fract(sin(dot(p,vec2(187.3,137.1)))*42163.21);}
   float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+1.),f.x),f.y);}
   void main(){vec3 d=normalize(dir);float t=max(d.y,0.);vec3 c=mix(low,high,pow(t,.55));float s=max(0.,dot(d,normalize(vec3(-.56,.45,-.67))));c+=sun*(.22*pow(s,16.)+1.8*pow(s,1550.));
   vec2 q=d.xz/(.21+t)*5.;float cloud=n(q)*.58+n(q*2.1)*.27+n(q*4.)*.15;
   c=mix(c,low*1.28,smoothstep(.56,.83,cloud)*smoothstep(.02,.37,t)*.7);gl_FragColor=vec4(c,1.);
   #include <tonemapping_fragment>
   #include <colorspace_fragment>
   }`
 }));
 scene.add(dome);
}
function trees(group,edge,end){
 const geom=new T.ConeGeometry(1,1,7);
 const bark=material(0x655b56),green=material(0x365758),snow=material(0xc9dde4);
 const fir=new T.InstancedMesh(geom,green,660),dust=new T.InstancedMesh(geom,snow,660);
 const temp=new T.Object3D();
 for(let i=0;i<220;i++){
   const upper=i>=160,dir=i%2?1:-1;
   const z=upper?15+hash(i+41)*165:320+hash(i+41)*257;
   const x=dir*(upper?edge+15+hash(i+99)*19:edge+22+hash(i+99)*95);
   const y=flankHeight(x,z,edge,end),height=2.7+hash(i+174)*6;
   if(i%4===0)box(group,bark,x,y+height*.25,-z,.25,height*.6,.25).castShadow=false;
   for(let j=0;j<3;j++){
     const r=height*(.23-.047*j),h=height*(.52-.07*j);
     temp.position.set(x,y+height*(.35+j*.21),-z);temp.scale.set(r,h,r);temp.rotation.y=hash(i)*3;temp.updateMatrix();
     fir.setMatrixAt(i*3+j,temp.matrix);
     temp.position.y+=h*.099;temp.scale.multiplyScalar(.84);temp.updateMatrix();dust.setMatrixAt(i*3+j,temp.matrix);
   }
 }
 group.add(fir,dust);
}
export function buildVenue(scene,count){
 sky(scene);
 const group=new T.Group();scene.add(group);
 const snow=material(0xf0f6fa,.91),ice=material(0xd5ebed,.50),groove=material(0xaecdd6,.56);
 const map=texture();snow.map=map;snow.bumpMap=map;snow.bumpScale=.12;
 ice.map=map;ice.bumpMap=map;ice.bumpScale=.042;
 const end=landingY(stadium),half=count*4;
 box(group,snow,0,end-3,-300,720,3,1100).castShadow=false;
 ridge(group,0,-955,1860,470,490,end-18,2.6);
 ridge(group,-630,-570,830,490,400,end-9,8);
 ridge(group,650,-480,840,530,410,end-13,3.8);
 ridge(group,-320,-477,285,390,147,end-8,3);
 ridge(group,323,-610,330,310,152,end-8,2);
 ridge(group,0,222,620,295,260,end-15,6);
 for(const side of [-1,1])flank(group,snow,side,half,end);
 const ravine=z=>rampY(Math.min(lip,z))-25-6*Math.sin(z*.023);
 strip(group,snow,0,2*half+10,-42,landingStart+.1,0,ravine);
 strip(group,snow,0,2*half+10,landingStart,stadium+40,0,landingY);
 strip(group,rubber,0,2*half+1.7,-6,lip,-.029,rampY);
 deckShell(group,2*half+1.7);
 const columns=[-3,19,43,72,104,140,173,lip-2];
 for(const side of [-1,1]){
   const edge=side*(half+.72);
   strip(group,wood,edge,.15,-4,lip,.72,rampY);
   strip(group,teal,edge,.17,-5,lip,-.44,rampY);
   strip(group,steel,edge,.24,-5,lip,-2.4,rampY);
   for(let z=-3;z<lip;z+=4.3){
     const y=rampY(z);
     box(group,steel,edge,y+.10,-z,.13,1.36,.16);
     const next=Math.min(z+4.3,lip);
     const rising=Math.floor((z+3)/4.3)%2===0;
     beam(group,steel,[edge,y-(rising?.58:2.42),-z],[edge,rampY(next)-(rising?2.42:.58),-next],.19);
   }
   for(const z of columns){
     const top=rampY(z)-1.98,bottom=ravine(z);
     const outer=edge+side*1.25;
     box(group,chalk,outer,bottom+.4,-z,2.3,2.5,2.9);
     beam(group,steel,[outer,bottom+.9,-z],[edge,top,-z],.62);
     beam(group,steel,[outer,bottom+1.5,-z-5.3],[edge,top,-z],.34);
     box(group,amber,edge,top,-z,.47,.68,1.32);
   }
 }
 for(const z of columns)box(group,steel,0,rampY(z)-2.03,-z,2*half+2.8,.60,.55);
 const face=new T.Mesh(new T.PlaneGeometry(2*half+10,landingY(landingStart)-ravine(landingStart)),chalk);
 face.position.set(0,(landingY(landingStart)+ravine(landingStart))/2,-landingStart);
 group.add(face);
 for(let lane=0;lane<count;lane++){
   const x=laneX(lane,count);
   strip(group,ice,x,7.86,-6,lip,.018,rampY);
   for(const s of [-1,1]){
     strip(group,groove,x+s*.21,.10,0,lip,.034,rampY);
     strip(group,teal,x+s*3.55,.095,0,windowStart,.04,rampY);
     strip(group,amber,x+s*3.55,.095,windowStart,lip,.04,rampY);
     strip(group,teal,x+s*3.84,.065,landingStart,stadium,.028,landingY);
     for(let d=20;d<=350;d+=10){
       const z=lip+d;box(group,d%40===0?red:teal,x+s*3.86,landingY(z)+.15,-z,.07,.32,.10);
     }
   }
   for(const z of [windowStart,lip-.4])box(group,amber,x,rampY(z)+.055,-z,7,.08,.24);
   box(group,rubber,x,rampY(0)-.17,3.03,7.8,.24,5.4);
   for(const s of [-1,1]){
     box(group,teal,x+s*3.34,114.04,1,.24,2.35,6);
     box(group,glass,x+s*3.15,114.69,0,.05,1.42,7.3);
     box(group,steel,x+s*3.40,115.72,1.1,.17,.25,8.02);
   }
   box(group,steel,x,112.55,3.1,7.9,.42,5.25);
   for(const side of [-1,1]){
     box(group,chalk,x+side*3.1,114.39,5.47,.38,3.04,.38);
     box(group,teal,x+side*3.21,113.46,3.5,.16,.68,4.06);
   }
   box(group,steel,x,116.2,2.94,7.6,.25,4.25);
   box(group,wood,x,115.96,2.94,7.7,.20,4.3);
   box(group,light,x,115.82,1.25,3.2,.045,.12);
   typography(group,'GATE  0'+(lane+1),2.35,.46,x,115.61,.77,Math.PI);
 }
 for(const side of [-1,1]){
   const x=side*(half+1);
   strip(group,steel,x,.35,lip-33,lip,-.37,rampY);
   strip(group,teal,x,.14,lip-26,lip,-.07,rampY);
   for(let i=0;i<7;i++){
     const z=lip-30+i*4.8,y=rampY(z);
     beam(group,steel,[x,y-.4,-z],[x+side*1.4,y-3.4,-z+2],.24);
   }
 }
 for(const d of [50,100,150,200,250,300,350]){
   const z=lip+d,y=landingY(z),x=half+2.28;
   box(group,steel,x,y+.64,-z,.18,1.3,.34);
   typography(group,d+' M',1.86,.47,x,y+1.08,-z+.24);
 }
 trees(group,half,end);
 for(const s of [-1,1]){
   const x=s*(half+9),z=-stadium+8;
   box(group,chalk,x+s*2.5,end-1.04,z,7.2,2.05,67);
   for(let row=0;row<8;row++){
     const xx=x+s*row*.81,yy=end+row*.48;
     box(group,chalk,xx,yy-.27,z,1.0,.53,67);
     box(group,steel,xx+s*.30,yy+.055,z,.10,.13,67);
     for(let n=0;n<48;n++){
       if(n%12===0||hash(n+row*52)<.24)continue;
       box(group,[teal,steel,amber,red][(n+row*3)%4],xx,yy+.26,z-32+n*1.35,.53,.36,.6).castShadow=false;
     }
   }
   const roof=box(group,steel,x+s*3.1,end+6.35,z,8,.30,69);roof.rotation.z=-s*.107;
   for(let d=-33;d<=35;d+=11){
     const zz=z+d;
     beam(group,steel,[x+s*6.1,end,zz],[x+s*6.1,end+6,zz],.29);
     beam(group,steel,[x+s*6.1,end+5.2,zz],[x-s*.6,end+6.75,zz],.20);
     box(group,light,x+s*.10,end+6.23,zz,1.2,.11,.35);
   }
   for(const zz of [z-38,z+40]){
     box(group,steel,x,end+7.2,zz,.30,14.4,.30);
     box(group,steel,x,end+14.15,zz,3.6,.98,.34);
     for(let j=-1;j<=1;j++)box(group,light,x+j*1.05,end+14.15,zz+.19,.86,.63,.12);
   }
 }
 const far=-stadium-17;
 box(group,steel,0,end+2.1,far,count*8+16,4.2,6);
 box(group,glass,0,end+2.45,far+3.02,count*8+14,2.6,.07);
 box(group,wood,0,end+4.25,far,count*8+18,.38,7);
 typography(group,'LAST SHIFT   /   ALPINE JUMP',9,1.2,0,end+5,far+3.03);
 batchScenery(group);
}
