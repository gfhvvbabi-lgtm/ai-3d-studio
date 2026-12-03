import * as T from 'three';

export const DAY_SECONDS=360;
export const INITIAL_HOUR=10;
const timeWrap=hour=>T.MathUtils.euclideanModulo(hour,24);
export function daylightAt(hour) {
  const height=Math.sin((timeWrap(hour)-6)*Math.PI/12);
  return {
    height,
    day:T.MathUtils.smoothstep(height,-.19,.25),
    dusk:(1-T.MathUtils.smoothstep(Math.abs(height),.02,.37)),
  };
}

export function buildValleySky(stage){
  const sun=new T.DirectionalLight(0xffe6c6,2.15);
  const fill=new T.HemisphereLight(0xe4f6ff,0xa9a078,1.35);
  stage.add(sun,fill);
  stage.fog=new T.Fog(0xadcfc5,54,132);
  const uniforms={
    time:{value:0},day:{value:1},dusk:{value:0},sunDir:{value:new T.Vector3()},
  };
  const shader=new T.ShaderMaterial({
    uniforms,side:T.BackSide,depthWrite:false,depthTest:false,
    vertexShader:`
      varying vec3 direction;
      void main(){
        direction=position;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0);
      }
    `,
    fragmentShader:`
      varying vec3 direction;
      uniform float time,day,dusk;
      uniform vec3 sunDir;
      float hash(vec2 p){return fract(sin(dot(p,vec2(128.42,32.73)))*43758.54);}
      float stars(vec2 p,float scale,float density){
        vec2 uv=p*scale,id=floor(uv);
        // Wrap the star cells around a full turn of the sky.
        id.x=mod(id.x,scale);
        float seed=hash(id);
        vec2 offset=vec2(hash(id+9.3),hash(id-4.2))*.64+.18;
        float dist=length(fract(uv)-offset);
        float shimmer=.66+.34*sin(time*(.42+seed*.9)+seed*31.0);
        return (1.0-smoothstep(.018,.087,dist))*step(density,seed)*shimmer;
      }
      void main(){
        vec3 ray=normalize(direction);
        float altitude=max(0.0,ray.y);
        float az=atan(ray.z,ray.x);
        float horizon=pow(1.0-altitude,3.8);
        vec3 space=mix(vec3(.016,.038,.13),vec3(.132,.066,.235),horizon);
        vec3 blue=mix(vec3(.10,.34,.62),vec3(.56,.76,.72),horizon);
        vec3 sky=mix(space,blue,day);
        float sunward=max(0.0,dot(ray,sunDir));
        sky+=dusk*horizon*mix(vec3(.21,.08,.25),vec3(.77,.21,.069),pow(sunward,2.3))*.75;
        float solar=dot(ray,sunDir);
        sky+=vec3(1.,.53,.22)*smoothstep(.72,1.0,solar)*(.19+.26*dusk)*day;
        sky+=vec3(1.,.91,.54)*smoothstep(.9991,.99945,solar)*max(day,dusk);
        float night=(1.0-day)*(1.0-dusk*.53);
        vec2 uv=vec2(az/6.28318530718+.5,altitude);
        float starMask=smoothstep(.05,.20,altitude);
        float sparkle=stars(uv,122.0,.965)+stars(uv+vec2(.13,.21),216.0,.972)*.49;
        sky+=vec3(.62,.78,1.)*night*starMask*sparkle;
        float t=time*.055;
        // Whole-number frequencies keep the aurora continuous at ±π.
        float arc=.21+.085*sin(az*3.0+t)+.052*sin(az*6.0-t*.8);
        float veil=exp(-abs(altitude-arc)*17.0);
        float threads=.58+.42*sin(az*35.0+sin(az*4.0-t*.9)*4.0+altitude*18.0+t);
        float spread=.55+.45*sin(az*3.0-t*.54);
        float arc2=.395+.075*sin(az*3.0+t*.72)+.035*sin(az*8.0-t*.85);
        float violet=exp(-abs(altitude-arc2)*19.0);
        float ribbons=veil*threads*spread;
        sky+=night*(vec3(.035,.69,.52)*ribbons*.62+vec3(.43,.11,.73)*violet*(.28+spread*.33));
        sky+=night*vec3(.09,.17,.34)*veil*.24;
        vec3 moonDir=normalize(vec3(-.72,.44,.53));
        float angle=dot(ray,moonDir);
        float halo=smoothstep(.969,1.0,angle);
        sky+=night*(vec3(.18,.29,.58)*halo*.31+
          vec3(.79,.90,1.)*smoothstep(.9985,.9990,angle)*.98);
        gl_FragColor=vec4(sky,1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `,
  });
  const dome=new T.Mesh(new T.SphereGeometry(102,36,22),shader);
  dome.frustumCulled=false;dome.renderOrder=-100;
  stage.add(dome);
  const fogDay=new T.Color(0xadcfc5),fogNight=new T.Color(0x23294e),fogDusk=new T.Color(0xb6757e);
  const sunDay=new T.Color(0xffe6c6),sunDusk=new T.Color(0xff9863),sunNight=new T.Color(0x819afa);
  const skyDay=new T.Color(0xe4f6ff),skyNight=new T.Color(0x9ca7ef);
  const earthDay=new T.Color(0xa9a078),earthNight=new T.Color(0x52466b);
  let hour=INITIAL_HOUR,night=0;
  return {
    advance(dt){hour=timeWrap(hour+dt*24/DAY_SECONDS);},
    skip(){
      const stops=[6.4,11.8,18.05,23.1];
      hour=stops.find(stop=>stop>hour+.30)??stops[0];
    },
    clock(){
      const minutes=Math.floor(hour*60);
      return String(Math.floor(minutes/60)).padStart(2,'0')+':'+String(minutes%60).padStart(2,'0');
    },
    night:()=>night,
    render(camera,time){
      const {height,day,dusk}=daylightAt(hour);
      const angle=(hour-6)*Math.PI/12;
      night=1-day;
      dome.position.copy(camera.position);
      uniforms.time.value=time;
      uniforms.day.value=day;
      uniforms.dusk.value=dusk;
      uniforms.sunDir.value.set(Math.cos(angle)*.92,height,-.39).normalize();
      sun.position.copy(uniforms.sunDir.value).multiplyScalar(70);
      if(height<-.19)sun.position.set(-46,48,29);
      sun.color.copy(sunNight).lerp(sunDay,day).lerp(sunDusk,dusk*day);
      sun.intensity=.48+day*1.78;
      fill.color.copy(skyNight).lerp(skyDay,day);
      fill.groundColor.copy(earthNight).lerp(earthDay,day);
      fill.intensity=.77+day*.65;
      stage.fog.color.copy(fogNight).lerp(fogDay,day).lerp(fogDusk,dusk*.52);
      stage.fog.near=48+day*6;
      stage.fog.far=114+day*18;
    },
  };
}
