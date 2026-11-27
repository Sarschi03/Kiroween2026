varying float signalStrength;
varying float returnRange;
varying float surfaceTone;
varying vec2 grainAndGlow;

vec3 routeColor(float range) {
  vec3 ember = vec3(1.0, 0.18, 0.06);
  vec3 amber = vec3(1.0, 0.76, 0.18);
  vec3 green = vec3(0.47, 1.0, 0.16);
  vec3 cyan = vec3(0.13, 0.91, 1.0);
  vec3 blue = vec3(0.19, 0.33, 1.0);
  vec3 color = mix(ember, amber, smoothstep(2.0, 4.3, range));
  color = mix(color, green, smoothstep(4.3, 6.7, range));
  color = mix(color, cyan, smoothstep(6.7, 9.6, range));
  return mix(color, blue, smoothstep(9.6, 12.2, range));
}

void main() {
  if (signalStrength < 0.003) discard;
  float grain = grainAndGlow.x;
  float glow = grainAndGlow.y;
  float radius = length(gl_PointCoord - 0.5);
  float core = 1.0 - smoothstep(0.12, 0.43, radius);
  float halo = 1.0 - smoothstep(0.12, 0.50, radius);
  vec3 color = mix(vec3(0.16, 0.28, 1.0), vec3(0.29, 0.49, 1.0), grain);
  if (surfaceTone > 2.5) {
    color = mix(vec3(1.0, 0.56, 0.12), vec3(1.0, 0.81, 0.31), grain);
  } else if (surfaceTone > 1.5) {
    color = mix(vec3(0.17, 0.40, 1.0), vec3(0.26, 1.0, 0.54), smoothstep(0.28, 0.80, grain));
  } else if (surfaceTone > 0.5) {
    color = routeColor(returnRange + (grain - 0.5) * 0.64);
  }
  color = mix(color, vec3(0.84, 0.96, 1.0), 0.17 * glow * core);
  float intensity = pow(signalStrength, 0.72);
  gl_FragColor = vec4(color, min(1.0, intensity * (core + 0.40 * glow * halo)));
}
