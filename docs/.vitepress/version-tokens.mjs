// Pages name the release through %%TOKEN%% placeholders that this plugin fills with the version the
// build read from the npm registry, so no page carries the number itself. An unknown placeholder
// fails the build instead of shipping a raw %%...%% to a reader.
export const versionTokenPattern = /%%([A-Z0-9_]+)%%/g

/** The values a page can ask for, derived from what npm serves. */
export function versionTokenValues({ resux, createResux }) {
  const [major, minor] = resux.split('.')
  return {
    RESUX_VERSION: resux,
    RESUX_VERSION_LINE: `${major}.${minor}.x`,
    CREATE_RESUX_VERSION: createResux
  }
}

/** Fill the placeholders in one string; throws on a token no one defined. */
export function replaceVersionTokens(text, values) {
  if (typeof text !== 'string' || !text.includes('%%')) {
    return text
  }
  return text.replace(versionTokenPattern, (placeholder, name) => {
    if (!Object.hasOwn(values, name)) {
      throw new Error(
        `unknown documentation version token ${placeholder}; the tokens this build fills are ${Object.keys(values).join(', ')}`
      )
    }
    return values[name]
  })
}

/** markdown-it plugin: fill placeholders in text, code spans, fences and inline HTML. */
export function versionTokens(md, values) {
  md.core.ruler.push('resux_version_tokens', (state) => {
    const visit = (tokens) => {
      for (const token of tokens) {
        token.content = replaceVersionTokens(token.content, values)
        if (Array.isArray(token.children)) {
          visit(token.children)
        }
      }
    }
    visit(state.tokens)
  })
}
