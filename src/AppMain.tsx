import {
  createSignal,
  createEffect,
  createComputed,
  createReaction,
  Switch,
  Match,
} from 'solid-js'
import { trackStore } from '@solid-primitives/deep'
import {
  BsPlayFill as RunIcon,
  BsTrashFill as ResetIcon,
  BsShareFill as ShareIcon,
  BsGearFill as OptionsIcon,
  BsGithub as GithubIcon,
} from 'solid-icons/bs'

import './style.scss'
import type * as WeslRs from 'wesl-rs-web'
import './app'
import { DropButton } from './DropButton'
import WeslLogo from './assets/logo/logo-horizontal-light.svg'
import WeslLogoDark from './assets/logo/logo-horizontal-dark.svg'
import defaultHost from './host.js?raw'
import { sharedState, saveSharedState, clearSharedState } from './share'
import { filesSchema, optionsSchema } from './state'
import {
  createLocalSignal,
  createLocalStore,
  initFiles,
  initLinker,
  initOptions,
} from './storage'
import { OptionsForm } from './Options'
import { FIXED_TAB, Tabs } from './Tabs'
import { dark, ThemeButton } from './Theme'
import { Editor } from './Editor'
import monaco from './monaco'
import { setOpener, syncTabModels, tabModel } from './lsp'
import { compile } from './wesl'
import { Render } from './Canvas'
import { PackageExplorer, openPackageFile } from './PackageExplorer'

const DEFAULT_MESSAGE = (
  <span>
    Visit <a href="https://wesl-lang.dev">wesl-lang.dev</a> to learn WESL.
  </span>
)

const [files, setFiles] = createLocalStore('files', initFiles(), filesSchema)
const [options, setOptions] = createLocalStore(
  'options',
  initOptions(),
  optionsSchema,
)
const [linker, setLinker] = createLocalSignal('linker', initLinker())
const [host, setHost] = createLocalSignal('host', defaultHost)
const [autorun, setAutorun] = createSignal(true)
const [tab, setTab] = createSignal(0)
const [rightTab, setRightTab] = createSignal(0)
const [diagnostics, setDiagnostics] = createSignal<WeslRs.Diagnostic[]>([])
const [output, setOutput] = createSignal('')
// The host script is the JavaScript users can edit to control the preview.
// Keep the last run's copy so each keystroke doesn't restart the preview.
const [outputHost, setOutputHost] = createSignal(host())
const [message, setMessage] = createSignal(DEFAULT_MESSAGE)

// computed rather than effect: the tab models must exist before the editor renders.
createComputed(() => syncTabModels(files))

setOpener({
  openTab: (name) => {
    const i = files.findIndex((f) => f.name === name)
    if (i !== -1) setTab(i)
  },
  openPackage: (module) => {
    openPackageFile(module)
    setRightTab(2)
  },
})

const outputModel = monaco.editor.createModel(
  '',
  'wgsl',
  monaco.Uri.file('/output.wgsl'),
)
createEffect(() => {
  if (outputModel.getValue() !== output()) outputModel.setValue(output())
})

const hostModel = monaco.editor.createModel(
  '',
  'javascript',
  monaco.Uri.file('/host.js'),
)
createEffect(() => {
  if (hostModel.getValue() !== host()) hostModel.setValue(host())
})

const setSource = (source: string) => {
  if (tab() === FIXED_TAB) setHost(source)
  else setFiles(tab(), { name: files[tab()].name, source })
}

const trackState = () => {
  trackStore(options)
  trackStore(files)
  linker()
  host()
}

// load state from url hash param
createEffect(() => {
  const state = sharedState()
  if (state) {
    setFiles(state.files)
    setLinker(state.linker)
    setOptions(state.options)
    setHost(state.host)

    // changing any of the `trackState` signals invalidates the shared state.
    const track = createReaction(clearSharedState)
    track(trackState)
  }
})

// ensure that there is always at least 1 tab open.
createEffect(() => {
  if (files.length === 0) {
    setFiles([
      { name: 'main', source: 'fn main() -> u32 {\n    return 0u;\n}\n' },
    ])
  }
})

// ensure that the selected tab is in range.
createEffect(() => {
  if (tab() >= files.length) {
    setTab(Math.min(tab() - 1, files.length - 1))
  }
})

function removeIndex<T>(array: readonly T[], index: number): T[] {
  return [...array.slice(0, index), ...array.slice(index + 1)]
}

const newFile = () => {
  let i = files.length + 1
  while (files.find((f) => f.name === `tab${i}`)) i++
  const name = `tab${i}`
  setFiles(files.length, { name, source: '' })
  setTab(files.length - 1)
}

const delFile = (i: number) => {
  const filename = files[i].name
  if (confirm(`Confirm deletion of ${filename}?`)) {
    setFiles((files) => removeIndex(files, i))
  }
}

const renameFile = (i: number, name: string) => {
  setFiles(i, (old) => ({ name, source: old.source }))
}

let autorunTimeout = 0

function toggleAutoRun(toggle: boolean) {
  clearTimeout(autorunTimeout)
  autorunTimeout = 0

  if (toggle) {
    const track = createReaction(() => {
      autorunTimeout = setTimeout(loop, 500)
    })

    function loop() {
      if (autorunTimeout) {
        track(trackState)
        run()
      }
    }

    track(trackState)
    run()
  }
}

createEffect(() => {
  toggleAutoRun(autorun())
})

async function run() {
  setMessage(`[${linker()}] Compiling...`)
  setDiagnostics([])

  try {
    const res = await compile(files, options, linker())
    setMessage('')
    setOutput(res)
  } catch (e: any) {
    setMessage(e.message ?? e)
    setOutput(e.source ?? '')
    setDiagnostics(e.diagnostics ?? [])
  }
  setOutputHost(host())
}

function reset() {
  setFiles(initFiles())
  setOptions(initOptions())
  setHost(defaultHost)
  setMessage(DEFAULT_MESSAGE)
  setOutput('')
  setTab(0)
}

async function share() {
  const state = {
    files: files,
    linker: linker(),
    options: options,
    host: host(),
  }
  try {
    await saveSharedState(state)
    const url = window.location.href
    setMessage(
      <span>
        copy the URL below to share this playground.
        <br />
        <a href={url}>{url}</a>
      </span>,
    )
    setOutput('')
  } catch (error) {
    console.error(error)
    alert('Failed to save the sandbox.')
  }
}

const Header = () => (
  <div id="header">
    <a id="wesl-logo" href="https://wesl-lang.dev">
      <img src={dark() ? WeslLogoDark : WeslLogo} alt="WESL website" />
    </a>
    <h2>Playground</h2>
    <button type="button" class="button" id="btn-run" onclick={run}>
      <RunIcon class="icon" />
      Run
    </button>
    <button type="button" class="button" id="btn-reset" onclick={reset}>
      <ResetIcon class="icon" />
      reset
    </button>
    <button type="button" class="button" id="btn-share" onclick={share}>
      <ShareIcon class="icon" />
      share
    </button>
    <DropButton
      dropdown=<OptionsForm
        files={files}
        options={options}
        setOptions={setOptions}
        linker={linker}
        setLinker={setLinker}
        autorun={autorun}
        setAutorun={setAutorun}
      />
    >
      <OptionsIcon class="icon" />
      options
    </DropButton>
    <div class="right">
      <ThemeButton />
      <a
        id="github-logo"
        href="https://github.com/wgsl-tooling-wg/wesl-playground"
      >
        <GithubIcon class="icon" />
      </a>
    </div>
  </div>
)

const LeftPane = () => (
  <div id="left">
    <div class="wrap">
      <Tabs
        labels={files.map((f) => f.name)}
        selected={tab()}
        onselect={setTab}
        closable
        onclose={delFile}
        editable
        onedit={renameFile}
        oncreate={newFile}
        fixedLabel="host.js"
      />
      <Editor
        model={
          tab() === FIXED_TAB
            ? hostModel
            : files[tab()] && tabModel(files[tab()].name)
        }
        diagnostics={diagnostics().filter((d) => d.file === files[tab()]?.name)}
        onchange={setSource}
      />
    </div>
  </div>
)

const RightPane = () => (
  <div id="right">
    <div class="wrap">
      <Tabs
        labels={['Compiler output', 'Rendered', 'Packages']}
        selected={rightTab()}
        onselect={setRightTab}
      />
      <div id="message" style={{ display: message() ? 'initial' : 'none' }}>
        <pre>{message()}</pre>
      </div>
      <Switch>
        <Match when={rightTab() === 0}>
          <Editor
            model={outputModel}
            diagnostics={diagnostics().filter((d) => d.file === 'output')}
            readonly
          />
        </Match>
        <Match when={rightTab() === 1}>
          <Render frag={output()} entrypoint="main" host={outputHost()} />
        </Match>
        <Match when={rightTab() === 2}>
          <PackageExplorer />
        </Match>
      </Switch>
    </div>
  </div>
)

const App = () => (
  <div id="app">
    <Header />
    <LeftPane />
    <RightPane />
  </div>
)

export default App
