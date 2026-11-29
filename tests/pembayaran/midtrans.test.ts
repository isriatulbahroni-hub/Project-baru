import { test } from 'node:test'
import assert from 'node:assert/strict'
import {
  bacaConfigPlaceholder,
} from './pembantu.ts'

test('placeholder', () => {
  assert.equal(bacaConfigPlaceholder(), true)
})
