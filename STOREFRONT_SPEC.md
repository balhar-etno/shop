# Витрина интернет-магазина — Этномастерская «Балхар» (GitHub Pages + Supabase)

## Стек и архитектура
- Фронтенд: Vite + React + TypeScript, публикация на GitHub Pages (`dist/`).
- Репозиторий: `https://github.com/balhar-etno/shop` (`balhar-etno/shop`), `git remote origin` → `https://github.com/balhar-etno/shop.git`.
- Адрес витрины (GitHub Pages): `https://balhar-etno.github.io/shop/`; в `vite.config.ts` задан `base: '/shop/'`.
- Имя локальной папки (`D:\Antigravity_Projects\balhar-storefront`) и поле `"name": "balhar-storefront"` в `package.json` и `package-lock.json` намеренно оставлены без изменений.
- База данных: Supabase (`pottery-pos`), таблицы `public.products` и `public.orders`.
- Фотографии: прямые URL на ракурсы в `products.images` (`[{"url": "...", "label": "..."}]`) с фолбэком на `products.image`.

## Реальная схема `public.products`
- Колонки: `id` (text), `sku`, `name` (not null), `"group"`, `sub_group`, `origin`, `price`, `cost_price`, `stock`, `barcode`, `image`, `images` (jsonb), `specs` (jsonb), `description`, `is_published` (boolean), `updated_at`.
- Важно: в SQL и запросах использовать `"group"` и `stock` (не `stock_qty`).
- Пагинация каталога: по 24 позиции на страницу (`PAGE_SIZE = 24`), фильтрация по `"group"`, `is_published = true` и поиск по `name` / `sku`.

## Таблица `public.orders`
- Поля при вставке с сайта: `customer_phone` (обязательно), `customer_name`, `delivery_city`, `delivery_address` (необязательны, допускают `NULL`), `items` (jsonb), `subtotal`, `status: 'new'`, `has_preorder` (`boolean NOT NULL DEFAULT false`), `contact_channel` (`text`: `'whatsapp'`, `'phone'` или `null`).
- Также в таблице присутствуют колонки `comment` и `customer_contact`.
- RLS: `anon` разрешён `SELECT` опубликованных строк в `products`; для `orders` политика `Anyone can create an order` (`INSERT` для `anon, authenticated`) проверяет только непустой `customer_phone`, `subtotal >= 0` и `status = 'new'`.

## Шаги реализации
- [x] Шаг 1. Настроены таблицы `products` и `orders`, политики RLS и тестовые товары с ракурсами в Supabase.
- [x] Шаг 2. Создать `.env.example`, `vite.config.ts`, `src/lib/supabase.ts` и `src/types.ts` (и локальный `.env.local` с ключами Supabase).
- [x] Шаг 3. Собрать `src/components/ShopView.tsx` (сетка с пагинацией по 24, фильтры, просмотр ракурсов и характеристик, корзина с лимитом по `stock`, отправка заказа в `orders`).
- [x] Шаг 4. Подключить `ShopView` в `src/App.tsx`, проверить локальную сборку `npm run build`.
- [x] Шаг 5. Добавить `public/.nojekyll` и `.github/workflows/deploy.yml` для деплоя на GitHub Pages.
- [x] Шаг 6 — Оформление товаров под заказ
- [x] Шаг 7 — Страница «Контакты» и карта мастерской
- [x] Шаг 8 — Единое название «Этномастерская «Балхар»» и упрощённая форма заказа (обязателен только телефон, чипы городов)
