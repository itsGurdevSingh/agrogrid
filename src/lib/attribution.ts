/**
 * Pure reducer for the OpenStreetMap attribution credit (Requirement 24.4-24.7).
 *
 * - `appear`: the map appeared; show the credit (the component starts a 5 s timer).
 * - `timeout`: 5 s elapsed; collapse into the Info_Button.
 * - `interact`: the farmer panned, zoomed, or tapped the map; collapse.
 * - `infoPressed`: the Info_Button was activated; show the credit again
 *   (the component starts a new 5 s timer).
 *
 * No timers, clocks, or I/O here; the component owns the 5-second timer.
 */

export type AttributionState = 'revealed' | 'collapsed';

export type AttributionEvent = 'appear' | 'timeout' | 'interact' | 'infoPressed';

/** Duration the credit stays visible before collapsing, in milliseconds. */
export const ATTRIBUTION_REVEAL_MS = 5000;

export function attributionReducer(
  state: AttributionState,
  event: AttributionEvent,
): AttributionState {
  switch (event) {
    case 'appear':
    case 'infoPressed':
      return 'revealed';
    case 'timeout':
    case 'interact':
      return 'collapsed';
    default: {
      const unreachable: never = event;
      void unreachable;
      return state;
    }
  }
}
