attribute vec4 variation;
attribute vec2 toneAndSeed;
uniform float pixelRatio;
uniform vec3 origin;
uniform float elapsed;
uniform float held;
uniform float strength;
uniform float radius;
uniform float speed;
uniform float fade;
uniform float edgeWidth;
uniform float arrivalDelay;
varying float signalStrength;
varying float returnRange;
varying float surfaceTone;
varying float waveCrest;
varying vec2 grainAndGlow;

void main() {
  vec3 incident = origin - position;
  float distance = length(incident);
  float normalizedRange = min(distance / radius, 1.0);
  float tone = toneAndSeed.x;
  float seed = toneAndSeed.y;
  float timing = fract(seed * 59.721);
  float dropout = fract(seed * 193.827);
  float glow = smoothstep(0.61, 1.15, variation.y) * (0.45 + 0.55 * fract(seed * 92.183));
  float age = elapsed - distance / speed - timing * arrivalDelay;
  float duration = fade * variation.w;
  float retention = mix(1.0, tone > 2.5 ? 0.86 : 0.57, smoothstep(0.16, 1.0, normalizedRange));

  if ((held < 0.5 && (age <= 0.0 || age >= duration)) || dropout > retention) {
    gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
    gl_PointSize = 1.0;
    signalStrength = 0.0;
    return;
  }

  float angle = dot(normal, incident / max(distance, 0.001));
  float facing = tone > 1.5 && tone < 2.5 ? abs(angle) : max(angle, 0.0);
  float reflection = mix(0.42, 1.0, sqrt(facing));
  float attenuation = mix(1.0, 0.22, normalizedRange / (0.48 + 0.52 * normalizedRange));
  float frontAge = age / edgeWidth;
  float crest = smoothstep(0.0, 0.26, frontAge) * (1.0 - smoothstep(0.3, 1.4, frontAge));
  float trail = smoothstep(0.0, 0.28, frontAge) * pow(clamp(1.0 - age / duration, 0.0, 1.0), 2.05);
  float envelope = 0.65 * crest * (1.0 - age / duration) + trail * 0.47;
  if (held > 0.5) {
    crest = 0.0;
    envelope = 0.46 * (1.0 - smoothstep(0.78, 1.0, normalizedRange));
  }
  signalStrength = strength * reflection * attenuation * envelope * variation.y * variation.z;
  returnRange = distance;
  surfaceTone = tone;
  waveCrest = crest;
  grainAndGlow = vec2(fract(seed * 31.417), glow);

  vec4 viewPosition = modelViewMatrix * vec4(position, 1.0);
  gl_Position = projectionMatrix * viewPosition;
  float pointSize = variation.x * clamp(13.0 / max(0.01, -viewPosition.z), 2.1, 7.5);
  gl_PointSize = max(1.0, pixelRatio * min(pointSize, 12.0));
}
