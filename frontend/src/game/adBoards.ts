export type AdBoardSlot = 'left-top' | 'left-bottom' | 'right-top' | 'right-bottom';

export interface AdBoardConfig {
  id: string;
  slot: AdBoardSlot;
  text: string;
  /** Pitch-facing subtle LED accent strip color */
  accentColor: string;
}

/**
 * Tek merkezden yönetilen saha kenarı reklam panoları.
 * Kale çizgilerinin dışında, her iki kalenin üst ve alt yanlarında simetrik yerleşir.
 */
export const ARENA_AD_BOARDS: readonly AdBoardConfig[] = [
  {
    id: 'tsoft-left-top',
    slot: 'left-top',
    text: 'TSOFT',
    accentColor: '#38bdf8',
  },
  {
    id: 'gozde-left-bottom',
    slot: 'left-bottom',
    text: 'GÖZDE SÜRÜCÜ KURSU',
    accentColor: '#f59e0b',
  },
  {
    id: 'gozde-right-top',
    slot: 'right-top',
    text: 'GÖZDE SÜRÜCÜ KURSU',
    accentColor: '#f59e0b',
  },
  {
    id: 'tsoft-right-bottom',
    slot: 'right-bottom',
    text: 'TSOFT',
    accentColor: '#38bdf8',
  },
] as const;
