// Fragment shaders of the office's frame, in the order they run (pipeline.js).
const common = /* glsl */ `
  precision highp float;
  precision highp int;
  varying vec2 vUv;
  uniform vec2 nearFar;
  float linearDepth(float d) { return nearFar.x * nearFar.y / (nearFar.y - d * (nearFar.y - nearFar.x)); }
  float luma(vec3 c) { return dot(c, vec3(0.2126, 0.7152, 0.0722)); }
  float gradientNoise(vec2 p, float frame) {
    p += 5.588238 * frame;
    return fract(52.9829189 * fract(dot(p, vec2(0.06711056, 0.00583715))));
  }
`

// Where every pixel was a frame ago, from its depth and the two cameras.
export const cameraVelocity = /* glsl */ `
  ${common}
  uniform sampler2D tDepth;
  uniform vec2 jitter; // in uv
  uniform mat4 toWorld, previous;
  void main() {
    float d = textureLod(tDepth, vUv, 0.0).r;
    vec2 uv = vUv - jitter;
    vec4 world = toWorld * vec4(vec3(uv, d) * 2.0 - 1.0, 1.0);
    vec4 before = previous * vec4(world.xyz / world.w, 1.0);
    gl_FragColor = vec4(uv - (before.xy / before.w * 0.5 + 0.5), 0.0, 1.0);
  }`

// Things that move on their own (the cockatiel, the fan) overwrite it.
export const moverVertex = /* glsl */ `
  uniform mat4 current, previous, before;
  varying vec4 vNow, vThen;
  #include <skinning_pars_vertex>
  #ifdef USE_SKINNING
    uniform sampler2D bonesBefore;
    // Bones place a vertex straight in the world; last frame's are kept in a second texture.
    vec4 skinned(sampler2D bones) {
      vec4 bound = bindMatrix * vec4(position, 1.0), world = vec4(0.0);
      int wide = textureSize(bones, 0).x;
      for (int i = 0; i < 4; i++) {
        int j = int(skinIndex[i]) * 4;
        ivec2 at = ivec2(j % wide, j / wide);
        mat4 bone = mat4(texelFetch(bones, at, 0), texelFetch(bones, at + ivec2(1, 0), 0), texelFetch(bones, at + ivec2(2, 0), 0), texelFetch(bones, at + ivec2(3, 0), 0));
        world += bone * bound * skinWeight[i];
      }
      return world;
    }
  #endif
  void main() {
    #ifdef USE_SKINNING
      vec4 now = skinned(boneTexture), then = skinned(bonesBefore);
    #else
      vec4 now = modelMatrix * vec4(position, 1.0), then = before * vec4(position, 1.0);
    #endif
    vNow = current * now;
    vThen = previous * then;
    gl_Position = projectionMatrix * viewMatrix * now;
  }`
export const moverFragment = /* glsl */ `
  ${common.replace('varying vec2 vUv;', '')}
  uniform sampler2D tDepth;
  varying vec4 vNow, vThen;
  void main() {
    float scene = linearDepth(texelFetch(tDepth, ivec2(gl_FragCoord.xy), 0).r);
    if (linearDepth(gl_FragCoord.z) > scene * 1.004 + 0.004) discard;
    gl_FragColor = vec4((vNow.xy / vNow.w - vThen.xy / vThen.w) * 0.5, 0.0, 1.0);
  }`

// Ground-truth ambient occlusion: how much of the hemisphere above each point
// nearby geometry hides. Keeps depth beside it for reprojection.
export const occlusion = /* glsl */ `
  ${common}
  uniform sampler2D tDepth;
  uniform vec2 texel, slope; // slope: view-space x and y per metre of depth at the frame's edge
  uniform float frame, reach, pixelsPerMetre;
  vec3 view(vec2 uv) {
    float z = linearDepth(textureLod(tDepth, uv, 0.0).r);
    return vec3((uv * 2.0 - 1.0) * slope * z, -z);
  }
  void main() {
    vec3 p = view(vUv);
    if (-p.z > 40.0) { gl_FragColor = vec4(1.0, -p.z, 0.0, 1.0); return; }
    vec3 r = view(vUv + vec2(texel.x, 0.0)) - p, l = p - view(vUv - vec2(texel.x, 0.0));
    vec3 u = view(vUv + vec2(0.0, texel.y)) - p, d = p - view(vUv - vec2(0.0, texel.y));
    vec3 n = normalize(cross(abs(r.z) < abs(l.z) ? r : l, abs(u.z) < abs(d.z) ? u : d));
    vec3 v = normalize(-p);
    p += n * 0.0015 * -p.z;
    float radius = clamp(reach * pixelsPerMetre / -p.z, 4.0, 120.0);
    float turn = gradientNoise(gl_FragCoord.xy, frame);
    float start = gradientNoise(gl_FragCoord.yx + 19.0, frame);
    float seen = 0.0;
    const int SLICES = 2;
    const int STEPS = 5;
    for (int s = 0; s < SLICES; s++) {
      float phi = (float(s) + turn) * 3.14159265 / float(SLICES);
      vec3 along = vec3(cos(phi), sin(phi), 0.0);
      vec3 ortho = along - dot(along, v) * v;
      vec3 axis = normalize(cross(along, v));
      vec3 flat_ = n - axis * dot(n, axis);
      float len = max(length(flat_), 1e-4);
      float cosN = clamp(dot(flat_, v) / len, -1.0, 1.0);
      float bend = sign(dot(ortho, flat_)) * acos(cosN);
      float h[2];
      for (int side = 0; side < 2; side++) {
        float dirSign = side == 0 ? -1.0 : 1.0;
        float low = cos(bend + dirSign * 1.5707963);
        float best = low;
        for (int i = 0; i < STEPS; i++) {
          float t = (float(i) + start) / float(STEPS);
          vec2 uv = vUv + dirSign * along.xy * max(t * t * radius, float(i) + 1.0) * texel;
          vec3 q = view(uv) - p;
          float dist = length(q);
          float keep = clamp(1.0 - dist / reach, 0.0, 1.0);
          best = max(best, mix(low, dot(q, v) / max(dist, 1e-4), clamp(keep * 1.7, 0.0, 1.0)));
        }
        h[side] = best;
      }
      float a = -acos(clamp(h[0], -1.0, 1.0)), b = acos(clamp(h[1], -1.0, 1.0));
      float sn = sin(bend);
      seen += len * 0.25 * ((cosN + 2.0 * a * sn - cos(2.0 * a - bend)) + (cosN + 2.0 * b * sn - cos(2.0 * b - bend)));
    }
    gl_FragColor = vec4(clamp(seen / float(SLICES), 0.02, 1.0), -p.z, 0.0, 1.0);
  }`

export const occlusionBlur = /* glsl */ `
  ${common}
  uniform sampler2D tInput;
  uniform vec2 texel;
  void main() {
    vec2 c = textureLod(tInput, vUv, 0.0).rg;
    float sum = 0.0, weight = 0.0;
    for (int y = -2; y <= 1; y++) for (int x = -2; x <= 1; x++) {
      vec2 s = textureLod(tInput, vUv + (vec2(x, y) + 0.5) * texel, 0.0).rg;
      float w = exp(-abs(s.g - c.g) / (0.012 * c.g));
      sum += s.r * w; weight += w;
    }
    gl_FragColor = vec4(weight > 0.0 ? sum / weight : c.r, c.g, 0.0, 1.0);
  }`

// Sunlight scattered by the air on its way to the camera, shadowed by the
// window frame and everything the beam meets.
export const air = /* glsl */ `
  ${common}
  #include <packing>
  uniform sampler2D tDepth, tSun;
  uniform mat4 toWorld, sunMatrix;
  uniform vec3 eye, sunDir, sunColor, haze;
  uniform float frame, density, time;
  float mist(vec3 p) {
    p *= 1.7; p.y -= time * 0.03; p.x += time * 0.045;
    return 0.72 + 0.28 * sin(p.x + 1.3 * sin(p.z * 0.9 + time * 0.05)) * sin(p.y * 1.4 + 1.1 * sin(p.x * 0.7)) + 0.16 * sin(p.z * 2.9 + p.y * 2.3);
  }
  void main() {
    float d = textureLod(tDepth, vUv, 0.0).r;
    vec4 w = toWorld * vec4(vec3(vUv, d) * 2.0 - 1.0, 1.0);
    vec3 ray = w.xyz / w.w - eye;
    float far = min(length(ray), 14.0);
    ray = normalize(ray);
    const int STEPS = 20;
    float dt = far / float(STEPS);
    float start = gradientNoise(gl_FragCoord.xy, frame);
    float lit = 0.0;
    for (int i = 0; i < STEPS; i++) {
      vec3 p = eye + ray * dt * (float(i) + start);
      if (p.z < -4.72) break;
      vec4 c = sunMatrix * vec4(p, 1.0);
      vec3 s = c.xyz / c.w;
      if (any(lessThan(s.xy, vec2(0.0))) || any(greaterThan(s.xy, vec2(1.0)))) continue;
      lit += step(s.z - 0.0008, unpackRGBAToDepth(textureLod(tSun, s.xy, 0.0))) * mist(p);
    }
    float mu = dot(ray, sunDir);
    // mostly forward scattering, like household dust, over an even floor
    float g = 0.62;
    float phase = 0.0795775 * mix(1.0, (1.0 - g * g) / pow(1.0 + g * g - 2.0 * g * mu, 1.5), 0.8);
    vec3 scattered = sunColor * phase * density * dt * lit + haze * density * far;
    gl_FragColor = vec4(scattered, exp(-density * far));
  }`

// The same haze lit by a hanging lamp instead of the sun: a cone with its own shadow.
export const airLamp = /* glsl */ `
  ${common}
  #include <packing>
  uniform sampler2D tDepth, tLamp;
  uniform mat4 toWorld, lampMatrix;
  uniform vec3 eye, lampPos, lampDir, lampColor, haze;
  uniform vec4 lampCone; // cosines of the outer and inner angle, reach, radius of the lit sphere
  uniform float frame, density, time;
  float smoke(vec3 p) {
    p.y -= time * 0.045; p.x += time * 0.02;
    float a = sin(p.x * 2.3 + 1.7 * sin(p.z * 1.9 + time * 0.06)) * sin(p.y * 2.9 + 1.4 * sin(p.x * 1.6 + p.z));
    return 0.8 + 0.35 * a + 0.2 * sin(p.z * 6.1 + p.y * 4.7 + 2.0 * a);
  }
  void main() {
    float d = textureLod(tDepth, vUv, 0.0).r;
    vec4 w = toWorld * vec4(vec3(vUv, d) * 2.0 - 1.0, 1.0);
    vec3 ray = w.xyz / w.w - eye;
    float far = min(length(ray), 14.0);
    ray = normalize(ray);
    vec3 scattered = haze * density * far;
    vec3 to = lampPos + lampDir * lampCone.w * 0.45 - eye;
    float mid = dot(to, ray), half2 = lampCone.w * lampCone.w - dot(to, to) + mid * mid;
    if (half2 > 0.0) {
      float half1 = sqrt(half2), t0 = max(mid - half1, 0.0), t1 = min(mid + half1, far);
      const int STEPS = 22;
      float dt = (t1 - t0) / float(STEPS), start = gradientNoise(gl_FragCoord.xy, frame);
      for (int i = 0; i < STEPS && dt > 0.0; i++) {
        vec3 p = eye + ray * (t0 + dt * (float(i) + start)), l = p - lampPos;
        float r = length(l), c = dot(l / r, lampDir);
        if (c < lampCone.x || r > lampCone.z) continue;
        vec4 s = lampMatrix * vec4(p, 1.0);
        s.xyz /= s.w;
        float open = step(s.z - 0.0004, unpackRGBAToDepth(textureLod(tLamp, s.xy, 0.0)));
        float edge = 1.0 - pow(r / lampCone.z, 4.0);
        float mu = dot(ray, l / r), g = 0.35;
        float phase = 0.0795775 * (1.0 - g * g) / pow(1.0 + g * g - 2.0 * g * mu, 1.5);
        scattered += lampColor * open * smoothstep(lampCone.x, lampCone.y, c) * edge * edge / max(r * r, 0.05) * phase * density * dt * smoke(p);
      }
    }
    gl_FragColor = vec4(scattered, exp(-density * 0.25 * far));
  }`

export const airApply = /* glsl */ `
  ${common}
  uniform sampler2D tScene, tDepth, tAir;
  uniform vec2 airTexel;
  uniform float airOn;
  void main() {
    vec3 c = textureLod(tScene, vUv, 0.0).rgb;
    float d = textureLod(tDepth, vUv, 0.0).r;
    float z = linearDepth(d);
    if (airOn > 0.5) {
      vec2 base = (floor(vUv / airTexel - 0.5) + 0.5) * airTexel;
      vec4 sum = vec4(0.0); float weight = 0.0;
      for (int i = 0; i < 4; i++) {
        vec2 uv = base + vec2(i & 1, i >> 1) * airTexel;
        vec2 f = 1.0 - abs(vUv - uv) / airTexel;
        float w = max(f.x * f.y, 1e-3) * exp(-abs(linearDepth(textureLod(tDepth, uv, 0.0).r) - z) * 4.0) + 1e-5;
        sum += textureLod(tAir, uv, 0.0) * w; weight += w;
      }
      sum /= weight;
      c = c * sum.a + sum.rgb;
    }
    gl_FragColor = vec4(c, z);
  }`

// Temporal anti-aliasing and reconstruction. Each frame samples a slightly
// different point inside every pixel; the history keeps what is still valid.
export const temporal = /* glsl */ `
  ${common}
  uniform sampler2D tInput, tVelocity, tHistory;
  uniform vec2 inSize, outSize, jitter; // jitter in input pixels
  uniform float fresh, exposure;
  // Averages are taken as the eye will see them, exposed and compressed, or the bright side of an edge would win.
  vec3 pack(vec3 c) { c = max(c, vec3(0.0)) * exposure; c /= 1.0 + luma(c); return vec3(dot(c, vec3(0.25, 0.5, 0.25)), 0.5 * (c.r - c.b), dot(c, vec3(-0.25, 0.5, -0.25))); }
  vec3 unpack(vec3 c) { float t = c.x - c.z; c = max(vec3(t + c.y, c.x + c.z, t - c.y), vec3(0.0)); return c / (max(1.0 - luma(c), 0.01) * exposure); }
  vec3 history(vec2 uv) {
    vec2 p = uv * outSize, c = floor(p - 0.5) + 0.5, f = p - c;
    vec2 w0 = f * (-0.5 + f * (1.0 - 0.5 * f)), w1 = 1.0 + f * f * (-2.5 + 1.5 * f);
    vec2 w2 = f * (0.5 + f * (2.0 - 1.5 * f)), w3 = f * f * (-0.5 + 0.5 * f);
    vec2 w12 = w1 + w2, t12 = (c + w2 / w12) / outSize, t0 = (c - 1.0) / outSize, t3 = (c + 2.0) / outSize;
    vec4 s = vec4(pack(textureLod(tHistory, vec2(t12.x, t0.y), 0.0).rgb), 1.0) * w12.x * w0.y
      + vec4(pack(textureLod(tHistory, vec2(t0.x, t12.y), 0.0).rgb), 1.0) * w0.x * w12.y
      + vec4(pack(textureLod(tHistory, t12, 0.0).rgb), 1.0) * w12.x * w12.y
      + vec4(pack(textureLod(tHistory, vec2(t3.x, t12.y), 0.0).rgb), 1.0) * w3.x * w12.y
      + vec4(pack(textureLod(tHistory, vec2(t12.x, t3.y), 0.0).rgb), 1.0) * w12.x * w3.y;
    return s.rgb / s.a;
  }
  void main() {
    vec2 p = vUv * inSize;
    ivec2 base = ivec2(floor(p + jitter)), top = ivec2(inSize) - 1;
    float sharp = 2.3 * clamp(outSize.x / inSize.x, 1.0, 1.7);
    vec3 sum = vec3(0.0), m1 = vec3(0.0), m2 = vec3(0.0);
    float weight = 0.0, near = 1e9, middle = 0.0, trust = 0.0;
    ivec2 closest = base;
    for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) {
      ivec2 at = clamp(base + ivec2(x, y), ivec2(0), top);
      vec4 s = texelFetch(tInput, at, 0);
      vec3 c = pack(s.rgb);
      vec2 d = vec2(base + ivec2(x, y)) + 0.5 - jitter - p;
      float w = exp(-sharp * dot(d, d));
      sum += c * w; weight += w; trust = max(trust, w);
      m1 += c; m2 += c * c;
      if (s.a < near) { near = s.a; closest = at; }
      if (x == 0 && y == 0) middle = s.a;
    }
    vec3 now = sum / weight;
    vec2 v = texelFetch(tVelocity, closest, 0).rg;
    vec2 then = vUv - v;
    if (fresh > 0.5 || any(lessThan(then, vec2(0.0))) || any(greaterThan(then, vec2(1.0)))) {
      gl_FragColor = vec4(unpack(now), middle);
      return;
    }
    float speed = length(v * outSize);
    vec3 mean = m1 / 9.0, dev = sqrt(max(m2 / 9.0 - mean * mean, 0.0));
    vec3 box = dev * mix(1.7, 1.0, clamp(speed * 0.5, 0.0, 1.0)) + 0.0015;
    vec3 old = history(then);
    vec3 off = old - mean, unit = abs(off / box);
    float over = max(unit.x, max(unit.y, unit.z));
    if (over > 1.0) old = mean + off / over;
    float blend = mix(0.055, 0.14, clamp(speed * 0.12, 0.0, 1.0)) * mix(0.35, 1.0, trust);
    // hold bright flecks steady instead of letting them sparkle
    float gap = abs(now.x - old.x) / max(max(now.x, old.x), 0.08);
    blend *= mix(1.0, 0.45, clamp(gap, 0.0, 1.0) * (1.0 - clamp(speed, 0.0, 1.0)));
    vec3 c = unpack(mix(old, now, blend));
    if (!(dot(c, vec3(1.0)) < 1e6)) c = vec3(0.0); // a stray NaN must not enter the history
    gl_FragColor = vec4(c, middle);
  }`

// Longest motion near each tile, so blur can spread past a moving outline.
export const motionTiles = /* glsl */ `
  ${common}
  uniform sampler2D tVelocity;
  uniform vec2 tile;
  void main() {
    vec2 best = vec2(0.0);
    for (int y = -4; y <= 4; y++) for (int x = -4; x <= 4; x++) {
      vec2 v = textureLod(tVelocity, vUv + vec2(x, y) * tile * 0.34, 0.0).rg;
      if (dot(v, v) > dot(best, best)) best = v;
    }
    gl_FragColor = vec4(best, 0.0, 1.0);
  }`

export const motionBlur = /* glsl */ `
  ${common}
  uniform sampler2D tInput, tVelocity, tTiles;
  uniform vec2 outSize;
  uniform float shutter, frame;
  void main() {
    vec4 c = textureLod(tInput, vUv, 0.0);
    vec2 v = textureLod(tTiles, vUv, 0.0).rg * shutter;
    float px = length(v * outSize);
    if (px < 0.75) { gl_FragColor = c; return; }
    v *= min(1.0, 34.0 / px);
    px = min(px, 34.0);
    float own = length(textureLod(tVelocity, vUv, 0.0).rg * shutter * outSize);
    float noise = gradientNoise(gl_FragCoord.xy, frame) - 0.5;
    const int TAPS = 11;
    vec3 sum = c.rgb; float weight = 1.0;
    for (int i = 0; i < TAPS; i++) {
      float t = (float(i) + 0.5 + noise) / float(TAPS) - 0.5;
      vec2 uv = vUv + v * t;
      vec4 s = textureLod(tInput, uv, 0.0);
      float theirs = length(textureLod(tVelocity, uv, 0.0).rg * shutter * outSize);
      float dist = abs(t) * px;
      float front = clamp(1.0 - (s.a - c.a) * 8.0, 0.0, 1.0), back = clamp(1.0 - (c.a - s.a) * 8.0, 0.0, 1.0);
      float w = front * clamp(theirs - dist + 0.5, 0.0, 1.0) + back * clamp(own - dist + 0.5, 0.0, 1.0);
      sum += s.rgb * w; weight += w;
    }
    gl_FragColor = vec4(sum / weight, c.a);
  }`

// Lens glare as a pyramid of blurs: no threshold, energy is only moved around.
export const glareDown = /* glsl */ `
  ${common}
  uniform sampler2D tInput;
  uniform vec2 texel;
  uniform float first;
  vec3 s(vec2 o) { return min(textureLod(tInput, vUv + o * texel, 0.0).rgb, vec3(24.0)); }
  vec3 group(vec3 a, vec3 b, vec3 c, vec3 d) {
    vec3 m = (a + b + c + d) * 0.25;
    return first > 0.5 ? m / (1.0 + luma(m)) : m;
  }
  void main() {
    vec3 a = s(vec2(-2, 2)), b = s(vec2(0, 2)), c = s(vec2(2, 2)), d = s(vec2(-2, 0)), e = s(vec2(0)), f = s(vec2(2, 0));
    vec3 g = s(vec2(-2, -2)), h = s(vec2(0, -2)), i = s(vec2(2, -2));
    vec3 j = s(vec2(-1, 1)), k = s(vec2(1, 1)), l = s(vec2(-1, -1)), m = s(vec2(1, -1));
    vec3 o = group(j, k, l, m) * 0.5 + (group(a, b, d, e) + group(b, c, e, f) + group(d, e, g, h) + group(e, f, h, i)) * 0.125;
    if (first > 0.5) o /= max(1.0 - luma(o), 0.04);
    gl_FragColor = vec4(o, 1.0);
  }`
export const glareUp = /* glsl */ `
  ${common}
  uniform sampler2D tInput, tSame;
  uniform vec2 texel;
  uniform float spread;
  void main() {
    vec3 sum = vec3(0.0);
    for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++)
      sum += textureLod(tInput, vUv + vec2(x, y) * texel, 0.0).rgb * float((2 - abs(x)) * (2 - abs(y))) / 16.0;
    gl_FragColor = vec4(mix(textureLod(tSame, vUv, 0.0).rgb, sum, spread), 1.0);
  }`

// Exposure, glare, film response, grade, vignette, grain, display encoding.
// The eye (or the camera's meter) settles on what it is looking at: a dim corner
// opens up a little, a bright one closes. One pixel, eased over time.
export const adapt = /* glsl */ `
  ${common}
  uniform sampler2D tInput, tBefore;
  uniform float key, rate;
  uniform vec2 range;
  void main() {
    float sum = 0.0, weight = 0.0;
    for (int y = 0; y < 8; y++) for (int x = 0; x < 8; x++) {
      vec2 p = (vec2(x, y) + 0.5) / 8.0, d = p - 0.5;
      float w = exp(-3.0 * dot(d, d));
      sum += w * log2(clamp(luma(textureLod(tInput, p, 0.0).rgb), 1e-3, 4.0));
      weight += w;
    }
    float want = clamp(pow(key / exp2(sum / weight), 0.6), range.x, range.y);
    float was = texelFetch(tBefore, ivec2(0), 0).r;
    gl_FragColor = vec4(mix(want, clamp(was, range.x, range.y), rate), 0.0, 0.0, 1.0);
  }`

export const develop = /* glsl */ `
  ${common}
  uniform sampler2D tInput, tGlare, tEye;
  uniform vec2 texel;
  uniform float exposure, glare, vignette, grain, sharpen, frame, smoothEdges, aspect, contrast, saturation;
  uniform vec3 balance;
  vec3 at(vec2 o) { return max(textureLod(tInput, vUv + o * texel, 0.0).rgb, vec3(0.0)); }
  vec3 squash(vec3 c) { c *= exposure; return c / (1.0 + luma(c)); }
  float tone(vec3 c) { float l = luma(c) * exposure; return sqrt(l / (1.0 + l)); }
  // AgX (Troy Sobotka): highlights lose colour the way film does instead of clipping to a primary.
  vec3 agx(vec3 c) {
    const mat3 toWide = mat3(0.6274, 0.0691, 0.0164, 0.3293, 0.9195, 0.0880, 0.0433, 0.0113, 0.8956);
    const mat3 fromWide = mat3(1.6605, -0.1246, -0.0182, -0.5876, 1.1329, -0.1006, -0.0728, -0.0083, 1.1187);
    const mat3 inset = mat3(0.856627153315983, 0.137318972929847, 0.11189821299995, 0.0951212405381588, 0.761241990602591, 0.0767994186031903, 0.0482516061458583, 0.101439036467562, 0.811302368396859);
    const mat3 outset = mat3(1.1271005818144368, -0.1413297634984383, -0.14132976349843826, -0.11060664309660323, 1.157823702216272, -0.11060664309660294, -0.016493938717834573, -0.016493938717834257, 1.2519364065950405);
    c = inset * (toWide * c);
    c = clamp((log2(max(c, 1e-10)) + 12.47393) / (4.026069 + 12.47393), 0.0, 1.0);
    vec3 x2 = c * c, x4 = x2 * x2;
    c = 15.5 * x4 * x2 - 40.14 * x4 * c + 31.96 * x4 - 6.868 * x2 * c + 0.4298 * x2 + 0.1191 * c - 0.00232;
    // look: a little more punch and warmth than the neutral base
    c = pow(max(c, 0.0), vec3(contrast));
    float l = luma(c);
    c = l + (c - l) * saturation;
    c = outset * c;
    c = pow(max(c, 0.0), vec3(2.2));
    return clamp(fromWide * c, 0.0, 1.0);
  }
  void main() {
    vec3 c = at(vec2(0.0));
    vec3 n = at(vec2(0, 1)), s = at(vec2(0, -1)), e = at(vec2(1, 0)), w = at(vec2(-1, 0));
    float lc = tone(c), ln = tone(n), ls = tone(s), le = tone(e), lw = tone(w);
    float lo = min(lc, min(min(ln, ls), min(le, lw))), hi = max(lc, max(max(ln, ls), max(le, lw)));
    if (smoothEdges > 0.5) {
      // no history on this tier: soften stair steps along the strongest edge
      if (hi - lo > max(0.03, hi * 0.11)) {
        vec2 dir = vec2(-(ln - ls), le - lw);
        dir /= max(max(abs(dir.x), abs(dir.y)), 1e-3);
        vec3 a = 0.5 * (at(dir * 0.35) + at(-dir * 0.35));
        vec3 b = 0.5 * a + 0.25 * (at(dir * 1.1) + at(-dir * 1.1));
        float lb = tone(b);
        c = lb < lo || lb > hi ? a : b;
      }
    } else {
      // on compressed values: in linear light one bright neighbour would swamp the rest
      vec3 C = squash(c), N = squash(n), S = squash(s), E = squash(e), W = squash(w);
      vec3 least = min(C, min(min(N, S), min(E, W))), most = max(C, max(max(N, S), max(E, W)));
      C = clamp(C + (C * 4.0 - N - S - E - W) * sharpen * (1.0 - (hi - lo)), least, most);
      c = C / max(1.0 - luma(C), 0.01) / exposure;
    }
    c = mix(c, textureLod(tGlare, vUv, 0.0).rgb, glare) * exposure * texelFetch(tEye, ivec2(0), 0).r * balance;
    vec2 q = (vUv - 0.5) * vec2(mix(1.0, aspect, 0.5), 1.0);
    float r = dot(q, q);
    c *= mix(1.0, 1.0 / ((1.0 + r * 1.5) * (1.0 + r * 1.5)), vignette);
    c = agx(c);
    float seed = fract(sin(dot(gl_FragCoord.xy + mod(frame, 61.0) * 7.13, vec2(12.9898, 78.233))) * 43758.5453) - 0.5;
    vec3 shown = mix(c * 12.92, 1.055 * pow(max(c, 1e-6), vec3(1.0 / 2.4)) - 0.055, step(0.0031308, c));
    float l = luma(shown);
    shown += seed * (grain * (0.35 + 1.3 * l * (1.0 - l)) + 1.0 / 255.0);
    gl_FragColor = vec4(shown, 1.0);
  }`
