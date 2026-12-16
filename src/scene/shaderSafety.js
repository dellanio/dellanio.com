import * as THREE from 'three'

// Both lighting rigs stay mounted to keep the program cache stable. Three
// already tests distance and spot cones. Skip the full BRDF for zero radiance.
const chunks = THREE.ShaderChunk
chunks.lights_fragment_begin = chunks.lights_fragment_begin.replaceAll(
  'RE_Direct( directLight,',
  'if ( directLight.visible ) RE_Direct( directLight,',
)
chunks.lights_pars_begin = chunks.lights_pars_begin.replace(
  'light.visible = true;',
  'light.visible = ( light.color != vec3( 0.0 ) );',
)

// The room has no point-light shadow samplers. A normal GLSL loop avoids
// duplicating the full PBR equation for each practical on every material.
// Keep Three's standard path for scenes that need indexed shadow samplers.
chunks.lights_fragment_begin = chunks.lights_fragment_begin.replace(
  /#if \( NUM_POINT_LIGHTS > 0 \)[\s\S]*?(?=#if \( NUM_SPOT_LIGHTS > 0 \))/,
  original => `#if NUM_POINT_LIGHTS > 0 && defined(RE_Direct) && NUM_POINT_LIGHT_SHADOWS == 0
    for (int p = 0; p < NUM_POINT_LIGHTS; ++p) {
      if (pointLights[p].color == vec3(0.0)) continue;
      getPointLightInfo(pointLights[p], geometryPosition, directLight);
      if (directLight.visible) RE_Direct(directLight, geometryPosition, geometryNormal,
        geometryViewDir, geometryClearcoatNormal, material, reflectedLight);
    }
  #else
    ${original}
  #endif
  `,
)

// Four bilinearly weighted depth comparisons per local light, instead
// of repeating the 16-tap PCF kernel six times. Keep full PCF for sunlight.
chunks.shadowmap_pars_fragment += `
#if defined(USE_SHADOWMAP) && NUM_SPOT_LIGHT_SHADOWS > 0
  float localShadow(sampler2D depths, vec2 size, float strength, float bias, float radius, vec4 coord) {
    vec3 p = coord.xyz / coord.w;
    if (p.z > 1.0 || any(lessThan(p.xy, vec2(0.0))) || any(greaterThan(p.xy, vec2(1.0)))) return 1.0;
    vec2 texel = 1.0 / size;
    vec2 f = fract(p.xy * size + 0.5);
    vec2 uv = p.xy - f * texel;
    float z = p.z + bias;
    float a = mix(texture2DCompare(depths, uv, z), texture2DCompare(depths, uv + vec2(texel.x, 0.), z), f.x);
    float b = mix(texture2DCompare(depths, uv + vec2(0., texel.y), z), texture2DCompare(depths, uv + texel, z), f.x);
    return mix(1.0, mix(a, b, f.y), strength);
  }
#endif
`
chunks.lights_fragment_begin = chunks.lights_fragment_begin.replace(
  'getShadow( spotShadowMap', 'localShadow( spotShadowMap',
)

// Neither the four rail lights nor the reading light contribute at night.
// Skip cone math and shadow reads for those lights, keeping constant indices
// for the sampler arrays used by Three's built-in unrolled spot loop.
chunks.lights_fragment_begin = chunks.lights_fragment_begin.replace(
  'getSpotLightInfo( spotLight, geometryPosition, directLight );',
  `if (spotLight.color == vec3(0.0)) {
    directLight.visible = false;
    directLight.color = vec3(0.0);
  } else {
    getSpotLightInfo(spotLight, geometryPosition, directLight);
  }`,
)

// Guard on every built-in material's final colour. By day the window sun is
// strong, and a glossy highlight (the glazed mug, the brass flag poles, the
// cockatiel's eye...) can come out enormous or as NaN on some mobile GPUs
// (seen as the whole screen flashing on a Galaxy S23 in the office). The
// bloom pass then smears that one pixel over the full frame. Clamping here,
// before post-processing, keeps a stray value to a single pixel; the range is
// far above anything tone mapping shows, so nothing visible changes.
const FINAL = 'gl_FragColor = vec4( outgoingLight, diffuseColor.a );'
if (THREE.ShaderChunk.opaque_fragment.includes(FINAL)) {
  THREE.ShaderChunk.opaque_fragment = THREE.ShaderChunk.opaque_fragment.replace(
    FINAL,
    `outgoingLight = vec3(
  ( !isnan( outgoingLight.r ) && !isinf( outgoingLight.r ) && outgoingLight.r >= 0.0 && outgoingLight.r <= 65000.0 ) ? min( outgoingLight.r, 16.0 ) : 0.0,
  ( !isnan( outgoingLight.g ) && !isinf( outgoingLight.g ) && outgoingLight.g >= 0.0 && outgoingLight.g <= 65000.0 ) ? min( outgoingLight.g, 16.0 ) : 0.0,
  ( !isnan( outgoingLight.b ) && !isinf( outgoingLight.b ) && outgoingLight.b >= 0.0 && outgoingLight.b <= 65000.0 ) ? min( outgoingLight.b, 16.0 ) : 0.0
);
diffuseColor.a = clamp( diffuseColor.a, 0.0, 1.0 );
${FINAL}`,
  )
}
