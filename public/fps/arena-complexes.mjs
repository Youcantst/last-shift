const buildings=[
 {name:'CARGO CONTROL',x:47,z:39,w:12,d:10,h:4.6,span:6,tint:0xcc914e,cladding:'cargo'},
 {name:'FILTER WORKS',x:-49,z:-43,w:13,d:12,h:5.1,span:7,tint:0x62a9a0,cladding:'tank'},
 {name:'SIGNAL DEPOT',x:45,z:-43,w:12,d:13,h:5.5,span:6,tint:0xe3a853,cladding:'steel'},
 {name:'AGGREGATE LAB',x:-46,z:43,w:14,d:11,h:5.8,span:7,tint:0xd78351,cladding:'rock'},
 {name:'PRESSURE CONTROL',x:47,z:42,w:12,d:15,h:6.2,span:7,tint:0xb87963,cladding:'shutter'}
];
export function addComplex(id,{block,platform,ramp,solids,terrain}){
 const plan=buildings[id];
 const {x,z,w,d,h,span}=plan,offset=(w+span)/2;
 const wingWidth=w*.76,west=x-offset,east=x+offset;
 const steps=h*2.6,rampIn=z-d/2-steps+.22;
 const left=west-w/2-1,right=east+wingWidth/2+1;
 const minZ=rampIn-1,maxZ=z+d/2+1;
 function clashes(q){
   return q.x+q.w/2>left&&q.x-q.w/2<right&&q.z+q.d/2>minZ&&q.z-q.d/2<maxZ;
 }
 for(const list of [solids,terrain])for(let i=list.length-1;i>=0;i--)if(clashes(list[i]))list.splice(i,1);
 for(const [center,width,depth,style,door] of [[west,w,d,'facade',4],[east,wingWidth,d*.84,plan.cladding,3.4]]){
   platform(center,z,width,depth,h);
   for(const sign of [-1,1]){
     const zWall=z+sign*(depth/2-.29),segment=(width-door)/2;
     for(const side of [-1,1])block(center+side*(door/2+segment/2),zWall,segment,.55,h-.28,0,style);
     block(center,zWall,door,.55,h-2.68,2.4,style);
     const edge=center+sign*(width/2-.25);
     block(edge,z,.50,depth,.88,0,'parapet');
     block(edge,z,.45,depth,1.05,h-1.33,style);
   }
   for(const side of [-1,1])block(center+side*(width/2-.1),z+depth*.30,.20,depth*.32,.79,h,'rail');
   block(center,z+depth*.48,width,.19,.80,h,'rail');
   block(center+width*.29,z+.15,width*.27,.84,1.06,0,'steel');
 }
 const gapStart=west+w/2,gapEnd=east-wingWidth/2;
 platform((gapStart+gapEnd)/2,z,gapEnd-gapStart+.22,3.5,h,'bridge');
 for(const side of [-1,1])block((gapStart+gapEnd)/2,z+side*1.67,gapEnd-gapStart+.21,.13,.78,h,'rail');
 ramp(west,rampIn+steps/2,3.9,steps,0,h,'z','stairs');
 // Place the signature structures outside the walking centerlines.
 const features=[
   [[-2,6.4,4.9,2.4,2.7,'cargo'],[6,6.6,4.1,2.1,3.8,'cargo'],[.2,-6.3,2.3,2.2,2.1,'cargo']],
   [[.1,9.2,6.3,5.8,3.8,'tank'],[6.2,9.7,4.8,4.6,3.2,'tank'],[-7.6,8.6,3.8,3.5,2.6,'tank']],
   [[.0,8.5,11.0,2.7,3.1,'steel'],[4,-9.0,3.2,2.3,2.1,'steel'],[-2.2,-7.6,3.6,2.5,2.5,'steel']],
   [[1.1,8.2,7.3,4.3,3.9,'rock'],[-7.2,8.5,3.8,3.8,2.3,'rock'],[.1,-8.4,3.8,3.9,3.0,'rock']],
   [[.0,10,5.1,5.1,6.4,'tank'],[6.4,10.6,4,4,4.9,'tank'],[-5.8,10.1,3.6,3.6,4.4,'tank']]
 ];
 for(const [dx,dz,fw,fd,height,style] of features[id])block(x+dx,z+dz,fw,fd,height,0,style);
 return {...plan,west,east,wingWidth,rampIn,steps};
}
