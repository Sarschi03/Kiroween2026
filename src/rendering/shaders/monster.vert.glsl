attribute vec2 grain;
uniform float clock;
uniform float pixelRatio;
uniform float stride;
uniform float walking;
varying vec3 signature;

void main() {
  float phase = dot(modelMatrix[3].xz, vec2(0.37, 0.73));
  float sway = sin((clock * 1.43) + phase) - sin(phase);
  vec3 pose = position;
  pose.x += sway * min(0.025, position.y * 0.011);
  pose.z += sway * smoothstep(0.0, 1.7, position.y) * (0.014 + position.z * 0.012);
  float leg = 1.0 - smoothstep(0.07, 0.70, position.y);
  float phaseOffset = position.x < 0.0 ? 0.0 : 3.14159;
  float stepCycle = stride * 8.5 + phaseOffset + position.z * 2.3;
  pose.z += walking * leg * 0.115 * sin(stepCycle);
  pose.y += walking * leg * 0.075 * max(0.0, cos(stepCycle));
  vec4 viewPosition = modelViewMatrix * vec4(pose, 1.0);
  gl_Position = projectionMatrix * viewPosition;

  float distanceToCamera = length(viewPosition.xyz);
  float size = 0.56 + 1.12 * pow(grain.x, 4.0);
  gl_PointSize = pixelRatio * clamp(size * 14.0 / max(1.2, -viewPosition.z), 1.25, 7.0);

  float falloff = (1.0 - smoothstep(7.0, 16.0, distanceToCamera))
    * smoothstep(0.22, 0.65, distanceToCamera);
  signature = vec3(grain.x, grain.y, falloff);
}
