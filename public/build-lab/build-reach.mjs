export const cellSize=4;
export function isBuildInFront(piece,player,tolerance=0){
 const forwardX=-Math.sin(player.yaw),forwardZ=-Math.cos(player.yaw);
 const center=(piece.x-player.x)*forwardX+(piece.z-player.z)*forwardZ;
 const cos=Math.cos(piece.angle),sin=Math.sin(piece.angle);
 const lateral=Math.abs(forwardX*cos-forwardZ*sin);
 const depth=Math.abs(forwardX*sin+forwardZ*cos);
 const backEdge=center-lateral*(cellSize/2)-depth*(piece.type==='wall'?.085:cellSize/2);
 return center>.12&&backEdge>=-.09-tolerance;
}
