export type ShieldSection = 'status' | 'detector' | 'pause';

export interface ShieldCtx {
  callActive: boolean;
  emergencyPaused: boolean;
  onToggleCall: () => void;
  /** Flips the App-owned emergencyPaused flag. */
  onTogglePause: () => void;
  goSection: (section: ShieldSection) => void;
}
