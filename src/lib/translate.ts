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
  'nav.allFeeders': { en: 'All Feeders', pa: 'ਸਾਰੇ ਫੀਡਰ' },
  'nav.myFeeders': { en: 'My Feeders', pa: 'ਮੇਰੇ ਫੀਡਰ' },
  'nav.fairness': { en: 'Fair Schedule', pa: 'ਨਿਰਪੱਖ ਸਮਾਂ-ਸਾਰਣੀ' },
  'nav.label': { en: 'Main navigation', pa: 'ਮੁੱਖ ਮੀਨੂ' },

  // Feeder status labels
  'status.ACTIVE': { en: 'Power ON', pa: 'ਬਿਜਲੀ ਚਾਲੂ' },
  'status.QUEUED': { en: 'Waiting', pa: 'ਉਡੀਕ ਵਿੱਚ' },
  'status.FAULT': { en: 'Fault', pa: 'ਖ਼ਰਾਬੀ' },
  'status.COMPENSATION': { en: 'Make-up power', pa: 'ਪੂਰਤੀ ਦੀ ਬਿਜਲੀ' },

  // Block names
  'block.A': { en: 'Block A (06:00-14:00)', pa: 'ਬਲਾਕ A (06:00-14:00)' },
  'block.B': { en: 'Block B (14:00-22:00)', pa: 'ਬਲਾਕ B (14:00-22:00)' },
  'block.C': { en: 'Block C (22:00-06:00)', pa: 'ਬਲਾਕ C (22:00-06:00)' },
  'block.IDLE': { en: 'Idle (no supply)', pa: 'ਵਿਹਲਾ (ਬਿਜਲੀ ਨਹੀਂ)' },
  'block.short.A': { en: 'Block A', pa: 'ਬਲਾਕ A' },
  'block.short.B': { en: 'Block B', pa: 'ਬਲਾਕ B' },
  'block.short.C': { en: 'Block C', pa: 'ਬਲਾਕ C' },
  'block.short.IDLE': { en: 'Idle', pa: 'ਵਿਹਲਾ' },
  'block.kind.day': { en: 'Day supply', pa: 'ਦਿਨ ਦੀ ਬਿਜਲੀ' },
  'block.kind.night': { en: 'Night supply', pa: 'ਰਾਤ ਦੀ ਬਿਜਲੀ' },
  'block.kind.idle': { en: 'Idle day', pa: 'ਵਿਹਲਾ ਦਿਨ' },

  // Fault categories and fault card
  'fault.category.KNOWN': { en: 'Known fault', pa: 'ਜਾਣੀ-ਪਛਾਣੀ ਖ਼ਰਾਬੀ' },
  'fault.category.UNKNOWN': { en: 'Unknown fault', pa: 'ਅਣਜਾਣ ਖ਼ਰਾਬੀ' },
  'fault.reason': { en: 'Reason', pa: 'ਕਾਰਨ' },
  'fault.eta': { en: 'Expected fix time', pa: 'ਠੀਕ ਹੋਣ ਦਾ ਅੰਦਾਜ਼ਾ ਸਮਾਂ' },
  'fault.underInvestigation': {
    en: 'Cause under investigation',
    pa: 'ਕਾਰਨ ਦੀ ਜਾਂਚ ਚੱਲ ਰਹੀ ਹੈ',
  },
  'fault.compensationWindow': {
    en: 'Make-up power window',
    pa: 'ਪੂਰਤੀ ਦੀ ਬਿਜਲੀ ਦਾ ਸਮਾਂ',
  },
  'fault.title': { en: 'Fault on {feeder}', pa: '{feeder} ਵਿੱਚ ਖ਼ਰਾਬੀ' },

  // Lineman
  'lineman.title': { en: 'Lineman', pa: 'ਲਾਈਨਮੈਨ' },
  'lineman.name': { en: 'Name', pa: 'ਨਾਮ' },
  'lineman.phone': { en: 'Phone', pa: 'ਫ਼ੋਨ' },
  'lineman.call': { en: 'Call Lineman', pa: 'ਲਾਈਨਮੈਨ ਨੂੰ ਕਾਲ ਕਰੋ' },
  'lineman.call.aria': {
    en: 'Call lineman {name} at {phone}',
    pa: 'ਲਾਈਨਮੈਨ {name} ਨੂੰ {phone} ਉੱਤੇ ਕਾਲ ਕਰੋ',
  },
  'time.placeholder': { en: '--:--', pa: '--:--' },
  'feeder.timer.label': { en: 'Time left', pa: 'ਬਾਕੀ ਸਮਾਂ' },

  // Feeder card / lists
  'feeder.queuePosition': { en: 'Queue position {n}', pa: 'ਕਤਾਰ ਵਿੱਚ ਨੰਬਰ {n}' },
  'feeder.block': { en: 'Block', pa: 'ਬਲਾਕ' },
  'feeder.nextStart': { en: 'Next power at', pa: 'ਅਗਲੀ ਬਿਜਲੀ' },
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
    en: 'Feeders in order of their next power turn',
    pa: 'ਫੀਡਰ ਬਿਜਲੀ ਦੀ ਅਗਲੀ ਵਾਰੀ ਦੇ ਕ੍ਰਮ ਅਨੁਸਾਰ',
  },
  'page.myFeeders.title': { en: 'My Feeders', pa: 'ਮੇਰੇ ਫੀਡਰ' },
  'page.fairness.title': { en: 'Fair Schedule', pa: 'ਨਿਰਪੱਖ ਸਮਾਂ-ਸਾਰਣੀ' },
  'page.fairness.subtitle': {
    en: 'Who gets day, night and idle turns over the next 7 days',
    pa: 'ਅਗਲੇ 7 ਦਿਨਾਂ ਵਿੱਚ ਦਿਨ, ਰਾਤ ਅਤੇ ਵਿਹਲੀ ਵਾਰੀ ਕਿਸ ਦੀ ਹੈ',
  },
  'fairness.day': { en: 'Day', pa: 'ਦਿਨ' },
  'fairness.feeder': { en: 'Feeder', pa: 'ਫੀਡਰ' },
  'fairness.yourFeeder': { en: 'Your feeder', pa: 'ਤੁਹਾਡਾ ਫੀਡਰ' },

  // Watchlist / pinning
  'watchlist.empty.title': { en: 'No feeders saved yet', pa: 'ਹਾਲੇ ਕੋਈ ਫੀਡਰ ਸੰਭਾਲਿਆ ਨਹੀਂ' },
  'watchlist.empty.help': {
    en: 'Save your feeder in one of three ways: tap it on the map, use your location, or search by name.',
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
  'alert.ACTIVE.title': { en: 'Power ON: {feeder}', pa: 'ਬਿਜਲੀ ਚਾਲੂ: {feeder}' },
  'alert.ACTIVE.body': {
    en: '{feeder} has power now. Run your tubewell. ({time})',
    pa: '{feeder} ਵਿੱਚ ਹੁਣ ਬਿਜਲੀ ਹੈ। ਆਪਣਾ ਟਿਊਬਵੈੱਲ ਚਲਾਓ। ({time})',
  },
  'alert.COMPENSATION.title': {
    en: 'Make-up power: {feeder}',
    pa: 'ਪੂਰਤੀ ਦੀ ਬਿਜਲੀ: {feeder}',
  },
  'alert.COMPENSATION.body': {
    en: '{feeder} has a make-up power window for lost supply. ({time})',
    pa: '{feeder} ਨੂੰ ਗੁਆਚੀ ਬਿਜਲੀ ਦੀ ਪੂਰਤੀ ਲਈ ਸਮਾਂ ਮਿਲਿਆ ਹੈ। ({time})',
  },
  'alert.FAULT.title': { en: 'Fault: {feeder}', pa: 'ਖ਼ਰਾਬੀ: {feeder}' },
  'alert.FAULT.body': {
    en: 'A fault was logged on {feeder}. Power is interrupted. ({time})',
    pa: '{feeder} ਵਿੱਚ ਖ਼ਰਾਬੀ ਦਰਜ ਹੋਈ ਹੈ। ਬਿਜਲੀ ਰੁਕ ਗਈ ਹੈ। ({time})',
  },
  'alert.SCHEDULE_CHANGE.title': {
    en: 'Schedule changed: {feeder}',
    pa: 'ਸਮਾਂ-ਸਾਰਣੀ ਬਦਲੀ: {feeder}',
  },
  'alert.SCHEDULE_CHANGE.body': {
    en: 'The power schedule of {feeder} has changed. ({time})',
    pa: '{feeder} ਦੀ ਬਿਜਲੀ ਦੀ ਸਮਾਂ-ਸਾਰਣੀ ਬਦਲ ਗਈ ਹੈ। ({time})',
  },

  // Map
  'map.title': { en: 'Feeder map', pa: 'ਫੀਡਰ ਦਾ ਨਕਸ਼ਾ' },
  'map.tilesFailed': {
    en: 'Map tiles could not load. Showing the feeder list instead.',
    pa: 'ਨਕਸ਼ੇ ਦੀਆਂ ਟਾਈਲਾਂ ਲੋਡ ਨਹੀਂ ਹੋਈਆਂ। ਇਸ ਦੀ ਥਾਂ ਫੀਡਰ ਸੂਚੀ ਦਿਖਾਈ ਜਾ ਰਹੀ ਹੈ।',
  },
  'map.listView': { en: 'Feeder list', pa: 'ਫੀਡਰ ਸੂਚੀ' },
  'map.popup.status': { en: 'Status', pa: 'ਸਥਿਤੀ' },
  'map.popup.queue': { en: 'Queue position', pa: 'ਕਤਾਰ ਵਿੱਚ ਨੰਬਰ' },
  'map.popup.projectedStart': { en: 'Next power at', pa: 'ਅਗਲੀ ਬਿਜਲੀ' },
  'map.popup.pinAction': { en: 'Save to My Feeders', pa: 'ਮੇਰੇ ਫੀਡਰਾਂ ਵਿੱਚ ਸੰਭਾਲੋ' },
  'map.popup.saved': { en: 'Saved in My Feeders', pa: 'ਮੇਰੇ ਫੀਡਰਾਂ ਵਿੱਚ ਸੰਭਾਲਿਆ ਹੋਇਆ' },
  'map.loading': { en: 'Loading map.', pa: 'ਨਕਸ਼ਾ ਲੋਡ ਹੋ ਰਿਹਾ ਹੈ।' },

  // Generic
  'error.generic': { en: 'Something went wrong.', pa: 'ਕੁਝ ਗਲਤ ਹੋ ਗਿਆ।' },
  'notice.stateReset': {
    en: 'Saved data was invalid and has been reset.',
    pa: 'ਸੰਭਾਲਿਆ ਡਾਟਾ ਗਲਤ ਸੀ ਅਤੇ ਰੀਸੈੱਟ ਕਰ ਦਿੱਤਾ ਗਿਆ ਹੈ।',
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
    en: '1. Map: tap your feeder on the map below, then confirm.',
    pa: '1. ਨਕਸ਼ਾ: ਹੇਠਾਂ ਨਕਸ਼ੇ ਉੱਤੇ ਆਪਣੇ ਫੀਡਰ ਨੂੰ ਛੋਹੋ, ਫਿਰ ਪੱਕਾ ਕਰੋ।',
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
  'myFeeders.nextTurn': { en: 'Next turn starts', pa: 'ਅਗਲੀ ਵਾਰੀ ਸ਼ੁਰੂ' },
  'myFeeders.remove.aria': { en: 'Remove {feeder} from My Feeders', pa: '{feeder} ਨੂੰ ਮੇਰੇ ਫੀਡਰਾਂ ਵਿੱਚੋਂ ਹਟਾਓ' },

  // Fairness screen
  'fairness.today': { en: 'Today', pa: 'ਅੱਜ' },
  'fairness.legend': { en: 'Key', pa: 'ਸੰਕੇਤ' },
  'fairness.saved': { en: 'Saved', pa: 'ਸੰਭਾਲਿਆ' },
  'fairness.tableLabel': {
    en: 'Seven-day power schedule for each feeder',
    pa: 'ਹਰ ਫੀਡਰ ਲਈ ਸੱਤ ਦਿਨਾਂ ਦੀ ਬਿਜਲੀ ਸਮਾਂ-ਸਾਰਣੀ',
  },
  'fairness.cell.label': { en: '{feeder}, {day}: {block}, {kind}', pa: '{feeder}, {day}: {block}, {kind}' },
  'fairness.loading': { en: 'Loading schedule…', pa: 'ਸਮਾਂ-ਸਾਰਣੀ ਲੋਡ ਹੋ ਰਹੀ ਹੈ…' },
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
