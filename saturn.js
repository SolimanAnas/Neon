// Saturn Orbit. The sky is sampled by direction. Habitat wheels and basalt
// fragments share a moving belt, with each rigid body rotating around its hub.
(function (root) {
  "use strict";
  const LOOP = 168;

  function generator(seed) {
    return () => {
      seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
      return seed / 4294967296;
    };
  }

  function texture(THREE, data, w, h) {
    const t = new THREE.DataTexture(data, w, h);
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.magFilter = THREE.LinearFilter;
    t.minFilter = THREE.LinearMipmapLinearFilter;
    t.generateMipmaps = t.needsUpdate = true;
    return t;
  }

  // R is the noise source for cloud decks and stellar dust. GBA stores
  // prefiltered starlight, including a wider falloff on the brightest stars.
  function starfield(THREE) {
    const rand = generator(941);
    const pixels = new Uint8ClampedArray(512*512*4);
    for (let i=0;i<pixels.length;i+=4) pixels[i] = rand()*255;
    for (let i=0;i<1450;i++) {
      const x = Math.floor(rand()*512), y = Math.floor(rand()*512);
      const power = Math.pow(rand(),5), hue = rand();
      const rgb = hue<.25 ? [1,.74,.52] : [.6+hue*.47,.84,1];
      const size = power>.81 ? 9 : 2;
      for (let a=-size;a<=size;a++) {
        for (let b=-size;b<=size;b++) {
          const d = Math.sqrt(a*a+b*b);
          const light = (.36+power)*Math.exp(-d*d/(.34+.8*power)) +
            power*power*.23*Math.exp(-d*.42);
          const j = 4*((x+a&511)+512*(y+b&511));
          for (let c=0;c<3;c++) pixels[j+1+c] += 255*light*rgb[c];
        }
      }
    }
    return texture(THREE,new Uint8Array(pixels.buffer),512,512);
  }

  // One radial profile drives both ring illumination and the shadow they
  // cast. Mips integrate the many narrow ringlets at grazing angles.
  function rings(THREE) {
    const rand = generator(341);
    const pixels = new Uint8ClampedArray(1024*4);
    for (let i=0;i<1024;i++) {
      const r = 1+2*i/1024;
      const band = (a,b)=>r>=a && r<b;
      let alpha = 0;
      if (band(1.14,1.47)) alpha = .35;
      if (band(1.47,1.98)) alpha = .99;
      if (band(2.05,2.48)) alpha = .84;
      if (band(2.52,2.54) || band(2.69,2.697)) alpha = .71;
      if (band(2.32,2.34) || band(1.71,1.72)) alpha *= .2;
      const ice = .70+.17*Math.sin(49*r)+.08*Math.cos(97*r)+rand()*.25;
      const warm = band(1.47,1.94) || band(2.21,2.48);
      pixels.set([255*ice,(warm?183:228)*ice,(warm?124:254)*ice,255*alpha*(.76+.37*rand())],i*4);
    }
    return texture(THREE,new Uint8Array(pixels.buffer),1024,1);
  }

  const skyFragment = `
    uniform sampler2D field, belts;
    uniform float clock;
    varying vec3 ray;
    const vec3 axis = vec3(0.,.9474,.32);
    const vec3 sun = vec3(-.785,.54,.303);
    float noiseAt(vec2 p) {
      vec2 f = fract(p);
      return texture2D(field,(floor(p)+f*f*(3.-2.*f)+.5)/512.).r;
    }
    float clouds(vec2 p) {
      float f = noiseAt(p)*.54+noiseAt(p*2.15)*.25+noiseAt(p*4.31)*.13;
      #ifndef COMPACT
        f += noiseAt(p*9.47)*.08;
      #endif
      return f;
    }
    vec3 galaxy(vec2 p) {
      vec3 c = vec3(.015,.017,.083);
      vec2 haze = vec2(p.x+.42*p.y,p.y-.39*p.x);
      float a = clouds(haze*4.+vec2(12.,89.));
      float b = clouds(haze*vec2(7.,18.)+a*3.);
      float lane = exp(-abs(haze.y+.12+.29*(a-.52)+.09*sin(haze.x*6.))*4.);
      c += mix(vec3(.05,.26,.59),vec3(.57,.14,.62),a)*lane*(.13+2.8*b*b);
      c += vec3(.48,.31,.38)*smoothstep(.53,.91,b)*lane;
      c += vec3(.035,.01,.08)*a;
      c += texture2D(field,p*.85).gba*(.84+.55*lane);
      #ifndef COMPACT
        c += texture2D(field,p*1.86+.31).gba*.76;
      #endif
      c *= .55+.39*smoothstep(.04,.41,length(p));
      return c;
    }
    vec4 ringAt(float r) {
      return texture2D(belts,vec2(clamp((r-1.)*.5,.001,.999),.5));
    }
    vec3 atmosphere(vec3 n) {
      float lat = dot(n,axis);
      float wind = clock*(.039+.014*sin(lat*16.));
      vec2 q = vec2(n.x*5.+wind,lat*27.);
      float eddy = clouds(q+noiseAt(q*.57));
      float y = lat+.023*(eddy-.5);
      float stripe = noiseAt(vec2(15.,y*30.));
      float deck = .53+.23*cos(y*29.+.7)+.16*sin(y*59.)+.09*sin(y*137.)+.28*(stripe-.5);
      vec3 base = mix(vec3(.88,.43,.20),vec3(1.,.926,.71),deck);
      base *= .89+.10*eddy+.09*noiseAt(q*6.);
      base = mix(base,vec3(.41,.47,.65),smoothstep(.66,1.04,abs(y))*.79);
      float energy = dot(n,sun);
      float t = -lat/dot(axis,sun);
      float shadow = ringAt(length(n+t*sun)).a*step(0.,t);
      vec3 c = base*(.07+.98*pow(max(.0,energy+.073),.52))*(1.-.74*shadow);
      c += vec3(.055,.048,.155)*(1.-smoothstep(-.4,.45,energy));
      c += vec3(.39,.36,.59)*pow(max(0.,1.-n.z),3.);
      c += vec3(.23,.074,.023)*exp(-abs(energy-.035)*5.);
      return c;
    }
    // Orthographic projection in the sky plane. Solve for the two depths
    // in planet radii before compositing the translucent front arc.
    vec3 saturn(vec3 sky, vec2 p) {
      vec2 q = mat2(.951,-.309,.309,.951)*(p-vec2(-.055,.239))/.219;
      float r = length(q);
      if (r>2.85) return sky;
      float day = clamp(.5+.51*dot(q,sun.xy),.0,1.);
      vec3 glow = mix(vec3(.26,.35,1.),vec3(1.,.55,.18),day);
      sky += glow*(.23*exp(-abs(r-1.)*5.)+.45*exp(-abs(r-1.)*72.));
      float z = sqrt(max(.0,1.-r*r));
      vec3 planet = r<1.01 ? atmosphere(vec3(q,z)) : sky;
      float disk = 1.-smoothstep(.994,1.006,r);
      vec3 c = mix(sky,planet,disk);
      vec3 hit = vec3(q,-q.y*axis.y/axis.z);
      float radius = length(hit);
      vec4 ring = ringAt(radius);
      float behind = min(0.,dot(hit,sun));
      float shade = smoothstep(.94,1.09,length(hit-sun*behind));
      vec3 light = mix(vec3(.21,.18,.36),vec3(1.19,1.14,1.16),shade);
      float visible = hit.z>z ? 1. : 1.-disk;
      #ifndef COMPACT
        // Filtered ice clumps orbit along the ring plane.
        float spin=clock*.032;
        vec2 ice=mat2(cos(spin),sin(spin),-sin(spin),cos(spin))*hit.xy;
        float fleck=noiseAt(ice*72.);
        light*=.86+.28*fleck;
      #endif
      c = mix(c,ring.rgb*light,ring.a*visible);
      c += vec3(1.,.62,.26)*.46*exp(-abs(radius-1.964)*29.)*shade*visible;
      return c;
    }
    vec3 moon(vec3 sky,vec2 p) {
      vec2 q = (p-vec2(-.282,.425))/.038;
      float r = length(q);
      if (r>2.) return sky;
      vec3 n = vec3(q,sqrt(max(.0,1.-r*r)));
      float direct = max(0.,dot(n,vec3(-.87,.31,-.19)));
      float ice = .51+.59*clouds(n.xy*6.);
      vec3 c = vec3(.085,.074,.184)+vec3(.91,.81,.77)*ice*direct;
      c += vec3(.19,.28,.38)*pow(1.-n.z,2.);
      return mix(sky+vec3(.12,.16,.32)*exp(-abs(r-1.)*5.),c,1.-smoothstep(.975,1.02,r));
    }
    void main() {
      vec2 p = ray.xy/max(.001,-ray.z);
      vec3 c = saturn(galaxy(p),p);
      // A distant convoy passes above the ring plane.
      vec2 fleet=p-vec2(mod(.053*clock+1.49,2.6)-1.3,.49);
      if(abs(fleet.y)<.06 && abs(fleet.x)<.18) {
        for(int j=0;j<3;j++){
          float i=float(j);
          vec2 d=fleet-vec2(-i*.046,.024*sin(i*2.3));
          float trail=exp(-abs(d.y)*485.-abs(d.x)*29.)*step(d.x,0.);
          c+=vec3(.35,.68,1.)*(.54*trail+1.5*exp(-length(d)*273.));
        }
      }
      c = moon(c,p);
      // The rising sun just clears the limb.
      vec2 sunbeam = p-vec2(-.254,.335);
      float dist = length(sunbeam);
      float halo = .41*exp(-dist*16.)+1.9*exp(-dist*95.);
      float flare = exp(-abs(sunbeam.y)*640.-abs(sunbeam.x)*13.);
      c += vec3(1.,.62,.21)*halo+vec3(1.,.83,.59)*flare;
      c += vec3(.69,.85,1.)*exp(-length(sunbeam*vec2(250.,51.)));
      gl_FragColor = vec4(c,1.);
    }`;

  // Bake both fleets into a single buffer. Each vertex carries the centre,
  // spin and mounting angles of its parent, so panels never wrap separately.
  function objects(THREE, lowMemory) {
    const positions = [], centers = [], params = [], colors = [], uvs = [], indices = [];
    const rand = generator(771);
    const HULL=0, GLASS=1, LAMP=2, SOLAR=3, STONE=4;
    const white=0xd4d9ef, steel=0x545979, dark=0x252d53, brass=0xff9c39, ice=0x57eeff;
    let center, spin, yaw, bank;
    function vertex(p,color,kind,u,v) {
      positions.push(...p);
      centers.push(...center);
      params.push(spin,yaw,bank,kind);
      colors.push(color>>16,(color>>8)&255,color&255);
      uvs.push(u,v);
    }
    function quad(a,b,c,d,color,kind=HULL) {
      const i = positions.length/3;
      vertex(a,color,kind,0,0);
      vertex(b,color,kind,1,0);
      vertex(c,color,kind,1,1);
      vertex(d,color,kind,0,1);
      indices.push(i,i+1,i+2,i,i+2,i+3);
    }
    function block(x,y,z,w,h,d,color,angle=0,kind=HULL) {
      const pt = (a,b,c)=>{
        const u = x+w*a/2, v = y+h*b/2;
        return [u*Math.cos(angle)-v*Math.sin(angle),v*Math.cos(angle)+u*Math.sin(angle),z+d*c/2];
      };
      const a=pt(-1,-1,1), b=pt(1,-1,1), c=pt(1,1,1), e=pt(-1,1,1);
      const f=pt(-1,-1,-1), g=pt(1,-1,-1), j=pt(1,1,-1), k=pt(-1,1,-1);
      quad(a,b,c,e,color,kind);
      quad(g,f,k,j,color,kind);
      quad(f,a,e,k,color);
      quad(b,g,j,c,color);
      quad(e,c,j,k,color);
      quad(f,g,b,a,color);
    }
    // Lathe the pressure hull and the layered docking port. Each profile
    // entry sets the finish of the strip leading up to that radius.
    function lathe(n,profile) {
      for (let i=0;i<n;i++) {
        const point = (k,r,z)=>[r*Math.cos(k*2*Math.PI/n),r*Math.sin(k*2*Math.PI/n),z];
        let a,b;
        for (const [r,z,color,kind] of profile) {
          const c=point(i+1,r,z), d=point(i,r,z);
          if (a) quad(a,b,c,d,color,kind);
          a=d; b=c;
        }
      }
    }
    const stations = [];
    function station(side,z,y,angle) {
      center = [side*14.6,y,z];
      stations.push(center);
      yaw = side*(angle>0 ? 1.05 : .91);
      bank = angle;
      spin = side*.125;
      const n = lowMemory ? 24 : 48;
      lathe(n,[
        [3.69,-.54],[4.65,-.54,steel],[4.84,-.36,white],[4.84,.3,dark,GLASS],
        [4.69,.52,white],[4.54,.57,brass],[4.41,.61,dark],
        [3.98,.61,steel,GLASS],[3.91,.61,ice,LAMP],[3.58,.51,white],
        [3.58,-.46,steel],[3.69,-.54,dark],
      ]);
      for (let i=0;i<12;i++) {
        const a = i*Math.PI/6;
        if (i%2===0) {
          block(2.14,0,0,3.34,.28,.45,white,a);
          block(2.43,0,.24,2.8,.086,.05,ice,a,LAMP);
          block(3.41,0,0,.68,.52,.69,brass,a);
        }
        block(4.23,0,.11,1.32,.49,1.23,i%3?white:brass,a);
        if (!lowMemory) {
          block(4.24,0,.74,.87,.29,.12,dark,a);
          block(4.22,0,.81,.54,.12,.04,i%3?ice:0xff5639,a,LAMP);
        }
      }
      spin = 0;
      lathe(lowMemory?10:20,[
        [.01,-1.6],[.83,-1.6,steel],[.83,-.69,white],[1.23,-.42,brass],
        [1.23,.28,steel,GLASS],[1.01,.49,white],[.82,.6,dark],[.82,1.39,steel],
        [.69,1.57,brass],[.53,1.58,ice,LAMP],[.48,1.34,dark],[.01,1.34,0x1e86da,LAMP],
      ]);
      // Four armoured berths with paired approach lights.
      for (let j=0;j<4;j++) {
        const a=Math.PI*(.25+j*.5);
        block(1.18,0,.68,.78,.41,.44,dark,a);
        block(1.33,0,.93,.32,.27,.09,brass,a);
        if (!lowMemory) for (const sign of [-1,1])
          block(1.33,sign*.16,1.01,.28,.054,.07,ice,a,LAMP);
      }
      // Solar wings stay fixed to the axle while the residential drum spins.
      for (const sign of [-1,1]) {
        block(3.45*sign,0,-1.24,6.7,.16,.21,steel);
        block(5.26*sign,0,-1.24,.63,.42,.47,brass);
        for (const h of [-1,1]) {
          block(6.43*sign,h*1.35,-1.24,1.42,2.55,.12,0x254bb3,0,SOLAR);
          if (!lowMemory) block(6.43*sign,h*2.63,-1.24,1.54,.09,.18,brass);
        }
        block(0,2.09*sign,1.25,.084,3.71,.08,white);
        block(0,3.98*sign,1.25,.16,.27,.16,0xff4239,0,LAMP);
      }
    }
    station(1,-33,2.8,-.32);
    station(-1,-65,-3.2,.42);
    station(1,-107,-1.9,.29);
    station(-1,-153,2.6,-.49);

    // Shared sphere topologies, deformed by direction so that adjacent
    // flat-shaded faces stay welded while the rock tumbles.
    const shapes = [0,1,2].map(d=>new THREE.IcosahedronGeometry(1,d));
    function rock(x,y,z,r) {
      for (const [sx,sy,sz] of stations) {
        const gap = Math.abs(z-sz);
        if (Math.hypot(sx-x,sy-y,Math.min(gap,LOOP-gap)) < 8+1.4*r) return;
      }
      center = [x,y,z];
      yaw = rand()*6;
      bank = rand()*6;
      spin = (rand()-.5)*.95;
      const detail = r<.55 ? 0 : r>1.4 && !lowMemory ? 2 : 1;
      const src = shapes[detail].attributes.position.array;
      const shade = [0x9893a8,0x887178,0x6b6887,0xc3ac96][Math.floor(rand()*4)];
      const stretch = .62+.47*rand();
      for (let j=0;j<src.length;j+=3) {
        const a = src[j], b = src[j+1], c = src[j+2];
        const radius = r*(.98+.14*Math.sin(a*6.2+b*4+bank)+.12*Math.cos(c*7.4-a*5+yaw));
        indices.push(positions.length/3);
        vertex([a*radius,b*radius*stretch,c*radius*.88],shade,STONE,0,0);
      }
    }
    for (const side of [-1,1]) {
      for (let i=0;i<(lowMemory?48:104);i++) {
        const r = i<7 ? 1.22+rand()*1.34 : .14+rand()**3*.86;
        const z = -LOOP*(i+rand())/(i<7?7:lowMemory?48:104);
        const x = side*(6.9+1.45*r+rand()*17);
        const y = -4.5+side*1.6+rand()*7-r*2.2;
        rock(x,y,z,r);
      }
    }
    // Shards beneath the course give the rail a moving foreground.
    for (let i=0;i<(lowMemory?45:135);i++) {
      const r = .11+Math.pow(rand(),4)*1.23;
      rock((rand()-.5)*32,-8.4-r*1.5-rand()*7,-LOOP*rand(),r);
    }
    for (const g of shapes) g.dispose();
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute("position",new THREE.Float32BufferAttribute(positions,3));
    geometry.setAttribute("hub",new THREE.Float32BufferAttribute(centers,3));
    geometry.setAttribute("mount",new THREE.Float32BufferAttribute(params,4));
    geometry.setAttribute("paint",new THREE.Uint8BufferAttribute(colors,3,true));
    geometry.setAttribute("uv",new THREE.Float32BufferAttribute(uvs,2));
    geometry.setIndex(indices);
    geometry.computeVertexNormals();
    return geometry;
  }

  const beltVertex = `
    uniform float clock, travel;
    attribute vec3 paint, hub;
    attribute vec4 mount;
    varying vec3 base, local, norm, point;
    varying vec2 st;
    varying float kind;
    mat2 rot(float a) {
      float c = cos(a), s = sin(a);
      return mat2(c,s,-s,c);
    }
    void main() {
      st = uv;
      kind = mount.w;
      base = paint;
      local = position;
      vec3 p = position;
      norm = normal;
      mat2 spin = rot(clock*mount.x);
      mat2 tilt = rot(mount.y+(kind>3.5 ? clock*mount.x*.47 : 0.));
      mat2 roll = rot(mount.z);
      p.xy = spin*p.xy;
      norm.xy = spin*norm.xy;
      p.xz = tilt*p.xz;
      norm.xz = tilt*norm.xz;
      p.xy = roll*p.xy;
      norm.xy = roll*norm.xy;
      float z = mod(hub.z+travel+124.,${LOOP}.0)-124.;
      point = vec3(hub.xy,z)+p*smoothstep(-124.,-92.,z);
      gl_Position = projectionMatrix*modelViewMatrix*vec4(point,1.);
    }`;

  const beltFragment = `
    uniform sampler2D field;
    uniform float clock;
    varying vec3 base, local, norm, point;
    varying vec2 st;
    varying float kind;
    float grain(vec2 p) {
      return texture2D(field,(p+.5)/512.).r;
    }
    void main() {
      vec3 n = normalize(norm);
      vec3 sun = normalize(vec3(-.88,.41,.32));
      vec3 eye = normalize(vec3(0.,1.62,2.65)-point);
      float lit = max(0.,dot(n,sun));
      float rim = pow(max(0.,1.-abs(dot(eye,n))),3.);
      float bounce = max(0.,dot(n,vec3(.7,-.69,-.18)));
      vec3 light = vec3(.19,.17,.39)+vec3(1.18,.91,.61)*lit+vec3(.22,.26,.57)*bounce;
      vec3 c = base*light;
      if (kind>3.5) {
        vec2 q = local.xy+vec2(.53,.82)*local.z;
        float grit = .46*grain(q*5.)+.34*grain(q*14.)+.2*grain(q*47.);
        float vein=1.-smoothstep(.016,.064,abs(grit-.48));
        c *= .31+grit-.18*vein;
        c += vec3(.18,.21,.34)*vein*bounce;
        c += vec3(.94,.52,.19)*smoothstep(.70,.83,grit)*lit;
        c += rim*vec3(.32,.36,.76)*(.32+.68*bounce);
      } else if (kind>2.5) {
        vec2 cells = abs(fract(st*vec2(4.,8.))-.5);
        float line = smoothstep(.39,.5,max(cells.x,cells.y));
        float glint=pow(max(0.,dot(n,normalize(eye+sun))),12.);
        c = mix(base*(.34+.62*st.y),vec3(.54,.71,.98),line);
        c += vec3(.5,.64,.97)*glint;
        if (max(abs(st.x-.5),abs(st.y-.5))>.46) c = vec3(.98,.56,.21);
      } else if (kind>1.5) {
        c = base*1.4;
        if (base.g<.4) c *= .65+.35*cos(5.*clock);
      } else if (kind>.5) {
        vec2 glass = abs(vec2(fract(st.x*2.),st.y)-.5);
        float pane = 1.-smoothstep(.31,.46,max(glass.x,glass.y));
        c = mix(c*.37,vec3(.37,1.,1.24),pane);
      } else {
        float edges = max(abs(st.x-.5),abs(st.y-.5));
        c *= 1.-.46*smoothstep(.445,.50,edges);
        float reflection = pow(max(0.,dot(n,normalize(eye+sun))),17.);
        c += vec3(.54,.42,.32)*reflection+rim*vec3(.11,.22,.41);
      }
      if (kind<3.5) {
        float port = length(local.xy);
        c += vec3(.08,.58,1.07)*exp(-port*1.84)*smoothstep(.14,.98,local.z);
        c += vec3(.04,.25,.53)*exp(-abs(port-3.94)*4.5);
      }
      float haze = smoothstep(12.,115.,-point.z);
      gl_FragColor = vec4(mix(c,vec3(.18,.126,.34),haze*.71),1.);
    }`;

  function make(THREE,{lowMemory}) {
    const group = new THREE.Group();
    const clock = {value:0}, travel = {value:0};
    const uniforms = {clock,travel,field:{value:starfield(THREE)},belts:{value:rings(THREE)}};
    const sky = new THREE.Mesh(new THREE.SphereGeometry(135,20,12),new THREE.ShaderMaterial({
      uniforms,side:THREE.BackSide,depthWrite:false,defines:lowMemory?{COMPACT:1}:{},
      vertexShader:`
        varying vec3 ray;
        void main() {
          vec3 eye = (cameraPosition-modelMatrix[3].xyz)*mat3(modelMatrix);
          ray = position-eye;
          gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.);
          gl_Position.z = gl_Position.w;
        }`,
      fragmentShader:skyFragment,
    }));
    sky.renderOrder = 2;
    group.add(sky);
    const belt = new THREE.Mesh(objects(THREE,lowMemory),new THREE.ShaderMaterial({
      uniforms,vertexShader:beltVertex,fragmentShader:beltFragment,side:THREE.DoubleSide,
    }));
    belt.frustumCulled = false;
    group.add(belt);
    return {
      group,
      update(dt,dz,calm) {
        travel.value = (travel.value+dz)%LOOP;
        if (!calm) clock.value += dt;
      },
    };
  }

  if (typeof module !== "undefined" && module.exports) module.exports = {make,LOOP};
  else root.NeonSaturn = {make};
})(typeof window !== "undefined" ? window : globalThis);
