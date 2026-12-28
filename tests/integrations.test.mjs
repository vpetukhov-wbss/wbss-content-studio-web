import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  canConfirmRecording,
  integrationMessages,
  shopCheckNotice,
} from '../src/app/core/integration-messages.ts';

test('only explicit shop successes are positive and public access is distinct from a staff session', () => {
  for (const status of ['stage_ok', 'stage_public']) {
    assert.deepEqual(shopCheckNotice(status), { text: integrationMessages[status], error: false });
  }
  assert.notEqual(shopCheckNotice('stage_public').text, shopCheckNotice('stage_ok').text);
});

test('shop diagnostics show marker failures and reject unknown or malformed responses', () => {
  for (const status of ['stage_marker', 'stage_api_marker', 'stage_session', 'stage_role']) {
    assert.deepEqual(shopCheckNotice(status), { text: integrationMessages[status], error: true });
  }
  for (const status of [null, undefined, {}, ['stage_ok'], 'stage_new', 'voice_ok', 'constructor']) {
    assert.equal(shopCheckNotice(status).error, true);
    assert.match(shopCheckNotice(status).text, /не завърши/);
  }
});

test('recording needs a ready report, verified staff session and verified voices together', () => {
  const verified = { ready: true, shop: 'stage_ok', voice: 'voice_ok' };
  assert.equal(canConfirmRecording(verified), true);
  for (const change of [
    { ready: false }, { ready: 'true' }, { shop: 'stage_public' }, { shop: 'stage_marker' },
    { shop: 'stage_api_marker' }, { voice: 'voice_denied' }, { voice: 'unknown' },
  ]) {
    assert.equal(canConfirmRecording({ ...verified, ...change }), false);
  }
});
