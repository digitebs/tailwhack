import type { SaveData } from './types';

declare global {
  interface Window {
    /** state and controls, for the browser console and automated checks */
    game: Record<string, unknown>;
    /** present only when hosted as a claude.ai artifact */
    claude?: {
      hot?: { data?: SaveData; snapshot?(save: () => SaveData): void; ready?(start: (data?: SaveData) => void): void };
    };
  }
}
