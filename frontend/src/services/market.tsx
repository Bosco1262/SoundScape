import { createContext, useContext, useMemo, useState, type ReactNode } from 'react';
import type { Market, OverlapStrategy, Position } from '@soundscape/contracts';

interface SettingsContextValue {
  market: Market;
  setMarket: (market: Market) => void;
  center: Position;
  strategy: OverlapStrategy;
  setStrategy: (strategy: OverlapStrategy) => void;
  autoContinue: boolean;
  setAutoContinue: (value: boolean) => void;
}

const SettingsContext = createContext<SettingsContextValue | null>(null);

export function SettingsProvider({ children }: { children: ReactNode }) {
  const [market, setMarketState] = useState<Market>(() => (localStorage.getItem('soundscape-market') as Market) || 'global');
  const [strategy, setStrategyState] = useState<OverlapStrategy>(() => (localStorage.getItem('soundscape-strategy') as OverlapStrategy) || 'keep_current');
  const [autoContinue, setAutoContinueState] = useState(() => localStorage.getItem('soundscape-auto-continue') !== 'false');
  const setMarket = (value: Market) => {
    setMarketState(value);
    localStorage.setItem('soundscape-market', value);
  };
  const setStrategy = (value: OverlapStrategy) => {
    setStrategyState(value);
    localStorage.setItem('soundscape-strategy', value);
  };
  const setAutoContinue = (value: boolean) => {
    setAutoContinueState(value);
    localStorage.setItem('soundscape-auto-continue', String(value));
  };
  const center: Position = market === 'cn' ? [120.16, 30.257] : [-73.968, 40.783];
  const value = useMemo(() => ({ market, setMarket, center, strategy, setStrategy, autoContinue, setAutoContinue }), [market, center, strategy, autoContinue]);
  return <SettingsContext.Provider value={value}>{children}</SettingsContext.Provider>;
}

export function useSettings(): SettingsContextValue {
  const value = useContext(SettingsContext);
  if (!value) throw new Error('useSettings must be used inside SettingsProvider');
  return value;
}
