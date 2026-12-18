import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { PLATFORM_MATRIX, canSameScreenVersus, detectPlatform } from '../src/game/platform.js';

const index = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
const app = readFileSync(new URL('../src/game/app.js', import.meta.url), 'utf8');
const actions = readFileSync(new URL('../src/game/app-actions.js', import.meta.url), 'utf8');

test('phone detection covers portrait and landscape Infinix sizes', () => {
  assert.equal(detectPlatform({ coarsePointer: true, width: 360, height: 806 }), 'phone');
  assert.equal(detectPlatform({ coarsePointer: true, width: 806, height: 360 }), 'phone');
  assert.equal(detectPlatform({ coarsePointer: true, width: 844, height: 390 }), 'phone');
});

test('PC keeps same-screen versus with keyboard or gamepad', () => {
  assert.equal(detectPlatform({ coarsePointer: false, width: 1280, height: 720 }), 'pc');
  assert.equal(detectPlatform({ coarsePointer: true, width: 1280, height: 800 }), 'pc');
  assert.equal(canSameScreenVersus('pc'), true);
  assert.equal(canSameScreenVersus('phone'), false);
});

test('platform matrix routes every feature instead of removing it', () => {
  assert.equal(PLATFORM_MATRIX.pc.sameScreenVersus, true);
  assert.equal(PLATFORM_MATRIX.pc.boothBigScreen, true);
  assert.equal(PLATFORM_MATRIX.pc.gamepads, true);
  assert.equal(PLATFORM_MATRIX.phone.vsCpu, true);
  assert.equal(PLATFORM_MATRIX.phone.training, true);
  assert.equal(PLATFORM_MATRIX.phone.phoneVsPhoneQr, true);
  assert.equal(PLATFORM_MATRIX.phone.boothJoinQr, true);
  assert.equal(PLATFORM_MATRIX.phone.boothTools, false);
  assert.equal(PLATFORM_MATRIX.booth.qrRoomTwoPhones, true);
  assert.equal(PLATFORM_MATRIX.booth.queueRemoval, 'operator-only');
  assert.equal(PLATFORM_MATRIX.booth.csv, 'operator-only');
});

test('menu labels make PC ONLY, QR and BOOTH routing explicit', () => {
  assert.match(index, /2 PLAYERS<small>PC ONLY · same screen<\/small>/);
  assert.match(index, /PHONE VS PHONE<small>QR · own controls<\/small>/);
  assert.match(index, /BOOTH QR · king of the hill/);
  assert.match(index, /BOOTH TOOLS<small>BOOTH · queue · board<\/small>/);
  assert.match(index, /id="platform-note"/);
});

test('phone cannot bypass same-screen versus through action, select, fight or deep link', () => {
  assert.match(actions, /'mode-versus': \(\) => app\.guardSameScreenVersus\(\) && app\.openSelect\('versus'\)/);
  assert.match(app, /if \(mode === 'versus' && !this\.guardSameScreenVersus\(\)\) return false;/);
  assert.match(app, /if \(this\.mode === 'versus' && !this\.guardSameScreenVersus\(\)\) return false;/);
  assert.match(app, /Deep links cannot bypass the platform matrix/);
  assert.match(app, /setDisabled\('mode-versus', phone/);
  assert.match(app, /setDisabled\('booth-tools', phone/);
  assert.match(app, /setDisabled\('controllers', phone/);
});

test('static booth exposes zero-setup local KOTH without hiding QR server need', () => {
  assert.match(index, /ZERO-SETUP LOCAL KOTH/);
  assert.match(index, /same PC screen · no server/);
});
