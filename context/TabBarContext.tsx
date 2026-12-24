import { createContext, ReactNode, useCallback, useContext, useRef, useState } from 'react';
import type { NativeScrollEvent, NativeSyntheticEvent } from 'react-native';
import { nextMinimized } from '../utils/tabBarScroll';

type ScrollEvent = NativeSyntheticEvent<NativeScrollEvent>;

interface TabBarContextType {
  minimized: boolean;
  setMinimized: (v: boolean) => void;
  /** Pass to a screen's list or ScrollView as onScroll (with scrollEventThrottle={16}). */
  onScroll: (e: ScrollEvent) => void;
}

const TabBarContext = createContext<TabBarContextType | null>(null);

/** Lets every tab screen shrink the floating tab bar while the person scrolls down. */
export function TabBarProvider({ children }: { children: ReactNode }) {
  const [minimized, setMinimizedState] = useState(false);
  const lastY = useRef(0);
  const current = useRef(false);

  const setMinimized = useCallback((v: boolean) => {
    if (current.current === v) return;
    current.current = v;
    setMinimizedState(v);
  }, []);

  const onScroll = useCallback((e: ScrollEvent) => {
    const y = e.nativeEvent.contentOffset.y;
    setMinimized(nextMinimized(current.current, lastY.current, y));
    lastY.current = y;
  }, [setMinimized]);

  return (
    <TabBarContext.Provider value={{ minimized, setMinimized, onScroll }}>
      {children}
    </TabBarContext.Provider>
  );
}

export function useTabBar() {
  const ctx = useContext(TabBarContext);
  if (!ctx) throw new Error('useTabBar must be used inside TabBarProvider');
  return ctx;
}
