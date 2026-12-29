import {
  createEffect,
  createSignal,
  on,
  onCleanup,
  onMount,
  Show,
} from 'solid-js'

import { clearCanvas, compileShader, initGpu, type Uniforms } from './gpu'
import { setup } from './host.js'

export interface RenderProps {
  frag: string
  entrypoint: string
}

export function Render(props: RenderProps) {
  let canvas!: HTMLCanvasElement
  let device: GPUDevice
  let context: GPUCanvasContext
  let drawFrame: (values: Uniforms) => void
  let frameHandle = 0
  const mouse = { x: 0, y: 0 }
  let previousTime = 0

  const [message, setMessage] = createSignal('')

  async function createPipeline(frag: string, entrypoint: string) {
    setMessage('')

    let fragModule: GPUShaderModule
    try {
      fragModule = await compileShader(device, frag)
    } catch (e) {
      setMessage((e as Error).message)
      return
    }

    drawFrame = setup(device, context, fragModule, entrypoint)

    setMessage('')
  }

  function frame() {
    canvas.width = canvas.clientWidth
    canvas.height = canvas.clientHeight

    const currentTime = performance.now() / 1000
    const vp = canvas.getBoundingClientRect()
    drawFrame({
      size: [vp.width, vp.height],
      mouse: [mouse.x - vp.left, mouse.y - vp.top],
      time: currentTime,
      delta: currentTime - previousTime,
    })
    previousTime = currentTime

    frameHandle = requestAnimationFrame(frame)
  }

  onMount(async () => {
    if (!navigator.gpu) {
      return
    }

    window.addEventListener('mousemove', onMouseMove)

    ;({ device, context } = await initGpu(canvas))

    await createPipeline(props.frag, props.entrypoint)
    previousTime = performance.now() / 1000
    frame()
  })

  createEffect(
    on([() => props.frag, () => props.entrypoint], async () => {
      if (device && props.frag) {
      }
      if (!navigator.gpu) {
        setMessage('WebGPU is not supported in your navigator')
      } else if (!device) {
        setMessage('WebGPU is not initialized')
      } else if (!props.frag) {
        setMessage('Shader compilation error')
      } else {
        setMessage('Updating shader…')
        clearCanvas(device, context)
        await createPipeline(props.frag, props.entrypoint)
      }
    }),
  )

  onCleanup(() => {
    window.removeEventListener('mousemove', onMouseMove)
    cancelAnimationFrame(frameHandle)
  })

  function onMouseMove(e: MouseEvent) {
    mouse.x = e.clientX
    mouse.y = e.clientY
  }

  return (
    <div class="render">
      <Show when={message()}>
        <div class="error">{message()}</div>
      </Show>
      <canvas ref={canvas} />
    </div>
  )
}
