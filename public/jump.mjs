export const jumpDuration=740;

export function jumpHeight(age){
 if(age<0||age>jumpDuration)return 0;
 const t=age/jumpDuration;
 return 3.05*t*(1-t);
}
