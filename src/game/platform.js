// Platform matrix: what belongs on PC, on a phone, and on the booth screen.
// Same-screen 2 PLAYERS needs a keyboard/gamepad-sized screen. On a phone it
// squeezed two full touch sets into one display and clipped JUMP, so phones
// use QR rooms instead: every player gets one full control set on their own
// device. No feature is removed; it is routed to the screen it fits.

export const PLATFORM_MATRIX = Object.freeze({
  pc: Object.freeze({
    label: 'PC',
    vsCpu: true,
    sameScreenVersus: true,
    training: true,
    phoneVsPhoneQr: true,
    boothBigScreen: true,
    boothTools: true,
    gamepads: true,
    leaderboard: true,
    initialCard: true,
    arena: true,
    settings: true,
    operator: 'hidden',
  }),
  phone: Object.freeze({
    label: 'PHONE',
    vsCpu: true,
    sameScreenVersus: false,
    training: true,
    phoneVsPhoneQr: true,
    boothJoinQr: true,
    boothBigScreen: false,
    boothTools: false,
    gamepads: false,
    leaderboard: true,
    initialCard: true,
    arena: true,
    settings: true,
    operator: 'hidden',
  }),
  booth: Object.freeze({
    label: 'BOOTH',
    kothQueue: true,
    championStreak: true,
    qrRoomTwoPhones: true,
    spectatorBoard: true,
    leaderboard: true,
    operator: 'hidden',
    queueRemoval: 'operator-only',
    csv: 'operator-only',
  }),
});

/**
 * Phone = coarse pointer on a small screen (either orientation).
 * A large touchscreen laptop/tablet keeps the PC matrix; a desktop browser
 * narrowed to a phone-sized window without touch also keeps PC controls,
 * because keyboard/gamepad same-screen play still fits there.
 */
export function detectPlatform({ coarsePointer = false, width = 0, height = 0 } = {}) {
  const shortSide = Math.min(Number(width) || 0, Number(height) || 0);
  return coarsePointer && shortSide > 0 && shortSide <= 600 ? 'phone' : 'pc';
}

export function canSameScreenVersus(platform) {
  return PLATFORM_MATRIX[platform]?.sameScreenVersus === true;
}

export function platformNote(platform) {
  return platform === 'phone'
    ? 'PHONE · QR own controls · 2P PC only'
    : 'PC · keyboard/gamepad same screen ready · booth QR for phones';
}
