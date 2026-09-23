import Link from "next/link";
import { Brand } from "../shared/Brand";
import { ru as t } from "../shared/copy";
export default function Home() {
  return (
    <div className="landing">
      <header className="landing-header">
        <Brand />
        <div>
          <Link href="/status">Статус сервиса</Link>
          <Link href="/app" className="button small">
            {t.account}
          </Link>
        </div>
      </header>
      <main>
        <section className="landing-hero">
          <div className="hero-copy">
            <p className="eyebrow">ОБОРУДОВАНИЕ ДЛЯ ВАШЕЙ СТРОЙПЛОЩАДКИ</p>
            <h1>{t.title}</h1>
            <p className="hero-description">{t.intro}</p>
            <Link className="button primary large" href="/app">
              {t.open}
            </Link>
            <p className="hero-note">TXT · CSV · Excel · Word</p>
          </div>
          <div className="hero-preview">
            <div className="preview-top">
              <span className="preview-icon">CE</span>
              <div>
                <strong>КП: запуск стройплощадки</strong>
                <small>Проверка по каталогу оборудования</small>
              </div>
              <span className="badge success">Черновик</span>
            </div>
            <div className="preview-line">
              <span>
                Бетономешалка 160 л · 230 В
                <small>Объём и питание совпали</small>
              </span>
              <strong>2 шт</strong>
            </div>
            <div className="preview-line">
              <span>
                Виброплита 90 кг · 15 кН
                <small>Прямоходная · бензиновая</small>
              </span>
              <strong>1 шт</strong>
            </div>
            <div className="preview-line pending">
              <span>
                Генератор 5 кВт · 230 В
                <small>Выберите стандарт или колесный комплект</small>
              </span>
              <span className="badge warning">На проверку</span>
            </div>
            <div className="preview-bottom">
              <span>Цена появляется после проверки характеристик</span>
              <span className="document-mark" aria-hidden="true">
                DOCX
              </span>
            </div>
          </div>
        </section>
        <section className="principles">
          <div className="principles-heading">
            <p className="eyebrow">ПРОВЕРКА ПЕРЕД РАСЧЁТОМ</p>
            <h2>{t.why}</h2>
          </div>
          <div className="principle-grid">
            {[
              [t.rule1, t.rule1text],
              [t.rule2, t.rule2text],
              [t.rule3, t.rule3text],
            ].map(([title, text]) => (
              <article key={title}>
                <span className="principle-line" />
                <h3>{title}</h3>
                <p>{text}</p>
              </article>
            ))}
          </div>
        </section>
        <section className="landing-final">
          <div>
            <p className="eyebrow">ПОПРОБУЙТЕ НА ПРИМЕРЕ</p>
            <h2>Смета уже в рабочем пространстве.</h2>
            <p>Откройте приложение и проверьте подбор по учебному каталогу.</p>
          </div>
          <Link href="/app" className="button primary">
            {t.newQuote}
          </Link>
        </section>
      </main>
      <footer className="landing-footer">
        <Brand />
        <span>{t.demoHint}</span>
        <span>2026</span>
      </footer>
    </div>
  );
}
