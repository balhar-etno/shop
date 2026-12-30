import { useCallback, useEffect, useMemo, useState } from 'react';
import { supabase } from '../lib/supabase';
import type {
  CartEntry,
  ContactChannel,
  OrderInsert,
  ProductAngle,
  ProductItem,
  ProductSpecs,
} from '../types';

const PAGE_SIZE = 24;
const MAX_ITEM_QUANTITY = 99;
const CART_STORAGE_KEY = 'balhar_storefront_cart_v1';

const CITY_OPTIONS = [
  'Самовывоз',
  'Махачкала',
  'Каспийск',
  'Избербаш',
  'Дербент',
  'Другой',
] as const;

type CityOption = (typeof CITY_OPTIONS)[number];

const PRODUCT_COLUMNS =
  'id, sku, name, group, price, stock, image, images, specs, description';

function formatPrice(value: number): string {
  return new Intl.NumberFormat('ru-RU', {
    style: 'currency',
    currency: 'RUB',
    maximumFractionDigits: 0,
  }).format(Number.isFinite(value) ? value : 0);
}

function getProductAngles(product: ProductItem): ProductAngle[] {
  const angles: ProductAngle[] = [];

  if (Array.isArray(product.images)) {
    for (const item of product.images) {
      if (item && typeof item.url === 'string' && item.url.trim()) {
        angles.push({
          url: item.url.trim(),
          label: typeof item.label === 'string' ? item.label.trim() : undefined,
        });
      }
    }
  }

  if (angles.length === 0 && product.image && product.image.trim()) {
    angles.push({
      url: product.image.trim(),
      label: 'Основной ракурс',
    });
  }

  return angles;
}

function getPrimaryImage(product: ProductItem): string | null {
  const angles = getProductAngles(product);
  return angles.length > 0 ? angles[0].url : null;
}

function formatSpecValue(value: ProductSpecs[string]): string {
  if (typeof value === 'boolean') {
    return value ? 'Да' : 'Нет';
  }
  if (value === null || value === undefined) {
    return '';
  }
  return String(value);
}

function sanitizeSearchTerm(raw: string): string {
  return raw.trim().replace(/[,()]/g, ' ').replace(/\s+/g, ' ');
}

function getItemOrderSplit(quantity: number, stock: number) {
  const safeStock = Math.max(Number.isFinite(stock) ? stock : 0, 0);
  const inStockQty = Math.min(quantity, safeStock);
  const preorderQty = Math.max(0, quantity - safeStock);
  return { inStockQty, preorderQty };
}

function formatPreorderNote(inStockQty: number, preorderQty: number): string {
  if (inStockQty === 0) {
    return `Под заказ: ${preorderQty} шт.`;
  }
  return `В наличии: ${inStockQty} шт. · Под заказ: ${preorderQty} шт.`;
}

function loadCartFromStorage(): CartEntry[] {
  if (typeof window === 'undefined') {
    return [];
  }
  try {
    const raw = window.localStorage.getItem(CART_STORAGE_KEY);
    if (!raw) {
      return [];
    }
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) {
      return [];
    }
    return parsed
      .filter((entry): entry is CartEntry => {
        if (!entry || typeof entry !== 'object') {
          return false;
        }
        const candidate = entry as Partial<CartEntry>;
        return (
          Boolean(candidate.product) &&
          typeof candidate.product?.id === 'string' &&
          typeof candidate.product?.name === 'string' &&
          typeof candidate.product?.price === 'number' &&
          typeof candidate.product?.stock === 'number' &&
          typeof candidate.quantity === 'number' &&
          Number.isFinite(candidate.quantity) &&
          candidate.quantity > 0
        );
      })
      .map((entry) => ({
        ...entry,
        quantity: Math.min(Math.floor(entry.quantity), MAX_ITEM_QUANTITY),
      }))
      .filter((entry) => entry.quantity > 0);
  } catch {
    return [];
  }
}

export function ShopView() {
  // Catalog state
  const [products, setProducts] = useState<ProductItem[]>([]);
  const [totalCount, setTotalCount] = useState(0);
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Filters state
  const [groups, setGroups] = useState<string[]>([]);
  const [selectedGroup, setSelectedGroup] = useState<string>('all');
  const [inStockOnly, setInStockOnly] = useState(false);
  const [searchInput, setSearchInput] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');

  // Product modal state
  const [activeProduct, setActiveProduct] = useState<ProductItem | null>(null);
  const [activeAngleIndex, setActiveAngleIndex] = useState(0);

  // Cart state
  const [cart, setCart] = useState<CartEntry[]>(() => loadCartFromStorage());
  const [isCartOpen, setIsCartOpen] = useState(false);

  // Checkout state
  const [customerName, setCustomerName] = useState('');
  const [customerPhone, setCustomerPhone] = useState('');
  const [selectedCityOption, setSelectedCityOption] =
    useState<CityOption | null>(null);
  const [customCity, setCustomCity] = useState('');
  const [deliveryAddress, setDeliveryAddress] = useState('');
  const [contactChannel, setContactChannel] =
    useState<ContactChannel>('whatsapp');
  const [submittingOrder, setSubmittingOrder] = useState(false);
  const [orderError, setOrderError] = useState<string | null>(null);
  const [orderSuccess, setOrderSuccess] = useState(false);

  // Persist cart to localStorage
  useEffect(() => {
    try {
      window.localStorage.setItem(CART_STORAGE_KEY, JSON.stringify(cart));
    } catch {
      // Ignore storage quota errors
    }
  }, [cart]);

  // Debounce search input
  useEffect(() => {
    const timer = window.setTimeout(() => {
      setDebouncedSearch(searchInput);
      setPage(1);
    }, 300);
    return () => window.clearTimeout(timer);
  }, [searchInput]);

  // Load distinct product groups for published products
  useEffect(() => {
    let cancelled = false;

    async function fetchGroups() {
      const { data, error: groupsError } = await supabase
        .from('products')
        .select('group')
        .eq('is_published', true)
        .not('group', 'is', null);

      if (cancelled || groupsError || !data) {
        return;
      }

      const unique = Array.from(
        new Set(
          data
            .map((row) => (typeof row.group === 'string' ? row.group.trim() : ''))
            .filter(Boolean)
        )
      ).sort((a, b) => a.localeCompare(b, 'ru'));

      setGroups(unique);
    }

    void fetchGroups();
    return () => {
      cancelled = true;
    };
  }, []);

  const fetchProducts = useCallback(async () => {
    setLoading(true);
    setError(null);

    try {
      let query = supabase
        .from('products')
        .select(PRODUCT_COLUMNS, { count: 'exact' })
        .eq('is_published', true);

      if (selectedGroup !== 'all') {
        query = query.eq('group', selectedGroup);
      }

      if (inStockOnly) {
        query = query.gt('stock', 0);
      }

      const cleanSearch = sanitizeSearchTerm(debouncedSearch);
      if (cleanSearch) {
        query = query.or(
          `name.ilike.%${cleanSearch}%,sku.ilike.%${cleanSearch}%`
        );
      }

      const from = (page - 1) * PAGE_SIZE;
      const to = from + PAGE_SIZE - 1;

      const { data, count, error: queryError } = await query
        .order('name', { ascending: true })
        .range(from, to);

      if (queryError) {
        throw new Error(queryError.message);
      }

      setProducts((data ?? []) as ProductItem[]);
      setTotalCount(count ?? 0);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Не удалось загрузить каталог товаров.'
      );
    } finally {
      setLoading(false);
    }
  }, [page, selectedGroup, inStockOnly, debouncedSearch]);

  useEffect(() => {
    void fetchProducts();
  }, [fetchProducts]);

  // Close modal / drawer on Escape
  useEffect(() => {
    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === 'Escape') {
        if (activeProduct) {
          setActiveProduct(null);
        } else if (isCartOpen) {
          setIsCartOpen(false);
        }
      }
    }
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [activeProduct, isCartOpen]);

  const totalPages = Math.max(1, Math.ceil(totalCount / PAGE_SIZE));

  const cartQuantityMap = useMemo(() => {
    const map = new Map<string, number>();
    for (const entry of cart) {
      map.set(entry.product.id, entry.quantity);
    }
    return map;
  }, [cart]);

  const cartItemsCount = useMemo(
    () => cart.reduce((sum, entry) => sum + entry.quantity, 0),
    [cart]
  );

  const cartSubtotal = useMemo(
    () =>
      cart.reduce(
        (sum, entry) => sum + entry.product.price * entry.quantity,
        0
      ),
    [cart]
  );

  const hasPreorder = useMemo(
    () =>
      cart.some(
        (entry) =>
          getItemOrderSplit(entry.quantity, entry.product.stock).preorderQty > 0
      ),
    [cart]
  );

  const openProductModal = (product: ProductItem) => {
    setActiveProduct(product);
    setActiveAngleIndex(0);
  };

  const addToCart = (product: ProductItem) => {
    setOrderSuccess(false);
    setCart((prev) => {
      const existing = prev.find((item) => item.product.id === product.id);
      if (existing) {
        if (existing.quantity >= MAX_ITEM_QUANTITY) {
          return prev;
        }
        return prev.map((item) =>
          item.product.id === product.id
            ? {
                product,
                quantity: Math.min(item.quantity + 1, MAX_ITEM_QUANTITY),
              }
            : item
        );
      }
      return [...prev, { product, quantity: 1 }];
    });
  };

  const updateCartQuantity = (productId: string, nextQuantity: number) => {
    setCart((prev) =>
      prev.flatMap((entry) => {
        if (entry.product.id !== productId) {
          return [entry];
        }
        if (nextQuantity <= 0) {
          return [];
        }
        const clamped = Math.min(nextQuantity, MAX_ITEM_QUANTITY);
        return [{ ...entry, quantity: clamped }];
      })
    );
  };

  const removeFromCart = (productId: string) => {
    setCart((prev) => prev.filter((entry) => entry.product.id !== productId));
  };

  const handleGroupChange = (group: string) => {
    setSelectedGroup(group);
    setPage(1);
  };

  const handleInStockChange = (checked: boolean) => {
    setInStockOnly(checked);
    setPage(1);
  };

  const handlePageChange = (nextPage: number) => {
    const clamped = Math.max(1, Math.min(nextPage, totalPages));
    setPage(clamped);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const showAddressField =
    selectedCityOption !== null && selectedCityOption !== 'Самовывоз';

  const handleCityChipClick = (option: CityOption) => {
    setSelectedCityOption((prev) => (prev === option ? null : option));
  };

  const handleOrderSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setOrderError(null);

    if (cart.length === 0) {
      setOrderError('Корзина пуста.');
      return;
    }

    const phone = customerPhone.trim();
    if (!phone) {
      setOrderError('Пожалуйста, укажите номер телефона.');
      return;
    }

    const name = customerName.trim();
    let city: string | null = null;
    if (selectedCityOption === 'Самовывоз') {
      city = 'Самовывоз';
    } else if (selectedCityOption === 'Другой') {
      city = customCity.trim() || null;
    } else if (selectedCityOption !== null) {
      city = selectedCityOption;
    }
    const address = showAddressField ? deliveryAddress.trim() || null : null;

    const payload: OrderInsert = {
      customer_name: name || null,
      customer_phone: phone,
      delivery_city: city,
      delivery_address: address,
      items: cart.map((entry) => {
        const { inStockQty, preorderQty } = getItemOrderSplit(
          entry.quantity,
          entry.product.stock
        );
        return {
          product_id: entry.product.id,
          sku: entry.product.sku,
          name: entry.product.name,
          price: entry.product.price,
          quantity: entry.quantity,
          in_stock_qty: inStockQty,
          preorder_qty: preorderQty,
          is_preorder: preorderQty > 0,
        };
      }),
      subtotal: cartSubtotal,
      status: 'new',
      has_preorder: hasPreorder,
      contact_channel: hasPreorder ? contactChannel : null,
    };

    setSubmittingOrder(true);
    try {
      const { error: insertError } = await supabase
        .from('orders')
        .insert(payload);

      if (insertError) {
        throw new Error(insertError.message);
      }

      setCart([]);
      setCustomerName('');
      setCustomerPhone('');
      setSelectedCityOption(null);
      setCustomCity('');
      setDeliveryAddress('');
      setContactChannel('whatsapp');
      setOrderSuccess(true);
    } catch (err) {
      setOrderError(
        err instanceof Error
          ? `Ошибка оформления заказа: ${err.message}`
          : 'Не удалось оформить заказ. Попробуйте ещё раз.'
      );
    } finally {
      setSubmittingOrder(false);
    }
  };

  const activeAngles = activeProduct ? getProductAngles(activeProduct) : [];
  const currentAngle =
    activeAngles.length > 0
      ? activeAngles[Math.min(activeAngleIndex, activeAngles.length - 1)]
      : null;

  const activeSpecsEntries = useMemo(() => {
    if (!activeProduct?.specs || typeof activeProduct.specs !== 'object') {
      return [];
    }
    return Object.entries(activeProduct.specs).filter(
      ([, val]) => val !== null && val !== undefined && String(val).trim() !== ''
    );
  }, [activeProduct]);

  return (
    <div className="balhar-shop">
      <style>{SHOP_STYLES}</style>

      {/* Header */}
      <header className="balhar-header">
        <div className="balhar-header-inner">
          <div className="balhar-brand">
            <span className="balhar-brand-mark" aria-hidden="true">
              🏺
            </span>
            <div>
              <h1 className="balhar-brand-title">Этномастерская «Балхар»</h1>
              <p className="balhar-brand-subtitle">
                Авторская керамика ручной работы
              </p>
            </div>
          </div>

          <button
            type="button"
            className="balhar-cart-trigger"
            onClick={() => {
              setOrderSuccess(false);
              setIsCartOpen(true);
            }}
            aria-label="Открыть корзину"
          >
            <svg
              width="20"
              height="20"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
              aria-hidden="true"
            >
              <circle cx="9" cy="21" r="1" />
              <circle cx="20" cy="21" r="1" />
              <path d="M1 1h4l2.68 13.39a2 2 0 0 0 2 1.61h9.72a2 2 0 0 0 2-1.61L23 6H6" />
            </svg>
            <span>Корзина</span>
            {cartItemsCount > 0 && (
              <span className="balhar-cart-badge">
                {cartItemsCount} · {formatPrice(cartSubtotal)}
              </span>
            )}
          </button>
        </div>
      </header>

      {/* Main */}
      <main className="balhar-main">
        {/* Filters toolbar */}
        <section className="balhar-toolbar" aria-label="Фильтры каталога">
          <div className="balhar-search-wrap">
            <svg
              className="balhar-search-icon"
              width="18"
              height="18"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
              aria-hidden="true"
            >
              <circle cx="11" cy="11" r="8" />
              <line x1="21" y1="21" x2="16.65" y2="16.65" />
            </svg>
            <input
              type="search"
              className="balhar-search-input"
              placeholder="Поиск по названию или артикулу (SKU)..."
              value={searchInput}
              onChange={(e) => setSearchInput(e.target.value)}
              aria-label="Поиск товаров"
            />
          </div>

          <div className="balhar-filter-controls">
            <select
              className="balhar-select"
              value={selectedGroup}
              onChange={(e) => handleGroupChange(e.target.value)}
              aria-label="Фильтр по категории"
            >
              <option value="all">Все категории</option>
              {groups.map((group) => (
                <option key={group} value={group}>
                  {group}
                </option>
              ))}
            </select>

            <label className="balhar-checkbox-label">
              <input
                type="checkbox"
                checked={inStockOnly}
                onChange={(e) => handleInStockChange(e.target.checked)}
              />
              <span>Только в наличии</span>
            </label>
          </div>
        </section>

        {/* Status bar */}
        <div className="balhar-status-bar">
          <span>
            {loading
              ? 'Загрузка каталога...'
              : `Найдено товаров: ${totalCount}`}
          </span>
          {totalPages > 1 && (
            <span>
              Страница {page} из {totalPages}
            </span>
          )}
        </div>

        {/* Error state */}
        {error && (
          <div className="balhar-alert balhar-alert-error" role="alert">
            <span>{error}</span>
            <button
              type="button"
              className="balhar-btn balhar-btn-secondary"
              onClick={() => void fetchProducts()}
            >
              Повторить
            </button>
          </div>
        )}

        {/* Loading skeleton */}
        {loading ? (
          <div className="balhar-grid" aria-busy="true">
            {Array.from({ length: 8 }).map((_, idx) => (
              <div key={idx} className="balhar-card balhar-skeleton-card">
                <div className="balhar-skeleton-img" />
                <div className="balhar-card-body">
                  <div className="balhar-skeleton-line short" />
                  <div className="balhar-skeleton-line" />
                  <div className="balhar-skeleton-line medium" />
                </div>
              </div>
            ))}
          </div>
        ) : products.length === 0 ? (
          <div className="balhar-empty">
            <p className="balhar-empty-title">Товары не найдены</p>
            <p className="balhar-empty-text">
              Попробуйте изменить поисковый запрос или сбросить фильтры.
            </p>
            {(selectedGroup !== 'all' || inStockOnly || searchInput) && (
              <button
                type="button"
                className="balhar-btn balhar-btn-secondary"
                onClick={() => {
                  setSelectedGroup('all');
                  setInStockOnly(false);
                  setSearchInput('');
                  setDebouncedSearch('');
                  setPage(1);
                }}
              >
                Сбросить фильтры
              </button>
            )}
          </div>
        ) : (
          <div className="balhar-grid">
            {products.map((product) => {
              const primaryImage = getPrimaryImage(product);
              const anglesCount = getProductAngles(product).length;
              const inCartQty = cartQuantityMap.get(product.id) ?? 0;
              const outOfStock = product.stock <= 0;
              const reachedMaxLimit = inCartQty >= MAX_ITEM_QUANTITY;

              return (
                <article key={product.id} className="balhar-card">
                  <button
                    type="button"
                    className="balhar-card-media"
                    onClick={() => openProductModal(product)}
                    aria-label={`Подробнее о товаре ${product.name}`}
                  >
                    {primaryImage ? (
                      <img
                        src={primaryImage}
                        alt={product.name}
                        loading="lazy"
                        className="balhar-card-img"
                      />
                    ) : (
                      <div className="balhar-img-placeholder">Нет фото</div>
                    )}
                    {anglesCount > 1 && (
                      <span className="balhar-angles-pill">
                        {anglesCount} ракурса
                      </span>
                    )}
                  </button>

                  <div className="balhar-card-body">
                    <div className="balhar-card-meta">
                      {product.group && (
                        <span className="balhar-group-tag">{product.group}</span>
                      )}
                      {product.sku && (
                        <span className="balhar-sku">Арт. {product.sku}</span>
                      )}
                    </div>

                    <h2 className="balhar-card-title">
                      <button
                        type="button"
                        className="balhar-card-title-btn"
                        onClick={() => openProductModal(product)}
                      >
                        {product.name}
                      </button>
                    </h2>

                    <div className="balhar-card-footer">
                      <div>
                        <div className="balhar-price">
                          {formatPrice(product.price)}
                        </div>
                        <div
                          className={`balhar-stock ${
                            outOfStock ? 'is-preorder' : ''
                          }`}
                        >
                          {outOfStock
                            ? 'Нет в наличии · Под заказ'
                            : `В наличии: ${product.stock} шт.`}
                        </div>
                      </div>

                      {inCartQty > 0 ? (
                        <div className="balhar-qty-inline">
                          <button
                            type="button"
                            className="balhar-qty-btn"
                            onClick={() =>
                              updateCartQuantity(product.id, inCartQty - 1)
                            }
                            aria-label="Уменьшить количество"
                          >
                            −
                          </button>
                          <span className="balhar-qty-value">{inCartQty}</span>
                          <button
                            type="button"
                            className="balhar-qty-btn"
                            disabled={reachedMaxLimit}
                            onClick={() =>
                              updateCartQuantity(product.id, inCartQty + 1)
                            }
                            aria-label="Увеличить количество"
                          >
                            +
                          </button>
                        </div>
                      ) : (
                        <button
                          type="button"
                          className={`balhar-btn ${
                            outOfStock
                              ? 'balhar-btn-preorder'
                              : 'balhar-btn-primary'
                          }`}
                          onClick={() => addToCart(product)}
                        >
                          {outOfStock ? 'Под заказ' : 'В корзину'}
                        </button>
                      )}
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        )}

        {/* Pagination */}
        {totalPages > 1 && !loading && (
          <nav className="balhar-pagination" aria-label="Пагинация каталога">
            <button
              type="button"
              className="balhar-btn balhar-btn-secondary"
              disabled={page <= 1}
              onClick={() => handlePageChange(page - 1)}
            >
              Назад
            </button>
            <span className="balhar-pagination-info">
              Страница {page} из {totalPages}
            </span>
            <button
              type="button"
              className="balhar-btn balhar-btn-secondary"
              disabled={page >= totalPages}
              onClick={() => handlePageChange(page + 1)}
            >
              Вперёд
            </button>
          </nav>
        )}
      </main>

      {/* Product Detail Modal */}
      {activeProduct && (
        <div
          className="balhar-backdrop"
          role="dialog"
          aria-modal="true"
          aria-labelledby="balhar-modal-title"
          onClick={() => setActiveProduct(null)}
        >
          <div
            className="balhar-modal"
            onClick={(e) => e.stopPropagation()}
          >
            <button
              type="button"
              className="balhar-close-btn"
              onClick={() => setActiveProduct(null)}
              aria-label="Закрыть окно товара"
            >
              ✕
            </button>

            <div className="balhar-modal-grid">
              {/* Gallery */}
              <div className="balhar-gallery">
                <div className="balhar-gallery-stage">
                  {currentAngle ? (
                    <img
                      src={currentAngle.url}
                      alt={
                        currentAngle.label
                          ? `${activeProduct.name} — ${currentAngle.label}`
                          : activeProduct.name
                      }
                      className="balhar-gallery-main-img"
                    />
                  ) : (
                    <div className="balhar-img-placeholder">
                      Изображение отсутствует
                    </div>
                  )}

                  {activeAngles.length > 1 && (
                    <>
                      <button
                        type="button"
                        className="balhar-gallery-nav prev"
                        onClick={() =>
                          setActiveAngleIndex((prev) =>
                            prev === 0 ? activeAngles.length - 1 : prev - 1
                          )
                        }
                        aria-label="Предыдущий ракурс"
                      >
                        ‹
                      </button>
                      <button
                        type="button"
                        className="balhar-gallery-nav next"
                        onClick={() =>
                          setActiveAngleIndex((prev) =>
                            prev === activeAngles.length - 1 ? 0 : prev + 1
                          )
                        }
                        aria-label="Следующий ракурс"
                      >
                        ›
                      </button>
                    </>
                  )}
                </div>

                {currentAngle?.label && (
                  <div className="balhar-angle-caption">
                    Ракурс: {currentAngle.label}
                  </div>
                )}

                {activeAngles.length > 1 && (
                  <div className="balhar-thumbs">
                    {activeAngles.map((angle, idx) => (
                      <button
                        key={`${angle.url}-${idx}`}
                        type="button"
                        className={`balhar-thumb-btn ${
                          idx === activeAngleIndex ? 'is-active' : ''
                        }`}
                        onClick={() => setActiveAngleIndex(idx)}
                        title={angle.label || `Ракурс ${idx + 1}`}
                      >
                        <img
                          src={angle.url}
                          alt={angle.label || `Ракурс ${idx + 1}`}
                        />
                        {angle.label && (
                          <span className="balhar-thumb-label">
                            {angle.label}
                          </span>
                        )}
                      </button>
                    ))}
                  </div>
                )}
              </div>

              {/* Info */}
              <div className="balhar-modal-info">
                <div className="balhar-card-meta">
                  {activeProduct.group && (
                    <span className="balhar-group-tag">
                      {activeProduct.group}
                    </span>
                  )}
                  {activeProduct.sku && (
                    <span className="balhar-sku">Арт. {activeProduct.sku}</span>
                  )}
                </div>

                <h2 id="balhar-modal-title" className="balhar-modal-title">
                  {activeProduct.name}
                </h2>

                <div className="balhar-modal-price-row">
                  <span className="balhar-modal-price">
                    {formatPrice(activeProduct.price)}
                  </span>
                  <span
                    className={`balhar-stock ${
                      activeProduct.stock <= 0 ? 'is-preorder' : ''
                    }`}
                  >
                    {activeProduct.stock <= 0
                      ? 'Нет в наличии · Под заказ'
                      : `В наличии: ${activeProduct.stock} шт.`}
                  </span>
                </div>

                {activeProduct.description && (
                  <div className="balhar-modal-section">
                    <h3>Описание</h3>
                    <p className="balhar-description">
                      {activeProduct.description}
                    </p>
                  </div>
                )}

                {activeSpecsEntries.length > 0 && (
                  <div className="balhar-modal-section">
                    <h3>Характеристики</h3>
                    <dl className="balhar-specs-list">
                      {activeSpecsEntries.map(([key, value]) => (
                        <div key={key} className="balhar-spec-row">
                          <dt>{key}</dt>
                          <dd>{formatSpecValue(value)}</dd>
                        </div>
                      ))}
                    </dl>
                  </div>
                )}

                <div className="balhar-modal-actions">
                  {(() => {
                    const inCartQty =
                      cartQuantityMap.get(activeProduct.id) ?? 0;
                    const outOfStock = activeProduct.stock <= 0;
                    const reachedMaxLimit = inCartQty >= MAX_ITEM_QUANTITY;
                    const { inStockQty, preorderQty } = getItemOrderSplit(
                      inCartQty,
                      activeProduct.stock
                    );

                    if (inCartQty > 0) {
                      return (
                        <div className="balhar-modal-cart-wrap">
                          <div className="balhar-modal-cart-controls">
                            <div className="balhar-qty-inline">
                              <button
                                type="button"
                                className="balhar-qty-btn"
                                onClick={() =>
                                  updateCartQuantity(
                                    activeProduct.id,
                                    inCartQty - 1
                                  )
                                }
                                aria-label="Уменьшить количество"
                              >
                                −
                              </button>
                              <span className="balhar-qty-value">
                                {inCartQty}
                              </span>
                              <button
                                type="button"
                                className="balhar-qty-btn"
                                disabled={reachedMaxLimit}
                                onClick={() =>
                                  updateCartQuantity(
                                    activeProduct.id,
                                    inCartQty + 1
                                  )
                                }
                                aria-label="Увеличить количество"
                              >
                                +
                              </button>
                            </div>
                            <button
                              type="button"
                              className="balhar-btn balhar-btn-secondary"
                              onClick={() => {
                                setActiveProduct(null);
                                setIsCartOpen(true);
                              }}
                            >
                              Перейти в корзину
                            </button>
                          </div>
                          {preorderQty > 0 && (
                            <div className="balhar-preorder-note">
                              {formatPreorderNote(inStockQty, preorderQty)}
                            </div>
                          )}
                          {reachedMaxLimit && (
                            <div className="balhar-stock-limit-note">
                              Максимум {MAX_ITEM_QUANTITY} шт. на позицию
                            </div>
                          )}
                        </div>
                      );
                    }

                    return (
                      <button
                        type="button"
                        className={`balhar-btn balhar-btn-lg ${
                          outOfStock
                            ? 'balhar-btn-preorder'
                            : 'balhar-btn-primary'
                        }`}
                        onClick={() => addToCart(activeProduct)}
                      >
                        {outOfStock ? 'Под заказ' : 'Добавить в корзину'}
                      </button>
                    );
                  })()}
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Cart Drawer */}
      {isCartOpen && (
        <div
          className="balhar-backdrop balhar-drawer-backdrop"
          role="dialog"
          aria-modal="true"
          aria-labelledby="balhar-cart-title"
          onClick={() => setIsCartOpen(false)}
        >
          <aside
            className="balhar-drawer"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="balhar-drawer-header">
              <h2 id="balhar-cart-title">Корзина</h2>
              <button
                type="button"
                className="balhar-close-btn static"
                onClick={() => setIsCartOpen(false)}
                aria-label="Закрыть корзину"
              >
                ✕
              </button>
            </div>

            <div className="balhar-drawer-body">
              {orderSuccess ? (
                <div className="balhar-order-success">
                  <div className="balhar-success-icon" aria-hidden="true">
                    ✓
                  </div>
                  <h3>Заказ успешно оформлен!</h3>
                  <p>
                    Мы получили вашу заявку и скоро свяжемся с вами для
                    подтверждения доставки.
                  </p>
                  <button
                    type="button"
                    className="balhar-btn balhar-btn-primary"
                    onClick={() => {
                      setOrderSuccess(false);
                      setIsCartOpen(false);
                    }}
                  >
                    Вернуться к покупкам
                  </button>
                </div>
              ) : cart.length === 0 ? (
                <div className="balhar-empty-cart">
                  <p>Ваша корзина пока пуста.</p>
                  <button
                    type="button"
                    className="balhar-btn balhar-btn-secondary"
                    onClick={() => setIsCartOpen(false)}
                  >
                    Выбрать изделия
                  </button>
                </div>
              ) : (
                <>
                  <ul className="balhar-cart-list">
                    {cart.map((entry) => {
                      const thumb = getPrimaryImage(entry.product);
                      const atLimit = entry.quantity >= MAX_ITEM_QUANTITY;
                      const { inStockQty, preorderQty } = getItemOrderSplit(
                        entry.quantity,
                        entry.product.stock
                      );

                      return (
                        <li
                          key={entry.product.id}
                          className="balhar-cart-item"
                        >
                          <div className="balhar-cart-item-img">
                            {thumb ? (
                              <img src={thumb} alt={entry.product.name} />
                            ) : (
                              <span>—</span>
                            )}
                          </div>

                          <div className="balhar-cart-item-info">
                            <div className="balhar-cart-item-top">
                              <span className="balhar-cart-item-name">
                                {entry.product.name}
                              </span>
                              <button
                                type="button"
                                className="balhar-remove-btn"
                                onClick={() => removeFromCart(entry.product.id)}
                                aria-label={`Удалить ${entry.product.name}`}
                              >
                                Удалить
                              </button>
                            </div>

                            {entry.product.sku && (
                              <div className="balhar-sku">
                                Арт. {entry.product.sku}
                              </div>
                            )}

                            <div className="balhar-cart-item-bottom">
                              <div className="balhar-qty-inline">
                                <button
                                  type="button"
                                  className="balhar-qty-btn"
                                  onClick={() =>
                                    updateCartQuantity(
                                      entry.product.id,
                                      entry.quantity - 1
                                    )
                                  }
                                  aria-label="Уменьшить количество"
                                >
                                  −
                                </button>
                                <span className="balhar-qty-value">
                                  {entry.quantity}
                                </span>
                                <button
                                  type="button"
                                  className="balhar-qty-btn"
                                  disabled={atLimit}
                                  onClick={() =>
                                    updateCartQuantity(
                                      entry.product.id,
                                      entry.quantity + 1
                                    )
                                  }
                                  aria-label="Увеличить количество"
                                >
                                  +
                                </button>
                              </div>

                              <div className="balhar-cart-item-price">
                                {formatPrice(
                                  entry.product.price * entry.quantity
                                )}
                              </div>
                            </div>

                            {preorderQty > 0 && (
                              <div className="balhar-preorder-note">
                                {formatPreorderNote(inStockQty, preorderQty)}
                              </div>
                            )}

                            {atLimit && (
                              <div className="balhar-stock-limit-note">
                                Максимум {MAX_ITEM_QUANTITY} шт. на позицию
                              </div>
                            )}
                          </div>
                        </li>
                      );
                    })}
                  </ul>

                  <div className="balhar-cart-summary">
                    <span>Итого ({cartItemsCount} шт.)</span>
                    <strong>{formatPrice(cartSubtotal)}</strong>
                  </div>

                  <form
                    className="balhar-checkout-form"
                    onSubmit={(e) => void handleOrderSubmit(e)}
                  >
                    <h3>Оформление заказа</h3>

                    {orderError && (
                      <div
                        className="balhar-alert balhar-alert-error"
                        role="alert"
                      >
                        {orderError}
                      </div>
                    )}

                    <label className="balhar-field">
                      <span>Телефон *</span>
                      <input
                        type="tel"
                        required
                        autoComplete="tel"
                        aria-describedby="balhar-phone-hint"
                        value={customerPhone}
                        onChange={(e) => setCustomerPhone(e.target.value)}
                        placeholder="+7 (999) 000-00-00"
                      />
                      <span id="balhar-phone-hint" className="balhar-field-hint">
                        Перезвоним или напишем, чтобы уточнить детали и
                        доставку.
                      </span>
                    </label>

                    <label className="balhar-field">
                      <span>Имя (необязательно)</span>
                      <input
                        type="text"
                        autoComplete="name"
                        value={customerName}
                        onChange={(e) => setCustomerName(e.target.value)}
                        placeholder="Например, Аминат"
                      />
                    </label>

                    <fieldset className="balhar-city-fieldset">
                      <legend>Получение / город (необязательно)</legend>
                      <div className="balhar-city-chips">
                        {CITY_OPTIONS.map((option) => {
                          const isActive = selectedCityOption === option;
                          return (
                            <button
                              key={option}
                              type="button"
                              className={`balhar-city-chip ${
                                isActive ? 'is-active' : ''
                              }`}
                              aria-pressed={isActive}
                              onClick={() => handleCityChipClick(option)}
                            >
                              {option}
                            </button>
                          );
                        })}
                      </div>
                    </fieldset>

                    {selectedCityOption === 'Другой' && (
                      <label className="balhar-field">
                        <span>Укажите город</span>
                        <input
                          type="text"
                          autoComplete="address-level2"
                          value={customCity}
                          onChange={(e) => setCustomCity(e.target.value)}
                          placeholder="Например, Москва"
                        />
                      </label>
                    )}

                    {showAddressField && (
                      <label className="balhar-field">
                        <span>
                          Адрес доставки или пункт выдачи (необязательно)
                        </span>
                        <textarea
                          rows={2}
                          autoComplete="street-address"
                          value={deliveryAddress}
                          onChange={(e) => setDeliveryAddress(e.target.value)}
                          placeholder="Улица, дом, квартира или адрес ПВЗ"
                        />
                      </label>
                    )}

                    {hasPreorder && (
                      <div className="balhar-preorder-box">
                        <p className="balhar-preorder-box-text">
                          В заказе есть изделия под заказ. Мы свяжемся с вами,
                          назовём примерные сроки готовности и уточним условия
                          (с предоплатой или без). Когда заказ будет готов,
                          сообщим выбранным способом.
                        </p>
                        <fieldset className="balhar-channel-fieldset">
                          <legend>Удобный способ связи</legend>
                          <div className="balhar-channel-toggle">
                            <label
                              className={`balhar-channel-option ${
                                contactChannel === 'whatsapp' ? 'is-active' : ''
                              }`}
                            >
                              <input
                                type="radio"
                                name="contact_channel"
                                value="whatsapp"
                                checked={contactChannel === 'whatsapp'}
                                onChange={() => setContactChannel('whatsapp')}
                              />
                              <span>WhatsApp</span>
                            </label>
                            <label
                              className={`balhar-channel-option ${
                                contactChannel === 'phone' ? 'is-active' : ''
                              }`}
                            >
                              <input
                                type="radio"
                                name="contact_channel"
                                value="phone"
                                checked={contactChannel === 'phone'}
                                onChange={() => setContactChannel('phone')}
                              />
                              <span>Телефон</span>
                            </label>
                          </div>
                        </fieldset>
                      </div>
                    )}

                    <button
                      type="submit"
                      className="balhar-btn balhar-btn-primary balhar-btn-lg"
                      disabled={submittingOrder}
                    >
                      {submittingOrder
                        ? 'Отправка заказа...'
                        : `Оформить заказ на ${formatPrice(cartSubtotal)}`}
                    </button>
                  </form>
                </>
              )}
            </div>
          </aside>
        </div>
      )}
    </div>
  );
}

export default ShopView;

const SHOP_STYLES = `
.balhar-shop {
  --b-bg: #faf7f2;
  --b-surface: #ffffff;
  --b-surface-alt: #f3ede4;
  --b-ink: #241e1a;
  --b-muted: #6f655d;
  --b-border: #e6dfd5;
  --b-accent: #a64b2a;
  --b-accent-hover: #8c3b1e;
  --b-danger: #b42318;
  --b-success: #166534;
  min-height: 100vh;
  background: var(--b-bg);
  color: var(--b-ink);
  font-family: system-ui, -apple-system, 'Segoe UI', Roboto, sans-serif;
  text-align: left;
}

.balhar-shop *,
.balhar-shop *::before,
.balhar-shop *::after {
  box-sizing: border-box;
}

.balhar-header {
  position: sticky;
  top: 0;
  z-index: 20;
  background: rgba(250, 247, 242, 0.94);
  backdrop-filter: blur(8px);
  border-bottom: 1px solid var(--b-border);
}

.balhar-header-inner {
  max-width: 1280px;
  margin: 0 auto;
  padding: 14px 20px;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16px;
}

.balhar-brand {
  display: flex;
  align-items: center;
  gap: 12px;
}

.balhar-brand-mark {
  font-size: 28px;
  line-height: 1;
}

.balhar-brand-title {
  margin: 0;
  font-size: 20px;
  font-weight: 700;
  color: var(--b-ink);
  letter-spacing: -0.01em;
}

.balhar-brand-subtitle {
  margin: 2px 0 0;
  font-size: 13px;
  color: var(--b-muted);
}

.balhar-cart-trigger {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  padding: 10px 16px;
  border-radius: 999px;
  border: 1px solid var(--b-border);
  background: var(--b-surface);
  color: var(--b-ink);
  font-size: 14px;
  font-weight: 600;
  cursor: pointer;
  transition: border-color 0.15s ease, box-shadow 0.15s ease;
}

.balhar-cart-trigger:hover {
  border-color: var(--b-accent);
  box-shadow: 0 2px 8px rgba(36, 30, 26, 0.08);
}

.balhar-cart-badge {
  padding: 2px 8px;
  border-radius: 999px;
  background: var(--b-accent);
  color: #fff;
  font-size: 12px;
  font-weight: 600;
}

.balhar-main {
  max-width: 1280px;
  margin: 0 auto;
  padding: 24px 20px 48px;
}

.balhar-toolbar {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  margin-bottom: 16px;
}

.balhar-search-wrap {
  position: relative;
  flex: 1 1 280px;
  max-width: 460px;
}

.balhar-search-icon {
  position: absolute;
  left: 12px;
  top: 50%;
  transform: translateY(-50%);
  color: var(--b-muted);
  pointer-events: none;
}

.balhar-search-input {
  width: 100%;
  padding: 10px 14px 10px 38px;
  border: 1px solid var(--b-border);
  border-radius: 10px;
  background: var(--b-surface);
  color: var(--b-ink);
  font-size: 14px;
}

.balhar-search-input:focus {
  outline: 2px solid rgba(166, 75, 42, 0.25);
  border-color: var(--b-accent);
}

.balhar-filter-controls {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 12px;
}

.balhar-select {
  padding: 10px 14px;
  border: 1px solid var(--b-border);
  border-radius: 10px;
  background: var(--b-surface);
  color: var(--b-ink);
  font-size: 14px;
  cursor: pointer;
}

.balhar-checkbox-label {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  padding: 9px 14px;
  border: 1px solid var(--b-border);
  border-radius: 10px;
  background: var(--b-surface);
  font-size: 14px;
  cursor: pointer;
  user-select: none;
}

.balhar-checkbox-label input {
  accent-color: var(--b-accent);
  width: 16px;
  height: 16px;
}

.balhar-status-bar {
  display: flex;
  justify-content: space-between;
  align-items: center;
  font-size: 13px;
  color: var(--b-muted);
  margin-bottom: 16px;
}

.balhar-alert {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  padding: 12px 16px;
  border-radius: 10px;
  margin-bottom: 16px;
  font-size: 14px;
}

.balhar-alert-error {
  background: #fef3f2;
  border: 1px solid #fecdca;
  color: var(--b-danger);
}

.balhar-grid {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: 20px;
}

@media (max-width: 1100px) {
  .balhar-grid {
    grid-template-columns: repeat(3, minmax(0, 1fr));
  }
}

@media (max-width: 780px) {
  .balhar-grid {
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 14px;
  }
}

@media (max-width: 500px) {
  .balhar-grid {
    grid-template-columns: 1fr;
  }
}

.balhar-card {
  display: flex;
  flex-direction: column;
  background: var(--b-surface);
  border: 1px solid var(--b-border);
  border-radius: 14px;
  overflow: hidden;
  transition: transform 0.15s ease, box-shadow 0.15s ease;
}

.balhar-card:hover {
  transform: translateY(-2px);
  box-shadow: 0 10px 24px rgba(36, 30, 26, 0.08);
}

.balhar-card-media {
  position: relative;
  display: block;
  width: 100%;
  aspect-ratio: 4 / 3;
  padding: 0;
  border: none;
  background: var(--b-surface-alt);
  cursor: pointer;
  overflow: hidden;
}

.balhar-card-img {
  width: 100%;
  height: 100%;
  object-fit: cover;
  display: block;
}

.balhar-img-placeholder {
  width: 100%;
  height: 100%;
  display: flex;
  align-items: center;
  justify-content: center;
  color: var(--b-muted);
  font-size: 13px;
}

.balhar-angles-pill {
  position: absolute;
  right: 10px;
  bottom: 10px;
  padding: 4px 8px;
  border-radius: 999px;
  background: rgba(36, 30, 26, 0.72);
  color: #fff;
  font-size: 11px;
  font-weight: 600;
}

.balhar-card-body {
  padding: 14px;
  display: flex;
  flex-direction: column;
  flex: 1;
  gap: 8px;
}

.balhar-card-meta {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px;
}

.balhar-group-tag {
  padding: 2px 8px;
  border-radius: 6px;
  background: var(--b-surface-alt);
  color: var(--b-accent);
  font-size: 11px;
  font-weight: 600;
}

.balhar-sku {
  font-size: 12px;
  color: var(--b-muted);
}

.balhar-card-title {
  margin: 0;
  font-size: 16px;
  line-height: 1.35;
  font-weight: 600;
}

.balhar-card-title-btn {
  padding: 0;
  border: none;
  background: none;
  color: var(--b-ink);
  font: inherit;
  text-align: left;
  cursor: pointer;
}

.balhar-card-title-btn:hover {
  color: var(--b-accent);
}

.balhar-card-footer {
  margin-top: auto;
  padding-top: 8px;
  display: flex;
  align-items: flex-end;
  justify-content: space-between;
  gap: 10px;
}

.balhar-price {
  font-size: 17px;
  font-weight: 700;
  color: var(--b-ink);
}

.balhar-stock {
  font-size: 12px;
  color: var(--b-success);
  margin-top: 2px;
}

.balhar-stock.is-empty {
  color: var(--b-muted);
}

.balhar-stock.is-preorder {
  display: inline-block;
  margin-top: 4px;
  padding: 2px 8px;
  border-radius: 6px;
  background: #fef3c7;
  color: #92400e;
  font-size: 11px;
  font-weight: 600;
}

.balhar-btn {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  padding: 8px 14px;
  border-radius: 9px;
  border: 1px solid transparent;
  font-size: 13px;
  font-weight: 600;
  cursor: pointer;
  transition: background-color 0.15s ease, border-color 0.15s ease;
}

.balhar-btn:disabled {
  opacity: 0.5;
  cursor: not-allowed;
}

.balhar-btn-primary {
  background: var(--b-accent);
  color: #fff;
}

.balhar-btn-primary:hover:not(:disabled) {
  background: var(--b-accent-hover);
}

.balhar-btn-preorder {
  background: #92400e;
  color: #fff;
}

.balhar-btn-preorder:hover:not(:disabled) {
  background: #78350f;
}

.balhar-btn-secondary {
  background: var(--b-surface);
  border-color: var(--b-border);
  color: var(--b-ink);
}

.balhar-btn-secondary:hover:not(:disabled) {
  border-color: var(--b-accent);
}

.balhar-btn-lg {
  width: 100%;
  padding: 12px 18px;
  font-size: 15px;
}

.balhar-qty-inline {
  display: inline-flex;
  align-items: center;
  border: 1px solid var(--b-border);
  border-radius: 9px;
  overflow: hidden;
  background: var(--b-surface);
}

.balhar-qty-btn {
  width: 30px;
  height: 30px;
  border: none;
  background: var(--b-surface-alt);
  color: var(--b-ink);
  font-size: 16px;
  font-weight: 600;
  cursor: pointer;
}

.balhar-qty-btn:disabled {
  opacity: 0.4;
  cursor: not-allowed;
}

.balhar-qty-value {
  min-width: 28px;
  text-align: center;
  font-size: 13px;
  font-weight: 600;
}

.balhar-pagination {
  margin-top: 28px;
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 16px;
}

.balhar-pagination-info {
  font-size: 14px;
  color: var(--b-muted);
}

.balhar-empty {
  text-align: center;
  padding: 48px 20px;
  background: var(--b-surface);
  border: 1px solid var(--b-border);
  border-radius: 14px;
}

.balhar-empty-title {
  margin: 0 0 6px;
  font-size: 18px;
  font-weight: 600;
}

.balhar-empty-text {
  margin: 0 0 16px;
  font-size: 14px;
  color: var(--b-muted);
}

/* Skeleton */
.balhar-skeleton-card {
  pointer-events: none;
}

.balhar-skeleton-img {
  aspect-ratio: 4 / 3;
  background: var(--b-surface-alt);
}

.balhar-skeleton-line {
  height: 14px;
  border-radius: 6px;
  background: var(--b-surface-alt);
}

.balhar-skeleton-line.short {
  width: 45%;
}

.balhar-skeleton-line.medium {
  width: 70%;
}

/* Modal & Drawer */
.balhar-backdrop {
  position: fixed;
  inset: 0;
  z-index: 50;
  background: rgba(24, 18, 14, 0.56);
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 20px;
}

.balhar-drawer-backdrop {
  justify-content: flex-end;
  padding: 0;
}

.balhar-modal {
  position: relative;
  width: 100%;
  max-width: 920px;
  max-height: 90vh;
  overflow-y: auto;
  background: var(--b-surface);
  border-radius: 16px;
  padding: 24px;
  box-shadow: 0 20px 50px rgba(0, 0, 0, 0.25);
}

.balhar-close-btn {
  position: absolute;
  top: 14px;
  right: 14px;
  width: 34px;
  height: 34px;
  border-radius: 999px;
  border: 1px solid var(--b-border);
  background: var(--b-surface);
  color: var(--b-ink);
  font-size: 15px;
  cursor: pointer;
  z-index: 2;
}

.balhar-close-btn.static {
  position: static;
}

.balhar-modal-grid {
  display: grid;
  grid-template-columns: 1.05fr 1fr;
  gap: 24px;
}

@media (max-width: 760px) {
  .balhar-modal-grid {
    grid-template-columns: 1fr;
  }
}

.balhar-gallery-stage {
  position: relative;
  aspect-ratio: 4 / 3;
  background: var(--b-surface-alt);
  border-radius: 12px;
  overflow: hidden;
}

.balhar-gallery-main-img {
  width: 100%;
  height: 100%;
  object-fit: contain;
  display: block;
}

.balhar-gallery-nav {
  position: absolute;
  top: 50%;
  transform: translateY(-50%);
  width: 36px;
  height: 36px;
  border-radius: 999px;
  border: none;
  background: rgba(36, 30, 26, 0.65);
  color: #fff;
  font-size: 22px;
  line-height: 1;
  cursor: pointer;
}

.balhar-gallery-nav.prev {
  left: 10px;
}

.balhar-gallery-nav.next {
  right: 10px;
}

.balhar-angle-caption {
  margin-top: 8px;
  font-size: 13px;
  color: var(--b-muted);
}

.balhar-thumbs {
  margin-top: 10px;
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(76px, 1fr));
  gap: 8px;
}

.balhar-thumb-btn {
  padding: 4px;
  border: 2px solid var(--b-border);
  border-radius: 8px;
  background: var(--b-surface);
  cursor: pointer;
  text-align: center;
}

.balhar-thumb-btn.is-active {
  border-color: var(--b-accent);
}

.balhar-thumb-btn img {
  width: 100%;
  height: 52px;
  object-fit: cover;
  border-radius: 4px;
  display: block;
}

.balhar-thumb-label {
  display: block;
  margin-top: 4px;
  font-size: 11px;
  color: var(--b-muted);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.balhar-modal-info {
  display: flex;
  flex-direction: column;
  gap: 14px;
}

.balhar-modal-title {
  margin: 0;
  font-size: 22px;
  line-height: 1.25;
}

.balhar-modal-price-row {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  gap: 12px;
  padding-bottom: 12px;
  border-bottom: 1px solid var(--b-border);
}

.balhar-modal-price {
  font-size: 24px;
  font-weight: 700;
}

.balhar-modal-section h3 {
  margin: 0 0 6px;
  font-size: 14px;
  font-weight: 700;
  text-transform: uppercase;
  letter-spacing: 0.04em;
  color: var(--b-muted);
}

.balhar-description {
  margin: 0;
  font-size: 14px;
  line-height: 1.55;
  white-space: pre-line;
}

.balhar-specs-list {
  margin: 0;
  display: flex;
  flex-direction: column;
  gap: 6px;
}

.balhar-spec-row {
  display: flex;
  justify-content: space-between;
  gap: 12px;
  font-size: 14px;
  padding: 6px 0;
  border-bottom: 1px dashed var(--b-border);
}

.balhar-spec-row dt {
  color: var(--b-muted);
}

.balhar-spec-row dd {
  margin: 0;
  font-weight: 600;
  text-align: right;
}

.balhar-modal-actions {
  margin-top: auto;
  padding-top: 8px;
}

.balhar-modal-cart-wrap {
  display: flex;
  flex-direction: column;
  gap: 6px;
}

.balhar-modal-cart-controls {
  display: flex;
  align-items: center;
  gap: 12px;
}

/* Cart Drawer */
.balhar-drawer {
  width: 100%;
  max-width: 440px;
  height: 100%;
  background: var(--b-surface);
  display: flex;
  flex-direction: column;
  box-shadow: -10px 0 30px rgba(0, 0, 0, 0.2);
}

.balhar-drawer-header {
  padding: 16px 20px;
  border-bottom: 1px solid var(--b-border);
  display: flex;
  align-items: center;
  justify-content: space-between;
}

.balhar-drawer-header h2 {
  margin: 0;
  font-size: 18px;
}

.balhar-drawer-body {
  padding: 20px;
  overflow-y: auto;
  flex: 1;
  display: flex;
  flex-direction: column;
  gap: 18px;
}

.balhar-cart-list {
  list-style: none;
  margin: 0;
  padding: 0;
  display: flex;
  flex-direction: column;
  gap: 14px;
}

.balhar-cart-item {
  display: flex;
  gap: 12px;
  padding-bottom: 14px;
  border-bottom: 1px solid var(--b-border);
}

.balhar-cart-item-img {
  width: 64px;
  height: 64px;
  border-radius: 8px;
  background: var(--b-surface-alt);
  overflow: hidden;
  flex-shrink: 0;
  display: flex;
  align-items: center;
  justify-content: center;
}

.balhar-cart-item-img img {
  width: 100%;
  height: 100%;
  object-fit: cover;
}

.balhar-cart-item-info {
  flex: 1;
  min-width: 0;
}

.balhar-cart-item-top {
  display: flex;
  justify-content: space-between;
  gap: 8px;
}

.balhar-cart-item-name {
  font-size: 14px;
  font-weight: 600;
}

.balhar-remove-btn {
  padding: 0;
  border: none;
  background: none;
  color: var(--b-muted);
  font-size: 12px;
  cursor: pointer;
  flex-shrink: 0;
}

.balhar-remove-btn:hover {
  color: var(--b-danger);
}

.balhar-cart-item-bottom {
  margin-top: 8px;
  display: flex;
  align-items: center;
  justify-content: space-between;
}

.balhar-cart-item-price {
  font-size: 14px;
  font-weight: 700;
}

.balhar-stock-limit-note {
  margin-top: 6px;
  font-size: 11px;
  color: var(--b-muted);
}

.balhar-preorder-note {
  margin-top: 6px;
  display: inline-block;
  padding: 2px 8px;
  border-radius: 6px;
  background: #fef3c7;
  color: #92400e;
  font-size: 11px;
  font-weight: 600;
}

.balhar-preorder-box {
  padding: 12px 14px;
  border-radius: 10px;
  background: #fffbeb;
  border: 1px solid #fde68a;
  display: flex;
  flex-direction: column;
  gap: 10px;
}

.balhar-preorder-box-text {
  margin: 0;
  font-size: 12.5px;
  line-height: 1.45;
  color: #78350f;
}

.balhar-channel-fieldset {
  margin: 0;
  padding: 0;
  border: none;
}

.balhar-channel-fieldset legend {
  padding: 0;
  margin-bottom: 6px;
  font-size: 12.5px;
  font-weight: 600;
  color: var(--b-ink);
}

.balhar-channel-toggle {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 8px;
}

.balhar-channel-option {
  position: relative;
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 6px;
  padding: 8px 10px;
  border: 1px solid #fcd34d;
  border-radius: 8px;
  background: #fff;
  color: var(--b-ink);
  font-size: 13px;
  font-weight: 600;
  cursor: pointer;
  transition: background-color 0.15s ease, border-color 0.15s ease;
}

.balhar-channel-option input {
  position: absolute;
  opacity: 0;
  pointer-events: none;
}

.balhar-channel-option.is-active {
  background: #92400e;
  border-color: #92400e;
  color: #fff;
}

.balhar-channel-option:focus-within {
  outline: 2px solid rgba(146, 64, 14, 0.35);
  outline-offset: 1px;
}

.balhar-cart-summary {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 12px 14px;
  background: var(--b-surface-alt);
  border-radius: 10px;
  font-size: 16px;
}

.balhar-checkout-form {
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.balhar-checkout-form h3 {
  margin: 0;
  font-size: 16px;
}

.balhar-field {
  display: flex;
  flex-direction: column;
  gap: 5px;
  font-size: 13px;
  font-weight: 600;
}

.balhar-field input,
.balhar-field textarea {
  padding: 9px 12px;
  border: 1px solid var(--b-border);
  border-radius: 8px;
  font: inherit;
  font-weight: 400;
  color: var(--b-ink);
  background: var(--b-surface);
}

.balhar-field input:focus,
.balhar-field textarea:focus {
  outline: 2px solid rgba(166, 75, 42, 0.25);
  border-color: var(--b-accent);
}

.balhar-field-hint {
  font-size: 12px;
  font-weight: 400;
  line-height: 1.4;
  color: var(--b-muted);
}

.balhar-city-fieldset {
  margin: 0;
  padding: 0;
  border: none;
}

.balhar-city-fieldset legend {
  padding: 0;
  margin-bottom: 6px;
  font-size: 13px;
  font-weight: 600;
  color: var(--b-ink);
}

.balhar-city-chips {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
}

.balhar-city-chip {
  padding: 7px 12px;
  border-radius: 999px;
  border: 1px solid var(--b-border);
  background: var(--b-surface);
  color: var(--b-ink);
  font: inherit;
  font-size: 13px;
  font-weight: 500;
  line-height: 1.2;
  cursor: pointer;
  transition: background-color 0.15s ease, border-color 0.15s ease,
    color 0.15s ease;
}

.balhar-city-chip:hover {
  border-color: var(--b-accent);
  background: var(--b-surface-alt);
}

.balhar-city-chip:focus-visible {
  outline: 2px solid rgba(166, 75, 42, 0.35);
  outline-offset: 2px;
}

.balhar-city-chip.is-active {
  background: var(--b-accent);
  border-color: var(--b-accent);
  color: #fff;
  font-weight: 600;
}

.balhar-city-chip.is-active:hover {
  background: var(--b-accent-hover);
  border-color: var(--b-accent-hover);
}

.balhar-empty-cart,
.balhar-order-success {
  text-align: center;
  padding: 36px 16px;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 12px;
}

.balhar-success-icon {
  width: 48px;
  height: 48px;
  border-radius: 999px;
  background: #dcfce7;
  color: var(--b-success);
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 24px;
  font-weight: 700;
}
`;
