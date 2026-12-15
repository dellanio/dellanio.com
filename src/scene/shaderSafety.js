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
