import React, { useState, useRef, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import './floating-btn.css';
import { useLanguage } from '../useLanguage';
import { translations } from '../translations';
import { useAuthSession } from '../useAuthSession';
import { API_BASE_URL } from '../config';

type ChatRole = 'guest' | 'adopter' | 'shelter';

interface ChatAction {
  label: string;
  url: string;
  external?: boolean;
}

interface ChatMessage {
  sender: 'bot' | 'user';
  text: string;
  actions?: ChatAction[];
}

interface FaqItem {
  q: string;
  a: string;
  actions?: ChatAction[];
}

const ROLE_FAQ: Record<ChatRole, { ro: FaqItem[]; en: FaqItem[] }> = {
  guest: {
    ro: [
      {
        q: 'Cum adopt un animal?',
        a: 'Creează un cont de adoptator, completează profilul și trimite cererea direct din pagina animalului dorit.',
        actions: [
          { label: 'Ghidul adoptatorului', url: '/ghidul-adoptatorului' },
          { label: 'Vezi catalogul', url: '/catalog' },
        ],
      },
      {
        q: 'Pot salva la favorite sau programa o vizită?',
        a: 'Salvarea la favorite și programarea vizitelor sunt disponibile doar după ce te autentifici într-un cont de adoptator.',
        actions: [{ label: 'Autentificare / Cont nou', url: '/login' }],
      },
      {
        q: 'Pisici disponibile în Iași',
        a: 'Poți vedea direct pisicile disponibile în zona Iași folosind filtrul de mai jos:',
        actions: [{ label: 'Pisici în Iași', url: '/catalog?categorie=Pisica&oras=Ia%C8%99i' }],
      },
      {
        q: 'Unde găsesc adăposturile partenere?',
        a: 'Poți vedea harta și lista completă a adăposturilor partenere pe pagina Adăposturi.',
        actions: [{ label: 'Vezi adăposturile', url: '/adaposturi' }],
      },
      {
        q: 'Contact / Email',
        a: 'Ne poți scrie oricând pe email sau prin formularul de contact de pe pagina Despre noi.',
        actions: [
          { label: 'Formular contact', url: '/despre-noi' },
          { label: 'Trimite email', url: 'mailto:fureverhome.contact@gmail.com', external: true },
        ],
      },
    ],
    en: [
      {
        q: 'How do I adopt a pet?',
        a: 'Create an adopter account, complete your profile, and submit an adoption request from the pet page.',
        actions: [
          { label: 'Adopter Guide', url: '/ghidul-adoptatorului' },
          { label: 'Browse Catalog', url: '/catalog' },
        ],
      },
      {
        q: 'Can I save favorites or book a visit?',
        a: 'Saving favorites and scheduling shelter visits require logging into an adopter account.',
        actions: [{ label: 'Sign in / Register', url: '/login' }],
      },
      {
        q: 'Cats available in Iași',
        a: 'View cats currently available in Iași using the filtered catalog link below:',
        actions: [{ label: 'Cats in Iași', url: '/catalog?categorie=Pisica&oras=Ia%C8%99i' }],
      },
      {
        q: 'Where can I find partner shelters?',
        a: 'You can browse all partner shelters and their locations on the Shelters page.',
        actions: [{ label: 'View Shelters', url: '/adaposturi' }],
      },
      {
        q: 'Contact / Email',
        a: 'Reach out to us anytime by email or through the contact form on the About Us page.',
        actions: [
          { label: 'Contact form', url: '/despre-noi' },
          { label: 'Send email', url: 'mailto:fureverhome.contact@gmail.com', external: true },
        ],
      },
    ],
  },
  adopter: {
    ro: [
      {
        q: 'Unde văd statusul cererilor mele?',
        a: 'În Panoul meu poți urmări etapele fiecărei cereri (Trimis → În analiză → Aprobat → Finalizat).',
        actions: [
          { label: 'Panoul meu', url: '/panoul-meu' },
          { label: 'Cererile mele', url: '/cereri-adoptie' },
        ],
      },
      {
        q: 'Cum îmi completez profilul de adoptator?',
        a: 'Actualizează datele despre locuință și experiență în Profilul meu pentru o aprobare mai rapidă.',
        actions: [{ label: 'Profilul meu', url: '/profilul-meu' }],
      },
      {
        q: 'Cum funcționează adopția la distanță?',
        a: 'Poți susține lunar un animal prin adopție la distanță direct din catalog sau din secțiunea dedicată.',
        actions: [
          { label: 'Animale adopție la distanță', url: '/catalog?tip=la_distanta' },
          { label: 'Adopțiile mele la distanță', url: '/adoptii-distanta' },
        ],
      },
      {
        q: 'Animale prietenoase cu copiii',
        a: 'Am pregătit filtrul pentru animale prietenoase cu copiii:',
        actions: [{ label: 'Vezi animalele', url: '/catalog?childFriendly=true' }],
      },
      {
        q: 'Contact / Suport',
        a: 'Dacă ai nevoie de ajutor suplimentar, ne poți scrie pe email sau prin formularul de contact.',
        actions: [
          { label: 'Formular contact', url: '/despre-noi' },
          { label: 'Trimite email', url: 'mailto:fureverhome.contact@gmail.com', external: true },
        ],
      },
    ],
    en: [
      {
        q: 'Where can I check my request status?',
        a: 'Track every stage of your adoption requests in My Dashboard or My Requests.',
        actions: [
          { label: 'My Dashboard', url: '/panoul-meu' },
          { label: 'My Requests', url: '/cereri-adoptie' },
        ],
      },
      {
        q: 'How do I complete my adopter profile?',
        a: 'Update your home and pet experience details in My Profile for faster approval.',
        actions: [{ label: 'My Profile', url: '/profilul-meu' }],
      },
      {
        q: 'How does distance adoption work?',
        a: 'You can sponsor a pet monthly via distance adoption from the catalog or your dashboard.',
        actions: [
          { label: 'Distance adoption pets', url: '/catalog?tip=la_distanta' },
          { label: 'My distance adoptions', url: '/adoptii-distanta' },
        ],
      },
      {
        q: 'Child-friendly pets',
        a: 'Browse pets marked as child-friendly in our catalog:',
        actions: [{ label: 'View pets', url: '/catalog?childFriendly=true' }],
      },
      {
        q: 'Contact / Support',
        a: 'Need extra help? Email us or send a message via the contact form.',
        actions: [
          { label: 'Contact form', url: '/despre-noi' },
          { label: 'Send email', url: 'mailto:fureverhome.contact@gmail.com', external: true },
        ],
      },
    ],
  },
  shelter: {
    ro: [
      {
        q: 'Unde verific cererile în așteptare?',
        a: 'Toate cererile noi apar în secțiunea Cereri din portalul centrului, unde le poți aproba sau respinge.',
        actions: [{ label: 'Deschide Cereri', url: '/panou-centru/cereri' }],
      },
      {
        q: 'Cum configurez programul de vizite?',
        a: 'Din secțiunea Calendar poți seta intervalele disponibile și vezi vizitele programate azi.',
        actions: [{ label: 'Deschide Calendar', url: '/panou-centru/calendar' }],
      },
      {
        q: 'Cum adaug sau administrez animalele?',
        a: 'Poți adăuga animale noi și gestiona animalele rezervate din secțiunea Animale.',
        actions: [{ label: 'Gestionează Animale', url: '/panou-centru/animale' }],
      },
      {
        q: 'Unde văd donațiile și rapoartele?',
        a: 'Istoricul donațiilor și statisticile lunare sunt disponibile în Donații și Rapoarte.',
        actions: [
          { label: 'Donații', url: '/panou-centru/donatii' },
          { label: 'Rapoarte', url: '/panou-centru/rapoarte' },
        ],
      },
      {
        q: 'Contact suport centre',
        a: 'Pentru suport tehnic dedicat adăposturilor, ne poți scrie direct pe email.',
        actions: [{ label: 'Trimite email', url: 'mailto:fureverhome.contact@gmail.com', external: true }],
      },
    ],
    en: [
      {
        q: 'Where do I review pending requests?',
        a: 'All incoming adoption requests appear in the Requests tab of your shelter portal.',
        actions: [{ label: 'Open Requests', url: '/panou-centru/cereri' }],
      },
      {
        q: 'How do I configure visit hours?',
        a: 'Set available visit slots and view today’s visits in the Calendar section.',
        actions: [{ label: 'Open Calendar', url: '/panou-centru/calendar' }],
      },
      {
        q: 'How do I add or manage pets?',
        a: 'Add new pets and manage reserved animals from the Animals tab.',
        actions: [{ label: 'Manage Animals', url: '/panou-centru/animale' }],
      },
      {
        q: 'Where can I see donations and reports?',
        a: 'Monthly donation history and shelter reports are available in Donations and Reports.',
        actions: [
          { label: 'Donations', url: '/panou-centru/donatii' },
          { label: 'Reports', url: '/panou-centru/rapoarte' },
        ],
      },
      {
        q: 'Shelter support contact',
        a: 'For dedicated shelter technical support, email us directly.',
        actions: [{ label: 'Send email', url: 'mailto:fureverhome.contact@gmail.com', external: true }],
      },
    ],
  },
};

export default function FloatingBtn() {
  const [isOpen, setIsOpen] = useState(false);
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const bodyRef = useRef<HTMLDivElement>(null);

  const navigate = useNavigate();
  const { lang } = useLanguage();
  const safeLang: 'ro' | 'en' = lang === 'en' ? 'en' : 'ro';
  const t = translations[safeLang];
  const { user } = useAuthSession();

  const role: ChatRole = !user ? 'guest' : user.role;
  const faqList = ROLE_FAQ[role][safeLang];

  useEffect(() => {
    if (bodyRef.current) {
      bodyRef.current.scrollTop = bodyRef.current.scrollHeight;
    }
  }, [messages, loading, isOpen]);

  const toggleChat = () => setIsOpen((prev) => !prev);

  const handleFaqClick = (item: FaqItem) => {
    setMessages((prev) => [
      ...prev,
      { sender: 'user', text: item.q },
      { sender: 'bot', text: item.a, actions: item.actions },
    ]);
  };

  const handleSend = async () => {
    const trimmed = input.trim();
    if (!trimmed || loading) return;

    setMessages((prev) => [...prev, { sender: 'user', text: trimmed }]);
    setInput('');
    setLoading(true);

    try {
      const res = await fetch(`${API_BASE_URL}/api/chat`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ message: trimmed, lang: safeLang, role }),
      });

      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const data = await res.json();
      setMessages((prev) => [
        ...prev,
        {
          sender: 'bot',
          text: data.reply || (safeLang === 'en' ? 'I could not process that.' : 'Nu am putut procesa mesajul.'),
          actions: Array.isArray(data.actions) ? data.actions : [],
        },
      ]);
    } catch {
      setMessages((prev) => [
        ...prev,
        {
          sender: 'bot',
          text:
            safeLang === 'en'
              ? 'The assistant is currently unavailable. Please email us at fureverhome.contact@gmail.com.'
              : 'Momentan agentul nu este disponibil. Ne poți scrie la fureverhome.contact@gmail.com.',
          actions: [
            { label: safeLang === 'en' ? 'Contact form' : 'Formular contact', url: '/despre-noi' },
            {
              label: safeLang === 'en' ? 'Send email' : 'Trimite email',
              url: 'mailto:fureverhome.contact@gmail.com',
              external: true,
            },
          ],
        },
      ]);
    } finally {
      setLoading(false);
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      handleSend();
    }
  };

  const handleActionClick = (action: ChatAction) => {
    if (action.external) {
      window.location.href = action.url;
      return;
    }
    navigate(action.url);
    setIsOpen(false);
  };

  return (
    <>
      <button
        className="footer-floating-btn"
        onClick={toggleChat}
        aria-label="Deschide Asistent FureverHome"
      >
        💬
      </button>

      {isOpen && (
        <div className="chat-popup-container">
          <div className="chat-header">
            <div className="chat-header-info">
              <div className="chat-avatar">F</div>
              <div>
                <h4>{t.chatTitle}</h4>
                <span className="chat-status">{t.chatStatus}</span>
              </div>
            </div>
            <button className="chat-close-btn" onClick={toggleChat}>
              &times;
            </button>
          </div>

          <div className="chat-body" ref={bodyRef}>
            <div className="chat-message-bubble">{t.welcomeMsg}</div>

            <div className="faq-section">
              <span className="faq-title">{t.faqTitle}</span>
              {faqList.map((item, idx) => (
                <button
                  key={idx}
                  type="button"
                  className="faq-pill"
                  onClick={() => handleFaqClick(item)}
                >
                  {item.q}
                </button>
              ))}
            </div>

            {messages.map((msg, idx) => (
              <div
                key={idx}
                className="chat-message-bubble"
                style={
                  msg.sender === 'user'
                    ? { alignSelf: 'flex-end', backgroundColor: '#c89551', color: '#ffffff', borderColor: '#c89551' }
                    : undefined
                }
              >
                <div>{msg.text}</div>
                {msg.actions && msg.actions.length > 0 && (
                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px', marginTop: '8px' }}>
                    {msg.actions.map((act, aIdx) => (
                      <button
                        key={aIdx}
                        type="button"
                        className="faq-pill"
                        onClick={() => handleActionClick(act)}
                      >
                        {act.label} →
                      </button>
                    ))}
                  </div>
                )}
              </div>
            ))}

            {loading && (
              <div className="chat-message-bubble">
                {safeLang === 'en' ? 'Typing...' : 'Se scrie...'}
              </div>
            )}
          </div>

          <div className="chat-footer">
            <input
              type="text"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={handleKeyDown}
              placeholder={t.chatPlaceholder}
              className="chat-input"
              disabled={loading}
            />
            <button
              type="button"
              className="chat-send-btn"
              onClick={handleSend}
              disabled={loading}
            >
              ➔
            </button>
          </div>
        </div>
      )}
    </>
  );
}