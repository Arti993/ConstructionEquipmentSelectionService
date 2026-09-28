"use client";
import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type ChangeEvent,
} from "react";
import Link from "next/link";
import { Brand } from "../../shared/Brand";
import { ru } from "../../shared/copy";
import { en } from "../../shared/en";
import type { Quote } from "../../domain/quote";
import type { EstimateRow } from "../../domain/estimate";
import type { CatalogVersion } from "../../server/storage";
import { money } from "../../domain/money";
import { expiryDate } from "../../domain/validity";
import { ReviewChoice } from "./ReviewChoice";
import { AccountDialog } from "./AccountDialog";
const sample =
  "Бетономешалка электрическая 160 л 230 В стандарт;2;шт\nВиброплита бензиновая масса 90 кг 15 кН прямоходная стандарт;1;шт\nГенератор бензиновый 5 кВт 230 В 1 фаза;1;шт\nКомпрессор электрический 350 л/мин 8 бар 400 В стандарт;1;шт\nСтроительный подъемник электрический грузоподъемность 500 кг высота 20 м 230 В;1;компл\nМотопомпа дизельная 600 л/мин напор 30 м патрубок 80 мм;1;шт\nГенератор бензиновый 6 кВт 230 В 1 фаза;1;шт";
type Sums = {
  subtotal: number;
  discount: number;
  net: number;
  delivery: number;
  vat: number;
  total: number;
  unresolved: number;
};
type Summary = {
  id: string;
  name: string;
  createdAt: string;
  total: number;
  unresolved: number;
};
type JobInfo = {
  id: string;
  status: string;
  processed: number;
  total: number;
  quoteId?: string;
  error?: string;
};
async function request<T>(url: string, options?: RequestInit): Promise<T> {
  const response = await fetch(url, options);
  const data = await response.json();
  if (!response.ok) throw new Error(data.error ?? "Request failed");
  return data as T;
}
function json(value: unknown, method = "POST") {
  return {
    method,
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(value),
  };
}
export function WorkspaceApp() {
  const [locale, setLocale] = useState<"ru" | "en">("ru");
  const t = locale === "en" ? en : ru;
  useEffect(() => {
    try {
      if (localStorage.getItem("construction-equipment-selection-service.locale") === "en") setLocale("en");
    } catch {}
  }, []);
  useEffect(() => {
    document.documentElement.lang = locale;
  }, [locale]);
  function toggleLocale() {
    const next = locale === "ru" ? "en" : "ru";
    setLocale(next);
    try {
      localStorage.setItem("construction-equipment-selection-service.locale", next);
    } catch {}
  }
  const [tab, setTab] = useState<"new" | "history" | "catalog">("new");
  const [catalog, setCatalog] = useState<CatalogVersion>(),
    [versions, setVersions] = useState<
      Array<Omit<CatalogVersion, "items"> & { count: number }>
    >([]);
  const [history, setHistory] = useState<Summary[]>([]),
    [text, setText] = useState(sample),
    [name, setName] = useState("Стройплощадка — комплект оборудования");
  const [quote, setQuote] = useState<Quote>(),
    [sums, setSums] = useState<Sums>(),
    [error, setError] = useState(""),
    [busy, setBusy] = useState(false);
  const [question, setQuestion] = useState(""),
    [answer, setAnswer] = useState(""),
    [chatBusy, setChatBusy] = useState(false),
    [sources, setSources] = useState<string[]>([]);
  const [filter, setFilter] = useState(""),
    [versionId, setVersionId] = useState(""),
    [job, setJob] = useState<JobInfo>();
  const [account, setAccount] = useState(false),
    [email, setEmail] = useState(""),
    [discount, setDiscount] = useState("0"),
    [tax, setTax] = useState("0"),
    [delivery, setDelivery] = useState("0"),
    [leadTime, setLeadTime] = useState("7"),
    [validity, setValidity] = useState("14");
  const mounted = useRef(true);
  const refresh = useCallback(async () => {
    await request("/api/session");
    const [inventory, proposals] = await Promise.all([
      request<{
        catalog: CatalogVersion;
        versions: Array<Omit<CatalogVersion, "items"> & { count: number }>;
      }>("/api/catalog"),
      request<{ quotes: Summary[] }>("/api/quotes"),
    ]);
    if (!mounted.current) return;
    setCatalog(inventory.catalog);
    setVersions(inventory.versions);
    setHistory(proposals.quotes);
  }, []);
  useEffect(() => {
    mounted.current = true;
    refresh().catch((error) => {
      if (mounted.current) setError(error.message);
    });
    return () => {
      mounted.current = false;
    };
  }, [refresh]);
  async function openQuote(id: string) {
    const data = await request<{ quote: Quote; totals: Sums }>(
      "/api/quotes/" + id,
    );
    if (!mounted.current) return;
    setQuote(data.quote);
    setSums(data.totals);
    setDiscount(String(data.quote.discountBps / 100));
    setTax(String(data.quote.vatBps / 100));
    setDelivery(String(data.quote.deliveryKopecks / 100));
    setLeadTime(String(data.quote.leadTimeDays));
    setValidity(String(data.quote.validityDays));
    setTab("new");
  }
  useEffect(() => {
    if (!job || ["done", "failed"].includes(job.status)) return;
    let cancelled = false;
    const timer = setTimeout(async () => {
      try {
        const data = await request<{ job: JobInfo }>("/api/jobs/" + job.id);
        if (cancelled) return;
        setJob(data.job);
        if (data.job.status === "done" && data.job.quoteId) {
          await openQuote(data.job.quoteId);
          await refresh();
          setBusy(false);
        }
        if (data.job.status === "failed") {
          setError(data.job.error ?? t.error);
          setBusy(false);
        }
      } catch (error) {
        if (!cancelled) {
          setError((error as Error).message);
          setBusy(false);
        }
      }
    }, 1000);
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [job, refresh, t.error]);
  async function calculate() {
    setError("");
    setBusy(true);
    setJob(undefined);
    try {
      if (text.split("\n").filter(Boolean).length > 50) {
        const data = await request<{ job: JobInfo }>(
          "/api/jobs",
          json({ key: crypto.randomUUID(), name, text }),
        );
        setJob(data.job);
        return;
      }
      const data = await request<{ quote: Quote; totals: Sums }>(
        "/api/quotes",
        json({ name, text }),
      );
      setQuote(data.quote);
      setSums(data.totals);
      setDiscount("0");
      setTax("0");
      setDelivery("0");
      setLeadTime("7");
      setValidity("14");
      await refresh();
    } catch (error) {
      setError((error as Error).message);
    } finally {
      setBusy(false);
    }
  }
  async function upload(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;
    setBusy(true);
    setError("");
    try {
      const form = new FormData();
      form.append("file", file);
      const data = await request<{ rows: EstimateRow[] }>("/api/import", {
        method: "POST",
        body: form,
      });
      setText(
        data.rows
          .map(
            (row) =>
              row.name +
              ";" +
              row.quantityMilli / 1000 +
              ";" +
              (row.unit === "set" ? "компл" : "шт"),
          )
          .join("\n"),
      );
      setName(file.name.replace(/\.[^.]+$/, ""));
    } catch (error) {
      setError((error as Error).message);
    } finally {
      setBusy(false);
    }
  }
  async function patch(value: object) {
    if (!quote) return;
    setBusy(true);
    setError("");
    try {
      const data = await request<{ quote: Quote; totals: Sums }>(
        "/api/quotes/" + quote.id,
        json(value, "PATCH"),
      );
      setQuote(data.quote);
      setSums(data.totals);
      await refresh();
    } catch (error) {
      setError((error as Error).message);
    } finally {
      setBusy(false);
    }
  }
  async function uploadCatalog(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;
    setBusy(true);
    setError("");
    try {
      if (file.size > 1000000) throw new Error("JSON: максимум 1 МБ");
      const data = JSON.parse(await file.text());
      await request(
        "/api/catalog",
        json({
          name: file.name,
          items: Array.isArray(data) ? data : data.items,
        }),
      );
      await refresh();
    } catch (error) {
      setError((error as Error).message);
    } finally {
      setBusy(false);
    }
  }
  async function restore() {
    setBusy(true);
    setError("");
    try {
      await request("/api/catalog", json({ restoreId: versionId }));
      setVersionId("");
      await refresh();
    } catch (error) {
      setError((error as Error).message);
    } finally {
      setBusy(false);
    }
  }
  async function ask() {
    if (!question.trim()) return;
    setChatBusy(true);
    setError("");
    try {
      const data = await request<{ answer: string; sources: string[] }>(
        "/api/chat",
        json({ question, quoteId: quote?.id }),
      );
      setAnswer(data.answer);
      setSources(data.sources);
    } catch (error) {
      setError((error as Error).message);
    } finally {
      setChatBusy(false);
    }
  }
  async function logout() {
    try {
      await request("/api/session", json({ action: "logout" }));
      setEmail("");
      setQuote(undefined);
      setSums(undefined);
      await refresh();
    } catch (error) {
      setError((error as Error).message);
    }
  }
  const filtered = (catalog?.items ?? []).filter((item) =>
    (item.name + " " + item.id).toLowerCase().includes(filter.toLowerCase()),
  );
  return (
    <div className="app-shell">
      <aside className="sidebar">
        <Brand />
        <p className="sidebar-caption">{t.tagline}</p>
        <nav aria-label="Основная навигация">
          {(["new", "history", "catalog"] as const).map((value, index) => (
            <button
              key={value}
              className={tab === value ? "nav-item active" : "nav-item"}
              onClick={() => setTab(value)}
            >
              <span aria-hidden="true">{["＋", "▤", "▦"][index]}</span>
              {[t.newQuote, t.history, t.catalog][index]}
              {value === "history" ? <small>{history.length}</small> : null}
            </button>
          ))}
        </nav>
        <div className="sidebar-bottom">
          <span>ConstructionEquipmentSelectionService / 2026</span>
          <Link href="/">{t.home}</Link>
        </div>
      </aside>
      <div className="workspace-main">
        <header className="topbar">
          <span>{t.workspace}</span>
          <div className="topbar-actions">
            <button
              className="text-button"
              aria-label="Switch language"
              onClick={toggleLocale}
            >
              {locale === "ru" ? "EN" : "RU"}
            </button>
            <span className="demo-label">{t.demo}</span>
            <button
              className="button small"
              onClick={() => (email ? logout() : setAccount(true))}
            >
              {email ? t.logout : t.account}
            </button>
          </div>
        </header>
        <main className="workspace-content">
          <div className="page-heading">
            <div>
              <p className="eyebrow">
                ConstructionEquipmentSelectionService /{" "}
                {tab === "catalog"
                  ? "CATALOG"
                  : tab === "history"
                    ? "PROPOSALS"
                    : "NEW PROPOSAL"}
              </p>
              <h1>
                {tab === "new"
                  ? t.newQuote
                  : tab === "history"
                    ? t.history
                    : t.catalog}
              </h1>
            </div>
            <p className="muted">
              {catalog?.items.length ?? "—"} {t.equipment}
            </p>
          </div>
          {error ? (
            <div className="error-banner" role="alert">
              {error}
              <button onClick={() => setError("")} aria-label={t.close}>
                ×
              </button>
            </div>
          ) : null}
          {tab === "new" ? (
            <>
              <section className="input-card">
                <div className="section-heading">
                  <div>
                    <h2>{t.estimate}</h2>
                    <p className="muted">{t.format}</p>
                  </div>
                  <button
                    className="text-button"
                    onClick={() => setText(sample)}
                  >
                    {t.sample}
                  </button>
                </div>
                <label className="field">
                  {t.draft}
                  <input
                    value={name}
                    onChange={(event) => setName(event.target.value)}
                    maxLength={120}
                  />
                </label>
                <label className="field">
                  <span className="sr-only">{t.estimate}</span>
                  <textarea
                    rows={7}
                    value={text}
                    onChange={(event) => setText(event.target.value)}
                    maxLength={1000000}
                    spellCheck={false}
                  />
                </label>
                <div className="input-actions">
                  <label className="button file-button">
                    {t.upload}
                    <input
                      type="file"
                      onChange={upload}
                      disabled={busy}
                      accept=".txt,.csv,.tsv,.xlsx,.xlsm,.xls,.docx"
                    />
                  </label>
                  <button
                    className="button primary"
                    onClick={calculate}
                    disabled={busy || !name.trim() || !text.trim()}
                  >
                    {busy ? t.calculating : t.calculate}
                  </button>
                </div>
                {job ? (
                  <div className="job-progress" role="status">
                    <progress max={job.total || 1} value={job.processed} />
                    <span>
                      {t.job +
                        ": " +
                        job.processed +
                        "/" +
                        job.total +
                        " · " +
                        job.status}
                    </span>
                    {job.status === "pending" ? <p>{t.wait}</p> : null}
                  </div>
                ) : null}
              </section>
              {quote && sums ? (
                <section className="result-card">
                  <div className="section-heading">
                    <div>
                      <p className="eyebrow">{t.result}</p>
                      <h2>{quote.name}</h2>
                      <p className="muted">
                        {t.revision + ": " + quote.catalogVersion}
                      </p>
                    </div>
                    <span
                      className={
                        sums.unresolved ? "badge warning" : "badge success"
                      }
                    >
                      {sums.unresolved
                        ? sums.unresolved + " " + t.unresolved
                        : t.allResolved}
                    </span>
                  </div>
                  <div className="table-scroll">
                    <table className="quote-table">
                      <thead>
                        <tr>
                          <th>{t.position}</th>
                          <th>{t.quantity}</th>
                          <th>{t.price}</th>
                          <th>{t.amount}</th>
                        </tr>
                      </thead>
                      <tbody>
                        {quote.lines.map((line, index) => {
                          const candidates = line.candidates;
                          return (
                            <tr key={line.id}>
                              <td>
                                <div className="line-title">
                                  <span className="row-index">{index + 1}</span>
                                  <strong>{line.name}</strong>
                                </div>
                                <span
                                  className={
                                    line.product
                                      ? "badge success"
                                      : "badge warning"
                                  }
                                >
                                  {t[line.status]}
                                </span>
                                {!line.product ? (
                                  <p className="line-reason">{line.reason}</p>
                                ) : (
                                  <small className="product-code">
                                    {line.product.id}
                                  </small>
                                )}
                                {!line.product && candidates.length ? (
                                  <ReviewChoice
                                    t={t}
                                    candidates={candidates}
                                    disabled={busy}
                                    onConfirm={(productId) =>
                                      patch({ lineId: line.id, productId })
                                    }
                                  />
                                ) : null}
                              </td>
                              <td className="number">
                                {line.quantityMilli / 1000}{" "}
                                {line.unit === "set" ? "компл" : "шт"}
                              </td>
                              <td className="number">
                                {line.product
                                  ? money(line.product.priceKopecks)
                                  : "—"}
                              </td>
                              <td className="number amount">
                                {line.totalKopecks !== undefined
                                  ? money(line.totalKopecks)
                                  : "—"}
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                  <div className="quote-footer">
                    <div className="quote-adjustments">
                      <label>
                        {t.discount}
                        <input
                          aria-label={t.discount}
                          type="number"
                          min="0"
                          max="100"
                          step="0.01"
                          value={discount}
                          onChange={(event) => setDiscount(event.target.value)}
                        />
                      </label>
                      <label>
                        {t.tax}
                        <input
                          aria-label={t.tax}
                          type="number"
                          min="0"
                          max="100"
                          step="0.01"
                          value={tax}
                          onChange={(event) => setTax(event.target.value)}
                        />
                      </label>
                      <label>
                        {t.delivery}
                        <input
                          aria-label={t.delivery}
                          type="number"
                          min="0"
                          max="1000000"
                          step="0.01"
                          value={delivery}
                          onChange={(event) => setDelivery(event.target.value)}
                        />
                      </label>
                      <label>
                        {t.leadTime}
                        <input
                          aria-label={t.leadTime}
                          type="number"
                          min="0"
                          max="365"
                          step="1"
                          value={leadTime}
                          onChange={(event) => setLeadTime(event.target.value)}
                        />
                      </label>
                      <label>
                        {t.validity}
                        <input
                          aria-label={t.validity}
                          type="number"
                          min="1"
                          max="90"
                          step="1"
                          value={validity}
                          onChange={(event) => setValidity(event.target.value)}
                        />
                      </label>
                      <button
                        className="button small"
                        disabled={busy}
                        onClick={() =>
                          patch({
                            discountBps: Math.round(Number(discount) * 100),
                            vatBps: Math.round(Number(tax) * 100),
                            deliveryKopecks: Math.round(Number(delivery) * 100),
                            leadTimeDays: Number(leadTime),
                            validityDays: Number(validity),
                          })
                        }
                      >
                        {t.save}
                      </button>
                    </div>
                    <div className="total-block">
                      <span>{t.total}</span>
                      <strong>{money(sums.total)}</strong>
                      <small>{t.delivery + ": " + money(sums.delivery)}</small>
                      <small>
                        {t.leadTime +
                          ": " +
                          quote.leadTimeDays +
                          " · " +
                          t.validUntil +
                          ": " +
                          new Date(
                            expiryDate(quote.createdAt, quote.validityDays) +
                              "T00:00:00Z",
                          ).toLocaleDateString(
                            locale === "ru" ? "ru-RU" : "en-GB",
                            { timeZone: "UTC" },
                          )}
                      </small>
                      {sums.unresolved ? (
                        <small>{sums.unresolved + " " + t.unresolved}</small>
                      ) : null}
                    </div>
                  </div>
                  {quote.processing ? (
                    <p role="status">
                      {t.job +
                        ": " +
                        quote.processing.processed +
                        "/" +
                        quote.processing.total}
                    </p>
                  ) : (
                    <div className="export-actions">
                      <a
                        className="button primary"
                        href={"/api/quotes/" + quote.id + "/export?format=docx"}
                      >
                        {t.exportDocx}
                      </a>
                      <a
                        className="button"
                        href={"/api/quotes/" + quote.id + "/export?format=csv"}
                      >
                        {t.exportCsv}
                      </a>
                    </div>
                  )}
                </section>
              ) : (
                <section className="empty-result">
                  <span aria-hidden="true">▤</span>
                  <h2>{t.emptyResult}</h2>
                  <p>{t.emptyHint}</p>
                </section>
              )}
              <section className="assistant-card">
                <div>
                  <p className="eyebrow">ASSISTANT</p>
                  <h2>{t.assistant}</h2>
                </div>
                <form
                  onSubmit={(event) => {
                    event.preventDefault();
                    ask();
                  }}
                  className="chat-input"
                >
                  <input
                    aria-label={t.question}
                    placeholder={t.question}
                    value={question}
                    onChange={(event) => setQuestion(event.target.value)}
                    maxLength={2000}
                  />
                  <button
                    className="button"
                    disabled={chatBusy || !question.trim()}
                  >
                    {chatBusy ? t.loading : t.ask}
                  </button>
                </form>
                {answer ? (
                  <div className="chat-answer" aria-live="polite">
                    <p>{answer}</p>
                    {sources.length ? (
                      <small>{t.source + ": " + sources.join(", ")}</small>
                    ) : null}
                  </div>
                ) : null}
              </section>
            </>
          ) : null}
          {tab === "history" ? (
            <section className="history-list">
              {history.length ? (
                history.map((item) => (
                  <button
                    className="history-row"
                    key={item.id}
                    onClick={() =>
                      openQuote(item.id).catch((error) =>
                        setError(error.message),
                      )
                    }
                  >
                    <span>
                      <strong>{item.name}</strong>
                      <small>
                        {new Date(item.createdAt).toLocaleString("ru-RU")}
                      </small>
                    </span>
                    <span>
                      {item.unresolved ? (
                        <small className="badge warning">
                          {item.unresolved + " " + t.unresolved}
                        </small>
                      ) : null}
                      <strong>{money(item.total)}</strong>
                    </span>
                  </button>
                ))
              ) : (
                <p className="empty-result">{t.noHistory}</p>
              )}
            </section>
          ) : null}
          {tab === "catalog" ? (
            <section className="catalog-card">
              <div className="section-heading">
                <div>
                  <h2>{catalog?.name}</h2>
                  <p className="muted">{t.catalogHint}</p>
                </div>
                <label className="button file-button">
                  {t.catalogUpload}
                  <input
                    type="file"
                    accept=".json"
                    onChange={uploadCatalog}
                    disabled={busy}
                  />
                </label>
              </div>
              <label className="search-field">
                {t.find}
                <input
                  type="search"
                  placeholder={t.searchPlaceholder}
                  value={filter}
                  onChange={(event) => setFilter(event.target.value)}
                />
              </label>
              {versions.length ? (
                <div className="version-controls">
                  <label>
                    {t.versions}
                    <select
                      value={versionId}
                      onChange={(event) => setVersionId(event.target.value)}
                    >
                      <option value="">—</option>
                      {versions.map((version) => (
                        <option key={version.id} value={version.id}>
                          {version.name +
                            " · " +
                            version.createdAt.slice(0, 10) +
                            " · " +
                            version.count}
                        </option>
                      ))}
                    </select>
                  </label>
                  <button
                    className="button small"
                    disabled={!versionId || busy}
                    onClick={restore}
                  >
                    {t.restore}
                  </button>
                </div>
              ) : null}
              <div className="table-scroll">
                <table>
                  <thead>
                    <tr>
                      <th>SKU</th>
                      <th>{t.position}</th>
                      <th>{t.price}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {filtered.map((item) => (
                      <tr key={item.id}>
                        <td className="product-code">{item.id}</td>
                        <td>{item.name}</td>
                        <td className="number">
                          {money(item.priceKopecks) +
                            "/" +
                            (item.unit === "set" ? "компл" : "шт")}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>
          ) : null}
          <footer className="workspace-footer">
            <span>{t.demoHint}</span>
            <Link href="/status">Service status</Link>
          </footer>
        </main>
      </div>
      {account ? (
        <AccountDialog
          t={t}
          onClose={() => setAccount(false)}
          onDone={(value) => {
            setAccount(false);
            setEmail(value);
            setQuote(undefined);
            setSums(undefined);
            refresh().catch((error) => setError(error.message));
          }}
        />
      ) : null}
    </div>
  );
}
