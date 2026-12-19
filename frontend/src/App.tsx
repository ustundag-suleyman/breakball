import { useCallback, useEffect, useState } from 'react';
import { isValidCosmeticId, validateNickname, type CosmeticId } from '@breakball/shared';
import { ToastProvider } from './context/ToastContext.tsx';
import { SoundProvider } from './context/SoundContext.tsx';
import { SocketProvider, useSocket } from './context/SocketContext.tsx';
import { HomePage } from './pages/HomePage.tsx';
import { RoomPage } from './pages/RoomPage.tsx';
import { useAppRouter } from './utils/router.ts';
import {
  loadStoredCosmetic,
  loadStoredNickname,
  saveStoredCosmetic,
  saveStoredNickname,
} from './utils/storage.ts';

function BreakballAppContent() {
  const { route, navigate } = useAppRouter();
  const { currentRoom, leaveRoom } = useSocket();
  const [nickname, setNicknameState] = useState<string>(() => loadStoredNickname());
  const [cosmetic, setCosmeticState] = useState<CosmeticId>(() => loadStoredCosmetic());

  const handleNicknameChange = useCallback((next: string) => {
    setNicknameState(next);
    const check = validateNickname(next);
    if (check.valid) {
      saveStoredNickname(check.value);
    }
  }, []);

  const handleCosmeticChange = useCallback((next: CosmeticId) => {
    if (!isValidCosmeticId(next)) return;
    setCosmeticState(next);
    saveStoredCosmetic(next);
  }, []);

  // If user uses browser Back button to navigate from /room/:code back to /, leave the room cleanly
  useEffect(() => {
    if (route.page === 'home' && currentRoom !== null) {
      void leaveRoom();
    }
  }, [route.page, currentRoom, leaveRoom]);

  if (route.page === 'room') {
    return (
      <RoomPage
        code={route.code}
        nickname={nickname}
        cosmetic={cosmetic}
        onNicknameChange={handleNicknameChange}
        onCosmeticChange={handleCosmeticChange}
        onNavigateHome={() => navigate('/', false)}
      />
    );
  }

  return (
    <HomePage
      nickname={nickname}
      cosmetic={cosmetic}
      onNicknameChange={handleNicknameChange}
      onNavigateRoom={(code) => navigate(`/room/${code}`, false)}
    />
  );
}

export function App() {
  return (
    <ToastProvider>
      <SoundProvider>
        <SocketProvider>
          <BreakballAppContent />
        </SocketProvider>
      </SoundProvider>
    </ToastProvider>
  );
}
