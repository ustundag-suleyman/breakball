import tsoftLogoUrl from '../assets/ads/tsoft.png';
import gozdeLogoUrl from '../assets/ads/gozde.png';

export type AdBoardSlot = 'left-top' | 'left-bottom' | 'right-top' | 'right-bottom';

export interface AdBoardConfig {
  id: string;
  slot: AdBoardSlot;
  label: string;
  imageSrc: string;
  /** Pitch-facing subtle LED accent strip color matched to sponsor brand */
  accentColor: string;
}

/**
 * Tek merkezden yönetilen görsel tabanlı saha kenarı reklam panoları.
 * Kale çizgilerinin dışında, her iki kalenin üst ve alt yanlarında simetrik yerleşir.
 */
export const ARENA_AD_BOARDS: readonly AdBoardConfig[] = [
  {
    id: 'tsoft-left-top',
    slot: 'left-top',
    label: 'T-SOFT',
    imageSrc: tsoftLogoUrl,
    accentColor: '#f97316',
  },
  {
    id: 'gozde-left-bottom',
    slot: 'left-bottom',
    label: 'Özel Gözde Sürücü Kursları',
    imageSrc: gozdeLogoUrl,
    accentColor: '#dc2626',
  },
  {
    id: 'gozde-right-top',
    slot: 'right-top',
    label: 'Özel Gözde Sürücü Kursları',
    imageSrc: gozdeLogoUrl,
    accentColor: '#dc2626',
  },
  {
    id: 'tsoft-right-bottom',
    slot: 'right-bottom',
    label: 'T-SOFT',
    imageSrc: tsoftLogoUrl,
    accentColor: '#f97316',
  },
] as const;
