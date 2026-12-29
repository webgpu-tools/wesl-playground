// Add `?js` to an import path to get the compiled JavaScript as text.
declare module '*?js' {
  const source: string
  export default source
}
