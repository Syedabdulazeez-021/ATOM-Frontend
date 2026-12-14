import { readSpace } from "@/lib/space";

/**
 * Draws a moving black hole with the graphics card (WebGL 2).
 *
 * Step 1 runs once, spread over many frames: it follows a light ray for every pixel and notes where the
 * ray meets the glowing disk. Gravity bends the rays, which is why the disk also
 * appears above and below the dark centre.
 * Step 2 runs for every frame: it only looks up those points and moves the
 * disk's pattern along, so it is cheap. When ATOM is busy the disk turns faster
 * and shines brighter.
 *
 * Distances are in units of the black hole's radius.
 */

const WIDTH = 1088;
const HEIGHT = 612;
const FRAME_MS = 1000 / 30;
const LOOP_SECONDS = 1400;
const ROWS_PER_FRAME = 6;

const vertexShader = `#version 300 es
void main() {
  vec2 corner = vec2((gl_VertexID << 1) & 2, gl_VertexID & 2);
  gl_Position = vec4(corner * 2.0 - 1.0, 0.0, 1.0);
}`;

const raysShader = `#version 300 es
precision highp float;
layout(location = 0) out vec4 firstHits;
layout(location = 1) out vec4 lastHit;

const vec2 SIZE = vec2(${WIDTH}.0, ${HEIGHT}.0);
const vec3 CAMERA = vec3(0.0, 1.45, -22.0);
const float ZOOM = 1.12;
const float TILT = -0.16;

void main() {
  vec2 s = (gl_FragCoord.xy - SIZE * 0.5) / SIZE.x;
  vec2 view = ZOOM * vec2(s.x * cos(TILT) - s.y * sin(TILT), s.x * sin(TILT) + s.y * cos(TILT));
  vec3 forward = normalize(-CAMERA);
  vec3 up = vec3(0.0, forward.z, -forward.y);
  vec3 position = CAMERA;
  vec3 direction = normalize(forward + up * view.y + vec3(view.x, 0.0, 0.0));
  vec3 spin = cross(position, direction);
  float spinSquared = dot(spin, spin);
  // How far from the centre the ray is aimed. Rays close to 2.6 circle the hole
  // and make a ring thinner than a pixel, so step 2 draws that ring instead.
  float aim = sqrt(spinSquared);
  bool onRing = aim > 2.5 && aim < 2.75;

  vec2 hits[3] = vec2[3](vec2(0.0), vec2(0.0), vec2(0.0));
  int count = 0;
  float captured = 0.0;
  for (int i = 0; i < 900; i++) {
    float r = length(position);
    if (r < 1.0) { captured = 1.0; break; }
    if (r > 40.0 || (r > 24.0 && dot(position, direction) > 0.0)) break;

    float stepSize = clamp((r - 0.9) * 0.06, 0.015, 0.5);
    direction += position * (-1.5 * spinSquared / pow(r, 5.0)) * stepSize;
    vec3 next = position + direction * stepSize;
    bool leaving = dot(position, direction) > 0.0;
    if (position.y * next.y < 0.0 && count < 3 && !(onRing && leaving)) {
      vec3 hit = mix(position, next, position.y / (position.y - next.y));
      float radius = length(hit.xz);
      if (radius > 2.5 && radius < 9.5) hits[count++] = hit.xz;
    }
    position = next;
  }
  firstHits = vec4(hits[0], hits[1]);
  lastHit = vec4(hits[2], captured, aim);
}`;

const diskShader = `#version 300 es
precision highp float;
uniform highp sampler2D firstHits;
uniform highp sampler2D lastHit;
uniform float time;
uniform float glow;
out vec4 color;

const vec2 SIZE = vec2(${WIDTH}.0, ${HEIGHT}.0);
const float INNER = 2.5;
const float OUTER = 9.5;
const float TAU = 6.2831853;
/** Seconds before the pattern is renewed. Without this it would wind up tight. */
const float CYCLE = 5.0;
/** The clock restarts after this many seconds. Everything must line up again by then. */
const float LOOP = ${LOOP_SECONDS}.0;
const int CLUMPS = 11;

float hash(vec2 p) {
  return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453);
}

// Smooth noise that repeats around the disk, so there is no seam.
float noise(float radius, float turn, float repeats) {
  vec2 cell = floor(vec2(radius, turn));
  vec2 f = fract(vec2(radius, turn));
  f = f * f * (3.0 - 2.0 * f);
  float y0 = mod(cell.y, repeats);
  float y1 = mod(cell.y + 1.0, repeats);
  return mix(
    mix(hash(vec2(cell.x, y0)), hash(vec2(cell.x, y1)), f.y),
    mix(hash(vec2(cell.x + 1.0, y0)), hash(vec2(cell.x + 1.0, y1)), f.y),
    f.x);
}

float streaks(float radius, float turns) {
  float fine = 0.42 * noise(radius * 2.6, turns * 13.0, 13.0)
    + 0.28 * noise(radius * 7.0, turns * 22.0, 22.0)
    + 0.18 * noise(radius * 22.0, turns * 30.0, 30.0)
    + 0.12 * noise(radius * 55.0, turns * 48.0, 48.0);
  float clumps = noise(radius * 1.4 + 50.0, turns * 5.0, 5.0);
  return fine * (0.55 + 0.9 * clumps);
}

// Turns per second. The inner disk orbits faster.
float orbitSpeed(float radius) {
  return 0.2 * pow(INNER / radius, 1.5);
}

// Bright clumps of gas with a tail behind them. They make the spin easy to see.
float clumps(float radius, float turns) {
  float sum = 0.0;
  for (int i = 0; i < CLUMPS; i++) {
    float n = float(i);
    float home = 2.9 + 0.55 * n;
    float speed = floor(orbitSpeed(home) * LOOP + 0.5) / LOOP;
    float ahead = fract(turns - n * 0.381966 - speed * time + 0.5) - 0.5;
    float tail = ahead > 0.0 ? 0.03 : 0.16;
    float across = (radius - home) / (0.35 + 0.05 * n);
    sum += exp(-pow(ahead / tail, 2.0) - across * across);
  }
  return sum;
}

void addDisk(vec2 hit, inout vec3 light, inout float through) {
  float radius = length(hit);
  if (radius < INNER) return;
  float along = (radius - INNER) / (OUTER - INNER);
  float angle = atan(hit.y, hit.x) / TAU;
  float turns = angle + 0.8 / sqrt(radius);

  // Two copies of the pattern fade in and out in turn.
  float speed = orbitSpeed(radius);
  float a = fract(time / CYCLE);
  float b = fract(time / CYCLE + 0.5);
  float pattern = mix(
    streaks(radius, turns - speed * (b - 0.5) * CYCLE + 0.37),
    streaks(radius, turns - speed * (a - 0.5) * CYCLE),
    1.0 - abs(2.0 * a - 1.0));

  float edge = smoothstep(0.0, 0.05, along) * pow(1.0 - along, 2.4) * (0.55 + 1.6 * exp(-along * 7.0));
  // Strong streaks and bright clumps, so the spin is easy to watch.
  float density = edge * (0.3 + 0.95 * pow(pattern, 1.5)) * (0.6 + 3.2 * clumps(radius, angle));

  // The side moving towards the camera looks brighter.
  float towards = -hit.x / radius * sqrt(0.5 / (radius - 1.0));
  float beaming = pow(1.0 / (1.0 - towards * 0.68), 3.0);
  float heat = pow(INNER / radius, 1.5) * beaming;
  float warmth = min(1.0, heat * 0.75);
  light += through * density * heat * 1.9
    * vec3(0.78 + 0.12 * warmth, 0.79 + 0.12 * warmth, 0.82 + 0.1 * warmth);
  through *= 1.0 - min(0.92, density * 1.5);
}

void main() {
  ivec2 pixel = ivec2(gl_FragCoord.xy);
  vec4 first = texelFetch(firstHits, pixel, 0);
  vec4 last = texelFetch(lastHit, pixel, 0);
  vec3 light = vec3(0.0);
  float through = 1.0;
  addDisk(first.xy, light, through);
  addDisk(first.zw, light, through);
  addDisk(last.xy, light, through);

  // The photon ring: light that circled the hole before escaping. Thin and
  // bright, a little brighter on the side the disk turns towards us.
  float ring = 0.75 * exp(-pow((last.w - 2.6) / 0.022, 2.0)) + 0.25 * exp(-pow((last.w - 2.67) / 0.05, 2.0));
  float side = clamp(1.0 - 1.6 * (gl_FragCoord.x / SIZE.x - 0.5), 0.35, 1.8);
  light += through * ring * side * vec3(1.05, 1.07, 1.12);
  // A faint haze of scattered light around the hole.
  light += through * 0.08 * exp(-pow((last.w - 3.6) / 2.2, 2.0)) * vec3(0.9, 0.92, 1.0);

  // A slow pulse, like breathing.
  light *= glow + 0.14 * sin(time * TAU / 5.0);

  vec3 rgb = pow(1.0 - exp(-light * 1.25), vec3(1.0 / 1.5));
  // Soften the shadow's rim, so it is not a hard pixel edge.
  float shadow = last.z * (1.0 - smoothstep(2.5, 2.6, last.w));
  float alpha = max(max(shadow, 1.0 - through), max(rgb.r, max(rgb.g, rgb.b)));
  // Fade out before the picture's edges, so it never ends in a hard line.
  vec2 edge = min(gl_FragCoord.xy, SIZE - gl_FragCoord.xy) / SIZE;
  float fade = min(1.0, min(edge.x * 9.0, edge.y * 7.0));
  color = vec4(rgb, alpha) * fade;
}`;

type Renderer = {
  canvas: HTMLCanvasElement;
  show: (onReady: () => void, onLost: () => void) => void;
  hide: () => void;
  release: () => void;
};

/**
 * Setting up takes the graphics card a moment, so a black hole that leaves the
 * page is kept here. The next page shows it again at once, without a hiccup.
 */
let spare: Renderer | null = null;

/** Puts the moving black hole in `container`. Returns how to take it out again,
 * or null if this device can't draw it. */
export function showBlackHole(
  container: HTMLElement,
  onReady: () => void,
  onLost: () => void,
): (() => void) | null {
  const renderer = spare ?? createRenderer();
  spare = null;
  if (!renderer) return null;
  let isLost = false;
  container.append(renderer.canvas);
  renderer.show(onReady, () => {
    isLost = true;
    renderer.canvas.remove();
    onLost();
  });

  return () => {
    renderer.hide();
    renderer.canvas.remove();
    if (isLost) return;
    if (spare) renderer.release();
    else spare = renderer;
  };
}

function createRenderer(): Renderer | null {
  const canvas = document.createElement("canvas");
  canvas.width = WIDTH;
  canvas.height = HEIGHT;
  canvas.className = "absolute inset-0 size-full opacity-0 transition-opacity duration-1000";
  const gl = canvas.getContext("webgl2", { antialias: false, depth: false });
  if (!gl) return null;
  const release = () => gl.getExtension("WEBGL_lose_context")?.loseContext();
  if (!gl.getExtension("EXT_color_buffer_float")) {
    release();
    return null;
  }

  const compiling = gl.getExtension("KHR_parallel_shader_compile");
  const rays = createProgram(gl, raysShader);
  const disk = createProgram(gl, diskShader);
  let frame = 0;
  let isReady = false;
  let nextRow = 0;
  let time: WebGLUniformLocation | null = null;
  let glow: WebGLUniformLocation | null = null;
  let lastDrawn = performance.now();
  let clock = lastDrawn / 1000;
  let energy = 0;
  let onReady = () => {};
  let onLost = () => {};

  /** Does a small piece of the setup per frame, so the page never freezes. */
  function prepare() {
    if (!gl) return;
    const isCompiled = (program: WebGLProgram) =>
      !compiling || gl.getProgramParameter(program, compiling.COMPLETION_STATUS_KHR);
    if (!isCompiled(rays) || !isCompiled(disk)) return;

    if (nextRow === 0) {
      if (!gl.getProgramParameter(rays, gl.LINK_STATUS) || !gl.getProgramParameter(disk, gl.LINK_STATUS)) {
        console.warn("Black hole:", gl.getProgramInfoLog(rays), gl.getProgramInfoLog(disk));
        handleLost();
        return;
      }
      prepareTextures(gl);
      gl.useProgram(rays);
      gl.enable(gl.SCISSOR_TEST);
    }

    // Step 1: where does each light ray meet the disk? A few rows at a time.
    gl.scissor(0, nextRow, WIDTH, ROWS_PER_FRAME);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    nextRow += ROWS_PER_FRAME;
    if (nextRow < HEIGHT) return;

    gl.disable(gl.SCISSOR_TEST);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.useProgram(disk);
    gl.uniform1i(gl.getUniformLocation(disk, "firstHits"), 0);
    gl.uniform1i(gl.getUniformLocation(disk, "lastHit"), 1);
    time = gl.getUniformLocation(disk, "time");
    glow = gl.getUniformLocation(disk, "glow");
    isReady = true;
    reveal();
  }

  /** Step 2: draw the moving disk. */
  function draw(now: number) {
    if (!gl) return;
    // After a pause, carry on from where it stopped.
    const seconds = Math.min(Math.max(now - lastDrawn, 0), 100) / 1000;
    lastDrawn = now;
    // Change speed and brightness little by little, never in one jump.
    const space = readSpace(now);
    energy += (space.energy - energy) * (1 - Math.exp(-seconds / 0.7));
    clock = (clock + seconds * (1 + 1.8 * energy)) % LOOP_SECONDS;
    gl.uniform1f(time, clock);
    gl.uniform1f(glow, 1 + 0.6 * energy + 0.7 * space.flash);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  }

  function reveal() {
    draw(performance.now());
    canvas.style.opacity = "1";
    onReady();
  }

  function loop(now: number) {
    frame = requestAnimationFrame(loop);
    if (!isReady) prepare();
    else if (now - lastDrawn >= FRAME_MS - 2) draw(now);
  }

  // Only work while it can be seen.
  const visibility = new IntersectionObserver((entries) => {
    cancelAnimationFrame(frame);
    if (entries.at(-1)?.isIntersecting) frame = requestAnimationFrame(loop);
  });

  function hide() {
    cancelAnimationFrame(frame);
    visibility.disconnect();
  }
  function handleLost() {
    hide();
    if (spare?.canvas === canvas) spare = null;
    onLost();
  }
  canvas.addEventListener("webglcontextlost", handleLost);

  return {
    canvas,
    show(ready, lost) {
      onReady = ready;
      onLost = lost;
      if (isReady) reveal();
      visibility.observe(canvas);
    },
    hide,
    release,
  };
}

/** Two pictures of numbers that remember where the light rays end up. */
function prepareTextures(gl: WebGL2RenderingContext) {
  gl.viewport(0, 0, WIDTH, HEIGHT);
  gl.bindFramebuffer(gl.FRAMEBUFFER, gl.createFramebuffer());
  for (const unit of [0, 1]) {
    const texture = gl.createTexture();
    gl.activeTexture(gl.TEXTURE0 + unit);
    gl.bindTexture(gl.TEXTURE_2D, texture);
    gl.texStorage2D(gl.TEXTURE_2D, 1, gl.RGBA32F, WIDTH, HEIGHT);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
    const attachment = gl.COLOR_ATTACHMENT0 + unit;
    gl.framebufferTexture2D(gl.FRAMEBUFFER, attachment, gl.TEXTURE_2D, texture, 0);
  }
  gl.drawBuffers([gl.COLOR_ATTACHMENT0, gl.COLOR_ATTACHMENT1]);
}

/** Starts compiling. It finishes in the background. */
function createProgram(gl: WebGL2RenderingContext, fragmentShader: string): WebGLProgram {
  const program = gl.createProgram();
  for (const [type, source] of [
    [gl.VERTEX_SHADER, vertexShader],
    [gl.FRAGMENT_SHADER, fragmentShader],
  ] as const) {
    const shader = gl.createShader(type);
    if (!shader) continue;
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    gl.attachShader(program, shader);
  }
  gl.linkProgram(program);
  return program;
}
