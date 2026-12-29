import {
  createEffect,
  createMemo,
  createSignal,
  onCleanup,
  Show,
} from 'solid-js'

import frameHtml from './frame.html?raw'
import gpuSource from './gpu.ts?js'

export interface RenderProps {
  frag: string
  entrypoint: string
  host: string
}

const moduleUrl = (source: string) =>
  `data:text/javascript,${encodeURIComponent(source)}`

/** Builds the Rendered tab's page from your host script and shader. */
function framePage({ frag, entrypoint, host }: RenderProps) {
  const shader = `
    export const code = ${JSON.stringify(frag)}
    export const entrypoint = ${JSON.stringify(entrypoint)}
  `
  const importMap = JSON.stringify({
    imports: {
      gpu: moduleUrl(gpuSource),
      // Use `sourceURL` so errors identify your script as host.js.
      host: moduleUrl(`${host}\n//# sourceURL=host.js`),
      shader: moduleUrl(shader),
    },
  })
  return frameHtml.replace('{{importMap}}', () => importMap)
}

export function Render(props: RenderProps) {
  let iframe: HTMLIFrameElement | undefined
  const [message, setMessage] = createSignal('')

  const page = createMemo(() =>
    navigator.gpu && props.frag ? framePage(props) : undefined,
  )

  createEffect(() => {
    if (!navigator.gpu) {
      setMessage('WebGPU is not supported in your navigator')
    } else if (!page()) {
      setMessage('Shader compilation error')
    } else {
      setMessage('')
    }
  })

  // Host scripts can send anything, so accept only text from the current preview
  function onMessage(e: MessageEvent) {
    if (e.source === iframe?.contentWindow && typeof e.data === 'string') {
      setMessage(e.data)
    }
  }
  window.addEventListener('message', onMessage)
  onCleanup(() => window.removeEventListener('message', onMessage))

  return (
    <div class="render">
      <Show when={message()}>
        <div class="error">{message()}</div>
      </Show>
      <Show when={page()} keyed>
        {(html) => (
          <iframe ref={iframe} sandbox="allow-scripts" srcdoc={html} />
        )}
      </Show>
    </div>
  )
}
