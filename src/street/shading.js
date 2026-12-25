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
// STREET_TOWER    a building seen from afar: its windows are set into the wall by calculation, with no geometry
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
  #ifdef STREET_TOWER
    uniform vec3 sSun;
    uniform vec4 sCell;     // a wall repeats this piece: width, height, and where the first one starts
    uniform vec4 sHoles[6]; // the windows in it: left, right, foot, top, in metres
    uniform int sMany;
    uniform vec4 sDeep;     // metres to the panes; metres to what shades them; how stained the wall is; height of the roof
    uniform vec4 sSash;     // width of a sash; share with curtains; share with an air conditioner; how light the frames are
    float sLit = 1.0, sPane = 0.0;
    vec2 sLean2 = vec2(0.0);
    // share of a pixel, w wide and around x, that lies between a and b
    float within(float x, float a, float b, float w) { return clamp((min(x + 0.5 * w, b) - max(x - 0.5 * w, a)) / w, 0.0, 1.0); }
    vec4 chance(vec3 p) {
      vec4 q = fract(p.xyzx * vec4(0.1031, 0.1030, 0.0973, 0.1099));
      q += dot(q, q.wzxy + 33.33);
      return fract((q.xxyz + q.yzzw) * q.zywx);
    }
    void streetTower(inout vec3 paint) {
      vec3 n = normalize(sFace), look = normalize(sAt - cameraPosition), wall = paint;
      vec2 slide = vec2(dot(look, sU), look.y) / max(-dot(look, n), 0.12); // how the sight moves along the wall for a metre inwards
      vec2 shade = vec2(dot(sSun, sU), sSun.y) / max(dot(sSun, n), 0.1);
      vec2 at = sP - sCell.zw, id = floor(at / sCell.xy), f = at - id * sCell.xy, px = abs(sPx) + abs(sPy) + 0.004;
      float side = dot(n, vec3(3.0, 0.0, 7.0));
      // rain: streaks from the roof, blotches, and no two storeys painted on the same day
      float streak = officeGrain(sAt * vec3(1.3, 0.06, 1.3)).a, blotch = officeGrain(sAt * vec3(0.22, 0.3, 0.22) + 7.0).a;
      float under = exp(min(sP.y - sDeep.w, 0.0) / 5.0);
      wall *= 1.0 - sDeep.z * (0.5 * smoothstep(-0.05, 0.4, streak + 0.35 * blotch) * (0.35 + 0.65 * under) + 0.22 * smoothstep(0.0, 0.35, blotch));
      wall *= 1.0 + smoothstep(0.6, 1.0, sDeep.z) * 0.17 * officeGrain(vec3(id.y * 5.3, floor(sP.x / 9.0) * 3.1, side)).a;
      wall *= 1.0 + (0.1 + 0.16 * sDeep.z) * officeGrain(sAt * vec3(1.9, 2.6, 1.9)).a;
      float hole = 0.0;
      vec4 h = vec4(0.0);
      float which = 0.0;
      for (int i = 0; i < 6; i++) {
        if (i >= sMany) break;
        vec4 o = sHoles[i];
        if (id.y * sCell.y + sCell.w + o.w > sDeep.w) break; // the roof would cut it
        float here = within(f.x, o.x, o.y, px.x) * within(f.y, o.z, o.w, px.y);
        if (here > hole) { hole = here; h = o; which = float(i); }
        // what runs down from the sill, and the sill itself
        float below = o.z - f.y, along = within(f.x, o.x - 0.06, o.y + 0.06, px.x);
        wall *= 1.0 - sDeep.z * 0.38 * along * step(0.0, below) * exp(-below / 0.55) * (0.6 + streak);
        wall = mix(wall, paint * 1.12, 0.6 * along * within(f.y, o.z - 0.09, o.z, px.y));
        vec4 r = chance(vec3(id, float(i) + side));
        if (r.w < sSash.z) { // its box under the window, and the shade it throws
          vec2 b = vec2(mix(o.x, o.y, 0.3 + 0.4 * r.x), o.z - 0.42), g = f + shade * 0.38;
          float dim = within(g.x, b.x - 0.36, b.x + 0.36, px.x + 0.08) * within(g.y, b.y - 0.25, b.y + 0.25, px.y + 0.08);
          wall *= 1.0 - 0.55 * dim;
          float box = within(f.x, b.x - 0.36, b.x + 0.36, px.x) * within(f.y, b.y - 0.25, b.y + 0.25, px.y);
          wall = mix(wall, mix(vec3(0.50, 0.49, 0.46), vec3(0.2), 0.6 * within(length(f - b - vec2(0.08, 0.0)), 0.0, 0.18, px.x)), box);
        }
      }
      if (hole > 0.0) {
        vec2 g = f + slide * sDeep.x, s = g + shade * sDeep.y, size = h.yw - h.xz;
        float pane = within(g.x, h.x, h.y, px.x) * within(g.y, h.z, h.w, px.y);
        // the cut in the wall: lintel, sill and the two sides, of which the sun finds one
        vec3 cut = paint * (g.y > h.w ? 0.42 : g.y < h.z ? 0.95 : (g.x < h.x) == (dot(sSun, sU) > 0.0) ? 0.9 : 0.45);
        float sashes = max(1.0, floor(size.x / sSash.x + 0.5)), p = clamp((g.x - h.x) / size.x, 0.0, 0.999) * sashes, one = floor(p), up = (g.y - h.z) / size.y;
        vec4 r = chance(vec3(id * 1.7 + 3.0, which * 5.0 + side)), q = chance(vec3(id.x * 7.0 + one, id.y, which + side * 3.0));
        // behind the glass: a dark room, a curtain in folds, a blind part of the way down
        vec3 room = vec3(0.028, 0.03, 0.033) * (0.6 + 0.8 * q.x);
        float drawn = step(r.x, sSash.y) * step(q.y, 0.8), fold = sin(g.x * 34.0 + q.z * 6.0) * exp(-px.x * 14.0);
        vec3 cloth = mix(vec3(0.22, 0.2, 0.17), vec3(0.24, 0.27, 0.29), r.y) * (0.55 + 0.6 * q.w) * (1.0 + 0.16 * fold);
        room = mix(room, cloth, drawn * (r.z > 0.72 ? step(0.25 + 0.5 * r.w, up) : 1.0));
        float open = step(0.9, q.w) * (1.0 - drawn);
        // frames: around each sash, and the bar that parts the upper light
        float w = size.x / sashes, edge = min(fract(p), 1.0 - fract(p)) * w, bar = min(min(up, 1.0 - up), abs(up - 0.7) + 0.012) * size.y;
        float frame = max(within(edge, -0.035, 0.035, px.x), within(bar, -0.035, 0.035, px.y));
        vec3 inside = mix(room, mix(wall * 0.5, vec3(0.62, 0.62, 0.59), sSash.w), frame * 0.85);
        paint = mix(wall, mix(cut, inside, pane), hole);
        sPane = hole * pane * (1.0 - frame) * (1.0 - open);
        sLean2 = (q.xz - 0.5) * vec2(0.05, 0.09);
        sLit = 1.0 - hole + hole * pane * within(s.x, h.x, h.y, px.x + 0.05) * within(s.y, h.z, h.w, px.y + 0.05) + hole * (1.0 - pane) * 0.6;
      } else paint = wall;
    }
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
    if (abs(sFace.y) < 0.5) streetTower(diffuseColor.rgb);
  #endif
#endif
`
chunk.roughnessmap_fragment += `
#ifdef STREET_MAP
  roughnessFactor *= sBump.z;
#endif
#ifdef STREET_TOWER
  roughnessFactor = mix(roughnessFactor, 0.16, sPane);
#endif
`
chunk.normal_fragment_maps += `
#ifdef STREET_MAP
  normal = normalize(normal + (viewMatrix * vec4(sU * sBump.x + sV * sBump.y, 0.0)).xyz);
#endif
#ifdef STREET_TOWER // no two sashes hang quite alike, so each one shows its own piece of sky
  normal = normalize(normal + (viewMatrix * vec4((sU * sLean2.x + sV * sLean2.y) * sPane, 0.0)).xyz);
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
patch('lights_fragment_begin', 'getDirectionalLightInfo( directionalLight, directLight );', 'getDirectionalLightInfo( directionalLight, directLight );\n\t\t#ifdef STREET_TREE\n\t\t\tdirectLight.color *= sReach;\n\t\t#endif\n\t\t#ifdef STREET_TOWER\n\t\t\tdirectLight.color *= sLit;\n\t\t#endif')
chunk.lights_physical_fragment += `
#ifdef STREET_TOWER // two old panes, and the sky over the river in them
  material.specularColor = mix(material.specularColor, vec3(0.15), sPane);
#endif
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
  float sSky = saturate(dot(sLight, vec3(0.45, 0.6, 0.3)));
  #ifdef STREET_TOWER
    sSky = mix(sSky, 0.7, sPane);
  #endif
  radiance *= sSky * computeSpecularOcclusion(saturate(dot(geometryNormal, geometryViewDir)), sAo, material.roughness);
#endif
`
chunk.opaque_fragment = `
#ifdef STANDARD
  #ifdef STREET_TOWER // what stands behind steps back, or it would rival the houses
    outgoingLight = mix(outgoingLight, sHaze.rgb, 1.0 - exp(-length(vViewPosition) * sHaze.w * 0.7));
  #endif
  outgoingLight = mix(outgoingLight, sHaze.rgb, 1.0 - exp(-length(vViewPosition) * sHaze.w));
  if (sShow > 0.5) outgoingLight = diffuseColor.rgb;
#endif
` + chunk.opaque_fragment
