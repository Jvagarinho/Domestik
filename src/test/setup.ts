/// <reference types="node" />
import { afterEach } from 'vitest';
import { cleanup } from '@testing-library/react';

// Fuso horário negativo (UTC-5): garante que os testes de datas detetam o bug
// de new Date('yyyy-MM-dd'), que em fuso negativo cai no mês ANTERIOR.
// Tem de correr antes do import dos módulos testados (setupFiles do Vitest).
process.env.TZ = 'America/New_York';

// Sem globals:true o Testing Library não regista o seu cleanup automático -
// sem isto os renders acumulavam em document.body entre testes.
afterEach(() => {
  cleanup();
});

// jsdom não implementa window.matchMedia (usado pelo react-hot-toast/Toaster)
if (typeof window !== 'undefined' && typeof window.matchMedia !== 'function') {
  Object.defineProperty(window, 'matchMedia', {
    writable: true,
    value: (query: string): MediaQueryList =>
      ({
        matches: false,
        media: query,
        onchange: null,
        addListener: () => undefined,
        removeListener: () => undefined,
        addEventListener: () => undefined,
        removeEventListener: () => undefined,
        dispatchEvent: () => false,
      }) as MediaQueryList,
  });
}
