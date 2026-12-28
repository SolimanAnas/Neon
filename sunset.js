// Sunset. The rail passes over a lake at the tail end of a balloon festival.
(function (root) {
  "use strict";
  const LOOP = 160, LAKE = -4;
  function noiseMap(THREE) {
    const data = new Uint8Array(256 * 256 * 4);
    let seed = 1549;
    for (let i = 0; i < data.length; i++) {
      seed = (Math.imul(1664525, seed) + 1013904223) >>> 0;
      data[i] = seed >>> 24;
    }
    const map = new THREE.DataTexture(data, 256, 256);
    map.wrapS = map.wrapT = THREE.RepeatWrapping;
    map.magFilter = THREE.LinearFilter;
    map.minFilter = THREE.LinearMipmapLinearFilter;
    map.generateMipmaps = true;
    map.needsUpdate = true;
    return map;
  }

  const common = `
    uniform sampler2D noiseMap;
    uniform float travel, clock;
    const float lake = ${LAKE}.0;
    const float loopSize = ${LOOP}.0;
    const vec3 gold = vec3(1.,.69,.28);
    const vec3 blush = vec3(1.,.415,.38);
    const vec3 haze = vec3(.82,.362,.32);
    float noiseAt(vec2 p) {
      vec2 f=fract(p);
      return texture2D(noiseMap,(floor(p)+f*f*(3.-2.*f)+.5)/256.).r;
    }
    float waves(vec2 hit) {
      // Let the highlights drift independently to avoid flicker at boost speeds.
      vec2 uv = hit*vec2(.62,1.6);
      #ifdef COMPACT
        return .12+.76*noiseAt(uv+clock*.22);
      #else
        return noiseAt(uv+clock*.22)*.54 + noiseAt(uv*3.-clock*.39)*.46;
      #endif
    }
    vec3 water(vec2 hit,float h,float current) {
      float angle=hit.x/max(1.,-hit.y);
      float beam=exp(-abs(angle+.46*(current-.5))*3.3);
      float glints=smoothstep(.55,.77,current)*smoothstep(.045,.3,h);
      vec3 c=mix(haze,vec3(.054,.079,.174),smoothstep(.03,.45,h));
      c+=vec3(.41,.127,.04)*(1.-smoothstep(.13,.65,h))*current;
      c+=mix(vec3(.47,.21,.16),gold,beam)*glints;
      c+=vec3(.99,.47,.12)*beam*(.46+glints);
      c+=vec3(1.,.58,.22)*smoothstep(.74,.82,current)*smoothstep(.095,.27,h);
      return c;
    }`;

  const sky = common + `
    varying vec3 ray, eye;
    float ridge(float x,float y) {
      vec2 p=vec2(x,y);
      return .58*noiseAt(p)+.30*noiseAt(p*2.7)+.12*noiseAt(p*6.5);
    }
    vec3 sunset(vec2 p) {
      float height=abs(p.y);
      float side=abs(p.x);
      vec3 c=mix(vec3(1.,.72,.34),vec3(.97,.34,.21),smoothstep(.03,.27,height));
      c=mix(c,vec3(.46,.16,.32),smoothstep(.16,.55,height+.13*side));
      c=mix(c,vec3(.045,.036,.17),smoothstep(.46,.79,height));
      vec2 q=(p-vec2(0.,.174))/.123;
      float r=length(q);
      c+=vec3(.45,.235,.045)*exp(-r*.88);
      c+=vec3(.46,.32,.07)*exp(-abs(r-1.)*4.);
      // Wisps lit from below, with a clearing around the striped disc.
      vec2 uv=p*vec2(4.,32.)+vec2(clock*.026,8.);
      float vapour=noiseAt(uv)*.68+noiseAt(uv*2.3)*.32;
      float veil=smoothstep(1.,2.1,r)*smoothstep(.53,.72,vapour);
      c=mix(c,mix(vec3(1.,.63,.36),vec3(.43,.17,.55),smoothstep(.26,.62,height)),veil*.74);
      float gap=1.-smoothstep(.01,.05,abs(fract((q.y+.02)*5.)-.5)-max(0.,-q.y)*.39);
      float disc=(1.-smoothstep(.984,1.,r))*(1.-gap*step(q.y,0.));
      c=mix(c,mix(vec3(1.,.55,.14),vec3(1.,1.,.8),smoothstep(-1.,.41,q.y)),disc);
      // Migrating silhouettes bank across the bright part of the sky.
      vec2 flock=p-vec2(.07+.15*sin(clock*.16),.246+.02*cos(clock*.21));
      if (abs(flock.y)<.07 && abs(flock.x)<.1) {
        float bird=floor(flock.x/.032+.5);
        vec2 wing=vec2(abs(flock.x-.032*bird),flock.y-.012*abs(bird)-.006*sin(bird*3.7));
        float curl=wing.x*(.41+.38*sin(clock*3.+bird))-24.*wing.x*wing.x;
        c=mix(c,vec3(.23,.076,.17),.88*(1.-smoothstep(.0006,.002,abs(wing.y-curl)))
          *(1.-smoothstep(.009,.014,wing.x)));
      }
      float bank=smoothstep(.04,.6,side);
      float farHill=.015+(.103+.22*bank)*ridge(p.x*6.,11.);
      float nearHill=.003+(.075+.19*bank)*ridge(p.x*8.,91.);
      vec3 dusk=mix(vec3(.58,.22,.27),blush,exp(-side*3.));
      c=mix(c,dusk,1.-smoothstep(farHill,farHill+.002,p.y));
      vec3 shore=mix(vec3(.17,.102,.245),haze,exp(-side*2.9));
      // Golden mist settles into the valley, leaving treetops in silhouette.
      float trees=p.x*143.;
      float forest=1.-abs(fract(trees)-.5)*2.;
      nearHill+=forest*(.002+.008*fract(floor(trees)*.618));
      c=mix(c,shore,1.-smoothstep(nearHill,nearHill+.002,p.y));
      return mix(c,vec3(.97,.49,.22),.58*exp(-height*39.));
    }
    void main() {
      vec3 d=normalize(ray);
      vec2 p=d.xy/max(.1,-d.z);
      vec3 c;
      if (d.y>=0.) c=sunset(p);
      else {
        vec2 hit=eye.xz+d.xz*((eye.y-lake)/max(.01,-d.y));
        c=water(hit,-d.y,waves(hit));
        vec3 shore=mix(vec3(.17,.102,.245),haze,exp(-abs(p.x)*2.9));
        c=mix(mix(shore,vec3(.97,.49,.22),.58),c,smoothstep(.0,.067,-d.y));
      }
      gl_FragColor=vec4(c,1.);
    }`;

  // One batch for the rocky banks, hillside cabins and their stands of firs.
  // Each island or balloon has a single wrap point, including its smallest parts.
  function build(THREE, lowMemory, balloons) {
    const positions=[], colors=[], anchors=[], coords=[];
    let origin, axis;
    const rgb=new THREE.Color();
    function tri(a,b,c,hex,light=1) {
      rgb.setHex(hex).multiplyScalar(light);
      for (const [x,y,z,u=0,v=0] of [a,b,c]) {
        positions.push(x,y,z);
        colors.push(rgb.r,rgb.g,rgb.b);
        anchors.push(axis,origin);
        coords.push(u,v);
      }
    }
    function quad(a,b,c,d,hex,light=1) {
      tri(a,b,c,hex,light);
      tri(a,c,d,hex,light);
    }
    function circle(x,y,z,rx,rz,n) {
      return Array.from({length:n},(_,i)=>{
        const a=i*Math.PI*2/n;
        return [x+rx*Math.cos(a),y,z+rz*Math.sin(a)];
      });
    }
    function band(a,b,hex) {
      for (let i=0;i<a.length;i++) {
        const j=(i+1)%a.length;
        const light=.67+.31*Math.sin(i*6.283/a.length+.83);
        quad(a[i],a[j],b[j],b[i],hex,light);
      }
    }
    function fir(x,y,z,h) {
      const n=lowMemory?4:5;
      for (let k=0;k<3;k++) {
        const r=h*(.294-k*.058);
        const base=circle(x,y+h*(k*.294-.055),z,r,r,n);
        for (let i=0;i<n;i++)
          tri(base[i],base[(i+1)%n],[x,y+h*(.39+.331*k),z],0x24193c,.53+i*.16+k*.18);
      }
    }
    function cabin(x,y,z) {
      // Gabled walls, overhanging shingles and amber windows on both banks.
      const wood=0x622846, roof=0x2c193a;
      const chimney=h=>circle(x+.82,y+h,z-.52,.21,.21,4);
      band(chimney(1.72),chimney(2.73),wood);
      band(chimney(2.73),chimney(2.87),roof);
      for (const s of [-1,1]) {
        const a=x+s*1.65, b=z+s*1.2;
        quad([a,y,z-1.2],[a,y,z+1.2],[a,y+1.32,z+1.2],[a,y+1.32,z-1.2],wood);
        quad([x-1.65,y,b],[x+1.65,y,b],[x+1.65,y+1.32,b],[x-1.65,y+1.32,b],wood);
        tri([x-1.65,y+1.32,b],[x+1.65,y+1.32,b],[x,y+2.51,b],wood);
        const e=x+s*1.97;
        quad([e,y+1.1,z-1.49],[e,y+1.1,z+1.49],[x,y+2.51,z+1.49],[x,y+2.51,z-1.49],roof);
        for (const off of [-.83,0,.83]) {
          const w=x+off, f=b+s*.025;
          quad([w-.25,y+.38,f],[w+.25,y+.38,f],[w+.25,y+1.04,f],[w-.25,y+1.04,f],0xffba51,1.36);
        }
        const g=b+s*.032;
        quad([x-.18,y+1.47,g],[x+.18,y+1.47,g],[x+.18,y+1.83,g],[x-.18,y+1.83,g],0xffae4d);
        const w=a+s*.025;
        for (const offset of [-.39,.39]) {
          const m=z+offset;
          quad([w,y+.38,m-.31],[w,y+.38,m+.31],[w,y+1.04,m+.31],[w,y+1.04,m-.31],0xffae4d,1.22);
        }
        quad([e,y+1.1,z-1.49],[e,y+1.1,z+1.49],[e,y+1.02,z+1.49],[e,y+1.02,z-1.49],0xe97754);
      }
    }
    function island(i) {
      const s=i%2?1:-1;
      axis=s*(16+2*Math.sin(i*1.3));
      origin=-19-16*i;
      const n=lowMemory?9:14;
      const level=1.25+.55*Math.cos(i*2.);
      let prev;
      for (const [h,r,col] of [[0,1,0],[.28,.98,0x99425e],[.57,.83,0x411e42],
        [.69,.81,0x91445d],[1,.69,0x472043]]) {
        const row=circle(axis,LAKE+h*level,origin,7*r,11*r,n);
        row.forEach((p,k)=>{
          const variation=1+.14*Math.sin(k*14+i*12)+.08*Math.cos(k*3+i);
          p[0]=axis+(p[0]-axis)*variation;
          p[2]=origin+(p[2]-origin)*variation;
        });
        if (prev) band(prev,row,col);
        prev=row;
      }
      const y=LAKE+level;
      if (i%3!==2) {
        // A landing with a planked ramp, two pilings and brass caps.
        const end=axis-s*7.86, start=axis-s*3.15;
        const deck=LAKE+.49;
        for (let j=0;j<7;j++) {
          const plank=(u,v)=>[start+(end-start)*u,y+.06+(deck-y-.06)*u,origin+1+v];
          const u=j/7,v=(j+.96)/7;
          quad(plank(u,-.68),plank(v,-.68),plank(v,.68),plank(u,.68),
            j%2 ? 0xa95447 : 0xc97657);
        }
        for (const offset of [-.6,.6]) {
          const z=origin+1+offset;
          quad([end-.14,LAKE,z],[end+.14,LAKE,z],[end+.14,deck+.64,z],
            [end-.14,deck+.64,z],0x352033);
          quad([end-.15,deck+.55,z+.01],[end+.15,deck+.55,z+.01],
            [end+.15,deck+.69,z+.01],[end-.15,deck+.69,z+.01],0xffc066);
        }
      }
      for (let k=0;k<n;k++) tri(prev[k],prev[(k+1)%n],[axis,y,origin],0x382042);
      if (i%3!==2) cabin(axis-s*1.7,y,origin+1);
      else fir(axis-1.7*s,y,origin+1,6.4);
      for (let j=0;j<(lowMemory?6:11);j++) {
        const a=j*2.4+i;
        const h=2.5+Math.sin(j*41+i*14)*1.72+(j%3)*1.31;
        fir(axis+s*(1.72+1.36*Math.cos(a)),y,origin+4.11*Math.sin(a),h);
      }
      fir(axis-1.94*s,y,origin-3.55,3.9+i%3);
      fir(axis-1.48*s,y,origin+4.53,2.9+i%2);
    }

    // The last two coordinates on the envelope are panel number and height.
    function balloon([x,y,z,r,palette]) {
      axis=x;
      origin=z;
      const n=lowMemory||z<-90?10:20;
      const [main,other]=palette;
      const profile=[[-1.35,.16],[-1.18,.24],[-.62,.73],[-.27,.94],
        [.06,1],[.43,.93],[.74,.73],[.94,.38],[1,.08]];
      let prev;
      for (const [h,w] of profile) {
        const row=circle(x,y+h*r,z,w*r,w*r,n);
        row.push(row[0].slice());
        row.forEach((p,k)=>p.push(k*10/n,h+1.36));
        if (prev) for (let j=0;j<n;j++) {
          const stripe=Math.floor(j*10/n);
          quad(prev[j],prev[j+1],row[j+1],row[j],stripe%2?main:other);
        }
        prev=row;
      }
      for (let j=0;j<n;j++) tri(prev[j],prev[j+1],[x,y+1.01*r,z,0,2.37],main);
      const ring=(h,w)=>circle(x,y+h*r,z,w*r,w*r,6);
      const iron=0x291532;
      band(ring(-1.44,.17),ring(-1.35,.165),iron);
      band(ring(-1.87,.11),ring(-1.68,.16),0x955134);
      band(ring(-1.7,.165),ring(-1.66,.165),0xf38942);
      const bottom=ring(-1.87,.11);
      for (let j=0;j<6;j++) tri(bottom[j],bottom[(j+1)%6],[x,y-1.87*r,z],iron);
      for (const s of [-1,1]) {
        const a=x+s*.14*r, b=x+s*.11*r;
        quad([a-.035,y-1.44*r,z],[a+.035,y-1.44*r,z],
          [b+.035,y-1.68*r,z],[b-.035,y-1.68*r,z],iron);
      }
      tri([x-.08*r,y-1.44*r,z],[x+.08*r,y-1.44*r,z],[x,y-1.62*r,z],0xffdc67,1.4);
    }

    function temple() {
      const x=-19, z=-108, n=lowMemory?7:13;
      axis=x;
      origin=999;
      function peak(cx,cz,r,h,seed) {
        let prev;
        for (const [t,w,col] of lowMemory?[[0,1,0],[.55,.55,0x97405a],[1,.28,0x481a42]]
          :[[0,1,0],[.3,.72,0x4f1c43],[.55,.58,0x97405a],[.8,.38,0x481a42],[1,.3,0x8d3b57]]) {
          const row=circle(cx,LAKE+h*t,cz,r*w,r*w*.7,n);
          row.forEach((p,k)=>{
            const v=1+.2*Math.sin(k*9+seed+t*7)+.1*Math.cos(k*4+seed);
            p[0]=cx+(p[0]-cx)*v;
            p[2]=cz+(p[2]-cz)*v;
            if (t&&t<1) p[1]+=.9*Math.sin(k*5+seed+t*3);
          });
          if (prev) band(prev,row,col);
          prev=row;
        }
        for (let k=0;k<n;k++) tri(prev[k],prev[(k+1)%n],[cx,LAKE+h,cz],0x5a2246);
      }
      peak(x,z,8.4,19,2);
      peak(x-10,z-4,8,13,5);
      if (!lowMemory) peak(x+5,z-7,5,11,9);
      // Three lacquered storeys under flared golden roofs.
      let y=LAKE+18.6;
      for (let k=0;k<3;k++) {
        const w=3.6-k*.85, h=2.7-k*.3, ry=y+h;
        const box=(r,at)=>[[x-r,at,z+r*.6],[x+r,at,z+r*.6],[x+r,at,z-r*.6],[x-r,at,z-r*.6]];
        const foot=box(w,y), head=box(w,ry), eave=box(w*1.85,ry-.15), ridge=box(w*.72,ry+1.15);
        for (let i=0;i<4;i++) {
          const j=(i+1)%4;
          quad(foot[i],foot[j],head[j],head[i],0x8e2740,i?0.7:1);
          quad(eave[i],eave[j],ridge[j],ridge[i],0xffb04a,i===0?1.15:i===3?.95:.68);
        }
        for (const off of lowMemory?[0]:[-.55,0,.55]) {
          const wx=x+off*w, f=z+w*.6+.06;
          quad([wx-.14*w,y+.35,f],[wx+.14*w,y+.35,f],[wx+.14*w,ry-.45,f],[wx-.14*w,ry-.45,f],0xffd766,1.3);
        }
        y=ry+1.05;
      }
      tri([x-.35,y,z],[x+.35,y,z],[x,y+3.4,z],0xffd766,1.2);
      // The fall leaps from under the temple and fans out into the lake.
      const fall=[[.82,-1.2,3.4,.5],[.55,-1.7,4.9,.85],[.3,-1.4,6.2,1.2],[0,-2,8.6,2.1]];
      for (let j=0;j<fall.length-1;j++) {
        const [a,b]=[fall[j],fall[j+1]];
        const at=([t,dx,dz,w],side,u)=>[x+dx+side*w,LAKE+19*t,z+dz,u,-1-j/3-(t===b[0]?1/3:0)];
        quad(at(a,-1,0),at(a,1,3),at(b,1,3),at(b,-1,0),0xffce9d);
      }
    }

    if (balloons) {
      const rose=[0xd52852,0xff9144], teal=[0x115471,0x38ddc4], plum=[0x5f245f,0xff5973];
      [[-10.6,15.9,-46,3.62,rose],[13.7,14.2,-62,3.48,teal],
       [-25.8,12.7,-83,2.7,plum],[42,36,-98,4.25,rose],[21,10.5,-34,3.25,plum],
       [-32,16,-59,3.22,teal],[-39,27,-123,3.7,rose],[11,19,-135,3.3,teal],
       [-16,12,-157,2.7,rose],[28,21,-175,4.64,plum]].forEach(balloon);
    } else {
      for (let i=0;i<10;i++) island(i);
      temple();
    }
    const geo=new THREE.BufferGeometry();
    for (const [name,data,size] of [["position",positions,3],["tint",colors,3],
        ["anchor",anchors,2],["uv",coords,2]]) {
      geo.setAttribute(name,new THREE.Float32BufferAttribute(data,size));
    }
    return geo;
  }

  const vertex=common+`
    attribute vec2 anchor;
    attribute vec3 tint;
    varying vec3 base, point, eye;
    varying vec2 panel;
    void main() {
      base=tint;
      panel=uv;
      eye=(cameraPosition-modelMatrix[3].xyz)*mat3(modelMatrix);
      float z=mod(anchor.y+travel+126.,loopSize)-126.;
      vec3 center=vec3(anchor.x,lake,anchor.y);
      float scale=smoothstep(-126.,-100.,z);
      #ifdef BALLOON
        center.y=15.;
      #endif
      point=center+(position-center)*scale;
      point.z+=z-anchor.y;
      #ifdef BALLOON
        point.y+=sin(clock*.42+anchor.y)*.38;
        point.x+=cos(clock*.25+anchor.y)*.49;
      #endif
      if (anchor.y>500.) point=position;
      #ifdef REFLECTION
        point.y=2.*lake-point.y;
      #endif
      // The landmark holds still. Shortening its view ray thins the mist, so
      // it pools at the foot and not the summit.
      if (anchor.y>500.) eye+=(point-eye)*.52*smoothstep(lake+1.,lake+14.,position.y);
      gl_Position=projectionMatrix*modelViewMatrix*vec4(point,1.);
    }`;

  const fragment=common+`
    varying vec3 base, point, eye;
    varying vec2 panel;
    void main() {
      vec3 c=base;
      #ifdef BALLOON
        if (panel.y>0.) {
          float a=panel.x*.628319;
          float h=panel.y;
          float fold=sin(fract(panel.x)*3.14159);
          float band=abs(h-1.18);
          float diamond=abs(fract(panel.x)-.5)+band*2.3;
          if (base.b>base.g) diamond=abs(h-1.14+.16*fold)*6.;
          if (base.g>base.r) diamond=abs(h-1.18+.134*cos(panel.x*3.14159))*5.;
          c=mix(c,vec3(1.,.83,.5),1.-smoothstep(.42,.45,diamond));
          c=mix(c,gold,1.-smoothstep(.026,.044,abs(band-.255)));
          c=mix(c,vec3(.18,.052,.22),1.-smoothstep(.014,.03,abs(band-.31)));
          c*=.54+.23*fold+.18*cos(a)*sign(-point.x);
          float burner=pow(max(0.,sin(clock*1.6+point.z*.09)),6.);
          c*=.73+.27*smoothstep(.01,.145,fold);
          c+=vec3(.94,.36,.07)*exp(-h*2.)*(.64+burner*1.45);
          c+=vec3(.47,.21,.04)*pow(abs(cos(a)),9.);
          // Backlit fabric glows strongest on the side facing the setting sun.
          c+=vec3(.35,.124,.032)*max(0.,-cos(a)*sign(point.x));
          c+=vec3(.07,.02,.064);
        }
      #else
      if (panel.y<0.) {
        float spray=noiseAt(vec2(panel.x*2.,panel.y*4.+clock*3.));
        c=mix(vec3(.55,.25,.38),vec3(1.,.75,.54),spray);
        c+=.3*smoothstep(1.78,2.,-panel.y);
      }
      #endif
      float fog=smoothstep(17.,125.,length(point-eye));
      #ifdef BALLOON
        c=mix(c,haze,.58*fog);
      #else
        c=mix(c,haze,.94*fog);
      #endif
      #ifdef REFLECTION
        vec3 d=normalize(point-eye);
        vec2 hit=eye.xz+d.xz*((eye.y-lake)/(-d.y));
        float ripple=waves(hit);
        float weight=.81-.61*smoothstep(.43,.73,ripple);
        c=mix(water(hit,-d.y,ripple),c*vec3(.84,.64,.9),weight);
      #endif
      gl_FragColor=vec4(c,1.);
    }`;

  function make(THREE,{lowMemory}) {
    const group=new THREE.Group();
    const clock={value:0}, travel={value:0};
    const uniforms={clock,travel,noiseMap:{value:noiseMap(THREE)}};
    const backdrop=new THREE.Mesh(new THREE.SphereGeometry(135,20,12),
      new THREE.ShaderMaterial({
        uniforms,defines:lowMemory?{COMPACT:1}:{},side:THREE.BackSide,depthWrite:false,
        vertexShader:`
          varying vec3 ray, eye;
          void main() {
            eye=(cameraPosition-modelMatrix[3].xyz)*mat3(modelMatrix);
            ray=position-eye;
            gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
            gl_Position.z=gl_Position.w;
          }`,
        fragmentShader:sky,
      }));
    backdrop.renderOrder=2;
    group.add(backdrop);
    function add(geo,defines,params=uniforms) {
      const mesh=new THREE.Mesh(geo,new THREE.ShaderMaterial({
        uniforms:params,defines,vertexShader:vertex,fragmentShader:fragment,side:THREE.DoubleSide,
      }));
      mesh.frustumCulled=false;
      group.add(mesh);
    }
    const banks=build(THREE,lowMemory,false);
    add(banks,{});
    if (!lowMemory) add(banks,{REFLECTION:1});
    // Slower parallax for the distant fleet. Wrap independently of the shore.
    const drift={value:0};
    add(build(THREE,lowMemory,true),{BALLOON:1},{...uniforms,travel:drift});
    return {
      group,
      update(dt,dz,calm) {
        travel.value=(travel.value+dz)%LOOP;
        drift.value=(drift.value+dz*.375)%LOOP;
        if (!calm) clock.value+=dt;
      },
    };
  }
  if (typeof module!=="undefined" && module.exports) module.exports={make,LOOP};
  else root.NeonSunset={make};
})(typeof window!=="undefined" ? window : globalThis);
