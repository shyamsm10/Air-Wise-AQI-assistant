import { useEffect, useRef } from 'react'
import { useReducedMotion } from 'framer-motion'

const BUDDY_VS = `
attribute vec2 a_pos;
varying vec2 v_uv;
void main() {
  v_uv = a_pos * 0.5 + 0.5;
  gl_Position = vec4(a_pos, 0.0, 1.0);
}
`

// 3D dome-shaded emerald jelly buddy shader inspired by cheese-buddy.js
// Morphs smoothly between organic jelly droplet (idle) and speech bubble squircle with alternating tail (open/answer).
const BUDDY_FS = `
precision highp float;
varying vec2 v_uv;

uniform float u_time;
uniform float u_morph;      // 0.0 = organic jelly blob, 1.0 = speech bubble squircle
uniform float u_tailDir;    // -1.0 .. 1.0 alternating speech bubble tail side
uniform float u_squash;     // spring squash/stretch factor
uniform float u_blink;      // 0.0 = open eyes, 1.0 = closed blink
uniform vec2  u_look;       // cursor tracking vector
uniform float u_hover;      // hover brightness boost
uniform float u_spin;       // playful spin phase

float smin(float a, float b, float k) {
  float h = clamp(0.5 + 0.5 * (b - a) / k, 0.0, 1.0);
  return mix(b, a, h) - k * h * (1.0 - h);
}

float buddyDist(vec2 p) {
  // Apply spring squash & stretch
  float sx = 1.0 + u_squash * 0.22;
  float sy = 1.0 - u_squash * 0.18;
  p = vec2(p.x / sx, p.y / sy);

  // Subtle idle spin sway
  float sp = sin(u_spin) * 0.16;
  float c = cos(sp), s = sin(sp);
  p = mat2(c, -s, s, c) * p;

  float a = atan(p.y, p.x);
  float t = u_time;

  // Organic jelly blob harmonics (2nd-5th Fourier modes matching Cheese Buddy wobble)
  float blobR = 0.53
    + 0.045 * sin(2.0 * a + t * 1.45)
    + 0.032 * sin(3.0 * a - t * 1.15 + 1.2)
    + 0.022 * sin(4.0 * a + t * 1.85 + 2.4)
    + 0.012 * sin(5.0 * a - t * 2.1);

  float dBlob = length(p) - blobR;

  // Squircle superellipse (p = 3.6) for Speech Bubble state + tiny tail
  vec2 spP = abs(p) / vec2(0.56, 0.49);
  float dSquircle = (pow(pow(spP.x, 3.6) + pow(spP.y, 3.6), 1.0 / 3.6) - 1.0) * 0.5;
  dSquircle += 0.012 * sin(3.0 * a + t * 1.7);

  // Bottom bubble tail smoothly moving left <-> right
  vec2 tailPos = vec2(u_tailDir * 0.24, -0.49);
  vec2 tp = p - tailPos;
  float tailRot = u_tailDir * 0.42;
  float ct = cos(tailRot), st = sin(tailRot);
  tp = mat2(ct, -st, st, ct) * tp;
  float dTail = length(vec2(tp.x * 1.4, tp.y * 0.95)) - 0.14;
  float dAnswer = smin(dSquircle, dTail, 0.09);

  return mix(dBlob, dAnswer, u_morph);
}

vec2 buddyNormal(vec2 p) {
  float e = 0.015;
  float dx = buddyDist(p + vec2(e, 0.0)) - buddyDist(p - vec2(e, 0.0));
  float dy = buddyDist(p + vec2(0.0, e)) - buddyDist(p - vec2(0.0, e));
  return normalize(vec2(dx, dy));
}

void main() {
  vec2 p = (v_uv - 0.5) * 2.0;

  // Soft emerald drop shadow beneath mascot
  float dShadow = buddyDist(p + vec2(0.0, 0.14));
  float shadow = exp(-max(dShadow, -0.02) * 5.8) * 0.28;

  float d = buddyDist(p);
  float mask = 1.0 - smoothstep(-0.022, 0.016, d);

  if (mask <= 0.002) {
    gl_FragColor = vec4(vec3(0.0, 0.25, 0.21) * shadow, shadow);
    return;
  }

  // Smooth 3D hemispherical dome height & normal
  float depth = clamp(-d / 0.56, 0.0, 1.0);
  float z = sqrt(max(0.0, 1.0 - pow(1.0 - depth, 1.85)));
  vec2 grad2d = buddyNormal(p);
  vec3 N = normalize(vec3(grad2d * (1.0 - depth * 0.72), z));

  vec3 lightDir = normalize(vec3(-0.38, 0.58, 0.72));
  vec3 viewDir  = vec3(0.0, 0.0, 1.0);
  vec3 halfVec  = normalize(lightDir + viewDir);

  float diff = max(dot(N, lightDir), 0.0);
  float spec = pow(max(dot(N, halfVec), 0.0), 34.0);
  float fresnel = pow(1.0 - max(N.z, 0.0), 2.35);

  // AirWise Emerald-Teal 3D Jelly Palette
  vec3 coreDark   = vec3(0.0, 0.36, 0.32);     // deep emerald core
  vec3 bodyTeal   = vec3(0.0, 0.514, 0.471);   // #008378 primary-container
  vec3 subMint    = vec3(0.306, 0.871, 0.639); // #4edea3 luminous subsurface
  vec3 rimMint    = vec3(0.435, 0.984, 0.745); // #6ffbbe mint fresnel
  vec3 glossWhite = vec3(0.957, 1.0, 0.988);   // #f4fffc specular gloss

  vec3 jelly = mix(coreDark, bodyTeal, 0.35 + diff * 0.65);
  jelly += subMint * pow(depth, 0.85) * (0.28 + u_hover * 0.18);
  jelly += rimMint * fresnel * (0.65 + u_hover * 0.22);
  jelly += glossWhite * spec * 0.78;

  // Glossy top-left jelly droplet reflection
  vec2 hp = (p - vec2(-0.21, 0.24)) * vec2(1.15, 1.8);
  float topGloss = exp(-dot(hp, hp) * 18.0) * 0.38;
  jelly += glossWhite * topGloss;

  // Expressive Cartoon Eyes tracking cursor & blinking
  vec2 eyeOffset = vec2(u_look.x * 0.045, u_look.y * 0.035 + 0.055);
  float eyeScaleY = mix(1.0, 0.1, u_blink);

  vec2 eLeft  = (p - (vec2(-0.115, 0.0) + eyeOffset)) / vec2(0.068, 0.105 * eyeScaleY);
  vec2 eRight = (p - (vec2( 0.115, 0.0) + eyeOffset)) / vec2(0.068, 0.105 * eyeScaleY);

  float dEyeL = length(eLeft) - 1.0;
  float dEyeR = length(eRight) - 1.0;
  float eyeWhite = max(1.0 - smoothstep(-0.12, 0.06, dEyeL), 1.0 - smoothstep(-0.12, 0.06, dEyeR));

  // Pupils follow look slightly further inside each white eye
  vec2 pupilShift = vec2(u_look.x * 0.025, u_look.y * 0.022);
  vec2 pLeft  = (p - (vec2(-0.115, 0.0) + eyeOffset + pupilShift)) / vec2(0.034, 0.056 * eyeScaleY);
  vec2 pRight = (p - (vec2( 0.115, 0.0) + eyeOffset + pupilShift)) / vec2(0.034, 0.056 * eyeScaleY);
  float pupil = max(1.0 - smoothstep(-0.16, 0.08, length(pLeft) - 1.0),
                    1.0 - smoothstep(-0.16, 0.08, length(pRight) - 1.0));

  vec3 col = mix(jelly, vec3(0.985, 1.0, 0.992), eyeWhite);
  col = mix(col, vec3(0.04, 0.11, 0.10), pupil * (1.0 - u_blink));

  vec3 outCol = mix(vec3(0.0, 0.25, 0.21) * shadow, col, mask);
  float outAlpha = max(mask * 0.96, shadow);
  gl_FragColor = vec4(outCol, outAlpha);
}
`

function compileBuddyShader(gl, type, src) {
  const s = gl.createShader(type)
  if (!s) return null
  gl.shaderSource(s, src)
  gl.compileShader(s)
  if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) {
    gl.deleteShader(s)
    return null
  }
  return s
}

/**
 * Floating 3D emerald jelly mascot for airwise.ai (inspired by Cheese Buddy).
 * Features: enter crouch->hop->squash animation, cursor-tracking eyes with blinking,
 * idle morphing silhouette + periodic 360 wiggle, and speech-bubble morph when opened.
 */
export function AirWiseBuddy({
  size = 86,
  open = false,
  hovered = false,
  className = '',
}) {
  const canvasRef = useRef(null)
  const openRef = useRef(open)
  const hoveredRef = useRef(hovered)
  const reduceMotion = useReducedMotion()

  const animRef = useRef({
    morph: open ? 1 : 0,
    squash: 0,
    squashV: 0,
    hover: 0,
    lookX: 0,
    lookY: 0,
    targetLookX: 0,
    targetLookY: 0,
    dropY: 56,
    scaleX: 1,
    scaleY: 1,
    nextBlink: 2.2,
    blinkProg: 0,
    nextSpin: 9.5,
    spin: 0,
  })

  // Trigger squash-and-stretch impulse on open/close morph
  useEffect(() => {
    if (openRef.current !== open) {
      openRef.current = open
      animRef.current.squashV += open ? 0.55 : -0.45
    }
  }, [open])

  useEffect(() => {
    hoveredRef.current = hovered
  }, [hovered])

  // Global cursor tracking for mascot eyes
  useEffect(() => {
    const onMove = e => {
      const canvas = canvasRef.current
      if (!canvas) return
      const rect = canvas.getBoundingClientRect()
      const cx = rect.left + rect.width / 2
      const cy = rect.top + rect.height / 2
      const dx = (e.clientX - cx) / 260
      const dy = -(e.clientY - cy) / 260
      const mag = Math.hypot(dx, dy)
      const clamped = mag > 1 ? 1 / mag : 1
      animRef.current.targetLookX = dx * clamped
      animRef.current.targetLookY = dy * clamped
    }
    window.addEventListener('pointermove', onMove, { passive: true })
    return () => window.removeEventListener('pointermove', onMove)
  }, [])

  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return undefined
    const dpr = Math.min(window.devicePixelRatio || 1, 2)
    canvas.width = size * dpr
    canvas.height = size * dpr

    const gl = canvas.getContext('webgl', { alpha: true, antialias: true, premultipliedAlpha: false })
    let rafId = 0
    const t0 = performance.now()
    let prevNow = t0

    if (gl) {
      const vs = compileBuddyShader(gl, gl.VERTEX_SHADER, BUDDY_VS)
      const fs = compileBuddyShader(gl, gl.FRAGMENT_SHADER, BUDDY_FS)
      const prog = vs && fs ? gl.createProgram() : null

      if (prog) {
        gl.attachShader(prog, vs)
        gl.attachShader(prog, fs)
        gl.linkProgram(prog)

        if (gl.getProgramParameter(prog, gl.LINK_STATUS)) {
          gl.useProgram(prog)
          const buf = gl.createBuffer()
          gl.bindBuffer(gl.ARRAY_BUFFER, buf)
          gl.bufferData(
            gl.ARRAY_BUFFER,
            new Float32Array([-1, -1, 1, -1, -1, 1, -1, 1, 1, -1, 1, 1]),
            gl.STATIC_DRAW
          )
          const posLoc = gl.getAttribLocation(prog, 'a_pos')
          gl.enableVertexAttribArray(posLoc)
          gl.vertexAttribPointer(posLoc, 2, gl.FLOAT, false, 0, 0)

          const uTime = gl.getUniformLocation(prog, 'u_time')
          const uMorph = gl.getUniformLocation(prog, 'u_morph')
          const uTailDir = gl.getUniformLocation(prog, 'u_tailDir')
          const uSquash = gl.getUniformLocation(prog, 'u_squash')
          const uBlink = gl.getUniformLocation(prog, 'u_blink')
          const uLook = gl.getUniformLocation(prog, 'u_look')
          const uHover = gl.getUniformLocation(prog, 'u_hover')
          const uSpin = gl.getUniformLocation(prog, 'u_spin')

          gl.viewport(0, 0, canvas.width, canvas.height)
          gl.enable(gl.BLEND)
          gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA)

          const stepFrame = now => {
            const dt = Math.min(0.05, (now - prevNow) * 0.001)
            prevNow = now
            const elapsed = (now - t0) * 0.001
            const st = animRef.current

            // Enter peek -> crouch -> hop -> settle sequence over first 1.8s
            if (!reduceMotion && elapsed < 1.8) {
              const p = elapsed / 1.8
              if (p < 0.28) {
                const k = p / 0.28
                st.dropY = 48 * (1 - k * 0.45)
                st.squash = -0.15 * k
              } else if (p < 0.46) {
                st.dropY = 26
                st.squash = 0.28 // crouch before hop
              } else if (p < 0.78) {
                const k = (p - 0.46) / 0.32
                st.dropY = 26 * (1 - k) - Math.sin(k * Math.PI) * 12
                st.squash = -0.35 * Math.sin(k * Math.PI)
              } else {
                const k = (p - 0.78) / 0.22
                st.dropY = 0
                if (Math.abs(st.squashV) < 0.1) st.squashV = 0.7 * (1 - k)
              }
            } else {
              st.dropY += (0 - st.dropY) * 0.14
            }

            // Spring dynamics for squash & morph
            const targetMorph = openRef.current ? 1 : 0
            st.morph += (targetMorph - st.morph) * 0.14
            st.squashV += -st.squash * 28.0 * dt
            st.squashV *= Math.exp(-7.5 * dt)
            st.squash += st.squashV * dt * 10.0

            st.hover += ((hoveredRef.current ? 1 : 0) - st.hover) * 0.12
            st.lookX += (st.targetLookX - st.lookX) * 0.12
            st.lookY += (st.targetLookY - st.lookY) * 0.12

            // Natural blink cycle
            let blinkVal = 0
            if (elapsed > st.nextBlink) {
              st.blinkProg += dt * 7.5
              blinkVal = Math.sin(Math.min(1, st.blinkProg) * Math.PI)
              if (st.blinkProg >= 1) {
                st.blinkProg = 0
                st.nextBlink = elapsed + 2.8 + Math.random() * 2.5
              }
            }

            // Occasional playful idle tilt spin
            if (elapsed > st.nextSpin && !openRef.current) {
              st.spin += dt * 5.2
              if (st.spin >= Math.PI * 2) {
                st.spin = 0
                st.nextSpin = elapsed + 9 + Math.random() * 5
              }
            } else {
              st.spin *= 0.9
            }

            canvas.style.transform = `translateY(${st.dropY.toFixed(1)}px)`

            gl.clearColor(0, 0, 0, 0)
            gl.clear(gl.COLOR_BUFFER_BIT)
            gl.uniform1f(uTime, reduceMotion ? 0.5 : elapsed)
            gl.uniform1f(uMorph, st.morph)
            gl.uniform1f(uTailDir, Math.sin(elapsed * 2.1))
            gl.uniform1f(uSquash, reduceMotion ? 0 : st.squash)
            gl.uniform1f(uBlink, blinkVal)
            gl.uniform2f(uLook, st.lookX, st.lookY)
            gl.uniform1f(uHover, st.hover)
            gl.uniform1f(uSpin, st.spin)
            gl.drawArrays(gl.TRIANGLES, 0, 6)

            if (!reduceMotion) {
              rafId = requestAnimationFrame(stepFrame)
            }
          }

          rafId = requestAnimationFrame(stepFrame)
          return () => {
            cancelAnimationFrame(rafId)
            gl.deleteProgram(prog)
            gl.deleteShader(vs)
            gl.deleteShader(fs)
            gl.deleteBuffer(buf)
          }
        }
      }
    }

    // Crisp Canvas 2D fallback if WebGL is unavailable
    const ctx = canvas.getContext('2d')
    if (!ctx) return undefined
    const drawFallback = () => {
      ctx.save()
      ctx.scale(dpr, dpr)
      ctx.clearRect(0, 0, size, size)
      const cx = size / 2
      const cy = size / 2
      const r = size * 0.38
      const g = ctx.createRadialGradient(cx - r * 0.25, cy - r * 0.25, r * 0.1, cx, cy, r)
      g.addColorStop(0, '#4edea3')
      g.addColorStop(0.55, '#008378')
      g.addColorStop(1, '#005049')
      ctx.fillStyle = g
      ctx.beginPath()
      ctx.arc(cx, cy, r, 0, Math.PI * 2)
      ctx.fill()

      // Eyes
      ctx.fillStyle = '#ffffff'
      ctx.beginPath()
      ctx.ellipse(cx - r * 0.22, cy - r * 0.05, r * 0.13, r * 0.19, 0, 0, Math.PI * 2)
      ctx.ellipse(cx + r * 0.22, cy - r * 0.05, r * 0.13, r * 0.19, 0, 0, Math.PI * 2)
      ctx.fill()

      ctx.fillStyle = '#0b1d1a'
      ctx.beginPath()
      ctx.ellipse(cx - r * 0.22, cy - r * 0.05, r * 0.06, r * 0.1, 0, 0, Math.PI * 2)
      ctx.ellipse(cx + r * 0.22, cy - r * 0.05, r * 0.06, r * 0.1, 0, 0, Math.PI * 2)
      ctx.fill()
      ctx.restore()
    }
    drawFallback()
    return undefined
  }, [size, reduceMotion])

  return (
    <canvas
      ref={canvasRef}
      width={size}
      height={size}
      style={{ width: size, height: size }}
      className={`block pointer-events-none select-none ${className}`}
      aria-hidden="true"
    />
  )
}
