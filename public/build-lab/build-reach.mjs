export const cellSize=4;
export function isBuildInFront(piece,player,tolerance=0){
 if(piece.type==='floor'&&Math.abs(piece.x-player.x)<=cellSize/2+tolerance&&
   Math.abs(piece.z-player.z)<=cellSize/2+tolerance&&piece.y<=player.y+(duelStairSupport(piece)===piece.y&&piece.y>0?1.05:.2)+tolerance)return true;
 const forwardX=-Math.sin(player.yaw),forwardZ=-Math.cos(player.yaw);
 const center=(piece.x-player.x)*forwardX+(piece.z-player.z)*forwardZ;
 const cos=Math.cos(piece.angle),sin=Math.sin(piece.angle);
 const lateral=Math.abs(forwardX*cos-forwardZ*sin);
 const depth=Math.abs(forwardX*sin+forwardZ*cos);
 const backEdge=center-lateral*(cellSize/2)-depth*(piece.type==='wall'?.085:cellSize/2);
 return center>.12&&backEdge>=-.09-tolerance;
}

export const duelGateZ=-10;
export const duelWidth=3.6;
export const duelStairDepth=6;
const treadDepth=.5;
export function duelFloor(x,z){
 const depth=Math.abs(z-duelGateZ);
 if(Math.abs(x)>duelWidth/2||depth>=duelStairDepth)return 0;
 return Math.floor(depth/treadDepth)/5;
}

export function duelStairSupport(piece){
 if(piece.type!=='floor'||Math.abs(piece.x)>=duelWidth/2+cellSize/2)return 0;
 const near=Math.max(0,Math.abs(piece.z-duelGateZ)-cellSize/2);
 if(near>=duelStairDepth)return 0;
 // Rest the slab on the highest tread under its footprint.
 const far=Math.min(duelStairDepth-.001,Math.abs(piece.z-duelGateZ)+cellSize/2-.001);
 return duelFloor(0,duelGateZ+far);
}
