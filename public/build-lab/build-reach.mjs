export const cellSize=4;
export function isBuildInFront(piece,player,tolerance=0){
 if(piece.type==='floor'&&Math.abs(piece.x-player.x)<=cellSize/2+tolerance&&
   Math.abs(piece.z-player.z)<=cellSize/2+tolerance&&piece.y<=player.y+.2+tolerance)return true;
 const forwardX=-Math.sin(player.yaw),forwardZ=-Math.cos(player.yaw);
 const center=(piece.x-player.x)*forwardX+(piece.z-player.z)*forwardZ;
 const cos=Math.cos(piece.angle),sin=Math.sin(piece.angle);
 const lateral=Math.abs(forwardX*cos-forwardZ*sin);
 const depth=Math.abs(forwardX*sin+forwardZ*cos);
 const backEdge=center-lateral*(cellSize/2)-depth*(piece.type==='wall'?.085:cellSize/2);
 return center>.12&&backEdge>=-.09-tolerance;
}
