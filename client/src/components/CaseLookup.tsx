import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Search } from "lucide-react";

import type { TroubleshootSession } from "@shared/schema";
import CaseNumberBadge from "@/components/CaseNumberBadge";

type CaseLookupProps = {
  onSelect: (session: TroubleshootSession) => void;
  compact?: boolean;
};

export default function CaseLookup({ onSelect, compact = false }: CaseLookupProps) {
  const [query, setQuery] = useState("");
  const [searchTerm, setSearchTerm] = useState("");

  const { data, isFetching, error } = useQuery<TroubleshootSession | null>({
    queryKey: ["/api/troubleshoot/case", searchTerm],
    enabled: searchTerm.length > 0,
    queryFn: async () => {
      const res = await fetch(`/api/troubleshoot/case/${encodeURIComponent(searchTerm)}`, {
        credentials: "include",
      });
      if (res.status === 404) return null;
      if (res.status === 400) {
        const json = await res.json().catch(() => ({}));
        throw new Error(json.error ?? "Invalid case number format");
      }
      if (!res.ok) {
        const json = await res.json().catch(() => ({}));
        throw new Error(json.error ?? "Lookup failed");
      }
      return res.json();
    },
    retry: false,
  });

  function runLookup() {
    const trimmed = query.trim();
    if (!trimmed) return;
    setSearchTerm(trimmed);
  }

  return (
    <div style={{ marginBottom: compact ? 8 : 10 }}>
      <div style={{
        fontSize: 9,
        color: "var(--text-muted, rgba(140,150,165,0.75))",
        letterSpacing: "0.1em",
        textTransform: "uppercase",
        fontFamily: "var(--font-display, 'Rajdhani', sans-serif)",
        marginBottom: 6,
      }}>
        Lookup by case #
      </div>
      <div style={{ display: "flex", gap: 6 }}>
        <input
          data-testid="input-case-lookup"
          value={query}
          onChange={e => setQuery(e.target.value)}
          onKeyDown={e => e.key === "Enter" && runLookup()}
          placeholder="SK2026-0001"
          className="input-field"
          style={{ flex: 1, fontSize: compact ? 10 : 11, padding: compact ? "5px 8px" : "6px 10px" }}
        />
        <button
          data-testid="btn-case-lookup"
          onClick={runLookup}
          disabled={!query.trim() || isFetching}
          style={{
            display: "flex",
            alignItems: "center",
            gap: 4,
            padding: compact ? "5px 10px" : "6px 12px",
            borderRadius: 5,
            background: "rgba(240,180,41,0.12)",
            border: "1px solid rgba(240,180,41,0.3)",
            color: "var(--gold-bright, #f0b429)",
            fontSize: compact ? 10 : 11,
            fontFamily: "var(--font-display, 'Rajdhani', sans-serif)",
            fontWeight: 700,
            cursor: query.trim() && !isFetching ? "pointer" : "default",
            opacity: query.trim() ? 1 : 0.5,
          }}
        >
          <Search size={compact ? 11 : 12} />
          Find
        </button>
      </div>
      {searchTerm && !isFetching && data && (
        <button
          data-testid="case-lookup-result"
          onClick={() => onSelect(data)}
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            width: "100%",
            marginTop: 8,
            padding: "8px 10px",
            borderRadius: 6,
            background: "rgba(240,180,41,0.08)",
            border: "1px solid rgba(240,180,41,0.22)",
            color: "rgba(255,255,255,0.85)",
            cursor: "pointer",
            textAlign: "left",
            fontSize: compact ? 10 : 11,
          }}
        >
          <span style={{ overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap", flex: 1, minWidth: 0 }}>
            {data.symptom}
          </span>
          <CaseNumberBadge caseNumber={data.caseNumber ?? searchTerm} size="sm" />
        </button>
      )}
      {searchTerm && !isFetching && !data && !error && (
        <div style={{ marginTop: 6, fontSize: 10, color: "var(--text-muted)" }}>No case found for that number.</div>
      )}
      {error && (
        <div style={{ marginTop: 6, fontSize: 10, color: "#f87171" }}>{(error as Error).message}</div>
      )}
    </div>
  );
}