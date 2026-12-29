import { useState } from 'react';
import {
  ArrowRight,
  Calendar,
  CalendarDays,
  Clock,
  GraduationCap,
  Mail,
  MapPin,
  Megaphone,
  ShieldCheck,
  Trophy,
} from 'lucide-react';
import type { Aushang, SeminarEvent, Training, Turnier } from '../types';

interface VereinHomepageViewProps {
  trainings: Training[];
  turniere: Turnier[];
  seminare: SeminarEvent[];
  aushaenge?: Aushang[];
  thsAnmeldungAktiv?: boolean;
  roAnmeldungAktiv?: boolean;
  onSubmitKontakt?: (input: {
    name: string;
    email: string;
    telefon?: string;
    thema: string;
    nachricht: string;
    website?: string;
  }) => Promise<void>;
  onOpenGuestPortal: () => void;
  onOpenMemberApp: () => void;
}

export function VereinHomepageView({
  trainings,
  turniere,
  seminare,
  aushaenge = [],
  thsAnmeldungAktiv = true,
  roAnmeldungAktiv = true,
  onSubmitKontakt,
  onOpenGuestPortal,
  onOpenMemberApp,
}: VereinHomepageViewProps) {
  const [page, setPage] = useState<'start' | 'events' | 'impressum' | 'datenschutz'>('start');
  const [showMail, setShowMail] = useState(false);
  const openPage = (next: 'start' | 'events' | 'impressum' | 'datenschutz') => {
    setPage(next);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };
  const getMapsUrl = (location: string): string => {
    const q = String(location || '').trim();
    if (!q) return '';
    if (/^https?:\/\//i.test(q)) return q;
    const lower = q.toLowerCase();
    if (
      lower.includes('vereinsgelände') ||
      lower.includes('schönsreuth') ||
      lower.includes('hangleite') ||
      lower === 'platz'
    ) {
      return (
        'https://www.google.com/maps/search/?api=1&query=' +
        encodeURIComponent('HSV Lichtenfels, Hangleite, 96215 Lichtenfels')
      );
    }
    return 'https://www.google.com/maps/search/?api=1&query=' + encodeURIComponent(q);
  };
  const getLocationLabel = (location: string): string => {
    const q = String(location || '').trim();
    if (/^https?:\/\//i.test(q)) return 'Standort in Google Maps';
    return q;
  };
  const renderProtectedMail = () => {
    const user = ['in', 'fo'].join('');
    const host = ['hsv-lichtenfels', 'de'].join('.');
    const addr = `${user}@${host}`;
    return showMail ? (
      <a href={`mailto:${addr}`} className="font-semibold text-blue-700 hover:underline">
        {addr}
      </a>
    ) : (
      <button
        type="button"
        onClick={() => setShowMail(true)}
        className="font-semibold text-blue-700 hover:underline"
        title="Zum Anzeigen und Öffnen klicken (Spam-Schutz)"
      >
        info [at] hsv-lichtenfels [punkt] de
      </button>
    );
  };
  const [kName, setKName] = useState('');
  const [kEmail, setKEmail] = useState('');
  const [kTelefon, setKTelefon] = useState('');
  const [kThema, setKThema] = useState('Probetraining THS');
  const [kNachricht, setKNachricht] = useState('');
  const [kWebsite, setKWebsite] = useState(''); // Honeypot gegen Spam
  const [kBusy, setKBusy] = useState(false);
  const [kSent, setKSent] = useState(false);
  const [kError, setKError] = useState<string | null>(null);

  const handleKontaktSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!kName.trim() || !kEmail.trim() || !kNachricht.trim()) return;
    setKBusy(true);
    setKError(null);
    setKSent(false);
    try {
      if (onSubmitKontakt) {
        await onSubmitKontakt({
          name: kName.trim(),
          email: kEmail.trim(),
          telefon: kTelefon.trim() || undefined,
          thema: kThema,
          nachricht: kNachricht.trim(),
          website: kWebsite,
        });
      }
      setKSent(true);
      setKName('');
      setKEmail('');
      setKTelefon('');
      setKNachricht('');
      setKWebsite('');
    } catch (err) {
      setKError(err instanceof Error ? err.message : 'Nachricht konnte nicht gesendet werden.');
    } finally {
      setKBusy(false);
    }
  };
  const todayIso = new Date().toISOString().slice(0, 10);
  const upcomingSportTrainings = trainings
    .filter((t) => t.status !== 'Abgesagt' && t.datum >= todayIso && t.sportart !== 'Sonstiges')
    .sort((a, b) => a.datum.localeCompare(b.datum))
    .slice(0, 5);
  const upcomingAllgemein = trainings
    .filter((t) => t.status !== 'Abgesagt' && t.datum >= todayIso && t.sportart === 'Sonstiges')
    .sort((a, b) => a.datum.localeCompare(b.datum))
    .slice(0, 5);
  const upcomingTurniere = turniere
    .filter((t) => !t.abgesagt && (t.datumBis || t.datum) >= todayIso)
    .sort((a, b) => a.datum.localeCompare(b.datum))
    .slice(0, 6);
  const fmtIsoDate = (iso?: string) => {
    if (!iso) return '';
    const m = iso.match(/^(\d{4})-(\d{2})-(\d{2})$/);
    return m ? `${m[3]}.${m[2]}.${m[1]}` : iso;
  };
  const nextHeimThs = upcomingTurniere.find(
    (t) => t.sportart === 'THS' && (t.istHeimturnier || t.verein.toLowerCase().includes('lichtenfels'))
  );
  const nextHeimRo = upcomingTurniere.find(
    (t) => t.sportart === 'RO' && (t.istHeimturnier || t.verein.toLowerCase().includes('lichtenfels'))
  );
  const upcomingSeminare = seminare
    .filter((s) => s.datum >= todayIso)
    .sort((a, b) => a.datum.localeCompare(b.datum))
    .slice(0, 6);
  const homepageMeldungen = aushaenge.filter((a) => a.aktiv && a.aufHomepage);

  return (
    <div className="min-h-screen bg-slate-50/70 text-slate-900">
      {/* Moderner Sticky Header */}
      <header className="sticky top-0 z-30 border-b border-slate-200/80 bg-white/85 backdrop-blur-md">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-4 px-5 py-3">
          <button
            type="button"
            onClick={() => setPage('start')}
            className="flex items-center gap-3 text-left"
          >
            <img
              src="./verein/logo.png"
              alt="HSV Lichtenfels e.V. Logo"
              className="h-11 w-auto shrink-0 object-contain"
            />
            <div className="hidden sm:block">
              <div className="text-sm font-extrabold tracking-tight text-slate-900">
                HSV Lichtenfels e.V.
              </div>
              <div className="text-[11px] font-medium text-slate-500">
                BLV · Kreisgruppe 4 Oberfranken
              </div>
            </div>
          </button>

          <nav className="flex flex-wrap items-center gap-1 text-xs font-semibold">
            <button
              type="button"
              onClick={() => setPage('start')}
              className={`rounded-full px-3.5 py-1.5 transition ${
                page === 'start'
                  ? 'bg-blue-700 text-white shadow-sm'
                  : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
              }`}
            >
              Start
            </button>
            <a
              href="#gruppen"
              onClick={() => setPage('start')}
              className="rounded-full px-3.5 py-1.5 text-slate-600 transition hover:bg-slate-100 hover:text-slate-900"
            >
              Sport &amp; Training
            </a>
            <a
              href="#gelaende"
              onClick={() => setPage('start')}
              className="rounded-full px-3.5 py-1.5 text-slate-600 transition hover:bg-slate-100 hover:text-slate-900"
            >
              Gelände
            </a>
            <a
              href="#kontakt"
              onClick={() => setPage('start')}
              className="rounded-full px-3.5 py-1.5 text-slate-600 transition hover:bg-slate-100 hover:text-slate-900"
            >
              Kontakt
            </a>
            <button
              type="button"
              onClick={() => setPage('events')}
              className={`rounded-full px-3.5 py-1.5 transition ${
                page === 'events'
                  ? 'bg-blue-700 text-white shadow-sm'
                  : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
              }`}
            >
              Termine &amp; Turniere
            </button>
            <button
              type="button"
              onClick={onOpenMemberApp}
              className="ml-1 rounded-full bg-slate-900 px-4 py-1.5 text-white transition hover:bg-slate-800"
            >
              Mitglieder
            </button>
          </nav>
        </div>
      </header>

      {page === 'impressum' ? (
        <main className="mx-auto max-w-4xl space-y-6 px-5 py-12">
          <button
            type="button"
            onClick={() => openPage('start')}
            className="text-xs font-bold text-blue-700 hover:underline"
          >
            ← Zurück zur Startseite
          </button>
          <article className="space-y-5 rounded-3xl bg-white p-6 text-sm leading-relaxed text-slate-700 shadow-sm ring-1 ring-slate-200/70 sm:p-8">
            <h1 className="text-3xl font-extrabold tracking-tight text-slate-900">Impressum</h1>

            <section>
              <h2 className="text-base font-extrabold text-slate-900">Angaben gemäß § 5 DDG</h2>
              <p className="mt-1">
                <strong>Hundesportverein Lichtenfels e.V.</strong>
                <br />
                Hangleite
                <br />
                96215 Schönsreuth / Lichtenfels
              </p>
            </section>

            <section>
              <h2 className="text-base font-extrabold text-slate-900">Kontakt</h2>
              <p className="mt-1">
                E-Mail: {renderProtectedMail()}
                <br />
                Online-Formular:{' '}
                <button
                  type="button"
                  onClick={() => {
                    setPage('start');
                    window.setTimeout(() => {
                      document.getElementById('kontakt')?.scrollIntoView({ behavior: 'smooth' });
                    }, 50);
                  }}
                  className="font-semibold text-blue-700 hover:underline"
                >
                  Zum Online-Kontaktformular →
                </button>
              </p>
            </section>

            <section>
              <h2 className="text-base font-extrabold text-slate-900">Registereintrag</h2>
              <p className="mt-1">
                Eintragung im Vereinsregister.
                <br />
                Registergericht: Amtsgericht Lichtenfels
                <br />
                Registernummer: VR 107
              </p>
            </section>

            <section>
              <h2 className="text-base font-extrabold text-slate-900">
                Verantwortlich für den Inhalt nach § 18 Abs. 2 MStV
              </h2>
              <p className="mt-1">Vorstand in Vertretung: Isabella-Maria Pillath (Bella)</p>
            </section>

            <section>
              <h2 className="text-base font-extrabold text-slate-900">Haftung für Inhalte</h2>
              <p className="mt-1">
                Die Inhalte unserer Seiten wurden mit größter Sorgfalt erstellt. Für die Richtigkeit,
                Vollständigkeit und Aktualität der Inhalte können wir jedoch keine Gewähr übernehmen.
                Als Diensteanbieter sind wir gemäß § 7 Abs. 1 DDG für eigene Inhalte auf diesen Seiten
                nach den allgemeinen Gesetzen verantwortlich. Nach §§ 8 bis 10 DDG sind wir als
                Diensteanbieter jedoch nicht verpflichtet, übermittelte oder gespeicherte fremde
                Informationen zu überwachen oder nach Umständen zu forschen, die auf eine rechtswidrige
                Tätigkeit hinweisen. Bei Bekanntwerden von Rechtsverletzungen werden wir entsprechende
                Inhalte umgehend entfernen.
              </p>
            </section>

            <section>
              <h2 className="text-base font-extrabold text-slate-900">Haftung für Links</h2>
              <p className="mt-1">
                Unser Angebot enthält Links zu externen Websites Dritter, auf deren Inhalte wir keinen
                Einfluss haben. Deshalb können wir für diese fremden Inhalte auch keine Gewähr
                übernehmen. Für die Inhalte der verlinkten Seiten ist stets der jeweilige Anbieter
                oder Betreiber der Seiten verantwortlich. Bei Bekanntwerden von Rechtsverletzungen
                werden wir derartige Links umgehend entfernen.
              </p>
            </section>

            <section>
              <h2 className="text-base font-extrabold text-slate-900">Urheberrecht</h2>
              <p className="mt-1">
                Die durch den Seitenbetreiber erstellten Inhalte und Werke auf diesen Seiten unterliegen
                dem deutschen Urheberrecht. Downloads und Kopien dieser Seite sind nur für den privaten,
                nicht kommerziellen Gebrauch gestattet. Sollten Sie trotzdem auf eine
                Urheberrechtsverletzung aufmerksam werden, bitten wir um einen entsprechenden Hinweis.
              </p>
            </section>
          </article>
        </main>
      ) : page === 'datenschutz' ? (
        <main className="mx-auto max-w-4xl space-y-6 px-5 py-12">
          <button
            type="button"
            onClick={() => openPage('start')}
            className="text-xs font-bold text-blue-700 hover:underline"
          >
            ← Zurück zur Startseite
          </button>
          <article className="space-y-5 rounded-3xl bg-white p-6 text-sm leading-relaxed text-slate-700 shadow-sm ring-1 ring-slate-200/70 sm:p-8">
            <h1 className="text-3xl font-extrabold tracking-tight text-slate-900">
              Datenschutzerklärung
            </h1>

            <section>
              <h2 className="text-base font-extrabold text-slate-900">1. Verantwortlicher</h2>
              <p className="mt-1">
                <strong>Hundesportverein Lichtenfels e.V.</strong>
                <br />
                Hangleite, 96215 Schönsreuth / Lichtenfels
                <br />
                E-Mail: {renderProtectedMail()}
              </p>
            </section>

            <section>
              <h2 className="text-base font-extrabold text-slate-900">2. Allgemeines &amp; Hosting</h2>
              <p className="mt-1">
                Wir behandeln Ihre personenbezogenen Daten vertraulich und entsprechend den gesetzlichen
                Datenschutzvorschriften (DSGVO, BDSG, TDDDG). Diese Website wird über{' '}
                <strong>GitHub Pages</strong> (GitHub, Inc., USA; EU-US Data Privacy Framework)
                bereitgestellt. Beim Aufruf der Seite werden technisch notwendige Zugriffsdaten
                (z. B. IP-Adresse, Zeitpunkt, abgerufene Seite, Browsertyp, Betriebssystem) kurzzeitig
                in Server-Logfiles verarbeitet (Art. 6 Abs. 1 lit. f DSGVO).
              </p>
            </section>

            <section>
              <h2 className="text-base font-extrabold text-slate-900">
                3. Cookies &amp; lokale Speicherung
              </h2>
              <p className="mt-1">
                Diese öffentliche Homepage verwendet <strong>keine Tracking-, Analyse- oder Werbe-Cookies</strong>{' '}
                und bindet keine externen Social-Media-Plugins oder Kartendienste ein. Soweit im
                angeschlossenen Mitglieder- oder Gastportal technisch notwendige Speicherungen im Browser
                (z. B. für Einstellungen oder Anmelde-Status) erfolgen, geschieht dies ausschließlich auf
                Grundlage von § 25 Abs. 2 Nr. 2 TDDDG i.V.m. Art. 6 Abs. 1 lit. b bzw. f DSGVO.
              </p>
            </section>

            <section>
              <h2 className="text-base font-extrabold text-slate-900">
                4. Kontaktformular, Terminabruf &amp; E-Mail
              </h2>
              <p className="mt-1">
                Wenn Sie uns per Kontaktformular oder E-Mail eine Anfrage senden, werden Ihre Angaben
                (Name, E-Mail-Adresse, optional Telefonnummer, Thema und Nachricht) zur Bearbeitung Ihrer
                Anfrage und für eventuelle Rückfragen verarbeitet (Art. 6 Abs. 1 lit. b bzw. f DSGVO).
                Die technische Verarbeitung der Anfragen sowie die Anzeige aktueller Trainings-, Turnier-
                und Seminartermine erfolgt über <strong>Google Workspace / Google Apps Script</strong>{' '}
                (Google Ireland Limited, Dublin). Eine Weitergabe an sonstige Dritte erfolgt nicht ohne
                Ihre ausdrückliche Einwilligung. Anfragen werden nach abschließender Bearbeitung gelöscht,
                sofern keine gesetzlichen Aufbewahrungspflichten entgegenstehen.
              </p>
            </section>

            <section>
              <h2 className="text-base font-extrabold text-slate-900">
                5. Onlinepräsenzen in sozialen Medien
              </h2>
              <p className="mt-1">
                Soweit wir Präsenzen in sozialen Netzwerken unterhalten, gelten beim Aufruf der
                jeweiligen Plattformen die Datenschutzhinweise des jeweiligen Betreibers. Es werden auf
                dieser Homepage keine Social-Plugins automatisch geladen.
              </p>
            </section>

            <section>
              <h2 className="text-base font-extrabold text-slate-900">6. Ihre Rechte nach der DSGVO</h2>
              <ul className="mt-1 list-disc space-y-1 pl-5">
                <li><strong>Auskunft</strong> über Ihre gespeicherten Daten (Art. 15 DSGVO)</li>
                <li><strong>Berichtigung</strong> unrichtiger oder unvollständiger Daten (Art. 16 DSGVO)</li>
                <li><strong>Löschung</strong> Ihrer Daten, sofern keine Pflichten entgegenstehen (Art. 17 DSGVO)</li>
                <li><strong>Einschränkung der Verarbeitung</strong> (Art. 18 DSGVO)</li>
                <li><strong>Datenübertragbarkeit</strong> (Art. 20 DSGVO)</li>
                <li><strong>Widerspruch</strong> gegen die Verarbeitung (Art. 21 DSGVO)</li>
                <li>
                  <strong>Beschwerderecht</strong> bei einer Datenschutzaufsichtsbehörde (Art. 77 DSGVO),
                  z. B. beim Bayerischen Landesamt für Datenschutzaufsicht (BayLDA).
                </li>
              </ul>
            </section>
          </article>
        </main>
      ) : page === 'events' ? (
        <main className="mx-auto max-w-6xl space-y-8 px-5 py-12">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div>
              <span className="text-xs font-bold uppercase tracking-wider text-blue-700">
                Veranstaltungen
              </span>
              <h1 className="mt-1 text-3xl font-extrabold tracking-tight text-slate-900">
                Termine, Turniere &amp; Seminare
              </h1>
              <p className="mt-1.5 text-sm text-slate-600">
                Übersicht unserer nächsten Heimveranstaltungen in Schönsreuth.
              </p>
            </div>
            <button
              type="button"
              onClick={onOpenGuestPortal}
              className="inline-flex items-center gap-2 rounded-full bg-blue-700 px-5 py-2.5 text-xs font-bold text-white shadow-sm transition hover:bg-blue-800"
            >
              Zur Turnier- &amp; Seminaranmeldung
              <ArrowRight className="h-4 w-4" />
            </button>
          </div>

          <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
            <section className="rounded-2xl bg-white p-6 shadow-sm ring-1 ring-slate-200/70">
              <h2 className="flex items-center gap-2 text-base font-extrabold text-slate-900">
                <Calendar className="h-4 w-4 text-blue-700" />
                Anstehende Turniere
              </h2>
              <div className="mt-4 space-y-2.5 text-xs">
                {upcomingTurniere.length === 0 ? (
                  <p className="py-4 text-slate-500">Aktuell keine anstehenden Turniere.</p>
                ) : (
                  upcomingTurniere.map((t) => (
                    <div
                      key={t.id}
                      className="flex items-center justify-between rounded-xl bg-slate-50 px-4 py-3"
                    >
                      <div>
                        <div className="font-bold text-slate-900">{t.name || t.verein}</div>
                        <div className="mt-0.5 text-slate-500">
                          {t.datum} · {t.verein}
                        </div>
                      </div>
                      <span className="rounded-full bg-blue-50 px-2.5 py-1 text-[10px] font-bold text-blue-800 ring-1 ring-blue-100">
                        {t.sportart}
                      </span>
                    </div>
                  ))
                )}
              </div>
            </section>

            <section className="rounded-2xl bg-white p-6 shadow-sm ring-1 ring-slate-200/70">
              <h2 className="flex items-center gap-2 text-base font-extrabold text-slate-900">
                <GraduationCap className="h-4 w-4 text-blue-700" />
                Seminare &amp; Workshops
              </h2>
              <div className="mt-4 space-y-2.5 text-xs">
                {upcomingSeminare.length === 0 ? (
                  <p className="py-4 text-slate-500">Aktuell keine Seminare geplant.</p>
                ) : (
                  upcomingSeminare.map((s) => (
                    <div key={s.seminarId} className="rounded-xl bg-slate-50 px-4 py-3">
                      <div className="font-bold text-slate-900">{s.thema}</div>
                      <div className="mt-0.5 text-slate-500">
                        {s.datum} · Max. {s.maxTeilnehmer} Teilnehmer
                      </div>
                    </div>
                  ))
                )}
              </div>
            </section>
          </div>
        </main>
      ) : (
        <>
          {/* Full-Bleed Modern Hero */}
          <section className="relative h-[430px] w-full overflow-hidden sm:h-[490px]">
            <img
              src="./verein/gelaende-hero.jpg"
              alt="Vereinsgelände HSV Lichtenfels e.V. in Schönsreuth"
              className="h-full w-full object-cover object-center"
            />
            <div className="absolute inset-0 bg-gradient-to-r from-slate-950/80 via-slate-950/45 to-slate-950/15" />
            <div className="absolute inset-0 mx-auto flex max-w-6xl flex-col justify-center px-5 text-white">
              <span className="inline-flex w-fit items-center gap-2 rounded-full bg-white/15 px-3.5 py-1 text-[11px] font-semibold tracking-wide text-blue-100 ring-1 ring-white/25 backdrop-blur-sm">
                Hundesportverein Lichtenfels e.V. · Schönsreuth
              </span>
              <h1 className="mt-4 max-w-xl text-4xl font-extrabold leading-tight tracking-tight sm:text-5xl">
                Gemeinsam aktiv mit deinem Hund.
              </h1>
              <p className="mt-3 max-w-lg text-sm leading-relaxed text-slate-200 sm:text-base">
                Fairer Hundesport, starke Gemeinschaft und jede Menge Freude auf unserem
                weitläufigen Vereinsgelände direkt an den Teichen in der Hangleite.
              </p>
              <div className="mt-6 flex flex-wrap gap-3">
                <a
                  href="#kontakt"
                  className="inline-flex items-center gap-2 rounded-full bg-blue-600 px-5 py-2.5 text-xs font-bold text-white shadow-lg shadow-blue-900/30 transition hover:bg-blue-700"
                >
                  Probetraining anfragen
                  <ArrowRight className="h-4 w-4" />
                </a>
                <a
                  href="#gruppen"
                  className="inline-flex items-center gap-2 rounded-full bg-white/15 px-5 py-2.5 text-xs font-bold text-white ring-1 ring-white/30 backdrop-blur-sm transition hover:bg-white/25"
                >
                  Unsere Sportarten
                </a>
              </div>
            </div>
          </section>

          <main className="mx-auto max-w-6xl space-y-16 px-5 py-14">
            {/* Prominentes Anmelde-Banner (nur sichtbar, wenn THS oder RO freigeschaltet ist) */}
            {(thsAnmeldungAktiv || roAnmeldungAktiv) && (
              <section className="overflow-hidden rounded-3xl bg-gradient-to-r from-blue-900 via-blue-800 to-slate-900 p-6 text-white shadow-lg sm:p-7">
                <div className="flex flex-col items-start justify-between gap-5 md:flex-row md:items-center">
                  <div>
                    <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-400/20 px-3 py-1 text-[11px] font-bold uppercase tracking-wider text-emerald-200 ring-1 ring-emerald-300/30">
                      <span className="h-2 w-2 rounded-full bg-emerald-400" />
                      Online-Anmeldung geöffnet
                    </span>
                    <h2 className="mt-2.5 text-xl font-extrabold tracking-tight sm:text-2xl">
                      Jetzt für unsere Heimturniere anmelden
                    </h2>
                    <p className="mt-1 text-xs text-blue-100 sm:text-sm">
                      Direkt online melden – Einzel- oder Sammel-Anmeldung bequem in wenigen Klicks.
                    </p>
                    {((thsAnmeldungAktiv && nextHeimThs?.meldeschluss) ||
                      (roAnmeldungAktiv && nextHeimRo?.meldeschluss)) && (
                      <div className="mt-2.5 flex flex-wrap gap-2 text-[11px] font-semibold">
                        {thsAnmeldungAktiv && nextHeimThs?.meldeschluss && (
                          <span className="inline-flex items-center gap-1.5 rounded-full bg-white/10 px-2.5 py-0.5 text-emerald-100 ring-1 ring-white/20">
                            <Calendar className="h-3 w-3 text-emerald-300" />
                            THS Meldeschluss: {fmtIsoDate(nextHeimThs.meldeschluss)}
                          </span>
                        )}
                        {roAnmeldungAktiv && nextHeimRo?.meldeschluss && (
                          <span className="inline-flex items-center gap-1.5 rounded-full bg-white/10 px-2.5 py-0.5 text-violet-100 ring-1 ring-white/20">
                            <Calendar className="h-3 w-3 text-violet-300" />
                            RO Meldeschluss: {fmtIsoDate(nextHeimRo.meldeschluss)}
                          </span>
                        )}
                      </div>
                    )}
                  </div>
                  <div className="flex flex-wrap gap-2.5">
                    {thsAnmeldungAktiv && (
                      <button
                        type="button"
                        onClick={onOpenGuestPortal}
                        className="inline-flex items-center gap-2.5 rounded-2xl bg-emerald-500 px-5 py-2.5 text-left text-white shadow-md transition hover:bg-emerald-400"
                      >
                        <div>
                          <div className="text-xs font-extrabold sm:text-sm">THS-Turnieranmeldung</div>
                          {nextHeimThs?.datum && (
                            <div className="text-[11px] font-semibold text-emerald-50/90">
                              {fmtIsoDate(nextHeimThs.datum)}
                            </div>
                          )}
                        </div>
                        <ArrowRight className="h-4 w-4 shrink-0" />
                      </button>
                    )}
                    {roAnmeldungAktiv && (
                      <button
                        type="button"
                        onClick={onOpenGuestPortal}
                        className="inline-flex items-center gap-2.5 rounded-2xl bg-violet-500 px-5 py-2.5 text-left text-white shadow-md transition hover:bg-violet-400"
                      >
                        <div>
                          <div className="text-xs font-extrabold sm:text-sm">RO-Turnieranmeldung</div>
                          {nextHeimRo?.datum && (
                            <div className="text-[11px] font-semibold text-violet-50/90">
                              {fmtIsoDate(nextHeimRo.datum)}
                            </div>
                          )}
                        </div>
                        <ArrowRight className="h-4 w-4 shrink-0" />
                      </button>
                    )}
                  </div>
                </div>
              </section>
            )}

            {/* Aktuelle Meldungen aus der Admin-Rundmail (nur wenn „Auch auf Homepage“ aktiv) */}
            {homepageMeldungen.length > 0 && (
              <section className="space-y-3">
                <div className="flex items-center gap-2">
                  <Megaphone className="h-4 w-4 text-blue-700" />
                  <h2 className="text-xs font-extrabold uppercase tracking-wider text-blue-700">
                    Aktuelle Meldungen
                  </h2>
                </div>
                <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
                  {homepageMeldungen.slice(0, 4).map((m) => (
                    <article
                      key={m.id}
                      className={`rounded-2xl border p-4 shadow-sm ${
                        m.typ === 'warnung'
                          ? 'border-amber-200 bg-amber-50/70'
                          : m.typ === 'platz'
                          ? 'border-emerald-200 bg-emerald-50/60'
                          : 'border-blue-100 bg-white'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span
                          className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${
                            m.typ === 'warnung'
                              ? 'bg-amber-100 text-amber-800'
                              : m.typ === 'platz'
                              ? 'bg-emerald-100 text-emerald-800'
                              : 'bg-blue-50 text-blue-800'
                          }`}
                        >
                          {m.typ === 'warnung'
                            ? 'Wichtig'
                            : m.typ === 'platz'
                            ? 'Platz-Status'
                            : 'Vereins-Info'}
                        </span>
                        <span className="text-[11px] text-slate-400">{m.erstelltAm}</span>
                      </div>
                      <h3 className="mt-2 text-sm font-extrabold text-slate-900">{m.titel}</h3>
                      <p className="mt-1 whitespace-pre-line text-xs leading-relaxed text-slate-600">
                        {m.text}
                      </p>
                    </article>
                  ))}
                </div>
              </section>
            )}

            {/* Sportarten & Gruppen */}
            <section id="gruppen" className="scroll-mt-24">
              <div className="max-w-xl">
                <span className="text-xs font-bold uppercase tracking-wider text-blue-700">
                  Sport &amp; Training
                </span>
                <h2 className="mt-1 text-2xl font-extrabold tracking-tight text-slate-900 sm:text-3xl">
                  Für Einsteiger, Familienhunde &amp; Turniersportler
                </h2>
              </div>

              <div className="mt-7 grid grid-cols-1 gap-5 md:grid-cols-3">
                <div className="rounded-2xl bg-white p-6 shadow-sm ring-1 ring-slate-200/70 transition hover:-translate-y-0.5 hover:shadow-md">
                  <div className="inline-flex h-10 w-10 items-center justify-center rounded-xl bg-blue-50 text-sm font-extrabold text-blue-700">
                    THS
                  </div>
                  <h3 className="mt-4 text-lg font-extrabold text-slate-900">
                    Turnierhundsport
                  </h3>
                  <p className="mt-2 text-sm leading-relaxed text-slate-600">
                    Teamwork aus Mensch und Hund: Vierkampf, Sprint-VK, Dreikampf, Hindernisbahn,
                    CSC, Shorty und Geländelauf nach VDH PO 2025.
                  </p>
                </div>

                <div className="rounded-2xl bg-white p-6 shadow-sm ring-1 ring-slate-200/70 transition hover:-translate-y-0.5 hover:shadow-md">
                  <div className="inline-flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-50 text-sm font-extrabold text-emerald-700">
                    RO
                  </div>
                  <h3 className="mt-4 text-lg font-extrabold text-slate-900">
                    Rally Obedience
                  </h3>
                  <p className="mt-2 text-sm leading-relaxed text-slate-600">
                    Abwechslungsreiche Schilder-Parcours mit Fokus auf Kommunikation, Präzision und
                    Freude – für alle Altersklassen von Beginner bis Klasse 3.
                  </p>
                </div>

                <div className="rounded-2xl bg-white p-6 shadow-sm ring-1 ring-slate-200/70 transition hover:-translate-y-0.5 hover:shadow-md">
                  <div className="inline-flex h-10 w-10 items-center justify-center rounded-xl bg-amber-50 text-sm font-extrabold text-amber-700">
                    BH
                  </div>
                  <h3 className="mt-4 text-lg font-extrabold text-slate-900">
                    Basis, BH &amp; Kurse
                  </h3>
                  <p className="mt-2 text-sm leading-relaxed text-slate-600">
                    Grundgehorsam, Alltagssicherheit, Vorbereitung auf die Begleithundeprüfung
                    (BH/VT) sowie regelmäßig wechselnde Seminare.
                  </p>
                </div>
              </div>
            </section>

            {/* Trainingszeiten (kompakt) & aufgeteilte Termine */}
            <section className="rounded-3xl bg-white p-6 shadow-sm ring-1 ring-slate-200/70 sm:p-8">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-2.5">
                  <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-blue-50 text-blue-700">
                    <Clock className="h-5 w-5" />
                  </div>
                  <h2 className="text-xl font-extrabold tracking-tight text-slate-900">
                    Trainingszeiten &amp; aktuelle Termine
                  </h2>
                </div>
                <button
                  type="button"
                  onClick={() => setPage('events')}
                  className="text-xs font-bold text-blue-700 hover:underline"
                >
                  Alle Veranstaltungen →
                </button>
              </div>

              {/* Allgemeine Trainingszeiten – kompakt */}
              <div className="mt-4 flex flex-wrap gap-2 text-xs">
                <div className="inline-flex items-center gap-2 rounded-full bg-slate-50 px-3.5 py-1.5 ring-1 ring-slate-200/80">
                  <span className="font-bold text-amber-700">Montag</span>
                  <span className="text-slate-700">Unterordnungstraining</span>
                </div>
                <div className="inline-flex items-center gap-2 rounded-full bg-slate-50 px-3.5 py-1.5 ring-1 ring-slate-200/80">
                  <span className="font-bold text-emerald-700">Mittwoch</span>
                  <span className="text-slate-700">Rally Obedience (RO)</span>
                </div>
                <div className="inline-flex items-center gap-2 rounded-full bg-slate-50 px-3.5 py-1.5 ring-1 ring-slate-200/80">
                  <span className="font-bold text-blue-700">Freitag oder Samstag (nach Absprache)</span>
                  <span className="text-slate-700">THS Gerätetraining</span>
                </div>
              </div>

              {/* Aufgeteilte Termin-Kategorien */}
              <div className="mt-6 grid grid-cols-1 gap-4 md:grid-cols-2">
                {/* 1. Training */}
                <div className="rounded-2xl border border-slate-200/80 bg-slate-50/50 p-4">
                  <h3 className="flex items-center gap-2 text-sm font-extrabold text-slate-900">
                    <Clock className="h-4 w-4 text-blue-700" />
                    Nächste Trainings
                  </h3>
                  <div className="mt-3 space-y-2 text-xs">
                    {upcomingSportTrainings.length === 0 ? (
                      <p className="text-slate-500">Aktuell keine Trainings geplant.</p>
                    ) : (
                      upcomingSportTrainings.map((tr) => (
                        <div
                          key={tr.id}
                          className="flex items-start justify-between gap-2 rounded-xl bg-white px-3 py-2 ring-1 ring-slate-200/60"
                        >
                          <div>
                            <div className="font-bold text-slate-900">{tr.thema}</div>
                            <div className="text-[11px] text-slate-500">
                              {tr.datum}
                              {tr.uhrzeit ? ` · ${tr.uhrzeit}` : ''} ·{' '}
                              <a
                                href={getMapsUrl(tr.ort)}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="inline-flex items-center gap-0.5 font-medium text-blue-700 hover:underline"
                              >
                                <MapPin className="h-3 w-3 shrink-0" />
                                {getLocationLabel(tr.ort)}
                              </a>
                            </div>
                          </div>
                          <span className="shrink-0 rounded-full bg-blue-50 px-2 py-0.5 text-[10px] font-bold text-blue-800">
                            {tr.sportart}
                          </span>
                        </div>
                      ))
                    )}
                  </div>
                </div>

                {/* 2. Allgemeine Termine */}
                <div className="rounded-2xl border border-slate-200/80 bg-slate-50/50 p-4">
                  <h3 className="flex items-center gap-2 text-sm font-extrabold text-slate-900">
                    <CalendarDays className="h-4 w-4 text-slate-700" />
                    Allgemeine Termine
                  </h3>
                  <div className="mt-3 space-y-2 text-xs">
                    {upcomingAllgemein.length === 0 ? (
                      <p className="text-slate-500">Aktuell keine weiteren Vereinstermine.</p>
                    ) : (
                      upcomingAllgemein.map((tr) => (
                        <div
                          key={tr.id}
                          className="rounded-xl bg-white px-3 py-2 ring-1 ring-slate-200/60"
                        >
                          <div className="font-bold text-slate-900">{tr.thema}</div>
                          <div className="text-[11px] text-slate-500">
                            {tr.datum}
                            {tr.uhrzeit ? ` · ${tr.uhrzeit}` : ''} ·{' '}
                            <a
                              href={getMapsUrl(tr.ort)}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex items-center gap-0.5 font-medium text-blue-700 hover:underline"
                            >
                              <MapPin className="h-3 w-3 shrink-0" />
                              {getLocationLabel(tr.ort)}
                            </a>
                          </div>
                        </div>
                      ))
                    )}
                  </div>
                </div>

                {/* 3. Bevorstehende Turniere */}
                <div className="rounded-2xl border border-slate-200/80 bg-slate-50/50 p-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <h3 className="flex items-center gap-2 text-sm font-extrabold text-slate-900">
                      <Trophy className="h-4 w-4 text-blue-700" />
                      Bevorstehende Turniere
                    </h3>
                    <div className="flex flex-wrap gap-1.5">
                      {thsAnmeldungAktiv && (
                        <button
                          type="button"
                          onClick={onOpenGuestPortal}
                          className="rounded-full bg-teal-700 px-3 py-1 text-[11px] font-bold text-white shadow-sm transition hover:bg-teal-800"
                        >
                          THS-Anmeldung
                        </button>
                      )}
                      {roAnmeldungAktiv && (
                        <button
                          type="button"
                          onClick={onOpenGuestPortal}
                          className="rounded-full bg-violet-700 px-3 py-1 text-[11px] font-bold text-white shadow-sm transition hover:bg-violet-800"
                        >
                          RO-Anmeldung
                        </button>
                      )}
                    </div>
                  </div>
                  <div className="mt-3 space-y-2 text-xs">
                    {upcomingTurniere.length === 0 ? (
                      <p className="text-slate-500">Aktuell keine anstehenden Turniere.</p>
                    ) : (
                      upcomingTurniere.slice(0, 4).map((t) => (
                        <div
                          key={t.id}
                          className="flex items-start justify-between gap-2 rounded-xl bg-white px-3 py-2 ring-1 ring-slate-200/60"
                        >
                          <div>
                            <div className="font-bold text-slate-900">{t.name || t.verein}</div>
                            <div className="text-[11px] text-slate-500">
                              {t.datum} · {t.verein}
                            </div>
                          </div>
                          <span className="shrink-0 rounded-full bg-blue-50 px-2 py-0.5 text-[10px] font-bold text-blue-800">
                            {t.sportart}
                          </span>
                        </div>
                      ))
                    )}
                  </div>
                </div>

                {/* 4. Seminare */}
                <div className="rounded-2xl border border-slate-200/80 bg-slate-50/50 p-4">
                  <div className="flex items-center justify-between">
                    <h3 className="flex items-center gap-2 text-sm font-extrabold text-slate-900">
                      <GraduationCap className="h-4 w-4 text-emerald-700" />
                      Seminare &amp; Kurse
                    </h3>
                    <button
                      type="button"
                      onClick={onOpenGuestPortal}
                      className="text-[11px] font-bold text-emerald-700 hover:underline"
                    >
                      Anmelden
                    </button>
                  </div>
                  <div className="mt-3 space-y-2 text-xs">
                    {upcomingSeminare.length === 0 ? (
                      <p className="text-slate-500">Aktuell keine Seminare geplant.</p>
                    ) : (
                      upcomingSeminare.slice(0, 4).map((s) => (
                        <div
                          key={s.seminarId}
                          className="rounded-xl bg-white px-3 py-2 ring-1 ring-slate-200/60"
                        >
                          <div className="font-bold text-slate-900">{s.thema}</div>
                          <div className="text-[11px] text-slate-500">
                            {s.datum} · Max. {s.maxTeilnehmer} Teilnehmer
                          </div>
                        </div>
                      ))
                    )}
                  </div>
                </div>
              </div>
            </section>

            {/* Moderne Galerie */}
            <section id="gelaende" className="scroll-mt-24 space-y-5">
              <div>
                <span className="text-xs font-bold uppercase tracking-wider text-blue-700">
                  Impressionen
                </span>
                <h2 className="mt-1 text-2xl font-extrabold tracking-tight text-slate-900 sm:text-3xl">
                  Unser Gelände in der Hangleite
                </h2>
              </div>
              <div className="grid grid-cols-1 gap-5 md:grid-cols-12">
                <figure className="group overflow-hidden rounded-2xl bg-white shadow-sm ring-1 ring-slate-200/70 md:col-span-7">
                  <div className="overflow-hidden">
                    <img
                      src="./verein/gelaende-teich.jpg"
                      alt="Blick auf Platz und Teiche in Schönsreuth"
                      className="aspect-[16/10] w-full object-cover transition duration-500 group-hover:scale-105"
                    />
                  </div>
                  <figcaption className="px-5 py-3 text-xs font-medium text-slate-600">
                    Idyllische Lage direkt an den Teichen in Schönsreuth mit Vereinsheim &amp; Terrasse
                  </figcaption>
                </figure>
                <figure className="group overflow-hidden rounded-2xl bg-white shadow-sm ring-1 ring-slate-200/70 md:col-span-5">
                  <div className="overflow-hidden">
                    <img
                      src="./verein/gelaende-platz.jpg"
                      alt="THS-Geräte und Parcours aus der Luft"
                      className="aspect-[16/10] w-full object-cover transition duration-500 group-hover:scale-105 md:aspect-[4/3.48]"
                    />
                  </div>
                  <figcaption className="px-5 py-3 text-xs font-medium text-slate-600">
                    Voll ausgestatteter THS- &amp; RO-Trainingsplatz
                  </figcaption>
                </figure>
              </div>
            </section>

            {/* Kontakt & Anfahrt */}
            <section id="kontakt" className="scroll-mt-24 grid grid-cols-1 gap-5 md:grid-cols-2">
              <div className="rounded-2xl bg-white p-6 shadow-sm ring-1 ring-slate-200/70">
                <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-blue-50 text-blue-700">
                  <MapPin className="h-5 w-5" />
                </div>
                <h2 className="mt-4 text-lg font-extrabold text-slate-900">
                  Vereinsgelände &amp; Anfahrt
                </h2>
                <p className="mt-2 text-sm leading-relaxed text-slate-600">
                  <strong>HSV Lichtenfels e.V.</strong>
                  <br />
                  Hangleite · 96215 Lichtenfels (OT Schönsreuth)
                  <br />
                  Mitglied im BLV e.V. (Kreisgruppe 4 Oberfranken)
                </p>
                <p className="mt-3 text-xs leading-relaxed text-slate-600">
                  E-Mail: {renderProtectedMail()}
                  <br />
                  <a
                    href={getMapsUrl('HSV Lichtenfels, Hangleite, 96215 Lichtenfels')}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="mt-1 inline-flex items-center gap-1 font-semibold text-blue-700 hover:underline"
                  >
                    <MapPin className="h-3.5 w-3.5 shrink-0" />
                    Route in Google Maps öffnen →
                  </a>
                </p>
              </div>
              <div className="rounded-2xl bg-white p-6 shadow-sm ring-1 ring-slate-200/70">
                <div className="flex items-center gap-3">
                  <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-50 text-emerald-700">
                    <Mail className="h-5 w-5" />
                  </div>
                  <div>
                    <h2 className="text-lg font-extrabold text-slate-900">
                      Kontakt &amp; Probetraining
                    </h2>
                    <p className="text-xs text-slate-500">
                      Geht direkt an unsere Trainer &amp; in die Vereins-App
                    </p>
                  </div>
                </div>

                {kSent ? (
                  <div className="mt-4 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-xs text-emerald-900">
                    <div className="font-bold">Vielen Dank für deine Nachricht!</div>
                    <p className="mt-0.5">
                      Wir haben deine Anfrage erhalten und melden uns so schnell wie möglich bei dir.
                    </p>
                    <button
                      type="button"
                      onClick={() => setKSent(false)}
                      className="mt-2 font-bold text-emerald-700 underline"
                    >
                      Weitere Nachricht senden
                    </button>
                  </div>
                ) : (
                  <form onSubmit={handleKontaktSubmit} className="mt-4 space-y-2.5 text-xs">
                    {/* Unsichtbares Spam-Schutzfeld (Honeypot) */}
                    <input
                      type="text"
                      name="website"
                      value={kWebsite}
                      onChange={(e) => setKWebsite(e.target.value)}
                      tabIndex={-1}
                      autoComplete="off"
                      className="hidden"
                      aria-hidden="true"
                    />
                    <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                      <input
                        required
                        value={kName}
                        onChange={(e) => setKName(e.target.value)}
                        placeholder="Dein Name *"
                        className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs outline-none focus:border-blue-500"
                      />
                      <input
                        required
                        type="email"
                        value={kEmail}
                        onChange={(e) => setKEmail(e.target.value)}
                        placeholder="Deine E-Mail *"
                        className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs outline-none focus:border-blue-500"
                      />
                    </div>
                    <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                      <input
                        value={kTelefon}
                        onChange={(e) => setKTelefon(e.target.value)}
                        placeholder="Telefon (optional)"
                        className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs outline-none focus:border-blue-500"
                      />
                      <select
                        value={kThema}
                        onChange={(e) => setKThema(e.target.value)}
                        className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs outline-none focus:border-blue-500"
                      >
                        <option>Probetraining THS</option>
                        <option>Probetraining Rally Obedience</option>
                        <option>Unterordnung / BH / Basis</option>
                        <option>Turnier / Seminar</option>
                        <option>Allgemeine Anfrage</option>
                      </select>
                    </div>
                    <textarea
                      required
                      rows={3}
                      value={kNachricht}
                      onChange={(e) => setKNachricht(e.target.value)}
                      placeholder="Kurze Nachricht (z. B. Hund, Alter, Erfahrung) *"
                      className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs outline-none focus:border-blue-500"
                    />
                    {kError && (
                      <div className="rounded-lg bg-red-50 px-3 py-2 text-xs font-medium text-red-700">
                        {kError}
                      </div>
                    )}
                    <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                      <span className="inline-flex items-center gap-1 text-[11px] text-slate-500">
                        <ShieldCheck className="h-3.5 w-3.5 text-emerald-600" />
                        Zum Probetraining bitte Impfpass mitbringen
                      </span>
                      <button
                        type="submit"
                        disabled={kBusy}
                        className="rounded-full bg-blue-700 px-4 py-2 text-xs font-bold text-white shadow-sm transition hover:bg-blue-800 disabled:opacity-50"
                      >
                        {kBusy ? 'Wird gesendet…' : 'Nachricht senden'}
                      </button>
                    </div>
                  </form>
                )}
              </div>
            </section>
          </main>
        </>
      )}

      <footer className="border-t border-slate-200 bg-white py-6">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-4 px-5 text-xs text-slate-500">
          <div className="flex items-center gap-2.5">
            <img src="./verein/logo.png" alt="" className="h-7 w-auto object-contain opacity-90" />
            <span>© {new Date().getFullYear()} HSV Lichtenfels e.V.</span>
          </div>
          <div className="flex items-center gap-4">
            <button type="button" onClick={() => openPage('events')} className="hover:text-slate-800">
              Termine &amp; Turniere
            </button>
            <button type="button" onClick={onOpenMemberApp} className="hover:text-slate-800">
              Mitglieder-App
            </button>
            <button type="button" onClick={() => openPage('impressum')} className="hover:text-slate-800">
              Impressum
            </button>
            <button type="button" onClick={() => openPage('datenschutz')} className="hover:text-slate-800">
              Datenschutz
            </button>
          </div>
        </div>
      </footer>
    </div>
  );
}
