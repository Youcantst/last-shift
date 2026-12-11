import * as T from 'three';

export function dressExpansion(root,d,{mat,box,rounded,sphere}){
 const {variant:v,shell,visor,accent}=d,ink=0x222a32;
 const head=(r,c,x,y,z,sx=1,sy=1,sz=1,glow=0)=>{
   const mesh=sphere(r,c,x,y,z,root,glow);mesh.scale.set(sx,sy,sz);return mesh;
 };
 const block=(w,h,z,c= shell,y=2,depth=.31)=>rounded(w,h,depth,c,0,y,z,root);
 const cone=(r,h,c,x,y,z,rx=0,rz=0,r2=0)=>{
   const mesh=new T.Mesh(new T.CylinderGeometry(r2,r,h,12),mat(c));
   mesh.position.set(x,y,z);mesh.rotation.set(rx,0,rz);root.add(mesh);return mesh;
 };
 const face=(c=visor)=>head(.218,c,0,2.0,.065,.92,1.12,1);
 const eyes=(c=ink,y=2.025,z=.255)=>[-1,1].forEach(side=>head(.033,c,side*.087,y,z,1,1,.55));
 const medallion=(c=accent)=>head(.06,c,0,1.53,.242,1,1,.31,.45);
 switch(v){
 case 'robot':
   block(.43,.39,.02);block(.31,.12,.181,ink,2.045,.055);eyes(accent,2.047,.218);
   cone(.014,.25,ink,.15,2.26,0);head(.034,accent,.15,2.39,0,1,1,1,1);medallion();break;
 case 'astronaut':
   head(.27,shell,0,2,.035);head(.231,visor,0,2.012,.168,1,.85,.60);
   head(.095,0xffffdb,-.085,2.085,.265,1,.21,.11);block(.33,.1,.15,accent,1.81,.15);break;
 case 'ninja':
   face(shell);block(.31,.09,.20,visor,2.042,.11);eyes(0xf5dfce);
   for(const side of [-1,1])rounded(.066,.34,.065,accent,side*.13,1.90,-.23,root).rotation.z=side*.4;
   block(.53,.08,.18,accent,1.22,.18);break;
 case 'cyborg':
   face();eyes();rounded(.19,.35,.147,0x677d92,.109,2,.19,root);
   head(.048,accent,.10,2.042,.274,1,1,.4,1.5);medallion();break;
 case 'alien':
   head(.23,shell,0,2.025,.01,1.05,1.31,.95);
   for(const side of [-1,1])head(.086,visor,side*.113,2.02,.175,.68,1.26,.52).rotation.z=side*.55;
   head(.09,accent,0,1.48,.21,.9,1.3,.3,.5);break;
 case 'knight':
   face(shell);block(.35,.25,.145,shell,1.99,.22);
   block(.35,.038,.266,visor,2.056,.038);
   for(const side of [-1,1])head(.134,shell,side*.29,1.66,0,1.12,.67,1.28);
   cone(.07,.26,accent,0,2.27,0,.45);break;
 case 'skeleton':
   head(.205,shell,0,2.045,.055);block(.278,.13,.15,shell,1.88,.18);eyes(ink,2.034,.251);
   for(let i=-2;i<=2;i++)box(.012,.073,.016,ink,i*.05,1.897,.252,root);
   block(.24,.37,0,ink,1.42,.17);
   for(let i=0;i<4;i++)block(.36-i*.024,.03,.207,shell,1.56-i*.081,.038);break;
 case 'zombie':
   face(shell);eyes(accent);block(.14,.038,.25,ink,1.925,.025);
   for(let i=0;i<4;i++)box(.018,.045,.018,ink,-.116+i*.035,2.114,.224,root).rotation.z=.5;
   rounded(.09,.40,.04,accent,.09,1.37,.254,root).rotation.z=.32;break;
 case 'demon':
   face(shell);eyes(accent);
   for(const side of [-1,1])cone(.078,.275,ink,side*.173,2.232,.018,-.12,-side*.47);
   cone(.07,.38,accent,0,1.15,-.29,-.89);break;
 case 'angel': {
   face();eyes();const halo=new T.Mesh(new T.TorusGeometry(.184,.022,10,36),mat(accent,1.2));
   halo.rotation.x=Math.PI/2;halo.position.y=2.34;root.add(halo);
   for(const side of [-1,1])for(let i=0;i<4;i++)head(.15,shell,side*(.25+i*.079),1.59+i*.07,-.244,.51,2.24,.39).rotation.z=side*.56;
   break;}
 case 'slime':
   head(.282,shell,0,1.979,.01,1.22,.87,.93);eyes(visor,2.018,.264);
   head(.285,shell,0,1.37,.039,1.06,1.07,.8);head(.085,accent,-.164,2.073,.212,1,.45,.4,.45);break;
 case 'shark':
   head(.233,shell,0,2,.04,1.02,1.05,1.22);
   head(.174,visor,0,1.95,.22,1,.56,1.05);eyes(ink,2.054,.243);
   cone(.12,.32,accent,0,1.72,-.27,-.9);break;
 case 'penguin':
   head(.236,shell,0,1.99,.032);head(.187,visor,0,1.995,.169,1,1,.58);eyes();
   cone(.08,.16,accent,0,1.971,.268,Math.PI/2);
   head(.25,visor,0,1.35,.12,1.04,1.27,.65);break;
 case 'dino':
   head(.227,shell,0,2,.03,1,1,1.08);head(.157,shell,0,1.97,.227,1,.61,1.1);eyes();
   for(let i=0;i<4;i++)cone(.075,.22,accent,0,2.21-i*.21,-.10-i*.06,-i*.31);
   cone(.133,.53,shell,0,1.13,-.38,-1.06);break;
 case 'bear':
   head(.245,shell,0,2.01,.006);head(.13,visor,0,1.964,.223,1,.69,.70);eyes();
   for(const side of [-1,1]){head(.093,shell,side*.169,2.19,.02);head(.049,visor,side*.169,2.19,.092);}
   head(.045,ink,0,1.99,.318,1,.69,.57);break;
 case 'detective':
 case 'cowboy':
 case 'wizard': {
   face();eyes();
   const width=v==='cowboy'?.66:v==='wizard'?.63:.48;
   const brim=cone(width*.5,.051,shell,0,2.151,.024);brim.scale.z=.79;
   cone(v==='wizard'?.21:.177,v==='wizard'?.36:.17,shell,0,v==='wizard'?2.34:2.238,.014,0,v==='wizard'?-.20:0,v==='wizard'?0:.137);
   block(.39,.075,.09,accent,2.17,.04);
   if(v==='detective')head(.071,0xaad8dd,.091,2.025,.237,1,1,.21);
   if(v==='cowboy')cone(.12,.18,accent,0,1.69,.21,0,Math.PI,.03);
   if(v==='wizard')medallion();
   break;}
 case 'golem':
   block(.43,.37,.034);block(.35,.07,.195,ink,2.023,.09);eyes(accent,2.029,.25);
   for(const side of [-1,1])rounded(.27,.23,.33,shell,side*.31,1.61,0,root).rotation.z=side*.20;
   medallion();break;
 case 'tv':
   block(.53,.37,.005);block(.445,.293,.175,visor,2,.092);eyes(accent,2.035,.228);
   block(.107,.02,.231,accent,1.98,.019);
   for(const side of [-1,1])cone(.015,.20,ink,side*.09,2.248,0,0,-side*.43);break;
 }
}
