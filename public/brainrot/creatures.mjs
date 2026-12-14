import * as T from 'three';
import {premium} from './balance.mjs';
const TAU=Math.PI*2;
const shoulders=new T.Shape();
shoulders.moveTo(-.39,-.41);shoulders.bezierCurveTo(-.59,-.15,-.50,.36,-.26,.45);
shoulders.bezierCurveTo(-.10,.54,.11,.54,.26,.45);shoulders.bezierCurveTo(.50,.36,.59,-.15,.39,-.41);
shoulders.bezierCurveTo(.23,-.59,-.23,-.59,-.39,-.41);
const sculptedBody=new T.ExtrudeGeometry(shoulders,{depth:.53,bevelEnabled:true,bevelSegments:3,steps:1,bevelSize:.11,bevelThickness:.17,curveSegments:12});
sculptedBody.translate(0,0,-.265);
const partGeo={
 shell:sculptedBody,
 orb:new T.SphereGeometry(.5,18,13),
 armor:new T.IcosahedronGeometry(.61,1),
 spike:new T.ConeGeometry(.5,1,10),
 limb:new T.CapsuleGeometry(.25,.5,5,10),
 fin:new T.OctahedronGeometry(.62),
 ring:new T.TorusGeometry(.6,.026,7,35),
 wheel:new T.CylinderGeometry(.5,.5,.21,19),
};
const materials=new Map();
function makePart(parent,type,color,xyz,shape,emissive=false,black=false){
 const c=new T.Color(black?0:color), key=c.getHex()+'/'+emissive+'/'+black+'/'+(type==='armor');
 if(!materials.has(key))materials.set(key,black?new T.MeshBasicMaterial({color:0}):new T.MeshStandardMaterial({color:c,metalness:type==='armor'?.34:.06,roughness:.52,emissive:emissive?c:0,emissiveIntensity:emissive?.68:0}));
 const part=new T.Mesh(partGeo[type],materials.get(key));
 part.position.set(...xyz);part.scale.set(...shape);parent.add(part);return part;
}
function pivot(parent,x,y,z){
 const node=new T.Group();node.position.set(x,y,z);parent.add(node);return node;
}
const accent=(h,s=.65,l=.56)=>new T.Color().setHSL((h+1)%1,s,l);
const hash=(id,salt)=>((Math.imul(id+23,1664525)+Math.imul(salt+11,1013904223))>>>0)%997/997;
const names=['owl','beast','rider','basin','griffin','drake','wyvern','trijaw','whale','pair','spirit','basin','pair','wheel','sprout','tower','chimera'];
const template=['beast','owl','crab','whale','sprout','wheel','tower','drake','spirit','basin','chimera','griffin','trijaw','pair'];
export function creatureModel(d,attribute='normal',silhouette=false){
 const root=new T.Group(), rig=new T.Group();root.add(rig);
 const family=names[d.id]??template[d.id%template.length];
 const signature={1:0xc5253d,7:0xa92535,8:0x648ec5,13:0xb36943}[d.id];
 const color=({gold:0xeac05e,diamond:0x82d6ff,rainbow:0x89e7b1,candy:0xf37eac,galaxy:0x735bd7,crystal:0xb8e5ee,yin:0x515473})[attribute]??signature??accent(d.coat,.60,.50);
 const light=attribute==='normal'?accent(d.coat+.09,.57,.73):new T.Color(color).lerp(new T.Color(0xffffff),.48);
 const shadow=new T.Color(color).multiplyScalar(.48), bright=accent(d.coat+.41,.86,.65);
 const upper=premium(d), aquatic=['whale','spirit','basin'].includes(family), wings=['owl','griffin','wyvern','drake'].includes(family);
 const quad=['beast','griffin','trijaw','rider','chimera'].includes(family), radial=family==='crab';
 const mass=upper?1.23+(d.rank-5)*.12:1;
 const width=(.70+hash(d.id,8)*.47)*(upper?1.24:1), depth=quad?1.37:.74+hash(d.id,13)*.32;
 const bodyY=family==='tower'?1.33:aquatic?1.05:.93;
 const modelPart=(parent,kind,c,x,y,z,sx,sy,sz,glow=false)=>makePart(parent,kind,c,[x,y,z],[sx,sy,sz],glow,silhouette);
 rig.scale.setScalar(mass);
 const body=pivot(rig,0,bodyY,0);
 modelPart(body,family==='tower'?'armor':aquatic?'orb':'shell',color,0,0,0,width,.95,depth);
 modelPart(body,'orb',light,0,-.14,-.23,width*.76,.65,depth*.72);
 let wheel=null;
 if(family==='wheel'){
   wheel=pivot(body,0,-.55,.06);
   modelPart(wheel,'wheel',shadow,0,-.03,0,.73,.93,.73).rotation.z=Math.PI/2;
   for(const side of [-1,1]){
     modelPart(wheel,'orb',light,side*.098,-.03,0,.07,.36,.36);
     for(let i=0;i<6;i++){
       const a=i*TAU/6;
       modelPart(wheel,'limb',color,side*.13,Math.cos(a)*.19,Math.sin(a)*.19,.064,.20,.067).rotation.x=a;
     }
   }
 }
 if(family==='tower'){
   modelPart(body,'spike',shadow,0,.96,0,1.12,.56,1.11);
   modelPart(body,'armor',light,0,.62,-.34,.36,.24,.13);
 }
 if(family==='basin'){
   const bowl=modelPart(body,'ring',light,0,-.04,-.11,1.01,.82,1.22);bowl.rotation.x=Math.PI/2;
 }
 if(d.id===1){
   for(let i=0;i<24;i++){
     const a=i*2.39996, y=-.40+(i%9)*.10, r=Math.sqrt(Math.max(.16,1-y*y*4));
     modelPart(body,'fin',0xffcf80,Math.cos(a)*width*.54*r,y,Math.sin(a)*depth*.51*r,.048,.070,.035).rotation.y=-a;
   }
   for(let i=0;i<6;i++){
     const a=i*TAU/6;
     const leaf=modelPart(body,'fin',i%2?0x6bb749:0x39884f,Math.cos(a)*.27,.56,Math.sin(a)*.26,.66,.099,.23);
     leaf.rotation.y=-a;leaf.rotation.z=.16;
   }
 }
 if(family==='whale'){
   for(let k=0;k<6;k++)modelPart(body,'limb',light,(k-2.5)*.096,-.25,-.39,.051,.2,.055).rotation.x=-.43;
 }
 const heads=[], count=family==='trijaw'?3:family==='pair'?2:1;
 for(let i=0;i<count;i++){
   const x=(i-(count-1)*.5)*.53;
   const head=pivot(body,x,quad?.48:.60,quad?-.43:-.10);
   heads.push(head);
   const snout=['trijaw','beast','wyvern','drake','chimera'].includes(family);
   modelPart(head,upper?'armor':'orb',color,0,.06,0,count===1?.72:.53,.63,.63);
   modelPart(head,'orb',light,0,-.07,-.20,.38,.32,snout?.52:.27);
   if(d.id===1){
     const trunk=pivot(head,0,-.13,-.32);
     modelPart(trunk,'limb',color,0,-.23,-.08,.21,.58,.23).rotation.x=.30;
     modelPart(trunk,'limb',color,0,-.48,-.16,.16,.30,.18).rotation.x=-.52;
     for(const side of [-1,1]){
       modelPart(head,'orb',color,side*.40,-.025,.04,.16,.63,.47).rotation.z=side*.19;
       modelPart(head,'orb',light,side*.465,-.027,.025,.051,.47,.34);
       modelPart(head,'spike',0xfff1d2,side*.185,-.14,-.37,.11,.34,.13).rotation.x=-1.22;
     }
     head.userData.trunk=trunk;
   }
   if(d.id===7){
     const jaw=pivot(head,0,-.21,-.32);
     modelPart(jaw,'armor',shadow,0,-.023,-.135,.43,.15,.40);
     for(const side of [-1,1])for(let t=0;t<3;t++){
       modelPart(jaw,'spike',0xffe4ca,side*.135,.075,-.069-t*.086,.059,.135,.059);
     }
     head.userData.jaw=jaw;
   }
   for(const s of [-1,1]){
     modelPart(head,'orb',0x13222b,s*.15,.07,-.292,.115,.13,.073);
     modelPart(head,'orb',bright,s*.15,.079,-.328,.047,.061,.027,upper);
     modelPart(head,'orb',0xffffff,s*.15-.018,.103,-.347,.023,.024,.015);
     if(snout&&d.id!==1){
       modelPart(head,'orb',shadow,s*.09,-.055,-.433,.088,.066,.053);
       for(let dot=0;dot<3;dot++)modelPart(head,'orb',shadow,s*(.105+dot*.035),-.105+(dot%2)*.025,-.374,.023,.021,.017);
     }
     const crest=modelPart(head,upper||wings?'spike':'orb',s===1?light:color,s*.22,.34,.022,.19,.31+hash(d.id,i+19)*.19,.22);
     crest.rotation.z=s*-.37;
     if(!upper&&!wings)modelPart(head,'orb',light,s*.232,.373,-.075,.104,.23,.085).rotation.z=s*-.37;
   }
 }
 const limbs=[];
 if(!aquatic&&!wheel){
   const rows=radial?[-.34,-.08,.18,.43]:quad?[-.42,.42]:[.03];
   for(const z of rows)for(const side of [-1,1]){
     const a=pivot(body,side*(width*.37),-.24,z), b=pivot(a,0,-.32,0);
     modelPart(a,'limb',color,0,-.16,0,.31,.43,.31);
     modelPart(b,'limb',shadow,0,-.14,0,.24,.35,.245);
     modelPart(b,'orb',light,0,-.30,-.11,.30,.18,.44);
     if(upper)for(let c=0;c<2;c++)modelPart(b,'spike',bright,c*.11-.055,-.3,-.29,.067,.14,.07).rotation.x=-Math.PI/2;
     limbs.push({a,b,side,z,phase:side*Math.PI*.5+z*4});
   }
 }
 const sails=[];
 if(wings||aquatic||radial)for(const side of [-1,1]){
   const wing=pivot(body,side*width*.42,.14,.03),tip=pivot(wing,side*.54,0,.035);sails.push({wing,tip,side});
   modelPart(wing,'armor',light,side*.28,0,.06,.74,.23,.52);
   for(let i=0;i<5;i++){const ray=modelPart(tip,'fin',i%2?color:light,side*(.18+i*.115),.018,.04+i*.065,.50,.13,.25);ray.rotation.y=side*(.42+i*.12);}
 }
 const tail=pivot(body,0,-.04,depth*.42),tailTip=pivot(tail,0,0,.43);
 modelPart(tail,'limb',shadow,0,0,.23,.24,.65,.25).rotation.x=Math.PI/2;
 modelPart(tailTip,aquatic?'fin':'spike',light,0,.04,.16,aquatic?.83:.30,.43,.22).rotation.x=-.9;
 if(family==='sprout'||family==='tower')for(let i=0;i<4;i++)modelPart(body,'fin',light,Math.sin(i*1.6)*.36,.94+hash(d.id,i+50)*.31,Math.cos(i*1.6)*.25,.34,.47,.21).rotation.z=i*.7;
 if(upper){
   for(let i=0;i<7;i++)modelPart(body,'armor',i%2?shadow:light,(i%2-.5)*width,.21+Math.floor(i/2)*.12,depth*.44-i*.13,.37,.25,.34).rotation.z=(i%2-.5)*.52;
 }
 if(family==='owl'||family==='griffin'){
   for(const side of [-1,1])for(let i=0;i<5;i++){
     const feather=modelPart(body,'fin',i%2?light:color,side*(.22+i*.056),.04-i*.067,-.44,.18,.24,.065);
     feather.rotation.z=side*(.20+i*.11);
   }
 }
 if(family==='wheel'||family==='tower')for(let i=0;i<12;i++){
   const a=i*TAU/12;
   modelPart(body,'limb',i%3?light:shadow,Math.sin(a)*.32,Math.cos(a)*.33,-.40,.048,i%3?.09:.14,.044).rotation.z=-a;
 }
 const effects=[];
 if(upper&&!silhouette){
   for(let i=0;i<5;i++)effects.push(modelPart(rig,'fin',bright,0,0,0,.10,.23,.10,true));
   const ring=modelPart(rig,'ring',bright,0,.10,0,1.22,1.22,1,true);ring.rotation.x=Math.PI/2;effects.push(ring);
 }
 const cadence=3.6+hash(d.id,23)*3.1, drift=hash(d.id,29)*TAU, swing=.21+hash(d.id,37)*.47, breathing=1.04+hash(d.id,47)*1.25;
 const gait=family==='wheel'?0.08:family==='tower'?.62:1;
 root.userData.labelHeight=(bodyY+1.29)*mass;
 root.userData.pose=(time,walk)=>{
   const phase=time*cadence+drift, idle=time*breathing+drift;
   body.position.y=bodyY+(walk?(aquatic?.16:.065)*Math.sin(aquatic?phase*.58:phase*2):.035*Math.sin(idle));
   if(wheel)wheel.rotation.x=walk?time*(cadence+2):.14*Math.sin(idle);
   body.rotation.z=(walk?.105:.035)*Math.sin(walk?phase:idle);body.rotation.x=walk?(aquatic?.12:.055)*Math.cos(phase):.032*Math.cos(idle);
   for(const [i,head] of heads.entries()){head.rotation.y=(walk?.10:.26)*Math.sin((walk?phase*.56:idle)+i*.61);head.rotation.x=.105*Math.sin((walk?phase:idle*.7)+i*.9);
     if(head.userData.jaw)head.userData.jaw.rotation.x=.13+.16*Math.max(0,Math.sin(idle+i*1.2));
     if(head.userData.trunk)head.userData.trunk.rotation.x=.20*Math.sin(walk?phase*.48:idle);
   }
   for(const {a,b,side,z,phase:offset} of limbs){
     const f=phase+offset+(hash(d.id,7)*side+z)*.43;
     a.rotation.x=walk?Math.sin(f)*swing*gait:.05*Math.cos(idle+offset);
     a.rotation.z=side*(radial?.56:.05)+Math.sin(f)*.043;
     b.rotation.x=walk?Math.max(0,Math.cos(f+.42))*(.36+swing*.62):.13;
   }
   for(const {wing,tip,side} of sails){
     wing.rotation.z=side*((walk?.37:.16)*Math.sin((walk?phase:idle)+side*.13)+.23);
     tip.rotation.z=side*.19*Math.sin((walk?phase:idle)-.75);
   }
   tail.rotation.y=.28*Math.sin(walk?phase*.66:idle*.79);tailTip.rotation.y=.30*Math.sin((walk?phase*.66:idle*.79)-.64);
   for(let i=0;i<effects.length-1;i++){const a=time*.94+i*TAU/5;effects[i].position.set(Math.cos(a)*(.85+width*.37),1.0+Math.sin(a*2)*.43,Math.sin(a)*(.67+depth*.37));effects[i].rotation.y=a;}
   if(effects.length)effects.at(-1).rotation.z=time*.46;
 };
 return root;
}
