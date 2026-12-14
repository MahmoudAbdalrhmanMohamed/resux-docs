// VitePress compiles a page's markdown as a Vue template. A fenced code block is rendered with v-pre,
// so the braces inside a code sample stay literal. An inline code span gets no such protection, and
// Vue interpolates text even inside <code>: `{{ studio.label }}` in a sentence becomes a real
// expression. When that expression reads a property of something undefined the page throws during the
// server render, the build still exits 0, and the page ships with an empty body. When it does not
// throw, the braces are replaced by an empty value and the sentence loses what it was showing.
//
// This marks every inline code span that contains mustaches as v-pre, so inline code shows the
// characters the author typed. scripts/check-rendered-pages.mjs is the guard for the symptom itself:
// a page that renders blank while the build passes.
export default function literalInlineCode(md) {
  md.core.ruler.push('literal-inline-code', (state) => {
    for (const token of state.tokens) {
      if (token.type !== 'inline' || !Array.isArray(token.children)) continue
      for (const child of token.children) {
        if (child.type === 'code_inline' && child.content.includes('{{')) {
          child.attrSet('v-pre', '')
        }
      }
    }
  })
}
