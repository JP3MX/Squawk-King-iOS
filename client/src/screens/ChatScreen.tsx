import { useEffect, useRef, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useAuth } from "@/context/AuthContext";
import { useAircraft } from "@/context/AircraftContext";
import { apiRequest } from "@/lib/queryClient";
import { DS } from "@/lib/ds";
import { ScreenShell, SectionPad } from "@/components/ScreenShell";
import { BigButton } from "@/components/BigButton";
import type { ChatMessage } from "@shared/schema";

function chatRoomKey(aircraftId: number | null, tail: string): string {
  return aircraftId ? `aircraft:${aircraftId}` : tail ? `aircraft:${tail}` : "general";
}

export function ChatScreen() {
  const { user } = useAuth();
  const { selectedAircraftId, selectedAircraftTail } = useAircraft();
  const [room, setRoom] = useState(() => chatRoomKey(selectedAircraftId, selectedAircraftTail));
  const [text, setText] = useState("");
  const listRef = useRef<HTMLDivElement>(null);
  const qc = useQueryClient();

  const queryKey = `/api/chat?room=${encodeURIComponent(room)}`;
  const { data: messages = [] } = useQuery<ChatMessage[]>({
    queryKey: [queryKey],
    refetchInterval: 3000,
  });

  useEffect(() => {
    listRef.current?.scrollTo({ top: listRef.current.scrollHeight, behavior: "smooth" });
  }, [messages.length, room]);

  const send = useMutation({
    mutationFn: async (content: string) => {
      const res = await apiRequest("POST", "/api/chat", { room, content });
      return res.json() as Promise<ChatMessage>;
    },
    onSuccess: () => {
      setText("");
      qc.invalidateQueries({ queryKey: [queryKey] });
    },
  });

  const rooms = [
    { key: "general", label: "Shop Floor" },
    ...(selectedAircraftTail
      ? [{ key: chatRoomKey(selectedAircraftId, selectedAircraftTail), label: selectedAircraftTail }]
      : []),
  ];

  return (
    <ScreenShell>
      <div style={{ padding: "8px 20px 0", marginLeft: 70 }}>
        <div style={{ fontFamily: DS.fontMono, fontSize: 11, letterSpacing: "0.18em", color: DS.electric }}>
          COLLABORATION
        </div>
        <h1 style={{ fontFamily: DS.fontDisplay, fontSize: 22, fontWeight: 700, margin: "6px 0 0", color: DS.text }}>
          Team Chat
        </h1>
        <p style={{ fontSize: 13, color: DS.textMuted, margin: "6px 0 0" }}>
          Optional — talk with other logged-in users when you want a second set of eyes.
        </p>
      </div>

      <SectionPad>
        <div style={{ display: "flex", gap: 8, margin: "16px 0", flexWrap: "wrap" }}>
          {rooms.map(r => (
            <button
              key={r.key}
              onClick={() => setRoom(r.key)}
              style={{
                padding: "10px 14px", borderRadius: 20, cursor: "pointer", fontSize: 12, fontWeight: 600,
                background: room === r.key ? DS.electric : "transparent",
                color: room === r.key ? DS.bg : DS.electric,
                border: `1.5px solid ${room === r.key ? DS.electric : DS.electricBorder}`,
              }}
            >
              {r.label}
            </button>
          ))}
        </div>

        <div
          ref={listRef}
          style={{
            height: "50vh", minHeight: 280, overflowY: "auto", display: "flex", flexDirection: "column", gap: 10,
            background: DS.navy, border: `1px solid ${DS.border}`, borderRadius: DS.radius, padding: 14,
          }}
        >
          {messages.length === 0 && (
            <div style={{ color: DS.textMuted, fontSize: 14, textAlign: "center", marginTop: 40 }}>
              No messages yet. Say hello to your team.
            </div>
          )}
          {messages.map(m => {
            const mine = m.userId === user?.id;
            return (
              <div key={m.id} style={{ alignSelf: mine ? "flex-end" : "flex-start", maxWidth: "85%" }}>
                <div style={{ fontFamily: DS.fontMono, fontSize: 10, color: DS.textMuted, marginBottom: 4 }}>
                  {m.userName}{mine ? " (you)" : ""}
                </div>
                <div style={{
                  padding: "10px 14px", borderRadius: 12, fontSize: 14, lineHeight: 1.45,
                  background: mine ? DS.electricDim : DS.navyMid,
                  border: `1px solid ${mine ? DS.electricBorder : DS.border}`,
                  color: DS.text,
                }}>
                  {m.content}
                </div>
              </div>
            );
          })}
        </div>

        <div style={{ display: "flex", gap: 10, marginTop: 14, alignItems: "stretch" }}>
          <input
            value={text}
            onChange={e => setText(e.target.value)}
            onKeyDown={e => { if (e.key === "Enter" && text.trim()) send.mutate(text.trim()); }}
            placeholder="Type a message..."
            style={{
              flex: 1, height: 52, background: DS.navy, border: `1px solid ${DS.borderAccent}`,
              borderRadius: DS.radiusSm, color: DS.text, fontSize: 15, padding: "0 14px", outline: "none",
            }}
          />
          <button
            onClick={() => text.trim() && send.mutate(text.trim())}
            disabled={!text.trim() || send.isPending}
            style={{
              height: 52, minWidth: 100, padding: "0 20px", borderRadius: DS.radius, border: "none",
              background: DS.electric, color: DS.bg, fontFamily: DS.fontDisplay, fontWeight: 700,
              fontSize: 13, cursor: (!text.trim() || send.isPending) ? "not-allowed" : "pointer",
              opacity: (!text.trim() || send.isPending) ? 0.5 : 1,
            }}
          >
            Send
          </button>
        </div>
      </SectionPad>
    </ScreenShell>
  );
}