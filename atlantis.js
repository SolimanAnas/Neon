// Atlantis. A fixed citadel beyond the course, scrolling submerged aqueducts,
// pulsing jellyfish and schools of fish share the same water and light field.
(function (root) {
  "use strict";
  const LOOP = 168, FLOOR = -6;

  function generator(seed) {
    return () => {
      seed = (Math.imul(1664525, seed) + 1013904223) >>> 0;
      return seed / 4294967296;
    };
  }

  // Tile a wave-cell field once on the CPU. The two closest wave fronts
  // form the bright network projected on the water surface, seabed and stone.
  function lightMap(THREE) {
    const random = generator(873);
    const cells = Array.from({length: 64}, () => [.12 + .76*random(), .12 + .76*random()]);
    const pixels = new Uint8Array(256*256*4);
    for (let i = 0; i < 256*256; i++) {
      const x = (i%256)/32, y = Math.floor(i/256)/32;
      let first = 9, second = 9;
      for (let a = Math.floor(x)-1; a <= Math.floor(x)+1; a++) {
        for (let b = Math.floor(y)-1; b <= Math.floor(y)+1; b++) {
          const [u,v] = cells[(a&7) + 8*(b&7)];
          const d = (x-a-u)**2 + (y-b-v)**2;
          if (d < first) { second = first; first = d; }
          else if (d < second) second = d;
        }
      }
      pixels[i*4] = random()*255;
      pixels[i*4+1] = Math.max(0, 1-Math.sqrt(first))*255;
      pixels[i*4+2] = 255*Math.exp(-13*(Math.sqrt(second)-Math.sqrt(first)));
      pixels[i*4+3] = 255;
    }
    const map = new THREE.DataTexture(pixels, 256, 256);
    map.wrapS = map.wrapT = THREE.RepeatWrapping;
    map.magFilter = THREE.LinearFilter;
    map.minFilter = THREE.LinearMipmapLinearFilter;
    map.generateMipmaps = true;
    map.needsUpdate = true;
    return map;
  }

  const water = `
    uniform sampler2D field;
    uniform float clock, travel;
    const float loopSize = ${LOOP}.0;
    const float floorY = ${FLOOR}.0;
    const vec3 deep = vec3(.015,.128,.266);
    const vec3 pool = vec3(.02,.85,1.);
    const vec2 sun = vec2(-.141,.615);
    float noiseAt(vec2 p) {
      vec2 f = fract(p);
      return texture2D(field,(floor(p)+f*f*(3.-2.*f)+.5)/256.).r;
    }
    float caustic(vec2 p) {
      vec2 drift = vec2(.016,-.008)*clock;
      #ifdef COMPACT
        vec2 q = p + .012*sin(25.13274*p.yx+clock*.55);
      #else
      vec2 bend = texture2D(field,p*.5+drift).gb;
      vec2 q = p + .026*bend + .012*sin(25.13274*p.yx+clock*.55);
      #endif
      float a = texture2D(field,q+drift).b;
      #ifdef COMPACT
        return a*.93;
      #else
        float b = texture2D(field,q.yx*2.-drift).b;
        return a*.74 + b*.37 + a*b;
      #endif
    }
    // Fast single-scattering approximation along a view ray. Fine shafts
    // and wider light bands converge on the same opening overhead.
    float shafts(vec2 p) {
      vec2 ray = p-sun;
      float a = atan(ray.x,max(.028,-ray.y));
      float n = noiseAt(vec2(a*11.+clock*.13,4.));
      float fine = noiseAt(vec2(a*61.-clock*.24,12.));
      float beam = n*n*n*(.53+.47*fine)+.085*fine*fine;
      return beam*exp(-length(ray)*1.42)*smoothstep(-.15,.34,p.y)*(1.-smoothstep(.51,.62,p.y));
    }
    vec3 submerged(vec3 c, vec3 loc) {
      float dist = max(0.,-loc.z);
      vec2 p = loc.xy/max(dist,1.);
      vec3 fog = deep + vec3(.0,.22,.31)*smoothstep(-.06,.34,p.y);
      vec3 transmit = exp(-vec3(.028,.018,.014)*max(0.,dist-9.));
      return mix(fog,c,transmit)+pool*shafts(p)*.33;
    }`;

  const backdrop = water + `
    varying vec3 ray, eye;
    vec3 openWater(vec2 p) {
      float h = max(.001,p.y);
      vec2 q = vec2(p.x,1.)/max(.06,h);
      float t = clock*.024;
      vec2 uv = q*vec2(3.2,4.1)+t;
      uv += vec2(.62*noiseAt(uv+1.),.79*noiseAt(uv*.62+1.72));
      float ridge = noiseAt(uv)*.53 + noiseAt(uv*2.6-t*2.)*.30;
      #ifndef COMPACT
        ridge += noiseAt(uv*6.4+t)*.17;
      #endif
      float surface = smoothstep(.28,.54,h);
      float edge = length((p-sun)*vec2(.76,1.));
      float light = exp(-edge*3.2);
      vec3 c = mix(deep,vec3(.0,.26,.49),smoothstep(.0,.31,h));
      c += vec3(.0,.12,.11)*exp(-abs(p.x)*2.3)*smoothstep(.015,.42,h);
      c = mix(c,vec3(.008,.091,.24)+vec3(.04,.32,.48)*ridge,surface);
      c += vec3(.24,.51,.61)*surface*caustic(q*.42)*(.6+ridge);
      c += vec3(.08,.58,.54)*light*(.12+surface*ridge*1.42);
      c += vec3(.81,1.,.95)*exp(-edge*12.);
      c += vec3(.27,.88,.83)*shafts(p)*1.52;
      // Diffuse aureole and concentric markings in the sanctuary behind
      // the trident. The dim lower half disappears into the city.
      vec2 seal = p-vec2(0.,.253);
      float radius = length(seal);
      float rim = abs(radius-.094);
      float arc = atan(seal.y,seal.x+.0001);
      float rays = .5+.5*cos(arc*44.);
      float glow = exp(-rim*101.)*.21+exp(-rim*730.)*.65;
      glow += .44*exp(-abs(radius-.108)*595.)*smoothstep(.2,.5,rays);
      glow += .28*exp(-abs(radius-.101)*202.)*smoothstep(.86,.96,rays);
      c *= 1.-.47*(1.-smoothstep(.086,.113,radius));
      c += vec3(.27,.89,.87)*glow*smoothstep(.149,.224,h);
      c += vec3(.18,.126,.04)*exp(-radius*15.);
      // Distant reefs, with a valley framing the palace.
      if (h<.23) {
        float crest = (.035+.18*smoothstep(.04,.63,abs(p.x)))*
          (.26+.48*noiseAt(vec2(10.*p.x,5.))+.26*noiseAt(vec2(53.*p.x,8.)));
        c = mix(deep+pool*.048*smoothstep(0.,.11,h),c,smoothstep(crest-.002,crest+.002,p.y));
      }
      return c;
    }
    vec3 seabed(vec3 d) {
      float h = max(.015,-d.y);
      vec2 hit = eye.xz + d.xz*((eye.y-floorY)/h);
      vec2 bed = vec2(hit.x,hit.y-travel);
      float dune = sin(bed.y*6.283185*38./loopSize+3.*sin(bed.x*.59));
      float sand = texture2D(field,bed*16./loopSize).g;
      vec3 c = mix(vec3(.013,.041,.142),vec3(.016,.275,.38),.3+.24*dune+.46*sand);
      c += vec3(.02,.41,.52)*caustic(bed*8./loopSize)*(.36+.64*sand);
      c *= .58+.42*smoothstep(.0,5.,abs(hit.x));
      float shadow = length(vec2(abs(hit.x)-14.3,mod(bed.y+22.-7.*sign(hit.x),28.)-14.));
      c *= .3+.7*smoothstep(3.,9.,shadow);
      return mix(deep,c,smoothstep(.042,.32,h));
    }
    void main() {
      vec3 d = normalize(ray);
      vec2 p = d.xy/max(.01,-d.z);
      vec3 c = d.y>=0. ? openWater(p) : seabed(d);
      c += vec3(.0,.128,.19)*exp(-abs(p.y)*17.);
      c *= 1.-.29*smoothstep(.49,1.,length(p));
      gl_FragColor = vec4(c,1.);
    }`;

  // All stonework and living reef sections are emitted in one indexed batch.
  function ruins(THREE, lowMemory) {
    const positions = [], shades = [], tags = [], uv = [], index = [];
    const random = generator(3201), cityRandom = generator(3406);
    let origin;
    const stone = 0x395472, jade = 0x286880, bronze = 0xc28748, night = 0x101937;
    const LIT = 1, FLUTE = 2, FRIEZE = 3, CORAL = 4, CRYSTAL = 5, WINDOW = 6, ARCH = 7;
    const teal = 0x26ffec, gold = 0xffbd57;
    function quad(a,b,c,d,hex,kind=0,shade=1,u0=0,u1=1) {
      const start = positions.length/3;
      for (const p of [a,b,c,d]) {
        positions.push(...p);
        for (const shift of [16,8,0]) shades.push(Math.min(255,((hex>>shift)&255)*shade));
        tags.push(origin,kind);
      }
      uv.push(u0,0,u1,0,u1,1,u0,1);
      index.push(start,start+1,start+2,start,start+2,start+3);
    }
    function ring(x,y,z,r,n,rough=0) {
      return Array.from({length:n},(_,i)=>{
        const a = i*Math.PI*2/n, radius = r*(1+rough*Math.sin(i*47+x));
        return [x+radius*Math.cos(a),y,z+radius*Math.sin(a)];
      });
    }
    function join(a,b,color,kind=0) {
      for (let i=0;i<a.length;i++) {
        const j = (i+1)%a.length;
        const brightness = .76+.25*Math.cos(i*6.283/a.length+1.);
        quad(a[i],a[j],b[j],b[i],color,kind,brightness,i/a.length,j===0?1:j/a.length);
      }
    }
    function stack(x,y,z,n,profile) {
      let previous;
      for (const [h,r,color,kind,rough] of profile) {
        const row = ring(x,y+h,z,r,n,rough);
        if (previous) join(previous,row,color,kind);
        previous = row;
      }
    }
    function pillar(x,y,z,height,r,broken=false) {
      const cap = broken ? [[height,1.01*r,stone],[height+.02,.01,stone]] : [
        [height-1,1.15*r,bronze],[height-.83,1.21*r,teal,LIT],
        [height-.2,1.45*r,jade,FRIEZE],[height,1.49*r,bronze],[height,.01,stone],
      ];
      stack(x,y,z,lowMemory?7:12,[
        [0,1.55*r],[.56,1.55*r,night],[.71,1.51*r,teal,LIT],
        [1.34,1.41*r,stone,FRIEZE],[1.59,1.12*r,bronze],
        [height-1.29,r,stone,FLUTE],...cap,
      ]);
    }
    // Voussoirs have separate front, back and soffit surfaces. Missing
    // centre stones leave two short, broken springers on alternate arches.
    function arch(x,y,z,r,broken) {
      const n = lowMemory?10:16;
      function edge(i,b) {
        const a = Math.PI*i/n, sn = Math.sin(a), cs = Math.cos(a);
        return [x+b*cs,y+b*sn,z];
      }
      const offset = (p,d)=>[p[0],p[1],p[2]+d];
      for (let i=0;i<n;i++) {
        if (broken && i>n*.2 && i<n*.79) continue;
        const a = edge(i,r), b = edge(i+1,r);
        const c = edge(i+1,r+1.28), d = edge(i,r+1.28);
        const front = p=>offset(p,1), back = p=>offset(p,-1);
        quad(front(a),front(b),front(c),front(d),i%2?jade:stone,ARCH);
        quad(back(a),back(b),front(b),front(a),night);
        quad(front(c),back(c),back(d),front(d),bronze);
        if (broken) {
          quad(front(a),front(d),back(d),back(a),stone);
          quad(front(c),front(b),back(b),back(c),stone);
        }
      }
    }
    function fan(x,y,z,scale,color) {
      // Negative material IDs let branches and glowing tips sway together.
      function sprout(a,len,angle,depth) {
        const w = .153*len;
        const b = [Math.sign(x)*Math.max(6.86, Math.abs(a[0]+Math.sin(angle)*len)),a[1]+Math.cos(angle)*len,a[2]+(.5-random())*len*.7];
        const side = (p,r)=>[p[0]+r*Math.cos(angle),p[1]-r*Math.sin(angle),p[2]+r*.48];
        quad(side(a,-w),side(a,w),side(b,w*.57),side(b,-w*.57),color,-CORAL,.9);
        if (!depth && !lowMemory) {
          const bud = [b[0],b[1]+w*1.41,b[2]];
          quad(side(b,-w*.66),side(b,w*.66),side(bud,w*.35),side(bud,-w*.35),color,-LIT);
        }
        if (depth>0) {
          sprout(b,len*.72,angle*.78-.22-random()*.65,depth-1);
          sprout(b,len*.76,angle*.72+.18+random()*.67,depth-1);
        }
      }
      for (const a of [-.87,-.1,.75]) sprout([x,y,z],scale,a,lowMemory?2:3);
    }
    function reef(side,z,i) {
      const x = side*14.3, y = FLOOR+1.85;
      stack(x,FLOOR,z,lowMemory?8:12,[
        [-.3,7.8],[.76,7.18,0x16254d,0,.064],[1.85,6.44,0x20506a,0,.067],[1.85,.02,jade],
      ]);
      const h = 7.1+2.15*Math.cos(i*3.7)+i%3;
      const broken = i%3===2;
      pillar(x-4.6,y,z,h,1.04);
      pillar(x+4.6,y,z,h,1.04);
      arch(x,y+h,z,4,broken);
      if (!lowMemory) pillar(x+side*2.5,y,z-3.9,h*.72,1.28,true);
      const colours = [0xff4773,0xfe8548,0xbd50ff,0xff7bd6];
      for (let k=0;k<(lowMemory?3:5);k++) {
        const px = x+side*(-4.45+k*2.06), pz = z+2.3+random()*1.24;
        const hue=colours[(i+k)%4];
        if ((i+k)%3===0) {
          // Staggered brain coral lobes with a pale crown.
          for (const dx of [-.42,.42]) {
            const h=.8+.7*random();
            stack(px+dx,y,pz+dx*.5,lowMemory?5:8,[
              [0,.38],[h*.52,.71,hue,CORAL,.08],[h,.52,hue,CORAL,.12],
              [h+.16,.01,0xffc689,LIT],
            ]);
          }
        } else fan(px,y,pz,1.09+random()*1.21,hue);
      }
      for (let k=0;k<(lowMemory?3:6);k++) {
        const height = 1.05+random()*1.34;
        const hue = k%2?0xffaf58:0xef67fb;
        stack(x+side*(k*.71-3.4),y,z+4.35+random()*.55,lowMemory?5:7,[
          [0,.29],[height,.45,k%2?0xbf4d3e:0x722eb9,CORAL],
          [height+.09,.36,hue,LIT],[height-.24,.04,night],
        ]);
      }
    }
    for (let i=0;i<12;i++) {
      origin = -15-14*i;
      reef(i%2?1:-1,origin,i);
    }

    // The distant city stays on the horizon rather than passing the ship.
    origin = 0;
    for (const side of [-1,1]) {
      for (let i=0;i<12;i++) {
        const x = side*(10+i*5.6), z = -110+6*Math.sin(i*17);
        const h = 7 + 12*cityRandom() + (i%4===0?6:0);
        const r = 1.7+cityRandom()*1.24;
        stack(x,FLOOR,z,lowMemory?6:9,[
          [0,r],[h-4,r,stone,FLUTE],[h-3.8,r*1.1,gold,LIT],
          [h,r,stone,WINDOW],[h+.35,r*1.11,teal,LIT],[h+.8,r*1.1,bronze],
          [h+1.9,r*.88,jade],[h+2.8,r*.61,jade],[h+3.25,r*.28,bronze],[h+3.5,r*.17,gold,LIT],[h+6,.05,bronze],
        ]);
      }
    }
    stack(0,FLOOR,-101,16,[
      [0,9],[10,9,night],[10.35,8.52,teal,LIT],[11,7.93,bronze],
      [16,7.45,stone,WINDOW],[17,7.9,bronze,FRIEZE],[17.25,8.1,teal,LIT],
      [20,6.75,jade,FLUTE],[22,4.4,jade,FLUTE],[23,1.6,bronze],[23,.01,gold,LIT],
    ]);

    // Three hammered blades above the dome, edged in light.
    const z = -100;
    function blade(a,b,w,v) {
      const corner = (p,r,d)=>[p[0]+r,p[1],z+d];
      for (const s of [-1,1]) {
        quad(corner(a,0,1),corner(b,0,1),corner(b,s*v,0),corner(a,s*w,0),
          s<0?0xffd17a:0xb86424,CRYSTAL);
        quad(corner(a,s*w,0),corner(b,s*v,0),corner(b,s*(v+.13),0),corner(a,s*(w+.13),0),teal,LIT);
      }
    }
    blade([0,16],[0,32],.87,.73);
    blade([0,32],[0,37],1.83,.035);
    for (const s of [-1,1]) {
      blade([0,21],[s*3.8,23],1.3,.99);
      blade([s*3.8,23],[s*4.9,24],.99,.73);
      blade([s*4.9,24],[s*5.4,29],.64,.42);
      blade([s*5.4,29],[s*6.22,32.7],1.43,.025);
    }
    // Bevelled aquamarine held in a gold bezel.
    for (const s of [-1,1]) {
      const edge = [2.2*s,22,z+1.46], middle = [0,22,z+2.82];
      const bottom = [0,18.7,z+1.44], top = [0,25.7,z+1.44];
      const inner = [1.66*s,22,z+1.81];
      quad(bottom,edge,inner,[0,19.5,z+1.8],bronze,CRYSTAL);
      quad(edge,top,[0,24.94,z+1.8],inner,gold,CRYSTAL);
      quad([0,19.5,z+1.8],inner,middle,[0,21,z+2.58],s>0?0x052f8c:0x1176b8,LIT);
      quad([0,21,z+2.58],middle,inner,[0,24.94,z+1.8],s>0?0x13b6de:0x9cfff3,LIT);
    }

    const shape = new THREE.BufferGeometry();
    shape.setAttribute("position",new THREE.Float32BufferAttribute(positions,3));
    shape.setAttribute("uv",new THREE.Float32BufferAttribute(uv,2));
    shape.setAttribute("tag",new THREE.Float32BufferAttribute(tags,2));
    shape.setAttribute("tint",new THREE.Uint8BufferAttribute(shades,3,true));
    shape.setIndex(index);
    return shape;
  }

  const stoneVertex = water + `
    attribute vec3 tint;
    attribute vec2 tag;
    varying vec3 base, point, local;
    varying vec2 st, label;
    void main() {
      st = uv;
      label = vec2(tag.x,abs(tag.y));
      base = tint;
      point = local = position;
      if (tag.x!=0.) {
        float z = mod(tag.x+travel+132.,loopSize)-132.;
        float reveal = smoothstep(-132.,-101.,z);
        point.x = mix(sign(position.x)*14.3,position.x,reveal);
        point.y = floorY + (position.y-floorY)*reveal;
        point.z = z + (position.z-tag.x)*reveal;
        if (tag.y<0.) point.x += .048*sin(clock*1.6+position.y);
      }
      gl_Position = projectionMatrix*modelViewMatrix*vec4(point,1.);
    }`;

  const stoneFragment = water + `
    varying vec3 base, point, local;
    varying vec2 st, label;
    void main() {
      float kind = label.y;
      vec3 c = base;
      float lit = 0.;
      if (kind>6.5) {
        float diamond = abs(st.x-.5)+abs(st.y-.5);
        float engraving = 1.-smoothstep(.029,.077,abs(diamond-.25));
        c = c*.60 + vec3(.12,.88,.95)*engraving;
        c += vec3(.04,.83,.71)*(1.-smoothstep(.07,.12,st.y));
        c += vec3(.54,.26,.05)*smoothstep(.90,.94,st.y);
        c *= .46+.54*smoothstep(.0,.048,min(st.x,1.-st.x));
      } else if (kind>5.5) {
        float u = abs(fract(st.x*12.)-.5);
        float opening = 1.-smoothstep(.23,.31,length(vec2(u,max(0.,st.y-.55))));
        float bar = 1.-smoothstep(.012,.052,u);
        float column = smoothstep(.06,.13,st.y)*opening;
        c = mix(c*.41,vec3(.03,.47,.62)+vec3(.61,.52,.51)*st.y,column);
        c += vec3(.14,.58,.38)*column*exp(-abs(st.y-.23)*7.);
        c *= 1.-bar*.46;
      } else if (kind>4.5) {
        c *= 1.36;
        c += vec3(.32,.44,.44)*exp(-abs(st.y-.55)*6.);
      } else if (kind>3.5) {
        c *= .91+st.y*.71;
        c += vec3(.37,.16,.14)*pow(st.y,5.);
      } else if (kind>2.5) {
        vec2 tile = vec2(st.x*12.,st.y);
        float mark = abs(fract(tile.x)-.5)+abs(tile.y-.5);
        lit = 1.-smoothstep(.026,.079,abs(mark-.31));
      } else if (kind>1.5) {
        float u = fract(st.x*12.);
        float flute = smoothstep(.07,.23,u)*(1.-smoothstep(.84,.94,u));
        c *= .61+.38*flute;
        lit = (1.-smoothstep(.012,.077,abs(u-.5)))*.74;
        c *= .45+.55*smoothstep(.0,.21,min(st.y,1.-st.y));
      } else if (kind>.5) {
        c *= 1.8;
      }
      if (kind<.5 || (kind>1.5 && kind<3.5)) {
        vec2 uv = local.xz+local.y*vec2(.43,.77);
        float patina = noiseAt(uv*1.41);
        c *= .45+.51*patina;
        c += vec3(.01,.27,.29)*caustic(uv*8./loopSize);
        c += vec3(.07,1.,.86)*lit;
      }
      if (label.x==0.) {
        float fog = kind>4.5 && kind<5.5 ? .06 : .43;
        if (kind>5.5) fog = .12;
        if (kind>.5 && kind<1.5) fog = .24;
        c = mix(c,deep+pool*.14,fog);
        c *= .57+.43*smoothstep(1.,14.,point.y);
      } else c = submerged(c,point);
      gl_FragColor = vec4(c,1.);
    }`;

  // A bell, a soft halo and two lengths of trailing ribbons per medusa.
  // All coordinates below are relative to the animal's own radius.
  function medusae(THREE, lowMemory) {
    const position = [], center = [], uv = [], parts = [], indices = [];
    function jelly(x,y,z,r,phase,palette) {
      function patch(rows,cols,kind,shape) {
        const start = position.length/3;
        for (let j=0;j<=rows;j++) {
          for (let i=0;i<=cols;i++) {
            const u = i/cols, v = j/rows;
            position.push(...shape(u,v));
            center.push(x,y,z,r);
            uv.push(u,v);
            parts.push(kind,phase,palette);
            if (!j || !i) continue;
            const k = start+j*(cols+1)+i;
            indices.push(k-cols-2,k-cols-1,k,k-cols-2,k,k-1);
          }
        }
      }
      const tau = 2*Math.PI;
      patch(1,1,0,(u,v)=>[(u-.5)*4.4,(v-.5)*4.4,-1.17]);
      const strands = lowMemory?8:14;
      for (let i=0;i<strands;i++) {
        const a = i*2.4, thick = i%3===0;
        const radius = thick ? .34 : .79;
        const length = 1.3+1.14*(.5+.5*Math.cos(i*7.1));
        patch(lowMemory?7:15,1,thick?1:2,(u,v)=>{
          const w = (1.-.89*v)*(thick ? .198 : .038);
          return [Math.cos(a)*radius*(1.-.32*v)+(u-.5)*w,-v*length,Math.sin(a)*radius];
        });
      }
      patch(lowMemory?6:11,lowMemory?24:48,3,(u,v)=>{
        const a = u*tau, b = v*1.88;
        const ripple = Math.cos(12*a);
        const width = Math.sin(b)*(1+.046*ripple*v);
        return [Math.cos(a)*width,.84*Math.cos(b)+.068*ripple*v*v*v,Math.sin(a)*width];
      });
    }
    jelly(-14.4,22.4,-60,4.95,.7,0);
    jelly(16.2,19.1,-61,4.04,3,1);
    jelly(11.9,25.2,-79,2.47,5,1);
    jelly(-10.7,13.5,-74,1.86,1.4,0);
    jelly(25.3,16.3,-44,4.1,1.2,0);
    jelly(-31,16,-50,3.35,4,1);
    const geometry = new THREE.BufferGeometry();
    for (const [name,data,size] of [["position",position,3],["center",center,4],["uv",uv,2],["part",parts,3]])
      geometry.setAttribute(name,new THREE.Float32BufferAttribute(data,size));
    geometry.setIndex(indices);
    return geometry;
  }

  const jellyVertex = `
    attribute vec4 center;
    attribute vec3 part;
    uniform float clock;
    varying vec2 st;
    varying vec3 label;
    varying float pulse;
    void main() {
      st = uv;
      label = part;
      vec3 p = position;
      float phase = clock*1.55+part.y;
      pulse = .5+.5*sin(phase);
      if (part.x>.5) {
        p.xz *= .89+.14*pulse;
        if (part.x>2.5) p.y *= 1.19-.24*pulse;
        else {
          float t = -position.y;
          float curl = phase-t*3.+p.z*2.6;
          p.x += t*(.146*sin(curl)+.136*sin(phase*.44));
          p.z += t*.087*cos(curl);
          p.y *= 1.+.062*sin(phase-t*1.48);
        }
      }
      float tilt = .28*sin(part.y*3.+clock*.46);
      p.xy = mat2(cos(tilt),sin(tilt),-sin(tilt),cos(tilt))*p.xy;
      p.y += .23*sin(phase-.9);
      p.x += .39*sin(clock*.34+part.y);
      gl_Position = projectionMatrix*modelViewMatrix*vec4(center.xyz+p*center.w,1.);
    }`;

  const jellyFragment = `
    varying vec2 st;
    varying vec3 label;
    varying float pulse;
    void main() {
      vec3 ink = mix(vec3(1.,.046,.64),vec3(.34,.19,1.),label.z);
      vec3 light = mix(vec3(1.,.59,.82),vec3(.16,1.,.99),label.z);
      float v = st.y;
      vec3 c;
      float a;
      if (label.x<.5) {
        float d = length(st-.5);
        c = ink;
        a = (.55+.26*pulse)*exp(-d*d*11.)*(1.-smoothstep(.34,.5,d));
      } else if (label.x<2.5) {
        float fold = .5+.5*cos(v*29.+st.x*4.);
        c = mix(ink,light,fold*.8+.15);
        a = (1.-v*v)*(.54+.4*fold);
        if (label.x>1.5) c = mix(c,light,.63);
      } else {
        float angle = 6.283185*st.x;
        float rib = pow(max(0.,cos(angle*12.)),14.);
        float rim = exp(-abs(v-.957)*45.);
        float dots = pow(max(0.,cos(angle*36.)),4.)*exp(-abs(v-.835)*32.);
        float edge = pow(1.-abs(sin(angle)*sin(v*1.88)),3.);
        c = mix(ink,light,.25+.38*edge+.23*rim);
        c += light*(.41*rib+.46*edge)+vec3(1.,.85,.86)*(rim+dots);
        c += vec3(1.,.68,.86)*pow(abs(cos(18.*angle)),16.)*pow(max(0.,sin(47.*v)),6.)*.46;
        a = .31+.29*edge+.32*rib+.56*rim+.43*dots+.14*pulse;
      }
      gl_FragColor = vec4(c,min(1.,a));
    }`;

  // Shoals and bubbles drift in place between the player and the distant
  // jellyfish. One quad per animal keeps this to a single transparent draw.
  function shoals(THREE, lowMemory) {
    const position = [], params = [], uv = [], indices = [];
    const random = generator(982);
    function sprite(x,y,z,r,phase,kind) {
      const n = position.length/3;
      for (const [a,b] of [[-1,-1],[1,-1],[1,1],[-1,1]]) {
        position.push(x,y,z);
        params.push(r,phase,kind);
        uv.push(a,b);
      }
      indices.push(n,n+1,n+2,n,n+2,n+3);
    }
    // A swept wing, a rounded keel and a tapering tail. Lay the ray
    // above the bells in screen space so its arc clears the trident.
    function rayVertex(x,y,z,v) {
      const id=position.length/3;
      position.push(x,y,z);
      params.push(1,0,2);
      uv.push(x/5,v);
      return id;
    }
    let previous;
    for (let i=-8;i<=8;i++) {
      const u=i/8, edge=Math.abs(u), chord=(1-edge)**1.45;
      const wing=[];
      for (let j=0;j<=4;j++) {
        const v=j/4;
        const y=.8*edge+chord*(1.1-2.63*v)-.64*Math.sin(v*Math.PI)*chord;
        wing.push(rayVertex(5*u,y,3.8*chord*(.44-v)-1.4*edge,v));
        if (previous && j) indices.push(previous[j-1],wing[j-1],wing[j],
          previous[j-1],wing[j],previous[j]);
      }
      previous=wing;
    }
    for(let i=0;i<=6;i++) {
      const t=i/6, width=.11*(1-.91*t);
      const a=rayVertex(-width,-1.48-1.71*t,-2-3.1*t,1+t);
      const b=rayVertex(width,-1.48-1.71*t,-2-3.1*t,1+t);
      if(i) indices.push(a-2,b-2,b,a-2,b,a);
    }
    for (const side of [-1,1]) {
      for (let i=0; i<(lowMemory?9:15); i++) {
        const t = random();
        sprite(side*(8.6+t*16),10.1+3.3*side+3.8*t+(random()-.5)*4.4,
          -39-random()*9,.38+random()*.56,i*.73,side);
      }
      for (let i=0; i<(lowMemory?36:76); i++)
        sprite(side*(5+random()*14),random()*26,-12-random()*37,
          .047+.136*random()**3,i*4.3,0);
    }
    const shape = new THREE.BufferGeometry();
    shape.setAttribute("position",new THREE.Float32BufferAttribute(position,3));
    shape.setAttribute("params",new THREE.Float32BufferAttribute(params,3));
    shape.setAttribute("uv",new THREE.Float32BufferAttribute(uv,2));
    shape.setIndex(indices);
    return shape;
  }

  const shoalVertex = `
    uniform float clock;
    attribute vec3 params;
    varying vec2 st;
    varying float light, kind;
    void main() {
      vec3 p = position;
      st = uv;
      kind = params.z;
      float phase = clock*.91+params.y;
      if (kind>1.5) {
        float wing=abs(st.x);
        float tail=max(0.,st.y-1.);
        float flex=sin(clock*1.55-wing*1.32);
        p.y+=1.66*wing*wing*flex;
        p.x+=.79*tail*sin(clock*1.4-tail*2.4);
        p+=vec3(8.+6.*sin(clock*.22),26.4+.74*cos(clock*.5),-55.);
        light=.76+.22*flex;
      } else if (kind==0.) {
        p.y = mod(p.y+clock*(1.3+.54*sin(params.y)),26.)-5.;
        p.x += .68*sin(phase);
        p.xy += st*params.x;
        light = smoothstep(-5.,-2.,p.y)*(1.-smoothstep(12.,21.,p.y));
      } else {
        float turn = clock*.31+kind*.91;
        p.x += 2.8*sin(turn)+.62*cos(phase);
        p.y += .8*sin(phase)+1.26*cos(turn*1.6);
        float yaw = cos(turn);
        p.xy += vec2(st.x*yaw,st.y*.55+st.x*.076*sin(phase))*params.x;
        st.x *= -1.;
        light = .55+.37*abs(yaw);
      }
      gl_Position = projectionMatrix*modelViewMatrix*vec4(p,1.);
    }`;
  const shoalFragment = `
    varying vec2 st;
    varying float light, kind;
    void main() {
      if (kind>1.5) {
        float edge=abs(st.x);
        vec3 skin=mix(vec3(.018,.083,.18),vec3(.18,.56,.64),
          smoothstep(.11,.86,st.y)*(1.-edge));
        skin+=vec3(.28,.66,.74)*exp(-st.y*16.);
        skin*=1.-.47*smoothstep(.62,.98,st.y);
        gl_FragColor=vec4(skin*light,.98);
      } else if (kind==0.) {
        float rim = exp(-abs(length(st)-.78)*8.);
        float sparkle = exp(-length(st-vec2(-.38,.48))*4.);
        gl_FragColor = vec4(.54,1.,1.,light*(.37*rim+1.6*sparkle));
      } else {
        float tail = step(.37,st.x)*step(abs(st.y),1.36*(st.x-.36));
        float mask = max(tail,1.-smoothstep(.83,1.,length(vec2((st.x+.21)*1.36,st.y*1.25))));
        vec3 c = mix(vec3(.91,.21,.07),vec3(1.,.85,.32),.57+st.y*.5);
        c += .47*exp(-abs(st.y-.29)*8.);
        c *= smoothstep(.061,.141,length(st-vec2(-.64,.12)));
        gl_FragColor = vec4(c,mask*light);
      }
    }`;

  function make(THREE,{lowMemory}) {
    const group = new THREE.Group();
    const clock = {value:0}, travel = {value:0};
    const uniforms = {clock,travel,field:{value:lightMap(THREE)}};
    function add(name,geometry,options) {
      const mesh = new THREE.Mesh(geometry,new THREE.ShaderMaterial({
        uniforms,side:THREE.DoubleSide,...options,
      }));
      mesh.frustumCulled = false;
      mesh.name = name;
      group.add(mesh);
      return mesh;
    }
    const dome = add("Ocean",new THREE.SphereGeometry(135,20,12),{
      defines:lowMemory?{COMPACT:1}:{},side:THREE.BackSide,depthWrite:false,
      vertexShader:`
        varying vec3 ray, eye;
        void main() {
          eye = (cameraPosition-modelMatrix[3].xyz)*mat3(modelMatrix);
          ray = position-eye;
          gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.);
          gl_Position.z = gl_Position.w;
        }`,
      fragmentShader:backdrop,
    });
    dome.renderOrder = 2;
    add("Ruins",ruins(THREE,lowMemory),{
      defines:lowMemory?{COMPACT:1}:{}, vertexShader:stoneVertex,fragmentShader:stoneFragment,
    });
    add("Jellyfish",medusae(THREE,lowMemory),{
      transparent:true,depthWrite:false,vertexShader:jellyVertex,fragmentShader:jellyFragment,
    });
    add("Shoals",shoals(THREE,lowMemory),{
      transparent:true,depthWrite:false,vertexShader:shoalVertex,fragmentShader:shoalFragment,
    }).renderOrder = 1;
    return {
      group,
      update(dt,dz,calm) {
        travel.value = (travel.value+dz)%LOOP;
        if (!calm) clock.value += dt;
      },
    };
  }
  if (typeof module !== "undefined" && module.exports) module.exports = {make,LOOP};
  else root.NeonAtlantis = {make};
})(typeof window !== "undefined" ? window : globalThis);
