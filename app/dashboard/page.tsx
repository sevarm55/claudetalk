"use client";

import { Suspense, useState, useEffect, useCallback } from "react";
import { useSearchParams } from "next/navigation";

interface WidgetConfig {
  id: string;
  businessName: string;
  systemPrompt: string;
  greeting: string;
  language: string;
  primaryColor: string;
  position: "bottom-right" | "bottom-left";
}

function DashboardContent() {
  const searchParams = useSearchParams();
  const editKey = searchParams.get("key");

  const [config, setConfig] = useState<WidgetConfig>({
    id: "",
    businessName: "",
    systemPrompt: "",
    greeting: "",
    language: "ru-RU",
    primaryColor: "#7c3aed",
    position: "bottom-right",
  });
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const [error, setError] = useState("");

  // Load existing config if editing
  useEffect(() => {
    if (!editKey) return;
    fetch(`/api/config?key=${editKey}`)
      .then((r) => r.json())
      .then((data) => {
        if (!data.error) {
          setConfig((prev) => ({ ...prev, ...data }));
          // Fetch full config with system prompt (the GET endpoint only returns public fields)
          // We'll set what we have and let the user edit
        }
      })
      .catch(() => {});
  }, [editKey]);

  const handleSave = useCallback(async () => {
    setSaving(true);
    setError("");
    setSaved(false);

    try {
      if (config.id) {
        // Update existing
        const res = await fetch("/api/config", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(config),
        });
        const data = await res.json();
        if (data.error) throw new Error(data.error);
        setConfig((prev) => ({ ...prev, ...data }));
      } else {
        // Create new
        const res = await fetch("/api/config", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ action: "create", businessName: config.businessName || "My Business" }),
        });
        const data = await res.json();
        if (data.error) throw new Error(data.error);
        // Now update with all fields
        const res2 = await fetch("/api/config", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ ...config, id: data.id }),
        });
        const data2 = await res2.json();
        if (data2.error) throw new Error(data2.error);
        setConfig(data2);
      }
      setSaved(true);
      setTimeout(() => setSaved(false), 3000);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Save failed");
    } finally {
      setSaving(false);
    }
  }, [config]);

  const embedCode = config.id
    ? `<script src="${typeof window !== "undefined" ? window.location.origin : ""}/widget.js" data-key="${config.id}"></script>`
    : "";

  const copyEmbed = () => {
    navigator.clipboard.writeText(embedCode);
  };

  const inputStyle: React.CSSProperties = {
    width: "100%",
    padding: "10px 14px",
    background: "rgba(255,255,255,0.06)",
    border: "1px solid rgba(255,255,255,0.12)",
    borderRadius: 8,
    color: "white",
    fontSize: 14,
    outline: "none",
    transition: "border-color 0.2s",
  };

  const labelStyle: React.CSSProperties = {
    display: "block",
    marginBottom: 6,
    color: "rgba(255,255,255,0.7)",
    fontSize: 13,
    fontWeight: 500,
  };

  return (
    <div style={{ minHeight: "100vh", background: "linear-gradient(135deg, #0f0f23, #1a1a2e, #16213e)", color: "white", fontFamily: "system-ui, -apple-system, sans-serif" }}>
      <div style={{ maxWidth: 640, margin: "0 auto", padding: "40px 20px" }}>
        {/* Header */}
        <div style={{ marginBottom: 32 }}>
          <h1 style={{ fontSize: 28, fontWeight: 700, margin: 0 }}>
            Claude<span style={{ color: "#7c3aed" }}>Talk</span> Dashboard
          </h1>
          <p style={{ color: "rgba(255,255,255,0.5)", marginTop: 8, fontSize: 14 }}>
            {editKey ? "Edit your widget configuration" : "Create a new embeddable chat widget"}
          </p>
        </div>

        {/* Form */}
        <div style={{ display: "flex", flexDirection: "column", gap: 20 }}>
          {/* Business Name */}
          <div>
            <label style={labelStyle}>Business Name</label>
            <input
              type="text"
              value={config.businessName}
              onChange={(e) => setConfig((p) => ({ ...p, businessName: e.target.value }))}
              placeholder="My Business"
              style={inputStyle}
            />
          </div>

          {/* System Prompt */}
          <div>
            <label style={labelStyle}>System Prompt</label>
            <textarea
              value={config.systemPrompt}
              onChange={(e) => setConfig((p) => ({ ...p, systemPrompt: e.target.value }))}
              placeholder="You are an AI receptionist for our company. Answer customer questions, help with appointments, and provide information about our services. Be polite and professional."
              rows={5}
              style={{ ...inputStyle, resize: "vertical", minHeight: 100 }}
            />
          </div>

          {/* Greeting */}
          <div>
            <label style={labelStyle}>Greeting Message</label>
            <input
              type="text"
              value={config.greeting}
              onChange={(e) => setConfig((p) => ({ ...p, greeting: e.target.value }))}
              placeholder="Hello! Welcome. How can I help you?"
              style={inputStyle}
            />
          </div>

          {/* Color + Position row */}
          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 16 }}>
            <div>
              <label style={labelStyle}>Primary Color</label>
              <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
                <input
                  type="color"
                  value={config.primaryColor}
                  onChange={(e) => setConfig((p) => ({ ...p, primaryColor: e.target.value }))}
                  style={{ width: 44, height: 36, border: "none", borderRadius: 6, cursor: "pointer", background: "transparent" }}
                />
                <input
                  type="text"
                  value={config.primaryColor}
                  onChange={(e) => setConfig((p) => ({ ...p, primaryColor: e.target.value }))}
                  style={{ ...inputStyle, flex: 1 }}
                />
              </div>
            </div>

            <div>
              <label style={labelStyle}>Widget Position</label>
              <select
                value={config.position}
                onChange={(e) => setConfig((p) => ({ ...p, position: e.target.value as "bottom-right" | "bottom-left" }))}
                style={{ ...inputStyle, cursor: "pointer" }}
              >
                <option value="bottom-right">Bottom Right</option>
                <option value="bottom-left">Bottom Left</option>
              </select>
            </div>
          </div>

          {/* Language */}
          <div>
            <label style={labelStyle}>Language</label>
            <select
              value={config.language}
              onChange={(e) => setConfig((p) => ({ ...p, language: e.target.value }))}
              style={{ ...inputStyle, cursor: "pointer" }}
            >
              <option value="ru-RU">Russian (ru-RU)</option>
              <option value="en-US">English (en-US)</option>
              <option value="hy-AM">Armenian (hy-AM)</option>
            </select>
          </div>

          {/* Save button */}
          <button
            onClick={handleSave}
            disabled={saving || !config.businessName.trim()}
            style={{
              padding: "12px 24px",
              background: saving ? "rgba(124,58,237,0.5)" : "#7c3aed",
              color: "white",
              border: "none",
              borderRadius: 8,
              fontSize: 15,
              fontWeight: 600,
              cursor: saving || !config.businessName.trim() ? "not-allowed" : "pointer",
              opacity: !config.businessName.trim() ? 0.5 : 1,
              transition: "all 0.2s",
            }}
          >
            {saving ? "Saving..." : config.id ? "Update Widget" : "Create Widget"}
          </button>

          {error && (
            <p style={{ color: "#f87171", fontSize: 13, margin: 0 }}>{error}</p>
          )}

          {saved && (
            <p style={{ color: "#4ade80", fontSize: 13, margin: 0 }}>Saved successfully!</p>
          )}
        </div>

        {/* Embed code */}
        {config.id && (
          <div style={{ marginTop: 32, padding: 20, background: "rgba(255,255,255,0.04)", borderRadius: 12, border: "1px solid rgba(255,255,255,0.08)" }}>
            <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: 12 }}>
              <h3 style={{ margin: 0, fontSize: 15, fontWeight: 600 }}>Embed Code</h3>
              <button
                onClick={copyEmbed}
                style={{
                  padding: "6px 14px",
                  background: "rgba(255,255,255,0.1)",
                  color: "white",
                  border: "1px solid rgba(255,255,255,0.15)",
                  borderRadius: 6,
                  fontSize: 12,
                  cursor: "pointer",
                  transition: "background 0.2s",
                }}
              >
                Copy
              </button>
            </div>
            <pre style={{
              margin: 0,
              padding: 14,
              background: "rgba(0,0,0,0.3)",
              borderRadius: 8,
              fontSize: 12,
              lineHeight: 1.5,
              color: "#a78bfa",
              overflowX: "auto",
              wordBreak: "break-all",
              whiteSpace: "pre-wrap",
            }}>
              {embedCode}
            </pre>
          </div>
        )}

        {/* Preview */}
        <div style={{ marginTop: 32 }}>
          <h3 style={{ fontSize: 15, fontWeight: 600, marginBottom: 12 }}>Button Preview</h3>
          <div style={{ position: "relative", background: "rgba(255,255,255,0.03)", borderRadius: 12, border: "1px solid rgba(255,255,255,0.08)", height: 120, overflow: "hidden" }}>
            <div
              style={{
                position: "absolute",
                [config.position === "bottom-left" ? "left" : "right"]: 16,
                bottom: 16,
                width: 52,
                height: 52,
                borderRadius: "50%",
                background: config.primaryColor,
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                boxShadow: `0 4px 16px ${config.primaryColor}44`,
              }}
            >
              <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="white" width={24} height={24}>
                <path d="M6.62 10.79c1.44 2.83 3.76 5.14 6.59 6.59l2.2-2.2c.27-.27.67-.36 1.02-.24 1.12.37 2.33.57 3.57.57.55 0 1 .45 1 1V20c0 .55-.45 1-1 1-9.39 0-17-7.61-17-17 0-.55.45-1 1-1h3.5c.55 0 1 .45 1 1 0 1.25.2 2.45.57 3.57.11.35.03.74-.25 1.02l-2.2 2.2z" />
              </svg>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

export default function DashboardPage() {
  return (
    <Suspense fallback={<div style={{ minHeight: "100vh", background: "#0f0f23" }} />}>
      <DashboardContent />
    </Suspense>
  );
}
