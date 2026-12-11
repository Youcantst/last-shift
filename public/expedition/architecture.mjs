// Rectangles describe recognizable buildings and large rooms. Cell addresses
// are retained for checkpoint/feature IDs and streaming, even across open rooms.
const districts=[
 [['vestibule',0,0,1,2,3.2],['offices',1,0,3,3,3.4],['collapsed floor',3,3,3,3,4.7],['annex',0,4,2,4,3.05],['hall',6,2,4,2,3.7]],
 [['pool hall',0,0,4,3,10.5],['changing rooms',0,3,2,3,3.3],['cistern',4,1,3,5,8.5],['filtration',2,5,2,4,4.4]],
 [['concourse',0,0,4,2,5.7],['platform',1,2,2,7,6.6],['tracks',3,2,1,9,5.9],['service',4,4,3,2,3.6],['train shed',4,6,5,4,9.3]],
 [['service entry',0,0,2,1,3.35],['pipe corridor',1,1,1,7,3.6],['pumps',2,3,4,2,5.55],['vent chambers',2,6,3,3,3.35],['main tunnel',5,5,2,6,4.8]],
 [['hotel lobby',0,0,3,3,7.7],['guest corridor',3,1,1,7,3.3],['guest rooms',4,1,3,4,3.15],['banquet room',0,4,3,3,5.8],['laundry',4,6,3,3,3.75]],
 [['sales floor',0,0,5,4,5.1],['freezers',0,4,2,4,3.65],['loading bay',3,4,4,3,6.9],['stockroom',5,0,3,3,5.5]],
 [['archive entry',0,0,1,2,5.6],['reading court',1,0,4,4,9.5],['stacks',5,1,4,3,4.5],['drain',0,4,3,2,3.7],['vault',3,4,3,4,8.15]],
 [['avenue',0,0,2,9,13],['square',2,1,4,4,13],['alley',6,1,1,6,13],['courtyard',3,6,3,3,13],['cross street',1,9,8,2,13]],
 [['orientation',0,0,2,2,4.1],['reflecting hall',2,0,3,5,8.7],['observation',0,3,2,3,3.65],['side gallery',5,2,3,2,5.25],['service',4,6,4,3,3.5]],
 [['departure hall',0,0,5,3,10.5],['security',2,3,3,2,5.1],['baggage',0,5,4,3,4.8],['service corridor',5,2,1,8,3.6],['gate hall',6,4,4,4,8.8]]
];
const roomDepth=[3.2,4.6,4.2,3.2,3.35,4.2,4.2,13,5.1,4.8];
const hash=(i,j,level)=>((Math.imul(i+13,73856093)^Math.imul(j+31,19349663)^Math.imul(level+3,83492791))>>>0);
export function buildingAt(level,size,tile){
 const byCell=new Int16Array(size*size).fill(-1),rooms=[];
 function room(spec,dx=0,dz=0,wing=false){
   const [name,x,z,w,d,h]=spec,id=rooms.length;
   rooms.push({name,h,wing});
   for(let j=z+dz;j<Math.min(size,z+dz+d);j++)for(let i=x+dx;i<Math.min(size,x+dx+w);i++)
     if(byCell[j*size+i]===-1)byCell[j*size+i]=id;
 }
 for(const spec of districts[level])room(spec);
 // The wings use different footprints and heights from the entrance composition.
 for(let z=0;z<size;z++)for(let x=0;x<size;x++){
   if(byCell[z*size+x]!==-1)continue;
   const seed=hash(x,z,level),axis=level===2||level===3||level===4;
   room(['wing',x,z,1+seed%(axis?2:4),1+(seed>>>9)%(axis?5:3),roomDepth[level]+((seed>>>17)%6)*.31],0,0,true);
 }
 const same=(i,j,k,l)=>byCell[j*size+i]===byCell[l*size+k];
 const area=(i,j)=>rooms[byCell[j*size+i]];
 const parents=Int16Array.from(byCell,(_,i)=>i);
 function root(i){while(i!==parents[i]){parents[i]=parents[parents[i]];i=parents[i];}return i;}
 const doors=new Set(), edges=[];
 const key=(i,j,k,l)=>Math.min(j*size+i,l*size+k)*2+Number(i===k);
 for(let j=0;j<size;j++)for(let i=0;i<size;i++){
   for(const [k,l] of [[i+1,j],[i,j+1]]){
     if(k>=size||l>=size)continue;
     edges.push({i,j,k,l,inside:same(i,j,k,l),rank:hash(i+(i===k?size:0),j,level)});
   }
 }
 edges.sort((a,b)=>Number(b.inside)-Number(a.inside)||a.rank-b.rank);
 for(const {i,j,k,l,inside,rank} of edges){
   const a=root(j*size+i),b=root(l*size+k);
   if(inside||a!==b||rank%13===0){doors.add(key(i,j,k,l));parents[a]=b;}
 }
 const valid=(i,j)=>i>=0&&j>=0&&i<size&&j<size;
 function passage(i,j,k,l,width){
   if(!valid(i,j)||!valid(k,l)||!doors.has(key(i,j,k,l)))return {width:0,offset:0,merged:false};
   if(same(i,j,k,l))return {width:tile+.02,offset:0,merged:true};
   const seed=hash(Math.min(i,k),Math.min(j,l)+(i===k?size:0),level);
   return {width:Math.max(2.15,width*(.68+(seed%11)*.077)),offset:((seed>>>7)%9-4)*.69,merged:false};
 }
 return {area,passage};
}
