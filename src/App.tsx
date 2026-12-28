import { useEffect, useRef, useState } from 'react';
import { ContactsView } from './components/ContactsView';
import { ShopView } from './components/ShopView';
import { CONTACTS } from './config/contacts';

type AppRoute = 'shop' | 'contacts';

function parseRouteFromHash(hash: string): AppRoute {
  const normalized = hash.replace(/^#/, '').replace(/\/+$/, '').toLowerCase();
  if (normalized === '/contacts') {
    return 'contacts';
  }
  return 'shop';
}

export function App() {
  const [route, setRoute] = useState<AppRoute>(() =>
    typeof window === 'undefined'
      ? 'shop'
      : parseRouteFromHash(window.location.hash)
  );
  const shopScrollYRef = useRef(0);
  const prevRouteRef = useRef<AppRoute>(route);

  useEffect(() => {
    function handleHashChange() {
      setRoute(parseRouteFromHash(window.location.hash));
    }

    window.addEventListener('hashchange', handleHashChange);
    return () => window.removeEventListener('hashchange', handleHashChange);
  }, []);

  useEffect(() => {
    const prevRoute = prevRouteRef.current;
    prevRouteRef.current = route;

    if (prevRoute === route) {
      return;
    }

    if (route === 'contacts') {
      window.scrollTo({ top: 0 });
    } else {
      window.scrollTo({ top: shopScrollYRef.current });
    }
  }, [route]);

  function navigateTo(nextRoute: AppRoute) {
    if (route === 'shop' && nextRoute === 'contacts') {
      shopScrollYRef.current = window.scrollY;
    }
    const targetHash = nextRoute === 'contacts' ? '#/contacts' : '#/';
    if (window.location.hash !== targetHash) {
      window.location.hash = targetHash;
    } else {
      setRoute(nextRoute);
    }
  }

  return (
    <div className="balhar-shell">
      <style>{SHELL_STYLES}</style>

      <nav className="balhar-top-nav" aria-label="Основная навигация">
        <div className="balhar-top-nav-inner">
          <div className="balhar-top-nav-links">
            <a
              href="#/"
              className={`balhar-nav-link ${route === 'shop' ? 'is-active' : ''}`}
              aria-current={route === 'shop' ? 'page' : undefined}
              onClick={(e) => {
                e.preventDefault();
                navigateTo('shop');
              }}
            >
              Каталог
            </a>
            <a
              href="#/contacts"
              className={`balhar-nav-link ${route === 'contacts' ? 'is-active' : ''}`}
              aria-current={route === 'contacts' ? 'page' : undefined}
              onClick={(e) => {
                e.preventDefault();
                navigateTo('contacts');
              }}
            >
              Контакты
            </a>
          </div>

          <a href={CONTACTS.phoneHref} className="balhar-top-nav-phone">
            {CONTACTS.phoneDisplay}
          </a>
        </div>
      </nav>

      <div className="balhar-route-area">
        <div style={{ display: route === 'shop' ? undefined : 'none' }}>
          <ShopView />
        </div>

        {route === 'contacts' && (
          <ContactsView onBackToCatalog={() => navigateTo('shop')} />
        )}
      </div>

      <footer className="balhar-footer">
        <div className="balhar-footer-inner">
          <div className="balhar-footer-brand">
            <strong>{CONTACTS.brandName}</strong>
            <span>{CONTACTS.subtitle}</span>
          </div>

          <div className="balhar-footer-links">
            <a
              href="#/contacts"
              onClick={(e) => {
                e.preventDefault();
                navigateTo('contacts');
              }}
            >
              Контакты
            </a>
            <a href={CONTACTS.phoneHref}>{CONTACTS.phoneDisplay}</a>
            <a
              href={CONTACTS.whatsappUrl}
              target="_blank"
              rel="noopener noreferrer"
            >
              WhatsApp
            </a>
            <a
              href={CONTACTS.telegramUrl}
              target="_blank"
              rel="noopener noreferrer"
            >
              Telegram
            </a>
          </div>
        </div>
      </footer>
    </div>
  );
}

export default App;

const SHELL_STYLES = `
.balhar-shell {
  --b-bg: #faf7f2;
  --b-surface: #ffffff;
  --b-surface-alt: #f3ede4;
  --b-ink: #241e1a;
  --b-muted: #6f655d;
  --b-border: #e6dfd5;
  --b-accent: #a64b2a;
  --b-accent-hover: #8c3b1e;
  min-height: 100vh;
  display: flex;
  flex-direction: column;
  background: var(--b-bg);
  color: var(--b-ink);
  font-family: system-ui, -apple-system, 'Segoe UI', Roboto, sans-serif;
  text-align: left;
}

.balhar-shell *,
.balhar-shell *::before,
.balhar-shell *::after {
  box-sizing: border-box;
}

.balhar-top-nav {
  background: var(--b-surface-alt);
  border-bottom: 1px solid var(--b-border);
}

.balhar-top-nav-inner {
  max-width: 1280px;
  margin: 0 auto;
  padding: 8px 20px;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
}

.balhar-top-nav-links {
  display: flex;
  align-items: center;
  gap: 6px;
}

.balhar-nav-link {
  display: inline-flex;
  align-items: center;
  padding: 6px 12px;
  border-radius: 999px;
  font-size: 13.5px;
  font-weight: 600;
  color: var(--b-muted);
  text-decoration: none;
  transition: background-color 0.15s ease, color 0.15s ease;
}

.balhar-nav-link:hover {
  color: var(--b-ink);
  background: rgba(36, 30, 26, 0.05);
}

.balhar-nav-link.is-active {
  background: var(--b-accent);
  color: #fff;
}

.balhar-top-nav-phone {
  font-size: 13.5px;
  font-weight: 600;
  color: var(--b-ink);
  text-decoration: none;
  white-space: nowrap;
}

.balhar-top-nav-phone:hover {
  color: var(--b-accent);
}

@media (max-width: 480px) {
  .balhar-top-nav-phone {
    font-size: 12.5px;
  }
}

.balhar-route-area {
  flex: 1;
}

.balhar-footer {
  background: var(--b-surface-alt);
  border-top: 1px solid var(--b-border);
}

.balhar-footer-inner {
  max-width: 1280px;
  margin: 0 auto;
  padding: 18px 20px;
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 12px 20px;
  font-size: 13px;
}

.balhar-footer-brand {
  display: flex;
  flex-wrap: wrap;
  align-items: baseline;
  gap: 8px;
  color: var(--b-ink);
}

.balhar-footer-brand span {
  color: var(--b-muted);
}

.balhar-footer-links {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 14px;
}

.balhar-footer-links a {
  color: var(--b-ink);
  font-weight: 600;
  text-decoration: none;
}

.balhar-footer-links a:hover {
  color: var(--b-accent);
}
`;
