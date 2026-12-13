import * as React from 'react'

export type InkSplashState = 'in' | 'out'

export interface InkSplashOverlayProps {
  /** 'in' splashes ink to cover the viewport; 'out' wipes ink away with liquid waves */
  state: InkSplashState
  /** Hex color for the ink (e.g. "#e85324") */
  color: string
  /** Seed counter incremented per tap so each splash has a fresh organic pattern & start corner */
  seed?: number
  /** Duration of the splash-in phase in ms (default 460) */
  durationInMs?: number
  /** Duration of the wipe-out phase in ms (default 780) */
  durationOutMs?: number
  /** Fired once the 'in' splash covers the entire viewport */
  onInComplete?: () => void
  /** Fired once the 'out' wipe finishes completely */
  onOutComplete?: () => void
  className?: string
}

const START_POSITIONS: ReadonlyArray<readonly [number, number]> = [
  [0, 0.5],
  [0.5, 0.5],
  [-0.5, 0.5],
  [0.5, -0.5],
  [-0.5, -0.5],
]

const VERTEX_SHADER_V1 = `
attribute vec3 position;
attribute vec2 uv;
varying vec2 v_uv;
void main() {
  gl_Position = vec4(position, 1.0);
  v_uv = uv;
}
`

const VERTEX_SHADER_V2 = `#version 300 es
in vec3 position;
in vec2 uv;
out vec2 v_uv;
void main() {
  gl_Position = vec4(position, 1.0);
  v_uv = uv;
}
`

// Simplex-noise organic ink splash & liquid swipe shader adapted from splatoon-ui (MIT)
// Simplex noise by Ian McEwan, Ashima Arts (MIT)
const FRAGMENT_SHADER_V1 = `
precision highp float;

vec3 mod289(vec3 x) {
  return x - floor(x * (1.0 / 289.0)) * 289.0;
}

vec2 mod289(vec2 x) {
  return x - floor(x * (1.0 / 289.0)) * 289.0;
}

vec3 permute(vec3 x) {
  return mod289(((x * 34.0) + 1.0) * x);
}

float snoise(vec2 v) {
  const vec4 C = vec4(
    0.211324865405187,
    0.366025403784439,
    -0.577350269189626,
    0.024390243902439
  );
  vec2 i = floor(v + dot(v, C.yy));
  vec2 x0 = v - i + dot(i, C.xx);

  vec2 i1 = (x0.x > x0.y) ? vec2(1.0, 0.0) : vec2(0.0, 1.0);
  vec4 x12 = x0.xyxy + C.xxzz;
  x12.xy -= i1;

  i = mod289(i);
  vec3 p = permute(
    permute(i.y + vec3(0.0, i1.y, 1.0)) + i.x + vec3(0.0, i1.x, 1.0)
  );

  vec3 m = max(0.5 - vec3(dot(x0, x0), dot(x12.xy, x12.xy), dot(x12.zw, x12.zw)), 0.0);
  m = m * m;
  m = m * m;

  vec3 x = 2.0 * fract(p * C.www) - 1.0;
  vec3 h = abs(x) - 0.5;
  vec3 ox = floor(x + 0.5);
  vec3 a0 = x - ox;

  m *= 1.79284291400159 - 0.85373472095314 * (a0 * a0 + h * h);

  vec3 g;
  g.x = a0.x * x0.x + h.x * x0.y;
  g.yz = a0.yz * x12.xz + h.yz * x12.yw;
  return 130.0 * dot(m, g);
}

uniform vec3 u_color;
uniform float u_progress;
uniform float u_noiseSize;
uniform float u_noiseY;
uniform float u_seed;
uniform vec2 u_resolution;
uniform vec2 u_start;
uniform bool u_animatingOut;

varying vec2 v_uv;

vec2 getScreenSpace() {
  return (gl_FragCoord.xy - 0.5 * u_resolution.xy) / min(u_resolution.y, u_resolution.x);
}

float circle(vec2 _uv, float _radius, vec2 _pos) {
  vec2 mx = u_resolution.xy / min(u_resolution.y, u_resolution.x);
  float dist = length(_uv - mx * _pos) - max(mx.x, mx.y) * _radius;
  return smoothstep(0.4 * u_progress, -0.4, dist) + (1.0 * smoothstep(0.9, 1.0, u_progress));
}

float swipe(float _ny, float _progress) {
  float band = 0.34;
  float edge = _progress * (1.0 + band);
  return smoothstep(_ny, _ny + band, edge);
}

float inkMask(float n, float c) {
  if (c <= 0.0) return 0.0;
  if (c >= 1.0) return 1.0;
  return step(n, c);
}

void main() {
  vec2 uv = getScreenSpace();
  float ny = gl_FragCoord.y / max(u_resolution.y, 1.0);
  vec2 pos = mix(u_start, vec2(0.0, 0.0), u_progress);

  float c = u_animatingOut ? swipe(ny, u_progress) : circle(uv, 0.8 * u_progress, pos);
  float c2 = u_animatingOut
    ? swipe(ny, min(1.0, u_progress * 1.06))
    : circle(uv, 0.9 * u_progress, pos);
  float c3 = u_animatingOut ? 0.0 : circle(uv, 0.95 * u_progress, pos);

  float noiseSize = u_animatingOut ? u_noiseSize * 2.0 : u_noiseSize;
  vec2 noisePos = vec2(uv.x, uv.y + u_noiseY);
  float n = (snoise((noisePos + u_seed) * noiseSize) + 1.0) * 0.5;

  vec4 shadow = vec4(vec3(0.0), inkMask(n, c3) * 0.22);
  vec4 altColor = vec4(min(u_color * 1.18, vec3(1.0)), inkMask(n, c2));
  vec4 topColor = vec4(u_color, inkMask(n, c));

  vec4 layers = mix(altColor, topColor, topColor.a);
  layers = mix(shadow, layers, layers.a);
  // Premultiplied alpha output
  gl_FragColor = vec4(layers.rgb * layers.a, layers.a);
}
`

const FRAGMENT_SHADER_V2 = `#version 300 es
${FRAGMENT_SHADER_V1.replace('varying vec2 v_uv;', 'in vec2 v_uv;\nout vec4 outColor;').replace(/gl_FragColor/g, 'outColor')}`

function isWebGl2(gl: WebGLRenderingContext | WebGL2RenderingContext): boolean {
  return typeof WebGL2RenderingContext !== 'undefined' && gl instanceof WebGL2RenderingContext
}

function compileShader(
  gl: WebGLRenderingContext | WebGL2RenderingContext,
  type: number,
  source: string
): WebGLShader | null {
  const shader = gl.createShader(type)
  if (!shader) return null
  gl.shaderSource(shader, source)
  gl.compileShader(shader)
  if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
    gl.deleteShader(shader)
    return null
  }
  return shader
}

function linkProgram(
  gl: WebGLRenderingContext | WebGL2RenderingContext,
  vs: WebGLShader,
  fs: WebGLShader
): WebGLProgram | null {
  const program = gl.createProgram()
  if (!program) return null
  gl.attachShader(program, vs)
  gl.attachShader(program, fs)
  gl.linkProgram(program)
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
    gl.deleteProgram(program)
    return null
  }
  return program
}

function hexToRgb01(hex: string): [number, number, number] {
  const clean = hex.replace('#', '').trim()
  if (clean.length === 3) {
    const r = parseInt(clean[0] + clean[0], 16) / 255
    const g = parseInt(clean[1] + clean[1], 16) / 255
    const b = parseInt(clean[2] + clean[2], 16) / 255
    return [r, g, b]
  }
  if (clean.length >= 6) {
    const r = parseInt(clean.slice(0, 2), 16) / 255
    const g = parseInt(clean.slice(2, 4), 16) / 255
    const b = parseInt(clean.slice(4, 6), 16) / 255
    return [r, g, b]
  }
  return [0.27, 0.39, 0.92]
}

interface UniformMap {
  u_resolution: WebGLUniformLocation | null
  u_color: WebGLUniformLocation | null
  u_progress: WebGLUniformLocation | null
  u_noiseSize: WebGLUniformLocation | null
  u_noiseY: WebGLUniformLocation | null
  u_seed: WebGLUniformLocation | null
  u_start: WebGLUniformLocation | null
  u_animatingOut: WebGLUniformLocation | null
}

/**
 * Full-screen Splatoon-style WebGL ink splash page transition overlay.
 * Splashes in while loading (`state="in"`) and wipes cleanly away (`state="out"`) when verified.
 */
export function InkSplashOverlay({
  state,
  color,
  seed = 0,
  durationInMs = 460,
  durationOutMs = 780,
  onInComplete,
  onOutComplete,
  className = '',
}: InkSplashOverlayProps) {
  const containerRef = React.useRef<HTMLDivElement | null>(null)
  const canvasRef = React.useRef<HTMLCanvasElement | null>(null)
  const glRef = React.useRef<WebGLRenderingContext | WebGL2RenderingContext | null>(null)
  const programRef = React.useRef<WebGLProgram | null>(null)
  const uniformsRef = React.useRef<UniformMap | null>(null)
  const validRef = React.useRef(false)
  const progressRef = React.useRef(0.12)
  const noiseYRef = React.useRef(0)
  const animatingOutRef = React.useRef(false)
  const colorRef = React.useRef(color)
  const seedRef = React.useRef(seed)
  const startPosRef = React.useRef<readonly [number, number]>(
    START_POSITIONS[seed % START_POSITIONS.length]
  )
  const onInCompleteRef = React.useRef(onInComplete)
  const onOutCompleteRef = React.useRef(onOutComplete)
  const [fallbackMode, setFallbackMode] = React.useState(false)

  colorRef.current = color
  onInCompleteRef.current = onInComplete
  onOutCompleteRef.current = onOutComplete

  const drawFrame = React.useCallback(() => {
    const gl = glRef.current
    const program = programRef.current
    const uniforms = uniformsRef.current
    const canvas = canvasRef.current
    if (!validRef.current || !gl || !program || !uniforms || !canvas) return

    gl.useProgram(program)
    gl.uniform2f(uniforms.u_resolution, canvas.width, canvas.height)
    const [r, g, b] = hexToRgb01(colorRef.current)
    gl.uniform3f(uniforms.u_color, r, g, b)
    gl.uniform1f(uniforms.u_progress, progressRef.current)
    gl.uniform1f(uniforms.u_seed, seedRef.current)
    gl.uniform1f(uniforms.u_noiseSize, 1)
    gl.uniform2f(uniforms.u_start, startPosRef.current[0], startPosRef.current[1])
    gl.uniform1f(uniforms.u_noiseY, noiseYRef.current)
    gl.uniform1i(uniforms.u_animatingOut, animatingOutRef.current ? 1 : 0)

    gl.disable(gl.BLEND)
    gl.clearColor(0, 0, 0, 0)
    gl.clear(gl.COLOR_BUFFER_BIT)
    gl.drawArrays(gl.TRIANGLES, 0, 3)
  }, [])

  // Initialize WebGL context and full-screen triangle shader once
  React.useEffect(() => {
    const prefersReducedMotion =
      typeof window !== 'undefined' &&
      typeof window.matchMedia === 'function' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches

    if (prefersReducedMotion) {
      setFallbackMode(true)
      return
    }

    const canvas = canvasRef.current
    const container = containerRef.current
    if (!canvas || !container) return

    const attrs: WebGLContextAttributes = {
      alpha: true,
      depth: false,
      stencil: false,
      antialias: false,
      premultipliedAlpha: true,
      preserveDrawingBuffer: false,
      powerPreference: 'default',
    }
    const gl = canvas.getContext('webgl2', attrs) ?? canvas.getContext('webgl', attrs)
    if (!gl) {
      setFallbackMode(true)
      return
    }

    const useV2 = isWebGl2(gl)
    const vs = compileShader(gl, gl.VERTEX_SHADER, useV2 ? VERTEX_SHADER_V2 : VERTEX_SHADER_V1)
    const fs = compileShader(
      gl,
      gl.FRAGMENT_SHADER,
      useV2 ? FRAGMENT_SHADER_V2 : FRAGMENT_SHADER_V1
    )
    if (!vs || !fs) {
      if (vs) gl.deleteShader(vs)
      if (fs) gl.deleteShader(fs)
      setFallbackMode(true)
      return
    }

    const program = linkProgram(gl, vs, fs)
    if (!program) {
      gl.deleteShader(vs)
      gl.deleteShader(fs)
      setFallbackMode(true)
      return
    }

    const positionBuffer = gl.createBuffer()
    gl.bindBuffer(gl.ARRAY_BUFFER, positionBuffer)
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW)
    const posLoc = gl.getAttribLocation(program, 'position')
    gl.enableVertexAttribArray(posLoc)
    gl.vertexAttribPointer(posLoc, 2, gl.FLOAT, false, 0, 0)

    const uvBuffer = gl.createBuffer()
    gl.bindBuffer(gl.ARRAY_BUFFER, uvBuffer)
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([0, 0, 2, 0, 0, 2]), gl.STATIC_DRAW)
    const uvLoc = gl.getAttribLocation(program, 'uv')
    if (uvLoc >= 0) {
      gl.enableVertexAttribArray(uvLoc)
      gl.vertexAttribPointer(uvLoc, 2, gl.FLOAT, false, 0, 0)
    }

    uniformsRef.current = {
      u_resolution: gl.getUniformLocation(program, 'u_resolution'),
      u_color: gl.getUniformLocation(program, 'u_color'),
      u_progress: gl.getUniformLocation(program, 'u_progress'),
      u_noiseSize: gl.getUniformLocation(program, 'u_noiseSize'),
      u_noiseY: gl.getUniformLocation(program, 'u_noiseY'),
      u_seed: gl.getUniformLocation(program, 'u_seed'),
      u_start: gl.getUniformLocation(program, 'u_start'),
      u_animatingOut: gl.getUniformLocation(program, 'u_animatingOut'),
    }
    glRef.current = gl
    programRef.current = program
    validRef.current = true

    const syncSize = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2)
      const w = Math.max(1, Math.round(container.clientWidth * dpr))
      const h = Math.max(1, Math.round(container.clientHeight * dpr))
      if (canvas.width !== w || canvas.height !== h) {
        canvas.width = w
        canvas.height = h
        gl.viewport(0, 0, w, h)
        drawFrame()
      }
    }

    syncSize()
    let ro: ResizeObserver | null = null
    if (typeof ResizeObserver !== 'undefined') {
      ro = new ResizeObserver(syncSize)
      ro.observe(container)
    }
    window.addEventListener('resize', syncSize)

    return () => {
      ro?.disconnect()
      window.removeEventListener('resize', syncSize)
      validRef.current = false
      glRef.current = null
      programRef.current = null
      uniformsRef.current = null
      gl.deleteShader(vs)
      gl.deleteShader(fs)
      gl.deleteProgram(program)
      gl.deleteBuffer(positionBuffer)
      gl.deleteBuffer(uvBuffer)
    }
  }, [drawFrame])

  // Drive splash-in ('in') and liquid wipe-out ('out') tweens
  React.useEffect(() => {
    if (fallbackMode) {
      if (state === 'in') {
        const timer = window.setTimeout(() => {
          onInCompleteRef.current?.()
        }, 0)
        return () => window.clearTimeout(timer)
      }
      if (state === 'out') {
        const timer = window.setTimeout(() => {
          onOutCompleteRef.current?.()
        }, 260)
        return () => window.clearTimeout(timer)
      }
      return
    }

    const isOpening = state === 'in'
    animatingOutRef.current = !isOpening
    if (isOpening) {
      seedRef.current = seed
      startPosRef.current = START_POSITIONS[seed % START_POSITIONS.length]
      noiseYRef.current = 0
    }

    const startVal = isOpening ? 0.12 : Math.max(0.25, progressRef.current)
    const endVal = isOpening ? 1 : 0
    const duration = isOpening ? durationInMs : durationOutMs

    let rafId = 0
    let startTime: number | null = null
    let finished = false

    const tick = (now: number) => {
      if (startTime === null) startTime = now
      const elapsed = now - startTime
      const rawT = Math.min(1, elapsed / duration)
      const easedT = isOpening ? rawT : rawT * rawT * (3 - 2 * rawT)
      const nextProgress = startVal + (endVal - startVal) * easedT
      progressRef.current = nextProgress
      noiseYRef.current = isOpening ? 0 : 1.6 * (1 - nextProgress)

      drawFrame()

      if (rawT < 1) {
        rafId = window.requestAnimationFrame(tick)
      } else if (!finished) {
        finished = true
        if (isOpening) {
          onInCompleteRef.current?.()
        } else {
          onOutCompleteRef.current?.()
        }
      }
    }

    rafId = window.requestAnimationFrame(tick)
    return () => window.cancelAnimationFrame(rafId)
  }, [state, seed, durationInMs, durationOutMs, fallbackMode, drawFrame])

  // Redraw immediately if theme color toggles while resting full-screen
  React.useEffect(() => {
    if (!fallbackMode) {
      drawFrame()
    }
  }, [color, fallbackMode, drawFrame])

  if (fallbackMode) {
    return (
      <div
        aria-hidden="true"
        className={`pointer-events-none fixed inset-0 transition-opacity duration-250 ease-out ${className}`}
        style={{
          backgroundColor: color,
          opacity: state === 'in' ? 1 : 0,
        }}
      />
    )
  }

  return (
    <div
      ref={containerRef}
      aria-hidden="true"
      className={`pointer-events-none fixed inset-0 ${className}`}
    >
      <canvas
        ref={canvasRef}
        className="pointer-events-none block h-full w-full"
      />
    </div>
  )
}
