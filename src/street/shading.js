import * as THREE from 'three'
import { office } from '../scene/render/shading'

// The street borrows the lighting model of the rooms (scene/render/shading.js)
// and adds what a street needs. Only this page loads it.
//
// STREET          light of the sky and light bounced around, stored per vertex
//                 (bake/light.py), instead of the rooms' irradiance volume
// STREET_SURFACE  a tiling surface laid by position, so the models carry no UVs
// STREET_VARIED   the same surface twice, blended, so that no tile repeats:
//                 1 slides along, 2 also turns
// STREET_EVEN     how much of a grey surface's own spots to keep
// STREET_WEAR     what the weather did to one façade (bake/maps.py)
// STREET_WALL     paint may be missing here
// STREET_GLASS    old panes, none of them quite flat
// STREET_SLAB     pavement cast in squares, each a little different
// STREET_ROAD     lanes polished by the wheels, dust along the kerbs
// STREET_TOWER    a plain block: windows drawn on it
// STREET_TREE     sprays of leaves on cards, lit as the crown they are part of (trees.js)
// STREET_WIRE     never thinner than a pixel, only fainter, where nothing averages the frames
const HEIGHT = THREE.MathUtils.degToRad(13), SIDE = THREE.MathUtils.degToRad(38) // as in bake/light.py
export const sunDirection = new THREE.Vector3(Math.cos(HEIGHT) * Math.sin(SIDE), Math.sin(HEIGHT), Math.cos(HEIGHT) * Math.cos(SIDE))
export const sunLight = new THREE.Vector3(5, 3.6, 2.1) // irradiance, the one the models were lit with
const TOP = 2.5 // brightest light a vertex can store

export const street = {
  sHaze: { value: new THREE.Vector4(0.4, 0.39, 0.38, 0.0004) }, // colour, and share lost per metre
  sPixel: { value: 0 },
  sSun: { value: sunDirection },
  sShow: { value: 0 }, // 1 shows the bare paint, to compare with the palette
}

function bindStreet(shader) {
  Object.assign(shader.uniforms, office, street, this.userData.uniforms)
}
THREE.MeshStandardMaterial.prototype.onBeforeCompile = bindStreet

const chunk = THREE.ShaderChunk
function patch(name, from, to) {
  if (!chunk[name].includes(from)) throw new Error(`shading changed: "${from.trim().slice(0, 60)}" not found in ${name}`)
  chunk[name] = chunk[name].replaceAll(from, to)
}

chunk.uv_pars_vertex += `
#ifdef STREET_WIRE
  uniform float sPixel; // half a pixel a metre away
  varying float sThin;
#endif
#ifdef STREET_TREE
  attribute vec3 crown; // from the middle of the crown, which is 1 wide
  uniform vec3 sSun;
  varying float sReach;
#endif
#ifdef STREET
  attribute vec3 light;
  varying vec3 sLight;
#endif
#ifdef STREET_SURFACE
  varying vec3 sAt, sFace;
#endif
`
chunk.begin_vertex += `
#ifdef STREET_TREE
  { // how much crown lies between here and the sun
    vec3 at = mat3(instanceMatrix) * crown / length(instanceMatrix[0].xyz);
    float along = dot(at, sSun), rest = along * along + 1.05 - dot(at, at);
    sReach = 0.12 + 0.88 * exp(-1.9 * max(sqrt(max(rest, 0.0)) - along, 0.0));
  }
#endif
#ifdef STREET
  sLight = light * light * ${(TOP * Math.PI).toFixed(5)};
#endif
#ifdef STREET_WIRE
  float sHalf = max(sPixel * length((modelViewMatrix * vec4(transformed, 1.0)).xyz), 0.012);
  transformed += objectNormal * (sHalf - 0.012);
  sThin = 0.012 / sHalf; // as wide as a pixel, but only as dark as the wire
#endif
#ifdef STREET_SURFACE
  sAt = (modelMatrix * vec4(transformed, 1.0)).xyz;
  sFace = mat3(modelMatrix) * objectNormal;
#endif
`
chunk.envmap_physical_pars_fragment += /* glsl */ `
#ifdef STANDARD
  uniform vec4 sHaze;
  uniform float sShow;
#endif
#ifdef STREET
  varying vec3 sLight;
#endif
#ifdef STREET_WIRE
  varying float sThin;
#endif
#ifdef STREET_TREE
  varying float sReach;
#endif
#ifdef STREET_SURFACE
  varying vec3 sAt, sFace;
  vec3 sU, sV; // the surface's own axes in the world
  vec2 sP, sPx, sPy; // position on it in metres, and its change per pixel
  #ifdef STREET_TOWER
    uniform vec4 sTower;
  #endif
  vec3 sTint = vec3(1.0), sBump = vec3(0.0, 0.0, 1.0); // colour; slope and roughness
  void streetAxes() {
    vec3 a = abs(sFace), dx = dFdx(sAt), dy = dFdy(sAt);
    if (a.y > a.x && a.y > a.z) { sU = vec3(1.0, 0.0, 0.0); sV = vec3(0.0, 0.0, 1.0); sP = sAt.xz; sPx = dx.xz; sPy = dy.xz; }
    else if (a.x > a.z) { sU = vec3(0.0, 0.0, 1.0); sV = vec3(0.0, 1.0, 0.0); sP = sAt.zy; sPx = dx.zy; sPy = dy.zy; }
    else { sU = vec3(1.0, 0.0, 0.0); sV = vec3(0.0, 1.0, 0.0); sP = sAt.xy; sPx = dx.xy; sPy = dy.xy; }
  }
  #ifdef STREET_MAP
    uniform sampler2D sMap, sRelief;
    uniform vec4 sTile; // size of a tile in metres, and where it starts
    uniform float sDepth;
    void streetSurface() {
      vec2 at = (sP + sTile.zw) / sTile.xy, gx = sPx / sTile.xy, gy = sPy / sTile.xy;
      #ifdef STREET_TURNED
        at = at.yx; gx = gx.yx; gy = gy.yx;
      #endif
      sTint = textureGrad(sMap, at, gx, gy).rgb;
      sBump = textureGrad(sRelief, at, gx, gy).rgb;
      sBump.xy = sBump.xy * 2.0 - 1.0;
      #ifdef STREET_EVEN
        sTint = mix(vec3(0.604), sTint, STREET_EVEN); // the grey it was drawn in
      #endif
      #ifdef STREET_VARIED
        float w = officeGrain(sAt * 1.1).a * 0.7 + officeGrain(sAt * 4.3 + 5.0).a * 0.3;
        w = smoothstep(-0.12, 0.12, w);
        #if STREET_VARIED == 2
          const mat2 turn = mat2(0.7986, 0.6018, -0.6018, 0.7986);
          vec2 at2 = turn * at + 0.371;
          vec3 b = textureGrad(sRelief, at2, turn * gx, turn * gy).rgb;
          b.xy = (b.xy * 2.0 - 1.0) * turn;
          sTint = mix(sTint, textureGrad(sMap, at2, turn * gx, turn * gy).rgb, w);
        #else
          vec2 at2 = at + vec2(0.371, 0.0);
          vec3 b = textureGrad(sRelief, at2, gx, gy).rgb;
          b.xy = b.xy * 2.0 - 1.0;
          sTint = mix(sTint, textureGrad(sMap, at2, gx, gy).rgb, w);
        #endif
        sBump = mix(sBump, b, w);
      #endif
      #ifdef STREET_TURNED
        sBump.xy = sBump.yx;
      #endif
      sBump.xy *= sDepth;
    }
  #endif
  #ifdef STREET_WEAR
    uniform sampler2D sWear;
    uniform vec4 sHouse; // the façade's corner and size
    uniform float sAge;
  #endif
#endif
`

chunk.map_fragment += `
#ifdef STREET_TREE // far away the leaves would melt into the holes between them
  diffuseColor.a *= 1.0 + 0.24 * max(0.0, log2(max(length(dFdx(vMapUv)), length(dFdy(vMapUv))) * float(textureSize(map, 0).x)));
#endif
#ifdef STREET_WIRE
  diffuseColor.a *= sThin;
#endif
#ifdef STREET_SURFACE
  streetAxes();
  #ifdef STREET_MAP
    streetSurface();
    diffuseColor.rgb *= sTint;
  #endif
  #ifdef STREET_WEAR
    if (sAt.z > -0.6) {
      vec3 worn = texture2D(sWear, (sAt.xy - sHouse.xy) / sHouse.zw).rgb;
      diffuseColor.rgb *= 1.0 + (worn.b - 0.5) * 0.45;
      #ifdef STREET_WALL
        float gone = worn.g * sAge;
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.36, 0.325, 0.28) * sTint, gone * 0.62);
        sBump.xy += vec2(dFdx(gone), dFdy(gone)) * -0.6;
      #endif
      diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.05, 0.045, 0.038), worn.r * sAge * 0.78);
    }
  #endif
  #ifdef STREET_VARIED
    float sBroad = officeGrain(sAt * vec3(0.31, 0.6, 0.55) + 2.0).a * 0.6 + officeGrain(sAt * 1.7 + 11.0).a * 0.4;
    diffuseColor.rgb *= 1.0 + 0.34 * sBroad;
  #endif
  #ifdef STREET_SLAB
    vec2 slab = sAt.xz / vec2(1.55, 1.52) + 0.03 * officeGrain(sAt * 0.7).rg, inSlab = abs(fract(slab) - 0.5);
    vec2 joint = smoothstep(0.5 - 0.009 - (abs(sPx) + abs(sPy)), vec2(0.5), inSlab);
    diffuseColor.rgb *= 0.86 + 0.24 * fract(sin(dot(floor(slab), vec2(12.99, 78.23))) * 437.58);
    diffuseColor.rgb *= 1.0 - 0.6 * max(joint.x, joint.y);
  #endif
  #ifdef STREET_ROAD
    float lane = abs(mod(sAt.z - 3.2, 3.25) - 1.625); // four lanes, a wheel track on either side of each middle
    float track = exp(-pow((lane - 0.75) / 0.3, 2.0)) * (0.7 + 0.6 * sBroad);
    diffuseColor.rgb *= 1.0 + 0.16 * track - 0.12 * exp(-lane * lane / 0.09);
    sBump.xy *= 1.0 - 0.45 * track;
    sBump.z *= 1.0 - 0.12 * track;
    float dusty = smoothstep(1.1, 0.0, min(sAt.z - 3.2, 16.2 - sAt.z) + sBroad * 0.6);
    diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.27, 0.205, 0.145) * (0.8 + 0.5 * sTint.r), dusty * 0.5);
  #endif
  #ifdef STREET_TOWER
    if (abs(sFace.y) < 0.5) {
      // sTower: width of a bay, height of a floor, share of each that is window
      vec2 cell = sP / sTower.xy, f = fract(cell), id = floor(cell);
      vec2 px = (abs(sPx) + abs(sPy)) / sTower.xy + 0.008;
      #define BOX(lo, hi) (smoothstep((lo) - px, (lo) + px, f) * (1.0 - smoothstep((hi) - px, (hi) + px, f)))
      vec2 lo = vec2(0.5 - 0.5 * sTower.z, 0.34), hi = vec2(0.5 + 0.5 * sTower.z, 0.34 + sTower.w);
      vec2 pane = BOX(lo, hi), rim = BOX(lo - vec2(0.025, 0.03), hi + vec2(0.025, 0.02));
      vec3 q = fract(vec3(id.xyx) * vec3(0.1031, 0.1030, 0.0973));
      q += dot(q, q.yzx + 33.33);
      vec2 any = fract((q.xx + q.yz) * q.zy);
      vec3 paint = diffuseColor.rgb;
      // rain runs down from the sills, floors show as thin lines, one storey is not painted like the next
      float runs = officeGrain(sAt * vec3(0.9, 0.05, 0.9)).a;
      paint *= 1.0 - 0.3 * max(runs, 0.0) * smoothstep(0.34, 0.0, f.y) * (0.4 + 0.6 * pane.x);
      paint *= 0.95 + 0.25 * officeGrain(sAt * vec3(0.05, 0.11, 0.05) + 3.0).a;
      paint *= 1.0 - 0.22 * (smoothstep(px.y * 2.0 + 0.02, 0.0, f.y) + smoothstep(0.985 - px.y * 2.0, 1.0, f.y));
      paint = mix(paint, paint * 1.22, rim.x * rim.y);
      // behind the pane: a dark room, a blind, or the sky seen in the glass
      float mullion = smoothstep(px.x, 0.0, abs(f.x - 0.5) - 0.006) + smoothstep(px.y, 0.0, abs(f.y - lo.y - sTower.w * 0.68) - 0.006);
      vec3 inside = any.x < 0.25 ? mix(vec3(0.34, 0.31, 0.26), vec3(0.045), step(f.y, lo.y + sTower.w * any.y)) : any.x < 0.5 ? vec3(0.085, 0.105, 0.13) : vec3(0.035, 0.037, 0.04);
      inside = mix(inside, paint * 0.75, clamp(mullion, 0.0, 1.0) * 0.7);
      paint = mix(paint, inside, pane.x * pane.y);
      // an air conditioner here and there
      vec2 unit = BOX(vec2(lo.x + 0.02, 0.17), vec2(lo.x + 0.24, 0.3));
      if (any.y > 0.62) paint = mix(paint, vec3(0.5, 0.49, 0.46) * (0.55 + 0.45 * step(0.2, f.y)), unit.x * unit.y);
      diffuseColor.rgb = paint;
    }
  #endif
#endif
`
chunk.roughnessmap_fragment += `
#ifdef STREET_MAP
  roughnessFactor *= sBump.z;
#endif
`
chunk.normal_fragment_maps += `
#ifdef STREET_MAP
  normal = normalize(normal + (viewMatrix * vec4(sU * sBump.x + sV * sBump.y, 0.0)).xyz);
#endif
#ifdef STREET_GLASS
  normal = normalize(normal + (viewMatrix * vec4(officeGrain(sAt * 1.9).rgb * 0.06 + officeGrain(sAt * 9.0).rgb * 0.012, 0.0)).xyz);
#endif
`

// The rooms ignore a caster closer than 0.0006 of their shadow camera's depth.
// This one is ten times deeper, and the mouldings stand out by centimetres.
patch('shadowmap_pars_fragment', '0.0006', '0.00006')
// Its texels are larger than the penumbra of a moulding: never sharper than one
// of them. And what stands high above the street may blur more than a sill.
patch('shadowmap_pars_fragment', 'sun ? vec2(0.0) : texel * 0.9', 'texel * (sun ? 1.15 : 0.9)')
patch('shadowmap_pars_fragment', '0.004, 0.075)', '0.004, 0.14)')

patch('lights_fragment_maps', '\tiblIrradiance += getIBLIrradiance( geometryNormal );', '#ifndef STREET\n\tiblIrradiance += getIBLIrradiance( geometryNormal );\n#endif')
patch('lights_fragment_maps', 'if (oTraced < 0.5)', '')
patch('normal_fragment_begin', 'float faceDirection = gl_FrontFacing ? 1.0 : - 1.0;', '#ifdef STREET_TREE\n\tfloat faceDirection = 1.0;\n#else\n\tfloat faceDirection = gl_FrontFacing ? 1.0 : - 1.0;\n#endif')
patch('lights_fragment_begin', 'getDirectionalLightInfo( directionalLight, directLight );', 'getDirectionalLightInfo( directionalLight, directLight );\n\t\t#ifdef STREET_TREE\n\t\t\tdirectLight.color *= sReach;\n\t\t#endif')
chunk.lights_physical_fragment += `
#ifdef STREET_TREE // leaves lie every way: seen from behind they do not shine as one skin would
  normal = normalize(normal + normalize(vViewPosition) * max(0.0, 0.12 - dot(normal, normalize(vViewPosition))));
  material.specularColor *= 0.6;
  material.specularF90 = 0.04;
#endif
`
chunk.lights_fragment_maps += `
#if defined(STREET) && defined(RE_IndirectDiffuse) && defined(RE_IndirectSpecular)
  float sAo = officeOcclusion(officeWorld());
  // relief turns towards the open sky over the river, or away from it
  vec3 sLean = inverseTransformDirection(geometryNormal - nonPerturbedNormal, viewMatrix);
  float sTurn = clamp(1.0 + 0.6 * dot(sLean, vec3(0.2, 0.65, 0.73)), 0.45, 1.6);
  vec3 sPale = material.diffuseColor;
  vec3 sDim = max(vec3(sAo), ((sAo * (2.0404 * sPale - 0.3324) + (-4.7951 * sPale + 0.6417)) * sAo + (2.7552 * sPale + 0.6903)) * sAo);
  irradiance = vec3(0.0);
  iblIrradiance = sLight * sTurn * sDim;
  radiance *= saturate(dot(sLight, vec3(0.45, 0.6, 0.3))) * computeSpecularOcclusion(saturate(dot(geometryNormal, geometryViewDir)), sAo, material.roughness);
#endif
`
chunk.opaque_fragment = `
#ifdef STANDARD
  outgoingLight = mix(outgoingLight, sHaze.rgb, 1.0 - exp(-length(vViewPosition) * sHaze.w));
  if (sShow > 0.5) outgoingLight = diffuseColor.rgb;
#endif
` + chunk.opaque_fragment
