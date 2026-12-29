import { z } from 'zod'

export const filesSchema = z.array(
  z.object({
    name: z.string(),
    source: z.string(),
  }),
)

export const featureSchema = z.enum(['enable', 'disable', 'keep', 'error'])

export const optionsSchema = z.object({
  version: z.string(),
  command: z.string(),
  main: z.string(),
  mangler: z.string(),
  sourcemap: z.boolean(),
  imports: z.boolean(),
  condcomp: z.boolean(),
  visibility: z.boolean(),
  generics: z.boolean(),
  strip: z.boolean(),
  lower: z.boolean(),
  validate: z.boolean(),
  naga: z.boolean(),
  lazy: z.boolean(),
  keep: z.array(z.string()).optional(),
  keep_main: z.boolean(),
  mangle_main: z.boolean(),
  features: z.record(z.string(), featureSchema),
  features_default: featureSchema,
  runtime: z.boolean(),
  expr: z.string(),
  overrides: z.record(z.string(), z.string()),
  // binding_structs: z.boolean(),
})

export const schema = z.object({
  files: filesSchema,
  linker: z.string(),
  options: optionsSchema,
  host: z.string(),
})

export const partialSchema = z
  .object({
    files: filesSchema,
    linker: z.string(),
    options: optionsSchema.partial(),
    host: z.string(),
  })
  .partial()

export type State = z.infer<typeof schema>
export type Files = z.infer<typeof filesSchema>
export type Options = z.infer<typeof optionsSchema>
