// LEVEL 07 uses the original cell addresses for loot, portals and old saves.
// Passage dimensions are shared by the server's collision and the renderer.
const intake = [
 ['intake','reading','reading','store'],
 ['drain','reading','reading','annex'],
 ['drain','transfer','annex','store'],
 ['store','transfer','vault','vault']
];
const wings = [
 ['drain','transfer','store','vault','annex'],
 ['reading','reading','annex','store','transfer'],
 ['vault','store','transfer','drain','annex'],
 ['store','annex','drain','vault','transfer']
];
const dimensions = {
 intake: [5.6, 3.7], reading: [8.9, 5.6], drain: [4.8, 2.65],
 transfer: [6.5, 3.2], annex: [3.4, 2.15], store: [5.1, 2.55], vault: [9.6, 4.2]
};
export function archiveRoom(i,j){
 const wing = wings[(Math.floor(i/5)+2*Math.floor(j/5))%wings.length];
 const kind = intake[j]?.[i] ?? wing[(i+j*3)%wing.length];
 const [ceiling,door] = dimensions[kind];
 return {kind,ceiling,door};
}

const partitions = {
 annex: [
   {x:-3.8,z:-2.9,w:5.6,d:.30,yaw:-.57},
   {x:4.7,z:2.2,w:4.7,d:.32,yaw:.48}
 ],
 drain: [
   {x:-4.2,z:2.1,w:5.4,d:.34,yaw:.38}
 ],
 transfer: [
   {x:4.9,z:2.8,w:3.9,d:.46,yaw:-.26}
 ]
};
const emptyPartitions=[];
export function archivePartitions(kind){
 return partitions[kind]??emptyPartitions;
}
