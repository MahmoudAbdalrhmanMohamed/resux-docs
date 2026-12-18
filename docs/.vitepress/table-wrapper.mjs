// A table that scrolls sideways has to be the thing that scrolls, and a `display: block` table is a
// block box whose rows are laid out by an anonymous table inside it. The anonymous table is sized by
// its content, so a table whose text is narrow stops short of the block's right edge while the
// border, the radius and the header background belong to the full-width block: an empty band inside
// the table's own border.
//
// Wrapping the table in a scroll container lets the table stay a table, sized by its content and
// stretched to the wrapper with `min-width: 100%`, while the wrapper carries the border, the radius
// and the horizontal scroll. The wrapper is added here rather than in the theme CSS because there is
// no element around a markdown table to style.
export default function tableWrapper(md) {
  md.renderer.rules.table_open = (tokens, idx, options, env, self) =>
    `<div class="vp-table-scroll">${self.renderToken(tokens, idx, options)}`
  md.renderer.rules.table_close = (tokens, idx, options, env, self) =>
    `${self.renderToken(tokens, idx, options)}</div>`
}
