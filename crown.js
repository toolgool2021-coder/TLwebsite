"use strict";

// Model coordinates: Y is up, Z points towards the camera, the band has radius 1.
(() => {
  const TAU = 2 * Math.PI;
  const { sin, cos, PI } = Math;
  const point = (angle, y, r) => [sin(angle) * r, y, cos(angle) * r];
  const sub = (a,b) => a.map((x,i) => x - b[i]);
  const add = (a,b) => a.map((x,i) => x + b[i]);
  const scale = (a,k) => a.map(x => k*x);
  const unit = a => scale(a, 1/(Math.hypot(...a) || 1));
  const cross = ([a,b,c], [x,y,z]) => [b*z-c*y, c*x-a*z, a*y-b*x];

  // A swept cross section gives each strip a rounded bevel and a sharp central ridge.
  // Share normals along the sweep, keep them split across the facets.
  function buildCrown(heights) {
    const data = [], indices = [];
    function sweep(steps, section, group, material = 0) {
      const rows = Array.from({length:steps+1}, (_,i) => section(i/steps));
      for (let j = 0; j < rows[0].length; j++) {
        const next = (j+1) % rows[0].length;
        const vertices = rows.map((row,i) => [j,next].map(k => {
          const along = sub(rows[Math.min(i+1,steps)][k],rows[Math.max(0,i-1)][k]);
          const across = sub(row[next],row[j]);
          const n = unit(cross(along,across));
          return [...row[k], ...n, group, material];
        }));
        const base = data.length/8;
        for (const [a,b] of vertices) data.push(...a,...b);
        for (let i=0; i<steps; i++) {
          const a = base+i*2;
          indices.push(a,a+1,a+2,a+1,a+3,a+2);
        }
      }
    }

    function ring(profile, group = 0, material = 0) {
      sweep(96, t => profile.map(([r,y]) => point(t*TAU, y, r)), group, material);
    }

    // Undercut lip, mirrored outer wall, luminous filament and inner lining.
    ring([[.907,-.59],[.92,-.615],[.97,-.625],[.992,-.615],[1.006,-.587],
      [1.007,-.563],[.99,-.547],[1.012,-.443],[1.03,-.421],[1.031,-.393],
      [1.016,-.38],[.958,-.38],[.937,-.403],[.906,-.56]]);
    ring([[.991,-.547],[1.003,-.557],[1.004,-.546],[.992,-.539]],0,1);
    ring([[.913,-.648],[.945,-.658],[.973,-.65],[.978,-.638],[.951,-.627],[.915,-.639]],-1);
    ring([[.922,-.652],[.968,-.652],[.971,-.649],[.974,-.644]],-1,1);

    const count = heights.length;
    const step = TAU/count;
    const profile = [[-1,0],[-.97,.35],[-.86,.5],[-.21,.97],[0,1],
      [.74,.53],[.96,.3],[1,0],[.9,-.4],[0,-.75],[-.94,-.34]];

    function blade(center, width, thickness, group, material = 0, steps = 21) {
      sweep(steps, t => {
        const p = center(t);
        const dir = unit(sub(center(Math.min(t+.001,1)),center(Math.max(t-.001,0))));
        const side = unit(cross(dir,[p[0],0,p[2]]));
        const out = cross(side,dir);
        return profile.map(([x,z]) => add(p,add(scale(side,x*width(t)),scale(out,z*thickness(t)))));
      }, group, material);
    }

    for (let i=0; i<count; i++) {
      const a = i * step;
      const group = i+1;
      const height = heights[i];
      const rise = height+.415;
      // Two crossing arches meet at a lance. Flare the tips away from the head.
      for (const side of [-1,1]) {
        const path = t => point(a + side*step*.89*(1-t)**2.1, -.465+(rise+.05)*t,
          .952+.128*t+.216*t**4+side*.021*sin(PI*t));
        blade(path, t => .0008+.086*(1-t)**.83+.02*sin(t*PI*2),
          t => .004+.044*(1-t)**.83, group);
        const brace = t => point(a + side*step*(.05+.44*t),
          -.442+.34*t+.045*sin(PI*t), .978+.035*t);
        blade(brace, t=>.042-.018*t, t=>.025-.013*t,group,0,8);
      }
      // The split in each point contains a faceted, light-emitting jewel.
      const jewel = t => point(a, -.285 + rise*.862*t, 1.045+.223*t**4);
      const cut = t => .002+Math.max(0,Math.min(t*2.7,(1-t)*1.58));
      blade(jewel, t=>.080*cut(t), t=>.063*cut(t), group, 2, 12);
      blade(t=>point(a,-.20+rise*.699*t,1.049+.14*t**3+.063*cut(t)),
        t=>.006*cut(t),t=>.011*cut(t),group,1,8);
    }
    return { vertices:new Float32Array(data), indices:new Uint16Array(indices) };
  }

  const vertex = `
    attribute vec3 position, normal;
    attribute float group, material;
    uniform vec3 rotation;
    uniform float spread, lift, zoom, aspect, angleStep;
    varying vec3 p, n;
    varying float kind;

    mat2 turn(float a) {
      float c=cos(a), s=sin(a);
      return mat2(c,s,-s,c);
    }
    vec3 orient(vec3 v) {
      v.zx = turn(rotation.x)*v.zx;
      v.zy = turn(rotation.y)*v.zy;
      v.xy = turn(rotation.z)*v.xy;
      return v;
    }
    void main(){
      vec3 v=position;
      if(group>0.){
        float a=(group-1.)*angleStep;
        v.xz += vec2(sin(a),cos(a)) * spread * .265;
        v.y += spread*(.23+.17*sin(group*7.));
      } else {
        v.y -= spread*(group<0. ? .35 : .135);
      }
      v.y=v.y*.82-.04;
      p=orient(v);
      n=orient(normal*vec3(1.,1.22,1.));
      kind=material;
      float w=1.-p.z/6.;
      gl_Position=vec4(p.x*zoom,(p.y*zoom+lift)*aspect,-p.z*.3,w);
    }`;

  const fragment = `
    precision highp float;
    varying vec3 p, n;
    varying float kind;
    uniform vec3 fire;
    uniform float gold, ice, time, flash;
    uniform vec2 light;
    float band(float v,float width) {
      float x = v / width;
      return 1./(1.+x*x);
    }

    // Analytic studio reflections. Dark flags separate the long strip lights.
    vec3 studio(vec3 r) {
      float x=r.x, y=r.y, z=r.z;
      float s=x*.84+y*.36+z*.33 + .16*sin(time*.77);
      vec3 c=vec3(.012,.014,.019) + vec3(.034,.034,.046)*max(y,0.);
      vec3 white=mix(vec3(1.,.95,.93),vec3(1.,.72,.31),gold);
      float key=band(s-.16,.065)*.79+band(s-.26,.009)*1.85;
      key += band(s+.72,.032)*.87 + band(s+.60,.019)*.55;
      c += white*key*smoothstep(-.52,.15,y);
      c += white*(.28*band(y-.66,.102)+1.08*band(y-.82,.028))*smoothstep(-.45,.2,z);
      c += fire*(.80*band(y+.45+.28*x,.063)+.24*band(y+.84,.076));
      c += (fire+.17)*band(y+.28*x+.50,.012)*1.78;
      c += (fire+.31)*band(z+.86+y*.064,.012)*1.35;
      c += white*band(z-.18,.025)*.65;
      c += fire*band(z+.32,.056)*.69;
      float sweep=dot(r,normalize(vec3(light.x+.57*sin(time*1.24),.4+light.y,.5)));
      c += white*pow(max(0.,sweep),26.)*.91;
      return c;
    }

    void main(){
      vec3 view=normalize(vec3(0.,0.,6.)-p);
      float ripple=sin(p.x*13.+p.z*8.5)*sin(7.*p.y+1.6*p.z);
      vec3 N=normalize(n+.018*ripple);
      if(dot(N,view)<0.) N=-N;
      vec3 R=reflect(-view,N);
      float rim=pow(1.-max(0.,dot(N,view)),3.);
      vec3 metal=studio(R);
      float sweep=band(p.x+.38*p.y-.65*sin(time*1.45),.09);
      vec3 edge=fire+vec3(.26,.15,.12);
      metal += rim*rim*(edge*1.4+vec3(.61)*max(0.,N.y));
      metal *= .91+.19*abs(N.y)+.17*sin(p.y*4.+p.x*2.);
      metal *= .35+.65*smoothstep(-.84,.34,p.z);
      metal *= 1.-.42*band(p.y+.343,.055);
      metal += fire*max(0.,-N.y)*.045;
      metal += (gold*.16+ice*.087)*fire;
      if(kind>1.5) {
        // Simulate the second reflection inside the crystal.
        vec3 ref=reflect(-view, normalize(N+vec3(.46,-.27,.18)));
        metal = metal*.46 + fire*(.055+pow(abs(R.y),4.)*.49+studio(ref).r*.66);
      } else if(kind>.5) {
        metal=fire*(.28+.84*rim+.46*abs(sin(4.*p.x+time)))+vec3(.77,.44,.34)*(sweep+flash);
      }
      metal += flash*(edge*.67 + sweep*.9);
      metal += sweep*metal*.56;
      float grain=fract(sin(dot(floor(p*650.),vec3(12.9898,78.233,24.65)))*43758.545);
      metal += (grain-.5)*.038;
      gl_FragColor=vec4(metal,1.);
    }`;

  // Fourfold symmetry lets the low-power turntable loop every quarter turn.
  const heights = [.97,.605,.97,.605,.97,.605,.97,.605];
  function makeRenderer(canvas) {
    const gl=canvas.getContext("webgl", {alpha:true, antialias:true, depth:true, powerPreference:"low-power"});
    if (!gl) return null;
    const program=gl.createProgram();
    function shader(type,source) {
      const s=gl.createShader(type);
      gl.shaderSource(s,source);
      gl.compileShader(s);
      if (!gl.getShaderParameter(s,gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s));
      gl.attachShader(program,s);
      gl.deleteShader(s);
    }
    shader(gl.VERTEX_SHADER,vertex);
    shader(gl.FRAGMENT_SHADER,fragment);
    gl.linkProgram(program);
    if (!gl.getProgramParameter(program,gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(program));
    gl.useProgram(program);
    const mesh=buildCrown(heights);
    const buffer=gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER,buffer);
    gl.bufferData(gl.ARRAY_BUFFER,mesh.vertices,gl.STATIC_DRAW);
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,gl.createBuffer());
    gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,mesh.indices,gl.STATIC_DRAW);
    function attribute(name,size,offset) {
      const id=gl.getAttribLocation(program,name);
      gl.enableVertexAttribArray(id);
      gl.vertexAttribPointer(id,size,gl.FLOAT,false,32,offset*4);
    }
    attribute("position",3,0);
    attribute("normal",3,3);
    attribute("group",1,6);
    attribute("material",1,7);
    const u={};
    for (const name of ["time","rotation","fire","light","gold","ice","spread","lift","zoom","flash","aspect"]) {
      u[name]=gl.getUniformLocation(program,name);
    }
    gl.uniform1f(gl.getUniformLocation(program,"angleStep"),TAU/heights.length);
    gl.enable(gl.DEPTH_TEST);
    return frame => {
      gl.viewport(0,0,canvas.width,canvas.height);
      gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);
      gl.uniform1f(u.aspect,canvas.width/canvas.height);
      gl.uniform3fv(u.rotation,frame.rotation);
      gl.uniform3fv(u.fire,frame.fire);
      gl.uniform2fv(u.light,frame.light);
      for (const name of ["time","gold","ice","spread","lift","zoom","flash"]) gl.uniform1f(u[name],frame[name]);
      gl.drawElements(gl.TRIANGLES,mesh.indices.length,gl.UNSIGNED_SHORT,0);
    };
  }

  window.createCrown = makeRenderer;
  window.createCrown.heights = heights;
})();
