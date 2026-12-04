import { useRef, useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import {
  Activity,
  ArrowRight,
  ArrowUpRight,
  BookOpen,
  Check,
  CheckCheck,
  ChevronRight,
  CircleHelp,
  Download,
  FileCheck2,
  FileText,
  FlaskConical,
  Globe2,
  Layers3,
  Loader2,
  Plus,
  Scale,
  ShieldCheck,
  Sparkles,
  Trash2,
  Upload,
  X,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { analyse } from "./analysis.functions";
import {
  affectedIds,
  disclaimer,
  mergeAmendment,
  scenario,
  sectionSchema,
  validateCachedResult,
  type Section,
  type Result,
} from "./engine";
const views = [
  { name: "Workspace", icon: Layers3 },
  { name: "Statute corpus", icon: BookOpen },
  { name: "Obligations", icon: FileCheck2 },
  { name: "Conflict matrix", icon: Scale },
  { name: "Verified evidence", icon: ShieldCheck },
  { name: "Architecture", icon: Globe2 },
  { name: "Amendment simulator", icon: FlaskConical },
  { name: "Final report", icon: FileText },
];
const emptySection: Section = {
  id: "",
  jurisdiction: "EU",
  source: "",
  url: "",
  text: "",
  status: "Future / unconfirmed",
  rights: [],
};
export function Workspace() {
  const [view, setView] = useState("Workspace");
  const [feature, setFeature] = useState(scenario);
  const [jurisdictions, setJurisdictions] = useState(["EU", "India"]);
  const [corpus, setCorpus] = useState<Section[]>([]);
  const [draft, setDraft] = useState<Section>(emptySection);
  const [adding, setAdding] = useState(false);
  const [result, setResult] = useState<Result | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [amendId, setAmendId] = useState("");
  const [amendText, setAmendText] = useState("");
  const [changes, setChanges] = useState<string[]>([]);
  const [cached, setCached] = useState(false);
  const [analysisCorpus, setAnalysisCorpus] = useState<Section[]>([]);
  const fileRef = useRef<HTMLInputElement>(null);
  const runAnalysis = useServerFn(analyse);
  const selected = corpus.filter((s) => jurisdictions.includes(s.jurisdiction));
  async function run(amend = false) {
    setError("");
    if (!selected.length) {
      setView("Statute corpus");
      setError("Add at least one official statute passage for a selected jurisdiction.");
      return;
    }
    if (amend && (!result || !amendId || !amendText.trim())) {
      setError("Choose a section and enter its simulated replacement text.");
      return;
    }
    setBusy(true);
    try {
      const nextCorpus = amend
        ? selected.map((s) =>
            s.id === amendId ? { ...s, text: amendText, status: "Simulated" as const } : s,
          )
        : selected;
      const output = await runAnalysis({ data: { feature, corpus: nextCorpus } });
      setAnalysisCorpus(nextCorpus);
      if (amend && result) {
        setChanges(affectedIds(result, amendId));
        setResult(mergeAmendment(result, output, amendId));
      } else {
        setResult(output);
        setView("Conflict matrix");
        setChanges([]);
      }
      setCached(false);
    } catch (e) {
      setError(
        e instanceof Error ? e.message : "Analysis could not finish. Your inputs are preserved.",
      );
    } finally {
      setBusy(false);
    }
  }
  function download(report = false) {
    const content = report
      ? `LEXFORGE — COMPLIANCE ENGINEERING DRAFT\n${disclaimer}\n${result?.simulated ? "SIMULATED AMENDMENT — NOT LAW\n" : ""}\nFeature: ${feature}\n\n${JSON.stringify({ result, corpus: analysisCorpus }, null, 2)}`
      : JSON.stringify(
          { version: 1, feature, jurisdictions, corpus, result, analysisCorpus },
          null,
          2,
        );
    const url = URL.createObjectURL(
      new Blob([content], { type: report ? "text/plain" : "application/json" }),
    );
    const a = document.createElement("a");
    a.href = url;
    a.download = report ? "lexforge-report.txt" : "lexforge-demo-cache.json";
    a.click();
    URL.revokeObjectURL(url);
  }
  async function importFile(file: File) {
    try {
      const data = JSON.parse(await file.text());
      const sections = sectionSchema
        .array()
        .max(30)
        .parse(Array.isArray(data) ? data : data.corpus);
      if (new Set(sections.map((s) => s.id)).size !== sections.length)
        throw new Error("Duplicate section IDs.");
      const snapshot = sectionSchema
        .array()
        .max(30)
        .parse(data.analysisCorpus ?? sections);
      const restored = data.result ? validateCachedResult(data.result, snapshot) : null;
      setCorpus(sections);
      setAnalysisCorpus(snapshot);
      setResult(restored);
      if (typeof data.feature === "string") setFeature(data.feature);
      if (
        Array.isArray(data.jurisdictions) &&
        data.jurisdictions.every((j: unknown) => j === "EU" || j === "India" || j === "China")
      )
        setJurisdictions(data.jurisdictions);
      setError("");
      setCached(true);
    } catch {
      setError(
        "Could not restore this file. Use a LexForge JSON export with matching evidence and preserved rights, or an array of valid statute sections.",
      );
    }
  }
  function saveSection() {
    const parsed = sectionSchema.safeParse(draft);
    if (!parsed.success) {
      setError(parsed.error.issues[0]?.message ?? "Complete all fields.");
      return;
    }
    if (corpus.some((s) => s.id === draft.id)) {
      setError("Use a unique section ID.");
      return;
    }
    setCorpus([...corpus, parsed.data]);
    setAdding(false);
    setDraft(emptySection);
    setError("");
    setResult(null);
  }
  const total = result?.obligations.length ?? 0;
  return (
    <div className="lex-app">
      <aside className="lex-sidebar">
        <div className="brand">
          <span className="brand-symbol">
            <Scale size={22} />
          </span>
          <span>
            LexForge<span className="brand-dot">.</span>
          </span>
        </div>
        <div className="side-label">COMPLIANCE WORKBENCH</div>
        <nav aria-label="Main navigation">
          {views.map((v) => (
            <Button
              key={v.name}
              variant="ghost"
              className={`side-link ${view === v.name ? "active" : ""}`}
              onClick={() => {
                setView(v.name);
                setError("");
              }}
            >
              <v.icon />
              {v.name}
              {view === v.name && <ChevronRight className="ml-auto" />}
            </Button>
          ))}
        </nav>
        <div className="sidebar-bottom">
          <div className="guard-icon">
            <ShieldCheck size={22} />
          </div>
          <strong>Evidence before inference.</strong>
          <p>
            Every claim. Every clause.
            <br />
            Traceable to its source.
          </p>
          <div className="side-version">
            <span className="status-dot" />
            Hackathon edition <span>v1.0</span>
          </div>
        </div>
      </aside>
      <div className="lex-body">
        <header className="topbar">
          <div className="breadcrumb">
            <span className="mobile-brand">
              <Scale size={19} /> LexForge
            </span>
            <span className="desktop-breadcrumb">Workbench</span>
            <ChevronRight size={14} />
            <span>{view}</span>
          </div>
          <div className="top-actions">
            <span className="draft-tag">DRAFT ENVIRONMENT</span>
            <Button
              variant="ghost"
              size="icon"
              title="Limitations"
              onClick={() => setView("Final report")}
            >
              <CircleHelp />
            </Button>
            <span className="avatar">H</span>
          </div>
        </header>
        <nav className="mobile-nav" aria-label="Mobile navigation">
          {views.map((v) => (
            <Button
              key={v.name}
              variant="ghost"
              className={view === v.name ? "mobile-active" : ""}
              onClick={() => setView(v.name)}
            >
              <v.icon />
              {v.name}
            </Button>
          ))}
        </nav>
        <main className="main-content">
          <div className="page-heading">
            <div>
              <div className="eyebrow">
                <span className="status-dot" /> CROSS-JURISDICTIONAL ANALYSIS
              </div>
              <h1>{view === "Workspace" ? "Your next feature. Every jurisdiction." : view}</h1>
              <p>
                {view === "Workspace"
                  ? "Turn regulatory complexity into evidence-backed engineering decisions."
                  : "LexForge / Global AI support assistant"}
              </p>
            </div>
            <Button variant="outline" onClick={() => download()}>
              <Download />
              Export workspace
            </Button>
          </div>
          {error && (
            <div role="alert" className="notice error-notice">
              {error}
              <Button
                size="icon"
                variant="ghost"
                aria-label="Dismiss message"
                onClick={() => setError("")}
              >
                <X />
              </Button>
            </div>
          )}
          {cached && (
            <div className="notice">
              {result
                ? `Saved demo replay · ${result.created} · quotes rechecked against the saved corpus. Not a fresh analysis.`
                : "Imported corpus · run analysis to generate findings."}
            </div>
          )}
          {result?.simulated && (
            <div className="notice">Simulated regulatory amendment · not official law.</div>
          )}
          <div className="metrics">
            <div>
              <span>SELECTED JURISDICTIONS</span>
              <strong>
                {String(jurisdictions.length).padStart(2, "0")}
                <Globe2 />
              </strong>
              <small>Across regulatory frameworks</small>
            </div>
            <div>
              <span>CORPUS SECTIONS</span>
              <strong>
                {String(corpus.length).padStart(2, "0")}
                <BookOpen />
              </strong>
              <small>
                {corpus.length
                  ? "User-supplied source passages"
                  : "Awaiting official source passages"}
              </small>
            </div>
            <div>
              <span>VERIFIED OBLIGATIONS</span>
              <strong>
                {String(total).padStart(2, "0")}
                <ShieldCheck />
              </strong>
              <small>{result ? "Exact-quote checks completed" : "No analysis run yet"}</small>
            </div>
            <div>
              <span>RIGHTS GUARD</span>
              <strong className="guard-status">
                <ShieldCheck />
                Active
              </strong>
              <small>Erasure & notification protected</small>
            </div>
          </div>
          {view === "Workspace" && (
            <div className="workspace-grid">
              <section className="feature-section">
                <div className="section-title">
                  <div>
                    <span className="step-label">01 / DEFINE</span>
                    <h2>What are you building?</h2>
                  </div>
                  <span className="subtle-tag">Product feature</span>
                </div>
                <label htmlFor="feature">Feature description</label>
                <textarea
                  id="feature"
                  value={feature}
                  onChange={(e) => {
                    setFeature(e.target.value);
                    setResult(null);
                  }}
                  className="feature-input"
                />
                <div className="input-footer">
                  <span>{feature.length} characters</span>
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => {
                      setFeature(scenario);
                      setResult(null);
                    }}
                  >
                    <Sparkles />
                    Use demo scenario
                  </Button>
                </div>
                <div className="jurisdiction-heading">
                  <h3>Regulatory frameworks</h3>
                  <span>Select jurisdictions</span>
                </div>
                <div className="jurisdiction-grid">
                  {[
                    { id: "EU", name: "European Union", code: "EU", law: "GDPR" },
                    { id: "India", name: "India", code: "IN", law: "DPDP Act & Rules" },
                    { id: "China", name: "China", code: "CN", law: "PIPL · optional" },
                  ].map((j) => (
                    <label
                      key={j.id}
                      className={`jurisdiction-option ${jurisdictions.includes(j.id) ? "selected" : ""}`}
                    >
                      <div className={`country-symbol country-${j.code.toLowerCase()}`}>
                        {j.code}
                      </div>
                      <div>
                        <strong>{j.name}</strong>
                        <small>{j.law}</small>
                      </div>
                      <input
                        type="checkbox"
                        checked={jurisdictions.includes(j.id)}
                        onChange={(e) => {
                          setJurisdictions(
                            e.target.checked
                              ? [...jurisdictions, j.id]
                              : jurisdictions.filter((i) => i !== j.id),
                          );
                          setResult(null);
                        }}
                      />
                    </label>
                  ))}
                </div>
                <div className="corpus-hint">
                  <BookOpen size={18} />
                  <div>
                    <strong>
                      {selected.length ? "Corpus ready for analysis" : "Add your statute corpus"}
                    </strong>
                    <span>
                      {selected.length
                        ? `${selected.length} passages in selected jurisdictions`
                        : "Exact official passages are required before analysis."}
                    </span>
                  </div>
                  <Button
                    variant="ghost"
                    size="icon"
                    aria-label="Open statute corpus"
                    onClick={() => setView("Statute corpus")}
                  >
                    <ArrowUpRight />
                  </Button>
                </div>
                <div className="run-row">
                  <span>
                    <ShieldCheck size={15} />
                    Source-checked. Rights-aware.
                  </span>
                  <Button
                    size="lg"
                    disabled={busy || feature.length < 15 || !jurisdictions.length}
                    onClick={() => run()}
                  >
                    {busy ? <Loader2 className="animate-spin" /> : <Sparkles />}
                    {busy ? "Analysing…" : "Analyse feature"}
                    {!busy && <ArrowRight />}
                  </Button>
                </div>
              </section>
              <aside className="pipeline-section">
                <span className="step-label">THE ANALYSIS PIPELINE</span>
                <h2>Four roles. One evidence trail.</h2>
                <div className="pipeline-graphic" aria-hidden="true">
                  <svg viewBox="0 0 300 100">
                    <path d="M38 50H262" />
                    <path d="M112 50V23H187V50" className="secondary-line" />
                    <circle cx="38" cy="50" r="15" />
                    <circle cx="112" cy="50" r="15" />
                    <circle cx="187" cy="50" r="15" />
                    <circle cx="262" cy="50" r="15" />
                    <path
                      d="m32 50 4 4 7-8m70 4 4 4 7-8m70 4 4 4 7-8m70 4 4 4 7-8"
                      className="check-line"
                    />
                  </svg>
                  <span>INPUT → EVIDENCE → SPECIFICATION</span>
                </div>
                {[
                  {
                    n: "01",
                    icon: FileText,
                    title: "Analyst",
                    desc: "Maps features to statutory obligations.",
                  },
                  {
                    n: "02",
                    icon: Scale,
                    title: "Conflict detector",
                    desc: "Compares clauses, exposes tensions.",
                  },
                  {
                    n: "03",
                    icon: ShieldCheck,
                    title: "Verifier",
                    desc: "Deterministic exact-quote validation.",
                  },
                  {
                    n: "04",
                    icon: Globe2,
                    title: "Architect",
                    desc: "Drafts rights-preserving specifications.",
                  },
                ].map((p) => (
                  <div className="pipeline-step" key={p.n}>
                    <span className="pipeline-icon">
                      <p.icon size={18} />
                    </span>
                    <div>
                      <strong>{p.title}</strong>
                      <p>{p.desc}</p>
                    </div>
                    <span>{p.n}</span>
                  </div>
                ))}
                <div className="pipeline-foot">
                  <CheckCheck size={17} />
                  Unsupported citations are rejected.
                </div>
              </aside>
            </div>
          )}
          {view === "Workspace" && (
            <section className="bottom-band">
              <div>
                <span className="step-label">02 / INSPECT</span>
                <h2>From obligations to architecture</h2>
                <p>A single, traceable chain from source clause to design decision.</p>
              </div>
              <div className="inspect-links">
                {[
                  { name: "Conflict matrix", icon: Scale },
                  { name: "Verified evidence", icon: ShieldCheck },
                  { name: "Architecture", icon: Globe2 },
                ].map((v) => (
                  <Button variant="outline" key={v.name} onClick={() => setView(v.name)}>
                    <v.icon />
                    {v.name}
                    <ArrowUpRight />
                  </Button>
                ))}
              </div>
            </section>
          )}
          {view === "Statute corpus" && (
            <section className="content-section">
              <div className="section-title">
                <div>
                  <span className="step-label">SOURCE OF TRUTH</span>
                  <h2>Official statute passages</h2>
                </div>
                <div className="flex gap-2">
                  <Button variant="outline" onClick={() => fileRef.current?.click()}>
                    <Upload />
                    Import
                  </Button>
                  <Button onClick={() => setAdding(!adding)}>
                    <Plus />
                    Add section
                  </Button>
                </div>
              </div>
              <input
                ref={fileRef}
                type="file"
                accept="application/json,.json"
                className="hidden"
                onChange={(e) => {
                  const f = e.target.files?.[0];
                  if (f) void importFile(f);
                  e.target.value = "";
                }}
              />
              <div className="source-links">
                <a
                  href="https://eur-lex.europa.eu/eli/reg/2016/679/oj"
                  target="_blank"
                  rel="noreferrer"
                >
                  EUR-Lex <ArrowUpRight size={14} />
                </a>
                <a href="https://www.indiacode.nic.in/" target="_blank" rel="noreferrer">
                  India Code <ArrowUpRight size={14} />
                </a>
                <a href="https://www.meity.gov.in/" target="_blank" rel="noreferrer">
                  MeitY <ArrowUpRight size={14} />
                </a>
              </div>
              {adding && (
                <div className="corpus-form">
                  <div className="form-grid">
                    <label>
                      Section ID
                      <input
                        aria-label="Section ID"
                        value={draft.id}
                        onChange={(e) => setDraft({ ...draft, id: e.target.value })}
                        placeholder="e.g. your verified article ID"
                      />
                    </label>
                    <label>
                      Jurisdiction
                      <select
                        value={draft.jurisdiction}
                        onChange={(e) =>
                          setDraft({
                            ...draft,
                            jurisdiction: sectionSchema.shape.jurisdiction.parse(e.target.value),
                          })
                        }
                      >
                        <option>EU</option>
                        <option>India</option>
                        <option>China</option>
                      </select>
                    </label>
                    <label>
                      Official document title
                      <input
                        value={draft.source}
                        onChange={(e) => setDraft({ ...draft, source: e.target.value })}
                      />
                    </label>
                    <label>
                      Official source URL
                      <input
                        type="url"
                        value={draft.url}
                        onChange={(e) => setDraft({ ...draft, url: e.target.value })}
                      />
                    </label>
                  </div>
                  <label>
                    Exact statute text
                    <textarea
                      value={draft.text}
                      onChange={(e) => setDraft({ ...draft, text: e.target.value })}
                      rows={6}
                    />
                  </label>
                  <label>
                    Commencement status
                    <select
                      value={draft.status}
                      onChange={(e) =>
                        setDraft({
                          ...draft,
                          status: sectionSchema.shape.status.parse(e.target.value),
                        })
                      }
                    >
                      <option>Future / unconfirmed</option>
                      <option>Effective</option>
                      <option>Simulated</option>
                    </select>
                  </label>
                  <Button onClick={saveSection}>
                    <Check />
                    Save section
                  </Button>
                </div>
              )}
              {!corpus.length && !adding ? (
                <Empty
                  icon={BookOpen}
                  title="Your evidence starts here"
                  text="No statute passages added. Only your exact, officially sourced text will be used."
                />
              ) : (
                corpus.map((s) => (
                  <article className="evidence-item" key={s.id}>
                    <div className="section-title">
                      <strong>{s.id}</strong>
                      <Button
                        size="icon"
                        variant="ghost"
                        aria-label={`Remove ${s.id}`}
                        onClick={() => {
                          setCorpus(corpus.filter((c) => c.id !== s.id));
                          setResult(null);
                        }}
                      >
                        <Trash2 />
                      </Button>
                    </div>
                    <span className="subtle-tag">
                      {s.jurisdiction} · {s.status}
                    </span>
                    <blockquote>{s.text}</blockquote>
                    <a href={s.url} target="_blank" rel="noreferrer">
                      {s.source}
                      <ArrowUpRight size={14} />
                    </a>
                  </article>
                ))
              )}
            </section>
          )}
          {view === "Obligations" && (
            <section className="content-section">
              <h2>Evidence-backed obligations</h2>
              {result?.obligations.length ? (
                result.obligations.map((e, i) => (
                  <article key={i} className="evidence-item">
                    <span className="verified-tag">
                      <ShieldCheck size={14} />
                      Quote verified · interpretation needs review
                    </span>
                    <h3>{e.claim}</h3>
                    <blockquote>{e.exact_quote}</blockquote>
                    <span className="mono">{e.section_id}</span>
                  </article>
                ))
              ) : (
                <Empty
                  icon={FileCheck2}
                  title="No verified obligations yet"
                  text="Run a feature analysis with your statute corpus."
                />
              )}
            </section>
          )}
          {view === "Conflict matrix" && (
            <section className="content-section">
              <div className="section-title">
                <div>
                  <span className="step-label">TWO CLAUSES. VERIFIED EVIDENCE.</span>
                  <h2>Regulatory conflict matrix</h2>
                </div>
                <span className="subtle-tag">{result?.conflicts.length ?? 0} comparisons</span>
              </div>
              {result?.conflicts.length ? (
                result.conflicts.map((c) => (
                  <article className="conflict-item" key={c.id}>
                    <div className="section-title">
                      <h3>{c.title}</h3>
                      <span
                        className={`classification ${c.label === "Direct conflict" ? "direct" : c.label === "Tension" ? "tension" : "none"}`}
                      >
                        {c.label}
                      </span>
                    </div>
                    <p>{c.why}</p>
                    <div className="clause-grid">
                      {c.evidence.map((e, i) => (
                        <div key={i}>
                          <span className="step-label">
                            CLAUSE {i + 1} · {e.section_id}
                          </span>
                          <blockquote>{e.exact_quote}</blockquote>
                          <small>{e.claim}</small>
                        </div>
                      ))}
                    </div>
                    <div className="assumptions">
                      <strong>Applicability & assumptions</strong>
                      <p>{c.assumptions}</p>
                    </div>
                  </article>
                ))
              ) : (
                <Empty
                  icon={Scale}
                  title="No conflicts assumed. No citations invented."
                  text="Your conflict matrix will appear after an evidence-backed analysis."
                />
              )}
            </section>
          )}
          {view === "Verified evidence" && (
            <section className="content-section">
              <h2>Evidence audit trail</h2>
              <div className="notice">
                <ShieldCheck size={18} />
                Whitespace-normalised exact-quote matching. This does not validate legal
                interpretation or source authenticity.
              </div>
              {result ? (
                [
                  ...result.obligations,
                  ...result.conflicts.flatMap((c) => c.evidence),
                  ...result.architecture.flatMap((c) => c.evidence),
                ].map((e, i) => (
                  <article className="evidence-item" key={i}>
                    <span className="verified-tag">
                      <CheckCheck size={14} />
                      Exact quote matched
                    </span>
                    <h3>{e.claim}</h3>
                    <blockquote>{e.exact_quote}</blockquote>
                    <span className="mono">{e.section_id}</span>
                  </article>
                ))
              ) : (
                <Empty
                  icon={ShieldCheck}
                  title="Awaiting evidence"
                  text="Claims without a matching corpus quote will be rejected."
                />
              )}
              {result?.rejected.map((r, i) => (
                <div className="notice error-notice" key={i}>
                  {r}
                </div>
              ))}
            </section>
          )}
          {view === "Architecture" && (
            <section className="content-section">
              <h2>Architecture & policy specification</h2>
              {result?.architecture.length ? (
                result.architecture.map((c) => (
                  <article className="evidence-item" key={c.id}>
                    <span className="verified-tag">
                      <ShieldCheck size={14} />
                      Rights check passed · human review required
                    </span>
                    <h3>{c.title}</h3>
                    <p>{c.specification}</p>
                    <div className="flex flex-wrap gap-2">
                      {c.evidence.map((e, i) => (
                        <span key={i} className="subtle-tag">
                          {e.section_id}
                        </span>
                      ))}
                    </div>
                  </article>
                ))
              ) : (
                <Empty
                  icon={Globe2}
                  title="A defensible design starts with evidence"
                  text="Only supported specifications passing the rights guard appear here."
                />
              )}
            </section>
          )}
          {view === "Amendment simulator" && (
            <section className="content-section">
              <div className="section-title">
                <div>
                  <span className="step-label">SIMULATED CHANGE · NOT OFFICIAL LAW</span>
                  <h2>What changes when the law changes?</h2>
                </div>
                <FlaskConical className="text-primary" />
              </div>
              <div className="corpus-form">
                <label>
                  Section to amend
                  <select
                    value={amendId}
                    onChange={(e) => {
                      setAmendId(e.target.value);
                      setAmendText(corpus.find((s) => s.id === e.target.value)?.text ?? "");
                    }}
                  >
                    <option value="">Choose a corpus section</option>
                    {selected.map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.id}
                      </option>
                    ))}
                  </select>
                </label>
                <label>
                  Simulated replacement text
                  <textarea
                    rows={6}
                    value={amendText}
                    onChange={(e) => setAmendText(e.target.value)}
                    placeholder="Enter your simulated amendment, including any Country X transfer restriction."
                  />
                </label>
                <Button disabled={busy || !result} onClick={() => run(true)}>
                  {busy ? <Loader2 className="animate-spin" /> : <Activity />}Re-evaluate
                  specification
                </Button>
                {!result && (
                  <p className="text-muted-foreground text-sm">
                    A baseline analysis is required first.
                  </p>
                )}
              </div>
              {result?.simulated && (
                <div className="notice">
                  {changes.length} existing findings / components affected:{" "}
                  {changes.join(", ") || "none"}. Unrelated existing items were retained unchanged.
                  New section-linked findings are included in the updated report.
                </div>
              )}
            </section>
          )}
          {view === "Final report" && (
            <section className="content-section">
              <div className="section-title">
                <div>
                  <span className="step-label">COMPLIANCE-ENGINEERING DRAFT</span>
                  <h2>Review. Export. Present.</h2>
                </div>
                <Button disabled={!result} onClick={() => download(true)}>
                  <Download />
                  Download report
                </Button>
              </div>
              <h3>Global AI support assistant</h3>
              <p>{feature}</p>
              <div className="report-summary">
                <span>{total} verified obligations</span>
                <span>{result?.conflicts.length ?? 0} comparisons</span>
                <span>{result?.architecture.length ?? 0} architecture components</span>
              </div>
              <h3>Limitations</h3>
              <ul className="limitations">
                <li>{disclaimer}</li>
                <li>Limited jurisdictions and corpus sections. No live legal updates.</li>
                <li>No production-grade security. Do not enter private customer data.</li>
                <li>
                  Official text and section numbers must be checked by a person; matching quotations
                  does not prove legal interpretation.
                </li>
                <li>
                  DPDP provisions have phased commencement; verify dates in official notifications
                  before applying them.
                </li>
                <li>
                  The web verifier is deterministic JavaScript, not the Python / Gradio runtime in
                  the Colab brief.
                </li>
                <li>
                  Exports save to your device. The app does not currently save a workspace between
                  visits or open without internet.
                </li>
              </ul>
              <Button variant="outline" onClick={() => download()}>
                <Download />
                Save demo inputs to file
              </Button>
              <h3 className="mt-8">Demo sequence</h3>
              <p>
                Feature → official corpus → analysis → two-clause matrix → evidence → architecture →
                simulated section amendment → changed findings → report.
              </p>
            </section>
          )}
          <footer className="disclaimer">
            <ShieldCheck size={16} />
            <span>
              {disclaimer} <strong>Mandatory rights are never negotiable.</strong>
            </span>
            <span className="footer-label">LEXFORGE</span>
          </footer>
        </main>
      </div>
    </div>
  );
}
function Empty({ icon: Icon, title, text }: { icon: typeof Scale; title: string; text: string }) {
  return (
    <div className="empty-state">
      <span>
        <Icon size={30} />
      </span>
      <h3>{title}</h3>
      <p>{text}</p>
    </div>
  );
}
