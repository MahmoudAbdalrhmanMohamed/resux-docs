# VerificationCode

::: warning Vue runtime boundary
`RxVerificationCode` is a Vue component from `resuxjs/ui`. It renders only inside a [Vue island](/guide/vue-islands) or another explicit Vue runtime boundary. A Resux page, or a file in `components/`, that writes `<RxVerificationCode>` directly fails at request time with `500` and `Unknown component <RxVerificationCode>`; importing the component does not register it with the page renderer. The examples below are island template content - see [the runnable wrapper](/components/#vue-runtime-boundary).
:::


`RxVerificationCode` (with alias `ResuxVerificationCode`) is an interactive pin-code input component exported by `resuxjs/ui`. It provides an animated, accessible pin-entry interface with numeric or alphanumeric input masking, smooth collapsing state transitions, verifying pulse indicators, and error shake animations.

::: warning Vue runtime boundary
`RxVerificationCode` is part of `resuxjs/ui` and belongs inside a [Vue island](/guide/vue-islands) or an explicit Vue runtime context.
:::

## Basic usage

```vue
<script setup lang="ts">
import { ref } from 'vue'
import { RxVerificationCode, type VerificationCodeStatus } from 'resuxjs/ui'

const code = ref('')
const status = ref<VerificationCodeStatus>('idle')

async function handleComplete(completedCode: string) {
  status.value = 'verifying'
  try {
    const response = await fetch('/api/verify-code', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ code: completedCode })
    })
    if (response.ok) {
      status.value = 'success'
    } else {
      status.value = 'error'
    }
  } catch {
    status.value = 'error'
  }
}
</script>

<template>
  <RxVerificationCode
    v-model="code"
    :length="6"
    mode="numeric"
    :status="status"
    @complete="handleComplete"
  />
</template>
```

## Props

| Prop | Type | Default | Description |
| --- | --- | --- | --- |
| `modelValue` | `string` | `''` | Current verification code string. Supports `v-model`. |
| `length` | `number` | `4` | Total number of code input cells (typically 4, 6, or 8). The default is 4; pass `:length="6"` for a six-digit code. |
| `mode` | `'numeric' \| 'alphanumeric'` | `'numeric'` | Input validation mode. `'numeric'` accepts digits `0-9`; `'alphanumeric'` accepts `A-Z, a-z, 0-9` and upper-cases letters, so a typed `ab12` is held and emitted as `AB12`. |
| `status` | `'idle' \| 'verifying' \| 'success' \| 'error'` | `'idle'` | Interactive status controlling animation states and status indicators. |
| `autoFocus` | `boolean` | `false` | Automatically focus the first input cell on mount (ignored while `disabled`). |
| `disabled` | `boolean` | `false` | Disables input interaction and darkens cell borders. |
| `unstyled` | `boolean` | `false` | Omits default theme styling for custom CSS implementations. |
| `ariaLabel` | `string` | `'Verification code'` | Accessible label for screen readers. |
| `errorText` | `string` | `'The verification code is invalid'` | Accessible error message displayed and announced when `status="error"`. |
| `mask` | `boolean` | `false` | Masks entered digits (password-style cells). |
| `name` | `string` | `''` | Form field name applied to the cell inputs. |
| `verifyingText` | `string` | `'Verifying…'` | Status message shown while `status="verifying"`. |
| `successText` | `string` | `'Verified and secure'` | Status message shown when `status="success"`. |

## Events

| Event | Payload | Description |
| --- | --- | --- |
| `update:modelValue` | `(value: string)` | Emitted whenever the code string changes. |
| `change` | `(value: string)` | Emitted when an input cell updates. |
| `complete` | `(value: string)` | Emitted when all cells are filled. Use this to trigger automated verification requests. |
| `focus` | `(event: FocusEvent)` | Emitted when the hidden input takes focus. |
| `blur` | `(event: FocusEvent)` | Emitted when the hidden input loses focus. |

## Interactive Animation States

1. **Cell Fill & Active Cell**:
   - As digits are entered, cells animate with a subtle fill gradient.
   - The active cell highlights with an accent border.
2. **Collapsing Phase**:
   - When transitioning into `'verifying'`, cells smoothly collapse together before revealing the status orb.
3. **Verifying Orb**:
   - A pulsing orb with a spinning loader indicates that the verification request is pending.
4. **Success State**:
   - The status orb transitions into a green checkmark (`✓`) with a confirmation message.
5. **Error Shake**:
   - On verification failure (`status="error"`), the input cells shake horizontally, highlight in red, and reveal the error text. Focus returns to the input cells so the user can easily re-type.
