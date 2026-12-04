'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { supabase } from '@/lib/supabase';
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
  X
} from 'lucide-react';

const PREDIKOIDEER_VAL = new Set([
  'Predikodisposition',
  'Liknelser',
  'Psalmförslag',
  'Egna tankar',
]);

const TILLATNA_VERKTYG_ETIKETTER = new Set([
  'Predikodisposition',
  'Disposition',
  'Liknelser',
  'Psalmförslag',
  'Egna tankar',
  'Inledning',
  'Psalmer',
  'Andakt',
  'Lekar',
  'Fri sökning',
  'Sökning',
]);

function arSakerKortText(str, maxLangd = 75) {
  if (!str || typeof str !== 'string') return false;
  const trimmed = str.trim();
  if (!trimmed) return false;
  if (trimmed.length > maxLangd) return false;
  if (/[!?]/.test(trimmed)) return false;
  return true;
}

export default function PopulartPage() {
  const [sokningar, setSokningar] = useState([]);
  const [loading, setLoading] = useState(true);

  // States för menyer
  const [toolsOpen, setToolsOpen] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  // --- STATE FÖR ANVÄNDARE OCH MODAL ---
  const [showAuthModal, setShowAuthModal] = useState(false);
  const [modalMessage, setModalMessage] = useState('');
  const [user, setUser] = useState(null);
  const [credits, setCredits] = useState(null);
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

  useEffect(() => {
    fetchProfile();

    const { data: authListener } = supabase.auth.onAuthStateChange((event, session) => {
      if (session?.user) {
        fetchProfile();
      } else {
        setUser(null);
        setCredits(null);
        setIsTester(false);
        setAuthLoading(false);
      }
    });

    return () => authListener.subscription.unsubscribe();
  }, []);

  const fetchProfile = async () => {
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) {
      setAuthLoading(false);
      return;
    }
    setUser(user);

    const { data: profile } = await supabase
      .from('profiles')
      .select('*')
      .eq('id', user.id)
      .maybeSingle();

    if (profile) {
      const startCredits = profile.credits ?? profile.tokens ?? 0;
      setCredits(startCredits);
      setIsTester(profile.is_tester);
    }
    setAuthLoading(false);
  };

  useEffect(() => {
    async function hamtaSokningar() {
      const { data, error } = await supabase
        .from('popular_searches')
        .select('*')
        .not('sida', 'in', '("predikopepp","predikantpepp")')
        .order('created_at', { ascending: false })
        .limit(20);

      if (error) {
        console.error('Fel vid hämtning:', error);
      } else {
        setSokningar(data || []);
      }
      setLoading(false);
    }

    hamtaSokningar();
  }, []);

  const getSidaInfo = (sidaKey) => {
    switch (sidaKey) {
      case 'predikoideer':
        return { namn: 'Predikoidéer', url: '/predikoideer', icon: Sparkles };
      case 'historik':
        return { namn: 'Historiska kommentarer', url: '/historik', icon: BookOpen };
      case 'grekiska':
        return { namn: 'Rena grekiskan', url: '/grekiska', icon: Languages };
      case 'barn-unga':
      case 'barn-och-unga':
        return { namn: 'Barn & unga', url: '/barn-och-unga', icon: Smile };
      case 'kasualtal':
      case 'kasual':
        return { namn: 'Kasualtal', url: '/kasualtal', icon: Feather };
      default:
        return { namn: 'PREDIKA', url: '/', icon: Sparkles };
    }
  };

  const getVerktygEtikett = (item) => {
    if (item.sida === 'barn-unga' || item.sida === 'barn-och-unga') {
      return 'Barn & unga';
    }
    if (item.sida === 'kasualtal' || item.sida === 'kasual') {
      return 'Kasualtal';
    }

    if (item.sida === 'predikoideer') {
      if (item.verktyg === 'Disposition' || item.verktyg === 'Predikodisposition') {
        return 'Predikodisposition';
      }
      if (item.verktyg === 'Liknelser') {
        return 'Liknelser';
      }
      if (item.verktyg === 'Psalmförslag' || item.verktyg === 'Psalmer') {
        return 'Psalmförslag';
      }
      if (item.verktyg === 'Egna tankar' || item.verktyg === 'Fri sökning') {
        return 'Egna tankar';
      }
      return 'Egna tankar';
    }

    return TILLATNA_VERKTYG_ETIKETTER.has(item.verktyg) ? item.verktyg : 'Sökning';
  };

  const getKortRubrik = (item) => {
    if (item.sida === 'barn-unga' || item.sida === 'barn-och-unga') {
      const inriktning = item.verktyg || 'Andakt & budskap';
      const alderskategori = arSakerKortText(item.helgdag, 25) ? item.helgdag.trim() : '';
      return alderskategori ? `${inriktning} (${alderskategori})` : inriktning;
    }

    if (item.sida === 'kasualtal' || item.sida === 'kasual') {
      let tillfalle = 'Kasualtal';
      const kombineradText = `${item.verktyg || ''} ${item.helgdag || ''}`.toLowerCase();

      if (kombineradText.includes('dop')) {
        tillfalle = 'Doptal';
      } else if (kombineradText.includes('vigsel')) {
        tillfalle = 'Vigseltal';
      } else if (kombineradText.includes('begravning') || kombineradText.includes('grifte')) {
        tillfalle = 'Griftetal';
      }

      const harEgenKontext = kombineradText.includes('egen kontext');

      let renHelgdag = (item.helgdag || '')
        .replace(/^(doptal|vigseltal|griftetal|kasualtal)\s*\(/i, '')
        .replace(/\)$/, '')
        .replace(/doptal|vigseltal|griftetal|begravning/gi, '')
        .replace(/disposition|inledning|psalmförslag|egen fråga|fri sökning|egna tankar/gi, '')
        .replace(/[()•]/g, '')
        .trim();

      if (harEgenKontext) {
        const utanKontext = renHelgdag.replace(/egen kontext/gi, '').trim();
        return utanKontext && utanKontext.toLowerCase() !== 'ej angiven helgdag'
          ? `${tillfalle} (${utanKontext} • egen kontext)`
          : `${tillfalle} (egen kontext)`;
      }

      if (!arSakerKortText(renHelgdag, 60) || renHelgdag.toLowerCase() === 'ej angiven helgdag') {
        renHelgdag = 'Egen text';
      }

      return `${tillfalle} (${renHelgdag})`;
    }

    if (arSakerKortText(item.helgdag, 65) && item.helgdag.trim() !== 'Ej angiven helgdag') {
      return item.helgdag.trim();
    }

    if (arSakerKortText(item.predikotext, 60) && item.predikotext.trim() !== 'Ej angiven text') {
      return item.predikotext.trim();
    }

    return getVerktygEtikett(item);
  };

  return (
    <div className="min-h-screen bg-[#faf8f5] text-[#2d312e] font-sans antialiased selection:bg-[#2d3732] selection:text-white flex flex-col justify-between">
      <div>
        {/* HEADER */}
        <header className="sticky top-0 z-50 bg-[#faf8f5]/85 backdrop-blur-md border-b border-[#e8e4df]/80">
          <div className="max-w-6xl mx-auto px-6 h-16 flex items-center justify-between">
            <div className="flex items-center gap-8">
              <Link href="/" className="flex items-center gap-2">
                <span className="font-bold text-xl tracking-tight text-[#1a1d1b]">PREDIKA</span>
                <span className="text-[10px] font-semibold uppercase tracking-wider bg-[#f0ece6] text-[#2d3732] px-2 py-0.5 rounded-full border border-[#e8e4df]">
                  beta
                </span>
              </Link>

              <nav className="hidden md:flex items-center gap-1">
                <div className="relative" onMouseLeave={() => setToolsOpen(false)}>
                  <button 
                    type="button"
                    onMouseEnter={() => setToolsOpen(true)}
                    onClick={() => setToolsOpen(!toolsOpen)}
                    className="flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-[#575c58] hover:text-[#1a1d1b] rounded-lg transition-colors"
                  >
                    Verktyg
                    <ChevronDown className={`w-3.5 h-3.5 transition-transform duration-200 ${toolsOpen ? 'rotate-180' : ''}`} />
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

                <Link href="/om" className="px-3 py-2 text-xs font-semibold text-[#575c58] hover:text-[#1a1d1b] rounded-lg transition-colors">
                  Om
                </Link>
              </nav>
            </div>

            <div className="hidden md:flex items-center gap-4">
              {!authLoading && user ? (
                <div className="flex items-center gap-3">
                  <span className="text-xs text-[#575c58]">
                    {isTester ? '✨ Testkonto' : `⚡ ${credits ?? 0} krediter`}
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
              ) : !authLoading && (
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
              )}
            </div>

            <button 
              type="button"
              onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
              className="md:hidden p-2 text-[#575c58] hover:text-[#1a1d1b]"
            >
              {mobileMenuOpen ? <X className="w-6 h-6" /> : <Menu className="w-6 h-6" />}
            </button>
          </div>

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

        {user && (
          <div className="bg-white border-b border-[#e8e4df] py-2 px-6">
            <div className="max-w-[1100px] mx-auto flex justify-between items-center text-xs text-[#575c58]">
              <span className="truncate">Inloggad som: <strong className="text-[#1a1d1b]">{user.email}</strong></span>
            </div>
          </div>
        )}

        <main className="max-w-[1100px] mx-auto px-6 pt-12 pb-16">
          <div className="bg-white p-5 sm:p-8 rounded-2xl border border-[#e8e4df] shadow-[0_4px_20px_rgba(0,0,0,0.02)] mb-8">
            <div className="flex items-start sm:items-center gap-3 mb-3 min-w-0">
              <div className="w-10 h-10 rounded-xl bg-[#faf8f5] border border-[#e8e4df] flex items-center justify-center text-[#2d3732] shrink-0">
                <TrendingUp className="w-5 h-5 text-[#2d3732]" />
              </div>
              <h1 className="text-xl sm:text-2xl font-bold text-[#1a1d1b] tracking-tight leading-snug">
                Populärt bland kollegorna
              </h1>
            </div>
            
            <p className="text-xs sm:text-sm text-[#575c58] leading-relaxed">
              Se vad andra utforskar för helgdagar, teman och bibelställen just nu. Klicka på valfritt kort för att hoppa direkt in i förberedelsen.
            </p>
          </div>

          {loading ? (
            <div className="bg-white p-8 rounded-2xl border border-[#e8e4df] text-center text-[#575c58] text-xs sm:text-sm">
              Laddar senaste sökningarna...
            </div>
          ) : sokningar.length === 0 ? (
            <div className="bg-white p-8 rounded-2xl border border-[#e8e4df] text-center text-[#575c58] text-xs sm:text-sm">
              Inga sökningar har registrerats än.
            </div>
          ) : (
            <div className="grid gap-4 md:grid-cols-2">
              {sokningar.map((item) => {
                const info = getSidaInfo(item.sida);
                const Icon = info.icon;
                const verktygEtikett = getVerktygEtikett(item);

                const renText = item.predikotext && item.predikotext !== 'Ej angiven text'
                  ? item.predikotext.replace(/^(Gammaltestamentlig text|Epistel|Evangelium):\s*/i, '').trim()
                  : '';

                const harValdText = Boolean(renText && arSakerKortText(renText, 60));
                const predikotextLower = renText.toLowerCase();
                const valdTextTyp =
                  predikotextLower.includes('gammaltestamentlig') ||
                  predikotextLower.includes('gt:') ||
                  predikotextLower.startsWith('gt ') ||
                  predikotextLower.startsWith('gt')
                    ? 'gt'
                    : predikotextLower.includes('epistel')
                    ? 'epistel'
                    : 'evangelium';

                const renHelgdagNamn = (item.helgdag || '')
                  .replace(/^(doptal|vigseltal|griftetal|kasualtal)\s*\(/i, '').replace(/\)$/, '')
                  .replace(/doptal|vigseltal|griftetal|begravning/gi, '')
                  .replace(/disposition|inledning|psalmförslag|egen fråga|fri sökning|egna tankar/gi, '')
                  .replace(/egen kontext/gi, '')
                  .replace(/[()•]/g, '')
                  .trim();

                const sakerHelgdagParam =
                  arSakerKortText(renHelgdagNamn, 60) &&
                  renHelgdagNamn.toLowerCase() !== 'ej angiven helgdag'
                    ? renHelgdagNamn
                    : '';

                const kombinerad = `${item.verktyg || ''} ${item.helgdag || ''}`.toLowerCase();
                const kasualTypParam = kombinerad.includes('vigsel') ? 'vigsel' 
                  : kombinerad.includes('begravning') || kombinerad.includes('grifte') ? 'begravning' 
                  : 'dop';

                let malUrl = info.url;
                if (item.sida === 'barn-unga' || item.sida === 'barn-och-unga') {
                  malUrl = '/barn-och-unga';
                } else if (item.sida === 'kasualtal' || item.sida === 'kasual') {
                  const params = new URLSearchParams();
                  if (sakerHelgdagParam) params.set('helgdag', sakerHelgdagParam);
                  params.set('kasualTyp', kasualTypParam);
                  if (harValdText) {
                    params.set('textKalla', 'evangelieboken');
                    params.set('textTyp', valdTextTyp);
                  }
                  params.set('argang', item.argang || 'argang1');
                  malUrl = `${info.url}?${params.toString()}`;
                } else {
                  const params = new URLSearchParams();
                  if (sakerHelgdagParam) params.set('helgdag', sakerHelgdagParam);
                  if (harValdText) {
                    params.set('textKalla', 'evangelieboken');
                    params.set('textTyp', valdTextTyp);
                  }
                  params.set('argang', item.argang || 'argang1');
                  malUrl = `${info.url}?${params.toString()}`;
                }

                const visaTema =
                  item.tema &&
                  item.tema !== 'Ej angivet tema' &&
                  arSakerKortText(item.tema, 45);

                const visaValdText = harValdText;

                return (
                  <Link
                    key={item.id}
                    href={malUrl}
                    className="group block p-6 rounded-2xl border border-[#e8e4df] bg-white hover:border-[#d6d0c7] hover:shadow-[0_8px_30px_rgba(0,0,0,0.04)] transition-all duration-200"
                  >
                    <div className="flex items-center justify-between gap-2 mb-3">
                      <div className="flex items-center gap-1.5 text-xs text-[#2d3732] font-semibold">
                        <Icon className="w-3.5 h-3.5" />
                        <span>{info.namn}</span>
                      </div>

                      <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-[#faf8f5] text-[#575c58] border border-[#e8e4df]">
                        {verktygEtikett}
                      </span>
                    </div>

                    <h2 className="text-sm font-bold text-[#1a1d1b] group-hover:text-[#2d3732] transition-colors flex items-center justify-between">
                      <span>{getKortRubrik(item)}</span>
                      <ArrowUpRight className="w-4 h-4 text-[#c2beb6] group-hover:text-[#1a1d1b] transition-colors shrink-0" />
                    </h2>

                    {visaValdText && (
                      <p className="text-xs text-[#2d3732] mt-2 leading-relaxed">
                        <span className="font-semibold text-[#1a1d1b]">Vald text:</span> {renText}
                      </p>
                    )}

                    {visaTema && (
                      <p className="text-xs text-[#575c58] mt-1 leading-relaxed">
                        <span className="font-semibold text-[#1a1d1b]">Tema:</span> {item.tema.trim()}
                      </p>
                    )}
                  </Link>
                );
              })}
            </div>
          )}

          <section className="mt-16 pt-8 border-t border-[#e8e4df]">
            <h3 className="text-xs font-bold uppercase tracking-widest text-[#8c918d] mb-6 text-center">
              Utforska fler verktyg
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              {verktygLista.filter(v => v.href !== '/populart').map((v) => {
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
                        <p className="text-xs text-[#575c58] leading-relaxed">
                          {v.desc}
                        </p>
                      </div>
                    </div>
                  </Link>
                );
              })}
            </div>
          </section>
        </main>
      </div>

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
                  <Link href={v.href} className="hover:text-[#1a1d1b] transition-colors">{v.name}</Link>
                </li>
              ))}
            </ul>
          </div>

          <div className="space-y-3">
            <h4 className="text-xs font-bold uppercase tracking-wider text-[#1a1d1b]">Information</h4>
            <ul className="space-y-2 text-xs text-[#575c58]">
              <li><Link href="/om" className="hover:text-[#1a1d1b] transition-colors">Om tjänsten</Link></li>
              <li><Link href="/pris" className="hover:text-[#1a1d1b] transition-colors">Pris & abonnemang</Link></li>
              <li><Link href="/integritet" className="hover:text-[#1a1d1b] transition-colors">Integritetspolicy</Link></li>
              <li><Link href="/villkor" className="hover:text-[#1a1d1b] transition-colors">Användarvillkor</Link></li>
            </ul>
          </div>
        </div>
      </footer>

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