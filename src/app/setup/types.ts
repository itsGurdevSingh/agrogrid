import type { RefObject } from 'react';
import type { Coord } from '@/lib/types';
import type { Language } from '@/lib/translate';

/** Wizard state collected across the Setup_Flow steps. */
export interface SetupState {
  language: Language;
  /** Validated 6-digit PIN code, or null when none was entered or it was skipped. */
  pinCode: string | null;
  /** A Seed_Data village id, a post office name from PIN_Lookup, or null. */
  villageRef: string | null;
  /** Reference position as GeoJSON [lng, lat], or null when unknown. */
  referencePosition: Coord | null;
  /** Chosen Demo_Substation id, or null until one is picked. */
  substationId: string | null;
}

/** Props shared by every setup step component. */
export interface SetupStepProps {
  state: SetupState;
  update: (patch: Partial<SetupState>) => void;
  next: () => void;
  back: () => void;
  skip: () => void;
  cancel: () => void;
  /** Step heading, focused when the step becomes active. */
  headingRef: RefObject<HTMLHeadingElement | null>;
}
