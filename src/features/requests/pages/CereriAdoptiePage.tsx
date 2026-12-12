import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import Footer from '../../../components/Footer';
import FloatingBtn from '../../../components/floating-btn';
import { useLanguage } from '../../../useLanguage';
import { useRequests } from '../context/RequestsContext';
import RequestCard from '../components/RequestCard';
import CancelRequestModal from '../components/CancelRequestModal';
import ContactShelterModal from '../components/ContactShelterModal';
import type { AdoptionRequestItem } from '../types/request.types';
import './CereriAdoptiePage.css';

type RequestsFilterTab = 'active' | 'history';

export const CereriAdoptiePage: React.FC = () => {
  const navigate = useNavigate();
  const { lang } = useLanguage();
  const isEn = lang === 'en';

  const { activeRequests, historyRequests, cancelRequest, refreshRequests } =
    useRequests();
  const [selectedTab, setSelectedTab] = useState<RequestsFilterTab>('active');

  const [cancelTarget, setCancelTarget] = useState<AdoptionRequestItem | null>(
    null
  );
  const [cancelSuccessName, setCancelSuccessName] = useState<string | null>(
    null
  );
  const [isCancelling, setIsCancelling] = useState(false);
  const [cancelFailed, setCancelFailed] = useState(false);

  const [contactTarget, setContactTarget] =
    useState<AdoptionRequestItem | null>(null);

  useEffect(() => {
    refreshRequests();
  }, [refreshRequests]);

  const handleOpenDetails = (request: AdoptionRequestItem) => {
    navigate(`/detalii-cerere/${encodeURIComponent(String(request.id))}`, {
      state: { request, from: 'cereri-adoptie' },
    });
  };

  const handleConfirmCancel = async () => {
    if (!cancelTarget || isCancelling) return;
    setCancelFailed(false);
    setIsCancelling(true);
    const ok = await cancelRequest(cancelTarget.id);
    setIsCancelling(false);
    if (ok) {
      setCancelSuccessName(cancelTarget.animalName);
    } else {
      setCancelFailed(true);
    }
  };

  const handleCloseCancelModal = () => {
    if (isCancelling) return;
    setCancelTarget(null);
    setCancelSuccessName(null);
    setCancelFailed(false);
  };

  const showActiveSection = selectedTab === 'active';
  const showHistorySection = selectedTab === 'history';

  return (
    <>
      <div className="cereri-page">
        <main className="cereri-container">
          <header className="cereri-header">
            <span className="cereri-eyebrow">
              {isEn ? 'ADOPTION REQUESTS' : 'CERERI DE ADOPȚIE'}
            </span>
            <h1 className="cereri-title">
              {isEn ? 'My adoption requests' : 'Cererile mele de adopție'}
            </h1>
            <p className="cereri-subtitle">
              {isEn
                ? 'Track every step, from submitting your request to approval.'
                : 'Urmărește fiecare pas, de la trimiterea cererii până la aprobare.'}
            </p>
          </header>

          <div className="cereri-filter-row" role="tablist">
            <button
              type="button"
              role="tab"
              aria-selected={selectedTab === 'active'}
              className={`cereri-filter-pill ${selectedTab === 'active' ? 'is-active' : ''}`}
              onClick={() => setSelectedTab('active')}
            >
              {isEn
                ? `Active / In review (${activeRequests.length})`
                : `Active / În analiză (${activeRequests.length})`}
            </button>

            <button
              type="button"
              role="tab"
              aria-selected={selectedTab === 'history'}
              className={`cereri-filter-pill ${selectedTab === 'history' ? 'is-active' : ''}`}
              onClick={() => setSelectedTab('history')}
            >
              {isEn
                ? `History / Completed (${historyRequests.length})`
                : `Istoric / Finalizate (${historyRequests.length})`}
            </button>
          </div>

          {showActiveSection && (
            <section className="cereri-section">
              {activeRequests.length > 0 ? (
                <div className="cereri-cards-stack">
                  {activeRequests.map((req) => (
                    <RequestCard
                      key={req.id}
                      request={req}
                      onOpenDetails={handleOpenDetails}
                      onContactShelter={(item) => setContactTarget(item)}
                      onRequestCancel={(item) => {
                        setCancelSuccessName(null);
                        setCancelTarget(item);
                      }}
                    />
                  ))}
                </div>
              ) : (
                <div className="cereri-empty-card">
                  <h3>
                    {isEn
                      ? 'You have no active adoption requests.'
                      : 'Nu ai nicio cerere activă în analiză momentan.'}
                  </h3>
                  <p>
                    {isEn
                      ? 'Explore available animals in our catalog to submit a new adoption request.'
                      : 'Explorează animalele disponibile din catalog pentru a trimite o nouă cerere de adopție.'}
                  </p>
                  <button
                    type="button"
                    className="cereri-catalog-btn"
                    onClick={() => navigate('/catalog')}
                  >
                    {isEn ? 'Browse animals' : 'Vezi animalele disponibile'}
                  </button>
                </div>
              )}
            </section>
          )}

          {showHistorySection && (
            <section className="cereri-history-section">
              <h2 className="cereri-section-heading">
                {isEn ? 'History / Completed' : 'Istoric / Finalizate'}
              </h2>

              {historyRequests.length > 0 ? (
                <div className="cereri-cards-stack">
                  {historyRequests.map((req) => (
                    <RequestCard
                      key={req.id}
                      request={req}
                      onOpenDetails={handleOpenDetails}
                    />
                  ))}
                </div>
              ) : (
                <div className="cereri-empty-card">
                  <p>
                    {isEn
                      ? 'No completed or cancelled requests yet.'
                      : 'Nu există cereri finalizate sau anulate în istoric.'}
                  </p>
                </div>
              )}
            </section>
          )}
        </main>
      </div>

      <CancelRequestModal
        isOpen={Boolean(cancelTarget)}
        animalName={cancelSuccessName || cancelTarget?.animalName || ''}
        isSuccess={Boolean(cancelSuccessName)}
        isSubmitting={isCancelling}
        hasError={cancelFailed}
        onConfirm={handleConfirmCancel}
        onClose={handleCloseCancelModal}
      />

      <ContactShelterModal
        isOpen={Boolean(contactTarget)}
        shelterName={contactTarget?.shelterName || ''}
        animalName={contactTarget?.animalName || ''}
        onClose={() => setContactTarget(null)}
      />

      <Footer />
      <FloatingBtn />
    </>
  );
};

export default CereriAdoptiePage;
