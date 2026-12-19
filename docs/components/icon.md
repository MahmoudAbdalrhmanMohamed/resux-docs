# Icons

::: warning Vue runtime boundary
`RxIcon` is a Vue component from `resuxjs/ui`. It renders only inside a [Vue island](/guide/vue-islands) or another explicit Vue runtime boundary. A Resux page, or a file in `components/`, that writes `<RxIcon>` directly fails at request time with `500` and `Unknown component <RxIcon>`; importing the component does not register it with the page renderer. The examples below are island template content - see [the runnable wrapper](/components/#vue-runtime-boundary).
:::


Three different things are called `ResuxIcon` in Resux. They render different markup, so pick the one you mean.

| What | Where | Output |
| --- | --- | --- |
| `<ResuxIcon>` / `<Icon>` in a template | built into the template renderer, no import | `<span class="resux-icon">` around an inline `<svg>` |
| `RxIcon` (exported as `ResuxIcon` too) | `resuxjs/ui` | `<span class="rx-icon">[name]</span>`, placeholder text |
| `Icon` / `ResuxIcon` | `resuxjs/icons` | a Vue component that renders real SVG paths from an icon collection |

## The template primitive

`<ResuxIcon>` and `<Icon>` are built into templates. No import, no Vue boundary: the renderer writes the markup on the server and it resumes without JavaScript.

```vue
<template>
  <ResuxIcon name="check" />
  <ResuxIcon name="check" size="2rem" color="rebeccapurple" />
  <ResuxIcon name="check" unstyled class="my-icon" title="Done" />
</template>
```

It renders a `<span>` that carries the name and the size, wrapping an inline SVG:

```html
<span class="resux-icon" data-icon-name="check" style="font-size: 2rem; width: 2rem; height: 2rem; color: rebeccapurple;">
  <svg data-icon-name="check" viewBox="0 0 24 24" width="2rem" height="2rem" fill="currentColor" aria-hidden="true">…</svg>
</span>
```

### Props

| Prop | Type | Default | Description |
| --- | --- | --- | --- |
| `name` (or `icon`) | `string` | none | Icon name, lowercased. With no name, or a name that is not registered, the placeholder glyph renders and the span carries `data-icon-fallback="true"`. |
| `size` | `string` | the module's `defaultSize`, `1.25rem` when the project sets none | Applied as `font-size`, `width` and `height` on the span and as `width` and `height` on the SVG, so `2rem` or `24px` both work. |
| `color` | `string` | none | Applied as `color` on the span. The glyph paints with `currentColor`, so the colour reaches it. |
| `unstyled` | `boolean` | `false` | Omits the `resux-icon` class. Size, colour, `title`, `data-icon-name` and any class you pass still apply. |
| `title` | `string` | none | Emitted as the `title` attribute. |
| `class`, `style` | `string` | none | Merged into the span's `class` and `style`. |

Only those props are read. Other attributes on `<ResuxIcon>` are not passed through, so a custom `data-*` attribute is dropped.

The SVG is `aria-hidden="true"`, so it is decorative by default. Pair it with text when the icon carries meaning.

### Icon sources

Without a registered icon collection, every `<ResuxIcon>` renders the same placeholder circle with `data-icon-fallback="true"`, whatever the name. Register collections through the icons package (see [Icons](/icons/)) when you need real glyphs.

## The UI placeholder: `RxIcon`

`resuxjs/ui` exports `RxIcon`, also exported as `ResuxIcon`. It is a Vue component that renders text in brackets, which is useful while a design is in progress and not a real icon:

```ts
import { RxIcon } from 'resuxjs/ui'
```

```vue
<RxIcon name="check" />
```

```html
<span class="rx-icon" style="font-size: 1.25rem; color: currentColor;">[check]</span>
```

| Prop | Type | Default | Description |
| --- | --- | --- | --- |
| `name` | `string` | `'check'` | Text placed between square brackets. |
| `size` | `string \| number` | `'1.25rem'` | Applied to `font-size`; numeric values become pixels. |
| `color` | `string` | `'currentColor'` | Applied to inline text colour. |
| `unstyled` | `boolean` | `false` | Omits the `rx-icon` class. |

Because it emits visible text such as `[check]`, screen readers may read it. Use the template primitive or the icons package for anything a user should not hear as text.

## Telling the symbols apart

All three names collide:

```ts
import { ResuxIcon as UiIcon } from 'resuxjs/ui'
import { ResuxIcon as SvgIcon } from 'resuxjs/icons'
```

Inside a template, `<ResuxIcon>` is always the built-in primitive; importing a component with the same name does not change that.

## `RxIcon` from `resuxjs/ui`

The component exported by the UI package is a placeholder, not an SVG: it renders `<span class="rx-icon">[name]</span>` and leaves the drawing to a build step or to your own styling. It is the one to reach for only when the surrounding region is already a Vue island; the template primitive above needs no runtime.

| Prop | Type | Default | Description |
| --- | --- | --- | --- |
| `name` | `string` | `'check'` | Rendered as the placeholder text `[name]`. |
| `size` | `string \| number` | `'1.25rem'` | Applied as `font-size` on the span. A number, or a string of digits, becomes pixels. |
| `color` | `string` | `'currentColor'` | Applied as `color` on the span. |
| `unstyled` | `boolean` | `false` | Omits the `rx-icon` class. |

It declares no events and no slots.

## Related

- [Full Icons documentation](/icons/)
- [Button](./button.md)
