const { useState, useEffect, useRef, useCallback, useMemo } = React;
const API = window.location.origin;

const AGENT_DOMAINS = {
  fire: { id: "fire", name: "EXAP Fire Assessment", color: "#009DDC", type: "assessment", greeting: "I'll evaluate whether your proposed modification complies with EXAP extended application rules.", examples: ["Assess a Halspan FD30 door height increase", "Can I increase an FD60 door to 2200mm?", "What is the max width for FD30?"] },
};

const VERDICT_MAP = {
  POSSIBLE: { bg: "from-emerald-500/20 to-emerald-600/10", border: "border-emerald-500/40", text: "text-emerald-300", label: "Possible", dot: "bg-emerald-400" },
  NOT_POSSIBLE: { bg: "from-red-500/20 to-red-600/10", border: "border-red-500/40", text: "text-red-300", label: "Not Possible", dot: "bg-red-400" },
  CONDITIONAL: { bg: "from-amber-500/20 to-amber-600/10", border: "border-amber-500/40", text: "text-amber-300", label: "Conditional", dot: "bg-amber-400" },
  INSUFFICIENT_EVIDENCE: { bg: "from-slate-500/20 to-slate-600/10", border: "border-slate-500/40", text: "text-slate-300", label: "Insufficient Evidence", dot: "bg-slate-400" },
  NEEDS_LAB_ASSESSMENT: { bg: "from-purple-500/20 to-purple-600/10", border: "border-purple-500/40", text: "text-purple-300", label: "Needs Lab", dot: "bg-purple-400" },
};
function getV(v) { return VERDICT_MAP[v] || VERDICT_MAP.INSUFFICIENT_EVIDENCE; }

async function post(path, body) { const r = await fetch(`${API}${path}`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) }); if (!r.ok) throw new Error(r.status); return r.json(); }
async function get(path) { const r = await fetch(`${API}${path}`); if (!r.ok) throw new Error(r.status); return r.json(); }

function md(text) {
  if (!text) return "";
  return text.replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;")
    .replace(/\*\*(.*?)\*\*/g,"<strong class='text-white'>$1</strong>")
    .replace(/\*(.*?)\*/g,"<em>$1</em>")
    .replace(/`(.*?)`/g,"<code class='bg-white/10 px-1 rounded text-element-cyan text-[11px]'>$1</code>")
    .replace(/^### (.*$)/gm,"<h3 class='text-sm font-bold text-white mt-2 mb-1'>$1</h3>")
    .replace(/^## (.*$)/gm,"<h2 class='text-base font-bold text-white mt-3 mb-1'>$1</h2>")
    .replace(/^- (.*$)/gm,"<li class='ml-3 text-white/80 list-disc'>$1</li>")
    .replace(/\n/g,"<br/>");
}

function VerdictBadge({ verdict, size = "sm" }) {
  const s = getV(verdict);
  const cls = size === "lg" ? "px-3 py-1.5 text-xs" : "px-2 py-0.5 text-[10px]";
  return <span className={`inline-flex items-center gap-1.5 rounded-full font-bold bg-gradient-to-r ${s.bg} border ${s.border} ${s.text} ${cls}`}><span className={`w-1.5 h-1.5 rounded-full ${s.dot}`} />{s.label}</span>;
}

function ChatBubble({ message, index, agentDomain }) {
  const isUser = message.role === "user";
  const agent = agentDomain ? AGENT_DOMAINS[agentDomain] : null;
  const agentColor = agent?.color || "#00d4ff";
  return (
    <div className={`flex ${isUser ? "justify-end" : "justify-start"} mb-4 ${isUser ? "slide-right" : "slide-left"}`} style={{ animationDelay: `${Math.min(index * 50, 200)}ms` }}>
      {!isUser && (
        <div className="flex-shrink-0 w-7 h-7 rounded-md flex items-center justify-center mr-2.5" style={{ background: `${agentColor}12`, border: `1px solid ${agentColor}25` }}>
          <svg className="w-3.5 h-3.5" fill="none" stroke={agentColor} strokeWidth={1.5} viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" d="M9.75 3.104v5.714a2.25 2.25 0 01-.659 1.591L5 14.5M9.75 3.104c-.251.023-.501.05-.75.082m.75-.082a24.301 24.301 0 014.5 0m0 0v5.714c0 .597.237 1.17.659 1.591L19.8 14.5M14.25 3.104c.251.023.501.05.75.082M19.8 14.5l-2.091 2.227c-.424.451-.949.768-1.53.947M5 14.5l2.091 2.227c.424.451.949.768 1.53.947m4.758 0a8.26 8.26 0 01-4.758 0m4.758 0a3 3 0 01-4.758 0" /></svg>
        </div>
      )}
      <div className={`max-w-[75%] rounded-2xl px-4 py-3 ${isUser ? "bg-gradient-to-br from-element-blue to-element-blue-dark text-white shadow-glow rounded-br-sm" : "glass-strong text-white/90 rounded-bl-sm"}`}>
        <div className="text-sm leading-relaxed" dangerouslySetInnerHTML={{ __html: md(message.content) }} />
      </div>
    </div>
  );
}

function TreeNodeUI({ treeSession, onOptionSelect, onValueSubmit, agentDomain }) {
  const [valueInput, setValueInput] = useState("");
  const [validationError, setValidationError] = useState(null);
  const node = treeSession?.current_node;
  if (!node) return null;
  const agent = AGENT_DOMAINS[agentDomain] || AGENT_DOMAINS.fire;
  const agentColor = agent.color;
  useEffect(() => { setValueInput(""); setValidationError(treeSession?.validation_error || null); }, [node?.node_id, treeSession?.validation_error]);
  const handleValueSubmit = (e) => { e.preventDefault(); if (!valueInput.trim()) return; onValueSubmit(valueInput.trim()); setValueInput(""); };
  const progress = treeSession?.progress;
  const stepNum = progress?.current_step || 0;
  const totalSteps = progress?.total_steps_estimate || 0;
  const targetLabel = node.value_config?.target === "proposed" ? "PROPOSED" : "INPUT";
  return (
    <div className="flex items-start mb-4 fade-up">
      <div className="flex-shrink-0 w-7 h-7 rounded-md flex items-center justify-center mr-2.5" style={{ background: `${agentColor}12`, border: `1px solid ${agentColor}25` }}>
        <svg className="w-3.5 h-3.5" fill="none" stroke={agentColor} strokeWidth={1.5} viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" d="M3.75 12h16.5m-16.5 3.75h16.5M3.75 19.5h16.5M5.625 4.5h12.75a1.875 1.875 0 010 3.75H5.625a1.875 1.875 0 010-3.75z" /></svg>
      </div>
      <div className="glass-card rounded-2xl p-5 max-w-lg w-full" style={{ borderColor: `${agentColor}15` }}>
        <div className="flex items-center justify-between mb-3">
          <div className="flex items-center gap-2">
            <span className="text-[10px] font-semibold uppercase tracking-wider text-white/50">
              {node.node_type === "root" ? "Select Category" : node.node_type === "option_select" ? "Decision Point" : `Enter ${targetLabel}`}
            </span>
          </div>
          {totalSteps > 0 && <span className="text-[9px] text-white/25 font-mono">{stepNum}/{totalSteps}</span>}
        </div>
        <p className="text-[13px] text-white/90 font-medium mb-4 leading-relaxed">{node.bot_prompt}</p>
        {validationError && (
          <div className="mb-3 px-3 py-2 rounded-lg bg-red-500/10 border border-red-500/20 text-xs text-red-300 flex items-center gap-2">
            <svg className="w-3.5 h-3.5 flex-shrink-0" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" d="M12 9v3.75m9-.75a9 9 0 11-18 0 9 9 0 0118 0zm-9 3.75h.008v.008H12v-.008z" /></svg>
            {validationError}
          </div>
        )}
        {(node.node_type === "option_select" || node.node_type === "root") && node.options && (
          <div className="grid gap-2" style={{ gridTemplateColumns: node.options.length > 4 ? "repeat(2, 1fr)" : "1fr" }}>
            {node.options.map((opt, i) => (
              <button key={i} onClick={() => onOptionSelect(opt)}
                className="px-4 py-2.5 rounded-xl text-xs font-medium glass border border-white/8 text-white/80 hover:text-white hover:border-white/20 transition-all duration-200 text-left group"
                onMouseEnter={(e) => { e.currentTarget.style.borderColor = `${agentColor}40`; e.currentTarget.style.background = `${agentColor}08`; }}
                onMouseLeave={(e) => { e.currentTarget.style.borderColor = 'rgba(255,255,255,0.08)'; e.currentTarget.style.background = ''; }}>
                <span className="flex items-center gap-2.5"><span className="w-5 h-5 rounded flex items-center justify-center text-[9px] font-bold text-white/50 border border-white/10 group-hover:border-white/20">{i + 1}</span>{opt}</span>
              </button>
            ))}
          </div>
        )}
        {node.node_type === "value_entry" && (
          <form onSubmit={handleValueSubmit} className="space-y-3">
            <div className="relative">
              <label className="block text-[10px] text-white/40 font-medium mb-1.5 uppercase tracking-wider">{node.value_config?.label || "Value"}{node.value_config?.unit ? ` (${node.value_config.unit})` : ""}</label>
              <input type="text" value={valueInput} onChange={(e) => setValueInput(e.target.value)} placeholder={node.value_config?.placeholder || `Enter ${node.value_config?.label || "value"}...`} className="w-full glass-input rounded-xl px-4 py-3 text-sm text-white placeholder-white/30" autoFocus />
              {node.value_config?.unit && <span className="absolute right-3 bottom-3 text-[10px] text-white/30 font-medium">{node.value_config.unit}</span>}
            </div>
            <div className="flex items-center justify-between">
              <span className="text-[10px] text-white/30">{node.value_config?.min && node.value_config?.max ? `Range: ${node.value_config.min}\u2013${node.value_config.max} ${node.value_config.unit || ""}` : ""}</span>
              <button type="submit" disabled={!valueInput.trim()} className="px-4 py-2 rounded-lg text-xs font-semibold text-white disabled:opacity-30 transition-all flex items-center gap-1.5" style={{ background: `linear-gradient(135deg, ${agentColor}, ${agentColor}80)` }}>Confirm <svg className="w-3 h-3" fill="none" stroke="currentColor" strokeWidth={2.5} viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" d="M13 7l5 5m0 0l-5 5m5-5H6" /></svg></button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}

function TreeProgress({ treeSession, agentDomain }) {
  if (!treeSession?.progress) return null;
  const { visited, upcoming, current_step, total_steps_estimate } = treeSession.progress;
  const pct = total_steps_estimate > 0 ? Math.round((current_step / total_steps_estimate) * 100) : 0;
  const collected = treeSession?.collected_values;
  const agent = AGENT_DOMAINS[agentDomain] || AGENT_DOMAINS.fire;
  const agentColor = agent.color;
  return (
    <div className="space-y-3">
      <div className="glass-card rounded-xl p-4 fade-up">
        <div className="flex items-center justify-between mb-3"><h4 className="text-[10px] font-semibold uppercase tracking-wider text-white/60">Progress</h4><span className="text-[10px] text-white/40 font-mono">{pct}%</span></div>
        <div className="w-full h-1 rounded-full bg-white/5 mb-3 overflow-hidden"><div className="h-full rounded-full transition-all duration-500" style={{ width: `${pct}%`, background: agentColor }} /></div>
        <div className="space-y-1.5 max-h-36 overflow-y-auto">
          {visited.map((node, i) => (<div key={i} className="flex items-center gap-2 text-[10px]"><div className="w-3.5 h-3.5 rounded-full bg-emerald-500/20 border border-emerald-500/30 flex items-center justify-center flex-shrink-0"><svg className="w-2 h-2 text-emerald-400" fill="none" stroke="currentColor" strokeWidth={3} viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" /></svg></div><span className="text-white/50 truncate">{node.bot_prompt}</span></div>))}
          {upcoming.map((node, i) => (<div key={`u-${i}`} className="flex items-center gap-2 text-[10px] opacity-40"><div className="w-3.5 h-3.5 rounded-full border border-white/10 flex-shrink-0" /><span className="text-white/30 truncate">{node.bot_prompt}</span></div>))}
        </div>
      </div>
      {collected && (collected.baseline && Object.keys(collected.baseline).length > 0) && (
        <div className="glass-card rounded-xl p-4 fade-up" style={{ animationDelay: "100ms" }}>
          <h4 className="text-[10px] font-semibold uppercase tracking-wider text-white/60 mb-2.5">Collected Data</h4>
          <div className="space-y-1">
            {Object.entries(collected.baseline).map(([k, v]) => { if (v === null || v === undefined) return null; const label = k.replace(/_mm$/, "").replace(/_/g, " "); const display = typeof v === "object" ? JSON.stringify(v) : String(v) + (k.endsWith("_mm") ? " mm" : ""); return (<div key={k} className="flex items-center justify-between text-[10px]"><span className="text-white/40 capitalize">{label}</span><span className="text-white/70 font-mono">{display}</span></div>); })}
          </div>
        </div>
      )}
    </div>
  );
}

function TypingIndicator({ agentDomain }) {
  const agent = AGENT_DOMAINS[agentDomain] || AGENT_DOMAINS.fire;
  return (
    <div className="flex items-start mb-4 slide-left">
      <div className="flex-shrink-0 w-7 h-7 rounded-md flex items-center justify-center mr-2.5" style={{ background: `${agent.color}12`, border: `1px solid ${agent.color}25` }}>
        <svg className="w-3.5 h-3.5" fill="none" stroke={agent.color} strokeWidth={1.5} viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" d="M9.75 3.104v5.714a2.25 2.25 0 01-.659 1.591L5 14.5M9.75 3.104c-.251.023-.501.05-.75.082m.75-.082a24.301 24.301 0 014.5 0m0 0v5.714c0 .597.237 1.17.659 1.591L19.8 14.5M14.25 3.104c.251.023.501.05.75.082M19.8 14.5l-2.091 2.227c-.424.451-.949.768-1.53.947M5 14.5l2.091 2.227c.424.451.949.768 1.53.947m4.758 0a8.26 8.26 0 01-4.758 0m4.758 0a3 3 0 01-4.758 0" /></svg>
      </div>
      <div className="glass rounded-xl px-4 py-3 flex items-center gap-1.5">
        <div className="w-1.5 h-1.5 rounded-full typing-dot" style={{ background: agent.color }} />
        <div className="w-1.5 h-1.5 rounded-full typing-dot" style={{ background: agent.color }} />
        <div className="w-1.5 h-1.5 rounded-full typing-dot" style={{ background: agent.color }} />
      </div>
    </div>
  );
}

function QuickSuggestions({ onSend }) {
  const suggestions = [
    { text: "I have a Halspan FD30 door to assess", color: "#009DDC" },
    { text: "Can I increase an FD60 door to 2200mm?", color: "#009DDC" },
    { text: "What is the max height increase for FD30?", color: "#009DDC" },
    { text: "Assess a door width change from 926mm to 1000mm", color: "#009DDC" },
  ];
  return (
    <div className="ml-9 mb-4 fade-up">
      <p className="text-[10px] text-white/30 uppercase tracking-wider font-medium mb-2">Quick start</p>
      <div className="flex flex-wrap gap-2">
        {suggestions.map((s, i) => (<button key={i} onClick={() => onSend(s.text)} className="px-3 py-2 rounded-lg glass border border-white/6 text-[11px] text-white/60 hover:text-white hover:border-white/20 transition-all duration-200" style={{ animationDelay: `${i * 40}ms` }}>{s.text}</button>))}
      </div>
    </div>
  );
}

function App() {
  const [sessionId, setSessionId] = useState(null);
  const [messages, setMessages] = useState([]);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const [assessment, setAssessment] = useState(null);
  const [treeSession, setTreeSession] = useState(null);
  const [activeDomain, setActiveDomain] = useState(null);
  const [showSuggestions, setShowSuggestions] = useState(true);
  const [sideTab, setSideTab] = useState("session");
  const endRef = useRef(null);

  useEffect(() => { startSession(); }, []);
  useEffect(() => { endRef.current?.scrollIntoView({ behavior: "smooth" }); }, [messages, treeSession]);

  const startSession = async () => {
    setAssessment(null); setMessages([]); setTreeSession(null); setActiveDomain(null); setShowSuggestions(true);
    try { const d = await post("/api/chat/start", {}); setSessionId(d.session_id); setMessages([{ role: "assistant", content: "Welcome to **Element's EXAP Assessment Engine**.\n\nI can evaluate whether a proposed modification to a fire-rated product is compliant under **Extended Application (EXAP)** rules \u2014 BS EN 15269, EN 1634, and related standards.\n\n**What I can do:**\n- Assess proposed door modifications against EXAP rules\n- Evaluate dimensional changes (height, width, thickness)\n- Check hardware, glazing, and seal modifications\n- Generate formal EXAP compliance reports\n\nDescribe your modification and I'll guide you through the assessment." }]); }
    catch(e) { setMessages([{ role: "assistant", content: "Welcome to Element's EXAP Assessment Engine. Describe your fire door modification and I'll evaluate it against EXAP rules." }]); }
  };

  const autoDetectAndStart = async (msg) => {
    try {
      setMessages(p => [...p, { role: "assistant", content: "_Analyzing intent..._", isProcessing: true }]);
      const detection = await post("/api/tree/detect-domain", { text: msg });
      const domain = detection.domain || "fire";
      setActiveDomain(domain);
      const treeResult = await post(`/api/tree/start?domain=${domain}`, {});
      setTreeSession(treeResult);
      const intro = "Understood. Starting **EXAP Fire Assessment**.\n\nI'll evaluate whether your proposed modification complies with EXAP extended application rules (BS EN 15269 / EN 1634).\n\nLet's begin \u2014 I'll collect the necessary information step by step.";
      setMessages(p => [...p.filter(m => !m.isProcessing), { role: "assistant", content: intro }]);
    } catch(e) {
      setMessages(p => p.filter(m => !m.isProcessing));
      const d = await post("/api/chat/message", { session_id: sessionId, message: msg });
      if (d.session_id) setSessionId(d.session_id);
      setMessages(p => [...p, { role: "assistant", content: d.response || "I'm ready to help. Could you provide more details?" }]);
      if (d.active_domain) setActiveDomain(d.active_domain);
      if (d.tree_session) setTreeSession(d.tree_session);
    }
  };

  const handleTreeOption = async (option) => {
    if (!treeSession?.session_id) return;
    setMessages(p => [...p, { role: "user", content: option }]);
    setLoading(true);
    try {
      const d = await post(`/api/tree/respond/${treeSession.session_id}`, { user_input: option });
      if (d.validation_error) { setTreeSession(d); setMessages(p => [...p, { role: "assistant", content: `${d.validation_error}\n\nPlease correct and try again.` }]); setLoading(false); return; }
      setTreeSession(d);
      if (d.is_complete && d.action_result) {
        const ar = d.action_result;
        if (ar.action === "assessment_complete") {
          setAssessment({ baseline: d.collected_values?.baseline, proposed: d.collected_values?.proposed, verdicts: ar.verdicts, overall_verdict: ar.overall_verdict, comparison: ar.comparison, explanation: ar.explanation, business_impact: ar.business_impact, recommendations: ar.recommendations });
          const verdictInfo = getV(ar.overall_verdict);
          let resultMsg = `## Assessment Complete\n\n**Overall Verdict: ${verdictInfo.label}**\n\n`;
          if (ar.explanation) resultMsg += `${ar.explanation}\n\n`;
          if (ar.verdicts?.length > 0) {
            resultMsg += `### Rule Verdicts\n`;
            ar.verdicts.forEach(v => { resultMsg += `- **${v.parameter}**: ${v.verdict} \u2014 ${v.explanation || ''} ${v.rule_refs?.length ? '(' + v.rule_refs.join(', ') + ')' : ''}\n`; });
            resultMsg += `\n`;
          }
          if (ar.business_impact) resultMsg += `### Business Impact\n${ar.business_impact}\n\n`;
          if (ar.recommendations?.length > 0) { resultMsg += `### Recommendations\n`; ar.recommendations.forEach(r => { resultMsg += `- ${r}\n`; }); resultMsg += `\n`; }
          resultMsg += `Type **'generate report'** to create a formal PDF report.`;
          setMessages(p => [...p, { role: "assistant", content: resultMsg }]);
        } else if (ar.summary) { setMessages(p => [...p, { role: "assistant", content: ar.summary }]); }
        else if (ar.error) { setMessages(p => [...p, { role: "assistant", content: ar.error }]); }
        else { const ref = `EXAP-${Date.now().toString(36).toUpperCase()}`; setMessages(p => [...p, { role: "assistant", content: `**Submission recorded** (Ref: ${ref}).\n\nIs there anything else I can help with?` }]); }
      } else if (d.current_node) { setMessages(p => [...p, { role: "assistant", content: `Noted: **${option}**` }]); }
    } catch(e) { setMessages(p => [...p, { role: "assistant", content: "An error occurred. Please try again." }]); }
    setLoading(false);
  };

  const handleTreeValue = async (value) => { await handleTreeOption(value); };

  const send = async (override) => {
    const msg = (override || input).trim();
    if (!msg || loading) return;
    setInput(""); setShowSuggestions(false);

    if (treeSession && !treeSession.is_complete) {
      const isQuestion = /\?$|^(what|how|why|when|where|which|can|do|does|is|are|show|tell|list|state|explain|give|get|search|find)/i.test(msg.trim());
      if (!isQuestion) { await handleTreeOption(msg); return; }
    }

    setMessages(p => [...p, { role: "user", content: msg }]);
    setLoading(true);

    const isReportRequest = /\b(generate|create|download|get)\b.*\b(report|pdf)\b/i.test(msg);
    if (isReportRequest && (assessment?.verdicts?.length > 0 || assessment?.overall_verdict)) {
      try {
        setMessages(p => [...p, { role: "assistant", content: "Generating EXAP assessment report..." }]);
        const reportSessionId = treeSession?.session_id || sessionId;
        const d = await post("/api/report", { session_id: reportSessionId, include_pdf: true });
        if (d.report?.report_id) {
          setMessages(p => [...p.slice(0, -1), { role: "assistant", content: `**Report generated successfully.**\n\nYour EXAP assessment report is ready. [Download PDF](${API}/api/report/${d.report.report_id}/download)` }]);
        } else {
          setMessages(p => [...p.slice(0, -1), { role: "assistant", content: "Report generated. Check the side panel for download." }]);
        }
      } catch(e) { setMessages(p => [...p, { role: "assistant", content: "Failed to generate report. Please try again." }]); }
      setLoading(false);
      return;
    }

    if (!activeDomain) { await autoDetectAndStart(msg); setLoading(false); return; }

    try {
      setMessages(p => [...p, { role: "assistant", content: "_Searching..._", isProcessing: true }]);
      const d = await post("/api/chat/message", { session_id: sessionId, message: msg, domain: activeDomain });
      if (d.session_id) setSessionId(d.session_id);
      const response = d.response || "I wasn't able to find a specific answer. Could you rephrase your question?";
      setMessages(p => [...p.filter(m => !m.isProcessing), { role: "assistant", content: response }]);
      if (d.active_domain && d.active_domain !== activeDomain) setActiveDomain(d.active_domain);
      if (d.tree_session) setTreeSession(d.tree_session);
      if (d.assessment_snapshot) setAssessment(d.assessment_snapshot);
    } catch(e) { setMessages(p => [...p.filter(m => !m.isProcessing), { role: "assistant", content: "An error occurred. Please try again." }]); }
    setLoading(false);
  };

  const hasVerdicts = assessment?.verdicts?.length > 0;
  const currentAgent = activeDomain ? AGENT_DOMAINS[activeDomain] : null;

  return (
    <div className="h-screen flex flex-col">
      <nav className="h-14 bg-black/60 backdrop-blur-xl border-b border-white/8 flex items-center justify-between px-6 flex-shrink-0 relative z-20">
        <div className="flex items-center gap-3">
          <img src="/images/element-logo.png" alt="Element" className="h-8 object-contain" onError={(e) => { e.target.style.display = 'none'; }} />
          <div className="flex flex-col">
            <span className="text-sm font-bold text-white tracking-wide leading-tight">EXAP Assessment</span>
            <span className="text-[9px] text-white/30 font-medium">Extended Application Engine</span>
          </div>
        </div>
        <div className="flex items-center gap-3">
          <span className="text-[9px] text-white/25">Powered by</span>
          <img src="/images/databricks-logo.png" alt="" className="h-5 object-contain opacity-40" onError={(e) => { e.target.style.display = 'none'; }} />
        </div>
      </nav>

      <div className="flex-1 flex overflow-hidden relative">
        <div className="fixed inset-0 z-0 pointer-events-none" style={{ backgroundImage: "url(/images/element-building.jpg)", backgroundSize: "cover", backgroundPosition: "center 30%" }} />
        <div className="fixed inset-0 z-[1] pointer-events-none" style={{ background: "linear-gradient(180deg, rgba(5,8,18,0.80) 0%, rgba(5,8,18,0.60) 20%, rgba(8,12,24,0.55) 40%, rgba(8,12,24,0.70) 70%, rgba(5,8,18,0.92) 100%)" }} />

        <main className="relative z-10 flex-1 flex flex-col">
          <header className="h-10 flex items-center justify-between px-6 bg-black/30 backdrop-blur-md border-b border-white/5 flex-shrink-0">
            <div className="flex items-center gap-2.5">
              {currentAgent ? (
                <div className="flex items-center gap-2"><div className="w-2.5 h-2.5 rounded-full bg-[#009DDC]" /><span className="text-[11px] font-semibold text-white/90">{currentAgent.name}</span><span className="text-[9px] text-[#009DDC]/70 px-1.5 py-0.5 rounded bg-[#009DDC]/10 border border-[#009DDC]/20">Active</span></div>
              ) : (<span className="text-[11px] font-medium text-white/50">EXAP Assessment Engine</span>)}
            </div>
            <button onClick={startSession} className="text-[10px] text-white/40 hover:text-white/80 border border-white/10 rounded-md px-3 py-1 hover:border-[#009DDC]/40 hover:bg-[#009DDC]/5 transition-all font-medium">New Session</button>
          </header>

          <div className="flex-1 overflow-y-auto px-6 py-5">
            {messages.map((msg, i) => <ChatBubble key={i} message={msg} index={i} agentDomain={activeDomain} />)}
            {!activeDomain && showSuggestions && messages.length > 0 && !loading && <QuickSuggestions onSend={(text) => send(text)} />}
            {treeSession && !treeSession.is_complete && treeSession.current_node && !loading && <TreeNodeUI treeSession={treeSession} onOptionSelect={handleTreeOption} onValueSubmit={handleTreeValue} agentDomain={activeDomain} />}
            {loading && <TypingIndicator agentDomain={activeDomain} />}
            <div ref={endRef} />
          </div>

          <div className="px-6 py-4 flex-shrink-0">
            <div className="glass rounded-xl p-1 flex items-end gap-2">
              <textarea value={input} onChange={(e) => setInput(e.target.value)} onKeyDown={(e) => { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); send(); } }} placeholder="Describe your fire door modification..." className="flex-1 resize-none bg-transparent px-4 py-2.5 text-sm text-white placeholder-white/20 focus:outline-none" rows={1} />
              <button onClick={() => send()} disabled={!input.trim() || loading} className="flex-shrink-0 w-8 h-8 rounded-lg text-white flex items-center justify-center disabled:opacity-20 transition-all duration-200" style={{ background: '#009DDC' }}>
                <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" strokeWidth={2.5} viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" d="M6 12L3.269 3.126A59.768 59.768 0 0121.485 12 59.77 59.77 0 013.27 20.876L5.999 12zm0 0h7.5" /></svg>
              </button>
            </div>
            <p className="text-[8px] text-white/12 text-center mt-2">EXAP decision support tool. All modifications require qualified personnel confirmation.</p>
          </div>
        </main>

        <aside className="relative z-10 w-72 bg-black/40 backdrop-blur-xl flex flex-col border-l border-white/8">
          <div className="px-3 pt-3 flex gap-1">
            <button onClick={() => setSideTab("session")} className={`flex-1 py-1.5 text-[9px] font-semibold uppercase tracking-wider rounded-md border transition-all ${sideTab === "session" ? "border-element-blue/40 text-element-cyan bg-element-blue/10" : "border-transparent text-white/35 hover:text-white/60"}`}>Session</button>
            <button onClick={() => setSideTab("rules")} className={`flex-1 py-1.5 text-[9px] font-semibold uppercase tracking-wider rounded-md border transition-all ${sideTab === "rules" ? "border-element-blue/40 text-element-cyan bg-element-blue/10" : "border-transparent text-white/35 hover:text-white/60"}`}>Rules</button>
          </div>
          <div className="flex-1 overflow-y-auto p-3 space-y-3">
            {sideTab === "session" ? (
              <>
                {!assessment && !treeSession && (<div className="text-center py-8"><p className="text-[10px] text-white/25">{currentAgent ? `${currentAgent.name} active` : "Awaiting input"}</p></div>)}
                {treeSession && <TreeProgress treeSession={treeSession} agentDomain={activeDomain} />}
                {assessment?.baseline && <ParameterPanel baseline={assessment.baseline} proposed={assessment.proposed} />}
                {hasVerdicts && <VerdictPanel verdicts={assessment.verdicts} overallVerdict={assessment.overall_verdict} />}
                {hasVerdicts && <ReportPanel sessionId={sessionId} hasVerdicts={hasVerdicts} />}
              </>
            ) : (<RulesBrowser />)}
          </div>
        </aside>
      </div>
    </div>
  );
}

function ParameterPanel({ baseline, proposed }) {
  if (!baseline && !proposed) return null;
  const params = [];
  if (baseline) {
    if (baseline.height_mm) params.push({ n: "Height", b: `${baseline.height_mm} mm`, p: proposed?.height_mm ? `${proposed.height_mm} mm` : null });
    if (baseline.width_mm) params.push({ n: "Width", b: `${baseline.width_mm} mm`, p: proposed?.width_mm ? `${proposed.width_mm} mm` : null });
    if (baseline.thickness_mm) params.push({ n: "Thickness", b: `${baseline.thickness_mm} mm`, p: proposed?.thickness_mm ? `${proposed.thickness_mm} mm` : null });
    if (baseline.fire_rating_minutes) params.push({ n: "Rating", b: `FD${baseline.fire_rating_minutes}`, p: null });
    if (baseline.manufacturer) params.push({ n: "Manufacturer", b: baseline.manufacturer, p: null });
  }
  if (!params.length) return null;
  return (<div className="glass-card rounded-xl p-4 fade-up"><h4 className="text-[10px] font-semibold uppercase tracking-wider text-white/60 mb-3">Parameters</h4><table className="w-full text-[11px]"><thead><tr className="text-white/30 text-[9px] uppercase"><th className="text-left pb-1.5"></th><th className="text-right pb-1.5">Baseline</th><th className="text-right pb-1.5">Proposed</th></tr></thead><tbody>{params.map((p, i) => (<tr key={i} className="border-t border-white/5"><td className="py-1.5 text-white/60">{p.n}</td><td className="py-1.5 text-right text-white/80 font-mono">{p.b}</td><td className="py-1.5 text-right font-mono font-semibold text-element-cyan">{p.p || "\u2014"}</td></tr>))}</tbody></table></div>);
}

function VerdictPanel({ verdicts, overallVerdict }) {
  if (!verdicts?.length) return null;
  return (<div className="glass-card rounded-xl p-4 fade-up" style={{ animationDelay: "100ms" }}><h4 className="text-[10px] font-semibold uppercase tracking-wider text-white/60 mb-3">Assessment Result</h4>{overallVerdict && (<div className="mb-3 p-3 rounded-lg glass flex items-center justify-between"><span className="text-[10px] font-semibold text-white/50 uppercase">Overall</span><VerdictBadge verdict={overallVerdict} size="lg" /></div>)}<div className="space-y-2">{verdicts.map((v, i) => (<div key={i} className="pb-2 border-b border-white/5 last:border-0"><div className="flex items-center justify-between mb-0.5"><span className="text-[11px] font-medium text-white/80 capitalize">{v.parameter.replace(/_/g, " ")}</span><VerdictBadge verdict={v.verdict} /></div>{v.explanation && <p className="text-[10px] text-white/40 leading-relaxed mt-0.5">{v.explanation}</p>}</div>))}</div></div>);
}

function ReportPanel({ sessionId, hasVerdicts }) {
  const [loading, setLoading] = useState(false);
  const [reportId, setReportId] = useState(null);
  if (!hasVerdicts) return null;
  const gen = async () => { setLoading(true); try { const d = await post("/api/report", { session_id: sessionId, include_pdf: true }); setReportId(d.report?.report_id); } catch(e) {} setLoading(false); };
  return (<div className="glass-card rounded-xl p-4 fade-up" style={{ animationDelay: "200ms" }}><h4 className="text-[10px] font-semibold uppercase tracking-wider text-white/60 mb-3">EXAP Report</h4>{!reportId ? (<button onClick={gen} disabled={loading} className="w-full py-2.5 text-xs font-semibold rounded-lg bg-gradient-to-r from-element-blue to-element-blue-dark text-white hover:shadow-glow disabled:opacity-40 transition-all">{loading ? "Generating..." : "Generate PDF Report"}</button>) : (<a href={`${API}/api/report/${reportId}/download`} target="_blank" className="block w-full py-2.5 text-xs font-semibold rounded-lg bg-emerald-500/80 text-white text-center hover:bg-emerald-400 transition-all">Download Report</a>)}</div>);
}

function RulesBrowser() {
  const [countries, setCountries] = useState([]);
  const [categories, setCategories] = useState([]);
  const [selectedCountry, setSelectedCountry] = useState(null);
  const [selectedCategory, setSelectedCategory] = useState(null);
  const [rules, setRules] = useState([]);
  const [loadingRules, setLoadingRules] = useState(false);
  useEffect(() => { get("/api/rules/countries").then(d => setCountries(d.countries || [])).catch(() => {}); get("/api/rules/categories").then(d => setCategories(d.categories || [])).catch(() => {}); }, []);
  useEffect(() => { if (!selectedCountry) { setRules([]); return; } setLoadingRules(true); const catParam = selectedCategory ? `?category=${selectedCategory}` : ""; get(`/api/rules/by-country/${selectedCountry}${catParam}`).then(d => { setRules(d.rules || []); setLoadingRules(false); }).catch(() => setLoadingRules(false)); }, [selectedCountry, selectedCategory]);
  return (
    <div className="h-full flex flex-col">
      <div className="pb-2 border-b border-white/5"><div className="flex flex-wrap gap-1"><button onClick={() => setSelectedCategory(null)} className={`px-2 py-0.5 rounded text-[9px] font-medium border transition-all ${!selectedCategory ? "border-element-blue/40 text-element-cyan bg-element-blue/10" : "border-white/8 text-white/40"}`}>All</button>{categories.map(c => (<button key={c.category_id} onClick={() => setSelectedCategory(c.category_id || c.icon)} className={`px-2 py-0.5 rounded text-[9px] font-medium border transition-all ${selectedCategory === (c.category_id || c.icon) ? "border-element-blue/40 text-element-cyan bg-element-blue/10" : "border-white/8 text-white/40"}`}>{c.category_name?.split(" ")[0] || c.icon}</button>))}</div></div>
      {!selectedCountry && (<div className="flex-1 overflow-y-auto pt-2"><div className="grid grid-cols-2 gap-1.5">{countries.map(c => (<button key={c.country_code} onClick={() => setSelectedCountry(c.country_code)} className="glass-card rounded-lg p-2.5 text-left"><span className="text-[10px] font-semibold text-white/90 block">{c.country_name}</span><span className="text-[9px] text-white/30">{c.rule_count} rules</span></button>))}</div></div>)}
      {selectedCountry && (<div className="flex-1 overflow-y-auto"><div className="py-2 flex items-center gap-2 border-b border-white/5 sticky top-0 bg-slate-900/80 z-10"><button onClick={() => setSelectedCountry(null)} className="text-white/50 hover:text-white text-[10px]">{"\u2190"}</button><span className="text-[10px] font-semibold text-white">{countries.find(c => c.country_code === selectedCountry)?.country_name}</span></div><div className="pt-2 space-y-1.5">{loadingRules && <div className="text-center py-4 text-white/30 text-[10px]">Loading...</div>}{!loadingRules && rules.map((r, i) => (<div key={i} className="glass-card rounded-lg p-2.5 fade-up" style={{ animationDelay: `${i * 30}ms` }}><div className="flex items-center justify-between mb-1"><span className="text-[9px] font-semibold text-element-cyan uppercase">{r.parameter?.replace(/_/g, " ")}</span></div><p className="text-[10px] text-white/50 leading-relaxed">{r.description}</p></div>))}</div></div>)}
    </div>
  );
}

ReactDOM.createRoot(document.getElementById("root")).render(<App />);
