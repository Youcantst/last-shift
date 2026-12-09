const station={style:'station',revealAt:2330,duration:6100};
const cargo={style:'cargo',timerAt:3100,dropAt:4900,splashAt:6100,burstAt:8100,revealAt:8270,duration:10400};
const ice={style:'ice',fireAt:2980,revealAt:3830,duration:6800};
export const ejectionForStage=id=>id===1?cargo:id===2?ice:station;
