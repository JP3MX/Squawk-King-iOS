import { useEffect, useRef, useState } from "react";
import { ScreenStackProvider, useScreenStack, type ScreenName } from "@/lib/screenStack";
import { BackButton } from "@/components/BackButton";
import { DashboardScreen } from "@/screens/DashboardScreen";
import { AircraftBrowserScreen } from "@/screens/AircraftBrowserScreen";
import { AddAircraftScreen } from "@/screens/AddAircraftScreen";
import { WorkspaceScreen } from "@/screens/WorkspaceScreen";
import { TroubleshootScreen } from "@/screens/TroubleshootScreen";
import { TroubleshootSessionScreen } from "@/screens/TroubleshootSessionScreen";
import { LogbookScreen } from "@/screens/LogbookScreen";
import { LogbookEntryScreen } from "@/screens/LogbookEntryScreen";
import { SignPrintScreen } from "@/screens/SignPrintScreen";
import { ChatScreen } from "@/screens/ChatScreen";

const SCREEN_COMPONENTS: Record<ScreenName, React.ComponentType> = {
  dashboard:            DashboardScreen,
  aircraft_browser:     AircraftBrowserScreen,
  add_aircraft:         AddAircraftScreen,
  workspace:            WorkspaceScreen,
  troubleshoot:         TroubleshootScreen,
  troubleshoot_session: TroubleshootSessionScreen,
  troubleshoot_history: TroubleshootScreen,
  logbook:              LogbookScreen,
  logbook_entry:        LogbookEntryScreen,
  sign_print:           SignPrintScreen,
  chat:                 ChatScreen,
};

function AnimatedScreen({ name, animKey, direction }: { name: ScreenName; animKey: string; direction: "forward" | "back" }) {
  const Component = SCREEN_COMPONENTS[name] || DashboardScreen;
  return (
    <div
      key={animKey}
      style={{
        position: "absolute", inset: 0, overflowY: "auto",
        animation: `${direction === "forward" ? "screenSlideIn" : "screenSlideBack"} 0.32s cubic-bezier(0.16,1,0.3,1) forwards`,
      }}
    >
      <Component />
    </div>
  );
}

function ScreenRouter() {
  const { stack } = useScreenStack();
  const [displayStack, setDisplayStack] = useState(stack);
  const [direction, setDirection] = useState<"forward" | "back">("forward");
  const prevLenRef = useRef(stack.length);

  useEffect(() => {
    const newLen = stack.length;
    setDirection(newLen > prevLenRef.current ? "forward" : "back");
    prevLenRef.current = newLen;
    setDisplayStack(stack);
  }, [stack]);

  const current = displayStack[displayStack.length - 1];
  const animKey = `${current.name}-${displayStack.length}`;

  return (
    <div style={{ position: "relative", width: "100%", height: "100dvh", overflow: "hidden", background: "#0b0d10" }}>
      <AnimatedScreen name={current.name} animKey={animKey} direction={direction} />
      <BackButton />
      <style>{`
        @keyframes screenSlideIn {
          from { transform: translateX(100%); opacity: 0.85; }
          to   { transform: translateX(0);    opacity: 1; }
        }
        @keyframes screenSlideBack {
          from { transform: translateX(-30%); opacity: 0.7; }
          to   { transform: translateX(0);    opacity: 1; }
        }
        @media print {
          body > * { display: none !important; }
          .print-preview { display: block !important; }
          .no-print { display: none !important; }
        }
      `}</style>
    </div>
  );
}

export default function AppShell() {
  return (
    <ScreenStackProvider>
      <ScreenRouter />
    </ScreenStackProvider>
  );
}
