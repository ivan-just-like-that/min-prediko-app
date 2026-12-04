import { NextResponse } from 'next/server';
import { GoogleGenAI } from '@google/genai';
import { createClient } from '@supabase/supabase-js';
import { supabase } from '@/lib/supabase';

export const dynamic = 'force-dynamic';

const delay = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

const GUDSTJANST_ROLLER = [
  'Ingångspsalm',
  'Gradualpsalm',
  'Psalm efter predikan',
  'Nattvardspsalm',
  'Utgångspsalm',
];

function sanitizeNonNegativeInt(val, fallback = 0) {
  const num = Number(val);
  if (!Number.isFinite(num)) return Math.max(0, fallback);
  return Math.max(0, Math.floor(num));
}

// --- RATE LIMITING (Max 10 anrop per minut per IP) ---
const rateLimitMap = new Map();

function isRateLimited(ip) {
  const now = Date.now();
  const windowMs = 60 * 1000; // 1 minut
  const maxRequests = 10;      // Max 10 anrop per minut per IP

  const userRequests = rateLimitMap.get(ip) || [];
  const recentRequests = userRequests.filter((time) => now - time < windowMs);

  if (recentRequests.length >= maxRequests) {
    return true;
  }

  recentRequests.push(now);
  rateLimitMap.set(ip, recentRequests);
  return false;
}

async function refundCreditViaRpc(supabaseAdmin, userId, amount = 1) {
  if (!supabaseAdmin || !userId) return null;

  try {
    const { data, error } = await supabaseAdmin.rpc('refund_profile_credit', {
      p_user_id: userId,
      p_amount: amount,
    });

    const row = Array.isArray(data) ? data[0] : data;
    if (error || !row?.ok) {
      console.error('Kunde inte återbetala kredit via RPC:', error || row?.error_code);
      return null;
    }

    return sanitizeNonNegativeInt(row.remaining_credits, 0);
  } catch (err) {
    console.error('Oväntat fel vid refund_profile_credit:', err);
    return null;
  }
}

function isPsalmRequest({ verktyg, promptLabel, kategori, soktyp, promptText }) {
  const combined = `${verktyg || ''} ${promptLabel || ''} ${kategori || ''} ${soktyp || ''} ${promptText || ''}`.toLowerCase();
  return combined.includes('psalm');
}

function normalizePsalmNumber(raw) {
  if (raw === null || raw === undefined) return '';
  let str = String(raw)
    .replace(/^(?:psalm(?:en|er)?(?:\s+nr)?|nr)\s*/i, '')
    .trim();
  str = str.replace(/^(\d+)([a-z])$/, (_, digits, letter) => `${digits}${letter.toUpperCase()}`);
  return str;
}

function normalizeTitleForCompare(str) {
  return String(str || '')
    .toLowerCase()
    .replace(/[.,:;!?'"()–—-]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function titlesMatch(aiTitle, dbTitle) {
  const a = normalizeTitleForCompare(aiTitle);
  const b = normalizeTitleForCompare(dbTitle);
  if (!a || !b) return true;
  if (a === b) return true;
  if (b.includes(a) || a.includes(b)) return true;

  const wordsA = a.split(' ').filter((w) => w.length > 2);
  const wordsB = new Set(b.split(' ').filter((w) => w.length > 2));
  if (wordsA.length === 0 || wordsB.size === 0) return false;

  const overlap = wordsA.filter((w) => wordsB.has(w)).length;
  return overlap / Math.min(wordsA.length, wordsB.size) >= 0.6;
}

function formatPsalmMetaShort(row) {
  const parts = [];
  if (row.tema) {
    parts.push(row.underavdelning ? `${row.tema} – ${row.underavdelning}` : row.tema);
  }
  if (row.tidigare_kalla && row.tidigare_nummer) {
    parts.push(`tidigare ${row.tidigare_kalla} nr ${row.tidigare_nummer}`);
  } else if (row.tidigare_kalla) {
    parts.push(`tidigare ${row.tidigare_kalla}`);
  }
  if (row.ursprung) {
    parts.push(row.ursprung);
  }
  return parts.join(', ');
}

function cleanPlainTextLine(str) {
  return String(str || '')
    .replace(/[*#_`~]/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

function parseJsonSafe(rawText) {
  if (!rawText) return null;
  const trimmed = String(rawText).trim();
  try {
    return JSON.parse(trimmed);
  } catch {
    const fenced = trimmed.match(/```(?:json)?\s*([\s\S]*?)```/i);
    if (fenced?.[1]) {
      try {
        return JSON.parse(fenced[1].trim());
      } catch {
        return null;
      }
    }
    const objMatch = trimmed.match(/\{[\s\S]*\}/);
    if (objMatch?.[0]) {
      try {
        return JSON.parse(objMatch[0]);
      } catch {
        return null;
      }
    }
    return null;
  }
}

function pickRandomSample(items, count) {
  const copy = [...(items || [])];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy.slice(0, count);
}

async function fetchPsalmerVerificationPool(dbClient, candidateNumbers, { helgdag, tema, promptText }) {
  const selectCols =
    'nummer_text, nummer_sort, titel, tema, underavdelning, del, tidigare_kalla, tidigare_nummer, ursprung, notering';

  const byNummer = new Map();
  const pool = [];
  const seenPool = new Set();

  const addToPool = (items) => {
    for (const item of items || []) {
      if (!item?.nummer_text) continue;
      if (!byNummer.has(item.nummer_text)) {
        byNummer.set(item.nummer_text, item);
      }
      if (!seenPool.has(item.nummer_text)) {
        seenPool.add(item.nummer_text);
        pool.push(item);
      }
    }
  };

  if (candidateNumbers.length > 0) {
    const { data: exactRows, error: exactErr } = await dbClient
      .from('psalmer')
      .select(selectCols)
      .in('nummer_text', candidateNumbers);

    if (exactErr) {
      console.error('Fel vid verifiering av psalmnummer i public.psalmer:', exactErr);
    } else {
      addToPool(exactRows);
    }
  }

  const haystack = `${helgdag || ''} ${tema || ''} ${promptText || ''}`.toLowerCase();
  let preferredTema = null;
  if (
    haystack.includes('advent') ||
    haystack.includes('jul') ||
    haystack.includes('tretton') ||
    haystack.includes('fast') ||
    haystack.includes('påsk') ||
    haystack.includes('pingst') ||
    haystack.includes('kyrkoår')
  ) {
    preferredTema = 'Kyrkoåret';
  } else if (
    haystack.includes('morgon') ||
    haystack.includes('afton') ||
    haystack.includes('kväll') ||
    haystack.includes('sommar') ||
    haystack.includes('vinter') ||
    haystack.includes('årstid')
  ) {
    preferredTema = 'Dagens och årets tider';
  } else if (
    haystack.includes('nattvard') ||
    haystack.includes('dop') ||
    haystack.includes('kyrkan') ||
    haystack.includes('gudstjänst')
  ) {
    preferredTema = 'Kyrkan och nådemedlen';
  } else if (
    haystack.includes('lovsång') ||
    haystack.includes('tillbedjan')
  ) {
    preferredTema = 'Lovsång och tillbedjan';
  } else if (
    haystack.includes('tröst') ||
    haystack.includes('sorg') ||
    haystack.includes('förlåtelse') ||
    haystack.includes('bön') ||
    haystack.includes('trygghet')
  ) {
    preferredTema = 'Att leva av tro';
  }

  if (preferredTema) {
    const { data: temaRows, error: temaErr } = await dbClient
      .from('psalmer')
      .select(selectCols)
      .eq('tema', preferredTema)
      .limit(80);

    if (temaErr) {
      console.error('Fel vid hämtning av temapool:', temaErr);
    } else {
      addToPool(temaRows);
    }
  }

  const { data: nattvardRows, error: nattvardErr } = await dbClient
    .from('psalmer')
    .select(selectCols)
    .or('underavdelning.ilike.%nattvard%,tema.ilike.%nattvard%')
    .limit(50);

  if (nattvardErr) {
    console.error('Fel vid hämtning av nattvardspsalmer:', nattvardErr);
  } else {
    addToPool(nattvardRows);
  }

  const { data: broadRows, error: broadErr } = await dbClient
    .from('psalmer')
    .select(selectCols)
    .order('nummer_sort', { ascending: true })
    .limit(830);

  if (broadErr) {
    console.error('Fel vid hämtning av bred psalmpool:', broadErr);
  } else {
    addToPool(broadRows);
  }

  const nattvardPool = (nattvardRows && nattvardRows.length > 0)
    ? nattvardRows
    : pool.filter((p) =>
        `${p.underavdelning || ''} ${p.tema || ''}`.toLowerCase().includes('nattvard')
      );

  return { byNummer, pool, preferredTema, nattvardPool };
}

function pickReplacementPsalm(pool, usedNumbers, preferredTema) {
  const unused = pool.filter((p) => !usedNumbers.has(p.nummer_text));
  if (unused.length === 0) {
    return pool[0] || null;
  }

  // Blanda fritt över den breda oanvända poolen för att undvika att samma standardpsalmer upprepas
  const useThemedSubset = preferredTema && Math.random() < 0.35;
  if (useThemedSubset) {
    const themedUnused = unused.filter((p) => p.tema === preferredTema);
    if (themedUnused.length > 0) {
      return themedUnused[Math.floor(Math.random() * themedUnused.length)];
    }
  }

  return unused[Math.floor(Math.random() * unused.length)];
}

async function verifieraKasualPsalmnummerIText(dbClient, text, { helgdag, tema, promptText }) {
  if (!text) return text;

  const numRegex =
    /\b(?:psalm(?:en|er)?(?:\s+nr)?|nr\.?)\s*(\d+[a-zA-Z]?)(?:\s*(?:–|—|-|:)\s*([^\n.,;!?()]+)|(?:\s+["“]([^"”\n]+)["”]))?/gi;
  const matches = [...text.matchAll(numRegex)];
  if (matches.length === 0) return text;

  const candidateNums = [
    ...new Set(matches.map((m) => normalizePsalmNumber(m[1])).filter(Boolean)),
  ];
  const { byNummer, pool, preferredTema } = await fetchPsalmerVerificationPool(
    dbClient,
    candidateNums,
    { helgdag, tema, promptText }
  );

  if (pool.length === 0) return text;

  const usedNumbers = new Set();
  const invalidOrMismatchedNums = new Set();

  for (const m of matches) {
    const norm = normalizePsalmNumber(m[1]);
    if (!norm) continue;

    const dbRow = byNummer.get(norm);
    const trailingTitle = (m[2] || m[3] || '').trim();

    if (!dbRow) {
      invalidOrMismatchedNums.add(norm);
    } else if (trailingTitle && !titlesMatch(trailingTitle, dbRow.titel)) {
      invalidOrMismatchedNums.add(norm);
    } else {
      usedNumbers.add(norm);
    }
  }

  const replacedByNum = new Map();
  for (const norm of invalidOrMismatchedNums) {
    if (usedNumbers.has(norm)) continue;
    const replacement = pickReplacementPsalm(pool, usedNumbers, preferredTema);
    if (replacement?.nummer_text) {
      usedNumbers.add(replacement.nummer_text);
      replacedByNum.set(norm, replacement.nummer_text);
    }
  }

  if (replacedByNum.size === 0) return text;

  return text.replace(numRegex, (fullMatch, rawNum) => {
    const norm = normalizePsalmNumber(rawNum);
    const validReplacement = replacedByNum.get(norm);
    if (!validReplacement) return fullMatch;
    return fullMatch.replace(rawNum, validReplacement);
  });
}

function buildVerifiedPsalmPlainText({
  parsedJson,
  byNummer,
  pool,
  preferredTema,
  tema,
  arPredikoideer,
}) {
  const usedNumbers = new Set();
  const rawMainList = Array.isArray(parsedJson?.fem_psalmer)
    ? parsedJson.fem_psalmer
    : Array.isArray(parsedJson?.psalmer)
      ? parsedJson.psalmer
      : [];

  const verifiedMain = GUDSTJANST_ROLLER.map((roll, idx) => {
    const candidate =
      rawMainList.find(
        (item) =>
          String(item?.roll || item?.funktion || item?.rubrik || '')
            .toLowerCase()
            .trim() === roll.toLowerCase()
      ) || rawMainList[idx] || {};

    const normalizedNum = normalizePsalmNumber(
      candidate?.nummer ?? candidate?.nummer_text ?? candidate?.psalmnummer
    );
    const aiTitle = candidate?.titel || '';
    const dbRow = normalizedNum ? byNummer.get(normalizedNum) : null;

    let chosenRow = null;
    let wasReplaced = false;

    if (dbRow && titlesMatch(aiTitle, dbRow.titel) && !usedNumbers.has(dbRow.nummer_text)) {
      chosenRow = dbRow;
    } else {
      chosenRow = pickReplacementPsalm(pool, usedNumbers, preferredTema);
      wasReplaced = true;
    }

    if (chosenRow?.nummer_text) {
      usedNumbers.add(chosenRow.nummer_text);
    }

    const rawMotivation = cleanPlainTextLine(
      candidate?.motivering || candidate?.motivering_text || ''
    );
    const motivering = wasReplaced || !rawMotivation
      ? `Passar gudstjänstens text och ordning (${roll.toLowerCase()}) och är verifierad i psalmboken.`
      : rawMotivation;

    return {
      roll,
      row: chosenRow,
      motivering,
    };
  });

  const rawAlternatives = Array.isArray(parsedJson?.alternativ)
    ? parsedJson.alternativ
    : Array.isArray(parsedJson?.alternativa_nummer)
      ? parsedJson.alternativa_nummer
      : [];

  const verifiedAlternatives = [];
  for (const rawAlt of rawAlternatives) {
    if (verifiedAlternatives.length >= 5) break;
    const rawNum =
      typeof rawAlt === 'object' && rawAlt !== null
        ? rawAlt.nummer ?? rawAlt.nummer_text ?? rawAlt.psalmnummer
        : rawAlt;
    const rawAltTitle =
      typeof rawAlt === 'object' && rawAlt !== null ? rawAlt.titel || '' : '';

    const normalizedNum = normalizePsalmNumber(rawNum);
    const dbRow = normalizedNum ? byNummer.get(normalizedNum) : null;

    if (dbRow && titlesMatch(rawAltTitle, dbRow.titel) && !usedNumbers.has(dbRow.nummer_text)) {
      usedNumbers.add(dbRow.nummer_text);
      verifiedAlternatives.push(dbRow.nummer_text);
    }
  }

  while (verifiedAlternatives.length < 5) {
    const fallbackRow = pickReplacementPsalm(pool, usedNumbers, preferredTema);
    if (!fallbackRow) break;
    usedNumbers.add(fallbackRow.nummer_text);
    verifiedAlternatives.push(fallbackRow.nummer_text);
  }

  const lines = [];

  if (arPredikoideer) {
    const aiHeaderLine = cleanPlainTextLine(
      parsedJson?.inledningsrad || parsedJson?.inledning || ''
    );
    lines.push(aiHeaderLine || `Tema: ${tema} | Liturgisk färg: [FÄRG]`);
    lines.push('');
  }

  for (const item of verifiedMain) {
    if (!item.row) continue;
    const meta = formatPsalmMetaShort(item.row);
    const psalmRad = meta
      ? `Nr ${item.row.nummer_text} – ${item.row.titel} (${meta})`
      : `Nr ${item.row.nummer_text} – ${item.row.titel}`;

    lines.push(item.roll.toUpperCase());
    lines.push(cleanPlainTextLine(psalmRad));
    lines.push(item.motivering);
    lines.push('');
  }

  lines.push('Alternativ');
  lines.push(verifiedAlternatives.join(', '));

  return lines.join('\n').trim();
}

export async function POST(req) {
  let supabaseAdmin = null;
  let userId = null;
  let profile = null;
  let isTester = false;
  let arPeppSida = false;
  let creditConsumed = false;
  let currentCredits = 0;

  try {
    // 1. Rate Limiting
    const ip = req.headers.get('x-forwarded-for')?.split(',')[0] || '127.0.0.1';
    if (isRateLimited(ip)) {
      return NextResponse.json(
        { text: 'Du har gjort för många anrop just nu. Vänta en minut och försök igen.' },
        { status: 429 }
      );
    }

    // 2. Autentisering via Supabase Header Token
    const authHeader = req.headers.get('authorization');
    if (!authHeader) {
      return NextResponse.json(
        { text: 'Du måste vara inloggad för att göra anrop.' },
        { status: 401 }
      );
    }

    const token = authHeader.replace('Bearer ', '');
    const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
    const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
    supabaseAdmin = createClient(supabaseUrl, serviceRoleKey);

    const { data: { user }, error: authError } = await supabaseAdmin.auth.getUser(token);

    if (authError || !user) {
      return NextResponse.json(
        { text: 'Din inloggningssession har gått ut. Vänligen logga in igen.' },
        { status: 401 }
      );
    }

    userId = user.id;

    // 3. Hämta användarens profil
    const { data: fetchedProfile, error: profileError } = await supabaseAdmin
      .from('profiles')
      .select('*')
      .eq('id', user.id)
      .maybeSingle();

    if (profileError || !fetchedProfile) {
      console.error('Söker profil fel:', profileError);
      return NextResponse.json(
        { text: 'Kunde inte hämta din användarprofil och dina krediter.' },
        { status: 400 }
      );
    }

    profile = fetchedProfile;

    const body = await req.json();

    const promptText = body.prompt || body.message || body.question || '';
    const helgdag = body.helgdag || 'Ej angiven helgdag';
    const tema = body.tema || 'Ej angivet tema';
    const valdPredikotext = body.valdPredikotext || 'Ej angiven text';
    const sida = body.sida || 'standard';
    const argang = body.argang || 'argang1';
    const verktyg = body.verktyg || body.promptLabel || body.kategori || 'Sökning';

    arPeppSida = sida === 'predikopepp' || sida === 'predikantpepp';
    const todayStr = new Date().toISOString().split('T')[0]; // YYYY-MM-DD
    isTester = Boolean(profile.is_tester);

    // Läs av nuvarande krediter (aldrig under 0)
    const nuvarandeCredits = sanitizeNonNegativeInt(profile.credits ?? 0, 0);
    currentCredits = nuvarandeCredits;

    if (!promptText.trim()) {
      return NextResponse.json(
        { text: 'Ingen fråga skickades med.' },
        { status: 400 }
      );
    }

    // --- KREDIT- OCH GRÄNSKONTROLL ---
    if (arPeppSida) {
      // PREDIKANTPEPP: Dagsgräns på 10 anrop utan kreditavdrag
      let currentPeppCount = sanitizeNonNegativeInt(profile.pepp_count_today || 0, 0);
      const lastPeppDate = profile.last_pepp_date;

      if (lastPeppDate !== todayStr) {
        currentPeppCount = 0;
      }

      if (!isTester && currentPeppCount >= 10) {
        return NextResponse.json(
          { text: 'Du har nått dagsgränsen på 10 pepp-anrop för idag. Välkommen åter imorgon!' },
          { status: 429 }
        );
      }

      // Uppdatera pepp-räknaren för dagen
      if (!isTester) {
        await supabaseAdmin
          .from('profiles')
          .update({
            pepp_count_today: currentPeppCount + 1,
            last_pepp_date: todayStr,
          })
          .eq('id', user.id);
      }
    } else if (!isTester) {
      // ÖVRIGA SIDOR: Atomärt kreditavdrag via RPC innan AI-anrop (aldrig under 0)
      if (nuvarandeCredits <= 0) {
        return NextResponse.json(
          {
            text: 'Dina gratisanrop är slut! Skapa ett nytt konto eller uppgradera för att fortsätta.',
            remainingCredits: 0,
            tokensLeft: 0,
          },
          { status: 403 }
        );
      }

      const { data: creditData, error: creditError } = await supabaseAdmin.rpc(
        'consume_profile_credit',
        {
          p_user_id: user.id,
          p_amount: 1,
        }
      );

      const creditRow = Array.isArray(creditData) ? creditData[0] : creditData;
      if (creditError || !creditRow) {
        console.error('Fel vid consume_profile_credit i /api/generate:', creditError);
        return NextResponse.json(
          {
            text: 'Kunde inte kontrollera eller dra kredit just nu. Försök igen.',
            remainingCredits: nuvarandeCredits,
            tokensLeft: nuvarandeCredits,
          },
          { status: 500 }
        );
      }

      currentCredits = sanitizeNonNegativeInt(creditRow.remaining_credits, nuvarandeCredits);

      if (!creditRow.ok) {
        return NextResponse.json(
          {
            text: 'Dina gratisanrop är slut! Skapa ett nytt konto eller uppgradera för att fortsätta.',
            remainingCredits: currentCredits,
            tokensLeft: currentCredits,
          },
          { status: 403 }
        );
      }

      creditConsumed = true;
    }

    // 4. Spara anonyma, strukturerade sökdata till Populärt (aldrig privat eller fritext!)
    const populartMeta = body.populart && typeof body.populart === 'object' ? body.populart : null;
    const arPrivatEllerFritext = Boolean(
      populartMeta?.innehallerPrivatText || populartMeta?.innehallerFritext
    );

    const safeHelgdag = populartMeta
      ? populartMeta.helgdag || populartMeta.alder || 'Ej angiven helgdag'
      : helgdag;

    const safeTema = populartMeta
      ? populartMeta.tema || populartMeta.lekTyp || 'Ej angivet tema'
      : tema;

    const safePredikotext = populartMeta
      ? populartMeta.bibelstalle || 'Ej angiven text'
      : valdPredikotext;

    const safeVerktyg = populartMeta?.soktyp || verktyg;
    const safeKasualTyp = populartMeta?.kasualTyp || null;
    const harEgenKontext = populartMeta?.kontextEtikett === 'egen kontext';

    let formateradHelgdag = safeHelgdag;
    if (safeKasualTyp) {
      if (harEgenKontext) {
        formateradHelgdag =
          safeHelgdag && safeHelgdag !== 'Ej angiven helgdag'
            ? `${safeKasualTyp} (${safeHelgdag} • egen kontext)`
            : `${safeKasualTyp} (egen kontext)`;
      } else {
        formateradHelgdag = `${safeKasualTyp} (${safeHelgdag})`;
      }
    }

    const harStruktureradData =
      safeHelgdag !== 'Ej angiven helgdag' ||
      safePredikotext !== 'Ej angiven text' ||
      Boolean(safeKasualTyp) ||
      harEgenKontext;

    if (!arPeppSida && !arPrivatEllerFritext && harStruktureradData) {
      try {
        const dbClient = supabaseAdmin || supabase;
        const { error: popularError } = await dbClient.from('popular_searches').insert([
          {
            sida,
            helgdag: formateradHelgdag,
            tema: safeTema,
            argang,
            predikotext: safePredikotext,
            verktyg: safeVerktyg,
          },
        ]);
        if (popularError) {
          console.error('Fel vid sparning till Supabase:', popularError);
        }
      } catch (popularErr) {
        console.error('Oväntat fel vid sparning till popular_searches:', popularErr);
      }
    }

    const arPsalmFraga = isPsalmRequest({
      verktyg,
      promptLabel: body.promptLabel,
      kategori: body.kategori,
      soktyp: populartMeta?.soktyp,
      promptText,
    });

    const arKasualSida =
      sida === 'kasualtal' ||
      Boolean(safeKasualTyp) ||
      /\b(dop|vigsel|begravning|doptal|vigseltal|griftetal)\b/i.test(
        `${helgdag} ${promptText}`
      );

    const arKasualPsalmForslag = arPsalmFraga && arKasualSida;
    const arMassPsalmForslag = arPsalmFraga && !arKasualSida;

    const arGrekiskaEllerHistorik =
      sida === 'grekiska' ||
      sida === 'historik' ||
      sida === 'historisk-kommentar' ||
      verktyg?.toLowerCase().includes('grekisk') ||
      verktyg?.toLowerCase().includes('historik');

    const valdTemp = arMassPsalmForslag ? 0.9 : arGrekiskaEllerHistorik ? 0.3 : 0.7;
    const valdThinkingLevel = arGrekiskaEllerHistorik ? 'medium' : 'low';
    const inkluderaFraga = body.inkluderaFraga ?? true;

    const apiKey = process.env.GEMINI_API_KEY || process.env.GOOGLE_AI_KEY;
    if (!apiKey) {
      if (creditConsumed) {
        const refunded = await refundCreditViaRpc(supabaseAdmin, user.id, 1);
        if (typeof refunded === 'number') currentCredits = refunded;
        creditConsumed = false;
      }
      return NextResponse.json(
        {
          text: 'GEMINI_API_KEY saknas i miljövariablerna på Vercel.',
          remainingCredits: currentCredits,
          tokensLeft: currentCredits,
        },
        { status: 500 }
      );
    }

    const ai = new GoogleGenAI({ apiKey });

    const fragaInstruktion = inkluderaFraga
      ? "Avsluta alltid ditt svar med rubriken 'EN REFLEKTERANDE FRÅGA FÖR DIN FÖRBEREDELSE:' följt av en kort, fördjupande och existentiell fråga som kan hjälpa prästen vidare i sin egen tankeprocess."
      : "Avsluta INTE med någon reflekterande fråga.";

    const arPredikoideer = sida === 'predikoideer';
    const inledningsInstruktion = arPredikoideer
      ? `Inled ALLTID ditt svar med följande rad längst upp (bestäm den teologiskt korrekta liturgiska färgen enligt Svenska kyrkans kyrkoår baserat på helgdagen):\nTema: ${tema} | Liturgisk färg: [FÄRG]`
      : `Gå direkt på svaret utan några inledande rader. Du får ABSOLUT INTE skriva ut 'Tema:' eller 'Liturgisk färg:'.`;

    const dbClient = supabaseAdmin || supabase;
    const psalmPoolData = arMassPsalmForslag
      ? await fetchPsalmerVerificationPool(dbClient, [], {
          helgdag: safeHelgdag,
          tema: safeTema,
          promptText,
        })
      : null;

    const nattvardInspiration = psalmPoolData?.nattvardPool?.length
      ? pickRandomSample(psalmPoolData.nattvardPool, 8)
          .map((p) => `${p.nummer_text} (${p.titel})`)
          .join(', ')
      : '';

    const psalmJsonSystemInstruction = `
    Du är en liturgisk assistent för svenska gudstjänster i Svenska kyrkan (med utrymme för en bredare ekumenisk kontext).
    Aktuell helgdag: ${safeHelgdag}
    Tema: ${safeTema}
    Aktiv predikotext: ${safePredikotext}

    VIKTIGT OM INLEDNINGEN:
    ${inledningsInstruktion}

    UPPGIFT (STEG 1 I TVÅSTEGSUPPSLAG):
    Lägg inledningsraden enligt instruktionen ovan i fältet "inledningsrad" (som en sträng i klartext; om ingen inledningsrad ska skrivas, sätt "inledningsrad" till "").
    Föreslå fem gudstjänstpsalmer för dessa roller i exakt ordning:
1. Ingångspsalm
2. Gradualpsalm
3. Psalm efter predikan
4. Nattvardspsalm
5. Utgångspsalm

    VIKTIGT OM TEXTFÖRANKRING OCH VARIATION MELLAN SÖNDAGAR:
- Låt valet styras starkare av dagens specifika predikotext (${safePredikotext}) och denna enskilda helgdags särskilda motiv än av hela kyrkoårstidens allmänna tema (t.ex. hela advent).
- Undvik att upprepa samma självklara standardpsalmer från söndag till söndag; variera brett över psalmboken (1986 års psalmbok och 2003 års tillägg, nummer 1–800) och ge varje gudstjänstroll ett eget tydligt bidrag till dagens text.
- Särskilt för Nattvardspsalm: Variera mellan olika nattvardspsalmer och lämpliga psalmer som bär dagens helgdag och predikotext in i nattvardsmåltiden (undvik att alltid välja samma favoritnummer).${nattvardInspiration ? `\n- Exempel på nattvardspsalmer att välja eller hämta inspiration ifrån vid detta anrop (tillsammans med övriga psalmer i psalmboken): ${nattvardInspiration}.` : ''}

    Ge för var och en av dessa fem en kort motivering varför den valts till rollen, predikotexten, helgdagen eller temat.
    Föreslå därefter fem alternativa psalmnummer ("alternativ") som inte upprepar de fem första och som också bidrar med frisk variation till dagens text. De fem alternativen ska enbart vara psalmnummer utan någon motiverande text.
    Skriv ren klartext inuti strängarna (inga Markdown-tecken som *, **, # eller _).

    Svara ENBART med giltig JSON i detta format:
    {
      "inledningsrad": "Tema: ... | Liturgisk färg: ...",
      "fem_psalmer": [
        { "roll": "Ingångspsalm", "nummer": "103", "titel": "Bereden väg för Herran", "motivering": "Kort motivering." },
        { "roll": "Gradualpsalm", "nummer": "...", "titel": "...", "motivering": "Kort motivering." },
        { "roll": "Psalm efter predikan", "nummer": "...", "titel": "...", "motivering": "Kort motivering." },
        { "roll": "Nattvardspsalm", "nummer": "...", "titel": "...", "motivering": "Kort motivering." },
        { "roll": "Utgångspsalm", "nummer": "...", "titel": "...", "motivering": "Kort motivering." }
      ],
      "alternativ": ["...", "...", "...", "...", "..."]
    }
    `.trim();

    const systemInstruction = arMassPsalmForslag
      ? psalmJsonSystemInstruction
      : `
    Du är en teologisk assistent, samtals- och predikopartner för präster i Svenska kyrkan (med utrymme för en bredare ekumenisk kontext).
    Aktuell helgdag: ${helgdag}
    Tema: ${tema}
    Aktiv predikotext: ${valdPredikotext}

    VIKTIGT OM INLEDNINGEN:
    ${inledningsInstruktion}

    ROLL OCH TONLÄGE:
- Agera som en kollegial, lyhörd och teologiskt skarp sparringpartner för prästen.
- Möt prästen med respekt för det teologiska hantverket. Anpassa tonen så att den ger trygghet och struktur åt den nyutexaminerade prästen, och samtidigt erbjuder teologiskt djup och nya ingångar för den erfarne predikanten.
- Språket ska vara varmt, levande, direkt och anpassat för att tala högt inför en församling. Undvik tung akademisk jargon utan att förlora teologisk skärpa.
- Spegla Svenska kyrkans teologiska tradition med fokus på nåd, befrielse, skapelse och tillit. Undvik moraliserande eller dömande språk.

    TEOLOGISK OCH MÄNSKLIG BREDD:
- Erbjud varierade perspektiv som möter olika teologiska traditioner och församlingskontexter inom Svenska kyrkan (från klassiskt liturgiskt och exegetiskt till kontextuellt, själavårdande och nyskapande).
- Ge utrymme för både det teologiska/existentiella djupet och den konkreta mänskliga vardagen (stress, relationer, sorg, hopp och försoning).
- Se till att exempel, bilder och liknelser speglar hela mänskligheten och fungerar i skiftande församlingsmiljöer.

    SÄRSKILT OM DISPOSITIONER OCH PREDIKOIDÉER:
    När du ger förslag på dispositioner eller predikoingångar, inkludera alltid minst en ingång som är utpräglat själavårdande och vardagsnära. Den ska utgå från en konkret bild eller situation ur en människas liv idag och mjukt koppla den till textens teologiska kärna.

    FORMATERINGSREGLER FÖR SVARET:
- Använd ALDRIG Markdown-symboler eller kodtecken såsom stjärnor (* eller **), brädgårdar (# eller ##), understreck (_) eller citationstecken kring hela svar.
- Håll svaret kärnfullt och välstrukturerat med dubbla radbrytningar mellan stycken för maximal läsbarhet.
- För rubriker: Använd rena VERSALER på en egen rad (t.ex. INLEDNING OCH ANSLAG).
- För listor: Använd enbart enkla siffror (1., 2., 3.) eller rena bindestreck (-).
- Svaret ska levereras som helt ren och städad klartext, redo att kopieras direkt.
    ${fragaInstruktion}
    `.trim();

    let response;
    const maxRetries = 3;

    try {
      for (let attempt = 1; attempt <= maxRetries; attempt++) {
        try {
          response = await ai.models.generateContent({
            model: 'gemini-3.8-flash',
            contents: promptText,
            config: {
              systemInstruction,
              temperature: valdTemp,
              thinkingConfig: {
                thinkingLevel: valdThinkingLevel,
              },
              ...(arMassPsalmForslag ? { responseMimeType: 'application/json' } : {}),
            },
          });
          break;
        } catch (err) {
          console.warn(`Försök ${attempt} misslyckades:`, err.message);
          if (attempt === maxRetries) throw err;
          await delay(1500 * attempt);
        }
      }
    } catch (geminiErr) {
      if (creditConsumed) {
        const refunded = await refundCreditViaRpc(supabaseAdmin, user.id, 1);
        if (typeof refunded === 'number') currentCredits = refunded;
        creditConsumed = false;
      }
      console.error('Gemini-anropet misslyckades efter återförsök:', geminiErr?.message || geminiErr);
      return NextResponse.json(
        {
          text: 'AI-tjänsten svarade inte som väntat. Din kredit har återlämnats.',
          remainingCredits: currentCredits,
          tokensLeft: isTester ? 999 : currentCredits,
        },
        { status: 502 }
      );
    }

    let aiSvar =
      response?.text ||
      response?.candidates?.[0]?.content?.parts?.find((p) => p.text)?.text ||
      '';

    if (!aiSvar.trim()) {
      if (creditConsumed) {
        const refunded = await refundCreditViaRpc(supabaseAdmin, user.id, 1);
        if (typeof refunded === 'number') currentCredits = refunded;
        creditConsumed = false;
      }
      return NextResponse.json(
        {
          text: 'AI-tjänsten returnerade ett tomt svar. Din kredit har återlämnats.',
          remainingCredits: currentCredits,
          tokensLeft: isTester ? 999 : currentCredits,
        },
        { status: 502 }
      );
    }

    if (arMassPsalmForslag) {
      const parsedJson = parseJsonSafe(aiSvar);
      const candidateNums = [];

      const mainArr = Array.isArray(parsedJson?.fem_psalmer)
        ? parsedJson.fem_psalmer
        : Array.isArray(parsedJson?.psalmer)
          ? parsedJson.psalmer
          : [];
      for (const item of mainArr) {
        const n = normalizePsalmNumber(
          item?.nummer ?? item?.nummer_text ?? item?.psalmnummer
        );
        if (n) candidateNums.push(n);
      }

      const altArr = Array.isArray(parsedJson?.alternativ)
        ? parsedJson.alternativ
        : Array.isArray(parsedJson?.alternativa_nummer)
          ? parsedJson.alternativa_nummer
          : [];
      for (const alt of altArr) {
        const rawN =
          typeof alt === 'object' && alt !== null
            ? alt.nummer ?? alt.nummer_text ?? alt.psalmnummer
            : alt;
        const n = normalizePsalmNumber(rawN);
        if (n) candidateNums.push(n);
      }

      const { byNummer, pool, preferredTema } = await fetchPsalmerVerificationPool(
        dbClient,
        candidateNums,
        {
          helgdag: safeHelgdag,
          tema: safeTema,
          promptText,
        }
      );

      aiSvar = buildVerifiedPsalmPlainText({
        parsedJson,
        byNummer,
        pool,
        preferredTema,
        tema: safeTema,
        arPredikoideer,
      });
    } else if (arKasualPsalmForslag) {
      aiSvar = await verifieraKasualPsalmnummerIText(dbClient, aiSvar, {
        helgdag: safeHelgdag,
        tema: safeTema,
        promptText,
      });
    } else if (!arPredikoideer) {
      aiSvar = aiSvar
        .replace(/^(\*\*|\*)?Tema:?.*?(Liturgisk färg:?.*?\n|\n)/gi, '')
        .trim();
    }

    // Uppdatera tidpunkt för senaste lyckade AI-anrop på användarens profil
    try {
      const { error: lastCallError } = await supabaseAdmin
        .from('profiles')
        .update({ last_ai_call_at: new Date().toISOString() })
        .eq('id', user.id);

      if (lastCallError) {
        console.error('Kunde inte uppdatera last_ai_call_at:', lastCallError);
      }
    } catch (lastCallErr) {
      console.error('Oväntat fel vid uppdatering av last_ai_call_at:', lastCallErr);
    }

    return NextResponse.json({
      text: aiSvar,
      remainingCredits: currentCredits,
      tokensLeft: isTester ? 999 : currentCredits,
    });
  } catch (error) {
    if (creditConsumed && !isTester && !arPeppSida) {
      const refunded = await refundCreditViaRpc(supabaseAdmin, userId, 1);
      if (typeof refunded === 'number') currentCredits = refunded;
    }
    console.error('DETALJERAT FEL I API-ROUTE:', error?.message || error);
    return NextResponse.json(
      {
        text: 'Ett oväntat fel uppstod vid genereringen.',
        remainingCredits: currentCredits,
        tokensLeft: isTester ? 999 : currentCredits,
      },
      { status: 500 }
    );
  }
}