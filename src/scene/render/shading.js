import * as THREE from 'three'

// The lighting model of both rooms, patched once into every PBR material (it
// began in the office, hence the names):
// - diffuse light bounced around the room, path traced ahead of time (bake.js)
//   into a small volume plus flat maps for the floor, walls and table tops;
// - reflections from an HDR capture of the room, corrected for its walls, with
//   the previous frame ray marched on top for sharp local reflections;
// - screen-space occlusion that only dims indirect light, never the sun;
// - sunlight whose shadows soften with distance;
// - a millimetric grain and wear so plain surfaces aren't mathematically flat.
// Without the traced light (`oTraced` 0) a room falls back to Three's shading.
const identity = () => new THREE.Matrix4()
export const PLANES = 8
const blank = new THREE.DataTexture(new Uint8Array(4), 1, 1)
blank.needsUpdate = true
const blankVolume = new THREE.Data3DTexture(new Uint8Array(4), 1, 1, 1)
blankVolume.needsUpdate = true

// Seamless value noise with its analytic slope, filtered down by mipmaps, so
// the grain dissolves with distance instead of shimmering.
function noiseVolume(n) {
  let seed = 7
  const rand = () => ((seed = (seed * 16807) % 2147483647) / 2147483647)
  const v = Float32Array.from({ length: n ** 3 }, rand)
  const at = (x, y, z) => v[(((z + n) % n) * n + ((y + n) % n)) * n + ((x + n) % n)]
  const data = new Uint8Array(n ** 3 * 4)
  const byte = (x) => Math.round(127.5 + 127.5 * Math.max(-1, Math.min(1, x)))
  for (let z = 0, o = 0; z < n; z++) for (let y = 0; y < n; y++) for (let x = 0; x < n; x++, o += 4) {
    data[o] = byte(at(x + 1, y, z) - at(x - 1, y, z))
    data[o + 1] = byte(at(x, y + 1, z) - at(x, y - 1, z))
    data[o + 2] = byte(at(x, y, z + 1) - at(x, y, z - 1))
    data[o + 3] = byte(at(x, y, z) * 2 - 1)
  }
  const t = new THREE.Data3DTexture(data, n, n, n)
  t.format = THREE.RGBAFormat
  t.minFilter = THREE.LinearMipmapLinearFilter
  t.magFilter = THREE.LinearFilter
  t.wrapS = t.wrapT = t.wrapR = THREE.RepeatWrapping
  t.generateMipmaps = true
  t.needsUpdate = true
  return t
}

export const office = {
  oTraced: { value: 0 },
  oLevel: { value: 1 }, // fades the traced light while the rooms change over
  oWorn: { value: 0 }, // years of service of the room's shell: grime in joints and corners
  oFrame: { value: 0 },
  // irradiance volume: three z-stacked blocks (red, green, blue), each texel
  // holding the mean irradiance and its linear directional term
  oVolume: { value: blankVolume },
  oVolumeMin: { value: new THREE.Vector3() },
  oVolumeSize: { value: new THREE.Vector3(1, 1, 1) },
  oVolumeRes: { value: new THREE.Vector3(1, 1, 1) },
  oPlaneMap: { value: blank },
  oPlaneRange: { value: 1 },
  oPlaneMatrix: { value: Array.from({ length: PLANES }, identity) },
  oPlaneRect: { value: Array.from({ length: PLANES }, () => new THREE.Vector4(2, 2, -2, -2)) },
  // reflection capture
  oProbePos: { value: new THREE.Vector3(0.6, 1.45, 2.1) },
  oBoxMin: { value: new THREE.Vector3(-7.5, 0, -4.5) },
  oBoxMax: { value: new THREE.Vector3(4.95, 3.3, 9) },
  // previous frame: colour + linear depth, and occlusion + linear depth
  oScreen: { value: blank },
  oOcclusion: { value: blank },
  oPrevViewProjection: { value: identity() },
  oScreenOn: { value: 0 },
  oOcclusionOn: { value: 0 },
  // sun: penumbra width per metre between caster and receiver, and the size of
  // the shadow camera in metres (x, y, depth)
  oSunSoft: { value: new THREE.Vector4(0.021, 12, 7.2, 23.7) },
  // looks at the shadow map per lamp: for what casts the shadow (0 leaves it
  // sharp) and for the light that gets past it
  oTaps: { value: new THREE.Vector2(0, 6) },
  oGrain: { value: 0 },
  oBehind: { value: blank }, // the frame's opaque part, seen through glass (glass.js)
  oBehindOn: { value: 0 },
  oSpotAtlas: { value: blank },
  oSpotSoft: { value: 0 }, // radius of the lamps in metres
  oNoise: { value: noiseVolume(32) },
}

export function bindOffice(shader) {
  Object.assign(shader.uniforms, office)
}
// Physical materials inherit this. A material with its own hook must call bindOffice.
THREE.MeshStandardMaterial.prototype.onBeforeCompile = bindOffice

const chunk = THREE.ShaderChunk
function patch(name, from, to) {
  if (!chunk[name].includes(from)) throw new Error(`three.js changed: "${from.trim().slice(0, 60)}" not found in ${name}`)
  chunk[name] = chunk[name].replace(from, to)
}

// ---- position on the object, in metres ----
chunk.uv_pars_vertex = '#ifdef STANDARD\n  varying vec3 vMetres;\n#endif\n' + chunk.uv_pars_vertex
chunk.begin_vertex += `
#ifdef STANDARD
  vMetres = transformed * vec3(length(modelMatrix[0].xyz), length(modelMatrix[1].xyz), length(modelMatrix[2].xyz));
#endif
`

// ---- declarations and light queries ----
chunk.envmap_physical_pars_fragment = /* glsl */ `
#ifdef STANDARD
  vec3 officeWorld() {
    return cameraPosition - vViewPosition * mat3(viewMatrix);
  }
  varying vec3 vMetres;
  uniform float oBehindOn, oTraced, oLevel, oWorn, oFrame, oPlaneRange, oScreenOn, oOcclusionOn, oGrain;
  uniform highp sampler3D oVolume;
  uniform vec3 oVolumeMin, oVolumeSize, oVolumeRes, oProbePos, oBoxMin, oBoxMax;
  uniform sampler2D oPlaneMap, oScreen, oOcclusion, oBehind;
  uniform mat4 oPlaneMatrix[${PLANES}];
  uniform vec4 oPlaneRect[${PLANES}];
  uniform mat4 oPrevViewProjection;

  // Interleaved gradient noise, advanced every frame so the temporal pass averages it out.
  float officeNoise(vec2 p) {
    p += 5.588238 * oFrame;
    return fract(52.9829189 * fract(dot(p, vec2(0.06711056, 0.00583715))));
  }
  struct OfficeProbe { vec4 r, g, b; };
  OfficeProbe officeProbe(vec3 p, vec3 n) {
    // Sample a little off the surface, or walls would average with the dark behind them.
    vec3 q = (p + n * 0.16 - oVolumeMin) / oVolumeSize * (oVolumeRes - 1.0);
    q = clamp(q, vec3(0.0), oVolumeRes - 1.0) + 0.5;
    vec3 uvw = q / vec3(oVolumeRes.xy, oVolumeRes.z * 3.0);
    OfficeProbe s;
    s.r = textureLod(oVolume, uvw, 0.0);
    s.g = textureLod(oVolume, uvw + vec3(0.0, 0.0, 1.0 / 3.0), 0.0);
    s.b = textureLod(oVolume, uvw + vec3(0.0, 0.0, 2.0 / 3.0), 0.0);
    return s;
  }
  // Non-linear reconstruction (Geomerics): keeps a strong window direction without negative light.
  float officeLobe(vec4 c, vec3 n) {
    float len = length(c.yzw);
    if (c.x < 1e-5) return 0.0;
    float r = min(0.98, 0.5 * len / c.x);
    float q = 0.5 + 0.5 * dot(c.yzw, n) / max(len, 1e-6);
    float p = 1.0 + 2.0 * r;
    float a = (1.0 - r) / (1.0 + r);
    return c.x * (a + (1.0 - a) * (p + 1.0) * pow(max(q, 1e-4), p));
  }
  vec3 officeIrradiance(OfficeProbe s, vec3 n) {
    return vec3(officeLobe(s.r, n), officeLobe(s.g, n), officeLobe(s.b, n));
  }
  // The flat maps resolve what the volume can't: shade under the desk, along skirtings, behind the fridge.
  float officePlane(vec3 p, vec3 n, out vec3 light) {
    vec3 at = vec3(0.0);
    for (int i = 0; i < ${PLANES}; i++) {
      mat4 m = oPlaneMatrix[i];
      vec4 rect = oPlaneRect[i];
      vec3 q = (m * vec4(p, 1.0)).xyz;
      float facing = dot(vec3(m[0].z, m[1].z, m[2].z), n);
      vec2 inside = step(rect.xy, q.xy) * step(q.xy, rect.zw);
      at = mix(at, vec3(q.xy, 1.0), inside.x * inside.y * step(abs(q.z), 0.03) * step(0.9, facing));
    }
    light = textureLod(oPlaneMap, at.xy, 0.0).rgb * oPlaneRange;
    return at.z;
  }
  float officeOcclusion(vec3 p) {
    if (oOcclusionOn < 0.5) return 1.0;
    vec4 clip = oPrevViewProjection * vec4(p, 1.0);
    vec2 uv = clip.xy / clip.w * 0.5 + 0.5;
    if (clip.w < 0.0 || any(lessThan(uv, vec2(0.0))) || any(greaterThan(uv, vec2(1.0)))) return 1.0;
    vec2 s = textureLod(oOcclusion, uv, 0.0).rg;
    return mix(1.0, s.r, 1.0 - smoothstep(0.015, 0.05, abs(s.g - clip.w) / clip.w));
  }
  // Reflections come from the room's surfaces, not from infinitely far away.
  vec3 officeBox(vec3 dir) {
    vec3 p = clamp(officeWorld(), oBoxMin + 0.02, oBoxMax - 0.02);
    vec3 inv = 1.0 / (dir + step(abs(dir), vec3(1e-5)) * 1e-5);
    vec3 far = max((oBoxMin - p) * inv, (oBoxMax - p) * inv);
    vec3 hit = p + dir * min(far.x, min(far.y, far.z));
    return mix(dir, normalize(hit - oProbePos), oTraced);
  }
  vec4 officeScreen(vec3 p, vec3 n, vec3 v, float roughness) {
    float fade = (1.0 - smoothstep(0.32, 0.52, roughness)) * oScreenOn;
    if (fade <= 0.0) return vec4(0.0);
    vec3 dir = reflect(-v, n);
    if (dot(dir, n) < 0.02) return vec4(0.0);
    // Straight lines stay straight in homogeneous clip space: no matrix product per step.
    vec4 from = oPrevViewProjection * vec4(p + n * 0.004, 1.0);
    vec4 along = oPrevViewProjection * vec4(dir, 0.0);
    float before = 0.0, hit = 0.0;
    float jitter = officeNoise(gl_FragCoord.xy + 71.0);
    vec4 c;
    for (int i = 0; i < 22 && hit == 0.0; i++) {
      float s = (float(i) + 0.25 + jitter * 0.75) / 22.0;
      float now = 4.5 * s * s;
      c = from + along * now;
      vec2 uv = c.xy / max(c.w, 0.01) * 0.5 + 0.5;
      float gap = c.w - textureLod(oScreen, uv, 0.0).a;
      vec2 off = abs(uv - 0.5);
      if (c.w < 0.2 || max(off.x, off.y) > 0.5) hit = -1.0;
      else if (gap > 0.002 * c.w && gap < 0.06 + 1.6 * (now - before)) hit = now;
      else before = now;
    }
    if (hit > 0.0) {
      for (int k = 0; k < 5; k++) {
        float mid = 0.5 * (before + hit);
        c = from + along * mid;
        float behind = step(textureLod(oScreen, c.xy / c.w * 0.5 + 0.5, 0.0).a, c.w);
        hit = mix(hit, mid, behind);
        before = mix(mid, before, behind);
      }
      c = from + along * hit;
      vec2 uv = c.xy / c.w * 0.5 + 0.5;
      vec4 found = textureLod(oScreen, uv, 0.0);
      // A rough mirror gathers a cone: read the picture blurred by its width at the hit.
      float focal = length(vec3(oPrevViewProjection[0].y, oPrevViewProjection[1].y, oPrevViewProjection[2].y));
      float cone = hit * roughness * roughness * 1.6 * focal * 0.5 * float(textureSize(oScreen, 0).y) / c.w;
      found.rgb = textureLod(oScreen, uv, log2(max(cone, 1.0))).rgb;
      vec2 edge = smoothstep(vec2(0.0), vec2(0.07), uv) * smoothstep(vec2(0.0), vec2(0.07), 1.0 - uv);
      return vec4(min(found.rgb, vec3(8.0)), (1.0 - smoothstep(0.04, 0.12, abs(c.w - found.a))) * edge.x * edge.y * fade);
    }
    return vec4(0.0);
  }

  #ifdef OFFICE_TILED
    // Two numbers for each laid tile, from its place in the grid.
    vec3 officeTile(vec2 uv) {
      vec2 cell = floor(uv * OFFICE_TILED);
      vec3 p = fract(vec3(cell.xyx) * vec3(0.1031, 0.1030, 0.0973));
      p += dot(p, p.yxz + 33.33);
      return fract((p.xxy + p.yzz) * p.zyx) * 2.0 - 1.0;
    }
  #endif
  // Tilts a normal by the slope of a height field given per screen pixel.
  vec3 officeTilt(vec3 n, vec2 slope) {
    vec3 dx = dFdx(vViewPosition), dy = dFdy(vViewPosition);
    vec3 r1 = cross(dy, n), r2 = cross(n, dx);
    float det = dot(dx, r1);
    return normalize(abs(det) * n + sign(det) * (slope.x * r1 + slope.y * r2));
  }

  // ---- millimetric surface: tiling noise (a) and its slope (rgb), 32 cells ----
  uniform lowp sampler3D oNoise;
  vec4 officeGrain(vec3 p) { return texture(oNoise, p / 32.0) * 2.0 - 1.0; }
  #ifdef OFFICE_FIBRE
    // Pores and fibres of real wood, finer than the scanned maps: cells per metre along each axis.
    float officeFibre() {
      return officeGrain(vMetres * OFFICE_FIBRE).a * 0.6 + officeGrain(vMetres * OFFICE_FIBRE * vec3(3.1) + 9.0).a * 0.4;
    }
  #endif
  #ifdef OFFICE_WEAVE
    // Height of a plain weave, OFFICE_WEAVE threads per metre, in the plane the surface faces.
    float officeWeave() {
      vec3 face = abs(cross(dFdx(vMetres), dFdy(vMetres)));
      vec2 p = (face.x > face.y && face.x > face.z ? vMetres.zy : face.y > face.z ? vMetres.xz : vMetres.xy) * OFFICE_WEAVE;
      vec2 f = fract(p) - 0.5;
      float over = mod(floor(p.x) + floor(p.y), 2.0);
      vec2 thread = over > 0.5 ? f : f.yx;
      float h = cos(thread.x * 3.1416) * (0.55 + 0.45 * cos(thread.y * 3.1416));
      return mix(h, 0.5, smoothstep(0.25, 0.7, max(length(dFdx(p)), length(dFdy(p)))));
    }
  #endif
#endif
` + chunk.envmap_physical_pars_fragment

patch('envmap_physical_pars_fragment', 'reflectVec = inverseTransformDirection( reflectVec, viewMatrix );',
  'reflectVec = inverseTransformDirection( reflectVec, viewMatrix );\n#ifdef STANDARD\n  reflectVec = officeBox(reflectVec);\n#endif')

// ---- colour ----
chunk.map_fragment += `
#ifdef STANDARD
  #ifdef OFFICE_TILED
    vec3 oTile = officeTile(vMapUv);
    diffuseColor.rgb *= 1.0 + vec3(0.05, 0.045, 0.03) * oTile.x;
    float oFilm = 0.0; // a film of grease and dust that the mop never quite takes
    if (oWorn > 0.0) {
      vec3 oAt = officeWorld();
      oFilm = officeGrain(oAt * 1.7).a * 0.5 + officeGrain(oAt * 6.3 + 3.0).a * 0.35 + officeGrain(oAt * 27.0 + 8.0).a * 0.25;
      oFilm = smoothstep(-0.18, 0.34, oFilm) * oWorn;
      diffuseColor.rgb *= mix(vec3(1.0), vec3(0.66, 0.56, 0.42), 0.62 * oFilm);
    }
  #endif
  #ifdef OFFICE_FIBRE
    float oFibre = officeFibre() * oGrain;
    diffuseColor.rgb *= 1.0 + 0.3 * oFibre;
  #endif
  #ifdef OFFICE_WEAVE
    float oWeave = officeWeave();
    diffuseColor.rgb *= mix(1.0, 0.55 + 0.75 * oWeave, oGrain);
  #endif
#endif
`

// Handling marks and polish wear: slow changes in gloss, visible in the reflections.
// The underside of a leaf: paler, greyer and without the gloss of the upper face.
chunk.color_fragment += `
#ifdef OFFICE_UNDERSIDE
  if (!gl_FrontFacing) diffuseColor.rgb = mix(diffuseColor.rgb, dot(diffuseColor.rgb, vec3(0.3, 0.59, 0.11)) * vec3(0.98, 1.1, 0.74), 0.45) * 1.3;
#endif
`
chunk.roughnessmap_fragment += `
#ifdef OFFICE_UNDERSIDE
  if (!gl_FrontFacing) roughnessFactor = 1.7;
#endif
#ifdef STANDARD
  #ifdef OFFICE_RELIEF
    roughnessFactor *= texture2D(normalMap, vNormalMapUv).b;
  #endif
  #ifdef OFFICE_TILED
    roughnessFactor = roughnessFactor * (1.0 + 0.16 * oTile.y) + 0.16 * oFilm;
  #endif
  #ifdef OFFICE_FIBRE
    roughnessFactor *= 1.0 - 0.35 * oFibre;
  #endif
  if (oGrain > 0.0) {
    float wear = officeGrain(vMetres * 7.0).a * 0.6 + officeGrain(vMetres * 31.0 + 4.7).a * 0.4;
    roughnessFactor = clamp(roughnessFactor * (1.0 + 0.3 * wear * oGrain), 0.03, 1.0);
  }
#endif
`
patch('normal_fragment_maps', 'mapN.xy *= normalScale;', `
	#ifdef OFFICE_RELIEF
		mapN.z = sqrt(max(1.0 - dot(mapN.xy, mapN.xy), 0.05));
	#endif
	mapN.xy *= normalScale;
	#ifdef OFFICE_TILED
		mapN.xy += oTile.zy * 0.006; // no floor is laid perfectly flat
	#endif`)
chunk.normal_fragment_maps += `
#if defined(STANDARD) && defined(OFFICE_FIBRE)
  normal = officeTilt(normal, vec2(dFdx(oFibre), dFdy(oFibre)) * 0.00012);
#endif
#if defined(STANDARD) && defined(OFFICE_WEAVE)
  normal = officeTilt(normal, vec2(dFdx(oWeave), dFdy(oWeave)) * oGrain * 0.35 / OFFICE_WEAVE);
#endif
#if defined(STANDARD) && !defined(USE_NORMALMAP) && !defined(USE_BUMPMAP)
  if (oGrain > 0.0) {
    vec3 relief = officeGrain(vMetres * 16.0).rgb * 0.009 + officeGrain(vMetres * 850.0).rgb * 0.1 * smoothstep(0.1, 0.5, roughnessFactor);
    // vMetres is in the object's axes; any consistent rotation of an isotropic field will do.
    relief -= normal * dot(relief, normal);
    normal = normalize(normal - relief * oGrain);
  }
#endif
`

// ---- leaves: what the sun leaves on one side glows through the other ----
patch('lights_physical_pars_fragment', 'reflectedLight.directDiffuse += irradiance * BRDF_Lambert( material.diffuseColor );', `
	#if defined(OFFICE_LEAF) && defined(STANDARD)
		float oThrough = saturate(0.2 - dot(geometryNormal, directLight.direction)) * 0.6;
		reflectedLight.directDiffuse += oThrough * directLight.color * BRDF_Lambert(sqrt(material.diffuseColor) * material.diffuseColor * vec3(1.5, 1.9, 0.6));
	#endif
	reflectedLight.directDiffuse += irradiance * BRDF_Lambert( material.diffuseColor );`)

patch('lights_fragment_maps', 'iblIrradiance += getIBLIrradiance( geometryNormal );',
  '#ifdef STANDARD\n\tif (oTraced < 0.5)\n\t#endif\n\tiblIrradiance += getIBLIrradiance( geometryNormal );')
chunk.lights_fragment_maps += `
#if defined(STANDARD) && defined(RE_IndirectDiffuse) && defined(RE_IndirectSpecular)
  if (oTraced > 0.5) {
    vec3 oP = officeWorld();
    vec3 oFace = inverseTransformDirection(nonPerturbedNormal, viewMatrix);
    vec3 oN = inverseTransformDirection(geometryNormal, viewMatrix);
    vec3 oV = inverseTransformDirection(geometryViewDir, viewMatrix);
    OfficeProbe oLight = officeProbe(oP, oFace);
    vec3 oE = officeIrradiance(oLight, oN);
    vec3 oFlat;
    float oAo = officeOcclusion(oP);
    float oContact = oAo;
    if (officePlane(oP, oFace, oFlat) > 0.5) {
      // Relief from the normal map still turns towards or away from the window.
      oE = oFlat * clamp(oE / max(officeIrradiance(oLight, oFace), vec3(1e-3)), 0.45, 1.8);
      oContact = mix(1.0, oAo, 0.65); // these maps already hold the wide occlusion
    }
    // Light bounces inside a crevice too: pale ones stay lighter.
    vec3 oBounce = material.diffuseColor;
    vec3 oDim = max(vec3(oContact), ((oContact * (2.0404 * oBounce - 0.3324) + (-4.7951 * oBounce + 0.6417)) * oContact + (2.7552 * oBounce + 0.6903)) * oContact);
    irradiance = vec3(0.0);
    iblIrradiance = oE * oDim * oLevel;

    vec3 oR = reflect(-oV, oN);
    vec3 oAround = officeIrradiance(oLight, oR) * RECIPROCAL_PI * oLevel;
    float oShade = computeSpecularOcclusion(saturate(dot(oN, oV)), oAo, material.roughness);
    vec3 oSpec = mix(radiance, oAround, smoothstep(0.45, 0.95, material.roughness)) * oShade;
    float oGloss = material.roughness;
    vec3 oMirror = oN;
    #ifdef USE_CLEARCOAT
      bool oCoated = material.clearcoat > 0.05 && material.roughness > 0.3;
      if (oCoated) {
        oGloss = material.clearcoatRoughness;
        oMirror = inverseTransformDirection(geometryClearcoatNormal, viewMatrix);
      }
    #endif
    vec4 oHit = officeScreen(oP, oMirror, oV, oGloss);
    #ifdef USE_CLEARCOAT
      clearcoatRadiance *= oShade;
      if (oCoated) {
        clearcoatRadiance = mix(clearcoatRadiance, oHit.rgb, oHit.a);
        oHit = vec4(0.0);
      }
    #endif
    radiance = mix(oSpec, oHit.rgb, oHit.a);
  }
#endif
`

// ---- shadows ----
// All spot shadow maps live in one atlas (see spotShadows.js): one sampler
// instead of six leaves room for the maps above within WebGL's sixteen, and
// coordinates are only worked out for the lights that reach the pixel.
const fragmentOnly = (name, from) => {
  chunk[name] = chunk[name].replaceAll(from, `${from} && !defined(STANDARD)`)
}
fragmentOnly('shadowmap_pars_vertex', '#if NUM_SPOT_LIGHT_COORDS > 0')
fragmentOnly('shadowmap_vertex', '#if NUM_SPOT_LIGHT_COORDS > 0')
// Shadow maps have no mipmaps: asking for level 0 reads the same texel, but
// lets the compiler keep branches and loops instead of flattening them.
patch('shadowmap_pars_fragment', 'unpackRGBAToDepth( texture2D( depths, uv ) )', 'unpackRGBAToDepth( textureLod( depths, uv, 0.0 ) )')
patch('shadowmap_pars_fragment', '#if NUM_SPOT_LIGHT_COORDS > 0', '#if NUM_SPOT_LIGHT_COORDS > 0 && !defined(STANDARD)')
chunk.shadowmap_pars_fragment += `
#if defined(STANDARD) && defined(USE_SHADOWMAP)
  uniform sampler2D oSpotAtlas;
  #if NUM_SPOT_LIGHT_COORDS > 0
    uniform mat4 spotLightMatrix[NUM_SPOT_LIGHT_COORDS];
  #endif
#endif
#if defined(STANDARD) && defined(USE_SHADOWMAP)
  uniform vec4 oSunSoft;
  uniform float oSpotSoft;
  uniform ivec2 oTaps;
  vec2 officeDisk(int i, int count, float turn) {
    float a = float(i) * 2.3999632 + turn;
    return sqrt((float(i) + 0.5) / float(count)) * vec2(cos(a), sin(a));
  }
  float officeDepth(bool sun, vec2 uv) {
    #if NUM_DIR_LIGHT_SHADOWS > 0
      if (sun) return unpackRGBAToDepth(textureLod(directionalShadowMap[0], uv, 0.0));
    #endif
    return unpackRGBAToDepth(textureLod(oSpotAtlas, uv, 0.0));
  }
  // Share of a lamp's light that arrives, from 0 to 1. No lamp is a point, and
  // the sun is a disc: a shadow leaves its caster sharp and widens on the way.
  // First comes a look around for what casts it, then the light is averaged over
  // a disc as wide as the penumbra; without the first (oTaps.x = 0), over a
  // small still one. One function for all, as the compiler copies it whole.
  float officeShadow(bool sun, mat4 m, vec4 coord, vec2 texel, float bias) {
    vec3 p = coord.xyz / coord.w;
    p.z += bias;
    vec4 edge = vec4(0.0, 0.0, 1.0, 1.0);
    vec2 reach = 1.0 / oSunSoft.yz; // on the map: a metre for the sun, the lamp seen from a metre away
    vec2 deep = vec2(0.0, oSunSoft.w); // from stored depth to metres
    if (sun) {
      if (any(lessThan(p.xy, vec2(0.0))) || any(greaterThan(p.xy, vec2(1.0)))) return 1.0;
    } else {
      const vec2 grid = vec2(3.0, 2.0);
      vec2 tile = floor(p.xy * grid);
      edge = vec4(tile / grid + texel, (tile + 1.0) / grid - texel);
      vec3 rz = vec3(m[0].z, m[1].z, m[2].z), rw = vec3(m[0].w, m[1].w, m[2].w);
      deep.x = dot(rz, rw) / dot(rw, rw);
      deep.y = m[3].z - deep.x * m[3].w;
      float lens = length(vec3(m[0].x, m[1].x, m[2].x) - rw * (tile.x + 0.5) / grid.x);
      reach = vec2(lens, lens * grid.x / grid.y) * oSpotSoft;
    }
    if (p.z > 1.0 || p.z < 0.0) return 1.0;
    float turn = oTaps.x > 0 ? 6.2831853 * officeNoise(gl_FragCoord.xy + 29.0) : 0.0;
    float sum = 0.0, blockers = 0.0;
    for (int i = 0; i < oTaps.x; i++) {
      float d = officeDepth(sun, clamp(p.xy + officeDisk(i, oTaps.x, turn) * reach * (sun ? 0.075 : 0.45), edge.xy, edge.zw));
      float nearer = step(d, p.z - (sun ? 0.0006 : 0.0));
      sum += (sun ? d * deep.y : deep.y / (d - deep.x)) * nearer;
      blockers += nearer;
    }
    if (oTaps.x > 0 && blockers < 0.5) return 1.0;
    float caster = max(sum / max(blockers, 1.0), 1e-3);
    vec2 spread = reach * (sun ? clamp((p.z * deep.y - caster) * oSunSoft.x, 0.004, 0.075) : max((coord.w - caster) / (caster * coord.w), 0.0));
    spread = oTaps.x > 0 ? max(spread, sun ? vec2(0.0) : texel * 0.9) : texel * 1.4;
    float lit = 0.0;
    for (int i = 0; i < oTaps.y; i++) lit += step(p.z, officeDepth(sun, clamp(p.xy + officeDisk(i, oTaps.y, turn + 2.0) * spread, edge.xy, edge.zw)));
    return lit / float(oTaps.y);
  }
#endif
`
// Three writes the shading out once per lamp, eleven times here, and with soft
// shadows that took the graphics driver half a minute to compile on a first
// visit. One real loop takes the lamps in turn: points, spots, then the sun.
for (const kind of ['POINT', 'SPOT', 'DIR']) {
  patch('lights_fragment_begin', `#if ( NUM_${kind}_LIGHTS > 0 ) && defined( RE_Direct )`, `#if ( NUM_${kind}_LIGHTS > 0 ) && defined( RE_Direct ) && !defined( STANDARD )`)
}
patch('lights_fragment_begin', 'IncidentLight directLight;', `IncidentLight directLight;
#if defined(STANDARD) && defined(RE_Direct)
  vec3 lampFace = inverseTransformDirection(nonPerturbedNormal, viewMatrix), lampAt = officeWorld();
  for (int i = 0; i < NUM_POINT_LIGHTS + NUM_SPOT_LIGHTS + NUM_DIR_LIGHTS; i++) {
    int k = i - NUM_POINT_LIGHTS;
    bool sun = k >= NUM_SPOT_LIGHTS, shaded = false;
    vec4 shade = vec4(0.0); // bias, strength, size of a texel
    vec4 place = vec4(0.0);
    mat4 m = mat4(1.0);
    directLight.visible = false;
    if (k < 0) {
      #if NUM_POINT_LIGHTS > 0
        getPointLightInfo(pointLights[i], geometryPosition, directLight);
      #endif
    } else if (sun) {
      #if NUM_DIR_LIGHTS > 0
        getDirectionalLightInfo(directionalLights[0], directLight);
        #if defined(USE_SHADOWMAP) && NUM_DIR_LIGHT_SHADOWS > 0
          shaded = receiveShadow;
          shade = vec4(directionalLightShadows[0].shadowBias, directionalLightShadows[0].shadowIntensity, 1.0 / directionalLightShadows[0].shadowMapSize);
          place = vDirectionalShadowCoord[0];
        #endif
      #endif
    } else {
      #if NUM_SPOT_LIGHTS > 0
        getSpotLightInfo(spotLights[k], geometryPosition, directLight);
        #if defined(USE_SHADOWMAP) && NUM_SPOT_LIGHT_SHADOWS > 0
          shaded = receiveShadow && k < NUM_SPOT_LIGHT_SHADOWS;
          shade = vec4(spotLightShadows[k].shadowBias, spotLightShadows[k].shadowIntensity, 1.0 / vec2(textureSize(oSpotAtlas, 0)));
          m = spotLightMatrix[k];
          place = m * vec4(lampAt + lampFace * spotLightShadows[k].shadowNormalBias, 1.0);
        #endif
      #endif
    }
    if (directLight.visible) {
      #ifdef USE_SHADOWMAP
        if (shaded) directLight.color *= mix(1.0, officeShadow(sun, m, place, shade.zw, shade.x), shade.y);
      #endif
      RE_Direct(directLight, geometryPosition, geometryNormal, geometryViewDir, geometryClearcoatNormal, material, reflectedLight);
    }
  }
#endif
`)

// ---- glass (materials in glass.js) ----
// Only the reflections come from the usual shading; what is seen through it:
//   GLASS_WALL   a thin wall: the view behind stays, a little darker towards the
//                rim. Opacity is fog on it (breath, frost, a smear).
//   GLASS_SOLID  an upright round body full of something, standing on the
//                object's own axis: the ray is bent going in and coming out, as
//                a cylinder does, and coloured by the way in between. The value
//                is how far away the things seen through it are, in metres.
chunk.opaque_fragment = `
#if defined(GLASS_WALL) || defined(GLASS_SOLID)
  float oFacing = saturate(dot(normal, normalize(vViewPosition)));
  #ifdef GLASS_WALL
    vec3 oPass = pow(diffuse, vec3(1.0 / max(oFacing, 0.12)));
    float oFog = saturate(diffuseColor.a);
    outgoingLight = totalSpecular + totalDiffuse * oFog;
    diffuseColor.a = 1.0 - dot(oPass, vec3(0.333)) * (1.0 - oFog);
  #else
    vec3 oRay = -normalize(vViewPosition), oUp = normalize(viewMatrix[1].xyz);
    vec3 oIn = refract(oRay, normal, 0.75);
    vec3 oSide = normal - oUp * dot(normal, oUp), oFlatIn = oIn - oUp * dot(oIn, oUp);
    float oUpright = smoothstep(0.35, 0.75, length(oSide));
    oSide /= max(length(oSide), 1e-3);
    float oRadius = length(vMetres.xz), oWay = 2.0 * oRadius * max(-dot(oFlatIn, oSide), 0.0) / max(dot(oFlatIn, oFlatIn), 0.05);
    oWay = mix(0.03, oWay, oUpright);
    vec3 oBack = normalize(mix(-normal, oSide * oRadius + oFlatIn * oWay, oUpright) + 1e-5);
    vec3 oOut = refract(oIn, -oBack, 1.333);
    if (dot(oOut, oOut) < 0.5) oOut = reflect(oIn, -oBack);
    vec3 oSeen = -vViewPosition + oIn * oWay + oOut * float(GLASS_SOLID);
    vec3 oThrough;
    if (oBehindOn > 0.5 && oSeen.z < -0.05) {
      vec2 oFocal = vec2(length(vec3(oPrevViewProjection[0].x, oPrevViewProjection[1].x, oPrevViewProjection[2].x)), length(vec3(oPrevViewProjection[0].y, oPrevViewProjection[1].y, oPrevViewProjection[2].y)));
      oThrough = textureLod(oBehind, clamp(0.5 + 0.5 * oFocal * oSeen.xy / -oSeen.z, 0.002, 0.998), 0.0).rgb;
    } else {
      #if defined(USE_ENVMAP) && defined(ENVMAP_TYPE_CUBE_UV)
        oThrough = textureCubeUV(envMap, inverseTransformDirection(oOut, viewMatrix), 0.15).rgb * envMapIntensity;
      #else
        oThrough = vec3(0.1);
      #endif
    }
    outgoingLight = totalSpecular + oThrough * pow(diffuseColor.rgb, vec3(oWay * 40.0)) * (0.35 + 0.65 * smoothstep(0.0, 0.35, oFacing));
    diffuseColor.a = 1.0;
  #endif
#endif
` + chunk.opaque_fragment
