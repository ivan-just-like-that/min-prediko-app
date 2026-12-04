import fs from 'node:fs';
import path from 'node:path';
import { createClient } from '@supabase/supabase-js';

// Läs in variabler från .env.local om de inte redan finns i process.env
function loadEnvLocal() {
  const envPath = path.resolve(process.cwd(), '.env.local');
  if (!fs.existsSync(envPath)) return;

  const content = fs.readFileSync(envPath, 'utf8');
  for (const rawLine of content.split(/\r?\n/)) {
    const line = rawLine.trim();
    if (!line || line.startsWith('#')) continue;
    const eqIdx = line.indexOf('=');
    if (eqIdx === -1) continue;

    const key = line.slice(0, eqIdx).trim();
    let val = line.slice(eqIdx + 1).trim();
    if (
      (val.startsWith('"') && val.endsWith('"')) ||
      (val.startsWith("'") && val.endsWith("'"))
    ) {
      val = val.slice(1, -1);
    }
    if (!process.env[key]) {
      process.env[key] = val;
    }
  }
}

loadEnvLocal();

const SUPABASE_URL =
  process.env.NEXT_PUBLIC_SUPABASE_URL || process.env.SUPABASE_URL;
const SUPABASE_SERVICE_ROLE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY;

if (!SUPABASE_URL || !SUPABASE_SERVICE_ROLE_KEY) {
  console.error(
    '❌ Saknar NEXT_PUBLIC_SUPABASE_URL eller SUPABASE_SERVICE_ROLE_KEY i .env.local'
  );
  process.exit(1);
}

const supabase = createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, {
  auth: { persistSession: false },
});

const DEL_KEYS = [
  {
    raw: 'Den svenska psalmboken 1986 (den ekumeniska delen 1-325)',
    label: '1986 ekumeniska (1–325)',
  },
  {
    raw: 'Psalm 326–700 i 1986 års psalmbok för svenska kyrkan',
    label: '1986 Svenska kyrkan (326–700)',
  },
  {
    raw: 'Den svenska psalmboken med tillägg 2003',
    label: 'Tillägg 2003 (701–800)',
  },
];

const HUVUDTEMAN_LIST = [
  'Lovsång och tillbedjan',
  'Fader, Son och Ande',
  'Kyrkan och nådemedlen',
  'Kyrkoåret',
  'Övriga helgdagar',
  'Dagens och årets tider',
  'Att leva av tro',
  'Tillsammans i världen',
  'Framtiden och hoppet',
  'Psalmer på andra nordiska språk',
  'Psaltarpsalmer och cantica',
  'Bibelvisor och kanon',
  'Liturgiska sånger',
];

function normalizeLine(line) {
  return line.replace(/[\u00a0\u200b\ufeff]/g, ' ').trim();
}

function cleanTitleMarkers(str) {
  return str
    .replace(/\s*→\s*(Text|Noter|Musik)\b/gi, '')
    .replace(/\s+\*\s*$/g, '')
    .replace(/\s+\.\s*$/g, '')
    .replace(/\s{2,}/g, ' ')
    .trim();
}

function parseTitleAndMeta(rawTitle, nummerSort) {
  const cleaned = cleanTitleMarkers(rawTitle);
  let titel = cleaned;
  let tidigare_kalla = null;
  let tidigare_nummer = null;
  let ursprung = null;
  let notering = null;

  const parenMatch = cleaned.match(/^(.*?)\s*\(([^()]+)\)\s*$/);
  if (parenMatch) {
    const baseTitle = parenMatch[1].trim();
    const inside = parenMatch[2].trim();

    if (nummerSort >= 701) {
      titel = baseTitle;
      const commaMatch = inside.match(/^(.*?),\s*([0-9]+[a-zA-Z0-9:-]*)$/);
      if (commaMatch) {
        tidigare_kalla = commaMatch[1].trim();
        tidigare_nummer = commaMatch[2].trim();
      } else {
        ursprung = inside;
      }
      return { titel, tidigare_kalla, tidigare_nummer, ursprung, notering };
    }

    notering = inside;
    titel = baseTitle;
  }

  const refMatch = cleaned.match(
    /^(.*?)\s{2,}((?:Ps|Jes|Luk|Matt|Mark|Joh|Sak|Rom|2 Tim|Hebr|Magnificat|Benedictus|Nunc dimittis|efter|Vers 1:).*)$/i
  );
  if (refMatch) {
    titel = cleanTitleMarkers(refMatch[1]);
    notering = refMatch[2].trim();
  }

  return { titel, tidigare_kalla, tidigare_nummer, ursprung, notering };
}

// Bryt upp en rad om delrubrik och/eller huvudtema sitter ihop på samma rad
function expandHeaderLine(line) {
  let rest = line.trim();
  const parts = [];

  for (const d of DEL_KEYS) {
    if (rest.startsWith(d.raw)) {
      parts.push({ type: 'del', value: d.label });
      rest = rest.slice(d.raw.length).trim();
      break;
    }
  }

  for (const h of HUVUDTEMAN_LIST) {
    if (rest.startsWith(h)) {
      parts.push({ type: 'tema', value: h });
      rest = rest.slice(h.length).trim();
      break;
    }
  }

  if (parts.length === 0) {
    for (const h of HUVUDTEMAN_LIST) {
      const idx = rest.indexOf(h);
      if (idx > 0) {
        const before = rest.slice(0, idx).trim();
        if (before) parts.push({ type: 'sub', value: before });
        parts.push({ type: 'tema', value: h });
        rest = rest.slice(idx + h.length).trim();
        break;
      }
    }
  }

  if (rest) {
    parts.push({ type: 'other', value: rest });
  }

  return parts;
}

function parsePsalmerFile(filePath) {
  const raw = fs.readFileSync(filePath, 'utf8');
  const rawLines = raw.split(/\r?\n/).map(normalizeLine).filter(Boolean);

  const lines = [];
  for (const rl of rawLines) {
    const expanded = expandHeaderLine(rl);
    for (const item of expanded) {
      lines.push(item);
    }
  }

  let currentDel = '';
  let currentTema = '';
  let currentUnderavdelning = null;

  const rows = [];
  const warnings = [];

  for (let i = 0; i < lines.length; i++) {
    const { type, value: line } = lines[i];

    if (type === 'del') {
      currentDel = line;
      currentTema = '';
      currentUnderavdelning = null;
      continue;
    }

    if (type === 'tema') {
      currentTema = line;
      currentUnderavdelning = null;
      continue;
    }

    // Nummer + titel på samma rad (stöder inledande "*", "-", tabb och mellanslag)
    const cleanBulletLine = line.replace(/^[\s*-*]+/, '').trim();
    const sameLineMatch = cleanBulletLine.match(/^(\d+(?:[A-Z]|:\d+)?)\s+(.+)$/);
    if (sameLineMatch) {
      const nummer_text = sameLineMatch[1].trim();
      const nummer_sort = parseInt(nummer_text, 10);
      const { titel, tidigare_kalla, tidigare_nummer, ursprung, notering } =
        parseTitleAndMeta(sameLineMatch[2], nummer_sort);

      if (!currentDel || !currentTema) {
        warnings.push(`Saknar del/tema vid psalm ${nummer_text}: "${titel}"`);
      }

      rows.push({
        nummer_text,
        nummer_sort,
        titel,
        tema: currentTema,
        underavdelning: currentUnderavdelning,
        del: currentDel,
        tidigare_kalla,
        tidigare_nummer,
        ursprung,
        notering,
      });
      continue;
    }

    // Nummer på egen rad följt av titel på nästa rad
    const numOnlyMatch = cleanBulletLine.match(/^(\d+(?:[A-Z]|:\d+)?)$/);
    if (numOnlyMatch) {
      const nummer_text = numOnlyMatch[1].trim();
      const nummer_sort = parseInt(nummer_text, 10);
      const nextItem = lines[i + 1];

      if (!nextItem) {
        warnings.push(`Psalmnummer ${nummer_text} saknar titelrad på slutet.`);
        continue;
      }

      const { titel, tidigare_kalla, tidigare_nummer, ursprung, notering } =
        parseTitleAndMeta(nextItem.value, nummer_sort);

      if (!currentDel || !currentTema) {
        warnings.push(`Saknar del/tema vid psalm ${nummer_text}: "${titel}"`);
      }

      rows.push({
        nummer_text,
        nummer_sort,
        titel,
        tema: currentTema,
        underavdelning: currentUnderavdelning,
        del: currentDel,
        tidigare_kalla,
        tidigare_nummer,
        ursprung,
        notering,
      });

      i++;
      continue;
    }

    currentUnderavdelning = line;
  }

  return { rows, warnings };
}

async function main() {
  const filePath = path.resolve(process.cwd(), 'data/psalmer-raw.txt');
  if (!fs.existsSync(filePath)) {
    console.error(`❌ Hittar inte filen: ${filePath}`);
    process.exit(1);
  }

  console.log('📖 Läser och tolkar data/psalmer-raw.txt...');
  const { rows, warnings } = parsePsalmerFile(filePath);

  if (warnings.length > 0) {
    console.warn('\n⚠️ Varningar vid tolkning:');
    warnings.forEach((w) => console.warn('  -', w));
  }

  const seen = new Set();
  const duplicates = [];
  for (const r of rows) {
    if (seen.has(r.nummer_text)) duplicates.push(r.nummer_text);
    seen.add(r.nummer_text);
  }

  if (duplicates.length > 0) {
    console.error('❌ Hittade dubbletter i nummer_text:', duplicates);
    process.exit(1);
  }

  const perDel = rows.reduce((acc, r) => {
    acc[r.del] = (acc[r.del] || 0) + 1;
    return acc;
  }, {});

  console.log(`\n✅ Tolkade totalt ${rows.length} psalmer/sånger:`);
  for (const [del, count] of Object.entries(perDel)) {
    console.log(`   • ${del}: ${count} st`);
  }

  console.log('\n🔍 Stickprov från tolkningen:');
  for (const sampleNum of [
    '1',
    '103',
    '236',
    '652',
    '675A',
    '695:1',
    '718',
    '719',
    '727',
    '731',
    '747',
    '800',
  ]) {
    const found = rows.find((r) => r.nummer_text === sampleNum);
    if (found) console.log('  ', found);
  }

  console.log('\n⬆️ Laddar upp till public.psalmer i Supabase...');
  const BATCH_SIZE = 200;
  for (let i = 0; i < rows.length; i += BATCH_SIZE) {
    const batch = rows.slice(i, i + BATCH_SIZE);
    const { data, error } = await supabase
      .from('psalmer')
      .upsert(batch, { onConflict: 'nummer_text' })
      .select('id');

    console.log(
      `Batch ${i / BATCH_SIZE + 1}: error=${error?.message || 'null'}, count=${data?.length ?? 0}`
    );
    if (error) {
      console.error('❌ Fullt felobjekt:', error);
      process.exit(1);
    }
  }

  const { count, error: countError } = await supabase
    .from('psalmer')
    .select('*', { count: 'exact', head: true });

  if (countError) {
    console.error('⚠️ Kunde inte räkna rader efter import:', countError.message);
  } else {
    console.log(`\n🎉 Klart! Totalt antal rader i public.psalmer i Supabase: ${count}`);
  }
}

main();