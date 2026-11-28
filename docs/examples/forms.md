# Forms and `v-model`

**Lab-backed example:** [`pages/forms.vue`](https://github.com/MahmoudAbdalrhmanMohamed/resux-lab/blob/main/pages/forms.vue) · [Open the live page](https://resux-lab.vercel.app/forms)

The Resux Lab form exercises text inputs, a select, a checkbox, submit prevention, a reset button and conditional output. Each field is backed by `useState()` so the page also checks compiler handling of `v-model` with resumable state.

## Form state

```vue
<script setup lang="ts">
const name = useState('form-name', () => '')
const email = useState('form-email', () => '')
const plan = useState('form-plan', () => 'starter')
const agreed = useState('form-agreed', () => false)
const saved = useState('form-saved', () => false)

function saveForm() {
  saved.value = true
}
</script>
```

## Bind native form controls

```vue
<form @submit.prevent="saveForm">
  <input placeholder="Name" v-model="name" />
  <input placeholder="Email" v-model="email" />

  <select v-model="plan">
    <option value="starter">Starter</option>
    <option value="scale">Scale</option>
    <option value="enterprise">Enterprise</option>
  </select>

  <label>
    <input type="checkbox" v-model="agreed" />
    I agree to test Resux form resume behavior.
  </label>

  <button type="submit">Save state</button>
</form>
```

The lab renders a live preview beside the form so each control can be checked independently before submit.

## Reset several fields in one action

```ts
function clearForm() {
  name.value = ''
  email.value = ''
  plan.value = 'starter'
  agreed.value = false
  saved.value = false
}
```

This is a useful regression pattern because one handler updates several bindings with different value types.

## Checkboxes and radios

A checkbox whose model is an array adds its value when it is checked and removes it when it is unchecked. The value is the checkbox's `value` attribute, its `:value` expression, or `"on"` when it has neither. Values are compared with `===`, so `:value="1"` and `value="1"` are different. Resux copies the array and assigns the copy back to the model. A checkbox whose model is not an array holds a boolean.

```vue
<script setup lang="ts">
const tags = ref(['b'])
const agreed = ref(false)
const color = ref('green')
</script>

<template>
  <input type="checkbox" value="a" v-model="tags" />
  <input type="checkbox" value="b" v-model="tags" />
  <input type="checkbox" v-model="agreed" />

  <input type="radio" name="color" value="red" v-model="color" />
  <input type="radio" name="color" value="green" v-model="color" />
</template>
```

A radio is checked when `String(model) === String(value)`, and picking it sets the model to its value. The radio's own `value` attribute is not changed. The server HTML already has the right boxes and radios checked, so the form is correct before any script runs. `Set` models, `true-value` and `false-value`, and the `.number` modifier are not supported. The `type` must be written as a plain `type="checkbox"` or `type="radio"`, not bound with `:type`.

## Selects and empty values

On a `<select>` with `v-model`, the server HTML marks the option that matches the model as `selected` (the first match, including options made by `v-for`, options in an `optgroup`, and the option with an empty value). The model wins over a `selected` written on another option, and when no option matches the model the options are left as written. A select with `multiple` is not changed and is not supported with `v-model` arrays. Setting a bound `value` back to an empty string clears a text input or selects the empty option in the browser, for example `name.value = ''` in a reset handler.

## Conditional confirmation

```vue
<p v-if="saved">Saved in resumable state.</p>
```

Use server-side validation for trust and security. Client state and `v-model` improve interaction, but they do not replace validation at the API/server boundary.

## Related

- [Template Syntax](/guide/template-syntax)
- [State and Reactivity](/guide/state)
- [Server API](/guide/server-api)
- [Input component](/components/input)
- [Select component](/components/select)
