import { createContext, useContext, useState, useCallback, ReactNode } from "react";

export type ScreenName =
  | "dashboard"
  | "aircraft_browser"
  | "add_aircraft"
  | "workspace"
  | "troubleshoot"
  | "troubleshoot_session"
  | "troubleshoot_history"
  | "logbook"
  | "logbook_entry"
  | "sign_print"
  | "chat";

export type Screen = { name: ScreenName; params?: Record<string, any> };

interface ScreenStackCtx {
  stack: Screen[];
  push: (name: ScreenName, params?: Record<string, any>) => void;
  pop: () => void;
  current: Screen;
  params: Record<string, any>;
  canGoBack: boolean;
  prevScreen: Screen | null;
}

const Ctx = createContext<ScreenStackCtx>(null!);

export function ScreenStackProvider({ children }: { children: ReactNode }) {
  const [stack, setStack] = useState<Screen[]>([{ name: "dashboard" }]);

  const push = useCallback((name: ScreenName, params?: Record<string, any>) => {
    setStack(s => [...s, { name, params }]);
  }, []);

  const pop = useCallback(() => {
    setStack(s => s.length > 1 ? s.slice(0, -1) : s);
  }, []);

  const current = stack[stack.length - 1];
  const prevScreen = stack.length > 1 ? stack[stack.length - 2] : null;
  const canGoBack = stack.length > 1;

  return (
    <Ctx.Provider value={{ stack, push, pop, current, params: current.params || {}, canGoBack, prevScreen }}>
      {children}
    </Ctx.Provider>
  );
}

export function useScreenStack() {
  return useContext(Ctx);
}
