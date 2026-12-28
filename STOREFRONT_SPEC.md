# Витрина интернет-магазина мастерской «Балхар» (GitHub Pages + Supabase)

## Стек и архитектура
- Фронтенд: Vite + React + TypeScript, публикация на GitHub Pages (`dist/`).
- База данных: Supabase (`pottery-pos`), таблицы `public.products` и `public.orders`.
- Фотографии: прямые URL на ракурсы в `products.images` (`[{"url": "...", "label": "..."}]`) с фолбэком на `products.image`.

## Реальная схема `public.products`
- Колонки: `id` (text), `sku`, `name` (not null), `"group"`, `sub_group`, `origin`, `price`, `cost_price`, `stock`, `barcode`, `image`, `images` (jsonb), `specs` (jsonb), `description`, `is_published` (boolean), `updated_at`.
- Важно: в SQL и запросах использовать `"group"` и `stock` (не `stock_qty`).
- Пагинация каталога: по 24 позиции на страницу (`PAGE_SIZE = 24`), фильтрация по `"group"`, `is_published = true` и поиск по `name` / `sku`.

## Таблица `public.orders`
- Поля при вставке с сайта: `customer_name`, `customer_phone`, `delivery_city`, `delivery_address`, `items` (jsonb), `subtotal`, `status: 'new'`.
- RLS: `anon` разрешен только `INSERT` в `orders` и `SELECT` опубликованных строк в `products`.

## Шаги реализации
- [x] Шаг 1. Настроены таблицы `products` и `orders`, политики RLS и тестовые товары с ракурсами в Supabase.
- [x] Шаг 2. Создать `.env.example`, `vite.config.ts`, `src/lib/supabase.ts` и `src/types.ts` (и локальный `.env.local` с ключами Supabase).
- [x] Шаг 3. Собрать `src/components/ShopView.tsx` (сетка с пагинацией по 24, фильтры, просмотр ракурсов и характеристик, корзина с лимитом по `stock`, отправка заказа в `orders`).
- [x] Шаг 4. Подключить `ShopView` в `src/App.tsx`, проверить локальную сборку `npm run build`.
- [x] Шаг 5. Добавить `public/.nojekyll` и `.github/workflows/deploy.yml` для деплоя на GitHub Pages.
- [x] Шаг 6 — Оформление товаров под заказ
- [x] Шаг 7 — Страница «Контакты» и карта мастерской
