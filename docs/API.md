# HTTP API

JSON endpoints используют cookie текущего пространства. Ответы не кешируются. Ошибки валидации: 400, чужое или отсутствующее КП: 404, несовместимое подтверждение: 409/400, неверный Origin: 403. Изменяющие запросы с JSON требуют Content-Type: application/json.

- GET /api/session — пространство и состояние входа. POST — action register/login/logout, email, password (от 12 символов).
- GET /api/catalog — текущий каталог и версии. POST — name, items либо restoreId. Не более 5000 товаров; артикулы уникальны.
- POST /api/import — multipart поле file; TXT/CSV/TSV/XLSX/DOCX. Возвращает rows, ничего не рассчитывает.
- GET /api/quotes — история. POST — name и text либо rows. Строка: name, quantityMilli (1000 = одна штука, только целые единицы), unit pcs/set.
- GET /api/quotes/:id — quote и totals. PATCH — lineId + productId для подтверждения, либо discountBps/vatBps (0–10000), deliveryKopecks (0–100000000), leadTimeDays (0–365), validityDays (1–90). Изменения условий попадают в audit.
- GET /api/quotes/:id/export?format=docx|csv — документ. Незавершённые пакетные расчёты блокируют выгрузку.
- POST /api/jobs — key, name, text/rows; 202 и job. Повторный key возвращает существующую задачу. GET /api/jobs/:id — прогресс и quoteId.
- POST /api/chat — question и необязательный quoteId. Ответ содержит answer, sources, mode.
- GET /api/search?q=... — query. Возвращает кандидатов, не изменяет КП.
- GET /api/health — состояние хранилища и heartbeat worker.
- POST /api/mcp — MCP Streamable HTTP с отдельным bearer-токеном и заданным пространством.
- GET /api/download?token=... — временная подписанная выгрузка, созданная MCP.

## Каталог

Product: id, name, unit pcs/set, priceKopecks, spec. Обязателен spec.kind. Характеристики: powerSource petrol/diesel/electric, powerKw, voltageV, phases 1/3, capacityLiters, flowLpm, pressureBar, massKg, forceKn, discMm, cutDepthMm, loadKg, heightM, headM, hoseMm, currentAmps, travel forward/reversible, configuration standard/wheel-kit/hose-kit. Неизвестные поля отклоняются.

## Итоги

subtotal — оборудование до скидки; discount — скидка; net — оборудование после скидки; delivery — доставка; vat — настроенный налог на net + delivery; total — net + delivery + vat; unresolved — строки без цены. Все суммы в копейках. Коммерческие условия сохраняются в quote; validityDays отсчитывается от createdAt.
