// Shared GLSL snippets.
export const NOISE = /* glsl */`
float hash12(vec2 p) { vec3 p3 = fract(vec3(p.xyx) * .1031); p3 += dot(p3, p3.yzx + 33.33); return fract((p3.x + p3.y) * p3.z); }
float vnoise(vec2 p) { vec2 i = floor(p), f = fract(p); vec2 u = f * f * (3. - 2. * f);
  return mix(mix(hash12(i), hash12(i + vec2(1., 0.)), u.x), mix(hash12(i + vec2(0., 1.)), hash12(i + vec2(1., 1.)), u.x), u.y); }
float fbm3(vec2 p) { return vnoise(p) * .55 + vnoise(p * 2.03 + 17.1) * .3 + vnoise(p * 4.11 + 3.7) * .15; }
`;

// fog helper for custom ShaderMaterials (FogExp2 only)
export const FOG_PARS = /* glsl */`
uniform vec3 fogColor; uniform float fogDensity;
`;
export const FOG_APPLY = /* glsl */`
{ float fd = fogDensity * vFogDepth; float ff = 1.0 - exp(-fd * fd); gl_FragColor.rgb = mix(gl_FragColor.rgb, fogColor, clamp(ff, 0., 1.)); }
`;
export const FOG_APPLY_ADDITIVE = /* glsl */`
{ float fd = fogDensity * vFogDepth; float ff = exp(-fd * fd); gl_FragColor.rgb *= ff; }
`;
