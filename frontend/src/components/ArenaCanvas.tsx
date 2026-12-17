import { useEffect, useRef } from 'react';
import { FIXED_DT_MS, type FieldConfig } from '@breakball/shared';
import { useSocket } from '../context/SocketContext.tsx';
import { ArenaRenderer } from '../game/ArenaRenderer.ts';

interface ArenaCanvasProps {
  field: FieldConfig;
  playerId: string | null;
  canControl: boolean;
  inputSuspended: boolean;
}

function isEditableElement(el: Element | null): boolean {
  if (!el) return false;
  const tag = el.tagName;
  return tag === 'INPUT' || tag === 'TEXTAREA' || (el as HTMLElement).isContentEditable;
}

export function ArenaCanvas({
  field,
  playerId,
  canControl,
  inputSuspended,
}: ArenaCanvasProps) {
  const { latestSnapshotRef, subscribeSnapshot, sendInput } = useSocket();
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const rendererRef = useRef<ArenaRenderer | null>(null);

  const canControlRef = useRef(canControl);
  const suspendedRef = useRef(inputSuspended);
  canControlRef.current = canControl;
  suspendedRef.current = inputSuspended;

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

  // Canvas setup, resize observer, snapshot subscription, and 60 FPS rAF render loop
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const mediaQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
    const renderer = new ArenaRenderer(field, playerId, mediaQuery.matches);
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
    const frame = (now: number) => {
      renderer.render(ctx, now);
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
  }, [field, latestSnapshotRef, playerId, subscribeSnapshot]);

  // Keep renderer metadata synced if field/playerId changes
  useEffect(() => {
    rendererRef.current?.setField(field);
    rendererRef.current?.setLocalPlayerId(playerId);
    const canvas = canvasRef.current;
    if (canvas && rendererRef.current) {
      rendererRef.current.resize(canvas, window.innerWidth, window.innerHeight);
    }
  }, [field, playerId]);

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
        sentZeroAfterSuspendRef.current = true;
      }
    } else {
      sentZeroAfterSuspendRef.current = false;
    }
  }, [inputSuspended, canControl, sendInput]);

  // Keyboard & mouse listeners + 60Hz input dispatch loop
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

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

    const onKeyDown = (e: KeyboardEvent) => {
      if (!canControlRef.current || suspendedRef.current || isEditableElement(document.activeElement)) {
        return;
      }
      const k = keysRef.current;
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
      }
    };

    const onKeyUp = (e: KeyboardEvent) => {
      const k = keysRef.current;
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
      if (e.button === 0) {
        k.kickMouse = true;
      } else if (e.button === 2) {
        if (!k.dashMouse) k.dashLatch = true;
        k.dashMouse = true;
      } else if (e.button === 1) {
        if (!k.comboMouse) k.comboLatch = true;
        k.comboMouse = true;
      }
    };

    const onMouseUp = (e: MouseEvent) => {
      const k = keysRef.current;
      if (e.button === 0) {
        k.kickMouse = false;
      } else if (e.button === 2) {
        k.dashMouse = false;
      } else if (e.button === 1) {
        k.comboMouse = false;
      }
    };

    const onWindowBlur = () => {
      resetAllInputs();
      if (canControlRef.current) {
        sendInput({
          seq: seqRef.current++,
          moveX: 0,
          moveY: 0,
          kick: false,
          dash: false,
          combo: false,
        });
      }
    };

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    window.addEventListener('mouseup', onMouseUp);
    window.addEventListener('blur', onWindowBlur);
    canvas.addEventListener('contextmenu', onContextMenu);
    canvas.addEventListener('mousedown', onMouseDown);
    canvas.addEventListener('auxclick', onAuxClick);

    let lastSentMoveX = 0;
    let lastSentMoveY = 0;
    let lastSentKick = false;
    let lastSentDash = false;
    let lastSentCombo = false;
    let idleTicks = 0;

    const timer = window.setInterval(() => {
      if (!canControlRef.current || suspendedRef.current) return;

      const k = keysRef.current;
      const moveX = (k.right ? 1 : 0) - (k.left ? 1 : 0);
      const moveY = (k.down ? 1 : 0) - (k.up ? 1 : 0);
      const kick = k.kickKey || k.kickMouse;
      const dash = k.dashKey || k.dashMouse || k.dashLatch;
      const combo = k.comboMouse || k.comboLatch;

      k.dashLatch = false;
      k.comboLatch = false;

      const changed =
        moveX !== lastSentMoveX ||
        moveY !== lastSentMoveY ||
        kick !== lastSentKick ||
        dash !== lastSentDash ||
        combo !== lastSentCombo;

      const active = moveX !== 0 || moveY !== 0 || kick || dash || combo;

      // Send immediately on state change, continuously at 60Hz while active,
      // and as a light keepalive while idle so server state never drifts.
      if (changed || active || idleTicks >= 12) {
        sendInput({
          seq: seqRef.current++,
          moveX,
          moveY,
          kick,
          dash,
          combo,
        });
        lastSentMoveX = moveX;
        lastSentMoveY = moveY;
        lastSentKick = kick;
        lastSentDash = dash;
        lastSentCombo = combo;
        idleTicks = 0;
      } else {
        idleTicks++;
      }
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
