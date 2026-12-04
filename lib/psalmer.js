import { createClient } from '@supabase/supabase-js';

function getSupabaseServerClient() {
  const url =
    process.env.NEXT_PUBLIC_SUPABASE_URL || process.env.SUPABASE_URL;
  const key =
    process.env.SUPABASE_SERVICE_ROLE_KEY ||
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

  if (!url || !key) {
    throw new Error('Saknar Supabase-miljövariabler på servern.');
  }

  return createClient(url, key, { auth: { persistSession: false } });
}

export async function fetchVerifiedPsalmer({ helgdag = '', tema = '', limit = 140 } = {}) {
  const supabase = getSupabaseServerClient();

  let query = supabase
    .from('psalmer')
    .select(
      'id, nummer_text, nummer_sort, titel, tema, underavdelning, del, tidigare_kalla, tidigare_nummer, ursprung, notering'
    )
    .order('nummer_sort', { ascending: true })
    .order('nummer_text', { ascending: true });

  // Om ett specifikt huvudtema anges, prioritera det först och fyll på med övriga
  if (tema) {
    const { data: matched, error: matchErr } = await query
      .eq('tema', tema)
      .limit(limit);

    if (matchErr) throw matchErr;

    if (matched && matched.length >= 40) {
      return matched;
    }

    const { data: fallback, error: fbErr } = await supabase
      .from('psalmer')
      .select(
        'id, nummer_text, nummer_sort, titel, tema, underavdelning, del, tidigare_kalla, tidigare_nummer, ursprung, notering'
      )
      .order('nummer_sort', { ascending: true })
      .limit(limit);

    if (fbErr) throw fbErr;
    return fallback || [];
  }

  // Enkel nyckelordsstyrning för kyrkoår/högtider om helgdag skickas in
  const lower = helgdag.toLowerCase();
  let preferredTema = null;
  if (lower.includes('advent') || lower.includes('jul') || lower.includes('fast') || lower.includes('påsk') || lower.includes('pingst')) {
    preferredTema = 'Kyrkoåret';
  } else if (lower.includes('morgon') || lower.includes('afton') || lower.includes('kväll')) {
    preferredTema = 'Dagens och årets tider';
  }

  if (preferredTema) {
    const { data: themed, error: themedErr } = await supabase
      .from('psalmer')
      .select(
        'id, nummer_text, nummer_sort, titel, tema, underavdelning, del, tidigare_kalla, tidigare_nummer, ursprung, notering'
      )
      .eq('tema', preferredTema)
      .order('nummer_sort', { ascending: true })
      .limit(70);

    if (themedErr) throw themedErr;

    const { data: general, error: genErr } = await supabase
      .from('psalmer')
      .select(
        'id, nummer_text, nummer_sort, titel, tema, underavdelning, del, tidigare_kalla, tidigare_nummer, ursprung, notering'
      )
      .neq('tema', preferredTema)
      .order('nummer_sort', { ascending: true })
      .limit(limit - (themed?.length || 0));

    if (genErr) throw genErr;

    return [...(themed || []), ...(general || [])];
  }

  const { data, error } = await query.limit(limit);
  if (error) throw error;
  return data || [];
}