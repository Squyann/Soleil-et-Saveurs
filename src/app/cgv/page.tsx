import React from 'react';
import Link from 'next/link';
import { ArrowLeft, ShoppingBag } from 'lucide-react';

const titre = 'titre text-2xl md:text-[28px] leading-tight text-olivier mb-4 pb-3 border-b border-[#E3D6C4]';
const texte = 'text-olivier-doux font-medium leading-relaxed';
const encadre = 'bg-lin rounded-2xl p-5 border border-[#E8DCCB]';

// Garantie légale de conformité et vices cachés : texte de l'encadré imposé
// pour la vente de biens (décret n° 2022-946 du 29 juin 2022, art. D. 211-2
// du Code de la consommation). À reproduire tel quel.
const GARANTIES = [
  "Le consommateur dispose d'un délai de deux ans à compter de la délivrance du bien pour obtenir la mise en œuvre de la garantie légale de conformité en cas d'apparition d'un défaut de conformité. Durant ce délai, le consommateur n'est tenu d'établir que l'existence du défaut de conformité et non la date d'apparition de celui-ci.",
  "Lorsque le contrat de vente du bien prévoit la fourniture d'un contenu numérique ou d'un service numérique de manière continue pendant une durée supérieure à deux ans, la garantie légale est applicable à ce contenu numérique ou ce service numérique tout au long de la période de fourniture prévue. Durant ce délai, le consommateur n'est tenu d'établir que l'existence du défaut de conformité affectant le contenu numérique ou le service numérique et non la date d'apparition de celui-ci.",
  "La garantie légale de conformité emporte obligation pour le professionnel, le cas échéant, de fournir toutes les mises à jour nécessaires au maintien de la conformité du bien.",
  "La garantie légale de conformité donne au consommateur droit à la réparation ou au remplacement du bien dans un délai de trente jours suivant sa demande, sans frais et sans inconvénient majeur pour lui.",
  "Si le bien est réparé dans le cadre de la garantie légale de conformité, le consommateur bénéficie d'une extension de six mois de la garantie initiale.",
  "Si le consommateur demande la réparation du bien, mais que le vendeur impose le remplacement, la garantie légale de conformité est renouvelée pour une période de deux ans à compter de la date de remplacement du bien.",
  "Le consommateur peut obtenir une réduction du prix d'achat en conservant le bien ou mettre fin au contrat en se faisant rembourser intégralement contre restitution du bien, si :",
];
const GARANTIES_CAS = [
  "1° Le professionnel refuse de réparer ou de remplacer le bien ;",
  "2° La réparation ou le remplacement du bien intervient après un délai de trente jours ;",
  "3° La réparation ou le remplacement du bien occasionne un inconvénient majeur pour le consommateur, notamment lorsque le consommateur supporte définitivement les frais de reprise ou d'enlèvement du bien non conforme, ou s'il supporte les frais d'installation du bien réparé ou de remplacement ;",
  "4° La non-conformité du bien persiste en dépit de la tentative de mise en conformité du vendeur restée infructueuse.",
];
const GARANTIES_FIN = [
  "Le consommateur a également droit à une réduction du prix du bien ou à la résolution du contrat lorsque le défaut de conformité est si grave qu'il justifie que la réduction du prix ou la résolution du contrat soit immédiate. Le consommateur n'est alors pas tenu de demander la réparation ou le remplacement du bien au préalable.",
  "Le consommateur n'a pas droit à la résolution de la vente si le défaut de conformité est mineur.",
  "Toute période d'immobilisation du bien en vue de sa réparation ou de son remplacement suspend la garantie qui restait à courir jusqu'à la délivrance du bien remis en état.",
  "Les droits mentionnés ci-dessus résultent de l'application des articles L. 217-1 à L. 217-32 du code de la consommation.",
  "Le vendeur qui fait obstacle de mauvaise foi à la mise en œuvre de la garantie légale de conformité encourt une amende civile d'un montant maximal de 300 000 euros, qui peut être porté jusqu'à 10 % du chiffre d'affaires moyen annuel (article L. 241-5 du code de la consommation).",
  "Le consommateur bénéficie également de la garantie légale des vices cachés en application des articles 1641 à 1649 du code civil, pour une durée de deux ans à compter de la découverte du défaut. Cette garantie donne droit à une réduction de prix si le bien est conservé ou à un remboursement intégral contre restitution du bien.",
];

function Etape({ n, children }: { n: number; children: React.ReactNode }) {
  return (
    <li className="flex gap-3 items-start">
      <span className="w-6 h-6 bg-terre-cuite text-white rounded-full flex items-center justify-center font-extrabold text-xs flex-shrink-0 mt-0.5">{n}</span>
      <span>{children}</span>
    </li>
  );
}

export default function CGVPage() {
  const sections = [
    { id: 'objet',           title: 'Objet & vendeur' },
    { id: 'produits',        title: 'Produits & disponibilité' },
    { id: 'prix',            title: 'Prix' },
    { id: 'commande',        title: 'Commande' },
    { id: 'remises',         title: 'Fidélité, parrainage & codes promo' },
    { id: 'livraison',       title: 'Livraison' },
    { id: 'paiement',        title: 'Paiement' },
    { id: 'retractation',    title: 'Droit de rétractation' },
    { id: 'conformite',      title: 'Réclamations' },
    { id: 'garanties',       title: 'Garanties légales' },
    { id: 'responsabilite',  title: 'Responsabilité' },
    { id: 'donnees',         title: 'Données personnelles' },
    { id: 'litiges',         title: 'Litiges & médiation' },
  ];

  return (
    <div className="min-h-screen bg-[#EDE3D5] text-olivier">

      {/* Hero */}
      <section className="bg-lin border-b border-[#E3D6C4] pt-5 pb-7 md:pt-8 md:pb-10 px-5 relative overflow-hidden">
        <div className="max-w-5xl mx-auto relative z-10">
          <Link href="/" className="inline-flex items-center gap-2 min-h-11 text-olivier-doux hover:text-brique font-bold text-sm transition-colors mb-3 group">
            <ArrowLeft className="w-4 h-4 group-hover:-translate-x-1 transition-transform" /> Retour boutique
          </Link>
          <div className="flex items-center gap-4 mb-4">
            <div className="w-11 h-11 bg-terre-pale rounded-[14px] flex items-center justify-center">
              <ShoppingBag className="w-6 h-6 text-brique" />
            </div>
            <span className="text-brique font-extrabold text-xs uppercase tracking-[0.14em]">Contrat de vente</span>
          </div>
          <h1 className="titre text-[44px] md:text-[64px] text-olivier leading-none">
            Conditions<br /><span className="italic font-medium text-terre-cuite">Générales de Vente</span>
          </h1>
          <p className="text-olivier-gris text-sm font-semibold mt-3">Dernière mise à jour : 17 décembre 2026 — Applicables à toute commande passée sur soleiletsaveurs.fr</p>
        </div>
      </section>

      <div className="max-w-5xl mx-auto py-8 md:py-14 px-5 flex flex-col md:flex-row gap-10 md:gap-14">

        {/* Sommaire sticky */}
        <aside className="md:w-56 flex-shrink-0 hidden md:block">
          <nav className="sticky top-20 space-y-0.5 bg-white rounded-3xl p-5 border border-[#E8DCCB]">
            <p className="text-xs font-extrabold uppercase tracking-[0.14em] text-brique mb-3">Sommaire</p>
            {sections.map((s) => (
              <a
                key={s.id}
                href={`#${s.id}`}
                className="block text-[13px] font-semibold text-olivier-doux hover:text-brique transition-colors py-1.5 border-l-2 border-transparent hover:border-terre-cuite pl-3"
              >
                {s.title}
              </a>
            ))}
          </nav>
        </aside>

        {/* Contenu */}
        <article className="flex-1 min-w-0 space-y-10 md:space-y-12 text-[15px]">

          <section id="objet" className="scroll-mt-20">
            <h2 className={titre}>1. Objet & vendeur</h2>
            <p className={texte}>
              Les présentes Conditions Générales de Vente (CGV) régissent contractuellement toute relation commerciale entre <strong className="text-olivier">Soleil et Saveurs</strong> (ci-après « le Vendeur ») et toute personne physique effectuant un achat sur le site <strong className="text-olivier">soleiletsaveurs.fr</strong> (ci-après « le Client »).
            </p>
            <div className={`${encadre} mt-4 space-y-1.5 text-[14px] ${texte}`}>
              <p className="font-extrabold text-xs uppercase text-brique tracking-widest mb-2">Le Vendeur</p>
              <p><strong className="text-olivier">SOLEIL ET SAVEURS</strong>, SAS au capital de 1 000 €</p>
              <p>Siège social : 6-8 avenue Henriette, 93170 Bagnolet</p>
              <p>RCS Bobigny 821 324 324 — SIRET 821 324 324 00028</p>
              <p>TVA intracommunautaire : FR33821324324</p>
              <p>E-mail : soleiletsaveurs.livraison@gmail.com — Téléphone et WhatsApp : 07 59 72 00 83</p>
            </div>
            <p className={`${texte} mt-4`}>
              Le Client reconnaît avoir pris connaissance des présentes CGV et les accepter avant toute commande. Soleil et Saveurs peut modifier les présentes CGV à tout moment ; les CGV applicables sont celles en vigueur à la date de la commande. Le contrat est conclu en langue française.
            </p>
          </section>

          <section id="produits" className="scroll-mt-20">
            <h2 className={titre}>2. Produits & disponibilité</h2>
            <p className={`${texte} mb-4`}>
              Soleil et Saveurs commercialise des fruits et légumes frais ainsi que des produits d&apos;épicerie. Nous privilégions les producteurs français et les produits de saison ; l&apos;origine de chaque produit est indiquée dans le catalogue. Les produits proposés sont ceux figurant au catalogue en ligne au moment de la consultation, dans la limite des stocks disponibles.
            </p>
            <div className="bg-terre-pale border border-[#F0DCCD] rounded-2xl p-5 space-y-2">
              <p className="font-extrabold text-xs uppercase text-brique tracking-widest mb-2">Spécificités produits frais</p>
              <p className={texte}>Les produits étant frais et périssables, leur disponibilité peut varier quotidiennement en fonction des récoltes. En cas d&apos;indisponibilité d&apos;un produit après validation de la commande, le Client est contacté et un avoir, une substitution ou le retrait du produit de la commande lui est proposé ; un produit non livré n&apos;est jamais facturé.</p>
            </div>
            <p className={`${texte} mt-4`}>
              Les photographies des produits sont présentées à titre illustratif. L&apos;aspect visuel exact peut légèrement varier selon les saisons et les variétés disponibles.
            </p>
          </section>

          <section id="prix" className="scroll-mt-20">
            <h2 className={titre}>3. Prix</h2>
            <p className={`${texte} mb-4`}>
              Les prix sont indiqués en euros (€), toutes taxes comprises (TTC), TVA incluse au taux en vigueur. Le prix des produits vendus au poids est indiqué au kilogramme ; le montant de chaque article est arrondi au centime.
            </p>
            <div className={`${encadre} space-y-3`}>
              <div className="flex justify-between items-center gap-3">
                <span className="font-extrabold text-xs uppercase text-olivier">Minimum de commande</span>
                <span className="text-olivier font-extrabold text-xs">10,00 €</span>
              </div>
              <div className="flex justify-between items-center gap-3">
                <span className="font-extrabold text-xs uppercase text-olivier">Frais de livraison — moins de 25 € d&apos;achats</span>
                <span className="text-brique font-extrabold text-xs">3,00 €</span>
              </div>
              <div className="flex justify-between items-center gap-3">
                <span className="font-extrabold text-xs uppercase text-olivier">Frais de livraison — de 25 à 40 € d&apos;achats</span>
                <span className="text-brique font-extrabold text-xs">1,50 €</span>
              </div>
              <div className="flex justify-between items-center gap-3">
                <span className="font-extrabold text-xs uppercase text-olivier">Livraison gratuite dès</span>
                <span className="text-[#166534] font-extrabold text-xs">40,00 €</span>
              </div>
            </div>
            <p className={`${texte} mt-4`}>
              La livraison est offerte pour toute adresse située à Chatou, Croissy-sur-Seine, Mareil-sur-Mauldre ou Saint-Nom-la-Bretèche, communes des points relais Soleil et Saveurs. Ailleurs dans les Yvelines, les frais dépendent du montant des produits, avant application des éventuelles remises : 3,00 € en dessous de 25,00 €, 1,50 € de 25,00 € à 40,00 €, et ils sont offerts dès 40,00 €. Le montant exact des frais est affiché dans le panier avant la validation de la commande. Le montant minimum de commande est de 10,00 €, après remises.
            </p>
            <p className={`${texte} mt-4`}>
              Soleil et Saveurs peut modifier ses prix à tout moment. Les prix applicables sont ceux affichés au moment de la validation de la commande.
            </p>
          </section>

          <section id="commande" className="scroll-mt-20">
            <h2 className={titre}>4. Passation de commande</h2>
            <p className={`${texte} mb-4`}>Pour passer commande, le Client :</p>
            <ol className={`space-y-3 ${texte}`}>
              <Etape n={1}>crée un compte ou se connecte à son espace personnel ;</Etape>
              <Etape n={2}>sélectionne les produits et les ajoute au panier ;</Etape>
              <Etape n={3}>renseigne l&apos;adresse de livraison (obligatoirement dans le 78) et choisit une date de livraison parmi celles proposées ;</Etape>
              <Etape n={4}>vérifie le récapitulatif affiché dans le panier : articles, quantités, remise éventuelle, frais de livraison, total, adresse et date ;</Etape>
              <Etape n={5}>valide sa commande en cliquant sur le bouton « Commander avec obligation de paiement ».</Etape>
            </ol>
            <p className={`${texte} mt-4`}>
              <strong className="text-olivier">Corriger une erreur :</strong> jusqu&apos;à la validation, le Client peut modifier les quantités, retirer un article, changer d&apos;adresse ou de date, ou revenir aux étapes précédentes. Après la validation, il peut nous contacter par WhatsApp ou par e-mail : tant que la commande n&apos;est pas partie en livraison, nous la modifions.
            </p>
            <p className={`${texte} mt-4`}>
              La validation de la commande implique l&apos;acceptation des présentes CGV et l&apos;obligation de payer le prix à la livraison. Un e-mail récapitulant la commande est envoyé au Client dès sa validation. La commande est ferme et définitive après validation.
            </p>
            <p className={`${texte} mt-4`}>
              <strong className="text-olivier">Archivage :</strong> les commandes sont conservées par Soleil et Saveurs pendant 10 ans. Le Client retrouve ses commandes dans son espace personnel et peut en obtenir une copie sur simple demande.
            </p>
            <p className={`${texte} mt-4`}>
              Soleil et Saveurs se réserve le droit de refuser ou d&apos;annuler une commande en cas de litige existant avec le Client ou de commande manifestement anormale ; le Client en est alors informé et aucun montant ne lui est dû.
            </p>
          </section>

          <section id="remises" className="scroll-mt-20">
            <h2 className={titre}>5. Fidélité, parrainage & codes promo</h2>
            <div className={`space-y-4 ${texte}`}>
              <p>
                <strong className="text-olivier">Programme de fidélité :</strong> chaque euro de commande (montant des produits après remises, hors frais de livraison, arrondi à l&apos;euro inférieur) rapporte 1 point. Dès 100 points, le Client peut activer dans le panier une remise de 10 % sur les produits de sa commande ; son utilisation consomme la totalité des points. Les points n&apos;ont aucune valeur monétaire et ne peuvent être ni échangés ni remboursés.
              </p>
              <p>
                <strong className="text-olivier">Parrainage :</strong> chaque Client dispose d&apos;un code de parrainage personnel, visible dans son espace personnel. Une personne qui n&apos;a pas encore de compte peut saisir ce code lors de la création de son compte. Lorsque cette personne (le filleul) passe sa première commande, le parrain et le filleul reçoivent chacun un bon de 10 % sur les produits, à activer dans le panier lors d&apos;une commande suivante. Chaque bon s&apos;utilise une seule fois. Un Client ne peut pas se parrainer lui-même, et le parrainage ne peut plus être ajouté après la première commande.
              </p>
              <p>
                <strong className="text-olivier">Codes promo :</strong> les codes promo donnent droit à la réduction indiquée, en pourcentage du montant des produits, selon les conditions propres à chaque code (période de validité, nombre d&apos;utilisations par client) communiquées avec le code. Un code expiré, épuisé ou déjà utilisé le nombre de fois permis est refusé au moment de la commande.
              </p>
              <p>
                <strong className="text-olivier">Une seule remise par commande :</strong> la remise fidélité, le bon de parrainage et les codes promo ne se cumulent pas entre eux. Les remises ne s&apos;appliquent pas aux frais de livraison et ne font pas perdre la livraison offerte, calculée sur le montant des produits avant remises.
              </p>
              <p>
                Soleil et Saveurs peut faire évoluer ou arrêter ces programmes ; les points et les bons déjà acquis restent alors utilisables pendant au moins 3 mois après l&apos;information des Clients. En cas d&apos;utilisation frauduleuse (comptes multiples, faux parrainages), les avantages obtenus peuvent être annulés.
              </p>
            </div>
          </section>

          <section id="livraison" className="scroll-mt-20">
            <h2 className={titre}>6. Livraison</h2>
            <div className={`space-y-4 ${texte}`}>
              <p>
                Soleil et Saveurs livre uniquement dans le département des Yvelines (78), dans toutes ses communes. L&apos;éligibilité d&apos;une adresse peut être vérifiée sur la <Link href="/livraison" className="text-brique hover:underline font-bold">page Livraison</Link>.
              </p>
              <div className={`${encadre} grid sm:grid-cols-3 gap-4 text-center`}>
                <div>
                  <p className="font-extrabold text-xs uppercase text-olivier mb-1">Livraison</p>
                  <p className="text-brique font-extrabold">15h – 20h</p>
                  <p className="text-xs text-olivier-gris font-semibold">Dès le lendemain</p>
                </div>
                <div>
                  <p className="font-extrabold text-xs uppercase text-olivier mb-1">Commande avant</p>
                  <p className="text-brique font-extrabold">Minuit</p>
                  <p className="text-xs text-olivier-gris font-semibold">La veille</p>
                </div>
                <div>
                  <p className="font-extrabold text-xs uppercase text-olivier mb-1">Zone</p>
                  <p className="text-brique font-extrabold">78</p>
                  <p className="text-xs text-olivier-gris font-semibold">Yvelines uniquement</p>
                </div>
              </div>
              <p>
                La livraison a lieu à la date choisie par le Client lors de la commande, entre 15h et 20h. Les dates proposées dépendent des jours de livraison et de la capacité disponible ; la date la plus proche possible est le lendemain de la commande.
              </p>
              <p>
                En cas d&apos;impossibilité de livraison (adresse incorrecte, absence du Client), Soleil et Saveurs contacte le Client pour convenir d&apos;une nouvelle modalité. Les produits frais non livrés ne peuvent être conservés ni remis en vente.
              </p>
              <p>
                Les produits voyagent aux risques de Soleil et Saveurs jusqu&apos;à leur remise au Client ou à la personne qu&apos;il a désignée.
              </p>
            </div>
          </section>

          <section id="paiement" className="scroll-mt-20">
            <h2 className={titre}>7. Paiement</h2>
            <p className={`${texte} mb-4`}>
              Le paiement s&apos;effectue à la livraison, <strong className="text-olivier">en espèces ou par carte bancaire</strong> auprès du livreur. Le paiement en ligne n&apos;est pas disponible à ce jour.
            </p>
            <p className={texte}>
              La commande est validée dès sa confirmation sur le site ; le règlement intervient à la réception des produits. Une facture est remise au Client sur simple demande.
            </p>
          </section>

          <section id="retractation" className="scroll-mt-20">
            <h2 className={titre}>8. Droit de rétractation</h2>
            <div className="bg-amber-50 border border-amber-100 rounded-2xl p-5 mb-4">
              <p className="font-extrabold text-xs uppercase text-amber-700 tracking-widest mb-2">Produits périssables — exception légale</p>
              <p className="text-amber-700 font-medium text-sm leading-relaxed">
                Conformément à l&apos;article L. 221-28, 4° du Code de la consommation, <strong>le droit de rétractation ne s&apos;applique pas aux biens susceptibles de se détériorer ou de se périmer rapidement</strong>, ce qui est le cas des produits frais proposés par Soleil et Saveurs.
              </p>
            </div>
            <p className={texte}>
              Pour les produits qui ne se détériorent pas rapidement (par exemple les fruits à coque ou les dattes), le Client dispose d&apos;un délai de 14 jours à compter de la livraison pour se rétracter, sans avoir à se justifier, en nous adressant une déclaration claire par e-mail, par WhatsApp ou au moyen du formulaire ci-dessous. Les produits concernés, non ouverts, sont repris à nos frais. Le Client est remboursé de leur prix au plus tard 14 jours après sa demande, par le même moyen de paiement ; nous pouvons attendre d&apos;avoir récupéré les produits.
            </p>
            <div className={`${encadre} mt-4 space-y-2 text-[14px] ${texte}`}>
              <p className="font-extrabold text-xs uppercase text-brique tracking-widest mb-2">Formulaire de rétractation</p>
              <p className="italic">(Veuillez compléter et renvoyer le présent formulaire uniquement si vous souhaitez vous rétracter du contrat.)</p>
              <p>À l&apos;attention de SOLEIL ET SAVEURS, 6-8 avenue Henriette, 93170 Bagnolet — soleiletsaveurs.livraison@gmail.com :</p>
              <p>Je/Nous (*) vous notifie/notifions (*) par la présente ma/notre (*) rétractation du contrat portant sur la vente du bien ci-dessous :</p>
              <p>Commandé le (*) / reçu le (*) :</p>
              <p>Nom du (des) consommateur(s) :</p>
              <p>Adresse du (des) consommateur(s) :</p>
              <p>Signature du (des) consommateur(s) (uniquement en cas de notification du présent formulaire sur papier) :</p>
              <p>Date :</p>
              <p className="text-[13px]">(*) Rayez la mention inutile.</p>
            </div>
            <p className={`${texte} mt-4`}>
              Si vous recevez un produit non conforme (avarie, erreur de produit), contactez-nous : voir l&apos;article 9 ci-dessous.
            </p>
          </section>

          <section id="conformite" className="scroll-mt-20">
            <h2 className={titre}>9. Réclamations</h2>
            <p className={`${texte} mb-4`}>
              Soleil et Saveurs s&apos;engage à livrer des produits conformes à la commande et aux normes de qualité en vigueur. En cas de problème (produit abîmé, manquant ou erroné), nous invitons le Client à nous le signaler <strong className="text-olivier">dans les 24 h suivant la livraison</strong>, avec une photo si possible : il s&apos;agit de produits frais, et un signalement rapide nous permet de vérifier et de vous proposer aussitôt un remplacement, un avoir ou un remboursement.
            </p>
            <p className={`${texte} mb-4`}>
              Ce délai pratique ne prive pas le Client des garanties légales décrites à l&apos;article 10.
            </p>
            <p className={texte}>
              Contact : <strong className="text-olivier">soleiletsaveurs.livraison@gmail.com</strong> ou via WhatsApp au <strong className="text-olivier">07 59 72 00 83</strong>.
            </p>
          </section>

          <section id="garanties" className="scroll-mt-20">
            <h2 className={titre}>10. Garanties légales</h2>
            <p className={`${texte} mb-4`}>
              Soleil et Saveurs est tenu des défauts de conformité des produits dans les conditions des articles L. 217-1 et suivants du Code de la consommation, et des vices cachés dans les conditions des articles 1641 et suivants du Code civil.
            </p>
            <div className={`${encadre} space-y-3 text-[14px] ${texte}`}>
              {GARANTIES.map((p) => <p key={p}>{p}</p>)}
              <div className="space-y-1.5 pl-3">
                {GARANTIES_CAS.map((p) => <p key={p}>{p}</p>)}
              </div>
              {GARANTIES_FIN.map((p) => <p key={p}>{p}</p>)}
            </div>
          </section>

          <section id="responsabilite" className="scroll-mt-20">
            <h2 className={titre}>11. Responsabilité</h2>
            <p className={texte}>
              Soleil et Saveurs ne saurait être tenu responsable d&apos;une indisponibilité temporaire du site. Sa responsabilité ne peut être engagée en cas de force majeure (intempéries, indisponibilité des récoltes) ; le Client en est alors informé dans les meilleurs délais. Ces dispositions ne limitent pas les droits du Client au titre des garanties légales ni son droit à réparation en cas de manquement de Soleil et Saveurs à ses obligations.
            </p>
          </section>

          <section id="donnees" className="scroll-mt-20">
            <h2 className={titre}>12. Données personnelles</h2>
            <p className={texte}>
              Les données personnelles collectées dans le cadre de la commande sont traitées conformément à notre <Link href="/rgpd" className="text-brique hover:underline font-bold">Politique de confidentialité (RGPD)</Link>.
              Elles sont utilisées pour le traitement et la livraison des commandes et, si le Client l&apos;a accepté, pour l&apos;envoi de nos offres ; elles ne sont jamais vendues ni cédées à des tiers.
            </p>
          </section>

          <section id="litiges" className="scroll-mt-20">
            <h2 className={titre}>13. Litiges & médiation</h2>
            <p className={`${texte} mb-4`}>
              Les présentes CGV sont soumises au droit français. En cas de litige, le Client s&apos;adresse en priorité à Soleil et Saveurs pour trouver une solution amiable.
            </p>
            <p className={`${texte} mb-4`}>
              À défaut de résolution amiable dans un délai raisonnable, le Client peut recourir gratuitement à la médiation de la consommation conformément aux articles L. 616-1 et R. 616-1 du Code de la consommation. À défaut, le litige est porté devant la juridiction compétente.
            </p>
          </section>

          {/* Liens vers les autres pages légales */}
          <div className="grid sm:grid-cols-2 gap-4 pt-8 border-t border-[#E8DCCB]">
            <Link href="/mentions" className="group flex items-center gap-4 bg-white border border-[#E8DCCB] p-5 rounded-2xl hover:border-terre-cuite hover:shadow-md transition-all">
              <div className="w-10 h-10 bg-lin rounded-xl flex items-center justify-center group-hover:bg-terre-pale transition-colors">
                <ShoppingBag className="w-5 h-5 text-olivier-gris group-hover:text-brique" />
              </div>
              <div>
                <p className="font-extrabold text-xs uppercase text-olivier">Mentions légales</p>
                <p className="text-xs text-olivier-gris font-semibold">Informations éditeur & hébergeur</p>
              </div>
            </Link>
            <Link href="/rgpd" className="group flex items-center gap-4 bg-white border border-[#E8DCCB] p-5 rounded-2xl hover:border-terre-cuite hover:shadow-md transition-all">
              <div className="w-10 h-10 bg-lin rounded-xl flex items-center justify-center group-hover:bg-terre-pale transition-colors">
                <ShoppingBag className="w-5 h-5 text-olivier-gris group-hover:text-brique" />
              </div>
              <div>
                <p className="font-extrabold text-xs uppercase text-olivier">RGPD</p>
                <p className="text-xs text-olivier-gris font-semibold">Politique de confidentialité</p>
              </div>
            </Link>
          </div>

        </article>
      </div>

      <footer className="py-10 border-t border-[#E3D6C4] text-center">
        <p className="text-xs font-bold uppercase tracking-[0.14em] text-olivier-gris">
          © 2026 Soleil et Saveurs — Bagnolet (93)
        </p>
      </footer>
    </div>
  );
}
