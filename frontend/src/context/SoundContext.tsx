import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import type { GameSoundEvent, GameSoundEventType } from '@breakball/shared';
import { SoundEngine } from '../audio/SoundEngine.ts';
import { loadStoredMuted, saveStoredMuted } from '../utils/storage.ts';

interface SoundContextValue {
  muted: boolean;
  toggleMute: () => void;
  setMuted: (muted: boolean) => void;
  playEvent: (event: GameSoundEvent) => void;
  playSound: (type: GameSoundEventType, intensity?: number) => void;
}

const SoundContext = createContext<SoundContextValue | null>(null);

export function SoundProvider({ children }: { children: ReactNode }) {
  const [muted, setMutedState] = useState<boolean>(() => loadStoredMuted());
  const engineRef = useRef<SoundEngine | null>(null);

  if (!engineRef.current) {
    engineRef.current = new SoundEngine(muted);
  }

  useEffect(() => {
    engineRef.current?.setMuted(muted);
    saveStoredMuted(muted);
  }, [muted]);

  // Unlock browser AudioContext on first user interaction
  useEffect(() => {
    const unlock = () => {
      engineRef.current?.unlock();
    };
    window.addEventListener('pointerdown', unlock, { passive: true });
    window.addEventListener('keydown', unlock, { passive: true });
    return () => {
      window.removeEventListener('pointerdown', unlock);
      window.removeEventListener('keydown', unlock);
    };
  }, []);

  const setMuted = useCallback((next: boolean) => {
    setMutedState(next);
  }, []);

  const toggleMute = useCallback(() => {
    setMutedState((prev) => !prev);
  }, []);

  const playEvent = useCallback((event: GameSoundEvent) => {
    engineRef.current?.playEvent(event);
  }, []);

  const playSound = useCallback((type: GameSoundEventType, intensity?: number) => {
    engineRef.current?.play(type, intensity);
  }, []);

  const value = useMemo<SoundContextValue>(
    () => ({ muted, toggleMute, setMuted, playEvent, playSound }),
    [muted, toggleMute, setMuted, playEvent, playSound]
  );

  return <SoundContext.Provider value={value}>{children}</SoundContext.Provider>;
}

export function useSound(): SoundContextValue {
  const ctx = useContext(SoundContext);
  if (!ctx) {
    throw new Error('useSound must be used inside SoundProvider');
  }
  return ctx;
}
