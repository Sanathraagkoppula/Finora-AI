import { useCallback, useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import * as api from "../api/axios";
import { useFinance } from "../context/FinanceContext";
import { useToast } from "../context/ToastContext";
import ImportPreview from "../components/ImportPreview";
import ImportHistory from "../components/ImportHistory";
import { IconUpload, IconFile, IconLock, IconCheck, IconAlert, IconArrowRight, IconX } from "../components/Icons";
import { formatINR } from "../utils/format";

const MAX_BYTES = 5 * 1024 * 1024;
const ACCEPT = ".csv,.txt,.xlsx,.xls,.pdf";
const OK_EXT = /\.(csv|txt|xlsx|xls|pdf)$/i;

const STEPS = ["Upload", "Read statement", "Categorise", "Check duplicates"];

export default function Import() {
  const { reload } = useFinance();
  const toast = useToast();
  const inputRef = useRef(null);

  const [phase, setPhase] = useState("upload"); // upload | working | preview | importing | done
  const [file, setFile] = useState(null);
  const [consent, setConsent] = useState(false);
  const [dragging, setDragging] = useState(false);
  const [error, setError] = useState("");
  const [step, setStep] = useState(0);
  const [uploadPct, setUploadPct] = useState(0);
  const [preview, setPreview] = useState(null); // { batch, rows, warnings }
  const [result, setResult] = useState(null);
  const [historyKey, setHistoryKey] = useState(0);
  const timers = useRef([]);

  useEffect(() => () => timers.current.forEach(clearTimeout), []);

  const pickFile = (f) => {
    setError("");
    if (!f) return;
    if (!OK_EXT.test(f.name)) return setError("Choose a CSV, Excel (.xlsx/.xls) or PDF bank statement.");
    if (f.size > MAX_BYTES) return setError("This file is larger than 5 MB. Download a shorter period from your bank.");
    if (f.size === 0) return setError("This file is empty.");
    setFile(f);
  };

  const onDrop = (e) => {
    e.preventDefault();
    setDragging(false);
    pickFile(e.dataTransfer.files?.[0]);
  };

  const upload = async () => {
    if (!file || !consent) return;
    setError("");
    setPhase("working");
    setStep(0);
    setUploadPct(0);
    try {
      const res = await api.previewImport(file, (e) => {
        const pct = e.total ? Math.round((e.loaded / e.total) * 100) : 100;
        setUploadPct(pct);
        if (pct >= 100) {
          // Server is now reading, categorising and checking duplicates
          setStep(1);
          timers.current.push(setTimeout(() => setStep(2), 600), setTimeout(() => setStep(3), 1300));
        }
      });
      timers.current.forEach(clearTimeout);
      setStep(4);
      setPreview(res.data);
      setPhase("preview");
      setHistoryKey((k) => k + 1);
    } catch (e) {
      timers.current.forEach(clearTimeout);
      setError(api.errorMessage(e, "Could not read this statement"));
      setPhase("upload");
    }
  };

  const resume = useCallback(async (id) => {
    try {
      const res = await api.getImport(id);
      setPreview({ ...res.data, warnings: [] });
      setPhase("preview");
      window.scrollTo({ top: 0, behavior: "smooth" });
    } catch (e) {
      toast(api.errorMessage(e, "This preview has expired"), "error");
      setHistoryKey((k) => k + 1);
    }
  }, [toast]);

  const commit = async (body, count) => {
    setPhase("importing");
    setUploadPct(0);
    // Smooth progress while the server saves (one request, so we animate towards 90%)
    const tick = setInterval(() => setUploadPct((p) => Math.min(90, p + Math.max(1, (90 - p) / 8))), 120);
    try {
      const res = await api.commitImport(preview.batch.id, body);
      clearInterval(tick);
      setUploadPct(100);
      setResult({ ...res.data, attempted: count });
      setPhase("done");
      setHistoryKey((k) => k + 1);
      await reload(); // dashboard, charts and lists update right away
      toast(`${res.data.imported} transaction${res.data.imported === 1 ? "" : "s"} imported`);
    } catch (e) {
      clearInterval(tick);
      toast(api.errorMessage(e, "Import failed"), "error");
      setPhase("preview");
    }
  };

  const discard = async () => {
    try { await api.deleteImport(preview.batch.id); } catch { /* already gone */ }
    reset();
  };

  const reset = () => {
    setPhase("upload");
    setFile(null);
    setConsent(false); // consent is given per statement
    setPreview(null);
    setResult(null);
    setError("");
    setUploadPct(0);
    setHistoryKey((k) => k + 1);
    if (inputRef.current) inputRef.current.value = "";
  };

  return (
    <div className="page-stack import-page">
      {/* -------- Upload -------- */}
      {(phase === "upload" || phase === "working") && (
        <section className="card">
          <div className="card-head">
            <span className="head-icon solid"><IconUpload size={20} /></span>
            <h2>Import Bank Statement</h2>
          </div>

          {phase === "upload" ? (
            <>
              <div
                className={`dropzone ${dragging ? "drag" : ""} ${file ? "has-file" : ""}`}
                onDragOver={(e) => { e.preventDefault(); setDragging(true); }}
                onDragLeave={() => setDragging(false)}
                onDrop={onDrop}
                onClick={() => inputRef.current?.click()}
                role="button"
                tabIndex={0}
                onKeyDown={(e) => (e.key === "Enter" || e.key === " ") && inputRef.current?.click()}
                aria-label="Choose a bank statement file"
              >
                <input ref={inputRef} type="file" accept={ACCEPT} hidden onChange={(e) => pickFile(e.target.files?.[0])} />
                {file ? (
                  <div className="file-chip" onClick={(e) => e.stopPropagation()}>
                    <span className="file-icon"><IconFile size={22} /></span>
                    <span className="file-meta">
                      <strong>{file.name}</strong>
                      <small>{(file.size / 1024).toFixed(file.size > 102400 ? 0 : 1)} KB</small>
                    </span>
                    <button className="icon-btn" onClick={() => { setFile(null); if (inputRef.current) inputRef.current.value = ""; }} aria-label="Remove file"><IconX size={18} /></button>
                  </div>
                ) : (
                  <>
                    <span className="dz-icon"><IconUpload size={30} /></span>
                    <strong>Drop your statement here or <u>browse</u></strong>
                    <small>CSV, Excel (.xlsx / .xls) or PDF · up to 5 MB</small>
                    <small className="banks">HDFC · SBI · ICICI · Axis · Kotak · Yes · IDFC · PNB · BoB and most other Indian banks</small>
                  </>
                )}
              </div>

              <ul className="privacy-list">
                <li><IconLock size={16} /> Finora never asks for your net-banking password, UPI PIN or OTP.</li>
                <li><IconLock size={16} /> Your file is read once and not stored. Only the transactions you confirm are saved to your account.</li>
                <li><IconLock size={16} /> Unconfirmed previews are deleted automatically after 1 hour.</li>
              </ul>

              <label className="consent">
                <input type="checkbox" checked={consent} onChange={(e) => setConsent(e.target.checked)} />
                <span>I confirm this is my own bank statement and I agree to Finora reading it to import my transactions.</span>
              </label>

              {error && <p className="form-error" role="alert"><IconAlert size={16} /> {error}</p>}

              <div className="form-foot">
                <span className="muted small">Password-protected PDF? Open it and use Print → “Save as PDF” to make an unlocked copy.</span>
                <button className="btn btn-primary btn-lg" disabled={!file || !consent} onClick={upload}>
                  Upload & Preview <IconArrowRight size={18} />
                </button>
              </div>
            </>
          ) : (
            <ProgressSteps step={step} uploadPct={uploadPct} fileName={file?.name} />
          )}
        </section>
      )}

      {/* -------- Preview -------- */}
      {phase === "preview" && preview && (
        <ImportPreview data={preview} onImport={commit} onCancel={discard} />
      )}

      {/* -------- Saving -------- */}
      {phase === "importing" && (
        <section className="card import-progress">
          <div className="card-head"><span className="head-icon solid"><IconUpload size={20} /></span><h2>Importing transactions…</h2></div>
          <div className="progress big" aria-label="Import progress"><div style={{ width: `${uploadPct}%` }} /></div>
          <p className="muted small">Saving to your account and checking duplicates once more. Don't close this page.</p>
        </section>
      )}

      {/* -------- Done -------- */}
      {phase === "done" && result && (
        <section className="card import-done">
          <div className="done-icon"><IconCheck size={34} /></div>
          <h2>{result.imported} transaction{result.imported === 1 ? "" : "s"} imported</h2>
          <p className="muted">
            {result.batch.bank} · {result.batch.fileName}
            {result.skipped > 0 && ` · ${result.skipped} already existed and were skipped`}
          </p>
          <div className="done-stats">
            <span>Income <strong className="pos">{formatINR(result.batch.stats.income)}</strong></span>
            <span>Expenses <strong className="neg">{formatINR(result.batch.stats.expense)}</strong></span>
            {result.learnedRules > 0 && <span>Learned <strong>{result.learnedRules}</strong> category rule{result.learnedRules === 1 ? "" : "s"}</span>}
          </div>
          <div className="row-gap wrap center-row">
            <Link to="/" className="btn btn-primary">View dashboard</Link>
            <Link to="/transactions" className="btn btn-ghost">See transactions</Link>
            <button className="btn btn-ghost" onClick={reset}>Import another file</button>
          </div>
        </section>
      )}

      <ImportHistory refreshKey={historyKey} onResume={resume} activeId={preview?.batch?.id} onChanged={() => { reload(); setHistoryKey((k) => k + 1); }} />
    </div>
  );
}

function ProgressSteps({ step, uploadPct, fileName }) {
  return (
    <div className="steps-wrap" aria-live="polite">
      <p className="muted small">Processing <strong>{fileName}</strong></p>
      <ol className="steps">
        {STEPS.map((label, i) => (
          <li key={label} className={i < step ? "done" : i === step ? "active" : ""}>
            <span className="step-dot">{i < step ? <IconCheck size={14} /> : i + 1}</span>
            <span>{label}{i === 0 && step === 0 ? ` · ${uploadPct}%` : ""}</span>
          </li>
        ))}
      </ol>
      <div className="progress big"><div style={{ width: `${step === 0 ? uploadPct * 0.4 : 40 + step * 15}%` }} /></div>
    </div>
  );
}
