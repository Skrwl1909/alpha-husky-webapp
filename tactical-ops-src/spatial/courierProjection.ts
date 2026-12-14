/** Fixed oblique lens on the existing Courier grid; no gameplay distances. */
export const ROW_WORLD=1.26;
export const PITCH=48*Math.PI/180;
export const YAW=14*Math.PI/180;
const cp=Math.cos(PITCH),sp=Math.sin(PITCH),sy=Math.sin(YAW),cy=Math.cos(YAW);
export const HALF_X=(4.5*cy+3*ROW_WORLD*sy)/.76;
export const HALF_Y=sp*(4.5*sy+3*ROW_WORLD*cy)/.58;
export const point=(c:number,r:number):[number,number,number]=>[c-4.5,0,(r-3)*ROW_WORLD];
export function projectCourierField(c:number,r:number) {
  const [x,,z]=point(c,r);
  return {x:50+50*(x*cy-z*sy)/HALF_X,y:53+50*sp*(x*sy+z*cy)/HALF_Y};
}
export function reframeCourierPoint(p:{x:number;y:number}) {
  return projectCourierField((p.x-12)*9/76,(p.y-24)*6/58);
}
