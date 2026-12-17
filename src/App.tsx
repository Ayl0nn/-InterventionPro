import AuthPage from './AuthPage';

const CheckIcon = () => (
  <svg aria-hidden="true" viewBox="0 0 20 20" className="check-icon">
    <path d="m5 10 3.2 3.2L15.5 6" />
  </svg>
);

function App() {
  if (window.location.pathname === '/auth') return <AuthPage />;

  return (
    <main>
      <header className="site-header page-wrap">
        <a className="brand" href="#accueil" aria-label="InterventionPro, accueil">
          <span className="brand-mark" aria-hidden="true">I</span>
          <span>Intervention<span className="brand-strong">Pro</span></span>
        </a>
        <nav className="main-nav" aria-label="Navigation principale">
          <a href="#fonctionnement">Fonctionnement</a>
          <a href="#pourquoi">Pour les artisans</a>
          <a href="/auth?mode=login">Se connecter</a>
          <a className="nav-cta" href="/auth?mode=signup">Créer mon compte <span aria-hidden="true">↗</span></a>
        </nav>
      </header>

      <section className="hero page-wrap" id="accueil">
        <div className="hero-copy">
          <div className="eyebrow"><span className="eyebrow-dot" /> Pensé pour le terrain</div>
          <h1>Le rapport est fait.<br /><span>La journée continue.</span></h1>
          <p className="hero-lede">
            Après chaque intervention, créez un compte rendu clair avec photos et signature client.
            Votre PDF professionnel est prêt à être remis.
          </p>
          <div className="hero-actions">
            <a className="button button-primary" href="/auth?mode=signup">Créer mon compte <span aria-hidden="true">→</span></a>
            <span className="price-note">Simple, rapide, au même endroit.</span>
          </div>
          <div className="trust-note"><span className="trust-icon" aria-hidden="true">✓</span> Vos rapports restent privés et accessibles à votre entreprise.</div>
        </div>

        <div className="hero-art" aria-label="Illustration des éléments d’un rapport d’intervention">
          <div className="art-orbit orbit-one" />
          <div className="art-orbit orbit-two" />
          <div className="report-sheet">
            <div className="sheet-topline"><span className="sheet-brand"><span className="sheet-mark">I</span> InterventionPro</span><span className="sheet-label">APERÇU</span></div>
            <div className="sheet-rule" />
            <div className="sheet-kicker">COMPTE RENDU</div>
            <div className="sheet-title">Rapport<br />d’intervention</div>
            <div className="sheet-lines"><i /><i /><i /></div>
            <div className="sheet-info-row"><span>Photos</span><span>Signature</span><span>PDF</span></div>
            <div className="sheet-bottom"><span className="sheet-check"><CheckIcon /></span><span>Un suivi clair pour chacun.</span></div>
          </div>
          <div className="floating-tag tag-photo"><span className="tag-icon photo-icon" aria-hidden="true">▧</span><span><b>Photos</b><small>Le travail documenté</small></span></div>
          <div className="floating-tag tag-sign"><span className="tag-icon sign-icon" aria-hidden="true">✎</span><span><b>Signature client</b><small>Sur votre téléphone</small></span></div>
          <div className="art-caption">Illustration — aperçu du rapport</div>
        </div>
      </section>

      <section className="benefits" id="pourquoi">
        <div className="page-wrap benefits-inner">
          <p className="section-label">MOINS DE PAPIER. PLUS DE SUIVI.</p>
          <h2>Tout ce qu’il faut pour<br className="desktop-break" /> clôturer une intervention.</h2>
          <div className="benefit-grid" id="fonctionnement">
            <article className="benefit-card">
              <span className="benefit-number">01</span>
              <div className="benefit-symbol symbol-note" aria-hidden="true">≡</div>
              <h3>Notez l’essentiel</h3>
              <p>Décrivez le travail réalisé et les informations utiles, sans vous perdre dans un formulaire interminable.</p>
            </article>
            <article className="benefit-card">
              <span className="benefit-number">02</span>
              <div className="benefit-symbol symbol-photo" aria-hidden="true">▧</div>
              <h3>Ajoutez des preuves</h3>
              <p>Joignez des photos et recueillez la signature du client directement depuis votre téléphone.</p>
            </article>
            <article className="benefit-card">
              <span className="benefit-number">03</span>
              <div className="benefit-symbol symbol-pdf" aria-hidden="true">PDF</div>
              <h3>Remettez un PDF net</h3>
              <p>Un compte rendu professionnel que vous pouvez télécharger et transmettre à votre client.</p>
            </article>
          </div>
        </div>
      </section>

      <section className="price-section page-wrap" id="tarif">
        <div><p className="section-label">UNE OFFRE SANS SURPRISE</p><h2>Commencez gratuitement.</h2><p className="price-description">L’offre gratuite permet de découvrir le parcours. Le premium est prévu à 14,90 € par mois.</p></div>
        <div className="price-card"><span className="price-card-label">PREMIUM</span><div className="price"><strong>14,90 €</strong><span>/ mois</span></div><p>Plus de rapports, vos photos et le logo de votre entreprise sur vos PDF.</p><span className="price-footnote">Offre en préparation</span></div>
      </section>

      <footer className="site-footer page-wrap">
        <a className="brand footer-brand" href="#accueil"><span className="brand-mark" aria-hidden="true">I</span><span>Intervention<span className="brand-strong">Pro</span></span></a>
        <span>Des rapports clairs, du terrain au client.</span>
        <span className="footer-status"><i /> Projet en préparation</span>
      </footer>
    </main>
  );
}

export default App;
