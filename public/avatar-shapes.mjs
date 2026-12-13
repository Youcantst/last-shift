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
 const lens=(x,y,r,c=accent,z=.255)=>{head(r+.025,ink,x,y,z-.03,1,1,.54);head(r,c,x,y,z,1,1,.40,.68);head(r*.32,0xf1ffff,x-r*.28,y+r*.30,z+r*.35,1,.45,.25);};
 const rim=(x,y,z,r,c)=>{const m=new T.Mesh(new T.TorusGeometry(r,.016,8,26),mat(c));m.position.set(x,y,z);root.add(m);return m;};
 const fin=(x,y,z,w,h,c,roll)=>rounded(w,h,.072,c,x,y,z,root).rotation.z=roll;
 const helmet=(width=.46)=>{block(width,.37,.013,shell,2,.36);block(width*.79,.132,.208,visor,2.033,.135);};
 const sideCaps=(r=.085)=>[-1,1].forEach(s=>head(r,accent,s*.242,2.01,.014,.55,1,1,.23));
 const vents=(count=4)=>{for(let k=0;k<count;k++)fin((k-(count-1)/2)*.058,1.909,.242,.026,.074,ink,-.18);};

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
 case 'sun-crown':
   helmet();rim(0,2.14,-.02,.286,accent);lens(0,2.039,.085);
   for(let n=0;n<7;n++){const a=(n-3)*.34;cone(.023,.14,accent,Math.sin(a)*.29,2.13+Math.cos(a)*.29,-.02,0,-a);}
   medallion();break;
 case 'glacier-helm':
   helmet();sideCaps();block(.43,.035,.262,accent,2.11,.037);
   for(const s of [-1,1]){cone(.076,.26,accent,s*.169,2.23,.023,.18,-s*.24,.019);fin(s*.185,1.93,.19,.08,.16,visor,s*.48);}
   break;
 case 'deep-diver':
   head(.274,shell,0,2,.02);rim(0,2.01,.235,.163,accent);lens(0,2.01,.141,visor,.239);
   for(const s of [-1,1]){head(.10,ink,s*.235,1.97,0);lens(s*.20,1.977,.035,accent,.12);}
   block(.49,.082,.002,accent,1.789,.39);break;
 case 'dune-scarf':
   face(shell);block(.35,.073,.203,visor,2.067,.11);block(.37,.037,.238,accent,2.113,.065);
   for(let n=0;n<3;n++)block(.39-n*.018,.045,.118,0xc38363,1.84+n*.05,.28);
   fin(-.24,1.77,-.15,.105,.34,accent,-.42);break;
 case 'forest-antler':
   helmet();lens(0,2.065,.041);
   for(const s of [-1,1]){cone(.047,.22,shell,s*.19,2.24,0,0,-s*.53,.026);cone(.028,.19,accent,s*.239,2.36,0,0,s*.25);cone(.021,.106,accent,s*.314,2.28,.002,0,-s*.80);}
   vents();break;
 case 'aurora-dish':
   face(shell);block(.34,.095,.204,visor,2.025,.12);lens(.105,2.026,.05);
   cone(.018,.24,ink,-.19,2.235,-.03,0,.29);head(.112,accent,-.225,2.33,-.027,1,.38,1).rotation.z=.25;
   fin(.255,2.01,-.03,.085,.22,accent,.11);break;
 case 'storm-pilot':
   helmet();sideCaps(.10);
   for(const s of [-1,1]){fin(s*.258,2.16,-.02,.048,.22,accent,-s*.45);lens(s*.078,2.062,.044,accent,.275);}
   block(.23,.077,.242,shell,1.923,.095);break;
 case 'forge-mask':
   helmet(.49);block(.36,.184,.21,ink,1.96,.13);
   for(let n=0;n<5;n++)fin((n-2)*.052,1.943,.28,.025,.107,accent,-.16);
   block(.37,.037,.268,accent,2.058,.044);sideCaps();break;
 case 'fox-hood':
   face(shell);eyes(ink,2.065,.257);
   for(const s of [-1,1]){cone(.09,.22,shell,s*.15,2.235,.018,0,-s*.15);cone(.044,.126,accent,s*.15,2.232,.073,0,-s*.15);head(.111,visor,s*.079,1.958,.20,1,.65,.67);}
   head(.043,ink,0,1.99,.287,1,.7,.72);break;
 case 'moon-rabbit':
   face(shell);block(.299,.109,.197,visor,2.041,.094);eyes(accent,2.044,.258);
   for(const s of [-1,1]){head(.082,shell,s*.114,2.30,.008,.77,2.6,.79).rotation.z=-s*.15;head(.055,accent,s*.136,2.32,.054,.65,2.52,.32).rotation.z=-s*.15;}
   break;
 case 'owl-cowl':
   face(shell);
   for(const s of [-1,1]){lens(s*.102,2.027,.069,accent,.231);cone(.057,.125,shell,s*.178,2.171,0,0,-s*.48);}
   cone(.047,.11,visor,0,1.959,.271,0,Math.PI,.025);break;
 case 'crystal-rig':
   helmet();lens(0,2.04,.060);
   for(let n=0;n<5;n++){
     const m=new T.Mesh(new T.OctahedronGeometry(.096,0),mat(accent,.34));
     m.position.set((n-2)*.091,2.22+(n%2)*.058,-.032);m.scale.set(.62,1.6,.79);m.rotation.z=(2-n)*.24;root.add(m);
   }
   medallion();break;
 case 'comet-racer':
   head(.24,shell,0,2.024,.02,1.1,.88,1.19);block(.419,.084,.209,visor,2.05,.15);
   for(const s of [-1,1]){fin(s*.24,2.108,-.11,.073,.20,accent,s*.51);fin(s*.196,2.14,.145,.026,.115,accent,s*.46);}
   block(.32,.031,.23,accent,2.114,.06);break;
 case 'gear-smith':
   helmet();lens(-.108,2.028,.055,accent);lens(.099,2.029,.076,0x78d5ce);vents();
   for(let n=0;n<9;n++){const a=n*Math.PI*2/9;fin(.099+Math.cos(a)*.11,2.029+Math.sin(a)*.11,.207,.03,.043,accent,a-Math.PI/2);}
   break;
 case 'ocean-probe':
   block(.42,.42,.01,shell,1.993,.36);lens(0,2.04,.092,accent);
   for(const s of [-1,1]){rim(s*.251,2,-.015,.081,accent).rotation.y=Math.PI/2;fin(s*.257,1.92,-.065,.045,.20,shell,s*.2);}
   block(.183,.037,.204,visor,1.885,.078);break;
 case 'star-scribe':
   face(shell);helmet(.37);medallion();
   rim(.12,2.183,.035,.119,accent);rim(.12,2.183,.040,.078,shell);
   for(const s of [-1,1]){lens(s*.080,2.035,.035,accent);fin(s*.19,1.941,-.107,.063,.29,shell,s*.37);}
   break;
 case 'ash-nomad':
   head(.252,shell,0,1.985,.002,1.05,1.08,1.0);block(.36,.21,.148,visor,2,.2);
   block(.31,.041,.261,accent,2.051,.054);vents(3);
   fin(-.19,1.91,-.136,.135,.30,shell,.28);fin(.19,1.91,-.136,.135,.30,shell,-.28);break;
 case 'neon-courier':
   helmet();block(.407,.051,.278,accent,2.053,.043);sideCaps(.075);
   for(let n=0;n<3;n++)fin(.103+n*.051,2.134,.18,.023,.064,accent,-.42);
   fin(-.19,2.228,-.04,.043,.163,accent,.43);break;
 case 'dusk-samurai':
   face(shell);block(.38,.095,.203,visor,2.029,.13);
   for(const s of [-1,1]){cone(.058,.215,accent,s*.167,2.222,0,0,-s*.66,.009);for(let n=0;n<3;n++)fin(s*(.224+n*.012),2.005-n*.052,.047,.081,.045,shell,s*.28);}
   block(.26,.075,.246,ink,1.925,.093);break;
 case 'orbital-hauler':
   helmet(.49);block(.36,.157,.224,ink,1.991,.12);lens(0,2.028,.061,accent,.28);vents(5);
   for(const s of [-1,1]){rounded(.123,.215,.21,accent,s*.252,1.96,.01,root);for(let n=0;n<3;n++)fin(s*.266,1.905+n*.065,.127,.033,.058,ink,-.44);}
   break;

 }
}
