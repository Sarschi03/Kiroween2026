varying vec3 signature;
uniform float visibility;

void main() {
  if (visibility <= 0.0) discard;

  float distanceToCenter = length(gl_PointCoord - 0.5);
  float core = 1.0 - smoothstep(0.13, 0.45, distanceToCenter);
  float halo = 1.0 - smoothstep(0.17, 0.50, distanceToCenter);
  float heat = pow(signature.x, 2.2);
  vec3 color = mix(vec3(0.58, 0.009, 0.054), vec3(1.0, 0.11, 0.20), heat);
  float alpha = signature.z * visibility
    * (0.24 + heat * 0.5 + signature.y * 0.24)
    * (core + heat * 0.18 * halo);
  if (alpha < 0.014) discard;
  gl_FragColor = vec4(color, alpha);
}
