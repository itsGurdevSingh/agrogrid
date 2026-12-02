/**
 * Translation_Layer: every farmer-facing string lives here, in English and
 * Punjabi (ਪੰਜਾਬੀ). Pure module: no React, browser, or clock dependencies.
 *
 * Placeholders use `{name}` syntax and are filled from the optional `params`
 * argument of `t`. The Operator_Panel is English-only and is not covered.
 */

export type Language = 'en' | 'pa';

export const LANGUAGES: readonly Language[] = ['en', 'pa'];
export const DEFAULT_LANGUAGE: Language = 'en';

interface Entry {
  en: string;
  pa: string;
}

const STRINGS = {
  // App / header
  'app.name': { en: 'AgroGrid', pa: 'ਐਗਰੋਗ੍ਰਿਡ' },
  'app.tagline': {
    en: 'Village feeder power and tubewell timings',
    pa: 'ਪਿੰਡ ਦੇ ਫੀਡਰ ਦੀ ਬਿਜਲੀ ਅਤੇ ਟਿਊਬਵੈੱਲ ਦੇ ਸਮੇਂ',
  },
  'lang.toggle.label': { en: 'Language', pa: 'ਭਾਸ਼ਾ' },
  'lang.en': { en: 'English', pa: 'English' },
  'lang.pa': { en: 'ਪੰਜਾਬੀ', pa: 'ਪੰਜਾਬੀ' },
  'lang.switchToEn': { en: 'Switch to English', pa: 'ਅੰਗਰੇਜ਼ੀ ਵਿੱਚ ਬਦਲੋ' },
  'lang.switchTo': { en: 'Switch to Punjabi', pa: 'ਅੰਗਰੇਜ਼ੀ ਵਿੱਚ ਬਦਲੋ' },

  // Navigation
  'nav.label': { en: 'Main navigation', pa: 'ਮੁੱਖ ਮੀਨੂ' },

  // Feeder status labels
  'status.ACTIVE': { en: 'Power on now', pa: 'ਬਿਜਲੀ ਹੁਣ ਚਾਲੂ' },
  'status.QUEUED': { en: 'Next turn', pa: 'ਅਗਲੀ ਵਾਰੀ' },
  'status.FAULT': { en: 'Fault', pa: 'ਖ਼ਰਾਬੀ' },
  'status.COMPENSATION': { en: 'Make-up power', pa: 'ਪੂਰਤੀ ਦੀ ਬਿਜਲੀ' },

  // Block names
  'block.A': { en: 'Block A (06:00-14:00)', pa: 'ਬਲਾਕ A (06:00-14:00)' },
  'block.B': { en: 'Block B (14:00-22:00)', pa: 'ਬਲਾਕ B (14:00-22:00)' },
  'block.C': { en: 'Block C (22:00-06:00)', pa: 'ਬਲਾਕ C (22:00-06:00)' },
  'block.IDLE': { en: 'Rest day (no power)', pa: 'ਛੁੱਟੀ (ਬਿਜਲੀ ਨਹੀਂ)' },
  'block.short.A': { en: 'Block A', pa: 'ਬਲਾਕ A' },
  'block.short.B': { en: 'Block B', pa: 'ਬਲਾਕ B' },
  'block.short.C': { en: 'Block C', pa: 'ਬਲਾਕ C' },
  'block.short.IDLE': { en: 'Rest', pa: 'ਛੁੱਟੀ' },
  'block.kind.day': { en: 'Day power', pa: 'ਦਿਨ ਦੀ ਬਿਜਲੀ' },
  'block.kind.night': { en: 'Night power', pa: 'ਰਾਤ ਦੀ ਬਿਜਲੀ' },
  'block.kind.idle': { en: 'No power', pa: 'ਬਿਜਲੀ ਨਹੀਂ' },

  // Fault categories and fault card
  'fault.category.KNOWN': { en: 'Fault: cause known', pa: 'ਖ਼ਰਾਬੀ: ਕਾਰਨ ਪਤਾ ਹੈ' },
  'fault.category.UNKNOWN': { en: 'Fault: cause not known yet', pa: 'ਖ਼ਰਾਬੀ: ਕਾਰਨ ਅਜੇ ਪਤਾ ਨਹੀਂ' },
  'fault.reason': { en: 'Reason', pa: 'ਕਾਰਨ' },
  'fault.eta': { en: 'Back by about', pa: 'ਲਗਭਗ ਠੀਕ ਹੋਵੇਗੀ' },
  'fault.underInvestigation': {
    en: 'We are checking the cause',
    pa: 'ਕਾਰਨ ਦੀ ਜਾਂਚ ਹੋ ਰਹੀ ਹੈ',
  },
  'fault.compensationWindow': {
    en: 'Make-up power window',
    pa: 'ਪੂਰਤੀ ਦੀ ਬਿਜਲੀ ਦਾ ਸਮਾਂ',
  },
  'fault.title': { en: 'Fault: {feeder}', pa: 'ਖ਼ਰਾਬੀ: {feeder}' },

  // Lineman
  'lineman.title': { en: 'Lineman', pa: 'ਲਾਈਨਮੈਨ' },
  'lineman.name': { en: 'Name', pa: 'ਨਾਮ' },
  'lineman.phone': { en: 'Phone', pa: 'ਫ਼ੋਨ' },
  'lineman.call': { en: 'Call lineman', pa: 'ਲਾਈਨਮੈਨ ਨੂੰ ਕਾਲ ਕਰੋ' },
  'lineman.call.aria': {
    en: 'Call lineman {name} at {phone}',
    pa: 'ਲਾਈਨਮੈਨ {name} ਨੂੰ {phone} ਉੱਤੇ ਕਾਲ ਕਰੋ',
  },
  'time.placeholder': { en: '--:--', pa: '--:--' },
  'feeder.timer.label': { en: 'Time left', pa: 'ਬਾਕੀ ਸਮਾਂ' },

  // Feeder card / lists
  'feeder.queuePosition': { en: 'Turn {n}', pa: 'ਵਾਰੀ {n}' },
  'feeder.block': { en: 'Block', pa: 'ਬਲਾਕ' },
  'feeder.nextStart': { en: 'Next power', pa: 'ਅਗਲੀ ਬਿਜਲੀ' },
  'feeder.remaining': { en: 'Power left', pa: 'ਬਿਜਲੀ ਬਾਕੀ' },
  'feeder.startsIn': { en: 'Starts in', pa: 'ਸ਼ੁਰੂ ਹੋਣ ਵਿੱਚ' },
  'feeder.compensationRemaining': {
    en: 'Make-up power left',
    pa: 'ਪੂਰਤੀ ਦੀ ਬਿਜਲੀ ਬਾਕੀ',
  },
  'feeder.compensationFrom': {
    en: 'Make-up power {start} to {end}',
    pa: 'ਪੂਰਤੀ ਦੀ ਬਿਜਲੀ {start} ਤੋਂ {end}',
  },
  'feeder.linemanLine': { en: 'Lineman: {name}', pa: 'ਲਾਈਨਮੈਨ: {name}' },
  'feeder.noData': { en: 'No feeders to show', pa: 'ਦਿਖਾਉਣ ਲਈ ਕੋਈ ਫੀਡਰ ਨਹੀਂ' },
  'time.hoursShort': { en: 'h', pa: 'ਘੰ' },
  'time.minutesShort': { en: 'min', pa: 'ਮਿੰਟ' },
  'time.remainingFormat': { en: '{h} h {m} min', pa: '{h} ਘੰ {m} ਮਿੰਟ' },

  // Pages
  'page.allFeeders.title': { en: 'All Feeders', pa: 'ਸਾਰੇ ਫੀਡਰ' },
  'page.allFeeders.subtitle': {
    en: 'Who gets power next, soonest first.',
    pa: 'ਅਗਲੀ ਬਿਜਲੀ ਕਿਸ ਨੂੰ ਮਿਲੇਗੀ, ਜਲਦੀ ਵਾਲੇ ਪਹਿਲਾਂ।',
  },
  'page.myFeeders.title': { en: 'My Feeders', pa: 'ਮੇਰੇ ਫੀਡਰ' },
  'page.myFeeders.subtitle': {
    en: 'Your saved feeders and when they get power.',
    pa: 'ਤੁਹਾਡੇ ਸੰਭਾਲੇ ਫੀਡਰ ਅਤੇ ਉਨ੍ਹਾਂ ਦੀ ਬਿਜਲੀ ਦਾ ਸਮਾਂ।',
  },
  'page.fairness.title': { en: 'Fair turns', pa: 'ਬਰਾਬਰ ਵਾਰੀਆਂ' },
  'page.fairness.subtitle': {
    en: 'Day, night and rest turns for the next 7 days.',
    pa: 'ਅਗਲੇ 7 ਦਿਨਾਂ ਦੀਆਂ ਦਿਨ, ਰਾਤ ਅਤੇ ਛੁੱਟੀ ਦੀਆਂ ਵਾਰੀਆਂ।',
  },
  'fairness.day': { en: 'Day', pa: 'ਦਿਨ' },
  'fairness.feeder': { en: 'Feeder', pa: 'ਫੀਡਰ' },
  'fairness.yourFeeder': { en: 'Your feeder', pa: 'ਤੁਹਾਡਾ ਫੀਡਰ' },

  // Watchlist / pinning
  'watchlist.empty.title': { en: 'No feeders saved yet', pa: 'ਹਾਲੇ ਕੋਈ ਫੀਡਰ ਸੰਭਾਲਿਆ ਨਹੀਂ' },
  'watchlist.empty.help': {
    en: 'Save your feeder in one of three ways: tap the map, use your location, or search by name.',
    pa: 'ਆਪਣਾ ਫੀਡਰ ਤਿੰਨ ਤਰੀਕਿਆਂ ਨਾਲ ਸੰਭਾਲੋ: ਨਕਸ਼ੇ ਉੱਤੇ ਛੋਹੋ, ਆਪਣੀ ਥਾਂ ਵਰਤੋ, ਜਾਂ ਨਾਮ ਨਾਲ ਖੋਜੋ।',
  },
  'watchlist.pin': { en: 'Save this feeder', pa: 'ਇਹ ਫੀਡਰ ਸੰਭਾਲੋ' },
  'watchlist.pin.confirm': { en: 'Save {feeder} to My Feeders?', pa: '{feeder} ਨੂੰ ਮੇਰੇ ਫੀਡਰ ਵਿੱਚ ਸੰਭਾਲਣਾ ਹੈ?' },
  'watchlist.remove': { en: 'Remove', pa: 'ਹਟਾਓ' },
  'watchlist.alreadySaved': {
    en: '{feeder} is already saved.',
    pa: '{feeder} ਪਹਿਲਾਂ ਹੀ ਸੰਭਾਲਿਆ ਹੋਇਆ ਹੈ।',
  },
  'watchlist.added': { en: '{feeder} saved.', pa: '{feeder} ਸੰਭਾਲਿਆ ਗਿਆ।' },
  'pin.pin': { en: 'Pin', pa: 'ਪਿੰਨ ਕਰੋ' },
  'pin.pinned': { en: 'Pinned', pa: 'ਪਿੰਨ ਕੀਤਾ' },
  'pin.pin.aria': { en: 'Pin {feeder} to My Feeders', pa: '{feeder} ਨੂੰ ਮੇਰੇ ਫੀਡਰਾਂ ਵਿੱਚ ਪਿੰਨ ਕਰੋ' },
  'pin.pinned.aria': { en: '{feeder} is pinned to My Feeders', pa: '{feeder} ਮੇਰੇ ਫੀਡਰਾਂ ਵਿੱਚ ਪਿੰਨ ਕੀਤਾ ਹੋਇਆ ਹੈ' },
  'feeder.zoom': { en: 'Zoom', pa: 'ਜ਼ੂਮ' },
  'feeder.zoom.aria': { en: 'Zoom map to {feeder}', pa: 'ਨਕਸ਼ੇ ਨੂੰ {feeder} ਉੱਤੇ ਜ਼ੂਮ ਕਰੋ' },
  'feeder.details': { en: 'View details', pa: 'ਵੇਰਵੇ ਵੇਖੋ' },
  'feeder.details.aria': { en: 'View details of {feeder}', pa: '{feeder} ਦੇ ਵੇਰਵੇ ਵੇਖੋ' },
  'pin.byMap': { en: 'Tap on the map', pa: 'ਨਕਸ਼ੇ ਉੱਤੇ ਛੋਹੋ' },
  'pin.byLocation': { en: 'Use my location', pa: 'ਮੇਰੀ ਥਾਂ ਵਰਤੋ' },
  'pin.bySearch': { en: 'Search', pa: 'ਖੋਜ' },
  'pin.search.placeholder': {
    en: 'Feeder, landmark or transformer',
    pa: 'ਫੀਡਰ, ਨਿਸ਼ਾਨੀ ਜਾਂ ਟ੍ਰਾਂਸਫਾਰਮਰ',
  },
  'pin.search.noResults': { en: 'No matching feeders', pa: 'ਕੋਈ ਮੇਲ ਖਾਂਦਾ ਫੀਡਰ ਨਹੀਂ' },
  'pin.location.unavailable': {
    en: 'Location is unavailable. You can still tap the map or search.',
    pa: 'ਥਾਂ ਦੀ ਜਾਣਕਾਰੀ ਉਪਲਬਧ ਨਹੀਂ। ਤੁਸੀਂ ਫਿਰ ਵੀ ਨਕਸ਼ਾ ਛੋਹ ਸਕਦੇ ਹੋ ਜਾਂ ਖੋਜ ਕਰ ਸਕਦੇ ਹੋ।',
  },
  'pin.location.noMatch': {
    en: 'No feeder matches your location.',
    pa: 'ਤੁਹਾਡੀ ਥਾਂ ਨਾਲ ਕੋਈ ਫੀਡਰ ਮੇਲ ਨਹੀਂ ਖਾਂਦਾ।',
  },
  'pin.location.nearest': { en: 'Nearest feeder: {feeder}', pa: 'ਸਭ ਤੋਂ ਨੇੜੇ ਦਾ ਫੀਡਰ: {feeder}' },
  'pin.location.matched': { en: 'Your location is on {feeder}.', pa: 'ਤੁਹਾਡੀ ਥਾਂ {feeder} ਉੱਤੇ ਹੈ।' },
  'common.yes': { en: 'Yes', pa: 'ਹਾਂ' },
  'common.no': { en: 'No', pa: 'ਨਹੀਂ' },
  'common.confirm': { en: 'Confirm', pa: 'ਪੱਕਾ ਕਰੋ' },
  'common.cancel': { en: 'Cancel', pa: 'ਰੱਦ ਕਰੋ' },
  'common.close': { en: 'Close', pa: 'ਬੰਦ ਕਰੋ' },
  'common.loading': { en: 'Loading…', pa: 'ਲੋਡ ਹੋ ਰਿਹਾ ਹੈ…' },
  'common.none': { en: 'None', pa: 'ਕੋਈ ਨਹੀਂ' },

  // Bell / subscriptions
  'bell.subscribed': { en: 'Alerts on', pa: 'ਅਲਰਟ ਚਾਲੂ' },
  'bell.unsubscribed': { en: 'Alerts off', pa: 'ਅਲਰਟ ਬੰਦ' },
  'bell.label.on': {
    en: 'Alerts on for {feeder}. Tap to turn off.',
    pa: '{feeder} ਲਈ ਅਲਰਟ ਚਾਲੂ ਹਨ। ਬੰਦ ਕਰਨ ਲਈ ਛੋਹੋ।',
  },
  'bell.label.off': {
    en: 'Alerts off for {feeder}. Tap to turn on.',
    pa: '{feeder} ਲਈ ਅਲਰਟ ਬੰਦ ਹਨ। ਚਾਲੂ ਕਰਨ ਲਈ ਛੋਹੋ।',
  },

  // Notification center
  'notif.bell.label': { en: 'Notifications', pa: 'ਸੂਚਨਾਵਾਂ' },
  'notif.bell.labelUnread': {
    en: 'Notifications, {n} unread',
    pa: 'ਸੂਚਨਾਵਾਂ, {n} ਨਾ-ਪੜ੍ਹੀਆਂ',
  },
  'notif.drawer.title': { en: 'Notifications', pa: 'ਸੂਚਨਾਵਾਂ' },
  'notif.drawer.empty': { en: 'No notifications yet', pa: 'ਹਾਲੇ ਕੋਈ ਸੂਚਨਾ ਨਹੀਂ' },
  'notif.clear': { en: 'Clear all', pa: 'ਸਭ ਸਾਫ਼ ਕਰੋ' },
  'notif.permission.request': {
    en: 'Turn on phone notifications',
    pa: 'ਫ਼ੋਨ ਦੀਆਂ ਸੂਚਨਾਵਾਂ ਚਾਲੂ ਕਰੋ',
  },
  'notif.permission.denied': {
    en: 'Phone notifications are blocked. Alerts still show in the app.',
    pa: 'ਫ਼ੋਨ ਦੀਆਂ ਸੂਚਨਾਵਾਂ ਬੰਦ ਹਨ। ਅਲਰਟ ਫਿਰ ਵੀ ਐਪ ਵਿੱਚ ਦਿਖਣਗੇ।',
  },
  'toast.dismiss': { en: 'Dismiss', pa: 'ਹਟਾਓ' },

  // Alert messages, one set per AlertType. title/body take {feeder} and {time}.
  'alert.ACTIVE.title': { en: 'Power on now: {feeder}', pa: 'ਬਿਜਲੀ ਚਾਲੂ: {feeder}' },
  'alert.ACTIVE.body': {
    en: '{feeder} has power now. Run your tubewell. ({time})',
    pa: '{feeder} ਵਿੱਚ ਹੁਣ ਬਿਜਲੀ ਹੈ। ਆਪਣਾ ਟਿਊਬਵੈੱਲ ਚਲਾਓ। ({time})',
  },
  'alert.COMPENSATION.title': {
    en: 'Make-up power: {feeder}',
    pa: 'ਪੂਰਤੀ ਦੀ ਬਿਜਲੀ: {feeder}',
  },
  'alert.COMPENSATION.body': {
    en: '{feeder} gets make-up power for the power it lost. ({time})',
    pa: '{feeder} ਨੂੰ ਗੁਆਚੀ ਬਿਜਲੀ ਦੀ ਪੂਰਤੀ ਲਈ ਸਮਾਂ ਮਿਲਿਆ ਹੈ। ({time})',
  },
  'alert.FAULT.title': { en: 'Fault: {feeder}', pa: 'ਖ਼ਰਾਬੀ: {feeder}' },
  'alert.FAULT.body': {
    en: 'Fault on {feeder}. Power is off. ({time})',
    pa: '{feeder} ਵਿੱਚ ਖ਼ਰਾਬੀ ਹੈ। ਬਿਜਲੀ ਬੰਦ ਹੈ। ({time})',
  },
  'alert.SCHEDULE_CHANGE.title': {
    en: 'Turn changed: {feeder}',
    pa: 'ਵਾਰੀ ਬਦਲੀ: {feeder}',
  },
  'alert.SCHEDULE_CHANGE.body': {
    en: 'The power turn of {feeder} has changed. ({time})',
    pa: '{feeder} ਦੀ ਬਿਜਲੀ ਦੀ ਵਾਰੀ ਬਦਲ ਗਈ ਹੈ। ({time})',
  },

  // Map
  'map.title': { en: 'Feeder map', pa: 'ਫੀਡਰ ਦਾ ਨਕਸ਼ਾ' },
  'map.tilesFailed': {
    en: 'The map did not load. Showing the feeder list instead.',
    pa: 'ਨਕਸ਼ਾ ਨਹੀਂ ਖੁੱਲ੍ਹਿਆ। ਇਸ ਦੀ ਥਾਂ ਫੀਡਰਾਂ ਦੀ ਸੂਚੀ ਦਿਖਾਈ ਜਾ ਰਹੀ ਹੈ।',
  },
  'map.listView': { en: 'Feeder list', pa: 'ਫੀਡਰ ਸੂਚੀ' },
  'map.popup.status': { en: 'Now', pa: 'ਹੁਣ' },
  'map.popup.queue': { en: 'Turn', pa: 'ਵਾਰੀ' },
  'map.popup.projectedStart': { en: 'Next power', pa: 'ਅਗਲੀ ਬਿਜਲੀ' },
  'map.popup.pinAction': { en: 'Save to My Feeders', pa: 'ਮੇਰੇ ਫੀਡਰਾਂ ਵਿੱਚ ਸੰਭਾਲੋ' },
  'map.popup.saved': { en: 'Saved in My Feeders', pa: 'ਮੇਰੇ ਫੀਡਰਾਂ ਵਿੱਚ ਸੰਭਾਲਿਆ ਹੋਇਆ' },
  'map.loading': { en: 'Loading map.', pa: 'ਨਕਸ਼ਾ ਲੋਡ ਹੋ ਰਿਹਾ ਹੈ।' },

  // Generic
  'error.generic': { en: 'Something went wrong.', pa: 'ਕੁਝ ਗਲਤ ਹੋ ਗਿਆ।' },
  'notice.stateReset': {
    en: 'Saved data was damaged, so it was cleared.',
    pa: 'ਸੰਭਾਲਿਆ ਡਾਟਾ ਖ਼ਰਾਬ ਸੀ, ਇਸ ਲਈ ਮਿਟਾ ਦਿੱਤਾ ਗਿਆ।',
  },
  'notif.permission.unsupported': {
    en: 'This device does not support phone notifications. Alerts still show in the app.',
    pa: 'ਇਹ ਡਿਵਾਈਸ ਫ਼ੋਨ ਦੀਆਂ ਸੂਚਨਾਵਾਂ ਨੂੰ ਸਹਿਯੋਗ ਨਹੀਂ ਦਿੰਦੀ। ਅਲਰਟ ਫਿਰ ਵੀ ਐਪ ਵਿੱਚ ਦਿਖਣਗੇ।',
  },
  'notif.permission.granted': {
    en: 'Phone notifications are on.',
    pa: 'ਫ਼ੋਨ ਦੀਆਂ ਸੂਚਨਾਵਾਂ ਚਾਲੂ ਹਨ।',
  },
  'toast.region': { en: 'New alerts', pa: 'ਨਵੇਂ ਅਲਰਟ' },

  // My Feeders screen
  'myFeeders.savedHeading': { en: 'Saved feeders', pa: 'ਸੰਭਾਲੇ ਹੋਏ ਫੀਡਰ' },
  'myFeeders.addHeading': { en: 'Add a feeder', pa: 'ਫੀਡਰ ਜੋੜੋ' },
  'myFeeders.instructions.map': {
    en: '1. Map: tap your feeder on the map below.',
    pa: '1. ਨਕਸ਼ਾ: ਹੇਠਾਂ ਨਕਸ਼ੇ ਉੱਤੇ ਆਪਣੇ ਫੀਡਰ ਨੂੰ ਛੋਹੋ।',
  },
  'myFeeders.instructions.location': {
    en: '2. Location: press "Use my location" to find the feeder at your spot.',
    pa: '2. ਥਾਂ: ਆਪਣੀ ਥਾਂ ਦਾ ਫੀਡਰ ਲੱਭਣ ਲਈ "ਮੇਰੀ ਥਾਂ ਵਰਤੋ" ਦਬਾਓ।',
  },
  'myFeeders.instructions.search': {
    en: '3. Search: type a feeder, landmark or transformer name and pick a result.',
    pa: '3. ਖੋਜ: ਫੀਡਰ, ਨਿਸ਼ਾਨੀ ਜਾਂ ਟ੍ਰਾਂਸਫਾਰਮਰ ਦਾ ਨਾਮ ਲਿਖੋ ਅਤੇ ਨਤੀਜਾ ਚੁਣੋ।',
  },
  'pin.search.label': { en: 'Search feeders', pa: 'ਫੀਡਰ ਖੋਜੋ' },
  'pin.search.add': { en: 'Save {feeder}', pa: '{feeder} ਸੰਭਾਲੋ' },
  'pin.location.locating': { en: 'Finding your location…', pa: 'ਤੁਹਾਡੀ ਥਾਂ ਲੱਭੀ ਜਾ ਰਹੀ ਹੈ…' },
  'pin.location.saveMatched': { en: 'Save {feeder}', pa: '{feeder} ਸੰਭਾਲੋ' },
  'pin.map.nearest': {
    en: 'You tapped outside every feeder. Nearest feeder: {feeder}',
    pa: 'ਤੁਸੀਂ ਕਿਸੇ ਵੀ ਫੀਡਰ ਤੋਂ ਬਾਹਰ ਛੋਹਿਆ। ਸਭ ਤੋਂ ਨੇੜੇ ਦਾ ਫੀਡਰ: {feeder}',
  },
  'pin.map.hint': {
    en: 'Tap a feeder on the map to save it.',
    pa: 'ਸੰਭਾਲਣ ਲਈ ਨਕਸ਼ੇ ਉੱਤੇ ਫੀਡਰ ਨੂੰ ਛੋਹੋ।',
  },
  'pin.dismiss': { en: 'Not now', pa: 'ਹੁਣ ਨਹੀਂ' },
  'myFeeders.nextTurn': { en: 'Next turn', pa: 'ਅਗਲੀ ਵਾਰੀ' },
  'myFeeders.remove.aria': { en: 'Remove {feeder} from My Feeders', pa: '{feeder} ਨੂੰ ਮੇਰੇ ਫੀਡਰਾਂ ਵਿੱਚੋਂ ਹਟਾਓ' },

  // Fairness screen
  'fairness.today': { en: 'Today', pa: 'ਅੱਜ' },
  'fairness.legend': { en: 'What the colors mean', pa: 'ਰੰਗਾਂ ਦਾ ਮਤਲਬ' },
  'fairness.saved': { en: 'Saved', pa: 'ਸੰਭਾਲਿਆ' },
  'fairness.tableLabel': {
    en: 'Power turns for each feeder over seven days',
    pa: 'ਹਰ ਫੀਡਰ ਲਈ ਸੱਤ ਦਿਨਾਂ ਦੀਆਂ ਬਿਜਲੀ ਦੀਆਂ ਵਾਰੀਆਂ',
  },
  'fairness.cell.label': { en: '{feeder}, {day}: {block}, {kind}', pa: '{feeder}, {day}: {block}, {kind}' },
  'fairness.loading': { en: 'Loading turns…', pa: 'ਵਾਰੀਆਂ ਲੋਡ ਹੋ ਰਹੀਆਂ ਹਨ…' },

  // Requirements 18-32: navigation shell
  'nav.settings': { en: 'Settings', pa: 'ਸੈਟਿੰਗਾਂ' },
  'nav.rail.label': { en: 'Side menu', pa: 'ਪਾਸੇ ਦਾ ਮੀਨੂ' },
  'nav.bottom.label': { en: 'Bottom menu', pa: 'ਹੇਠਲਾ ਮੀਨੂ' },
  'nav.operator': { en: 'Operator panel', pa: 'ਆਪਰੇਟਰ ਪੈਨਲ' },
  'nav.operator.short': { en: 'Operator', pa: 'ਆਪਰੇਟਰ' },
  'nav.current': { en: 'Current page', pa: 'ਮੌਜੂਦਾ ਸਫ਼ਾ' },

  'drawer.noFault': {
    en: 'No fault on this feeder.',
    pa: 'ਇਸ ਫੀਡਰ ਉੱਤੇ ਕੋਈ ਖ਼ਰਾਬੀ ਨਹੀਂ।',
  },

  // Plain-language labels
  'plain.makeUp': { en: 'Make-up power', pa: 'ਪੂਰਤੀ ਦੀ ਬਿਜਲੀ' },
  'plain.causeKnown': { en: 'Cause known', pa: 'ਕਾਰਨ ਪਤਾ ਹੈ' },
  'plain.causeUnknown': { en: 'Cause not known yet', pa: 'ਕਾਰਨ ਹਾਲੇ ਪਤਾ ਨਹੀਂ' },
  'plain.hours': { en: 'h', pa: 'ਘੰਟੇ' },
  'plain.minutes': { en: 'min', pa: 'ਮਿੰਟ' },
  'time.am': { en: 'AM', pa: 'ਪੂ.ਦੁ.' },
  'time.pm': { en: 'PM', pa: 'ਬਾ.ਦੁ.' },
  'icon.feeder': { en: 'Feeder', pa: 'ਫੀਡਰ' },
  'icon.tubewell': { en: 'Tubewell', pa: 'ਟਿਊਬਵੈੱਲ' },
  'icon.transformer': { en: 'Transformer', pa: 'ਟ੍ਰਾਂਸਫਾਰਮਰ' },
  'icon.powerLine': { en: 'Power line', pa: 'ਬਿਜਲੀ ਦੀ ਤਾਰ' },
  'icon.lineman': { en: 'Lineman', pa: 'ਲਾਈਨਮੈਨ' },
  'icon.bell': { en: 'Bell', pa: 'ਘੰਟੀ' },
  'icon.makeUp': { en: 'Make-up power', pa: 'ਪੂਰਤੀ ਦੀ ਬਿਜਲੀ' },
  'icon.fault': { en: 'Fault', pa: 'ਖ਼ਰਾਬੀ' },
  'icon.mapPin': { en: 'Map pin', pa: 'ਨਕਸ਼ੇ ਦਾ ਨਿਸ਼ਾਨ' },
  'icon.location': { en: 'Location', pa: 'ਥਾਂ' },
  'icon.settings': { en: 'Settings', pa: 'ਸੈਟਿੰਗਾਂ' },

  // Settings
  'settings.title': { en: 'Settings', pa: 'ਸੈਟਿੰਗਾਂ' },
  'settings.timeFormat': { en: 'Time format', pa: 'ਸਮੇਂ ਦਾ ਢੰਗ' },
  'settings.timeFormat.12h': { en: '12-hour (AM/PM)', pa: '12 ਘੰਟੇ (ਸਵੇਰ/ਸ਼ਾਮ)' },
  'settings.timeFormat.24h': { en: '24-hour', pa: '24 ਘੰਟੇ' },
  'settings.language': { en: 'Language', pa: 'ਭਾਸ਼ਾ' },
  'settings.language.en': { en: 'English', pa: 'English' },
  'settings.language.pa': { en: 'ਪੰਜਾਬੀ', pa: 'ਪੰਜਾਬੀ' },
  'settings.theme': { en: 'Screen look', pa: 'ਸਕ੍ਰੀਨ ਦਾ ਰੂਪ' },
  'settings.theme.night': { en: 'Night Field Mode', pa: 'ਰਾਤ ਦਾ ਖੇਤ ਮੋਡ' },
  'settings.theme.day': { en: 'Daylight Mode', pa: 'ਦਿਨ ਦੀ ਰੌਸ਼ਨੀ ਮੋਡ' },
  'settings.preview': { en: 'Current time', pa: 'ਮੌਜੂਦਾ ਸਮਾਂ' },
  'settings.saved': { en: 'Settings saved', pa: 'ਸੈਟਿੰਗਾਂ ਸੰਭਾਲੀਆਂ ਗਈਆਂ' },

  // Map controls, attribution
  'mapctl.zoomIn': { en: 'Zoom in', pa: 'ਵੱਡਾ ਕਰੋ' },
  'mapctl.zoomOut': { en: 'Zoom out', pa: 'ਛੋਟਾ ਕਰੋ' },
  'mapctl.locateMe': { en: 'Find my location', pa: 'ਮੇਰੀ ਥਾਂ ਲੱਭੋ' },
  'mapctl.group': { en: 'Map controls', pa: 'ਨਕਸ਼ੇ ਦੇ ਬਟਨ' },
  'map.attribution.text': { en: '© OpenStreetMap', pa: '© OpenStreetMap' },
  'map.attribution.link': {
    en: 'OpenStreetMap copyright (opens in a new tab)',
    pa: 'OpenStreetMap ਦਾ ਕਾਪੀਰਾਈਟ (ਨਵੀਂ ਟੈਬ ਵਿੱਚ ਖੁੱਲ੍ਹੇਗਾ)',
  },
  'map.attribution.info': { en: 'Map credit', pa: 'ਨਕਸ਼ੇ ਦਾ ਸਿਹਰਾ' },

  // Map search
  'mapSearch.label': { en: 'Search the map', pa: 'ਨਕਸ਼ੇ ਉੱਤੇ ਖੋਜੋ' },
  'mapSearch.placeholder': {
    en: 'Feeder, landmark, transformer or place',
    pa: 'ਫੀਡਰ, ਨਿਸ਼ਾਨੀ, ਟ੍ਰਾਂਸਫਾਰਮਰ ਜਾਂ ਥਾਂ',
  },
  'mapSearch.submit': { en: 'Search', pa: 'ਖੋਜੋ' },
  'mapSearch.results': { en: 'Search results', pa: 'ਖੋਜ ਦੇ ਨਤੀਜੇ' },
  'mapSearch.local': { en: 'In this village', pa: 'ਇਸ ਪਿੰਡ ਵਿੱਚ' },
  'mapSearch.place': { en: 'Other places', pa: 'ਹੋਰ ਥਾਵਾਂ' },
  'mapSearch.searching': { en: 'Searching…', pa: 'ਖੋਜ ਹੋ ਰਹੀ ਹੈ…' },
  'mapSearch.noPlace': { en: 'No place was found.', pa: 'ਕੋਈ ਥਾਂ ਨਹੀਂ ਮਿਲੀ।' },
  'mapSearch.unavailable': {
    en: 'Place search is not available now. Village search still works.',
    pa: 'ਥਾਂ ਦੀ ਖੋਜ ਹੁਣ ਉਪਲਬਧ ਨਹੀਂ। ਪਿੰਡ ਦੀ ਖੋਜ ਫਿਰ ਵੀ ਚੱਲਦੀ ਹੈ।',
  },
  'mapSearch.credit': { en: 'Search by OpenStreetMap', pa: 'ਖੋਜ OpenStreetMap ਵੱਲੋਂ' },
  'mapSearch.kind.feeder': { en: 'Feeder', pa: 'ਫੀਡਰ' },
  'mapSearch.kind.landmark': { en: 'Landmark', pa: 'ਨਿਸ਼ਾਨੀ' },
  'mapSearch.kind.transformer': { en: 'Transformer', pa: 'ਟ੍ਰਾਂਸਫਾਰਮਰ' },

  // Locate Me and Simulate field pin
  'locate.button': { en: 'Find my location', pa: 'ਮੇਰੀ ਥਾਂ ਲੱਭੋ' },
  'locate.you': { en: 'You', pa: 'ਤੁਸੀਂ' },
  'locate.finding': { en: 'Finding your location…', pa: 'ਤੁਹਾਡੀ ਥਾਂ ਲੱਭੀ ਜਾ ਰਹੀ ਹੈ…' },
  'locate.unavailable': {
    en: 'Your location is not available.',
    pa: 'ਤੁਹਾਡੀ ਥਾਂ ਦੀ ਜਾਣਕਾਰੀ ਨਹੀਂ ਮਿਲ ਰਹੀ।',
  },
  'locate.simulate': { en: 'Try a field spot', pa: 'ਖੇਤ ਦੀ ਥਾਂ ਅਜ਼ਮਾਓ' },
  'locate.simulate.hint': {
    en: 'Tap the map where your field is.',
    pa: 'ਨਕਸ਼ੇ ਉੱਤੇ ਜਿੱਥੇ ਤੁਹਾਡਾ ਖੇਤ ਹੈ ਉੱਥੇ ਛੋਹੋ।',
  },
  'locate.covering': { en: 'Your spot is on {feeder}.', pa: 'ਤੁਹਾਡੀ ਥਾਂ {feeder} ਉੱਤੇ ਹੈ।' },
  'locate.nearest': {
    en: 'Nearest feeder to your spot: {feeder}',
    pa: 'ਤੁਹਾਡੀ ਥਾਂ ਦੇ ਸਭ ਤੋਂ ਨੇੜੇ ਦਾ ਫੀਡਰ: {feeder}',
  },
  'locate.result.status': { en: 'Now', pa: 'ਹੁਣ' },
  'locate.result.queue': { en: 'Turn', pa: 'ਵਾਰੀ' },

  // Feeder zone interaction
  'zone.zoomTo': { en: 'Zoom to {feeder}', pa: '{feeder} ਉੱਤੇ ਜ਼ੂਮ ਕਰੋ' },
  'zone.pin': { en: 'Save to My Feeders', pa: 'ਮੇਰੇ ਫੀਡਰਾਂ ਵਿੱਚ ਸੰਭਾਲੋ' },
  'zone.pinned': { en: 'Saved', pa: 'ਸੰਭਾਲਿਆ ਹੋਇਆ' },
  'zone.pin.aria': { en: 'Save {feeder} to My Feeders', pa: '{feeder} ਨੂੰ ਮੇਰੇ ਫੀਡਰਾਂ ਵਿੱਚ ਸੰਭਾਲੋ' },
  'zone.pinned.aria': { en: '{feeder} is saved in My Feeders', pa: '{feeder} ਮੇਰੇ ਫੀਡਰਾਂ ਵਿੱਚ ਸੰਭਾਲਿਆ ਹੋਇਆ ਹੈ' },

  // Contact sheet
  'contact.button': { en: 'Contact lineman', pa: 'ਲਾਈਨਮੈਨ ਨਾਲ ਗੱਲ ਕਰੋ' },
  'contact.title': { en: 'Contact lineman', pa: 'ਲਾਈਨਮੈਨ ਨਾਲ ਗੱਲ ਕਰੋ' },
  'contact.name': { en: 'Lineman name', pa: 'ਲਾਈਨਮੈਨ ਦਾ ਨਾਮ' },
  'contact.phone': { en: 'Phone number', pa: 'ਫ਼ੋਨ ਨੰਬਰ' },
  'contact.copy': { en: 'Copy number', pa: 'ਨੰਬਰ ਕਾਪੀ ਕਰੋ' },
  'contact.copied': { en: 'Copied', pa: 'ਕਾਪੀ ਹੋ ਗਿਆ' },
  'contact.copyManual': {
    en: 'Could not copy. Please select the number and copy it yourself.',
    pa: 'ਕਾਪੀ ਨਹੀਂ ਹੋਇਆ। ਕਿਰਪਾ ਕਰਕੇ ਨੰਬਰ ਚੁਣ ਕੇ ਆਪ ਕਾਪੀ ਕਰੋ।',
  },
  'contact.call': { en: 'Call lineman', pa: 'ਲਾਈਨਮੈਨ ਨੂੰ ਕਾਲ ਕਰੋ' },
  'contact.close': { en: 'Close', pa: 'ਬੰਦ ਕਰੋ' },

  // Report drawer
  'report.button': { en: 'Report field issue', pa: 'ਖੇਤ ਦੀ ਸਮੱਸਿਆ ਦੱਸੋ' },
  'report.title': { en: 'Report a field issue on {feeder}', pa: '{feeder} ਉੱਤੇ ਖੇਤ ਦੀ ਸਮੱਸਿਆ ਦੱਸੋ' },
  'report.tag.label': { en: 'What is the problem?', pa: 'ਸਮੱਸਿਆ ਕੀ ਹੈ?' },
  'report.tag.required': { en: 'Please choose what the problem is.', pa: 'ਕਿਰਪਾ ਕਰਕੇ ਸਮੱਸਿਆ ਚੁਣੋ।' },
  'report.notes.label': { en: 'Where is it? Any details', pa: 'ਕਿੱਥੇ ਹੈ? ਹੋਰ ਵੇਰਵਾ' },
  'report.notes.count': { en: '{n} of 500 characters', pa: '500 ਵਿੱਚੋਂ {n} ਅੱਖਰ' },
  'report.media.label': { en: 'Add a photo or video', pa: 'ਫੋਟੋ ਜਾਂ ਵੀਡੀਓ ਜੋੜੋ' },
  'report.media.preview': { en: 'Preview of your photo or video', pa: 'ਤੁਹਾਡੀ ਫੋਟੋ ਜਾਂ ਵੀਡੀਓ ਦੀ ਝਲਕ' },
  'report.media.remove': { en: 'Remove photo or video', pa: 'ਫੋਟੋ ਜਾਂ ਵੀਡੀਓ ਹਟਾਓ' },
  'report.media.tooLarge': {
    en: 'This file is too big. The limit is 25 MB.',
    pa: 'ਇਹ ਫਾਈਲ ਬਹੁਤ ਵੱਡੀ ਹੈ। ਹੱਦ 25 MB ਹੈ।',
  },
  'report.media.wrongType': {
    en: 'Only photos and videos are accepted.',
    pa: 'ਸਿਰਫ਼ ਫੋਟੋਆਂ ਅਤੇ ਵੀਡੀਓ ਮਨਜ਼ੂਰ ਹਨ।',
  },
  'report.call': { en: 'Call lineman', pa: 'ਲਾਈਨਮੈਨ ਨੂੰ ਕਾਲ ਕਰੋ' },
  'report.urgent': { en: 'Urgent? Call lineman', pa: 'ਜ਼ਰੂਰੀ ਹੈ? ਲਾਈਨਮੈਨ ਨੂੰ ਕਾਲ ਕਰੋ' },
  'report.media.hint': {
    en: 'Tap to take or choose a photo or video (up to 25 MB)',
    pa: 'ਫੋਟੋ ਜਾਂ ਵੀਡੀਓ ਖਿੱਚਣ ਜਾਂ ਚੁਣਨ ਲਈ ਛੋਹੋ (25 MB ਤੱਕ)',
  },
  'report.sending': { en: 'Saving…', pa: 'ਸੰਭਾਲਿਆ ਜਾ ਰਿਹਾ ਹੈ…' },
  'report.submit': { en: 'Send report', pa: 'ਰਿਪੋਰਟ ਭੇਜੋ' },
  'report.cancel': { en: 'Cancel', pa: 'ਰੱਦ ਕਰੋ' },
  'report.close': { en: 'Close', pa: 'ਬੰਦ ਕਰੋ' },
  'report.deviceOnly': {
    en: 'This report is saved on this phone only. It is not shared with other phones.',
    pa: 'ਇਹ ਰਿਪੋਰਟ ਸਿਰਫ਼ ਇਸ ਫ਼ੋਨ ਵਿੱਚ ਸੰਭਾਲੀ ਜਾਂਦੀ ਹੈ। ਇਹ ਹੋਰ ਫ਼ੋਨਾਂ ਨਾਲ ਸਾਂਝੀ ਨਹੀਂ ਕੀਤੀ ਜਾਂਦੀ।',
  },
  'report.saved': { en: 'Your report was saved.', pa: 'ਤੁਹਾਡੀ ਰਿਪੋਰਟ ਸੰਭਾਲ ਲਈ ਗਈ ਹੈ।' },
  'report.tag.fallenPole': { en: 'Fallen Pole', pa: 'ਡਿੱਗਿਆ ਖੰਭਾ' },
  'report.tag.treeTouchingLine': { en: 'Tree Touching Line', pa: 'ਦਰੱਖ਼ਤ ਤਾਰ ਨੂੰ ਛੂਹ ਰਿਹਾ ਹੈ' },
  'report.tag.sparkingTransformer': { en: 'Sparking Transformer', pa: 'ਟ੍ਰਾਂਸਫਾਰਮਰ ਵਿੱਚ ਚੰਗਿਆੜੇ' },
  'report.tag.brokenWire': { en: 'Broken Wire/Jumper', pa: 'ਟੁੱਟੀ ਤਾਰ/ਜੰਪਰ' },
  'report.tag.other': { en: 'Other', pa: 'ਹੋਰ' },

  // Report storage messages
  'storage.saveFailed': {
    en: 'The report could not be saved on this phone.',
    pa: 'ਰਿਪੋਰਟ ਇਸ ਫ਼ੋਨ ਵਿੱਚ ਸੰਭਾਲੀ ਨਹੀਂ ਜਾ ਸਕੀ।',
  },
  'storage.full': {
    en: 'Phone storage is full. Please free some space and try again.',
    pa: 'ਫ਼ੋਨ ਦੀ ਥਾਂ ਭਰ ਗਈ ਹੈ। ਕਿਰਪਾ ਕਰਕੇ ਕੁਝ ਥਾਂ ਖਾਲੀ ਕਰਕੇ ਦੁਬਾਰਾ ਕੋਸ਼ਿਸ਼ ਕਰੋ।',
  },

  // Field reports list (Detail_Stage)
  'reports.title': { en: 'Field reports', pa: 'ਖੇਤ ਦੀਆਂ ਰਿਪੋਰਟਾਂ' },
  'reports.empty': {
    en: 'No field reports for this feeder.',
    pa: 'ਇਸ ਫੀਡਰ ਲਈ ਕੋਈ ਖੇਤ ਦੀ ਰਿਪੋਰਟ ਨਹੀਂ।',
  },
  'reports.mediaError': { en: 'The photo or video cannot be shown.', pa: 'ਫੋਟੋ ਜਾਂ ਵੀਡੀਓ ਦਿਖਾਈ ਨਹੀਂ ਜਾ ਸਕਦੀ।' },
  'reports.image.alt': { en: '{tag} on {feeder}', pa: '{feeder} ਉੱਤੇ {tag}' },
  'reports.resolved': { en: 'Fault resolved', pa: 'ਖ਼ਰਾਬੀ ਠੀਕ ਹੋ ਗਈ' },
  'reports.submittedAt': { en: 'Sent {time}', pa: 'ਭੇਜੀ ਗਈ {time}' },

  // Operator panel (reports and Mark as Known)
  'opReport.title': { en: 'Field reports', pa: 'ਖੇਤ ਦੀਆਂ ਰਿਪੋਰਟਾਂ' },
  'opReport.deviceOnly': {
    en: 'Field reports are visible only on the phone or computer that sent them.',
    pa: 'ਖੇਤ ਦੀਆਂ ਰਿਪੋਰਟਾਂ ਸਿਰਫ਼ ਉਸੇ ਫ਼ੋਨ ਜਾਂ ਕੰਪਿਊਟਰ ਉੱਤੇ ਦਿਖਦੀਆਂ ਹਨ ਜਿਸ ਤੋਂ ਭੇਜੀਆਂ ਗਈਆਂ।',
  },
  'opReport.empty': { en: 'No field reports yet.', pa: 'ਹਾਲੇ ਕੋਈ ਖੇਤ ਦੀ ਰਿਪੋਰਟ ਨਹੀਂ।' },
  'opReport.markKnown': { en: 'Mark cause as known', pa: 'ਕਾਰਨ ਪਤਾ ਹੈ ਵਜੋਂ ਚਿੰਨ੍ਹਿਤ ਕਰੋ' },
  'opReport.markKnown.reason': { en: 'Reason', pa: 'ਕਾਰਨ' },
  'opReport.markKnown.eta': { en: 'Back by about', pa: 'ਲਗਭਗ ਠੀਕ ਹੋਵੇਗੀ' },
  'opReport.markKnown.invalid': {
    en: 'Enter the reason and when power should be back.',
    pa: 'ਕਾਰਨ ਅਤੇ ਬਿਜਲੀ ਕਦੋਂ ਆਵੇਗੀ ਇਹ ਭਰੋ।',
  },
  'opReport.markKnown.submit': { en: 'Save', pa: 'ਸੰਭਾਲੋ' },

  // Compact feeder card (task 24.3)
  'feeder.turn': { en: 'Turn {n}', pa: 'ਵਾਰੀ {n}' },
  'feeder.makeUp': { en: 'Make-up power', pa: 'ਪੂਰਤੀ ਦੀ ਬਿਜਲੀ' },
  'feeder.timer.left': { en: 'Left', pa: 'ਬਾਕੀ' },
  'feeder.timer.startsIn': { en: 'Starts in', pa: 'ਸ਼ੁਰੂ ਹੋਣ ਵਿੱਚ' },
  'feeder.timer.makeUpLeft': { en: 'Make-up left', pa: 'ਪੂਰਤੀ ਬਾਕੀ' },
  'fault.causeKnown': { en: 'Cause known', pa: 'ਕਾਰਨ ਪਤਾ ਹੈ' },
  'fault.causeUnknown': { en: 'Cause not known yet', pa: 'ਕਾਰਨ ਅਜੇ ਪਤਾ ਨਹੀਂ' },

  // Requirements 33-39: app shell, Overview, drawer, map, theme (task 38.1)
  // `map.title` already exists above and is reused.
  'nav.overview': { en: 'Overview', pa: 'ਸੰਖੇਪ ਜਾਣਕਾਰੀ' },
  'nav.map': { en: 'Live Map', pa: 'ਲਾਈਵ ਨਕਸ਼ਾ' },
  'shell.substation': { en: 'Substation', pa: 'ਸਬ-ਸਟੇਸ਼ਨ' },
  'shell.backToOverview': { en: 'Back to Overview', pa: 'ਸੰਖੇਪ ਜਾਣਕਾਰੀ ਤੇ ਵਾਪਸ ਜਾਓ' },
  'page.overview.title': { en: 'Overview', pa: 'ਸੰਖੇਪ ਜਾਣਕਾਰੀ' },
  'page.map.title': { en: 'Live Map', pa: 'ਲਾਈਵ ਨਕਸ਼ਾ' },
  'page.operator.title': { en: 'Operator', pa: 'ਆਪਰੇਟਰ' },
  'page.settings.title': { en: 'Settings', pa: 'ਸੈਟਿੰਗਾਂ' },
  'kpi.active': { en: 'Power on now', pa: 'ਹੁਣ ਬਿਜਲੀ ਚਾਲੂ' },
  'kpi.next': { en: 'Next turn', pa: 'ਅਗਲੀ ਵਾਰੀ' },
  'kpi.system': { en: 'System status', pa: 'ਸਿਸਟਮ ਦੀ ਹਾਲਤ' },
  'kpi.noneActive': { en: 'No feeder has power now', pa: 'ਹੁਣ ਕਿਸੇ ਫੀਡਰ ਵਿੱਚ ਬਿਜਲੀ ਨਹੀਂ' },
  'kpi.faults': { en: 'Faults', pa: 'ਖ਼ਰਾਬੀਆਂ' },
  'kpi.makeUp': { en: 'Make-up power', pa: 'ਪੂਰਤੀ ਦੀ ਬਿਜਲੀ' },
  'overview.saved': { en: 'My Saved Feeders', pa: 'ਮੇਰੇ ਸੰਭਾਲੇ ਫੀਡਰ' },
  'overview.all': { en: 'All Substation Feeders', pa: 'ਸਬ-ਸਟੇਸ਼ਨ ਦੇ ਸਾਰੇ ਫੀਡਰ' },
  'overview.emptyHint': {
    en: 'Tap the bell or pin on a feeder to save it here.',
    pa: 'ਫੀਡਰ ਨੂੰ ਇੱਥੇ ਸੰਭਾਲਣ ਲਈ ਘੰਟੀ ਜਾਂ ਪਿੰਨ ਨੂੰ ਛੋਹੋ।',
  },
  'drawer.fairness': { en: 'Fair turns this week', pa: 'ਇਸ ਹਫ਼ਤੇ ਦੀਆਂ ਬਰਾਬਰ ਵਾਰੀਆਂ' },
  'drawer.fault.none': { en: 'No fault', pa: 'ਕੋਈ ਖ਼ਰਾਬੀ ਨਹੀਂ' },
  'drawer.close': { en: 'Close details', pa: 'ਵੇਰਵੇ ਬੰਦ ਕਰੋ' },
  'map.feederStrip': { en: 'Feeders on the map', pa: 'ਨਕਸ਼ੇ ਉੱਤੇ ਫੀਡਰ' },
  'map.details': { en: 'Details', pa: 'ਵੇਰਵੇ' },
  'map.credit.osmCarto': { en: '© OpenStreetMap © CARTO', pa: '© OpenStreetMap © CARTO' },
  'settings.theme.dark': { en: 'Dark', pa: 'ਗੂੜ੍ਹਾ' },
  'settings.theme.light': { en: 'Light', pa: 'ਹਲਕਾ' },

  // Area setup and new Overview (task 70)
  'setup.title.language': { en: 'Choose language / ਭਾਸ਼ਾ ਚੁਣੋ', pa: 'ਭਾਸ਼ਾ ਚੁਣੋ / Choose language' },
  'setup.title.area': { en: 'Find your village', pa: 'ਆਪਣਾ ਪਿੰਡ ਲੱਭੋ' },
  'setup.title.substation': { en: 'Choose your substation', pa: 'ਆਪਣਾ ਸਬ-ਸਟੇਸ਼ਨ ਚੁਣੋ' },
  'setup.title.feeders': { en: 'Choose your feeders', pa: 'ਆਪਣੇ ਫੀਡਰ ਚੁਣੋ' },
  'setup.step': { en: 'Step {n} of {total}', pa: 'ਕਦਮ {n} / {total}' },
  'setup.back': { en: 'Back', pa: 'ਪਿੱਛੇ' },
  'setup.next': { en: 'Next', pa: 'ਅੱਗੇ' },
  'setup.skip': { en: 'Skip', pa: 'ਛੱਡੋ' },
  'setup.done': { en: 'Done', pa: 'ਹੋ ਗਿਆ' },
  'setup.cancel': { en: 'Cancel', pa: 'ਰੱਦ ਕਰੋ' },
  'setup.feeders.supplying': {
    en: 'Supplying my tubewells',
    pa: 'ਮੇਰੇ ਟਿਊਬਵੈੱਲਾਂ ਨੂੰ ਬਿਜਲੀ ਦਿੰਦਾ ਹੈ',
  },
  'setup.feeders.supplying.label': {
    en: '{feeder}: supplying my tubewells',
    pa: '{feeder}: ਮੇਰੇ ਟਿਊਬਵੈੱਲਾਂ ਨੂੰ ਬਿਜਲੀ ਦਿੰਦਾ ਹੈ',
  },
  'setup.pin.label': { en: 'PIN code', pa: 'ਪਿੰਨ ਕੋਡ' },
  'setup.pin.invalid': { en: 'Enter a 6-digit PIN code.', pa: '6 ਅੰਕਾਂ ਦਾ ਪਿੰਨ ਕੋਡ ਭਰੋ।' },
  'setup.pin.find': { en: 'Find', pa: 'ਲੱਭੋ' },
  'setup.pin.progress': { en: 'Looking up PIN code…', pa: 'ਪਿੰਨ ਕੋਡ ਲੱਭਿਆ ਜਾ ਰਿਹਾ ਹੈ…' },
  'setup.pin.unavailable': {
    en: 'PIN search is not working now. Showing saved areas.',
    pa: 'ਪਿੰਨ ਦੀ ਖੋਜ ਹੁਣ ਨਹੀਂ ਚੱਲ ਰਹੀ। ਸੰਭਾਲੇ ਇਲਾਕੇ ਦਿਖਾਏ ਜਾ ਰਹੇ ਹਨ।',
  },
  'setup.pin.notFound': { en: 'This PIN code was not found.', pa: 'ਇਹ ਪਿੰਨ ਕੋਡ ਨਹੀਂ ਮਿਲਿਆ।' },
  'setup.village.label': { en: 'Village name', pa: 'ਪਿੰਡ ਦਾ ਨਾਮ' },
  'setup.village.noResult': { en: 'No village found.', pa: 'ਕੋਈ ਪਿੰਡ ਨਹੀਂ ਮਿਲਿਆ।' },
  'setup.village.tryPin': {
    en: 'Try entering your PIN code instead.',
    pa: 'ਇਸ ਦੀ ਥਾਂ ਆਪਣਾ ਪਿੰਨ ਕੋਡ ਭਰ ਕੇ ਵੇਖੋ।',
  },
  'setup.or': { en: 'or', pa: 'ਜਾਂ' },
  'setup.location.use': { en: 'Use my location', pa: 'ਮੇਰੀ ਥਾਂ ਵਰਤੋ' },
  'setup.location.error': {
    en: 'Could not get your location. Try PIN code or village name.',
    pa: 'ਤੁਹਾਡੀ ਥਾਂ ਨਹੀਂ ਮਿਲੀ। ਪਿੰਨ ਕੋਡ ਜਾਂ ਪਿੰਡ ਦਾ ਨਾਮ ਵਰਤੋ।',
  },
  'substation.feederCount': { en: '{n} feeders', pa: '{n} ਫੀਡਰ' },
  'substation.noPower': { en: 'No feeder has power now', pa: 'ਹੁਣ ਕਿਸੇ ਫੀਡਰ ਵਿੱਚ ਬਿਜਲੀ ਨਹੀਂ' },
  'substation.distance': { en: '{km} km away', pa: '{km} ਕਿ.ਮੀ. ਦੂਰ' },
  'substation.noneServing': {
    en: 'No substation serves this area.',
    pa: 'ਇਸ ਇਲਾਕੇ ਲਈ ਕੋਈ ਸਬ-ਸਟੇਸ਼ਨ ਨਹੀਂ ਹੈ।',
  },
  'setup.feeders.toggle': { en: 'Add {feeder} to My feeders', pa: '{feeder} ਨੂੰ ਮੇਰੇ ਫੀਡਰਾਂ ਵਿੱਚ ਜੋੜੋ' },
  'overview.change': { en: 'Change', pa: 'ਬਦਲੋ' },
  'summary.powerNow': { en: 'Power now', pa: 'ਹੁਣ ਬਿਜਲੀ' },
  'summary.next': { en: 'Next', pa: 'ਅਗਲੀ' },
  'summary.faults': { en: 'Faults: {n}', pa: 'ਖ਼ਰਾਬੀਆਂ: {n}' },
  'summary.noFaults': { en: 'No faults', pa: 'ਕੋਈ ਖ਼ਰਾਬੀ ਨਹੀਂ' },
  'summary.makeUp': { en: 'Make-up power: {n}', pa: 'ਪੂਰਤੀ ਦੀ ਬਿਜਲੀ: {n}' },
  'overview.restDay': { en: 'Rest day', pa: 'ਛੁੱਟੀ ਦਾ ਦਿਨ' },
  'drawer.transformers': { en: 'Transformers', pa: 'ਟ੍ਰਾਂਸਫਾਰਮਰ' },
  'drawer.landmarks': { en: 'Landmarks', pa: 'ਨਿਸ਼ਾਨੀਆਂ' },
  'drawer.addToMyFeeders': { en: 'Add to My feeders', pa: 'ਮੇਰੇ ਫੀਡਰਾਂ ਵਿੱਚ ਜੋੜੋ' },
  'drawer.status': { en: 'Status', pa: 'ਹਾਲਤ' },
  'settings.myArea': { en: 'My area', pa: 'ਮੇਰਾ ਇਲਾਕਾ' },
} as const satisfies Record<string, Entry>;

export type TranslationKey = keyof typeof STRINGS;

/** Values substituted for `{name}` placeholders. */
export type TranslationParams = Readonly<Record<string, string | number>>;

/** All translation keys, for completeness checks. */
export const TRANSLATION_KEYS = Object.keys(STRINGS) as TranslationKey[];

/** Raw (uninterpolated) entry for a key. */
export function rawEntry(key: TranslationKey): Entry {
  return STRINGS[key];
}

/**
 * Looks up `key` in `lang`, substituting `{name}` placeholders from `params`.
 * Unknown placeholders are left as written.
 */
export function t(key: TranslationKey, lang: Language, params?: TranslationParams): string {
  const entry: Entry | undefined = STRINGS[key];
  const template = entry ? entry[lang] : String(key);
  if (!params) return template;
  return template.replace(/\{(\w+)\}/g, (match, name: string) =>
    Object.prototype.hasOwnProperty.call(params, name) ? String(params[name]) : match,
  );
}

export type AlertMessageType = 'ACTIVE' | 'COMPENSATION' | 'FAULT' | 'SCHEDULE_CHANGE';

export function alertTitleKey(type: AlertMessageType): TranslationKey {
  return `alert.${type}.title`;
}

export function alertBodyKey(type: AlertMessageType): TranslationKey {
  return `alert.${type}.body`;
}

export interface AlertText {
  title: string;
  body: string;
}

/**
 * Text for an AlertEvent, shared by the toast, drawer entry, and Web
 * Notification. The caller supplies the localized feeder name and the
 * already-formatted timestamp (see `formatTimeHHMM` in clock.ts).
 */
export function alertText(
  type: AlertMessageType,
  lang: Language,
  parts: { feeder: string; time: string },
): AlertText {
  return {
    title: t(alertTitleKey(type), lang, parts),
    body: t(alertBodyKey(type), lang, parts),
  };
}
