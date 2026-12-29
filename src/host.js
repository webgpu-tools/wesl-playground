import {
  bindUniforms,
  createUniforms,
  createUniformsLayout,
  renderPass,
  writeUniforms,
} from './gpu'

// The vertex shader positions two triangles so they cover the entire canvas.
const vertexShader = `
  @vertex
  fn main(@builtin(vertex_index) VertexIndex: u32) -> @builtin(position) vec4f {
    var pos = array<vec2f, 6>(
      vec2f(-1.0, -1.0), vec2f(1.0, -1.0), vec2f(-1.0, 1.0),
      vec2f(-1.0, 1.0), vec2f(1.0, -1.0), vec2f(1.0, 1.0)
    );
    return vec4f(pos[VertexIndex], 0.0, 1.0);
  }
`

/**
 * Sets up the GPU to draw with your fragment shader and returns a function
 * that draws one frame. `setup` runs again each time the shader changes.
 *
 * @param device The GPU device that runs your shader.
 * @param context The canvas's drawing context.
 * @param shader Your compiled WGSL shader.
 * @param entrypoint The name of the `@fragment` function in `shader`.
 */
export function setup(device, context, shader, entrypoint) {
  const uniforms = createUniforms(device)

  // The pipeline pairs the vertex shader above with your fragment shader,
  // which chooses a color for each pixel the triangles cover.
  const pipeline = device.createRenderPipeline({
    label: 'render pipeline',
    layout: device.createPipelineLayout({
      label: 'render pipeline layout',
      bindGroupLayouts: [createUniformsLayout(device)],
    }),
    vertex: {
      module: device.createShaderModule({ code: vertexShader }),
      entryPoint: 'main',
    },
    fragment: {
      module: shader,
      entryPoint: entrypoint,
      targets: [{ format: navigator.gpu.getPreferredCanvasFormat() }],
    },
    primitive: { topology: 'triangle-list' },
  })

  const uniformsGroup = bindUniforms(device, pipeline, uniforms)

  /**
   * Updates the uniforms and draws one frame.
   *
   * @param values Canvas size, mouse position, timestamp, and frame interval.
   */
  return function frame(values) {
    writeUniforms(device, uniforms, values)

    renderPass(device, context, (pass) => {
      pass.setPipeline(pipeline)
      pass.setBindGroup(0, uniformsGroup)
      pass.draw(6) // Draw two triangles with three vertices each.
    })
  }
}
