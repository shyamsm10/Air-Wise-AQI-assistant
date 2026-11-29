import { useEffect, useRef } from 'react'
import { useReducedMotion } from 'framer-motion'

const VERTEX_SHADER = `
attribute vec2 a_pos;
varying vec2 v_uv;
void main() {
  v_uv = a_pos * 0.5 + 0.5;
  gl_Position = vec4(a_pos, 0.0, 1.0);
}
`

// Ray-projected luminous curved ribbon shader inside a 3D glass sphere (AirWise Emerald Palette)
const FRAGMENT_SHADER = `
precision highp float;
varying vec2 v_uv;
uniform float u_time;
uniform float u_speed;
uniform float u_intensity;
uniform vec2 u_look;

mat3 rotY(float a) {
  float c = cos(a), s = sin(a);
  return mat3(c, 0.0, s, 0.0, 1.0, 0.0, -s, 0.0, c);
}

mat3 rotX(float a) {
  float c = cos(a), s = sin(a);
  return mat3(1.0, 0.0, 0.0, 0.0, c, -s, 0.0, s, c);
}

mat3 rotZ(float a) {
  float c = cos(a), s = sin(a);
  return mat3(c, -s, 0.0, s, c, 0.0, 0.0, 0.0, 1.0);
}

float band(vec3 n, float phase, float tilt, float freq, float amp) {
  float theta = atan(n.z, n.x);
  float wave = sin(theta * freq + phase) * amp + cos(theta * (freq + 1.0) - phase * 0.7) * (amp * 0.45);
  float d = n.y - (tilt + wave);
  float sharp = exp(min(d, 0.0) * 52.0) * smoothstep(-0.32, 0.02, d);
  float soft = exp(-max(d, 0.0) * 5.2) * 0.58;
  return sharp + soft;
}

void main() {
  vec2 p = (v_uv - 0.5) * 2.15;
  float r2 = dot(p, p);
  float r = sqrt(r2);

  // Outer ambient emerald aura
  float aura = exp(-max(r - 0.85, 0.0) * 3.8) * (0.28 + 0.12 * u_intensity);
  vec3 bgGlow = vec3(0.0, 0.42, 0.36) * aura;

  if (r > 1.02) {
    gl_FragColor = vec4(bgGlow, aura);
    return;
  }

  float edge = 1.0 - smoothstep(0.95, 1.0, r);
  float z = sqrt(max(0.0, 1.0 - min(r2, 0.999)));
  vec3 normal = normalize(vec3(p.x, p.y, z));

  float t = u_time;
  mat3 spin =
    rotY(t * 0.36 * u_speed + u_look.x * 0.42) *
    rotX(0.32 + sin(t * 0.25) * 0.18 + u_look.y * 0.35) *
    rotZ(sin(t * 0.18) * 0.22);

  vec3 q = spin * normal;
  vec3 q2 = rotZ(1.05) * rotY(-t * 0.28 * u_speed) * normal;
  vec3 q3 = rotX(-0.85) * rotY(t * 0.21 * u_speed) * normal;

  float b1 = band(q,  t * 0.9 * u_speed,  0.08, 2.0, 0.26);
  float b2 = band(q2, t * 0.7 * u_speed + 1.8, -0.14, 3.0, 0.21);
  float b3 = band(q3, -t * 0.6 * u_speed + 3.2, 0.22, 2.0, 0.18);

  // Fresnel rim inside glass sphere
  float fresnel = pow(1.0 - max(normal.z, 0.0), 2.6);

  // AirWise emerald / mint botanical spectrum
  vec3 deepCore   = vec3(0.008, 0.06, 0.052);   // deep pine black-teal
  vec3 midTeal    = vec3(0.0, 0.408, 0.373);    // #00685f
  vec3 brightMint = vec3(0.306, 0.871, 0.639);  // #4edea3
  vec3 crestGlow  = vec3(0.435, 0.984, 0.745);  // #6ffbbe
  vec3 iceRim     = vec3(0.957, 1.0, 0.988);    // #f4fffc

  vec3 col = deepCore;
  col += midTeal * (0.55 + b3 * 0.85);
  col += brightMint * (b1 * 0.68 + b2 * 0.54);
  col += crestGlow * (pow(b1, 1.8) * 0.55 + pow(b2, 1.8) * 0.42 + fresnel * 0.45);
  col += iceRim * (pow(b1, 3.4) * 0.48 + pow(b2, 3.6) * 0.34 + fresnel * 0.28);

  // Top-left subtle glass specular reflection
  vec2 specPos = p - vec2(-0.34, 0.38);
  float spec = exp(-dot(specPos, specPos) * 8.5) * 0.28;
  col += iceRim * spec;

  float alpha = clamp(max(edge * 0.98, aura), 0.0, 1.0);
  vec3 finalCol = mix(bgGlow, col, edge);
  gl_FragColor = vec4(finalCol, alpha);
}
`

function compileShader(gl, type, src) {
  const shader = gl.createShader(type)
  if (!shader) return null
  gl.shaderSource(shader, src)
  gl.compileShader(shader)
  if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
    gl.deleteShader(shader)
    return null
  }
  return shader
}

/**
 * Cheese-AI inspired 3D WebGL luminous ribbon sphere adapted into AirWise emerald green.
 * Automatically falls back to a smooth Canvas 2D renderer if WebGL is unavailable.
 */
export function AirWiseOrb({
  size = 160,
  state = 'idle',
  interactive = false,
  className = '',
}) {
  const canvasRef = useRef(null)
  const pointerRef = useRef({ x: 0, y: 0, tx: 0, ty: 0 })
  const stateRef = useRef(state)
  const reduceMotion = useReducedMotion()

  useEffect(() => {
    stateRef.current = state
  }, [state])

  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return undefined

    const dpr = Math.min(window.devicePixelRatio || 1, 2)
    canvas.width = size * dpr
    canvas.height = size * dpr

    const gl = canvas.getContext('webgl', { alpha: true, antialias: true, premultipliedAlpha: false })
    let rafId = 0
    const start = performance.now()
    let smoothedSpeed = 1
    let smoothedIntensity = 0.25

    if (gl) {
      const vs = compileShader(gl, gl.VERTEX_SHADER, VERTEX_SHADER)
      const fs = compileShader(gl, gl.FRAGMENT_SHADER, FRAGMENT_SHADER)
      const program = vs && fs ? gl.createProgram() : null

      if (program) {
        gl.attachShader(program, vs)
        gl.attachShader(program, fs)
        gl.linkProgram(program)

        if (gl.getProgramParameter(program, gl.LINK_STATUS)) {
          gl.useProgram(program)
          const buf = gl.createBuffer()
          gl.bindBuffer(gl.ARRAY_BUFFER, buf)
          gl.bufferData(
            gl.ARRAY_BUFFER,
            new Float32Array([-1, -1, 1, -1, -1, 1, -1, 1, 1, -1, 1, 1]),
            gl.STATIC_DRAW
          )
          const posLoc = gl.getAttribLocation(program, 'a_pos')
          gl.enableVertexAttribArray(posLoc)
          gl.vertexAttribPointer(posLoc, 2, gl.FLOAT, false, 0, 0)

          const uTime = gl.getUniformLocation(program, 'u_time')
          const uSpeed = gl.getUniformLocation(program, 'u_speed')
          const uIntensity = gl.getUniformLocation(program, 'u_intensity')
          const uLook = gl.getUniformLocation(program, 'u_look')

          gl.viewport(0, 0, canvas.width, canvas.height)
          gl.enable(gl.BLEND)
          gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA)

          const renderWebGL = now => {
            const elapsed = (now - start) * 0.001
            const mode = stateRef.current
            const targetSpeed = mode === 'thinking' || mode === 'search' ? 2.4 : mode === 'listening' ? 1.65 : 1.0
            const targetInt = mode === 'thinking' || mode === 'search' ? 1.0 : mode === 'listening' ? 0.65 : 0.25
            smoothedSpeed += (targetSpeed - smoothedSpeed) * 0.06
            smoothedIntensity += (targetInt - smoothedIntensity) * 0.08

            const ptr = pointerRef.current
            ptr.x += (ptr.tx - ptr.x) * 0.08
            ptr.y += (ptr.ty - ptr.y) * 0.08

            gl.clearColor(0, 0, 0, 0)
            gl.clear(gl.COLOR_BUFFER_BIT)
            gl.uniform1f(uTime, elapsed)
            gl.uniform1f(uSpeed, smoothedSpeed)
            gl.uniform1f(uIntensity, smoothedIntensity)
            gl.uniform2f(uLook, ptr.x, ptr.y)
            gl.drawArrays(gl.TRIANGLES, 0, 6)

            if (!reduceMotion) {
              rafId = requestAnimationFrame(renderWebGL)
            }
          }

          rafId = requestAnimationFrame(renderWebGL)
          return () => {
            cancelAnimationFrame(rafId)
            gl.deleteProgram(program)
            gl.deleteShader(vs)
            gl.deleteShader(fs)
            gl.deleteBuffer(buf)
          }
        }
      }
    }

    // Canvas 2D fallback if WebGL context is disabled
    const ctx = canvas.getContext('2d')
    if (!ctx) return undefined

    const renderFallback = now => {
      const elapsed = (now - start) * 0.001
      const mode = stateRef.current
      const speed = mode === 'thinking' || mode === 'search' ? 2.2 : 1.0
      const t = elapsed * speed

      ctx.save()
      ctx.scale(dpr, dpr)
      ctx.clearRect(0, 0, size, size)

      const cx = size / 2
      const cy = size / 2
      const r = size * 0.44

      ctx.save()
      ctx.beginPath()
      ctx.arc(cx, cy, r, 0, Math.PI * 2)
      ctx.clip()

      const core = ctx.createRadialGradient(cx, cy, r * 0.1, cx, cy, r)
      core.addColorStop(0, '#042520')
      core.addColorStop(0.65, '#00685f')
      core.addColorStop(1, '#4edea3')
      ctx.fillStyle = core
      ctx.fillRect(0, 0, size, size)

      ctx.globalCompositeOperation = 'screen'
      for (let i = 0; i < 3; i += 1) {
        ctx.beginPath()
        for (let step = 0; step <= 40; step += 1) {
          const x = cx - r + (step / 40) * r * 2
          const y = cy + Math.sin(step * 0.25 + t + i * 2) * r * 0.34
          if (step === 0) ctx.moveTo(x, y)
          else ctx.lineTo(x, y)
        }
        ctx.strokeStyle = i === 0 ? 'rgba(244, 255, 252, 0.7)' : 'rgba(111, 251, 190, 0.55)'
        ctx.lineWidth = Math.max(1.5, r * 0.04)
        ctx.stroke()
      }
      ctx.restore()
      ctx.restore()

      if (!reduceMotion) {
        rafId = requestAnimationFrame(renderFallback)
      }
    }

    rafId = requestAnimationFrame(renderFallback)
    return () => cancelAnimationFrame(rafId)
  }, [size, reduceMotion])

  const handleMove = e => {
    if (!interactive) return
    const rect = e.currentTarget.getBoundingClientRect()
    pointerRef.current.tx = ((e.clientX - rect.left) / rect.width - 0.5) * 2
    pointerRef.current.ty = -((e.clientY - rect.top) / rect.height - 0.5) * 2
  }

  const handleLeave = () => {
    pointerRef.current.tx = 0
    pointerRef.current.ty = 0
  }

  return (
    <div
      className={`relative inline-flex items-center justify-center select-none ${className}`}
      style={{ width: size, height: size }}
      onMouseMove={handleMove}
      onMouseLeave={handleLeave}
      aria-hidden="true"
    >
      <canvas ref={canvasRef} style={{ width: size, height: size }} className="block rounded-full" />
    </div>
  )
}
