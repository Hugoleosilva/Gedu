import { useEffect, useRef, useState } from 'react';

export interface ConnectedGamepad {
  index: number;
  id: string;
  label: string;
}

export type GamepadAction =
  | 'A'
  | 'B'
  | 'X'
  | 'Y'
  | 'UP'
  | 'DOWN'
  | 'LEFT'
  | 'RIGHT'
  | 'BUZZ'
  | 'START';

export interface GamepadPressEvent {
  gamepadIndex: number;
  action: GamepadAction;
  rawButton?: number;
}

function cleanGamepadLabel(id: string, index: number): string {
  const lower = id.toLowerCase();
  if (lower.includes('dualsense') || lower.includes('054c')) return `Joystick #${index + 1}`;
  if (lower.includes('dualshock') || lower.includes('wireless controller')) return `Joystick #${index + 1}`;
  if (lower.includes('xbox') || lower.includes('xinput')) return `Joystick #${index + 1}`;
  if (lower.includes('pro controller') || lower.includes('nintendo')) return `Joystick #${index + 1}`;
  const short = id.split('(')[0].trim();
  return short ? `${short.slice(0, 20)} #${index + 1}` : `Joystick #${index + 1}`;
}

export function useGamepads(onPress?: (event: GamepadPressEvent) => void) {
  const [gamepads, setGamepads] = useState<ConnectedGamepad[]>([]);
  const onPressRef = useRef(onPress);
  onPressRef.current = onPress;

  const prevButtonsRef = useRef<Map<number, boolean[]>>(new Map());
  const prevDirsRef = useRef<Map<number, { up: boolean; down: boolean; left: boolean; right: boolean }>>(
    new Map()
  );
  const lastPadSigRef = useRef<string>('');

  useEffect(() => {
    let rafId = 0;

    const scan = () => {
      const rawPads = navigator.getGamepads ? navigator.getGamepads() : [];
      const connected: ConnectedGamepad[] = [];

      for (let i = 0; i < rawPads.length; i++) {
        const gp = rawPads[i];
        if (!gp || !gp.connected) continue;

        connected.push({
          index: gp.index,
          id: gp.id,
          label: cleanGamepadLabel(gp.id, gp.index),
        });

        const prevBtns = prevButtonsRef.current.get(gp.index) || [];
        const currBtns = gp.buttons.map((b) => b.pressed || b.value > 0.5);
        const justPressed = (btnIdx: number) => currBtns[btnIdx] && !prevBtns[btnIdx];

        let buzzFiredThisFrame = false;

        const emit = (action: GamepadAction, rawButton?: number) => {
          onPressRef.current?.({ gamepadIndex: gp.index, action, rawButton });
        };

        if (justPressed(0)) {
          emit('A', 0);
          buzzFiredThisFrame = true;
        }
        if (justPressed(1)) {
          emit('B', 1);
          buzzFiredThisFrame = true;
        }
        if (justPressed(2)) {
          emit('X', 2);
          buzzFiredThisFrame = true;
        }
        if (justPressed(3)) {
          emit('Y', 3);
          buzzFiredThisFrame = true;
        }

        // Botões de ombro e gatilhos (L1/R1/L2/R2) também funcionam como ação/sirene
        for (const shoulderIdx of [4, 5, 6, 7]) {
          if (justPressed(shoulderIdx)) {
            buzzFiredThisFrame = true;
          }
        }

        if (justPressed(9)) {
          emit('START', 9);
        }

        if (buzzFiredThisFrame) {
          emit('BUZZ');
        }

        const axX = gp.axes[0] ?? 0;
        const axY = gp.axes[1] ?? 0;
        const deadzone = 0.58;

        const currDirs = {
          up: Boolean(currBtns[12]) || axY < -deadzone,
          down: Boolean(currBtns[13]) || axY > deadzone,
          left: Boolean(currBtns[14]) || axX < -deadzone,
          right: Boolean(currBtns[15]) || axX > deadzone,
        };

        const prevDirs = prevDirsRef.current.get(gp.index) || {
          up: false,
          down: false,
          left: false,
          right: false,
        };

        if (currDirs.up && !prevDirs.up) emit('UP');
        if (currDirs.down && !prevDirs.down) emit('DOWN');
        if (currDirs.left && !prevDirs.left) emit('LEFT');
        if (currDirs.right && !prevDirs.right) emit('RIGHT');

        prevButtonsRef.current.set(gp.index, currBtns);
        prevDirsRef.current.set(gp.index, currDirs);
      }

      const sig = connected.map((c) => `${c.index}:${c.id}`).join('|');
      if (sig !== lastPadSigRef.current) {
        lastPadSigRef.current = sig;
        setGamepads(connected);
      }

      rafId = requestAnimationFrame(scan);
    };

    rafId = requestAnimationFrame(scan);
    return () => cancelAnimationFrame(rafId);
  }, []);

  return gamepads;
}
