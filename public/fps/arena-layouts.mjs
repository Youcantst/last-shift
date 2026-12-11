export const arenaNames=['貨物ヤード','水処理プラント','鉄道整備区','採石場','製油所'];

export function outerDistrict(id,{block,platform,ramp,court}){
 if(id===0){
   // Loading sheds flank two offset rows of stacked containers.
   for(const [x,z,w,d,h] of [[-48,-51,19,9,7],[46,52,20,10,7],[-55,32,12,18,6],[54,-35,13,18,6]])
     block(x,z,w,d,h,0,'facade');
   for(const [x,z,w,d,h] of [[-22,-58,16,4,5],[1,-51,12,4,3],[24,-60,18,4,5],[-30,57,12,5,4],[-6,51,15,4,6],[20,60,18,4,4],[-57,-14,8,5,4],[57,14,8,5,4]])
     block(x,z,w,d,h,0,'cargo');
   court(37,-50,14,8,1.1);ramp(27,-50,7,5,0,1.1,'x','stairs');
 }else if(id===1){
   // Tall pump houses obscure the paths around low settling basins.
   for(const [x,z,w,d,h] of [[-54,-40,12,18,8],[51,39,14,19,8],[-30,54,18,8,7],[31,-55,22,8,7]])
     block(x,z,w,d,h,0,'shutter');
   for(const [x,z,d] of [[-36,-58,8],[-9,-50,10],[11,-61,8],[46,-47,9],[-52,49,9],[-10,57,12],[20,50,9],[46,59,8],[-57,11,9],[59,-10,9]])
     block(x,z,d,d,6,0,'tank');
   platform(0,47,22,4,3.1);ramp(-16,47,10,4,0,3.1);ramp(16,47,10,4,3.1,0);
 }else if(id===2){
   // Rail platforms, wagon corridors and a footbridge above the tracks.
   for(const [z,y] of [[-17,1.15],[18,1.35]]){
     court(0,z,50,6,y);ramp(-31,z,12,6,0,y,'x','stairs');ramp(31,z,12,6,y,0,'x','stairs');
   }
   for(const [x,z,w] of [[-27,-8,27],[13,-8,34],[44,1,21],[-28,8,31],[19,9,27],[-36,-39,22],[9,-42,22],[40,34,24],[-14,38,28]])
     block(x,z,w,4,3.7,0,'cargo');
   platform(5,1,5,37,4.9,'bridge');ramp(5,-24,5,10,0,4.9,'z','stairs');ramp(5,26,5,13,4.9,0,'z','stairs');
   for(const [x,z,w,d] of [[-48,-52,20,13],[44,-50,19,17],[-48,44,24,13],[42,52,22,10],[-56,13,10,14],[54,-18,14,10]])
     block(x,z,w,d,7.5,0,'shutter');
   for(const [x,z] of [[-23,-55],[14,-57],[39,-35],[-27,52],[-11,50],[18,54]])block(x,z,6,3,2.1,0,'steel');
 }else if(id===3){
   // Raised quarry shelves switch back toward an open crusher yard.
   court(-30,-33,34,19,3.8);ramp(-30,-16,8,15,3.8,0,'z');
   court(34,30,37,18,4.2);ramp(34,13,8,16,0,4.2,'z');
   court(28,-41,24,13,2.0);ramp(10,-41,12,5,0,2.0);
   court(-26,41,27,14,2.7);ramp(-7,41,11,5,2.7,0);
   platform(0,15,24,5,3.3,'bridge');ramp(-18,15,12,5,0,3.3);ramp(18,15,12,5,3.3,0);
   for(const [x,z,w,d,h] of [[-52,-44,16,15,6],[-38,-55,13,9,6],[-56,22,12,22,7],[-21,2,7,8,5],[2,-26,9,5,4],[18,2,8,9,6],[52,45,16,12,8],[46,-25,13,10,5],[-10,56,11,10,6],[33,54,14,9,5]])
     block(x,z,w,d,h,0,'rock');
   block(-48,47,10,8,5,0,'shutter');block(46,-50,11,11,6,0,'facade');block(7,-3,7,4,3,0,'steel');
 }else{
   // Tank clusters enclose pipe alleys, with a cross-plant overhead walkway.
   for(const [x,z,d,h] of [[-42,-32,13,10],[-25,-37,11,8],[-6,-43,15,11],[15,-34,10,8],[38,-47,12,10],[52,-30,11,9],[-52,29,11,8],[-34,35,15,11],[-14,40,13,10],[9,31,10,7],[29,41,12,9],[50,37,14,10],[-14,-8,8,6],[14,8,8,7]])
     block(x,z,d,d,h,0,'tank');
   platform(0,1,49,5,4.4,'bridge');ramp(-32,1,15,5,0,4.4);ramp(32,1,15,5,4.4,0);
   for(const [x,z,w,d] of [[-54,-52,19,12],[53,54,17,12],[-47,50,18,8],[35,-22,12,5],[-37,18,12,5],[2,53,15,9]])
     block(x,z,w,d,6.6,0,'shutter');
   for(const [x,z,w,d] of [[-20,-19,8,2],[12,-21,2,10],[23,23,10,2],[-21,29,2,9],[-42,4,4,6],[43,-4,4,6]])
     block(x,z,w,d,2.5,0,'steel');
 }
}
