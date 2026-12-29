/**
 * Sets up an HTML canvas for WebGPU and returns the device and drawing context.
 * The promise rejects if WebGPU is unavailable, the browser can't get a GPU
 * device, or the canvas already uses a different type of context.
 *
 * @param canvas The canvas element to draw on.
 */
export async function initGpu(canvas: HTMLCanvasElement) {
  const adapter = await navigator.gpu.requestAdapter()
  if (!adapter) throw new Error('No GPU adapter found')
  const device = await adapter.requestDevice()

  const context = canvas.getContext('webgpu')
  if (!context) throw new Error('The canvas does not support WebGPU')
  context.configure({
    device,
    format: navigator.gpu.getPreferredCanvasFormat(),
    alphaMode: 'premultiplied',
  })

  return { device, context }
}

/**
 * Compiles WGSL shader source and returns a shader module. If compilation
 * fails, the promise rejects with an error that includes the compiler's
 * messages.
 *
 * @param device The GPU device that will run the shader.
 * @param code The WGSL source to compile.
 */
export async function compileShader(device: GPUDevice, code: string) {
  const module = device.createShaderModule({ code })

  const info = await module.getCompilationInfo()
  if (info.messages.some((m) => m.type === 'error')) {
    throw new Error(info.messages.map((m) => m.message).join('\n'))
  }

  return module
}

/**
 * Uniform values sent from the page to the shader, such as the time and the mouse
 * position.
 *
 * Call `writeUniforms` before drawing each frame to keep them up to date. To
 * read them, a shader declares a struct with the same fields in the same order:
 *
 * ```wgsl
 * struct Uniforms {
 *   size: vec2f,
 *   mouse: vec2f,
 *   time: f32,
 *   delta: f32,
 * }
 *
 * @group(0) @binding(0) var<uniform> uniforms: Uniforms;
 * ```
 */
export interface Uniforms {
  // Canvas width and height in CSS pixels, as `[width, height]`.
  size: [number, number]
  // Mouse position as `[x, y]` in CSS pixels from the canvas's top left.
  // Coordinates can fall outside the canvas.
  mouse: [number, number]
  // Frame timestamp in seconds, measured from the page's time origin.
  time: number
  // Seconds since the previous frame.
  delta: number
}

/**
 * Allocates a GPU buffer that holds one set of `Uniforms`. Its values start at
 * zero.
 *
 * @param device The GPU device to create the buffer on.
 */
export function createUniforms(device: GPUDevice) {
  return device.createBuffer({
    label: 'uniforms buffer',
    size: 32,
    usage: GPUBufferUsage.UNIFORM | GPUBufferUsage.COPY_DST,
  })
}

/**
 * Copies a new set of values into a uniform buffer, replacing the old ones.
 *
 * @param device The GPU device that created `buffer`.
 * @param buffer The buffer to update, from `createUniforms`.
 * @param values The values for the next frame.
 */
export function writeUniforms(
  device: GPUDevice,
  buffer: GPUBuffer,
  values: Uniforms,
) {
  const { size, mouse, time, delta } = values
  const data = new Float32Array(8)
  data.set([...size, ...mouse, time, delta])
  device.queue.writeBuffer(buffer, 0, data)
}

/**
 * Creates a layout that tells WebGPU where shaders expect the uniform buffer.
 * Put this layout first in a render or compute pipeline's `bindGroupLayouts`
 * so shaders can read the uniforms at `@group(0) @binding(0)`.
 *
 * @param device The GPU device that will create the pipeline.
 */
export function createUniformsLayout(device: GPUDevice) {
  return device.createBindGroupLayout({
    label: 'uniforms bind group layout',
    entries: [
      {
        binding: 0,
        visibility:
          GPUShaderStage.VERTEX |
          GPUShaderStage.FRAGMENT |
          GPUShaderStage.COMPUTE,
        buffer: { type: 'uniform' },
      },
    ],
  })
}

/**
 * Creates a bind group that connects the uniform buffer to the shader.
 * Use the result with `pass.setBindGroup(0, group)` before drawing or running
 * a compute shader. The pipeline's first bind group layout must come from
 * `createUniformsLayout`.
 *
 * @param device The GPU device that created `pipeline` and `uniforms`.
 * @param pipeline The render or compute pipeline that uses the uniforms.
 * @param uniforms The buffer from `createUniforms`.
 */
export function bindUniforms(
  device: GPUDevice,
  pipeline: GPURenderPipeline | GPUComputePipeline,
  uniforms: GPUBuffer,
) {
  return device.createBindGroup({
    label: 'uniforms bind group',
    layout: pipeline.getBindGroupLayout(0),
    entries: [{ binding: 0, resource: { buffer: uniforms } }],
  })
}

/**
 * Fills the canvas with opaque black.
 *
 * @param device The GPU device, from `initGpu`.
 * @param context The canvas's drawing context, from the same `initGpu` call.
 */
export function clearCanvas(device: GPUDevice, context: GPUCanvasContext) {
  renderPass(device, context, () => {})
}

/**
 * Clears the canvas to opaque black, then runs the drawing commands from
 * `record`. Add all commands before `record` returns. Do not call `pass.end()`
 * inside `record`. This helper ends the pass and sends the commands to the GPU.
 *
 * @param device The GPU device that `context` is configured with.
 * @param context The canvas's drawing context.
 * @param record A function that receives the pass and adds drawing commands.
 */
export function renderPass(
  device: GPUDevice,
  context: GPUCanvasContext,
  record: (pass: GPURenderPassEncoder) => void,
) {
  const commandEncoder = device.createCommandEncoder()
  const pass = commandEncoder.beginRenderPass({
    colorAttachments: [
      {
        view: context.getCurrentTexture().createView(),
        loadOp: 'clear',
        storeOp: 'store',
        clearValue: [0, 0, 0, 1],
      },
    ],
  })
  record(pass)
  pass.end()
  device.queue.submit([commandEncoder.finish()])
}
