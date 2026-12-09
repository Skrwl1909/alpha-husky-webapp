/* Procedural silhouettes at physical scene scale; no external sprites. */
export function drawActor(ctx,q,a,fsz,angle,phase,w,h){
  if(q.x<-12||q.x>w+12||q.y<-12||q.y>h+12)return;
  // Projected, articulated symbols remain actor-sized, not map markers.
  const face=angle*Math.PI/180,dir=(Math.sin(a.heading)*Math.cos(face)+Math.cos(a.heading)*Math.sin(face))>=0?1:-1;
  ctx.save();ctx.translate(q.x,q.y);ctx.scale(fsz,fsz);
  ctx.globalAlpha=.30;ctx.fillStyle='#07111b';ctx.beginPath();ctx.ellipse(0,.05,.48,.17,0,0,Math.PI*2);ctx.fill();ctx.globalAlpha=1;
  const step=a.gait*.20;
  if(a.human){ctx.lineCap='round';ctx.strokeStyle='#1b2933';ctx.lineWidth=.14;ctx.beginPath();ctx.moveTo(-.08,-.35);ctx.lineTo(-.14+step,.00);ctx.moveTo(.08,-.35);ctx.lineTo(.14-step,.00);ctx.stroke();
   ctx.fillStyle='#293b46';ctx.beginPath();ctx.moveTo(-.26,-.83);ctx.lineTo(-.15,-.95);ctx.lineTo(.15,-.95);ctx.lineTo(.26,-.83);ctx.lineTo(.14,-.36);ctx.lineTo(-.14,-.36);ctx.closePath();ctx.fill();ctx.fillStyle='#526975';ctx.fillRect(-.10,-.84,.20,.38);ctx.fillStyle='#9eafb9';ctx.beginPath();ctx.ellipse(0,-1.05,.13,.15,0,0,Math.PI*2);ctx.fill();ctx.fillStyle='#263640';ctx.fillRect(-.09,-1.07,.18,.055);
   ctx.strokeStyle='#384b56';ctx.lineWidth=.13;ctx.beginPath();ctx.moveTo(dir*.18,-.82);ctx.lineTo(dir*(.30+a.gesture*.19+step*.35),-.52+a.gesture*.15);ctx.stroke();
   if(a.cargo){ctx.fillStyle='#8b7258';ctx.fillRect(dir*.12-.15,-.69,.37,.27);ctx.strokeStyle='#c3ad82';ctx.lineWidth=.045;ctx.strokeRect(dir*.12-.15,-.69,.37,.27)}
   if(phase>.42){ctx.fillStyle='#ffe5aa';ctx.fillRect(-.055,-.8,.11,.10)}
  }
  if(a.dog){ctx.translate(a.human?dir*.57:0,0);ctx.scale(dir,1);let h=a.action==='rest'?.25:.45;ctx.fillStyle='#9aabb0';ctx.fillRect(-.32,-h,.55,.21);ctx.fillStyle='#52636d';ctx.fillRect(.19,-h-.10,.24,.21);ctx.fillRect(.39,-h-.03,.13,.075);ctx.beginPath();ctx.moveTo(.24,-h-.09);ctx.lineTo(.29,-h-.27);ctx.lineTo(.35,-h-.08);ctx.fill();ctx.strokeStyle='#33454f';ctx.lineWidth=.085;ctx.beginPath();ctx.moveTo(-.21,-h+.12);ctx.lineTo(-.20+step,.02);ctx.moveTo(.18,-h+.13);ctx.lineTo(.13-step,.01);ctx.moveTo(-.31,-h+.07);ctx.lineTo(-.48,-h-.13);ctx.stroke()}
  ctx.restore();
 }
