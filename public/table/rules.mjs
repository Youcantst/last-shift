const lines=[[0,1,2],[3,4,5],[6,7,8],[0,3,6],[1,4,7],[2,5,8],[0,4,8],[2,4,6]];
export const freshGrid=()=>Array(9).fill(null);
export const supplies=()=>[0,5,5,5];
export function canPlace(grid,stock,game,index,size){
  if(!Number.isInteger(index)||index<0||index>=9)return false;
  if(game==='oxo')return size===1&&!grid[index];
  return Number.isInteger(size)&&size>=1&&size<=3&&stock[size]>0&&size>(grid[index]?.size??0);
}
export function winningLine(grid){
  return lines.find(line=>grid[line[0]]&&line.every(index=>grid[index]?.side===grid[line[0]].side));
}
export function hasMoves(grid,stock,game){
  return grid.some((_,index)=>[1,2,3].some(size=>canPlace(grid,stock,game,index,size)));
}
