import { useEffect, useRef } from 'react';
import {
  FIXED_DT_MS,
  type FieldConfig,
  type FieldType,
  type TeamColorPreset,
} from '@breakball/shared';
import { useSocket } from '../context/SocketContext.tsx';
import { ArenaRenderer } from '../game/ArenaRenderer.ts';

interface ArenaCanvasProps {
  field: FieldConfig;
  fieldType: FieldType;
  playerId: string | null;
  teamAColor: TeamColorPreset;
  teamBColor: TeamColorPreset;
  canControl: boolean;
  inputSuspended: boolean;
  onFpsSample?: (fps: number) => void;
}

function isEditableElement(el: Element | null): boolean {
  if (!el) return false;
  const tag = el.tagName;
  return tag === 'INPUT' || tag === 'TEXTAREA' || (el as HTMLElement).isContentEditable;
}

export function ArenaCanvas({
  field,
  fieldType,
  playerId,
  teamAColor,
  teamBColor,
  canControl,
  inputSuspended,
  onFpsSample,
}: ArenaCanvasProps) {
  const { latestSnapshotRef, subscribeSnapshot, sendInput } = useSocket();
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const rendererRef = useRef<ArenaRenderer | null>(null);

  const canControlRef = useRef(canControl);
  const suspendedRef = useRef(inputSuspended);
  const onFpsSampleRef = useRef(onFpsSample);
  const teamAColorRef = useRef(teamAColor);
  const teamBColorRef = useRef(teamBColor);
  const fieldRef = useRef(field);
  const fieldTypeRef = useRef(fieldType);
  const playerIdRef = useRef(playerId);
  canControlRef.current = canControl;
  suspendedRef.current = inputSuspended;
  onFpsSampleRef.current = onFpsSample;
  teamAColorRef.current = teamAColor;
  teamBColorRef.current = teamBColor;
  fieldRef.current = field;
  fieldTypeRef.current = fieldType;
  playerIdRef.current = playerId;

  // Input state kept in mutable refs to avoid React re-renders during 60Hz play
  const keysRef = useRef({
    up: false,
    down: false,
    left: false,
    right: false,
    kickKey: false,
    dashKey: false,
    kickMouse: false,
    dashMouse: false,
    comboMouse: false,
    dashLatch: false,
    comboLatch: false,
  });
  const seqRef = useRef(1);
  const sentZeroAfterSuspendRef = useRef(false);
  const lastSentRef = useRef({
    moveX: 0,
    moveY: 0,
    kick: false,
    dash: false,
    combo: false,
  });
  const ticksSinceSendRef = useRef(0);

  // Canvas setup, resize observer, snapshot subscription, and uncapped native-Hz rAF render loop
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx =
      canvas.getContext('2d', { alpha: false, desynchronized: true }) ??
      canvas.getContext('2d');
    if (!ctx) return;

    const mediaQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
    const renderer = new ArenaRenderer(
      fieldRef.current,
      playerIdRef.current,
      mediaQuery.matches,
      teamAColorRef.current,
      teamBColorRef.current,
      fieldTypeRef.current
    );
    rendererRef.current = renderer;

    const onMotionChange = (e: MediaQueryListEvent) => renderer.setReducedMotion(e.matches);
    mediaQuery.addEventListener?.('change', onMotionChange);

    if (latestSnapshotRef.current) {
      renderer.pushSnapshot(latestSnapshotRef.current, performance.now());
    }

    const handleResize = () => {
      renderer.resize(canvas, window.innerWidth, window.innerHeight);
    };
    handleResize();
    window.addEventListener('resize', handleResize);

    const unsubscribe = subscribeSnapshot((snap) => {
      renderer.pushSnapshot(snap, performance.now());
    });

    let rafId = 0;
    let frameCount = 0;
    let fpsWindowStart = performance.now();

    const frame = (now: number) => {
      renderer.render(ctx, now);
      frameCount++;
      const elapsed = now - fpsWindowStart;
      if (elapsed >= 500) {
        const sampledFps = Math.round((frameCount * 1000) / elapsed);
        onFpsSampleRef.current?.(sampledFps);
        frameCount = 0;
        fpsWindowStart = now;
      }
      rafId = window.requestAnimationFrame(frame);
    };
    rafId = window.requestAnimationFrame(frame);

    return () => {
      window.cancelAnimationFrame(rafId);
      unsubscribe();
      window.removeEventListener('resize', handleResize);
      mediaQuery.removeEventListener?.('change', onMotionChange);
      rendererRef.current = null;
    };
  }, [latestSnapshotRef, subscribeSnapshot]);

  // Keep renderer metadata & team colors synced without restarting rAF loop
  useEffect(() => {
    rendererRef.current?.setField(field);
    const canvas = canvasRef.current;
    if (canvas && rendererRef.current) {
      rendererRef.current.resize(canvas, window.innerWidth, window.innerHeight);
    }
  }, [field.format, field.width, field.height, field.goalDepth, field]);

  useEffect(() => {
    rendererRef.current?.setLocalPlayerId(playerId);
  }, [playerId]);

  useEffect(() => {
    rendererRef.current?.setTeamColors(teamAColor, teamBColor);
  }, [teamAColor, teamBColor]);

  useEffect(() => {
    rendererRef.current?.setFieldType(fieldType);
  }, [fieldType]);

  // Clear inputs and send zero packet whenever input is suspended (chat/modal opened)
  useEffect(() => {
    if (inputSuspended || !canControl) {
      const k = keysRef.current;
      k.up = false;
      k.down = false;
      k.left = false;
      k.right = false;
      k.kickKey = false;
      k.dashKey = false;
      k.kickMouse = false;
      k.dashMouse = false;
      k.comboMouse = false;
      k.dashLatch = false;
      k.comboLatch = false;

      if (canControl && !sentZeroAfterSuspendRef.current) {
        sendInput({
          seq: seqRef.current++,
          moveX: 0,
          moveY: 0,
          kick: false,
          dash: false,
          combo: false,
        });
        lastSentRef.current = {
          moveX: 0,
          moveY: 0,
          kick: false,
          dash: false,
          combo: false,
        };
        ticksSinceSendRef.current = 0;
        sentZeroAfterSuspendRef.current = true;
      }
    } else {
      sentZeroAfterSuspendRef.current = false;
    }
  }, [inputSuspended, canControl, sendInput]);

  // Keyboard & mouse listeners with immediate state-change dispatch + refresh/keepalive interval
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const ACTIVE_REFRESH_TICKS = 6; // ~10 Hz refresh (~100ms) while holding identical active input
    const IDLE_KEEPALIVE_TICKS = 15; // ~4 Hz keepalive (~250ms) while idle

    const resetAllInputs = () => {
      const k = keysRef.current;
      k.up = false;
      k.down = false;
      k.left = false;
      k.right = false;
      k.kickKey = false;
      k.dashKey = false;
      k.kickMouse = false;
      k.dashMouse = false;
      k.comboMouse = false;
      k.dashLatch = false;
      k.comboLatch = false;
    };

    const dispatchInput = (fromInterval: boolean, forceSend = false) => {
      if (!canControlRef.current) return;
      if (suspendedRef.current && !forceSend) return;

      const k = keysRef.current;
      const moveX = (k.right ? 1 : 0) - (k.left ? 1 : 0);
      const moveY = (k.down ? 1 : 0) - (k.up ? 1 : 0);
      const kick = k.kickKey || k.kickMouse;
      const dash = k.dashKey || k.dashMouse || k.dashLatch;
      const combo = k.comboMouse || k.comboLatch;

      const latched = k.dashLatch || k.comboLatch;
      k.dashLatch = false;
      k.comboLatch = false;

      const last = lastSentRef.current;
      const changed =
        moveX !== last.moveX ||
        moveY !== last.moveY ||
        kick !== last.kick ||
        dash !== last.dash ||
        combo !== last.combo ||
        latched;

      const active = moveX !== 0 || moveY !== 0 || kick || dash || combo;

      if (forceSend || changed) {
        sendInput({
          seq: seqRef.current++,
          moveX,
          moveY,
          kick,
          dash,
          combo,
        });
        last.moveX = moveX;
        last.moveY = moveY;
        last.kick = kick;
        last.dash = dash;
        last.combo = combo;
        ticksSinceSendRef.current = 0;
        return;
      }

      if (!fromInterval) return;

      ticksSinceSendRef.current++;
      const refreshThreshold = active ? ACTIVE_REFRESH_TICKS : IDLE_KEEPALIVE_TICKS;
      if (ticksSinceSendRef.current >= refreshThreshold) {
        sendInput({
          seq: seqRef.current++,
          moveX,
          moveY,
          kick,
          dash,
          combo,
        });
        ticksSinceSendRef.current = 0;
      }
    };

    const onKeyDown = (e: KeyboardEvent) => {
      if (!canControlRef.current || suspendedRef.current || isEditableElement(document.activeElement)) {
        return;
      }
      const k = keysRef.current;
      let handled = true;
      switch (e.code) {
        case 'KeyW':
        case 'ArrowUp':
          k.up = true;
          e.preventDefault();
          break;
        case 'KeyS':
        case 'ArrowDown':
          k.down = true;
          e.preventDefault();
          break;
        case 'KeyA':
        case 'ArrowLeft':
          k.left = true;
          e.preventDefault();
          break;
        case 'KeyD':
        case 'ArrowRight':
          k.right = true;
          e.preventDefault();
          break;
        case 'Space':
          k.kickKey = true;
          e.preventDefault();
          break;
        case 'ShiftLeft':
        case 'ShiftRight':
        case 'KeyB':
          if (!k.dashKey) k.dashLatch = true;
          k.dashKey = true;
          e.preventDefault();
          break;
        default:
          handled = false;
          break;
      }
      if (handled) {
        dispatchInput(false);
      }
    };

    const onKeyUp = (e: KeyboardEvent) => {
      const k = keysRef.current;
      let handled = true;
      switch (e.code) {
        case 'KeyW':
        case 'ArrowUp':
          k.up = false;
          break;
        case 'KeyS':
        case 'ArrowDown':
          k.down = false;
          break;
        case 'KeyA':
        case 'ArrowLeft':
          k.left = false;
          break;
        case 'KeyD':
        case 'ArrowRight':
          k.right = false;
          break;
        case 'Space':
          k.kickKey = false;
          break;
        case 'ShiftLeft':
        case 'ShiftRight':
        case 'KeyB':
          k.dashKey = false;
          break;
        default:
          handled = false;
          break;
      }
      if (handled && !suspendedRef.current && !isEditableElement(document.activeElement)) {
        dispatchInput(false);
      }
    };

    const onContextMenu = (e: MouseEvent) => {
      e.preventDefault();
    };

    const onAuxClick = (e: MouseEvent) => {
      if (e.button === 1) {
        e.preventDefault();
      }
    };

    const onMouseDown = (e: MouseEvent) => {
      if (e.button === 1 || e.button === 2) {
        e.preventDefault();
      }
      if (!canControlRef.current || suspendedRef.current || isEditableElement(document.activeElement)) {
        return;
      }
      const k = keysRef.current;
      let handled = true;
      if (e.button === 0) {
        k.kickMouse = true;
      } else if (e.button === 2) {
        if (!k.dashMouse) k.dashLatch = true;
        k.dashMouse = true;
      } else if (e.button === 1) {
        if (!k.comboMouse) k.comboLatch = true;
        k.comboMouse = true;
      } else {
        handled = false;
      }
      if (handled) {
        dispatchInput(false);
      }
    };

    const onMouseUp = (e: MouseEvent) => {
      const k = keysRef.current;
      let handled = true;
      if (e.button === 0) {
        k.kickMouse = false;
      } else if (e.button === 2) {
        k.dashMouse = false;
      } else if (e.button === 1) {
        k.comboMouse = false;
      } else {
        handled = false;
      }
      if (handled && !suspendedRef.current && !isEditableElement(document.activeElement)) {
        dispatchInput(false);
      }
    };

    const onWindowBlur = () => {
      resetAllInputs();
      dispatchInput(false, true);
    };

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    window.addEventListener('mouseup', onMouseUp);
    window.addEventListener('blur', onWindowBlur);
    canvas.addEventListener('contextmenu', onContextMenu);
    canvas.addEventListener('mousedown', onMouseDown);
    canvas.addEventListener('auxclick', onAuxClick);

    const timer = window.setInterval(() => {
      dispatchInput(true);
    }, FIXED_DT_MS);

    return () => {
      window.clearInterval(timer);
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('mouseup', onMouseUp);
      window.removeEventListener('blur', onWindowBlur);
      canvas.removeEventListener('contextmenu', onContextMenu);
      canvas.removeEventListener('mousedown', onMouseDown);
      canvas.removeEventListener('auxclick', onAuxClick);
    };
  }, [sendInput]);

  return <canvas ref={canvasRef} className="arena-canvas" aria-label="breakball 2D oyun sahası" />;
}
