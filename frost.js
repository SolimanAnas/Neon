// Frost's alpine backdrop and snowfall. Both stay in the horizon frame,
// independent of the rotating rail and the course's random stream.
(function (root) {
  "use strict";

  function generator() {
    let seed = 621;
    return function random() {
      seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
      return seed / 4294967296;
    };
  }

  // One quarter turn of the rail atlas. Fern ice grows from both guide
  // channels, leaving the central chevrons and panel seams legible.
  function railIce(THREE, document) {
    const random = generator();
    const canvas = document.createElement("canvas");
    canvas.width = 256;
    canvas.height = 1024;
    const ctx = canvas.getContext("2d");
    const frost = ctx.createLinearGradient(0, 0, 256, 0);
    for (const x of [0, 64, 128, 192, 256])
      frost.addColorStop(x / 256, x % 128 ? "#7199b6" : "#010614");
    ctx.fillStyle = frost;
    ctx.fillRect(0, 0, 256, 1024);
    function needle(x, y, angle, length, width) {
      const dx = Math.cos(angle), dy = Math.sin(angle);
      ctx.beginPath();
      ctx.moveTo(x - dy * width, y + dx * width);
      ctx.lineTo(x + length * dx, y + length * dy);
      ctx.lineTo(x + dy * width, y - dx * width);
      ctx.fill();
    }
    for (const guide of [64, 192]) {
      for (let i = 0; i < 130; i++) {
        const y = 50 + random() * 924;
        const angle = (random() < .5 ? 0 : Math.PI) + random() * 2 - 1;
        const length = 9 + 36 * random();
        ctx.fillStyle = random() < .5 ? "#defaffb0" : "#9adfff80";
        needle(guide, y, angle, length, 1.7);
        for (let j = 1; j <= 6; j++) {
          const t = j / 8;
          for (const side of [-1, 1])
            needle(guide + Math.cos(angle) * length * t,
              y + Math.sin(angle) * length * t,
              angle + side * .87, length * (1 - t) * .52, .95);
        }
      }
    }
    const texture = new THREE.CanvasTexture(canvas);
    texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
    return texture;
  }

  const LOOP = 168, LAKE = -3.5;

  // The two closest seeds give the edges of fractured ice. The red channel
  // doubles as a tileable noise table for the polar sky and lunar surface.
  function frostField(THREE) {
    const random = generator();
    const seeds = Array.from({length:64},()=>[random(),random()]);
    const data = new Uint8Array(256*256*4);
    for (let i=0;i<256*256;i++) {
      const x=(i%256)/32, y=Math.floor(i/256)/32;
      let a=9,b=9;
      for (let u=Math.floor(x)-1;u<=Math.floor(x)+1;u++) {
        for (let v=Math.floor(y)-1;v<=Math.floor(y)+1;v++) {
          const [dx,dy]=seeds[(u&7)+8*(v&7)];
          const d=(x-u-dx)**2+(y-v-dy)**2;
          if (d<a) { b=a; a=d; }
          else b=Math.min(b,d);
        }
      }
      data[i*4]=random()*255;
      data[i*4+1]=255*Math.exp(-27*(Math.sqrt(b)-Math.sqrt(a)));
      data[i*4+2]=Math.min(255,255*a);
      data[i*4+3]=255;
    }
    const map=new THREE.DataTexture(data,256,256);
    map.wrapS=map.wrapT=THREE.RepeatWrapping;
    map.magFilter=THREE.LinearFilter;
    map.minFilter=THREE.LinearMipmapLinearFilter;
    map.generateMipmaps=map.needsUpdate=true;
    return map;
  }

  const skyFragment = `
    uniform sampler2D field;
    uniform float time, distanceZ;
    varying vec3 ray, eye;
    float noiseAt(vec2 p) {
      vec2 f=fract(p);
      return texture2D(field,(floor(p)+f*f*(3.-2.*f)+.5)/256.).r;
    }
    float clouds(vec2 p) {
      #ifdef COMPACT
        return .66*noiseAt(p)+.34*noiseAt(p*2.11);
      #else
        return .56*noiseAt(p)+.29*noiseAt(p*2.11)+.15*noiseAt(p*4.42);
      #endif
    }
    vec3 polar(vec2 p) {
      vec3 c=mix(vec3(.98,.65,.62),vec3(.085,.32,.55),smoothstep(.035,.31,p.y));
      c=mix(c,vec3(.007,.038,.13),smoothstep(.16,.64,p.y));
      float cloud=noiseAt(p*vec2(6.,30.)+time*.018);
      c+=vec3(.32,.26,.39)*smoothstep(.38,.81,cloud)*(1.-smoothstep(.12,.47,p.y));
      vec2 star=p*64.;
      vec3 atlas=texture2D(field,(floor(star)+.5)/256.).rgb;
      float power=atlas.r;
      vec2 d=abs(fract(star)-.24-.52*atlas.gb);
      c+=vec3(.89,.97,1.)*smoothstep(.9,1.,power)*exp(-length(d)*17.)*1.7;
      // Ice crystals bend the moonlight into a 22 degree halo, two moon dogs
      // and a pillar: the Frozen Kingdom's own sky.
      vec2 m=p-vec2(.166,.337), q=m/.082;
      float r=length(q);
      // Everything here lives near the moon; the rest of the sky skips it.
      if (abs(m.x)<.46 && m.y>-.32 && m.y<.29) {
        float far=length(m), ring=(far-.232)*78.;
        c+=mix(vec3(.36,.17,.22),vec3(.14,.3,.42),smoothstep(.224,.242,far))*exp(-ring*ring)*(.6+.4*smoothstep(-.1,.2,m.y));
        vec2 dog=vec2((abs(m.x)-.236)*34.,m.y*52.);
        c+=mix(vec3(1.,.66,.62),vec3(.62,.9,1.),smoothstep(.22,.256,abs(m.x)))*exp(-dot(dog,dog))*.85;
        c+=vec3(.3,.46,.72)*exp(-abs(m.y)*120.)*exp(-abs(abs(m.x)-.29)*13.)*.55;
        c+=vec3(.36,.45,.72)*exp(-abs(m.x)*55.)*smoothstep(-.3,-.04,m.y)*(1.-step(0.,m.y))*.5;
        c+=vec3(.33,.83,1.)*.3*exp(-abs(r-1.)*2.6);
      }
      if(r<1.02) {
        float z=sqrt(max(0.,1.-r*r));
        float maria=clouds(q*2.6+clouds(q*5.));
        vec3 moon=mix(vec3(.4,.57,.86),vec3(.87,.93,1.),smoothstep(.24,.66,maria+.16*z-.14*q.x));
        float pit=texture2D(field,q*.21+.37).g;
        moon*=1.-.13*pit*smoothstep(.36,.6,clouds(q*9.));
        moon+=vec3(.25,.39,.65)*pow(1.-z,3.);
        c=mix(c,moon,1.-smoothstep(.99,1.02,r));
      }
      return c;
    }
    void main() {
      vec3 d=normalize(ray);
      vec2 p=d.xy/max(.01,-d.z);
      vec3 c;
      if (p.y>-.008) c=mix(vec3(.49,.56,.94),polar(p),smoothstep(-.008,.038,p.y));
      else {
        vec2 hit=eye.xz+d.xz*(${LAKE}-eye.y)/d.y;
        vec2 uv=(hit-vec2(0.,distanceZ))/21.;
        vec3 ice=texture2D(field,uv).rgb;
        float crack=ice.g+.36*texture2D(field,uv*2.0).g;
        #ifdef COMPACT
          float grain=ice.r;
        #else
          float grain=noiseAt(uv*6.);
        #endif
        c=mix(vec3(.027,.065,.23),vec3(.042,.42,.62),.17+ice.b*.67+.28*grain);
        c+=vec3(.19,.62,.86)*crack*.59;
        float sheen=exp(-abs(p.x-.17+(ice.b-.5)*.09)*12.);
        c+=vec3(.19,.36,.5)*sheen*(.5+ice.g);
        #ifdef COMPACT
          c+=vec3(.11,.16,.24)*exp(-abs(p.y)*9.);
        #else
          c+=vec3(.22,.32,.48)*noiseAt(hit*.085+time*.028)*exp(-abs(p.y)*9.);
        #endif
        c=mix(vec3(.49,.56,.94),c,smoothstep(.01,.22,-p.y));
      }
      gl_FragColor=vec4(c,1.);
    }`;

  // A single indexed mesh carries the palace and both moving banks. Each
  // island has one wrap coordinate so trees, crystals and lights stay rooted.
  function valley(THREE, lowMemory) {
    const random=generator(), positions=[], tags=[], colors=[], uv=[], indices=[];
    const snow=0xe7fbff, blue=0x335999, deep=0x162155, gold=0xffaf48;
    const GLASS=1, LIT=2, CRYSTAL=3, ROOF=4, FIR=5, WALL=6, BANK=7;
    let anchor=0;
    function quad(a,b,c,d,color,kind,shade,crest=color) {
      const i=positions.length/3;
      [a,b,c,d].forEach((p,k)=>{
        positions.push(...p);
        tags.push(anchor,kind);
        for (const shift of [16,8,0]) colors.push(Math.min(255,(((k>1?crest:color)>>shift)&255)*shade));
      });
      uv.push(0,0,1,0,1,1,0,1);
      indices.push(i,i+1,i+2,i,i+2,i+3);
    }
    function stack(x,y,z,n,profile,lean=0) {
      let prev;
      for (const [h,r,color,kind=0,rough=0] of profile) {
        const ring=Array.from({length:n},(_,i)=>{
          const a=(i+.5)*2*Math.PI/n;
          return [x+lean*h+r*Math.sin(a),y+h+rough*Math.cos(i*7+x),z+r*Math.cos(a)];
        });
        if (prev) for (let i=0;i<n;i++) {
          const j=(i+1)%n;
          const light=.78+.24*Math.sin((i+1)*2*Math.PI/n+.55);
          quad(prev[i],prev[j],ring[j],ring[i],color,kind,kind===LIT?1:light);
        }
        prev=ring;
      }
    }
    function turret(x,z,h,r) {
      // The stepped cornice catches moonlight. The roof flares at the
      // eaves, then tapers to a needle above a narrow lantern gallery.
      const base=h*.64;
      stack(x,LAKE,z,lowMemory?7:9,[
        [0,r*1.26],[base*.54,r,deep,WALL],[base*.57,r*1.12,blue],
        [base*.6,r,snow],[base*.91,r*.89,0x486697,GLASS],
        [base*.93,r*1.04,blue],[base*.96,r*1.11,snow],
        [base,r*1.1,deep],[base+.38,r*1.35,snow],
        [h*.77,r*.67,0x245178,ROOF],[h*.9,r*.28,0x297598,ROOF],
        [h*.91,r*.37,snow],[h*.946,r*.27,gold,LIT],
        [h,.06,0xb4f4ff],[h+.62,.01,snow],
      ]);
    }
    // Recess the lower keep into shadow behind the approach gates.
    stack(0,LAKE,-88,16,[[0,19],[6,17,deep],[6.35,17.3,blue],
      [6.8,17.5,0x789ec8],[8,15,deep],[8.35,15.4,blue],[9,14,0xa6daee]]);
    turret(0,-88,38,4.15);
    for (const side of [-1,1]) {
      for (let i=0;i<3;i++) {
        const left=side*(3+i*4), right=left+side*4, y=LAKE+14-i*1.48;
        quad([left,y-4,-81],[right,y-5.48,-81],[right,y-1.48,-81],[left,y,-81],deep,WALL,1);
        quad([left,y,-81],[right,y-1.48,-81],[right,y-1.11,-81],[left,y+.37,-81],snow,0,1);
      }
      turret(side*6.6,-85,27+side,2.65);
      turret(side*13,-88,18-side,2.15);
      turret(side*3.7,-78,20,1.82);
      // Flying buttresses and narrow pinnacles silhouette against the valley.
      for (const [x,h,r] of [[9.6,21,1.1],[16.3,14,.98],[3.35,30,.85]]) {
        stack(side*x,LAKE,-83,5,[[6,r*1.24],[h*.74,r,0x38558a,GLASS],
          [h*.76,r*1.3,snow],[h,.025,0x4589b6,ROOF]]);
      }
    }
    // Kinds below zero are shaded by vertex colour alone and skip the mirror.
    const ICE=-1, FALLS=-2;
    // The keep's great window: the palace's focal point, clear above the gate.
    const hub=LAKE+17.4, spoke=(r,a,z)=>[r*Math.cos(a),hub+r*Math.sin(a),z];
    for (let k=0;k<8;k++) {
      const a=k*Math.PI/4, b=a+Math.PI/4;
      quad(spoke(0,a,-83.66),spoke(1.75,a,-83.66),spoke(1.75,b,-83.66),spoke(0,b,-83.66),0x0b1434,ICE,1);
      quad(spoke(.28,a+.09,-83.63),spoke(1.2,a+.07,-83.63),spoke(1.2,b-.07,-83.63),spoke(.28,b-.09,-83.63),
        k%2?0x8fe4ff:0xffc96a,ICE,1,k%2?0xd8f7ff:0xffe9b0);
      quad(spoke(1.38,a,-83.60),spoke(1.62,a,-83.60),spoke(1.62,b,-83.60),spoke(1.38,b,-83.60),0xc4e4ff,ICE,1);
    }
    // A glacier front closes the valley behind the palace, a depth layer
    // between the islands and the peaks, with two frozen waterfalls.
    // Its own stream, so the islands keep the scenery they had before.
    const carve=generator();
    for (const side of [-1,1]) {
      let near=21.5, front=-78.5, high=LAKE+8;
      const step=lowMemory?6.4:2.7, slats=lowMemory?2:3, falls=side<0?25.4:28.2;
      while (near<50) {
        const pouring=near<=falls&&near+step>falls;
        const far=near+step*(.75+.5*carve());
        const next=-79+carve()*3.2;
        const top=LAKE+8+carve()*4.5+9*Math.exp(-((far-28)**2)/34);
        // Narrow facets, alternately proud and recessed, read as crevasses.
        const rib=(t)=>({x:side*(near+(far-near)*t), h:high+(top-high)*t,
          z:front+(next-front)*t+(t>0&&t<1?(Math.round(t*slats)%2?.75:-.35):0)});
        for (let i=0;i<slats;i++) {
          const a=rib(i/slats), b=rib((i+1)/slats);
          const light=(i%2?.8:1.08)*(.9+.2*carve())*(side<0?1.04:.94);
          quad([a.x,LAKE,a.z],[b.x,LAKE,b.z],[b.x,b.h,b.z-1.3],[a.x,a.h,a.z-1.3],
            0x8a9fee,ICE,light,carve()<.3?0xa8dcf8:0x4f86cc);
          quad([a.x,a.h-.7,a.z-1.2],[b.x,b.h-.45,b.z-1.2],[b.x,b.h,b.z-1.3],[a.x,a.h,a.z-1.3],0xcdeaff,ICE,light);
          quad([a.x,a.h,a.z-1.3],[b.x,b.h,b.z-1.3],[b.x,b.h+.7,b.z-4.2],[a.x,a.h+.7,a.z-4.2],snow,ICE,1);
        }
        if (pouring) {
          const lip=Math.min(high,top)+.3, strips=lowMemory?4:8, rows=lowMemory?3:4;
          const at=(i,j)=>{
            const u=i/strips, v=j/rows;
            return [side*(near-.3+(far-near+.6)*u+(u-.5)*1.8*(1-v)*(1-v)), LAKE+(lip-LAKE)*v,
              front+(next-front)*u+2.3-1.4*v*v-2*v*(1-v)*.2+(i%2?.3:0)];
          };
          for (let i=0;i<strips;i++) for (let j=0;j<rows;j++)
            quad(at(i,j),at(i+1,j),at(i+1,j+1),at(i,j+1),j?(i%2?0xf2fcff:0x86cdf4):0x9aaef2,
              FALLS,1,i%2?0xe6f8ff:0x74c0ee);
          stack(side*(near+far)/2,LAKE,front+2,lowMemory?6:9,
            [[0,3.2],[.9,2.4,0x94ddfa,BANK,.3],[1.8,.9,snow,BANK,.2],[2.3,.01,snow,BANK]]);
        }
        near=far; front=next; high=top;
      }
    }
    function fir(x,y,z,h) {
      const profile=[[0,.22],[h*.21,.21,deep]];
      for (let i=0;i<3;i++) {
        const base=(.16+i*.245)*h, r=h*(.228-i*.044);
        profile.push([base,r,deep,0,.29],[base+.08*h,r*.89,0x095166,0,.26],
          [base+.365*h,.018,snow,FIR]);
      }
      stack(x,y,z,lowMemory?4:6,profile);
    }
    for (let i=0;i<16;i++) {
      anchor=-i*LOOP/16-8;
      const side=i%2?1:-1, x=side*14, z=anchor, y=LAKE+2.3;
      const shelf=6.4+.56*Math.sin(i*2.4);
      stack(x,LAKE-.5,z,lowMemory?11:14,[[0,shelf+.5],[1.3,shelf-.3,0x194585,BANK,.47],
        [1.95,shelf,0x409dc8,BANK,.35],[2.25,shelf+.24,0x94ddfa,BANK,.32],
        [2.69,shelf-.12,snow,BANK,.29],[3.24,shelf*.63,snow,BANK,.24],[3.4,.01,snow,BANK]]);
      for(let j=-3;j<=3;j++) {
        const a=j*.23, tip=y-.85;
        const cx=x-side*(shelf+.23)*Math.cos(a), cz=z+shelf*Math.sin(a);
        quad([cx,tip+.32,cz-.19],[cx,tip+.32,cz+.19],
          [cx,tip-.45-random()*1.24,cz],[cx,tip-.17,cz-.1],0xb0efff,CRYSTAL,.89);
      }
      for(let j=0;j<3;j++) {
        fir(x+side*(j*1.86-3.1),y,z-2.8+random()*2.8,4.2+random()*5.7);
      }
      for(let j=0;j<(lowMemory?4:7);j++) {
        const h=2.2+random()*5.2, r=.49+random()*.62;
        stack(x+side*(j*.97-3.4),y,z+1+random()*2,6,[
          [0,r],[h*.72,r, j%3?0x239ccf:0x8566cb,CRYSTAL],
          [h,.012,0xc4fbff,CRYSTAL]],(j-2)*.087);
      }
      stack(x-side*4.9,y,z+2,6,[[0,.41],[.4,.28,blue],[2.2,.095,deep],
        [2.36,.38,gold],[3.16,.31,0xffc455,LIT],[3.24,.48,deep],[3.71,.01,snow]]);
    }
    const geo=new THREE.BufferGeometry();
    geo.setAttribute("position",new THREE.Float32BufferAttribute(positions,3));
    geo.setAttribute("tag",new THREE.Float32BufferAttribute(tags,2));
    geo.setAttribute("tint",new THREE.Uint8BufferAttribute(colors,3,true));
    geo.setAttribute("uv",new THREE.Float32BufferAttribute(uv,2));
    geo.setIndex(indices);
    return geo;
  }

  function scenery(THREE,group,lowMemory,uniforms) {
    const sky=new THREE.Mesh(new THREE.SphereGeometry(135,20,12),new THREE.ShaderMaterial({
      uniforms,side:THREE.BackSide,depthWrite:false,
      defines:lowMemory?{COMPACT:1}:{},
      vertexShader:`
        varying vec3 ray, eye;
        void main() {
          eye=(cameraPosition-modelMatrix[3].xyz)*mat3(modelMatrix);
          ray=position-eye;
          gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
          gl_Position.z=gl_Position.w;
        }`,
      fragmentShader:skyFragment,
    }));
    sky.renderOrder=2;
    group.add(sky);
    const geo=valley(THREE,lowMemory);
    for (const mirror of lowMemory?[false]:[false,true]) {
      const mesh=new THREE.Mesh(geo,new THREE.ShaderMaterial({
        uniforms, side:THREE.DoubleSide, defines:mirror?{MIRROR:1}:{},
        transparent:mirror, depthWrite:!mirror,
        vertexShader:`
          uniform float distanceZ, time;
          attribute vec2 tag;
          attribute vec3 tint;
          varying vec2 st, label;
          varying vec3 base, point;
          void main() {
            base=tint;
            label=tag;
            st=uv;
            point=position;
            if (tag.x!=0.) {
              float z=mod(tag.x+distanceZ+112.,${LOOP}.0)-112.;
              point.z=z+position.z-tag.x;
              point.y=${LAKE}+(position.y- (${LAKE}))*smoothstep(-110.,-79.,z);
            }
            // Slow glints slide down the frozen falls, worked out per vertex.
            if (tag.y<-1.5) base+=.28*smoothstep(.75,1.,sin(position.y*1.7+time*1.1+position.x*2.3));
            #ifdef MIRROR
              point.y=2.*${LAKE}-point.y;
            #endif
            gl_Position=projectionMatrix*modelViewMatrix*vec4(point,1.);
            #ifdef MIRROR
              // The far glacier's reflection is all cost and no picture.
              if (tag.y<-.5) gl_Position=vec4(2.,2.,2.,1.);
            #endif
          }`,
        fragmentShader:`
          varying vec2 st,label;
          varying vec3 base,point;
          uniform sampler2D field;
          uniform float distanceZ;
          void main() {
            vec3 c=base;
            float u=abs(st.x-.5);
            if (label.y>6.5) {
              vec2 q=point.xz-vec2(sign(point.x)*9.1,label.x+2.+distanceZ);
              q.y=mod(q.y+84.,168.)-84.;
              float shadow=texture2D(field,(point.xz-vec2(0.,distanceZ))*.12).b;
              c*=vec3(.62,.81,1.)*(.7+.28*shadow);
              c+=vec3(.69,.33,.052)*exp(-length(q)*.68);
            } else if (label.y>5.5) {
              float x=abs(fract(st.x*3.)-.5);
              float windowY=fract(st.y*2.);
              float pane=step(x,.23)*step(windowY,.88-.91*x)*step(.17,windowY);
              pane*=.56*smoothstep(4.,11.,abs(point.x));
              c*=.75+.38*windowY;
              c+=vec3(.06,.15,.24)*smoothstep(.37,.5,u);
              c=mix(c,vec3(1.,.72,.31),pane);
            } else if (label.y>4.5) {
              float lobe=sin(st.x*9.425)*.11;
              c*=.64+.48*st.y;
              c=mix(vec3(.023,.21,.31),c,smoothstep(.11,.15,st.y+lobe));
              c+=vec3(.08,.19,.26)*exp(-abs(st.y+lobe-.18)*16.);
            } else if (label.y>3.5) {
              c+=vec3(.12,.32,.43)*smoothstep(.37,.49,u);
              c=mix(c,vec3(.85,.95,1.),smoothstep(.86,.94,st.y+.035*sin(st.x*11.)));
              c*=.84+.16*st.y;
            } else if (label.y>2.5) {
              float edge=smoothstep(.39,.5,u);
              vec2 vein=vec2(st.x*.23+label.x,st.y*.65);
              float seam=texture2D(field,vein).g;
              float rim=pow(clamp(1.-abs(dot(normalize(cameraPosition-point),
                normalize(cross(dFdx(point),dFdy(point))))),0.,1.),3.);
              c*=.46+st.y*.58;
              c+=vec3(.35,.78,1.)*(.39*seam+.62*rim);
              c+=vec3(.36,.75,.91)*edge+vec3(.05,.10,.17)*sin(st.y*6.+st.x*2.);
              c+=vec3(.62,.94,1.)*exp(-abs(st.y-.87+st.x*.26)*18.)*.54;
            } else if (label.y>1.5) {
              c+=vec3(.19,.052,.08);
            } else if (label.y>.5) {
              float arch=step(u,.21)*step(st.y,.87-.83*u)*step(.23,st.y);
              c*=.65+.4*st.y;
              float mullion=smoothstep(.008,.035,u)*smoothstep(.01,.04,abs(st.y-.53));
              c=mix(c,vec3(1.,.74,.31),arch*(.3+.7*mullion));
              c+=vec3(.22,.12,.042)*exp(-u*6.);
              c+=vec3(.12,.29,.55)*smoothstep(.43,.5,u);
            }
            if (label.x!=0.) c=mix(c,vec3(.41,.49,.88),.86*smoothstep(12.,100.,-point.z));
            #ifdef MIRROR
              vec2 uv=(point.xz-vec2(0.,distanceZ))*.13;
              float ice=texture2D(field,uv).b;
              gl_FragColor=vec4(c*vec3(.59,.79,1.),(.32-.21*ice)*exp((point.y- (${LAKE}))*.12));
            #else
              gl_FragColor=vec4(c,1.);
            #endif
          }`,
      }));
      mesh.frustumCulled=false;
      group.add(mesh);
    }
    // A soft lens glow on each lantern, using the same wrap as its bank.
    const lamps=new THREE.BufferGeometry(), lights=[];
    for (let i=0;i<16;i++) lights.push((i%2?1:-1)*9.1,LAKE+5.06,-i*LOOP/16-8);
    lamps.setAttribute("position",new THREE.Float32BufferAttribute(lights,3));
    const halos=new THREE.Points(lamps,new THREE.ShaderMaterial({
      uniforms, transparent:true, blending:THREE.AdditiveBlending, depthWrite:false,
      vertexShader:`
        uniform float distanceZ;
        varying float strength;
        void main() {
          float z=mod(position.z+distanceZ+112.,${LOOP}.0)-112.;
          vec4 view=modelViewMatrix*vec4(position.xy,z+2.65,1.);
          gl_Position=projectionMatrix*view;
          gl_PointSize=clamp(2650./max(1.,-view.z),2.,150.);
          strength=smoothstep(-83.,-47.,z);
        }`,
      fragmentShader:`
        varying float strength;
        void main() {
          float dist=length(gl_PointCoord-.5);
          gl_FragColor=vec4(1.,.49,.12,strength*exp(-dist*7.)*(1.-smoothstep(.34,.5,dist)));
        }`,
    }));
    halos.frustumCulled=false;
    group.add(halos);
  }

  function make(THREE, { lowMemory }) {
    const group = new THREE.Group();
    const random = generator();

    // Survey points along the crest (x, height). Leave a saddle behind
    // the track and a shallower slope under the moon on the right.
    const profile = [
      [-160, 20], [-115, 40], [-95, 22], [-74, 34], [-65, 19],
      [-49, 28], [-38, 21], [-29, 31], [-25, 28], [-17, 38],
      [-14, 32], [-11, 31], [-7, 21], [-2, 14], [3, 16],
      [8, 12], [16, 14], [22, 19], [24, 17], [32, 29],
      [39, 24], [44, 29], [58, 17], [71, 32], [86, 21],
      [98, 37], [112, 28], [160, 23],
    ];
    const ridge = [];
    function split(a, b) {
      const width = b[0] - a[0];
      if (width <= 1.25) {
        ridge.push(a);
        return;
      }
      const mid = [
        (a[0] + b[0]) / 2,
        (a[1] + b[1]) / 2 + (random() - .5) * Math.min(5, width * .65),
        (a[2] + b[2]) / 2 + (random() - .5) * Math.min(8, width),
      ];
      split(a, mid);
      split(mid, b);
    }
    const peaks = profile.map(([x, y]) => [x, y, -106 + random() * 9]);
    for (let i = 1; i < peaks.length; i++) split(peaks[i - 1], peaks[i]);
    ridge.push(peaks[peaks.length - 1]);

    // Carry folds downhill towards the cloud deck. Bake the sun-facing
    // snow, shaded rock and valley haze into one static vertex buffer.
    const positions = [], colors = [], surface = [];
    const normal = new THREE.Vector3(), edge = new THREE.Vector3();
    const light = new THREE.Vector3(.75, .58, .32).normalize();
    const rock = new THREE.Color(0x0b264b), ice = new THREE.Color(0x4984bc);
    const powder = new THREE.Color(0xcaf7ff), mist = new THREE.Color(0x769abf);
    const tint = new THREE.Color(), shade = new THREE.Color();
    // A second, paler range behind the first gives the valley real distance.
    for (let i = 1; i < ridge.length; i += lowMemory ? 6 : 3) {
      const at = ridge[i], was = ridge[Math.max(0, i - (lowMemory ? 6 : 3))];
      const crest = (p) => p[1] * .72 + 9 + 4 * Math.sin(p[0] * .093) + 2.4 * Math.sin(p[0] * .31);
      const quadrant = [[was[0] * 1.08 + 7, crest(was), -116], [at[0] * 1.08 + 7, crest(at), -116],
        [at[0] * 1.08 + 7, 9, -116], [was[0] * 1.08 + 7, 9, -116]];
      for (const k of [0, 3, 1, 1, 3, 2]) {
        const [x, y, z] = quadrant[k], high = THREE.MathUtils.smoothstep(y, 3, 32);
        positions.push(x, y, z);
        colors.push(.45 - .12 * high, .52 - .14 * high, .88 - .1 * high, THREE.MathUtils.smoothstep(y, 9, 15));
        surface.push(0, 0);
      }
    }
    function facet(a, b, c) {
      normal.subVectors(b, a).cross(edge.subVectors(c, a)).normalize();
      const sun = Math.max(0, normal.dot(light));
      const snow = THREE.MathUtils.smoothstep(normal.y, .04, .54);
      tint.copy(rock).lerp(ice, .08 + .39 * snow + .27 * sun)
        .lerp(powder, sun * (.16 + .84 * snow));
      for (const v of [a, b, c]) {
        positions.push(v.x, v.y, v.z);
        const fog = 1 - THREE.MathUtils.smoothstep(v.y, 4, 31);
        shade.copy(tint).lerp(mist, .08 + .86 * fog);
        colors.push(shade.r, shade.g, shade.b, THREE.MathUtils.smoothstep(v.y, 0, 7));
        // x: how readily snow settles; y: how much the mist leaves to see.
        surface.push(snow, 1 - fog * .85);
      }
    }
    const rows = lowMemory ? 4 : 8; // the far range and the shader carry the detail
    let previous;
    for (let j = 0; j <= rows; j++) {
      const t = j / rows, row = [];
      for (let i = 0; i < ridge.length; i++) {
        if (lowMemory && i % 2 && i !== ridge.length - 1) continue;
        const [x, y, z] = ridge[i];
        const fold = Math.sin(x * .53) * 2 + Math.sin(x * 1.7);
        const shoulder = Math.tanh((x + 17) * .22) - Math.tanh((x + 4) * .18);
        const drift = 8 * shoulder - 6 + 3 * Math.sin(x * .27);
        const scatter = Math.sin(t * Math.PI);
        row.push(new THREE.Vector3(
          x * (1 + .18 * t) + drift * t + (random() - .5) * .62 * scatter,
          y * (1 - t) + (random() - .5) * scatter * 2.8,
          z + 24 * t + scatter * (fold + (random() - .5) * 3),
        ));
      }
      if (previous) {
        for (let i = 1; i < row.length; i++) {
          facet(previous[i - 1], row[i - 1], previous[i]);
          facet(previous[i], row[i - 1], row[i]);
        }
      }
      previous = row;
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
    geo.setAttribute("color", new THREE.Float32BufferAttribute(colors, 4));
    geo.setAttribute("surface", new THREE.Float32BufferAttribute(surface, 2));
    const field = { value: frostField(THREE) };
    const mountains = new THREE.Mesh(geo, new THREE.ShaderMaterial({
      // Opaque, and drawn before the sky, so the sky shader skips these pixels.
      uniforms: { field }, side: THREE.DoubleSide,
      vertexShader: `
        attribute vec4 color;
        attribute vec2 surface;
        varying vec4 tint;
        varying vec2 lie;
        varying vec3 at;
        void main() {
          tint = color;
          lie = surface;
          at = position;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.);
        }`,
      fragmentShader: `
        uniform sampler2D field;
        varying vec4 tint;
        varying vec2 lie;
        varying vec3 at;
        void main() {
          // Gullies run downhill; broken patches of rock show between them.
          float gully = texture2D(field, vec2(at.x * .0135 + at.y * .0042, at.y * .0021)).r;
          float blot = fract(gully * 5.3 + at.x * .019);
          blot = abs(blot * 2. - 1.);
          float bare = smoothstep(.5, .6, gully * .55 + blot * .45 + (.5 - lie.x) * .26) * lie.y;
          vec3 c = mix(tint.rgb, tint.rgb * vec3(.34, .36, .62) + vec3(.015, .015, .06), bare * .88);
          c += vec3(.09, .11, .17) * smoothstep(.56, .8, blot) * (1. - bare) * lie.y;
          gl_FragColor = vec4(mix(vec3(.49, .56, .94), c, tint.a), 1.);
        }`,
    }));
    mountains.renderOrder = 1; // after the islands, before the sky: no hidden shading
    group.add(mountains);

    // Wrap a volume of snow with a soft boundary on each axis. Keep the
    // flakes sparse over the ship and incoming gates, even while banking.
    const flakes = new THREE.BufferGeometry(), points = [];
    for (let i = 0; i < (lowMemory ? 440 : 1100); i++)
      points.push(random() * 32, random() * 26, random() * 42);
    flakes.setAttribute("position", new THREE.Float32BufferAttribute(points, 3));
    const uniforms = { time: { value: 0 }, travel: { value: 0 } };
    const snow = new THREE.Points(flakes, new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, uniforms,
      vertexShader: `
        uniform float time, travel;
        varying float opacity;
        void main() {
          float size = fract(position.x * 7.33);
          float sway = sin(time * .8 + position.z);
          vec3 p = mod(position + vec3(.52*time + .46*sway,
            -time*(.72 + size*.62), travel), vec3(32.,26.,42.));
          p -= vec3(16., 10., 42.);
          vec4 view = modelViewMatrix * vec4(p, 1.);
          gl_Position = projectionMatrix * view;
          gl_PointSize = clamp((28. + 58.*size) / -view.z, 1., 9.);
          vec2 screen = view.xy / -view.z;
          float clear = smoothstep(.10, .24, length(screen * vec2(1.45,1.)));
          float fade = smoothstep(0., 7., 42. + p.z) * smoothstep(0., 5., -p.z);
          fade *= 1. - smoothstep(14.,16.,abs(p.x));
          fade *= 1. - smoothstep(11.,13.,abs(p.y - 3.));
          opacity = (.36 + .49*size) * fade * clear;
        }`,
      fragmentShader: `
        varying float opacity;
        void main() {
          float r = length(gl_PointCoord - .5);
          gl_FragColor = vec4(.88,.97,1.,opacity * (1.-smoothstep(.08,.5,r)));
        }`,
    }));
    snow.frustumCulled = false;
    snow.renderOrder = 0.5;
    group.add(snow);
    const distanceZ = { value: 0 };
    scenery(THREE, group, lowMemory, { time: uniforms.time, distanceZ, field });
    return {
      group,
      update(dt, dz, calm) {
        distanceZ.value = (distanceZ.value + dz) % LOOP;
        snow.visible = !calm;
        if (calm) return;
        uniforms.time.value += dt;
        uniforms.travel.value = (uniforms.travel.value + dz) % 42;
      },
    };
  }

  if (typeof module !== "undefined" && module.exports) module.exports = { make, railIce };
  else root.NeonFrost = { make, railIce };
})(typeof window !== "undefined" ? window : globalThis);
