import Link from "next/link";
export const dynamic = "force-dynamic";
export default function StatusPage() {
  return (
    <main className="status-page">
      <p className="eyebrow">ConstructionEquipmentSelectionService / SERVICE STATUS</p>
      <h1>Проверка сервиса</h1>
      <p>
        Текущее состояние API, хранилища и фонового обработчика доступно в JSON.
      </p>
      <div className="export-actions">
        <a className="button primary" href="/api/health">
          Открыть проверку
        </a>
        <Link className="button" href="/app">
          В приложение
        </Link>
      </div>
      <p className="muted">
        Статус не содержит данных смет, пользователей или ключей доступа.
      </p>
    </main>
  );
}
