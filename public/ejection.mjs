const station={style:'station',revealAt:2700,duration:6100,returnAt:3250,escapeAt:5100,escapeDuration:6900};
const cargo={style:'cargo',timerAt:3100,dropAt:4900,splashAt:6100,burstAt:8100,revealAt:8270,duration:10400,returnAt:8100,escapeAt:10100,escapeDuration:11800};
const ice={style:'ice',fireAt:2980,revealAt:3830,duration:6800,returnAt:4150,escapeAt:6200,escapeDuration:7900};
export const ejectionForStage=id=>id===1?cargo:id===2?ice:station;
export const meetingShotTiming={hit:950,duration:2150};
