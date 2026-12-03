import { readFileSync } from 'node:fs'
import { expect, test } from '@playwright/test'

test('monster deformation keeps neighbouring body points together throughout its gait', async ({ page }) => {
  const shader = readFileSync('src/rendering/shaders/monster.vert.glsl', 'utf8')
  await page.goto('/')
  const result = await page.evaluate((source) => {
    const canvas = document.createElement('canvas')
    const gl = canvas.getContext('webgl2')!
    if (!gl) throw new Error('WebGL 2 unavailable')
    const vertex = gl.createShader(gl.VERTEX_SHADER)!
    gl.shaderSource(vertex, '#version 300 es\n'
      + 'in vec3 position; uniform mat4 modelViewMatrix; uniform mat4 projectionMatrix;\n'
      + 'out vec3 measuredPosition;\n'
      + source.replaceAll('attribute ', 'in ').replaceAll('varying ', 'out ')
        .replace('vec4 viewPosition =', 'measuredPosition = pose;\n  vec4 viewPosition ='))
    gl.compileShader(vertex)
    if (!gl.getShaderParameter(vertex, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(vertex)!)
    const fragment = gl.createShader(gl.FRAGMENT_SHADER)!
    gl.shaderSource(fragment, '#version 300 es\nprecision highp float; out vec4 color; void main() { color = vec4(1); }')
    gl.compileShader(fragment)
    const program = gl.createProgram()!
    gl.attachShader(program, vertex)
    gl.attachShader(program, fragment)
    gl.transformFeedbackVaryings(program, ['measuredPosition'], gl.INTERLEAVED_ATTRIBS)
    gl.linkProgram(program)
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(program)!)
    gl.useProgram(program)

    const positions: number[] = []
    // Pairs straddle the original discontinuity through feet, chest and head.
    for (const y of [0.1, 0.6, 1, 1.8, 2.2, 3]) {
      for (const z of [-0.2, 0, 0.2]) positions.push(-0.0001, y, z, 0.0001, y, z)
    }
    const input = gl.createBuffer()
    gl.bindBuffer(gl.ARRAY_BUFFER, input)
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(positions), gl.STATIC_DRAW)
    const attribute = gl.getAttribLocation(program, 'position')
    gl.enableVertexAttribArray(attribute)
    gl.vertexAttribPointer(attribute, 3, gl.FLOAT, false, 0, 0)
    const output = gl.createBuffer()
    gl.bindBuffer(gl.TRANSFORM_FEEDBACK_BUFFER, output)
    gl.bufferData(gl.TRANSFORM_FEEDBACK_BUFFER, positions.length * 4, gl.STREAM_READ)
    const feedback = gl.createTransformFeedback()
    gl.bindTransformFeedback(gl.TRANSFORM_FEEDBACK, feedback)
    gl.bindBufferBase(gl.TRANSFORM_FEEDBACK_BUFFER, 0, output)
    const set = (name: string, value: number) => gl.uniform1f(gl.getUniformLocation(program, name), value)
    const identity = new Float32Array([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1])
    gl.uniformMatrix4fv(gl.getUniformLocation(program, 'modelViewMatrix'), false, identity)
    gl.uniformMatrix4fv(gl.getUniformLocation(program, 'projectionMatrix'), false, identity)
    set('pixelRatio', 1)
    const measured = new Float32Array(positions.length)
    let largestGap = 0
    gl.enable(gl.RASTERIZER_DISCARD)
    for (const motion of [0.32, 1]) {
      for (const walking of [0, 1]) {
        set('motion', motion)
        set('walking', walking)
        for (let frame = 0; frame < 80; frame++) {
          set('clock', frame / 10)
          set('stride', frame / 19)
          gl.beginTransformFeedback(gl.POINTS)
          gl.drawArrays(gl.POINTS, 0, positions.length / 3)
          gl.endTransformFeedback()
          gl.getBufferSubData(gl.TRANSFORM_FEEDBACK_BUFFER, 0, measured)
          for (let i = 0; i < measured.length; i += 6) {
            largestGap = Math.max(largestGap, Math.hypot(
              measured[i]! - measured[i + 3]!,
              measured[i + 1]! - measured[i + 4]!,
              measured[i + 2]! - measured[i + 5]!,
            ))
          }
        }
      }
    }
    const error = gl.getError()
    gl.deleteTransformFeedback(feedback)
    gl.deleteBuffer(input)
    gl.deleteBuffer(output)
    gl.deleteProgram(program)
    gl.deleteShader(vertex)
    gl.deleteShader(fragment)
    return { largestGap, error }
  }, shader)
  expect(result.error).toBe(0)
  expect(result.largestGap).toBeLessThan(0.001)
})

test('revealed creatures stay intact while approaching and turning', async ({ page }, testInfo) => {
  await page.setViewportSize({ width: 960, height: 540 })
  const errors: string[] = []
  page.on('pageerror', (error) => errors.push(error.message))
  await page.goto('/')
  await page.getByRole('button', { name: /^Enter(?: the facility)?$/ }).click()
  await expect(page.locator('.hud')).toBeVisible()
  await page.evaluate(() => {
    document.dispatchEvent(new MouseEvent('mousemove', { movementX: 950, bubbles: true }))
  })
  for (let round = 0; round < 2; round++) {
    await page.keyboard.press('Space')
    await page.waitForTimeout(330)
    await page.screenshot({ path: testInfo.outputPath('movement-' + round + '.png') })
    await page.waitForTimeout(320)
  }
  expect(errors).toEqual([])
})
