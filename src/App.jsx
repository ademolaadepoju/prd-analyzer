import { useState, useCallback } from "react";
import { SYSTEM_PROMPT } from "./prompt.js";

const ANTHROPIC_API_URL = "https://api.anthropic.com/v1/messages";

// ─── Small reusable components ───────────────────────────────────────────────

const PriorityBadge = ({ priority }) => {
  const colors = {
    high:   { bg: "#FF4D4D22", text: "#FF4D4D", border: "#FF4D4D44" },
    medium: { bg: "#FFB74D22", text: "#FFB74D", border: "#FFB74D44" },
    low:    { bg: "#69F0AE22", text: "#69F0AE", border: "#69F0AE44" },
  };
  const c = colors[priority] || colors.medium;
  return (
    <span style={{
      fontSize: "10px", fontWeight: 700, letterSpacing: "0.08em",
      textTransform: "uppercase", padding: "2px 8px", borderRadius: "4px",
      background: c.bg, color: c.text, border: `1px solid ${c.border}`
    }}>
      {priority}
    </span>
  );
};

const Section = ({ icon, title, accent, children, count }) => (
  <div style={{
    background: "#0D0D0D", border: "1px solid #1E1E1E",
    borderRadius: "16px", overflow: "hidden", marginBottom: "16px"
  }}>
    <div style={{
      padding: "20px 24px 16px", borderBottom: "1px solid #1A1A1A",
      display: "flex", alignItems: "center", gap: "12px"
    }}>
      <div style={{
        width: "36px", height: "36px", borderRadius: "10px",
        background: `${accent}15`, border: `1px solid ${accent}30`,
        display: "flex", alignItems: "center", justifyContent: "center",
        fontSize: "16px", flexShrink: 0
      }}>{icon}</div>
      <div style={{ flex: 1, fontFamily: "'DM Sans', sans-serif", fontWeight: 700, fontSize: "14px", color: "#F0F0F0", letterSpacing: "0.01em" }}>
        {title}
      </div>
      <div style={{
        fontFamily: "'DM Mono', monospace", fontSize: "11px",
        color: accent, background: `${accent}15`, border: `1px solid ${accent}25`,
        borderRadius: "20px", padding: "2px 10px", fontWeight: 600
      }}>
        {count} item{count !== 1 ? "s" : ""}
      </div>
    </div>
    <div style={{ padding: "16px 24px 20px" }}>{children}</div>
  </div>
);

const Card = ({ children, accent = "#2A2A2A" }) => (
  <div style={{
    background: "#141414", border: "1px solid #222", borderRadius: "10px",
    padding: "14px 16px", marginBottom: "10px", borderLeft: `3px solid ${accent}`
  }}>
    {children}
  </div>
);

const Label = ({ children, color = "#888" }) => (
  <div style={{
    fontFamily: "'DM Mono', monospace", fontSize: "10px", fontWeight: 600,
    letterSpacing: "0.1em", textTransform: "uppercase", color, marginBottom: "4px"
  }}>
    {children}
  </div>
);

const Body = ({ children }) => (
  <div style={{ fontFamily: "'DM Sans', sans-serif", fontSize: "14px", color: "#C8C8C8", lineHeight: 1.6 }}>
    {children}
  </div>
);

// ─── Main App ─────────────────────────────────────────────────────────────────

export default function App() {
  const [apiKey, setApiKey]     = useState("");
  const [showKey, setShowKey]   = useState(false);
  const [file, setFile]         = useState(null);
  const [loading, setLoading]   = useState(false);
  const [result, setResult]     = useState(null);
  const [error, setError]       = useState(null);
  const [dragging, setDragging] = useState(false);
  const [stage, setStage]       = useState("");

  // ── Document text extraction ──────────────────────────────────────────────
  const extractText = async (file) => {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      const isPDF = file.type === "application/pdf" || file.name.endsWith(".pdf");

      if (isPDF) {
        reader.onload = (e) => {
          const base64 = e.target.result.split(",")[1];
          resolve({ type: "pdf", base64, mediaType: "application/pdf" });
        };
        reader.readAsDataURL(file);
      } else {
        reader.onload = async (e) => {
          try {
            const { default: mammoth } = await import("mammoth");
            const result = await mammoth.extractRawText({ arrayBuffer: e.target.result });
            resolve({ type: "text", text: result.value });
          } catch {
            reject(new Error("Could not read this file. Please try a PDF or .docx file."));
          }
        };
        reader.readAsArrayBuffer(file);
      }
    });
  };

  // ── Main analysis function ────────────────────────────────────────────────
  const analyze = async () => {
    if (!file || !apiKey.trim()) return;
    setLoading(true);
    setError(null);
    setResult(null);

    try {
      setStage("Reading document...");
      const extracted = await extractText(file);

      setStage("Analyzing with Claude...");
      const messageContent = extracted.type === "pdf"
        ? [
            { type: "document", source: { type: "base64", media_type: extracted.mediaType, data: extracted.base64 } },
            { type: "text", text: "Analyze this PM brief and return the JSON content implications as instructed." }
          ]
        : `Analyze this PM brief and return the JSON content implications as instructed.\n\n---\n\n${extracted.text}`;

      const response = await fetch(ANTHROPIC_API_URL, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-api-key": apiKey.trim(),
          "anthropic-version": "2023-06-01",
          "anthropic-dangerous-direct-browser-access": "true",
        },
        body: JSON.stringify({
          model: "claude-sonnet-4-20250514",
          max_tokens: 4000,
          system: SYSTEM_PROMPT,
          messages: [{ role: "user", content: messageContent }]
        })
      });

      setStage("Parsing results...");
      const data = await response.json();
      if (!response.ok) throw new Error(data.error?.message || "API error — check your API key.");

      const text  = data.content?.find(b => b.type === "text")?.text || "";
      const clean = text.replace(/```json|```/g, "").trim();
      setResult(JSON.parse(clean));

    } catch (err) {
      setError(err.message || "Something went wrong. Please try again.");
    } finally {
      setLoading(false);
      setStage("");
    }
  };

  // ── Drag and drop ─────────────────────────────────────────────────────────
  const onDrop = useCallback((e) => {
    e.preventDefault();
    setDragging(false);
    const f = e.dataTransfer.files[0];
    if (f) { setFile(f); setResult(null); setError(null); }
  }, []);

  const onFileChange = (e) => {
    const f = e.target.files[0];
    if (f) { setFile(f); setResult(null); setError(null); }
  };

  const totalIssues = result
    ? (result.conflictFlags?.length || 0) + (result.contentRisks?.length || 0) + (result.mentalModelGaps?.length || 0)
    : 0;

  const canAnalyze = file && apiKey.trim() && !loading;

  // ── Render ────────────────────────────────────────────────────────────────
  return (
    <div style={{
      minHeight: "100vh", background: "#080808",
      backgroundImage: "radial-gradient(ellipse 80% 50% at 50% -20%, #1A1A2E 0%, transparent 60%)"
    }}>

      {/* ── Header + inputs ───────────────────────────────────────────────── */}
      <div style={{ padding: "40px 40px 0", maxWidth: "820px", margin: "0 auto" }}>

        {/* Title */}
        <div style={{ display: "flex", alignItems: "flex-start", gap: "16px", marginBottom: "8px" }}>
          <div style={{
            width: "44px", height: "44px", borderRadius: "12px", flexShrink: 0,
            background: "linear-gradient(135deg, #6C63FF, #4ECDC4)",
            display: "flex", alignItems: "center", justifyContent: "center",
            fontSize: "20px", boxShadow: "0 0 24px #6C63FF40"
          }}>⟶</div>
          <div>
            <h1 style={{ margin: 0, fontSize: "22px", fontWeight: 700, color: "#F0F0F0", letterSpacing: "-0.02em" }}>
              PM Brief Translator
            </h1>
            <p style={{ margin: "4px 0 0", fontSize: "14px", color: "#666", lineHeight: 1.5 }}>
              Upload a product brief. Get every content implication before you write a single word.
            </p>
          </div>
        </div>

        <div style={{ height: "1px", background: "linear-gradient(90deg, #6C63FF30, transparent)", margin: "24px 0" }} />

        {/* API Key input */}
        <div style={{ marginBottom: "16px" }}>
          <label style={{
            display: "block", fontFamily: "'DM Mono', monospace", fontSize: "11px",
            fontWeight: 600, letterSpacing: "0.08em", textTransform: "uppercase",
            color: "#555", marginBottom: "8px"
          }}>
            Anthropic API Key
          </label>
          <div style={{ position: "relative" }}>
            <input
              type={showKey ? "text" : "password"}
              value={apiKey}
              onChange={(e) => setApiKey(e.target.value)}
              placeholder="sk-ant-..."
              style={{
                width: "100%", padding: "12px 44px 12px 16px",
                background: "#0D0D0D", border: "1px solid #2A2A2A",
                borderRadius: "10px", color: "#F0F0F0",
                fontFamily: "'DM Mono', monospace", fontSize: "13px",
                outline: "none", boxSizing: "border-box"
              }}
            />
            <button
              onClick={() => setShowKey(s => !s)}
              style={{
                position: "absolute", right: "12px", top: "50%", transform: "translateY(-50%)",
                background: "none", border: "none", color: "#555", cursor: "pointer", fontSize: "14px"
              }}
            >
              {showKey ? "🙈" : "👁"}
            </button>
          </div>
          <p style={{ margin: "6px 0 0", fontSize: "12px", color: "#444", lineHeight: 1.5 }}>
            Your key stays in your browser — it's never stored or sent anywhere except directly to Anthropic.{" "}
            <a href="https://console.anthropic.com/settings/keys" target="_blank" rel="noreferrer"
              style={{ color: "#6C63FF", textDecoration: "none" }}>
              Get a key →
            </a>
          </p>
        </div>

        {/* Upload zone */}
        <div
          onDragOver={(e) => { e.preventDefault(); setDragging(true); }}
          onDragLeave={() => setDragging(false)}
          onDrop={onDrop}
          onClick={() => document.getElementById("fileInput").click()}
          style={{
            border: `2px dashed ${dragging ? "#6C63FF" : file ? "#4ECDC4" : "#2A2A2A"}`,
            borderRadius: "16px", padding: "36px 24px", textAlign: "center",
            cursor: "pointer",
            background: dragging ? "#6C63FF08" : file ? "#4ECDC408" : "#0D0D0D",
            transition: "all 0.2s ease", marginBottom: "16px"
          }}
        >
          <input id="fileInput" type="file" accept=".pdf,.doc,.docx" onChange={onFileChange} style={{ display: "none" }} />
          <div style={{ fontSize: "28px", marginBottom: "10px" }}>{file ? "📄" : "⬆"}</div>
          {file ? (
            <>
              <div style={{ fontWeight: 600, color: "#4ECDC4", fontSize: "15px" }}>{file.name}</div>
              <div style={{ color: "#555", fontSize: "13px", marginTop: "4px" }}>
                {(file.size / 1024).toFixed(1)} KB · Click to replace
              </div>
            </>
          ) : (
            <>
              <div style={{ fontWeight: 600, color: "#888", fontSize: "15px" }}>Drop your PM brief here</div>
              <div style={{ color: "#444", fontSize: "13px", marginTop: "4px" }}>PDF or Word document · Click to browse</div>
            </>
          )}
        </div>

        {/* Analyze button */}
        <button
          onClick={analyze}
          disabled={!canAnalyze}
          style={{
            width: "100%", padding: "16px", borderRadius: "12px", border: "none",
            background: canAnalyze ? "linear-gradient(135deg, #6C63FF, #4ECDC4)" : "#1A1A1A",
            color: canAnalyze ? "#fff" : "#444",
            fontWeight: 700, fontSize: "15px", letterSpacing: "0.01em",
            cursor: canAnalyze ? "pointer" : "not-allowed",
            transition: "all 0.2s ease",
            boxShadow: canAnalyze ? "0 4px 24px #6C63FF40" : "none"
          }}
        >
          {loading ? stage : "Analyze Brief →"}
        </button>

        {/* Error */}
        {error && (
          <div style={{
            marginTop: "16px", padding: "14px 18px", borderRadius: "10px",
            background: "#FF4D4D10", border: "1px solid #FF4D4D30",
            color: "#FF4D4D", fontSize: "14px"
          }}>
            ⚠ {error}
          </div>
        )}
      </div>

      {/* ── Results ───────────────────────────────────────────────────────── */}
      {result && (
        <div style={{ padding: "32px 40px 60px", maxWidth: "820px", margin: "0 auto" }}>

          {/* Summary bar */}
          <div style={{
            background: "#0D0D0D", border: "1px solid #1E1E1E",
            borderRadius: "16px", padding: "20px 24px", marginBottom: "24px",
            display: "flex", gap: "24px", alignItems: "center", flexWrap: "wrap"
          }}>
            <div style={{ flex: 1 }}>
              <Label color="#6C63FF">Feature Summary</Label>
              <Body>{result.featureSummary}</Body>
            </div>
            <div style={{ display: "flex", gap: "16px", flexShrink: 0, flexWrap: "wrap" }}>
              {[
                { label: "Strings needed", val: result.stringInventory?.length || 0,  color: "#6C63FF" },
                { label: "Conflicts",      val: result.conflictFlags?.length || 0,    color: "#FFB74D" },
                { label: "Risks",          val: totalIssues,                          color: "#FF4D4D" },
              ].map(({ label, val, color }) => (
                <div key={label} style={{ textAlign: "center" }}>
                  <div style={{ fontFamily: "'DM Mono', monospace", fontSize: "24px", fontWeight: 700, color, lineHeight: 1 }}>{val}</div>
                  <div style={{ fontSize: "11px", color: "#555", marginTop: "4px", whiteSpace: "nowrap" }}>{label}</div>
                </div>
              ))}
            </div>
          </div>

          {/* String Inventory */}
          {result.stringInventory?.length > 0 && (
            <Section icon="✍" title="New String Inventory" accent="#6C63FF" count={result.stringInventory.length}>
              {result.stringInventory.map((item, i) => (
                <Card key={i} accent="#6C63FF40">
                  <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", gap: "12px", marginBottom: "6px" }}>
                    <Label color="#6C63FF">{item.surface}</Label>
                    <PriorityBadge priority={item.priority} />
                  </div>
                  <Body>{item.description}</Body>
                </Card>
              ))}
            </Section>
          )}

          {/* Conflict Flags */}
          {result.conflictFlags?.length > 0 && (
            <Section icon="⚡" title="Existing String Conflicts" accent="#FFB74D" count={result.conflictFlags.length}>
              {result.conflictFlags.map((item, i) => (
                <Card key={i} accent="#FFB74D40">
                  <Label color="#FFB74D">{item.existingString}</Label>
                  <Body>{item.issue}</Body>
                </Card>
              ))}
            </Section>
          )}

          {/* Mental Model Gaps */}
          {result.mentalModelGaps?.length > 0 && (
            <Section icon="🧠" title="User Mental Model Gaps" accent="#4ECDC4" count={result.mentalModelGaps.length}>
              {result.mentalModelGaps.map((item, i) => (
                <Card key={i} accent="#4ECDC440">
                  <Label color="#4ECDC4">Assumption</Label>
                  <Body>{item.assumption}</Body>
                  <div style={{ marginTop: "10px" }}>
                    <Label color="#FF6B9D">If wrong</Label>
                    <Body>{item.risk}</Body>
                  </div>
                </Card>
              ))}
            </Section>
          )}

          {/* Content Risks */}
          {result.contentRisks?.length > 0 && (
            <Section icon="🚨" title="Content Risk Flags" accent="#FF4D4D" count={result.contentRisks.length}>
              {result.contentRisks.map((item, i) => (
                <Card key={i} accent="#FF4D4D40">
                  <Label color="#FF4D4D">{item.area}</Label>
                  <Body>{item.detail}</Body>
                </Card>
              ))}
            </Section>
          )}

          {/* Questions for PM */}
          {result.questionsForPM?.length > 0 && (
            <Section icon="❓" title="Questions to Ask the PM" accent="#A78BFA" count={result.questionsForPM.length}>
              {result.questionsForPM.map((item, i) => (
                <Card key={i} accent="#A78BFA40">
                  <Body><strong style={{ color: "#D4BFFF" }}>Q: </strong>{item.question}</Body>
                  <div style={{ marginTop: "10px" }}>
                    <Label color="#A78BFA">Why it matters for copy</Label>
                    <Body>{item.why}</Body>
                  </div>
                </Card>
              ))}
            </Section>
          )}

          <div style={{
            textAlign: "center", marginTop: "32px",
            fontFamily: "'DM Mono', monospace", fontSize: "11px",
            color: "#333", letterSpacing: "0.05em"
          }}>
            POWERED BY CLAUDE · PM BRIEF TRANSLATOR
          </div>
        </div>
      )}
    </div>
  );
}
