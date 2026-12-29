import type { Files, Options } from './state'

import * as WeslRs from 'wesl-rs-web'
import * as WeslJs from 'wesl'

import bevy_wgsl from './packages/bevy_wgsl.json'
import lygia_wgsl from './packages/lygia_wgsl.json'

export async function compileRs(files: Files, options: Options) {
  let compiler: typeof WeslRs
  if (options.version === 'latest') {
    compiler = WeslRs
  } else if (options.version === '0.6.0') {
    compiler = await import('wesl-rs-web-v6')
  } else if (options.version === 'overloads') {
    compiler = await import('wesl-rs-web-overloads')
  } else {
    throw new Error(`unknown wesl-rs version ${options.version}`)
  }

  await compiler.default()

  const flatFiles = Object.assign(
    {},
    bevy_wgsl,
    lygia_wgsl,
    Object.fromEntries(
      files.map(({ name, source }) => [`package::${name}`, source]),
    ),
  )

  console.log('files', Object.keys(flatFiles))

  const params = {
    ...options,
    main: `package::${options.main}`,
    files: flatFiles,
  } as WeslRs.Command

  try {
    console.debug('[wesl-rs] run params', params)
    const res = compiler.run(params) as string // TODO
    console.log('[wesl-rs] compilation result', { source: res })
    return res
  } catch (e) {
    console.error('[wesl-rs] compilation failure', e)
    const err = e as WeslRs.Error

    // Turn HTML entities back into their original characters so that the error message are readable. 
    err.message = err.message
      ?.replaceAll('&lt;', '<')
      .replaceAll('&gt;', '>')
      .replaceAll('&quot;', '"')
      .replaceAll('&#39;', "'")
      .replaceAll('&amp;', '&')
    throw err
  }
}

export async function compileJs(files: Files, options: Options) {
  if (options.command !== 'Compile') {
    throw new Error(`wesl-js command not supported: ${options.command}`)
  }

  // the binding structs plugin was retired in 80b223f9bb9cfc38b72c5b99a310098e20506542
  // const plugins = []
  // if (options.binding_structs) {
  //   plugins.push(WeslJs.bindingStructsPlugin())
  // }

  const params: WeslJs.LinkParams = {
    weslSrc: Object.fromEntries(
      files.map(({ name, source }) => [`./${name}.wesl`, source]),
    ),
    rootModuleName: `./${options.main}.wesl`,
    // debugWeslRoot?: string;
    conditions: Object.fromEntries(
      Object.entries(options.features).map(([k, v]) => [k, v === 'enable']),
    ),
    // libs?: WgslBundle[];
    // config: { plugins },
    // constants?: Record<string, string | number>;
    mangler:
      options.mangler === 'minimal'
        ? WeslJs.minimalMangle
        : options.mangler === 'lengthprefix'
          ? WeslJs.lengthPrefixMangle
          : options.mangler === 'escape'
            ? WeslJs.underscoreMangle
            : undefined,
  }
  try {
    console.debug('[wesl-js] run params', params)
    const sourcemap = await WeslJs.link(params)
    console.log('[wesl-js] compilation result', sourcemap)
    return sourcemap.dest
  } catch (e) {
    console.error('compilation failure', e)
    const err = e as Error
    throw err
  }
}

export async function compile(files: Files, options: Options, linker: string) {
  console.log('compiling', linker, options, files)

  if (linker === 'wesl-rs') {
    return compileRs(files, options)
  } else if (linker === 'wesl-js') {
    return compileJs(files, options)
  } else {
    throw new Error(`unsupported linker ${linker}`)
  }
}
