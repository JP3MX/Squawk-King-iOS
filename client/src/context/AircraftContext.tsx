import React, { createContext, useContext, useState } from "react";

interface AircraftContextValue {
  selectedAircraftId: number | null;
  selectedAircraftTail: string;
  selectedAircraftType: string;
  selectedSystem: string | null;
  setSelectedAircraft: (id: number, tail: string, type: string) => void;
  setSelectedAircraftType: (type: string) => void;
  setSelectedSystem: (system: string | null) => void;
}

const AircraftContext = createContext<AircraftContextValue>({
  selectedAircraftId: null, selectedAircraftTail: "", selectedAircraftType: "",
  selectedSystem: null, setSelectedAircraft: () => {}, setSelectedAircraftType: () => {}, setSelectedSystem: () => {},
});

export function AircraftProvider({ children }: { children: React.ReactNode }) {
  const [selectedAircraftId, setSelectedAircraftId] = useState<number | null>(() => {
    const s = localStorage.getItem("sq_aircraft_id"); return s ? parseInt(s) : null;
  });
  const [selectedAircraftTail, setSelectedAircraftTail] = useState(() => localStorage.getItem("sq_aircraft_tail") || "");
  const [selectedAircraftType, setSelectedAircraftTypeState] = useState(() => localStorage.getItem("sq_aircraft_type") || "");
  const [selectedSystem, setSelectedSystem] = useState<string | null>(null);

  const setSelectedAircraft = (id: number, tail: string, type: string) => {
    setSelectedAircraftId(id); setSelectedAircraftTail(tail); setSelectedAircraftTypeState(type);
    localStorage.setItem("sq_aircraft_id", String(id));
    localStorage.setItem("sq_aircraft_tail", tail);
    localStorage.setItem("sq_aircraft_type", type);
  };

  const setSelectedAircraftType = (type: string) => {
    setSelectedAircraftTypeState(type);
    localStorage.setItem("sq_aircraft_type", type);
  };

  return (
    <AircraftContext.Provider value={{ selectedAircraftId, selectedAircraftTail, selectedAircraftType, selectedSystem, setSelectedAircraft, setSelectedAircraftType, setSelectedSystem }}>
      {children}
    </AircraftContext.Provider>
  );
}

export function useAircraft() { return useContext(AircraftContext); }
