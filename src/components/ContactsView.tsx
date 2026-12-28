import { useEffect, useRef, useState } from 'react';
import { CONTACTS } from '../config/contacts';

interface ContactsViewProps {
  onBackToCatalog: () => void;
}

export function ContactsView({ onBackToCatalog }: ContactsViewProps) {
  const [copied, setCopied] = useState(false);
  const [copyError, setCopyError] = useState(false);
  const resetTimerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (resetTimerRef.current !== null) {
        window.clearTimeout(resetTimerRef.current);
      }
    };
  }, []);

  async function handleCopyAddress() {
    if (resetTimerRef.current !== null) {
      window.clearTimeout(resetTimerRef.current);
    }

    try {
      await navigator.clipboard.writeText(CONTACTS.address);
      setCopyError(false);
      setCopied(true);
      resetTimerRef.current = window.setTimeout(() => {
        setCopied(false);
        resetTimerRef.current = null;
      }, 2500);
    } catch {
      setCopied(false);
      setCopyError(true);
      resetTimerRef.current = window.setTimeout(() => {
        setCopyError(false);
        resetTimerRef.current = null;
      }, 3000);
    }
  }

  return (
    <div className="balhar-contacts">
      <style>{CONTACTS_STYLES}</style>

      <header className="bc-header">
        <div className="bc-header-inner">
          <div className="bc-brand">
            <span className="bc-brand-mark" aria-hidden="true">
              🏺
            </span>
            <div>
              <h1 className="bc-brand-title">{CONTACTS.brandName}</h1>
              <p className="bc-brand-subtitle">{CONTACTS.subtitle}</p>
            </div>
          </div>

          <button
            type="button"
            className="bc-btn bc-btn-secondary"
            onClick={onBackToCatalog}
          >
            <svg
              width="16"
              height="16"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
              aria-hidden="true"
            >
              <line x1="19" y1="12" x2="5" y2="12" />
              <polyline points="12 19 5 12 12 5" />
            </svg>
            <span>Каталог</span>
          </button>
        </div>
      </header>

      <main className="bc-main">
        <div className="bc-page-heading">
          <h2 className="bc-title">Контакты и мастерская</h2>
          <p className="bc-lead">{CONTACTS.workingHoursNote}</p>
        </div>

        {/* Quick contact cards */}
        <section
          className="bc-channels-grid"
          aria-label="Способы быстрой связи"
        >
          <a href={CONTACTS.phoneHref} className="bc-channel-card">
            <span className="bc-channel-icon bc-icon-phone" aria-hidden="true">
              <svg
                width="20"
                height="20"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
              >
                <path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72 12.84 12.84 0 0 0 .7 2.81 2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45 12.84 12.84 0 0 0 2.81.7A2 2 0 0 1 22 16.92z" />
              </svg>
            </span>
            <span className="bc-channel-body">
              <span className="bc-channel-label">Позвонить</span>
              <span className="bc-channel-value">{CONTACTS.phoneDisplay}</span>
            </span>
          </a>

          <a
            href={CONTACTS.whatsappUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="bc-channel-card"
          >
            <span className="bc-channel-icon bc-icon-wa" aria-hidden="true">
              <svg
                width="20"
                height="20"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
              >
                <path d="M21 11.5a8.38 8.38 0 0 1-.9 3.8 8.5 8.5 0 0 1-7.6 4.7 8.38 8.38 0 0 1-3.8-.9L3 21l1.9-5.7a8.38 8.38 0 0 1-.9-3.8 8.5 8.5 0 0 1 4.7-7.6 8.38 8.38 0 0 1 3.8-.9h.5a8.48 8.48 0 0 1 8 8v.5z" />
              </svg>
            </span>
            <span className="bc-channel-body">
              <span className="bc-channel-label">Написать в WhatsApp</span>
              <span className="bc-channel-value">
                {CONTACTS.whatsappDisplay}
              </span>
            </span>
          </a>

          <a
            href={CONTACTS.telegramUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="bc-channel-card"
          >
            <span className="bc-channel-icon bc-icon-tg" aria-hidden="true">
              <svg
                width="20"
                height="20"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
              >
                <line x1="22" y1="2" x2="11" y2="13" />
                <polygon points="22 2 15 22 11 13 2 9 22 2" />
              </svg>
            </span>
            <span className="bc-channel-body">
              <span className="bc-channel-label">Telegram</span>
              <span className="bc-channel-value">
                {CONTACTS.telegramHandle}
              </span>
            </span>
          </a>

          <a
            href={CONTACTS.instagramUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="bc-channel-card"
          >
            <span className="bc-channel-icon bc-icon-ig" aria-hidden="true">
              <svg
                width="20"
                height="20"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
              >
                <rect x="2" y="2" width="20" height="20" rx="5" ry="5" />
                <path d="M16 11.37A4 4 0 1 1 12.63 8 4 4 0 0 1 16 11.37z" />
                <line x1="17.5" y1="6.5" x2="17.51" y2="6.5" />
              </svg>
            </span>
            <span className="bc-channel-body">
              <span className="bc-channel-label">Instagram</span>
              <span className="bc-channel-value">
                {CONTACTS.instagramHandle}
              </span>
              <span className="bc-channel-note">
                Для быстрой связи лучше писать в WhatsApp или Telegram
              </span>
            </span>
          </a>
        </section>

        {/* Address + Map */}
        <section className="bc-location-grid" aria-label="Адрес и карта">
          <div className="bc-card bc-address-card">
            <div className="bc-card-section">
              <h3 className="bc-section-label">Адрес мастерской</h3>
              <p className="bc-address-text">{CONTACTS.address}</p>

              <div className="bc-copy-row">
                <button
                  type="button"
                  className={`bc-btn ${copied ? 'bc-btn-success' : 'bc-btn-primary'}`}
                  onClick={() => void handleCopyAddress()}
                >
                  {copied ? (
                    <>
                      <svg
                        width="16"
                        height="16"
                        viewBox="0 0 24 24"
                        fill="none"
                        stroke="currentColor"
                        strokeWidth="2.2"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        aria-hidden="true"
                      >
                        <polyline points="20 6 9 17 4 12" />
                      </svg>
                      <span>Скопировано</span>
                    </>
                  ) : (
                    <>
                      <svg
                        width="16"
                        height="16"
                        viewBox="0 0 24 24"
                        fill="none"
                        stroke="currentColor"
                        strokeWidth="2"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        aria-hidden="true"
                      >
                        <rect
                          x="9"
                          y="9"
                          width="13"
                          height="13"
                          rx="2"
                          ry="2"
                        />
                        <path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1" />
                      </svg>
                      <span>Скопировать адрес</span>
                    </>
                  )}
                </button>
                {copyError && (
                  <span className="bc-copy-error" role="alert">
                    Не удалось скопировать — выделите адрес вручную.
                  </span>
                )}
              </div>
            </div>

            <div className="bc-legacy-note">
              <p>{CONTACTS.legacyAddressNote}</p>
            </div>

            <div className="bc-card-section">
              <h3 className="bc-section-label">График посещения</h3>
              <p className="bc-info-text">{CONTACTS.workingHoursNote}</p>
            </div>

            <div className="bc-card-section bc-coords-row">
              <h3 className="bc-section-label">Координаты</h3>
              <span className="bc-coords-value">
                {CONTACTS.coordinates.display}
              </span>
            </div>
          </div>

          <div className="bc-card bc-map-card">
            <div className="bc-map-frame-wrap">
              <iframe
                src={CONTACTS.yandexMapEmbedUrl}
                title={`Карта: ${CONTACTS.brandName}`}
                className="bc-map-iframe"
                loading="lazy"
                allowFullScreen
                referrerPolicy="no-referrer-when-downgrade"
              />
            </div>
            <div className="bc-map-actions">
              <a
                href={CONTACTS.yandexMapsUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="bc-btn bc-btn-secondary"
              >
                Открыть в Яндекс Картах
              </a>
              <a
                href={CONTACTS.twoGisUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="bc-btn bc-btn-secondary"
              >
                Открыть в 2ГИС
              </a>
            </div>
          </div>
        </section>

        {/* Pickup and custom orders */}
        <section
          className="bc-card bc-pickup-card"
          aria-label="Как добраться и самовывоз"
        >
          <h3 className="bc-pickup-title">Как добраться / Самовывоз и заказы</h3>
          <p className="bc-info-text">
            В нашем гончарном цехе и на складе можно забрать заказы в наличии,
            а также лично обсудить изготовление изделий под заказ — сроки,
            форму, объём и роспись. Вход расположен на цокольном этаже. Перед
            выездом, пожалуйста, напишите в WhatsApp или позвоните, чтобы мы
            уточнили удобное время и подготовили заказ к выдаче.
          </p>
        </section>
      </main>
    </div>
  );
}

export default ContactsView;

const CONTACTS_STYLES = `
.balhar-contacts {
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
  background: var(--b-bg);
  color: var(--b-ink);
  font-family: system-ui, -apple-system, 'Segoe UI', Roboto, sans-serif;
  text-align: left;
}

.balhar-contacts *,
.balhar-contacts *::before,
.balhar-contacts *::after {
  box-sizing: border-box;
}

.bc-header {
  background: rgba(250, 247, 242, 0.94);
  backdrop-filter: blur(8px);
  border-bottom: 1px solid var(--b-border);
}

.bc-header-inner {
  max-width: 1280px;
  margin: 0 auto;
  padding: 14px 20px;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16px;
}

.bc-brand {
  display: flex;
  align-items: center;
  gap: 12px;
}

.bc-brand-mark {
  font-size: 28px;
  line-height: 1;
}

.bc-brand-title {
  margin: 0;
  font-size: 20px;
  font-weight: 700;
  color: var(--b-ink);
  letter-spacing: -0.01em;
}

.bc-brand-subtitle {
  margin: 2px 0 0;
  font-size: 13px;
  color: var(--b-muted);
}

.bc-main {
  max-width: 1280px;
  margin: 0 auto;
  padding: 24px 20px 48px;
  display: flex;
  flex-direction: column;
  gap: 20px;
}

.bc-page-heading {
  display: flex;
  flex-direction: column;
  gap: 6px;
}

.bc-title {
  margin: 0;
  font-size: 24px;
  font-weight: 700;
  color: var(--b-ink);
  letter-spacing: -0.01em;
}

.bc-lead {
  margin: 0;
  font-size: 14px;
  color: var(--b-muted);
}

.bc-channels-grid {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: 14px;
}

@media (max-width: 1024px) {
  .bc-channels-grid {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
}

@media (max-width: 560px) {
  .bc-channels-grid {
    grid-template-columns: 1fr;
  }
}

.bc-channel-card {
  display: flex;
  align-items: flex-start;
  gap: 12px;
  padding: 16px;
  border-radius: 14px;
  border: 1px solid var(--b-border);
  background: var(--b-surface);
  color: var(--b-ink);
  text-decoration: none;
  transition: transform 0.15s ease, border-color 0.15s ease, box-shadow 0.15s ease;
}

.bc-channel-card:hover {
  transform: translateY(-2px);
  border-color: var(--b-accent);
  box-shadow: 0 10px 24px rgba(36, 30, 26, 0.08);
}

.bc-channel-icon {
  width: 40px;
  height: 40px;
  border-radius: 10px;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
  background: var(--b-surface-alt);
  color: var(--b-accent);
}

.bc-icon-wa {
  background: #ecfdf3;
  color: #15803d;
}

.bc-icon-tg {
  background: #eff6ff;
  color: #0369a1;
}

.bc-icon-ig {
  background: #fdf2f8;
  color: #be185d;
}

.bc-channel-body {
  display: flex;
  flex-direction: column;
  gap: 2px;
  min-width: 0;
}

.bc-channel-label {
  font-size: 13px;
  color: var(--b-muted);
}

.bc-channel-value {
  font-size: 15px;
  font-weight: 700;
  color: var(--b-ink);
  word-break: break-word;
}

.bc-channel-note {
  margin-top: 4px;
  font-size: 12px;
  line-height: 1.4;
  color: var(--b-muted);
}

.bc-location-grid {
  display: grid;
  grid-template-columns: minmax(0, 1fr) minmax(0, 1.35fr);
  gap: 20px;
  align-items: stretch;
}

@media (max-width: 900px) {
  .bc-location-grid {
    grid-template-columns: 1fr;
  }
}

.bc-card {
  background: var(--b-surface);
  border: 1px solid var(--b-border);
  border-radius: 14px;
  padding: 20px;
}

.bc-address-card {
  display: flex;
  flex-direction: column;
  gap: 16px;
}

.bc-card-section {
  display: flex;
  flex-direction: column;
  gap: 6px;
}

.bc-section-label {
  margin: 0;
  font-size: 12px;
  font-weight: 700;
  text-transform: uppercase;
  letter-spacing: 0.04em;
  color: var(--b-muted);
}

.bc-address-text {
  margin: 0;
  font-size: 16px;
  line-height: 1.5;
  font-weight: 600;
  color: var(--b-ink);
}

.bc-copy-row {
  margin-top: 6px;
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 10px;
}

.bc-copy-error {
  font-size: 12.5px;
  color: var(--b-danger);
}

.bc-legacy-note {
  padding: 12px 14px;
  border-radius: 10px;
  background: #fffbeb;
  border: 1px solid #fde68a;
  color: #78350f;
  font-size: 13px;
  line-height: 1.45;
}

.bc-legacy-note p {
  margin: 0;
}

.bc-info-text {
  margin: 0;
  font-size: 14px;
  line-height: 1.55;
  color: var(--b-ink);
}

.bc-coords-row {
  margin-top: auto;
  padding-top: 12px;
  border-top: 1px dashed var(--b-border);
}

.bc-coords-value {
  font-size: 14px;
  font-weight: 600;
  color: var(--b-muted);
  font-variant-numeric: tabular-nums;
}

.bc-map-card {
  display: flex;
  flex-direction: column;
  gap: 14px;
  padding: 14px;
}

.bc-map-frame-wrap {
  width: 100%;
  height: 400px;
  border-radius: 10px;
  overflow: hidden;
  border: 1px solid var(--b-border);
  background: var(--b-surface-alt);
}

@media (max-width: 760px) {
  .bc-map-frame-wrap {
    height: 300px;
  }
}

.bc-map-iframe {
  width: 100%;
  height: 100%;
  border: 0;
  display: block;
}

.bc-map-actions {
  display: flex;
  flex-wrap: wrap;
  gap: 10px;
}

.bc-pickup-card {
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.bc-pickup-title {
  margin: 0;
  font-size: 17px;
  font-weight: 700;
  color: var(--b-ink);
}

.bc-btn {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 8px;
  padding: 9px 15px;
  border-radius: 9px;
  border: 1px solid transparent;
  font-size: 13.5px;
  font-weight: 600;
  text-decoration: none;
  cursor: pointer;
  transition: background-color 0.15s ease, border-color 0.15s ease, color 0.15s ease;
}

.bc-btn-primary {
  background: var(--b-accent);
  color: #fff;
}

.bc-btn-primary:hover {
  background: var(--b-accent-hover);
}

.bc-btn-success {
  background: var(--b-success);
  color: #fff;
}

.bc-btn-secondary {
  background: var(--b-surface);
  border-color: var(--b-border);
  color: var(--b-ink);
}

.bc-btn-secondary:hover {
  border-color: var(--b-accent);
}
`;
