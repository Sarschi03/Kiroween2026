attribute vec2 grain;
attribute float legPhase;
uniform float clock;
uniform float pixelRatio;
uniform float stride;
uniform float walking;
uniform float motion;
uniform float attack;
uniform float contact;
uniform float form;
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
  float swing = side * sin(gait);
  float lift = max(0.0, side * cos(gait));
  float weightShift = sin(gait);
  vec3 pose = position;

  if (form < 0.5 || form == 4.0) {
    float stalker = step(3.5, form);
    float drop = pow(0.5 + 0.5 * cos(gait * 2.0), 5.0);
    // The brute lands heavily. The stalker folds forward and its head hangs back.
    pose.z += moving * torso * (0.07 + stalker * 0.16) * (1.0 - 0.45 * head);
    pose.y -= moving * torso * (0.08 + stalker * 0.16) * drop;
    pose.x += moving * head * (0.028 + stalker * 0.058) * sin(gait * 0.5 + 1.0);
    pose.z -= moving * arm * (0.04 + stalker * 0.12) * side * sin(gait - 0.7);
    // Roll the hips onto the planted foot; the opposite shoulder leads.
    pose.z += moving * (leg * 0.21 * swing - arm * 0.20 * swing);
    pose.y += moving * leg * 0.13 * lift * lift;
    pose.x += moving * torso * 0.045 * weightShift;
    pose.y -= moving * torso * 0.045 * cos(gait) * cos(gait);
    float knee = outerLimb * smoothstep(0.12, 0.5, position.y) * (1.0 - smoothstep(0.55, 1.1, position.y));
    pose.z += moving * knee * 0.15 * lift;
    pose.y += moving * arm * 0.07 * max(-swing, 0.0);
    float twist = moving * 0.10 * weightShift * torso;
    pose.xz = mat2(cos(twist), -sin(twist), sin(twist), cos(twist)) * pose.xz;
  } else if (form < 1.5 || form == 5.0) {
    // A diagonal pair pushes back while the other pair lifts and returns.
    float crawler = step(4.5, form);
    float phase = stride * mix(13.0, 8.5, crawler) + legPhase;
    float extension = legPhase > 0.0 ? smoothstep(0.19, 0.63, abs(position.x))
      * (1.0 - smoothstep(0.35, 0.75, position.y)) : 0.0;
    float raised = max(0.0, cos(phase));
    float knee = smoothstep(0.2, 0.46, abs(position.x)) * (1.0 - smoothstep(0.48, 0.8, abs(position.x)));
    if (legPhase > 0.0) pose.x += moving * sign(position.x) * knee * 0.07 * raised;
    pose.z += moving * extension * 0.14 * sin(phase);
    pose.y += moving * extension * 0.095 * raised * raised;
    float bodyWeight = smoothstep(0.07, 0.32, position.y);
    pose.y += moving * bodyWeight * (1.0 - extension) * 0.027 * sin(2.0 * (phase - legPhase));
    pose.z += moving * bodyWeight * (1.0 - extension) * mix(0.025, 0.085, crawler) * sin(phase - legPhase);
  } else if (form < 2.5) {
    float hop = pow(max(0.0, sin(gait * 0.70)), 1.5);
    pose.y += moving * (0.18 * hop - torso * 0.06 * (1.0 - hop));
    pose.z -= moving * leg * 0.21 * hop;
  } else {
    float fringe = 1.0 - smoothstep(0.3, 1.95, position.y);
    pose.x += moving * fringe * 0.12 * sin(gait * 0.37 - position.y);
    pose.y += moving * 0.055 * sin(gait * 0.44);
  }
  pose.x += motion * torso * 0.012 * sin(clock * 0.71);
  pose.y += motion * (torso + head * 0.25) * 0.008 * sin(clock * 1.2);

  // The feet brace before contact. Use continuous weights across the mesh
  // so the chest, head and jaws stay joined throughout the strike.
  float release = contact * 0.75;
  float brace = smoothstep(0.0, release, attack) * (1.0 - smoothstep(release, contact, attack));
  float thrust = smoothstep(release, contact, attack) * (1.0 - smoothstep(contact, 1.0, attack));
  float support = smoothstep(0.025, (form == 1.0 || form == 5.0) ? 0.35 : 1.2, position.y);
  float lead = (form == 0.0 || form == 4.0) ? arm * smoothstep(-0.2, 0.45, position.x)
    : smoothstep(0.0, 0.8, position.z) * support;
  float extension = (0.32 * support + 0.30 * lead) * motion;
  pose.z += extension * (thrust - 0.46 * brace);
  pose.y += motion * support * (0.08 * thrust - 0.12 * brace);
  float recovery = sin(3.14159 * smoothstep(contact, 1.0, attack));
  float rake = motion * lead * (0.25 * brace - 0.34 * thrust + 0.08 * recovery);
  pose.x += rake;
  pose.y += motion * lead * (0.25 * brace - 0.10 * recovery);
  if (form == 2.0) pose.y += motion * 0.19 * thrust;

  vec4 viewPosition = modelViewMatrix * vec4(pose, 1.0);
  gl_Position = projectionMatrix * viewPosition;

  float dist = length(viewPosition.xyz);
  float size = 0.56 + 1.3 * pow(grain.x, 3.5);
  gl_PointSize = pixelRatio * clamp(size * 15.0 / max(1.0, -viewPosition.z), 1.5, 8.5);
  float falloff = (1.0 - smoothstep(6.0, 18.0, dist))
    * smoothstep(0.18, 0.60, dist);
  signature = vec3(grain.x, grain.y, falloff);
}
