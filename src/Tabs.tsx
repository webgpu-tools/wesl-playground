import { For, mergeProps, Show } from 'solid-js'
import { BsX as CloseIcon, BsPlus as AddIcon } from 'solid-icons/bs'

export interface TabButtonProps {
  name: string
  selected: boolean
  onselect: () => void
  editable?: boolean
  onedit: (name: string) => void
  closable?: boolean
  onclose: () => void
}

export const TabButton = (props: TabButtonProps) => {
  function setEditable(e: Event & { currentTarget: HTMLElement }) {
    e.currentTarget.contentEditable = 'true'
    e.currentTarget.focus()
  }

  function endEditable(e: Event & { currentTarget: HTMLElement }) {
    e.currentTarget.contentEditable = 'false'
    props.onedit(e.currentTarget.textContent!)
    e.currentTarget.blur()
  }

  function onkeydown(e: KeyboardEvent & { currentTarget: HTMLElement }) {
    if (['Enter', 'Escape', 'Tab'].includes(e.key)) {
      e.preventDefault()
      endEditable(e)
    }
  }

  function onclose(e: Event & { currentTarget: HTMLElement }) {
    e.stopPropagation()
    props.onclose()
  }

  return (
    <button
      type="button"
      class="tab-btn"
      classList={{ selected: props.selected }}
      onclick={props.onselect}
    >
      <div
        class="text"
        ondblclick={props.editable ? setEditable : undefined}
        onblur={endEditable}
        onkeydown={onkeydown}
        contenteditable={false}
      >
        {props.name}
      </div>
      <Show when={props.closable}>
        <button type="button" onclick={onclose}>
          <CloseIcon stroke-width="0" />
        </button>
      </Show>
    </button>
  )
}

export interface TabProps {
  labels: string[]
  selected?: number
  onselect?: (tab: number) => void
  editable?: boolean
  onedit?: (tab: number, label: string) => void
  closable?: boolean
  onclose?: (tab: number) => void
  creatable?: boolean
  oncreate?: () => void
  // Label for an optional extra tab shown first. It can't be closed or renamed.
  // Its index is FIXED_TAB, which onselect receives and selected uses.
  fixedLabel?: string
}

export const FIXED_TAB = -1

export const Tabs = (props_: TabProps) => {
  const props = mergeProps({ selected: 0 }, props_)

  function onselect(n: () => number) {
    return () => {
      props.onselect?.(n())
    }
  }

  function onedit(n: () => number) {
    return (label: string) => {
      props.onedit?.(n(), label)
    }
  }

  function onclose(n: () => number) {
    return () => {
      props.onclose?.(n())
    }
  }

  return (
    <div class="head tabs">
      <Show when={props.fixedLabel}>
        {(label) => (
          <TabButton
            name={label()}
            selected={props.selected === FIXED_TAB}
            onselect={onselect(() => FIXED_TAB)}
            onedit={() => {}}
            onclose={() => {}}
          />
        )}
      </Show>
      <For each={props.labels}>
        {(label, i) => (
          <TabButton
            name={label}
            selected={i() === props.selected}
            onselect={onselect(i)}
            editable={props.editable}
            onedit={onedit(i)}
            closable={props.closable}
            onclose={onclose(i)}
          />
        )}
      </For>
      <Show when={props.closable}>
        <div class="tab-btn" tabindex="0">
          <button type="button" onclick={props.oncreate}>
            <AddIcon stroke-width="0" />
          </button>
        </div>
      </Show>
    </div>
  )
}
