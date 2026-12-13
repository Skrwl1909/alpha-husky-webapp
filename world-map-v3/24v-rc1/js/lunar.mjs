// Geocentric Moon. Truncated Meeus, Astronomical Algorithms, ch. 25 and 47.
// UTC milliseconds, modern TT-UTC (69.184 s). No observer or civil time.
const rad=Math.PI/180, day=86400000;
const sin=x=>Math.sin(x*rad), cos=x=>Math.cos(x*rad);
const wrap=x=>(x%360+360)%360;
export const phases=['New Moon','Waxing crescent','First quarter','Waxing gibbous',
 'Full Moon','Waning gibbous','Last quarter','Waning crescent'];

export function moon(ms){
 const t=(ms/day-10957.5+69.184/86400)/36525;
 const L=218.3164477+481267.88123421*t-.0015786*t*t;
 const d=297.8501921+445267.1114034*t-.0018819*t*t;
 const m=357.5291092+35999.0502909*t-.0001536*t*t;
 const p=134.9633964+477198.8675055*t+.0087414*t*t;
 const f=93.272095+483202.0175233*t-.0036539*t*t;
 const e=1-.002516*t-.0000074*t*t;
 const sun=280.46646+36000.76983*t+.0003032*t*t+(1.914602-.004817*t)*sin(m)
  +.019993*sin(2*m)+.000289*sin(3*m)-.00569;
 const longitude=L+6.288774*sin(p)+1.274027*sin(2*d-p)+.658314*sin(2*d)
  +.213618*sin(2*p)-.185116*e*sin(m)-.114332*sin(2*f)
  +.058793*sin(2*d-2*p)+.057066*e*sin(2*d-m-p)+.053322*sin(2*d+p)
  +.045758*e*sin(2*d-m)-.040923*e*sin(m-p)-.03472*sin(d)
  -.030383*e*sin(m+p)+.015327*sin(2*d-2*f)-.012528*sin(p+2*f)
  +.01098*sin(p-2*f)+.010675*sin(4*d-p)+.010034*sin(3*p)
  +.008548*sin(4*d-2*p)-.007888*e*sin(2*d+m-p)-.006766*e*sin(2*d+m)
  -.005163*sin(d-p)+.004987*e*sin(d+m)+.004036*e*sin(2*d-m+p)
  +.003994*sin(2*d+2*p)+.003861*sin(4*d)+.003665*sin(2*d-3*p)
  -.002689*e*sin(m-2*p)-.002602*sin(2*d-p+2*f)+.00239*e*sin(2*d-m-2*p)
  -.002348*sin(d+p)+.002236*e*e*sin(2*d-2*m)-.00212*e*sin(m+2*p)
  -.002069*e*e*sin(2*m)+.002048*e*e*sin(2*d-2*m-p)-.001773*sin(2*d+p-2*f)
  -.001595*sin(2*d+2*f)+.001215*e*sin(4*d-m-p)-.00111*sin(2*p+2*f)
  +.003958*sin(119.75+131.849*t)+.001962*sin(L-f)+.000318*sin(53.09+479264.29*t);
 const beta=5.128122*sin(f)+.280602*sin(p+f)+.277693*sin(p-f)+.173237*sin(2*d-f)
  +.055413*sin(2*d-p+f)+.046271*sin(2*d-p-f)+.032573*sin(2*d+f)+.017198*sin(2*p+f);
 const angle=wrap(longitude-sun);
 const ratio=(385001-20905*cos(p)-3699*cos(2*d-p)-2956*cos(2*d)-570*cos(2*p))/(149597871*(1-.01671*cos(m)));
 const s=cos(angle)*cos(beta);
 const fraction=(1+(ratio-s)/Math.sqrt(1+ratio*ratio-2*ratio*s))/2;
 return {angle,fraction,name:phases[Math.round(angle/45)%8]};
}

// Search in the same model as the disc. Only the positive crossing at 180° counts.
export function nextFull(ms){
 let a=ms,b=a,prev=moon(a).angle;
 for(let i=0;i<32;i++){
  b+=day;
  const angle=moon(b).angle;
  if(prev<180&&angle>=180){
   while(b-a>1){
    const mid=Math.floor((a+b)/2);
    if(moon(mid).angle<180)a=mid;else b=mid;
   }
   return b;
  }
  prev=angle;a=b;
 }
 throw Error('Missing lunar crossing');
}
export function utcLight(ms){
 const x=Math.min(1,Math.max(0,(Math.abs(((ms%day+day)%day)/3600000-12)-5)/2));
 return x*x*(3-2*x);
}
