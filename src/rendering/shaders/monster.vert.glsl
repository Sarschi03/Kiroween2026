attribute vec2 grain;
attribute float legPhase;
uniform float clock;
uniform float pixelRatio;
uniform float stride;
uniform float walking;
uniform float motion;
varying vec3 signature;

void main() {
  float gait = stride * 10.5;
  float moving = walking * motion;
  float torso = smoothstep(0.40, 1.80, position.y);
  float head = smoothstep(1.60, 2.80, position.y);

  // Blend across the centre so neighbouring surface points stay connected.
  // Alternating motion grows only toward the limbs, away from the spine.
  float side = 2.0 * smoothstep(-0.22, 0.22, position.x) - 1.0;
  float outerLimb = smoothstep(0.14, 0.48, abs(position.x));
  float leg = (1.0 - smoothstep(0.04, 0.82, position.y)) * outerLimb;
  float arm = smoothstep(0.28, 0.62, abs(position.x))
    * smoothstep(0.55, 1.05, position.y);
  float stepCycle = gait + position.z * 2.0;
  float stepSwing = side * sin(stepCycle);
  float footLift = max(0.0, side * cos(stepCycle));
  float impact = pow(max(0.0, sin(gait * 0.5 + 0.45)), 6.0);

  vec3 pose = position;
  pose.z += moving * leg * 0.15 * stepSwing;
  pose.y += moving * leg * 0.09 * footLift;
  pose.z -= moving * arm * 0.10 * side * sin(gait + 0.7);

  // The chest, shoulders and head share one continuous transform.
  float lean = moving * (0.035 + 0.025 * impact);
  float twist = moving * 0.045 * sin(gait * 0.5);
  float twistWeight = smoothstep(0.35, 1.45, position.y);
  float angle = twist * twistWeight;
  mat2 turn = mat2(cos(angle), -sin(angle), sin(angle), cos(angle));
  pose.xz = turn * pose.xz;
  pose.z += lean * position.y;
  pose.y -= moving * torso * 0.035 * impact;
  pose.x += motion * torso * 0.012 * sin(clock * 0.71);
  pose.y += motion * (torso + head * 0.25) * 0.008 * sin(clock * 1.2);

  // A leg uses the same phase at every joint. Its root stays at the body.
  if (legPhase > 0.0) {
    float cycle = stride * 12.0 + legPhase;
    float extension = smoothstep(0.13, 0.67, abs(position.x));
    float swing = sin(cycle);
    pose = position;
    pose.z += moving * extension * 0.16 * swing;
    pose.y += moving * extension * 0.12 * pow(max(0.0, cos(cycle)), 2.0);
    pose.x += moving * extension * 0.035 * sign(position.x) * swing;
  } else {
    // Smooth, uneven shoulder recoil keeps the humanoid gait connected.
    float recoil = sin(gait * 0.5) * (0.65 + 0.35 * sin(gait * 0.25 + 0.8));
    pose.x += moving * torso * 0.052 * recoil;
    pose.z += moving * torso * 0.05 * impact;
  }

  vec4 viewPosition = modelViewMatrix * vec4(pose, 1.0);
  gl_Position = projectionMatrix * viewPosition;

  float dist = length(viewPosition.xyz);
  float size = 0.56 + 1.3 * pow(grain.x, 3.5);
  gl_PointSize = pixelRatio * clamp(size * 15.0 / max(1.0, -viewPosition.z), 1.5, 8.5);
  float falloff = (1.0 - smoothstep(6.0, 18.0, dist))
    * smoothstep(0.18, 0.60, dist);
  signature = vec3(grain.x, grain.y, falloff);
}
