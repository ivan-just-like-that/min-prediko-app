'use client';

import { useState, useEffect, Suspense } from 'react';
import { useSearchParams } from 'next/navigation';
import Link from 'next/link';
import { generateContent } from '@/lib/api';
import { supabase } from '@/lib/supabase';
import { sanitizeCredits, hasNoCredits, syncCreditsFromResult } from '@/lib/credits';
import AuthModal from '@/components/AuthModal';
import {
  Compass,
  ChevronDown,
  Sparkles,
  BookOpen,
  Languages,
  Smile,
  Feather,
  BookMarked,
  Sprout,
  TrendingUp,
  ArrowUpRight,
  LogOut,
  KeyRound,
  Menu,
  X,
  Copy,
  Check,
  Trash2,
} from 'lucide-react';

// Hjälp-komponent för kopiera-knapp i Attio-stil
function KopieraKnapp({ text }) {
  const [kopierad, setKopierad] = useState(false);

  const hanteraKopiera = async () => {
    if (!text) return;
    try {
      await navigator.clipboard.writeText(text);
      setKopierad(true);
      setTimeout(() => setKopierad(false), 2000);
    } catch (err) {
      console.error('Kunde inte kopiera text:', err);
    }
  };

  return (
    <button
      type="button"
      onClick={hanteraKopiera}
      className={`px-3 py-1.5 text-xs font-semibold rounded-xl transition-all flex items-center gap-1.5 border ${
        kopierad
          ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
          : 'bg-white hover:bg-[#faf8f5] text-[#575c58] hover:text-[#1a1d1b] border-[#e8e4df]'
      }`}
      title="Kopiera text"
    >
      {kopierad ? (
        <>
          <Check className="w-3.5 h-3.5 text-emerald-600" />
          <span>Kopierat!</span>
        </>
      ) : (
        <>
          <Copy className="w-3.5 h-3.5" />
          <span>Kopiera</span>
        </>
      )}
    </button>
  );
}

function HistoriskKontextInnehall() {
  const searchParams = useSearchParams();
  const [bibelstalle, setBibelstalle] = useState('');
  const [kommentarSvar, setKommentarSvar] = useState('');
  const [laddar, setLaddar] = useState(false);
  const [felMeddelande, setFelMeddelande] = useState('');
  const [historik, setHistorik] = useState([]);

  // States för menyer
  const [toolsOpen, setToolsOpen] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  // --- STATE FÖR ANVÄNDARE OCH MODAL ---
  const [showAuthModal, setShowAuthModal] = useState(false);
  const [modalMessage, setModalMessage] = useState('');
  const [user, setUser] = useState(null);
  const [credits, setCredits] = useState(0);
  const [isTester, setIsTester] = useState(false);
  const [authLoading, setAuthLoading] = useState(true);

  const verktygLista = [
    { name: 'Predikoidéer', desc: 'Dispositioner & uppslag till söndagen', href: '/predikoideer', icon: Sparkles, isAi: true },
    { name: 'Kasualtal', desc: 'Dop, vigsel & begravning', href: '/kasualtal', icon: Feather, isAi: true },
    { name: 'Grekisk interlinjär läsare', desc: 'Grundtextanalys av Nya testamentet', href: '/grekiska', icon: Languages, isAi: false },
    { name: 'Hebreisk interlinjär läsare', desc: 'Grundtextanalys av Gamla testamentet', href: '/hebreiska', icon: Languages, isAi: false },
    { name: 'Historiska kommentarer', desc: 'Historisk & kulturell kontext', href: '/historik', icon: BookOpen, isAi: true },
    { name: 'Bibelatlas', desc: 'Interaktiv karta & historisk tidslinje', href: '/karta', icon: Compass, isAi: false },
    { name: 'Bibelstudieguiden', desc: 'Samtalsfrågor för grupper', href: '/bibelstudium', icon: BookMarked, isAi: true },
    { name: 'Barn & unga', desc: 'Andakter, lektioner & konfa-material', href: '/barn-och-unga', icon: Smile, isAi: true },
    { name: 'Predikantpepp', desc: 'Uppmuntran, quiz, poesi mm', href: '/predikantpepp', icon: Sprout, isAi: true },
    { name: 'Populärt', desc: 'Se vad andra utforskar', href: '/populart', icon: TrendingUp, isAi: false },
  ];

  // --- HÄMTA PROFIL OCH LYSSNA PÅ INLOGGNINGSÄNDRINGAR ---
  useEffect(() => {
    fetchProfile();

    const { data: authListener } = supabase.auth.onAuthStateChange((event, session) => {
      if (session?.user) {
        fetchProfile();
      } else {
        setUser(null);
        setCredits(0);
        setIsTester(false);
        setAuthLoading(false);
      }
    });

    return () => authListener.subscription.unsubscribe();
  }, []);

  const fetchProfile = async () => {
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) {
      setUser(null);
      setCredits(0);
      setIsTester(false);
      setAuthLoading(false);
      return;
    }
    setUser(user);

    const { data: profile, error } = await supabase
      .from('profiles')
      .select('credits, is_tester')
      .eq('id', user.id)
      .maybeSingle();

    if (error) {
      console.error('Kunde inte hämta profil från Supabase:', error);
    }

    if (profile) {
      setCredits(sanitizeCredits(profile.credits));
      setIsTester(Boolean(profile.is_tester));
    } else {
      setCredits(0);
      setIsTester(false);
    }
    setAuthLoading(false);
  };

  // Läs av URL-parameter ?text= och fyll i sökrutan automatiskt
  useEffect(() => {
    const urlText = searchParams.get('text');
    if (urlText) {
      const rensadText = urlText
        .replace(/^(Gammaltestamentlig text|Epistel|Evangelium):\s*/i, '')
        .trim();
      setBibelstalle(rensadText);
    }
  }, [searchParams]);

  // Läs in sparad historik från localStorage
  useEffect(() => {
    try {
      const sparad = localStorage.getItem('historiska_kommentarer_historik');
      if (sparad) {
        setHistorik(JSON.parse(sparad));
      }
    } catch (e) {
      console.error('Kunde inte läsa in historik:', e);
    }
  }, []);

  const arKrediterSlut = hasNoCredits(credits, isTester);

  const hanteraAnalys = async (e) => {
    e?.preventDefault();
    if (!bibelstalle.trim() || laddar) return;

    setFelMeddelande('');

    if (!user) {
      setModalMessage('Du måste vara inloggad för att använda verktyget.');
      setShowAuthModal(true);
      return;
    }

    if (hasNoCredits(credits, isTester)) {
      setCredits(0);
      setFelMeddelande('Du har 0 krediter kvar. Fyll på krediter för att hämta historiska kommentarer.');
      return;
    }

    setLaddar(true);

    const promptText = `
Ge en fördjupad historisk och vetenskaplig kommentar för följande bibelställe: "${bibelstalle}".

Svaret SKALL struktureras och delas upp i exakt följande punkter och underrubriker:

1. **Historisk kontext**
   a. **Tidsperiod**: När skrevs texten eller när utspelar sig händelsen?
   b. **Författare**: Vem anses ha skrivit texten utifrån traditionella och moderna forskningsperspektiv?
   c. **Avsedda åhörare**: Vilka var de ursprungliga mottagarna och vad var deras situation?

2. **Kulturell och social kontext**
   Ge en beskrivning av de samtida kulturella, sociala och religiösa förhållandena, traditionerna samt samhällsstrukturen som påverkar förståelsen av texten.

3. **Vetenskapliga perspektiv**
   a. **Samsyn**: Beskriv kort vad den moderna bibelvetenskapen och forskare i huvudsak är ense om gällande texten.
   b. **Debatt**: Ta upp olika infallsvinklar och teologiska debatter där teologer och forskare tycker olika eller där åsikterna går isär.

4. **Förslag på vidare läsning**
   Ge upp till maximalt 10 förslag på kända böcker, bibelkommentarer eller vetenskapliga skrifter som behandlar bibelstället. Prioritera svensk litteratur (t.ex. Svenskt Bibliskt Uppslagsverk, NT:s budskap, kommentarserier), men inkludera även kända internationella teologers skrifter.
`;

    try {
      const payload = {
        prompt: promptText,
        sida: 'historik',
        verktyg: 'Historisk kommentar',
        helgdag: 'Historisk kommentar',
        tema: bibelstalle,
      };

      const data = await generateContent(payload, () => {
        setModalMessage('Du måste vara inloggad för att använda verktyget.');
        setShowAuthModal(true);
      });

      syncCreditsFromResult(data, { setCredits, setIsTester });

      const nyttSvar = data?.text || 'Kunde inte generera historisk kommentar.';
      setKommentarSvar(nyttSvar);

      const nyPost = {
        id: Date.now(),
        bibelstalle: bibelstalle,
        svar: nyttSvar,
        tid: new Date().toLocaleDateString('sv-SE', {
          day: 'numeric',
          month: 'short',
          hour: '2-digit',
          minute: '2-digit',
        }),
      };

      const uppdaterad = [nyPost, ...historik];
      setHistorik(uppdaterad);
      localStorage.setItem('historiska_kommentarer_historik', JSON.stringify(uppdaterad));
    } catch (err) {
      syncCreditsFromResult(err, { setCredits, setIsTester });
      setFelMeddelande(err?.message || 'Det uppstod ett fel vid anropet.');
    } finally {
      setLaddar(false);
    }
  };

  const rensaHistorik = () => {
    if (confirm('Vill du rensa historiken för historiska kommentarer?')) {
      setHistorik([]);
      localStorage.removeItem('historiska_kommentarer_historik');
    }
  };

  return (
    <div className="min-h-screen bg-[#faf8f5] text-[#2d312e] font-sans antialiased selection:bg-[#2d3732] selection:text-white flex flex-col justify-between">
      <div>
        {/* HEADER */}
        <header className="sticky top-0 z-50 bg-[#faf8f5]/85 backdrop-blur-md border-b border-[#e8e4df]/80">
          <div className="max-w-6xl mx-auto px-6 h-16 flex items-center justify-between">
            {/* LOGOTYP & MENY */}
            <div className="flex items-center gap-8">
              <Link href="/" className="flex items-center gap-2">
                <span className="font-bold text-xl tracking-tight text-[#1a1d1b]">PREDIKA</span>
                <span className="text-[10px] font-semibold uppercase tracking-wider bg-[#f0ece6] text-[#2d3732] px-2 py-0.5 rounded-full border border-[#e8e4df]">
                  beta
                </span>
              </Link>

              {/* DESKTOP MENY */}
              <nav className="hidden md:flex items-center gap-1">
                <div className="relative" onMouseLeave={() => setToolsOpen(false)}>
                  <button
                    type="button"
                    onMouseEnter={() => setToolsOpen(true)}
                    onClick={() => setToolsOpen(!toolsOpen)}
                    className="flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-[#575c58] hover:text-[#1a1d1b] rounded-lg transition-colors"
                  >
                    Verktyg
                    <ChevronDown
                      className={`w-3.5 h-3.5 transition-transform duration-200 ${
                        toolsOpen ? 'rotate-180' : ''
                      }`}
                    />
                  </button>

                  {toolsOpen && (
                    <div
                      onMouseEnter={() => setToolsOpen(true)}
                      className="absolute top-full left-0 w-80 bg-white rounded-2xl border border-[#e8e4df] shadow-[0_10px_30px_rgba(0,0,0,0.08)] p-2 grid grid-cols-1 gap-1 animate-in fade-in slide-in-from-top-2 duration-150"
                    >
                      {verktygLista.map((v) => {
                        const Icon = v.icon;
                        return (
                          <Link
                            key={v.href}
                            href={v.href}
                            className="flex items-start gap-3 p-2.5 rounded-xl hover:bg-[#faf8f5] transition-colors group"
                          >
                            <div className="p-2 bg-[#faf8f5] border border-[#e8e4df] rounded-lg text-[#2d3732] group-hover:bg-[#2d3732] group-hover:text-white transition-colors shrink-0 mt-0.5">
                              <Icon className="w-4 h-4" />
                            </div>
                            <div>
                              <div className="text-xs font-bold text-[#1a1d1b] flex items-center gap-1.5">
                                {v.name}
                                {v.isAi && (
                                  <span className="inline-flex items-center px-1.5 py-0.2 rounded-full text-[9px] font-bold uppercase tracking-wider bg-emerald-50 text-emerald-800 border border-emerald-200/80">
                                    AI
                                  </span>
                                )}
                              </div>
                              <div className="text-[11px] text-[#8c918d] leading-snug">{v.desc}</div>
                            </div>
                          </Link>
                        );
                      })}
                    </div>
                  )}
                </div>

                <Link
                  href="/om"
                  className="px-3 py-2 text-xs font-semibold text-[#575c58] hover:text-[#1a1d1b] rounded-lg transition-colors"
                >
                  Om
                </Link>
              </nav>
            </div>

            {/* HÖGER NAVIGATION (LOGIN / KONTO) */}
            <div className="hidden md:flex items-center gap-4">
              {!authLoading && user ? (
                <div className="flex items-center gap-3">
                  <span className="text-xs text-[#575c58]">
                    {isTester ? '✨ Testkonto' : `⚡ ${sanitizeCredits(credits)} krediter`}
                  </span>
                  <button
                    type="button"
                    onClick={() => supabase.auth.signOut()}
                    className="px-3.5 py-2 text-xs font-semibold text-[#1a1d1b] bg-white border border-[#e8e4df] hover:bg-[#f0ece6] rounded-xl transition-colors flex items-center gap-1.5 shadow-sm"
                  >
                    <LogOut className="w-3.5 h-3.5" />
                    Logga ut
                  </button>
                </div>
              ) : (
                !authLoading && (
                  <button
                    type="button"
                    onClick={() => {
                      setModalMessage('Skapa ett konto för att få 10 gratisanrop!');
                      setShowAuthModal(true);
                    }}
                    className="px-4 py-2 text-xs font-semibold text-white bg-[#2d3732] hover:bg-[#1f2723] rounded-xl transition-all shadow-sm flex items-center gap-1.5 active:scale-95"
                  >
                    <KeyRound className="w-3.5 h-3.5" />
                    Logga in
                  </button>
                )
              )}
            </div>

            {/* MOBIL MENY-KNAPP */}
            <button
              type="button"
              onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
              className="md:hidden p-2 text-[#575c58] hover:text-[#1a1d1b]"
            >
              {mobileMenuOpen ? <X className="w-6 h-6" /> : <Menu className="w-6 h-6" />}
            </button>
          </div>

          {/* MOBIL MENY */}
          {mobileMenuOpen && (
            <div className="md:hidden bg-white border-b border-[#e8e4df] px-6 py-4 space-y-4">
              <div className="text-xs font-bold uppercase tracking-wider text-[#8c918d]">Verktyg</div>
              <div className="grid grid-cols-1 gap-2">
                {verktygLista.map((v) => (
                  <Link
                    key={v.href}
                    href={v.href}
                    onClick={() => setMobileMenuOpen(false)}
                    className="text-sm font-medium text-[#1a1d1b] py-1 flex items-center justify-between"
                  >
                    <span>{v.name}</span>
                    {v.isAi && (
                      <span className="inline-flex items-center px-1.5 py-0.2 rounded-full text-[9px] font-bold uppercase tracking-wider bg-emerald-50 text-emerald-800 border border-emerald-200/80">
                        AI
                      </span>
                    )}
                  </Link>
                ))}
              </div>
              <div className="pt-4 border-t border-[#e8e4df]">
                <Link
                  href="/om"
                  onClick={() => setMobileMenuOpen(false)}
                  className="block text-sm font-medium text-[#1a1d1b] mb-4"
                >
                  Om PREDIKA
                </Link>
                {user ? (
                  <button
                    type="button"
                    onClick={() => {
                      setMobileMenuOpen(false);
                      supabase.auth.signOut();
                    }}
                    className="w-full py-2.5 bg-[#f0ece6] rounded-xl text-xs font-semibold text-[#1a1d1b]"
                  >
                    Logga ut
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => {
                      setMobileMenuOpen(false);
                      setShowAuthModal(true);
                    }}
                    className="w-full py-2.5 bg-[#2d3732] text-white rounded-xl text-xs font-semibold"
                  >
                    Logga in
                  </button>
                )}
              </div>
            </div>
          )}
        </header>

        {/* ANVÄNDARSTATUS */}
        {user && (
          <div className="bg-white border-b border-[#e8e4df] py-2 px-6">
            <div className="max-w-[1100px] mx-auto flex justify-between items-center text-xs text-[#575c58]">
              <span className="truncate">
                Inloggad som: <strong className="text-[#1a1d1b]">{user.email}</strong>
              </span>
            </div>
          </div>
        )}

        {/* HUVUDINNEHÅLL */}
        <main className="max-w-[1100px] mx-auto px-6 pt-12 pb-16">
         {/* INTRO OCH SÖKFORMULÄR */}
          <div className="bg-white p-5 sm:p-8 rounded-2xl border border-[#e8e4df] shadow-[0_4px_20px_rgba(0,0,0,0.02)] mb-8">
            <div className="flex items-start sm:items-center justify-between gap-3 mb-3">
              <div className="flex items-center gap-3 min-w-0">
                <div className="w-10 h-10 rounded-xl bg-[#faf8f5] border border-[#e8e4df] flex items-center justify-center text-[#2d3732] shrink-0">
                  <BookOpen className="w-5 h-5" />
                </div>
                <h1 className="text-xl sm:text-2xl font-bold text-[#1a1d1b] tracking-tight leading-snug">
                  Histo&shy;riska kommentarer
                </h1>
              </div>
              <span className="shrink-0 mt-1 sm:mt-0 inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider bg-emerald-50 text-emerald-800 border border-emerald-200/80">
                AI
              </span>
            </div>

            <p className="text-xs sm:text-sm text-[#575c58] leading-relaxed mb-6">
              Ett kraftfullt verktyg för exegetisk och historisk fördjupning. Få en strukturerad genomgång av textens historiska kontext,
              ursprungliga mottagare och kulturella värld. Verktyget lyfter fram både den vetenskapliga samsynen och de spännande akademiska
              debatterna. Du får dessutom förslag på litteratur för att studera vidare.
            </p>

            {!authLoading && user && !isTester && credits !== null && arKrediterSlut && (
              <div className="mb-4 p-3 rounded-xl bg-amber-50 border border-amber-200 text-xs text-amber-900">
                Du har 0 krediter kvar. Fyll på krediter för att ta fram en historisk översikt.
              </div>
            )}

            <form onSubmit={hanteraAnalys} className="flex flex-col sm:flex-row gap-3">
              <input
                type="text"
                value={bibelstalle}
                onChange={(e) => setBibelstalle(e.target.value)}
                placeholder="T.ex. Jes 9:1-7, Luk 2:1-20, Rom 13:1-7..."
                className="flex-1 px-4 py-3 text-xs sm:text-sm bg-[#faf8f5] border border-[#e8e4df] rounded-xl text-[#1a1d1b] placeholder:text-[#a09a90] focus:outline-none focus:border-[#2d3732] focus:bg-white transition-all"
              />
              <button
                type="submit"
                disabled={laddar || (Boolean(user) && arKrediterSlut)}
                className="px-6 py-3 bg-[#2d3732] hover:bg-[#1f2723] text-white rounded-xl font-semibold text-xs sm:text-sm transition-colors disabled:opacity-50 disabled:cursor-not-allowed shadow-sm whitespace-nowrap cursor-pointer"
              >
                {laddar ? 'Hämtar kommentar...' : 'Hämta kommentar'}
              </button>
            </form>

            {felMeddelande && (
              <p className="mt-3 text-xs text-red-700 leading-relaxed">{felMeddelande}</p>
            )}
          </div>

          {/* SENASTE RESULTATET */}
          {kommentarSvar && (
            <div className="bg-white p-8 rounded-2xl border border-[#e8e4df] shadow-[0_4px_20px_rgba(0,0,0,0.02)] mb-8">
              <div className="flex justify-between items-center pb-4 border-b border-[#e8e4df] mb-6">
                <h2 className="text-sm font-bold text-[#1a1d1b]">
                  Historisk analys för{' '}
                  <span className="text-[#2d3732] underline decoration-[#e8e4df]">{bibelstalle}</span>:
                </h2>
                <KopieraKnapp text={kommentarSvar} />
              </div>
              <div className="text-xs sm:text-sm leading-relaxed text-[#2d312e] whitespace-pre-wrap font-sans">
                {kommentarSvar}
              </div>
            </div>
          )}

          {/* HISTORIKSEKTION */}
          <section className="bg-white p-8 rounded-2xl border border-[#e8e4df] shadow-[0_4px_20px_rgba(0,0,0,0.02)]">
            <div className="flex justify-between items-center mb-6 border-b border-[#e8e4df] pb-4">
              <h2 className="text-sm font-bold uppercase tracking-wider text-[#8c918d]">
                Sparade historiska kommentarer ({historik.length})
              </h2>
              {historik.length > 0 && (
                <button
                  type="button"
                  onClick={rensaHistorik}
                  className="bg-white hover:bg-[#faf8f5] text-[#575c58] hover:text-[#1a1d1b] border border-[#e8e4df] rounded-xl px-3 py-1.5 text-xs font-semibold transition-colors flex items-center gap-1.5"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  Rensa historik
                </button>
              )}
            </div>

            {historik.length === 0 ? (
              <p className="text-xs text-[#8c918d] italic py-2">
                Inga sparade kommentarer än. Skriv in ett bibelställe ovan för att starta.
              </p>
            ) : (
              <div className="space-y-4">
                {historik.map((item) => (
                  <div
                    key={item.id}
                    className="bg-[#faf8f5] p-6 rounded-2xl border border-[#e8e4df]"
                  >
                    <div className="flex justify-between items-center mb-3 border-b border-[#e8e4df] pb-3">
                      <span className="text-xs sm:text-sm font-bold text-[#1a1d1b]">
                        {item.bibelstalle}
                      </span>
                      <div className="flex items-center gap-3">
                        <span className="text-[11px] text-[#8c918d] font-semibold">
                          Kl. {item.tid}
                        </span>
                        <KopieraKnapp text={item.svar} />
                      </div>
                    </div>
                    <div className="text-xs sm:text-sm leading-relaxed text-[#2d312e] whitespace-pre-wrap font-sans">
                      {item.svar}
                    </div>
                    <div className="mt-4 pt-2.5 border-t border-[#e8e4df]/70">
                      <p className="text-[11px] leading-relaxed text-[#8c918d]">
                        AI-genererat arbetsstöd – dubbelkolla alltid bibelreferenser och årtal etc innan du använder texten.
                      </p>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>

          {/* NAVIGERA TILL ANDRA VERKTYG */}
          <section className="mt-16 pt-8 border-t border-[#e8e4df]">
            <h3 className="text-xs font-bold uppercase tracking-widest text-[#8c918d] mb-6 text-center">
              Utforska fler verktyg
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              {verktygLista
                .filter((v) => v.href !== '/historik')
                .map((v) => {
                  const Icon = v.icon;
                  return (
                    <Link key={v.href} href={v.href} className="group block">
                      <div className="p-5 bg-white rounded-2xl border border-[#e8e4df] hover:border-[#d6d0c7] hover:shadow-[0_8px_30px_rgba(0,0,0,0.04)] transition-all duration-200 h-full flex flex-col justify-between">
                        <div>
                          <div className="flex items-center justify-between mb-4">
                            <div className="w-9 h-9 rounded-xl bg-[#faf8f5] border border-[#e8e4df] flex items-center justify-center text-[#2d3732] group-hover:bg-[#2d3732] group-hover:text-white transition-colors">
                              <Icon className="w-4 h-4" />
                            </div>
                            <div className="flex items-center gap-2">
                              {v.isAi && (
                                <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider bg-emerald-50 text-emerald-800 border border-emerald-200/80">
                                  AI
                                </span>
                              )}
                              <ArrowUpRight className="w-4 h-4 text-[#c2beb6] group-hover:text-[#1a1d1b] transition-colors" />
                            </div>
                          </div>
                          <h4 className="text-sm font-bold text-[#1a1d1b] mb-1 group-hover:text-[#2d3732] transition-colors">
                            {v.name}
                          </h4>
                          <p className="text-xs text-[#575c58] leading-relaxed">{v.desc}</p>
                        </div>
                      </div>
                    </Link>
                  );
                })}
            </div>
          </section>
        </main>
      </div>

      {/* FOOTER */}
      <footer className="border-t border-[#e8e4df] bg-white py-16 mt-20">
        <div className="max-w-6xl mx-auto px-6 grid grid-cols-2 md:grid-cols-4 gap-8">
          <div className="col-span-2 space-y-3">
            <span className="font-bold text-lg tracking-tight text-[#1a1d1b]">PREDIKA</span>
            <p className="text-xs text-[#8c918d] max-w-xs leading-relaxed">
              En modern plattform för teologisk fördjupning, predikoförberedelse och undervisning.
            </p>
            <p className="text-[11px] text-[#8c918d]">© 2026 Patric Ivan</p>
          </div>

          <div className="space-y-3">
            <h4 className="text-xs font-bold uppercase tracking-wider text-[#1a1d1b]">Verktyg</h4>
            <ul className="space-y-2 text-xs text-[#575c58]">
              {verktygLista.map((v) => (
                <li key={v.href}>
                  <Link href={v.href} className="hover:text-[#1a1d1b] transition-colors">
                    {v.name}
                  </Link>
                </li>
              ))}
            </ul>
          </div>

          <div className="space-y-3">
            <h4 className="text-xs font-bold uppercase tracking-wider text-[#1a1d1b]">Information</h4>
            <ul className="space-y-2 text-xs text-[#575c58]">
              <li>
                <Link href="/om" className="hover:text-[#1a1d1b] transition-colors">
                  Om tjänsten
                </Link>
              </li>
              <li>
                <Link href="/pris" className="hover:text-[#1a1d1b] transition-colors">
                  Pris &amp; abonnemang
                </Link>
              </li>
              <li>
                <Link href="/integritet" className="hover:text-[#1a1d1b] transition-colors">
                  Integritetspolicy
                </Link>
              </li>
              <li>
                <Link href="/villkor" className="hover:text-[#1a1d1b] transition-colors">
                  Användarvillkor
                </Link>
              </li>
            </ul>
          </div>
        </div>
      </footer>

      {/* INLOGGNINGSMODAL */}
      <AuthModal
        isOpen={showAuthModal}
        onClose={() => setShowAuthModal(false)}
        message={modalMessage}
        onAuthSuccess={() => {
          setShowAuthModal(false);
          fetchProfile();
        }}
      />
    </div>
  );
}

export default function HistoriskKontext() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen bg-[#faf8f5] flex items-center justify-center text-xs text-[#575c58]">
          Laddar historiska kommentarer...
        </div>
      }
    >
      <HistoriskKontextInnehall />
    </Suspense>
  );
}