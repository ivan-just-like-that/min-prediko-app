'use client';

import { useState, useEffect, useRef, Suspense } from 'react';
import { useSearchParams } from 'next/navigation';
import Link from 'next/link';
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
  Lightbulb,
} from 'lucide-react';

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

export const HELGDAGAR = [
  {
    namn: '1:a söndagen i advent',
    tema: 'Ett nådens år',
    psaltarpsalm: 'Ps 24',
    argang1: { gt: 'Sak 9:9-10', epistel: 'Rom 13:11-14', evangelium: 'Matt 21:1-9' },
    argang2: { gt: 'Sak 9:9-10', epistel: 'Upp 3:20-22', evangelium: 'Joh 18:36-37' },
    argang3: { gt: 'Sak 9:9-10', epistel: 'Upp 5:1-5', evangelium: 'Luk 4:16-23' }
  },
  {
    namn: '2:a söndagen i advent',
    tema: 'Guds rike är nära',
    psaltarpsalm: 'Ps 85:9-14',
    argang1: { gt: 'Mik 4:1-4', epistel: 'Rom 15:4-7', evangelium: 'Luk 21:25-36' },
    argang2: { gt: 'Jes 35:1-10', epistel: 'Jak 5:7-11', evangelium: 'Matt 13:31-34' },
    argang3: { gt: 'Jer 33:14-16', epistel: 'Heb 10:32-39', evangelium: 'Mark 1:14-15' }
  },
  {
    namn: '3:e söndagen i advent',
    tema: 'Bana väg för Herren',
    psaltarpsalm: 'Ps 146:3-9',
    argang1: { gt: 'Jes 29:17-21', epistel: '1 Kor 4:1-5', evangelium: 'Matt 11:2-11' },
    argang2: { gt: 'Mal 4:4-6', epistel: '2 Pet 1:19-21', evangelium: 'Matt 11:12-19' },
    argang3: { gt: 'Jes 40:1-8', epistel: 'Gal 3:21-29', evangelium: 'Luk 3:1-15' }
  },
  {
    namn: '4:e söndagen i advent',
    tema: 'Herrens moder',
    psaltarpsalm: 'Ps 145:8-13',
    argang1: { gt: 'Jes 40:9-11', epistel: 'Rom 10:4-8', evangelium: 'Luk 1:46-55' },
    argang2: { gt: 'Sef 3:14-17', epistel: 'Fil 4:4-7', evangelium: 'Luk 1:30-35' },
    argang3: { gt: 'Jes 52:7-10', epistel: '2 Kor 1:17-22', evangelium: 'Luk 1:39-45' }
  },
  {
    namn: 'Julnatten',
    tema: 'Den heliga natten',
    psaltarpsalm: 'Ps 108:2-7',
    argang1: { gt: 'Jes 9:1a, 2-7', epistel: 'Heb 1:1-6', evangelium: 'Luk 2:1-20' },
    argang2: { gt: 'Jes 9:1a, 2-7', epistel: 'Heb 1:1-6', evangelium: 'Luk 2:1-20' },
    argang3: { gt: 'Jes 9:1a, 2-7', epistel: 'Heb 1:1-6', evangelium: 'Luk 2:1-20' }
  },
  {
    namn: 'Juldagen',
    tema: 'Jesu födelse',
    psaltarpsalm: 'Ps 72:1-7',
    argang1: { gt: 'Jes 9:2-7', epistel: '1 Tim 3:16', evangelium: 'Luk 2:1-20' },
    argang2: { gt: 'Jes 9:2-7', epistel: '1 Joh 1:1-4', evangelium: 'Joh 1:1-14' },
    argang3: { gt: 'Jes 9:2-7', epistel: 'Heb 1:1-3', evangelium: 'Matt 1:18-25' }
  },
  {
    namn: 'Annandag jul / Den Helige Stefanos dag',
    tema: 'Martyrerna',
    psaltarpsalm: 'Ps 46:1-8',
    argang1: { gt: 'Jer 1:17-19', epistel: 'Apg 6:8-15', evangelium: 'Matt 10:16-22' },
    argang2: { gt: 'Jer 20:7-11', epistel: 'Apg 7:55-8:8', evangelium: 'Luk 12:49-53' },
    argang3: { gt: 'Mik 7:1-6', epistel: 'Apg 4:18-31', evangelium: 'Matt 10:32-39' }
  },
  {
    namn: 'Söndagen e. jul',
    tema: 'Guds barn',
    psaltarpsalm: 'Ps 71:2-6',
    argang1: { gt: 'Jer 31:15-17', epistel: 'Gal 4:4-7', evangelium: 'Matt 2:13-23' },
    argang2: { gt: '2 Mos 1:15-21', epistel: '2 Tim 3:14-15', evangelium: 'Mark 10:13-16' },
    argang3: { gt: 'Jes 11:1-9', epistel: 'Apg 7:17-22', evangelium: 'Matt 18:1-5' }
  },
  {
    namn: 'Nyårsdagen',
    tema: 'I Jesu namn',
    psaltarpsalm: 'Ps 121',
    argang1: { gt: '4 Mos 6:22-27', epistel: 'Rom 10:9-13', evangelium: 'Luk 2:21' },
    argang2: { gt: 'Jes 49:13-16', epistel: 'Heb 13:5-8', evangelium: 'Luk 13:6-9' },
    argang3: { gt: 'Klag 3:22-26', epistel: 'Apg 10:42-43', evangelium: 'Joh 2:23-25' }
  },
  {
    namn: 'Söndagen e. nyår',
    tema: 'Guds hus',
    psaltarpsalm: 'Ps 84:2-5',
    argang1: { gt: '1 Sam 3:1-10', epistel: 'Heb 3:1-6', evangelium: 'Luk 2:42-52' },
    argang2: { gt: 'Jes 55:5-7', epistel: 'Rom 12:1-2', evangelium: 'Mark 11:15-19' },
    argang3: { gt: '1 Kung 8:20, 27-30', epistel: 'Fil 2:1-4', evangelium: 'Joh 2:13-22' }
  },
  {
    namn: 'Trettondedag jul',
    tema: 'Guds härlighet i Kristus',
    psaltarpsalm: 'Ps 72:10-15',
    argang1: { gt: 'Jes 60:1-6', epistel: 'Kol 1:11-14', evangelium: 'Matt 2:1-12' },
    argang2: { gt: 'Jes 49:5-7', epistel: '2 Kor 4:3-6', evangelium: 'Joh 8:12' },
    argang3: { gt: '1 Kung 10:1-7', epistel: 'Ef 2:17-19', evangelium: 'Luk 11:29-32' }
  },
  {
    namn: '1:a söndagen e. trettondedagen',
    tema: 'Jesu dop',
    psaltarpsalm: 'Ps 89:20-29',
    argang1: { gt: 'Jes 42:1-7', epistel: 'Apg 18:24-19:6', evangelium: 'Matt 3:13-17' },
    argang2: { gt: '2 Mos 1:22-2:10', epistel: '1 Joh 5:6-12', evangelium: 'Luk 3:15-17, 21-22' },
    argang3: { gt: 'Jes 43:1-4', epistel: 'Apg 8:14-17', evangelium: 'Mark 1:9-11' }
  },
  {
    namn: '2:a söndagen e. trettondedagen',
    tema: 'Livets källa',
    psaltarpsalm: 'Ps 19:2-7',
    argang1: { gt: '2 Mos 33:18-23', epistel: 'Ef 1:7-14', evangelium: 'Joh 2:1-11' },
    argang2: { gt: 'Jes 55:1-4', epistel: 'Upp 22:16-17', evangelium: 'Joh 4:5-26' },
    argang3: { gt: '5 Mos 5:23-27', epistel: 'Heb 2:9-10', evangelium: 'Joh 5:31-36' }
  },
  {
    namn: '3:e söndagen e. trettondedagen',
    tema: 'Jesus skapar tro',
    psaltarpsalm: 'Ps 36:6-10',
    argang1: { gt: '1 Kung 8:41-43', epistel: 'Rom 1:16-17', evangelium: 'Matt 8:5-13' },
    argang2: { gt: 'Jes 45:22-24', epistel: 'Gal 2:16-21', evangelium: 'Joh 4:27-42' },
    argang3: { gt: '2 Kung 5:1-4, 9-15', epistel: '2 Kor 1:3-7', evangelium: 'Joh 4:46-54' }
  },
  {
    namn: '4:e söndagen e. trettondedagen',
    tema: 'Jesus är vårt hopp',
    psaltarpsalm: 'Ps 107:28-32',
    argang1: { gt: 'Job 38:1-11', epistel: '2 Kor 1:8-11', evangelium: 'Mark 4:35-41' },
    argang2: { gt: 'Jes 40:26-31', epistel: 'Jak 5:13-16', evangelium: 'Joh 5:1-9' },
    argang3: { gt: '1 Kung 17:1-6', epistel: '2 Tim 1:7-10', evangelium: 'Matt 14:22-33' }
  },
  {
    namn: '5:e söndagen e. trettondedagen',
    tema: 'Sådd och skörd',
    psaltarpsalm: 'Ps 37:1-7',
    argang1: { gt: 'Hes 34:17-23', epistel: 'Kol 3:12-16', evangelium: 'Matt 13:24-30'},
    argang2: { gt: '4 Mos 11:24-30', epistel: 'Fil 1:12-18', evangelium: 'Mark 9:38-41' },
    argang3: { gt: 'Hes 33:10-16', epistel: 'Rom 2:12-16', evangelium: 'Luk 13:22-30' }
  },
  {
    namn: '6:e söndagen e. trettondedagen',
    tema: 'Gud verkar nu',
    psaltarpsalm: 'Ps 63:2-5',
    argang1: { gt: 'Jes 43:15-21', epistel: 'Fil 2:12-13', evangelium: 'Joh 5:16-23' },
    argang2: { gt: 'Jes 43:15-21', epistel: 'Fil 2:12-13', evangelium: 'Joh 5:16-23' },
    argang3: { gt: 'Jes 43:15-21', epistel: 'Fil 2:12-13', evangelium: 'Joh 5:16-23' }
  },
  {
    namn: 'Septuagesima',
    tema: 'Nåd och tjänst',
    psaltarpsalm: 'Ps 25:4-11',
    argang1: { gt: 'Jer 9:23-24', epistel: '1 Kor 1:1-3', evangelium: 'Matt 20:1-16' },
    argang2: { gt: 'Jon 3:10-4:11', epistel: 'Fil 1:3-11', evangelium: 'Luk 17:7-10' },
    argang3: { gt: 'Vish 11:22-26', epistel: 'Fil 3:7-14', evangelium: 'Matt 19:27-30' }
  },
  {
    namn: 'Sexagesima',
    tema: 'Det levande ordet',
    psaltarpsalm: 'Ps 33:4-9',
    argang1: { gt: 'Jes 55:8-11', epistel: '1 Kor 1:18-25', evangelium: 'Luk 8:4-15' },
    argang2: { gt: 'Ps 119:129-135', epistel: 'Rom 10:13-17', evangelium: 'Joh 7:40-52' },
    argang3: { gt: 'Jer 23:23-29', epistel: 'Rom 4:12-13', evangelium: 'Joh 6:60-69' }
  },
  {
    namn: 'Fastlagssöndagen',
    tema: 'Kärlekens väg',
    psaltarpsalm: 'Ps 86:5-11',
    argang1: { gt: 'Jes 52:13-15', epistel: '1 Kor 13:1-13', evangelium: 'Luk 18:31-43' },
    argang2: { gt: 'Est 4:12-17', epistel: '1 Tim 2:4-6', evangelium: 'Joh 12:20-33' },
    argang3: { gt: 'Höga v 8:6-7', epistel: '2 Kor 5:14-21', evangelium: 'Mark 10:32-45' }
  },
  {
    namn: 'Askonsdagen',
    tema: 'Bön och fasta',
    psaltarpsalm: 'Ps 32:1-5',
    argang1: { gt: 'Jes 58:4-9', epistel: 'Jak 2:14-17', evangelium: 'Matt 6:16-18' },
    argang2: { gt: 'Joel 2:12-19', epistel: 'Apg 13:1-3', evangelium: 'Mark 2:18-20' },
    argang3: { gt: 'Man 11-15', epistel: '2 Kor 7:8-13', evangelium: 'Luk 5:33-39' }
  },
  {
    namn: '1:a söndagen i fastan',
    tema: 'Prövningens stund',
    psaltarpsalm: 'Ps 31:2-6',
    argang1: { gt: '1 Mos 16:1-13', epistel: 'Heb 4:14-16', evangelium: 'Matt 4:1-11' },
    argang2: { gt: '1 Mos 4:3-7', epistel: 'Jak 1:12-15', evangelium: 'Matt 16:21-23' },
    argang3: { gt: '1 Mos 3:1-13', epistel: 'Heb 5:7-10', evangelium: 'Mark 1:12-13' }
  },
  {
    namn: '2:a söndagen i fastan',
    tema: 'Den kämpande tron',
    psaltarpsalm: 'Ps 130',
    argang1: { gt: '1 Mos 32:22-31', epistel: '2 Kor 6:1-10', evangelium: 'Matt 15:21-28' },
    argang2: { gt: '1 Kung 19:1-8', epistel: '1 Kor 10:12-13', evangelium: 'Luk 7:36-8:3' },
    argang3: { gt: 'Jes 61:1-3', epistel: 'Heb 11:23-27', evangelium: 'Mark 14:3-9' }
  },
  {
    namn: '3:e söndagen i fastan',
    tema: 'Kampen mot ondskan',
    psaltarpsalm: 'Ps 25:12-22',
    argang1: { gt: '1 Sam 17:40-50', epistel: 'Ef 5:1-9', evangelium: 'Luk 11:14-26' },
    argang2: { gt: 'Jes 59:14-17', epistel: 'Ef 6:10-18', evangelium: 'Mark 5:24-34' },
    argang3: { gt: '1 Kung 18:26-29, 36-39', epistel: 'Upp 3:14-19', evangelium: 'Mark 9:14-32' }
  },
  {
    namn: 'Midfastosöndagen',
    tema: 'Livets bröd',
    psaltarpsalm: 'Ps 107:1-9',
    argang1: { gt: '2 Kung 4:42-44', epistel: '2 Kor 9:8-10', evangelium: 'Joh 6:1-15' },
    argang2: { gt: '2 Mos 16:11-18', epistel: '1 Pet 2:1-3', evangelium: 'Joh 6:24-35' },
    argang3: { gt: 'Ords 9:1-6', epistel: '1 Kor 10:1-6', evangelium: 'Joh 6:48-59' }
  },
  {
    namn: '5:e söndagen i fastan',
    tema: 'Försonaren',
    psaltarpsalm: 'Ps 103:8-14',
    argang1: { gt: 'Jes 53:1-12', epistel: 'Heb 10:19-25', evangelium: 'Joh 19:17-37' },
    argang2: { gt: '1 Mos 22:1-14', epistel: 'Apg 4:1-12', evangelium: 'Mark 12:1-12' },
    argang3: { gt: '4 Mos 21:4-9 ', epistel: '1 Joh 1:8-2:2', evangelium: 'Joh 3:11-21' }
  },
  {
    namn: 'Palmsöndagen',
    tema: 'Vägen till korset',
    psaltarpsalm: 'Ps 118:19-29',
    argang1: { gt: 'Sak 2:10-13', epistel: 'Fil 2:5-11', evangelium: 'Joh 12:1-16' },
    argang2: { gt: 'Jes 56:6-8', epistel: 'Ef 2:12-16', evangelium: 'Matt 21:1-11' },
    argang3: { gt: 'Jes 50:5-10', epistel: 'Rom 5:1-5', evangelium: 'Luk 19:28-40' }
  },
  {
    namn: 'Skärtorsdagen',
    tema: 'Det nya förbundet',
    psaltarpsalm: 'Ps 111:1-5',
    argang1: { gt: 'Jer 31:31-34', epistel: 'Heb 10:12-18', evangelium: 'Joh 13:1-17' },
    argang2: { gt: '2 Mos 12:1-14', epistel: '1 Kor 11:20-25', evangelium: 'Matt 26:17-30' },
    argang3: { gt: '2 Mos 12:15-20', epistel: '1 Kor 5:6-8', evangelium: 'Luk 22:7-23' }
  },
  {
    namn: 'Långfredagen',
    tema: 'Korset',
    psaltarpsalm: 'Ps 22',
    argang1: { gt: 'Jes 53:1-12', epistel: 'Heb 10:19-25', evangelium: 'Joh 19:17-37' },
    argang2: { gt: 'Jes 53:1-12', epistel: '1 Pet 3:18-20', evangelium: 'Matt 27:32-56' },
    argang3: { gt: 'Jes 53:1-12', epistel: 'Fil 2:6-8', evangelium: 'Luk 23:26-49' }
  },
  {
    namn: 'Påsknatten',
    tema: 'Genom död till liv',
    psaltarpsalm: 'Ps 114',
    argang1: { gt: 'Job 19:25-27', epistel: 'Ef 2:1-6', evangelium: 'Joh 20:1-10' },
    argang2: { gt: '2 Mos 14:10-16, 21-22', epistel: 'Rom 6:3-11', evangelium: 'Matt 28:1-8' },
    argang3: { gt: '2 Mos 12:21-28', epistel: 'Kol 2:6-15', evangelium: 'Luk 23:55-24:12' }
  },
  {
    namn: 'Påskdagen',
    tema: 'Kristus är uppstånden',
    psaltarpsalm: 'Ps 118:15-24',
    argang1: { gt: 'Jon 2:1-11', epistel: 'Apg 13:32-37', evangelium: 'Joh 20:1-18' },
    argang2: { gt: 'Jes 25:6-9', epistel: '1 Kor 15:53-57', evangelium: 'Matt 28:1-20' },
    argang3: { gt: 'Hos 6:1-3', epistel: 'Apg 3:14-16', evangelium: 'Luk 24:1-12' }
  },
  {
    namn: 'Annandag påsk',
    tema: 'Möte med den uppståndne',
    psaltarpsalm: 'Ps 16:6-11',
    argang1: { gt: 'Hes 37:1-10', epistel: 'Apg 10:34-43', evangelium: 'Luk 24:13-35' },
    argang2: { gt: '5 Mos 18:15-18', epistel: 'Kol 3:1-4', evangelium: 'Luk 24:36-49' },
    argang3: { gt: 'Jer 31:9-13', epistel: '1 Pet 1:18-23', evangelium: 'Joh 20:19-23' }
  },
  {
    namn: '2:a söndagen i påsktiden',
    tema: 'Påskens vittnen',
    psaltarpsalm: 'Ps 145:1-7',
    argang1: { gt: 'Jes 43:10-13', epistel: '1 Kor 15:1-11', evangelium: 'Joh 21:1-14' },
    argang2: { gt: 'Jer 18:1-6', epistel: '1 Joh 5:1-5', evangelium: 'Joh 21:15-19' },
    argang3: { gt: 'Sak 8:6-8', epistel: '1 Pet 1:3-9', evangelium: 'Joh 20:24-31' }
  },
  {
    namn: '3:e söndagen i påsktiden',
    tema: 'Den gode herden',
    psaltarpsalm: 'Ps 23',
    argang1: { gt: 'Hes 34:11-16', epistel: '1 Pet 2:22-25', evangelium: 'Joh 10:1-10' },
    argang2: { gt: 'Hes 34:23-31', epistel: 'Heb 13:20-21', evangelium: 'Joh 10:11-16' },
    argang3: { gt: 'Jer 23:3-8', epistel: '1 Pet 5:1-4', evangelium: 'Joh 10:22-30' }
  },
  {
    namn: '4:e söndagen i påsktiden',
    tema: 'Vägen till livet',
    psaltarpsalm: 'Ps 147:1-7',
    argang1: { gt: 'Jes 54:7-10', epistel: 'Heb 13:12-16', evangelium: 'Joh 16:16-22' },
    argang2: { gt: 'Syr 28:3-7', epistel: '2 Kor 4:16-18', evangelium: 'Joh 14:1-14' },
    argang3: { gt: '2 Mos 13:20-22', epistel: '1 Thess 5:9-11', evangelium: 'Joh 13:31-35' }
  },
  {
    namn: '5:e söndagen i påsktiden',
    tema: 'Att växa i tro',
    psaltarpsalm: 'Ps 98:1-8',
    argang1: { gt: 'Hos 11:1-4', epistel: '1 Joh 4:10-16', evangelium: 'Joh 16:5-11' },
    argang2: { gt: 'Hos 14:5-9', epistel: '1 Joh 3:18-24', evangelium: 'Joh 15:10-17' },
    argang3: { gt: 'Jes 57:15-16', epistel: 'Gal 5:13-18', evangelium: 'Joh 17:9-17' }
  },
  {
    namn: 'Bönsöndagen',
    tema: 'Bönen',
    psaltarpsalm: 'Ps 13',
    argang1: { gt: '1 Mos 18:26-32', epistel: 'Ef 3:14-21', evangelium: 'Luk 18:1-8' },
    argang2: { gt: 'Jer 29:11-14', epistel: '1 Joh 5:13-15', evangelium: 'Luk 11:1-13' },
    argang3: { gt: '1 Kung 3:5-14', epistel: 'Rom 8:24-27', evangelium: 'Matt 6:5-8' }
  },
  {
    namn: 'Kristi himmelsfärds dag',
    tema: 'Herre över allting',
    psaltarpsalm: 'Ps 110',
    argang1: { gt: '2 Kung 2:11-14', epistel: 'Apg 1:1-11', evangelium: 'Mark 16:19-20' },
    argang2: { gt: 'Jes 61:10-11', epistel: 'Ef 1:17-23', evangelium: 'Luk 24:49-53' },
    argang3: { gt: 'Dan 7:13-14', epistel: 'Ef 4:7-13', evangelium: 'Joh 17:1-8' }
  },
  {
    namn: 'Söndagen före pingst',
    tema: 'Hjälparen kommer',
    psaltarpsalm: 'Ps 33:18-22',
    argang1: { gt: 'Sak 14:6-9', epistel: 'Rom 8:16-18', evangelium: 'Joh 15:26-16:4' },
    argang2: { gt: '5 Mos 31:6-8', epistel: 'Rom 8:31-39', evangelium: 'Joh 16:23-33' },
    argang3: { gt: '1 Kung 19:9-16', epistel: 'Apg 1:12-14', evangelium: 'Joh 16:12-15' }
  },
  {
    namn: 'Pingstdagen',
    tema: 'Den Helige Anden',
    psaltarpsalm: 'Ps 104:27-31',
    argang1: { gt: '1 Mos 11:1-9', epistel: 'Apg 2:1-11', evangelium: 'Joh 14:25-29' },
    argang2: { gt: 'Joel 2:28-29', epistel: 'Apg 2:14-21', evangelium: 'Joh 14:15-21' },
    argang3: { gt: 'Jes 12', epistel: 'Ef 2:17-22', evangelium: 'Joh 7:37-39' }
  },
  {
    namn: 'Annandag pingst',
    tema: 'Andens vind över världen',
    psaltarpsalm: 'Ps 68:10-14, 20-21',
    argang1: { gt: '2 Mos 17:1-7', epistel: 'Apg 10:42-48', evangelium: 'Joh 6:44-47' },
    argang2: { gt: 'Hes 11:17-20', epistel: 'Apg 11:19-26', evangelium: 'Joh 3:31-36' },
    argang3: { gt: 'Jes 44:1-8', epistel: 'Apg 2:36-41', evangelium: 'Joh 12:44-50' }
  },
  {
    namn: 'Heliga trefaldighets dag eller Missionsdagen',
    tema: 'Gud - Fader, Son och Ande',
    psaltarpsalm: 'Ps 113:1-6',
    argang1: { gt: '5 Mos 6:4-9', epistel: 'Apg 2:24-35', evangelium: 'Matt 11:25-27' },
    argang2: { gt: '2 Mos 3:1-15', epistel: 'Rom 11:33-36', evangelium: 'Matt 28:16-20' },
    argang3: { gt: '1 Mos 18:1-8', epistel: 'Apg 4:5-12', evangelium: 'Joh 11:18-27' }
  },
  {
    namn: '1:a söndagen e. trefaldighet',
    tema: 'Vårt dop',
    psaltarpsalm: 'Ps 66:5-12',
    argang1: { gt: 'Hes 36:25-28', epistel: 'Rom 6:3-11', evangelium: 'Joh 3:1-8' },
    argang2: { gt: '2 Mos 14:21-22', epistel: 'Tit 3:4-8', evangelium: 'Joh 1:29-34' },
    argang3: { gt: '1 Mos 7:11-23', epistel: 'Apg 8:26-39', evangelium: 'Matt 3:11-12' }
  },
  {
    namn: '2:a söndagen e. trefaldighet',
    tema: 'Kallelsen till Guds rike',
    psaltarpsalm: 'Ps 65:2-5',
    argang1: { gt: 'Sak 3:1-7', epistel: 'Upp 19:5-9', evangelium: 'Luk 14:15-24' },
    argang2: { gt: '5 Mos 7:6-9', epistel: 'Rom 8:28-30', evangelium: 'Joh 1:35-46' },
    argang3: { gt: 'Dom 6:7-16', epistel: '1 Kor 1:26-31', evangelium: 'Mark 2:13-17' }
  },
  {
    namn: '3:e söndagen e. trefaldighet',
    tema: 'Förlorad och återfunnen',
    psaltarpsalm: 'Ps 119:170-176',
    argang1: { gt: 'Mik 7:18-20', epistel: 'Rom 5:6-11', evangelium: 'Luk 15:1-7' },
    argang2: { gt: 'Jes 51:1-3', epistel: 'Ef 2:1-10', evangelium: 'Luk 15:8-10' },
    argang3: { gt: 'Jes 66:12-14', epistel: '1 Pet 5:5-11', evangelium: 'Luk 15:11-32'}
  },
  {
    namn: '4:e söndagen e. trefaldighet',
    tema: 'Att inte döma',
    psaltarpsalm: 'Ps 62:2-9',
    argang1: { gt: '2 Sam 12:1-7', epistel: 'Rom 2:1-4', evangelium: 'Matt 7:1-5' },
    argang2: { gt: 'Sak 7:8-10', epistel: 'Rom 14:11-14', evangelium: 'Joh 8:1-11' },
    argang3: { gt: 'Hes 18:30-32', epistel: 'Gal 6:1-7', evangelium: 'Luk 6:36-42' }
  },
  {
    namn: 'Apostladagen',
    tema: 'Sänd mig',
    psaltarpsalm: 'Ps 40:6-12',
    argang1: { gt: 'Hes 1:26-2:3, 8-10', epistel: '1 Tim 1:12-17', evangelium: 'Luk 5:1-11' },
    argang2: { gt: 'Jes 6:1-8', epistel: '1 Pet 2:4-10', evangelium: 'Matt 16:13-20' },
    argang3: { gt: 'Jer 1:4-10', epistel: 'Rom 16:1-7', evangelium: 'Mark 3:7-19' }
  },
  {
    namn: '6:e söndagen e. trefaldighet',
    tema: 'Efterföljelse',
    psaltarpsalm: 'Ps 15',
    argang1: { gt: '3 Mos 19:1-2, 13-18', epistel: '1 Pet 1:13-16', evangelium: 'Matt 5:20-26' },
    argang2: { gt: 'Amos 7:10-15', epistel: '1 Thess 2:1-8', evangelium: 'Matt 16:24-27' },
    argang3: { gt: '1 Kung 19:19-21', epistel: '1 Kor 9:19-26', evangelium: 'Luk 9:51-62' }
  },
  {
    namn: 'Kristi förklarings dag',
    tema: 'Jesus förhärligad',
    psaltarpsalm: 'Ps 89:12-18',
    argang1: { gt: '2 Mos 24:12-18', epistel: '2 Pet 1:16-18', evangelium: 'Matt 17:1-8' },
    argang2: { gt: '2 Mos 34:27-35', epistel: '2 Kor 3:9-18', evangelium: 'Mark 9:1-13' },
    argang3: { gt: '2 Mos 40:34-38', epistel: 'Upp 1:9-18', evangelium: 'Luk 9:28-36' }
  },
  {
    namn: '8:e söndagen e. trefaldighet',
    tema: 'Andlig klarsyn',
    psaltarpsalm: 'Ps 119:30-35',
    argang1: { gt: 'Mik 3:5-8', epistel: '1 Joh 4:1-6', evangelium: 'Matt 7:15-21' },
    argang2: { gt: 'Ords 7:1-3', epistel: '1 Kor 3:10-15', evangelium: 'Matt 7:22-29' },
    argang3: { gt: 'Jer 7:1-7', epistel: 'Rom 8:14-17', evangelium: 'Matt 7:13-14' }
  },
  {
    namn: '9:e söndagen e. trefaldighet',
    tema: 'Goda förvaltare',
    psaltarpsalm: 'Ps 8',
    argang1: { gt: '1 Mos 1:24-2:3', epistel: '1 Pet 4:7-11', evangelium: 'Matt 25:14-30' },
    argang2: { gt: 'Ords 3:27-32', epistel: 'Ef 4:20-28', evangelium: 'Luk 12:42-48' },
    argang3: { gt: 'Amos 8:4-7', epistel: '2 Tim 4:1-7', evangelium: 'Luk 16:1-13' }
  },
  {
    namn: '10:e söndagen e. trefaldighet',
    tema: 'Nådens gåvor',
    psaltarpsalm: 'Ps 28:6-9',
    argang1: { gt: 'Jes 27:2-6', epistel: '1 Kor 12:12-26', evangelium: 'Joh 15:1-9' },
    argang2: { gt: '2 Mos 19:3-8', epistel: 'Rom 12:3-8', evangelium: 'Matt 18:18-22' },
    argang3: { gt: 'Jos 24:16-18', epistel: '1 Kor 12:4-11', evangelium: 'Luk 9:46-48' }
  },
  {
    namn: '11:e söndagen e. trefaldighet',
    tema: 'Tro och liv',
    psaltarpsalm: 'Ps 143:6-10',
    argang1: { gt: 'Jes 2:12-17', epistel: 'Rom 3:21-28', evangelium: 'Luk 18:9-14' },
    argang2: { gt: 'Amos 5:21-24', epistel: 'Rom 7:14-25', evangelium: 'Matt 21:28-31' },
    argang3: { gt: 'Jes 1:10-17', epistel: 'Jak 1:22-25', evangelium: 'Matt 23:1-12' }
  },
  {
    namn: '12:e söndagen e. trefaldighet',
    tema: 'Friheten i Kristus',
    psaltarpsalm: 'Ps 145:13b-18',
    argang1: { gt: '2 Mos 4:10-17', epistel: '2 Kor 3:4-8', evangelium: 'Mark 7:31-37' },
    argang2: { gt: 'Jes 38:1-6', epistel: 'Rom 8:18-23', evangelium: 'Luk 13:10-17' },
    argang3: { gt: '2 Mos 23:10-12', epistel: 'Gal 4:31-5:6', evangelium: 'Mark 2:23-28' }
  },
  {
    namn: '13:e söndagen e. trefaldighet',
    tema: 'Medmänniskan',
    psaltarpsalm: 'Ps 103:1-6',
    argang1: { gt: '1 Mos 4:8-12', epistel: '1 Joh 4:7-10', evangelium: 'Luk 10:23-37' },
    argang2: { gt: '5 Mos 15:7-11', epistel: 'Rom 13:8-10', evangelium: 'Matt 5:38-48' },
    argang3: { gt: 'Jer 38:7-13', epistel: 'Rom 12:16-21', evangelium: 'Matt 7:12' }
  },
  {
    namn: '14:e söndagen e. trefaldighet',
    tema: 'Enheten i Kristus',
    psaltarpsalm: 'Ps 95:1-7',
    argang1: { gt: 'Hes 37:15-22', epistel: 'Ef 4:1-6', evangelium: 'Joh 17:9-11' },
    argang2: { gt: 'Jes 11:10-13', epistel: 'Fil 2:1-5', evangelium: 'Luk 22:24-27' },
    argang3: { gt: 'Amos 9:11-15', epistel: '1 Kor 1:10-13', evangelium: 'Joh 17:18-23' }
  },
  {
    namn: '15:e söndagen e. trefaldighet',
    tema: 'Ett är nödvändigt',
    psaltarpsalm: 'Ps 123',
    argang1: { gt: 'Neh 9:19-21', epistel: 'Apg 20:32-36', evangelium: 'Matt 6:31-34' },
    argang2: { gt: '1 Kung 17:8-16', epistel: 'Apg 4:32-35', evangelium: 'Matt 11:28-30' },
    argang3: { gt: '5 Mos 4:29-31', epistel: 'Fil 4:10-13', evangelium: 'Luk 10:38-42' }
  },
  {
    namn: '16:e söndagen e. trefaldighet',
    tema: 'Döden och livet',
    psaltarpsalm: 'Ps 107:18-22',
    argang1: { gt: 'Jes 26:19', epistel: '2 Kor 4:7-14', evangelium: 'Joh 11:28-44' },
    argang2: { gt: '1 Kon 17:17-24', epistel: 'Upp 2:8-11', evangelium: 'Luk 7:11-17' },
    argang3: { gt: 'Job 14:13-15', epistel: 'Fil 1:20-26', evangelium: 'Mark 5:35-43' }
  },
  {
    namn: '17:e söndagen e. trefaldighet',
    tema: 'Rik inför Gud',
    psaltarpsalm: 'Ps 49:6-12',
    argang1: { gt: '2 Mos 32:1-4, 30-35', epistel: '1 Joh 2:15-17', evangelium: 'Matt 6:19-24' },
    argang2: { gt: 'Pred 5:9-15', epistel: '1 Tim 6:7-11', evangelium: 'Luk 12:13-21' },
    argang3: { gt: 'Pred 12:1-7', epistel: '1 Joh 4:16-21', evangelium: 'Luk 16:19-31' }
  },
  {
    namn: '18:e söndagen e. trefaldighet',
    tema: 'Att lyssna i tro',
    psaltarpsalm: 'Ps 19:8-15',
    argang1: { gt: 'Mik 6:6-8', epistel: 'Apg 16:11-15', evangelium: 'Joh 7:14-18' },
    argang2: { gt: '5 Mos 30:11-16', epistel: 'Jak 2:8-13', evangelium: 'Mark 10:17-27' },
    argang3: { gt: 'Ords 8:32-36', epistel: 'Apg 5:27-29', evangelium: 'Matt 13:44-46' }
  },
  {
    namn: '19:e söndagen e. trefaldighet',
    tema: 'Trons kraft',
    psaltarpsalm: 'Ps 73:23-26',
    argang1: { gt: '1 Mos 6:13-22', epistel: 'Heb 11:1-7', evangelium: 'Mark 12:41-44' },
    argang2: { gt: '1 Mos 15:5-6', epistel: '1 Tim 6:11-12', evangelium: 'Joh 9:1-7, 24-39' },
    argang3: { gt: 'Jos 2:1-15', epistel: 'Hebr 11:29-33', evangelium: 'Mark 2:1-12' }
  },
  {
    namn: '20:e söndagen e. trefaldighet',
    tema: 'Att leva tillsammans',
    psaltarpsalm: 'Ps 68:5-7',
    argang1: { gt: 'Rut 2:8-12', epistel: 'Apg 9:36-43', evangelium: 'Mark 3:31-35' },
    argang2: { gt: 'Rut 1:6-19', epistel: 'Heb 13:2-3', evangelium: 'Joh 11:1-7' },
    argang3: { gt: 'Tob 10:7-13', epistel: '2 Tim 1:3-5', evangelium: 'Matt 13:53-57' }
  },
  {
    namn: '21:a söndagen e. trefaldighet',
    tema: 'Samhällsansvar',
    psaltarpsalm: 'Ps 40:14-18',
    argang1: { gt: 'Jer 29:4-7', epistel: 'Rom 13:7-10', evangelium: 'Matt 22:15-22' },
    argang2: { gt: '1 Mos 24:17-22', epistel: 'Jak 2:1-8', evangelium: 'Luk 19:1-10' },
    argang3: { gt: '2 Mos 23:1-9', epistel: '2 Kor 8:9-15', evangelium: 'Matt 12:15-21' }
  },
  {
    namn: '22:a söndagen e. trefaldighet',
    tema: 'Frälsningen',
    psaltarpsalm: 'Ps 62:10-13',
    argang1: { gt: '1 Mos 45:4-8', epistel: '1 Pet 4:12-19', evangelium: 'Matt 23:37-24:2' },
    argang2: { gt: 'Neh 2:11-20', epistel: 'Rom 5:15-21', evangelium: 'Mark 4:26-29' },
    argang3: { gt: 'Jes 2:2-5', epistel: '2 Pet 1:2-8', evangelium: 'Joh 12:35-43' }
  },
  {
    namn: '23:e söndagen e. trefaldighet',
    tema: 'Förlåtelse utan gräns',
    psaltarpsalm: 'Ps 78:35-39',
    argang1: { gt: '1 Mos 50:15-21', epistel: '2 Thess 3:1-5', evangelium: 'Matt 18:15-20' },
    argang2: { gt: 'Jes 64:6-9', epistel: 'Ef 4:29-35', evangelium: 'Matt 18:21-35' },
    argang3: { gt: 'Hos 11:8-9', epistel: '1 Thess 5:13-15', evangelium: 'Matt 6:9-15' }
  },
  {
    namn: '24:e söndagen e. trefaldighet',
    tema: 'Den yttersta tiden',
    psaltarpsalm: 'Ps 39:5-8',
    argang1: { gt: 'Sef 3:8-13', epistel: '1 Joh 2:28-3:3', evangelium: 'Matt 24:3-14' },
    argang2: { gt: 'Sef 3:8-13', epistel: '1 Joh 2:28-3:3', evangelium: 'Matt 24:3-14' },
    argang3: { gt: 'Sef 3:8-13', epistel: '1 Joh 2:28-3:3', evangelium: 'Matt 24:3-14' }
  },
  {
    namn: '25:e söndagen e. trefaldighet',
    tema: 'Den yttersta tiden',
    psaltarpsalm: 'Ps 39:5-8',
    argang1: { gt: 'Sef 3:8-13', epistel: '1 Joh 2:28-3:3', evangelium: 'Matt 24:3-14' },
    argang2: { gt: 'Sef 3:8-13', epistel: '1 Joh 2:28-3:3', evangelium: 'Matt 24:3-14' },
    argang3: { gt: 'Sef 3:8-13', epistel: '1 Joh 2:28-3:3', evangelium: 'Matt 24:3-14' }
  },
  {
    namn: 'Söndagen före domssöndagen',
    tema: 'Vaksamhet och väntan',
    psaltarpsalm: 'Ps 139:1-18',
    argang1: { gt: 'Sef 3:8-13', epistel: 'Upp 3:10-13', evangelium: 'Matt 25:1-13' },
    argang2: { gt: 'Jes 51:4-6', epistel: '2 Kor 13:5-9', evangelium: 'Luk 12:35-40' },
    argang3: { gt: 'Amos 8:9-12', epistel: 'Fil 3:20-4:1', evangelium: 'Luk 17:20-30' }
  },
  {
    namn: 'Domssöndagen / Kristus konungens dag',
    tema: 'Kristi återkomst',
    psaltarpsalm: 'Ps 102:26-29',
    argang1: { gt: 'Jes 65:17-19', epistel: '2 Pet 3:8-13', evangelium: 'Matt 25:31-46' },
    argang2: { gt: 'Dan 7:9-10', epistel: 'Upp 20:11-21:5', evangelium: 'Joh 5:22-30' },
    argang3: { gt: 'Hes 47:6-12', epistel: '1 Kor 15:22-28', evangelium: 'Matt 13:47-50' }
  },
  {
    namn: 'Kyndelsmässodagen eller Jungfru Marie Kyrkogångsdag',
    tema: 'Uppenbarelsens ljus',
    psaltarpsalm: 'Ps 138',
    argang1: { gt: '1 Sam 1:21-28', epistel: '1 Joh 1:5-7', evangelium: 'Luk 2:22-40' },
    argang2: { gt: 'Mal 3:1-4', epistel: '1 Tim 6:13-16', evangelium: 'Joh 1:14-18' },
    argang3: { gt: 'Mik 7:7-8', epistel: 'Apg 2:42-46', evangelium: 'Matt 13:31-33' }
  },
  {
    namn: 'Jungfru Marie bebådelsedag',
    tema: 'Guds mäktiga verk',
    psaltarpsalm: 'Ps 147:7-15',
    argang1: { gt: 'Jes 7:10-14', epistel: 'Rom 8:1-4', evangelium: 'Luk 1:26-38' },
    argang2: { gt: 'Mik 5:2-4', epistel: 'Rom 4:18-21', evangelium: 'Luk 1:39-45' },
    argang3: { gt: '1 Sam 2:1-10', epistel: 'Kol 1:15-20', evangelium: 'Luk 1:46-55' }
  },
  {
    namn: 'Midsommardagen',
    tema: 'Skapelsen',
    psaltarpsalm: 'Ps 104:1-13',
    argang1: { gt: '1 Mos 1:1-13', epistel: 'Apg 14:15-17', evangelium: 'Joh 1:1-5' },
    argang2: { gt: 'Job 12:7-13', epistel: 'Apg 17:22-31', evangelium: 'Matt 6:25-30' },
    argang3: { gt: '1 Mos 9:8-17', epistel: 'Kol 1:21-23', evangelium: 'Mark 6:30-44' }
  },
  {
    namn: 'Den helige Johannes döp. dag',
    tema: 'Den Högstes profet',
    psaltarpsalm: 'Ps 96',
    argang1: { gt: 'Jes 49:1-2', epistel: 'Apg 19:4', evangelium: 'Luk 1:5-17' },
    argang2: { gt: 'Jer 22:1-4', epistel: 'Apg 13:16-25', evangelium: 'Luk 1:57-66' },
    argang3: { gt: 'Jes 42:5-9', epistel: 'Apg 10:37-38', evangelium: 'Luk 1:67-80' }
  },
  {
    namn: 'Den helige Mikaels dag',
    tema: 'Änglarna',
    psaltarpsalm: 'Ps 103:19-22',
    argang1: { gt: 'Dan 6:16-22', epistel: 'Upp 12:7-12', evangelium: 'Luk 10:17-20' },
    argang2: { gt: 'Dan 10:15-19', epistel: 'Apg 12:6-17', evangelium: 'Matt 18:7-10' },
    argang3: { gt: '1 Mos 28:10-17', epistel: 'Upp 5:11-14', evangelium: 'Joh 1:47-51' }
  },
  {
    namn: 'Tacksägelsedagen',
    tema: 'Lovsång',
    psaltarpsalm: 'Ps 65:9-14',
    argang1: { gt: '1 Krön 29:10-14', epistel: '1 Thess 5:16-24', evangelium: 'Luk 17:11-19' },
    argang2: { gt: 'Jer 31:3-6', epistel: 'Upp 4:8-11', evangelium: 'Matt 15:29-31' },
    argang3: { gt: 'Vish 7:15-22', epistel: 'Kol 3:16-17', evangelium: 'Luk 19:37-40' }
  },
  {
    namn: 'Alla helgons dag',
    tema: 'Helgonen',
    psaltarpsalm: 'Ps 126',
    argang1: { gt: 'Jes 49:8-10', epistel: 'Upp 7:9-17', evangelium: 'Matt 5:1-12' },
    argang2: { gt: 'Jes 60:18-22', epistel: 'Heb 12:1-3', evangelium: 'Matt 5:13-16' },
    argang3: { gt: '5 Mos 34:1-5', epistel: 'Heb 12:22-24', evangelium: 'Luk 6:20-26' }
  },
  {
    namn: 'Söndagen e. Alla helgons dag eller Alla själars dag',
    tema: 'Vårt evighetshopp',
    psaltarpsalm: 'Ps 116:1-9',
    argang1: { gt: 'Hes 37:12-14', epistel: 'Upp 22:1-5', evangelium: 'Luk 12:4-7' },
    argang2: { gt: 'Job 17:15-16', epistel: '1 Kor 15:35-49', evangelium: 'Joh 6:37-40' },
    argang3: { gt: 'Jos 1:10-11', epistel: 'Heb 11:13-16', evangelium: 'Luk 20:37-38' }
  },
];
function parseBibleRef(refStr) {
  if (!refStr) return { book: 'Gen', chapter: 1, verse: 1 };

  const clean = refStr.replace(/^(Gammaltestamentlig text|Epistel|Evangelium):\s*/i, '').trim();
  const match = clean.match(
    /^([1-5]?\s*[A-Za-zåäöÅÄÖ]+(?:\s+[A-Za-zåäöÅÄÖ]+)?)\s+(\d+):(\d+)/
  );

  if (match) {
    const bookName = match[1].replace(/\s+/g, ' ').trim().toLowerCase();
    const chapterNum = Number(match[2]) || 1;
    const verseNum = Number(match[3]) || 1;

    const bibleBookMap = {
      // Gamla testamentet
      '1 mos': 'Gen',
      'första moseboken': 'Gen',
      gen: 'Gen',
      genesis: 'Gen',
      '2 mos': 'Exo',
      'andra moseboken': 'Exo',
      exo: 'Exo',
      exodus: 'Exo',
      '3 mos': 'Lev',
      'tredje moseboken': 'Lev',
      lev: 'Lev',
      leviticus: 'Lev',
      '4 mos': 'Num',
      'fjärde moseboken': 'Num',
      num: 'Num',
      numbers: 'Num',
      '5 mos': 'Deu',
      'femte moseboken': 'Deu',
      deu: 'Deu',
      deuteronomy: 'Deu',
      jos: 'Jos',
      josua: 'Jos',
      joshua: 'Jos',
      dom: 'Jdg',
      domarboken: 'Jdg',
      jdg: 'Jdg',
      judges: 'Jdg',
      rut: 'Rut',
      ruth: 'Ruth',
      '1 sam': '1Sa',
      '1 samuelsboken': '1Sa',
      '1sa': '1Sa',
      '2 sam': '2Sa',
      '2 samuelsboken': '2Sa',
      '2sa': '2Sa',
      '1 kung': '1Ki',
      '1 kungaboken': '1Ki',
      '1ki': '1Ki',
      '2 kung': '2Ki',
      '2 kungaboken': '2Ki',
      '2ki': '2Ki',
      '1 krön': '1Ch',
      '1 krönikeboken': '1Ch',
      '1ch': '1Ch',
      '2 krön': '2Ch',
      '2 krönikeboken': '2Ch',
      '2ch': '2Ch',
      esr: 'Ezr',
      esra: 'Ezr',
      ezr: 'Ezr',
      neh: 'Neh',
      nehemja: 'Neh',
      nehemiah: 'Neh',
      est: 'Est',
      ester: 'Est',
      esther: 'Est',
      job: 'Job',
      ps: 'Psa',
      psaltaren: 'Psa',
      psa: 'Psa',
      psalms: 'Psa',
      ords: 'Pro',
      ordsp: 'Pro',
      ordspråksboken: 'Pro',
      pro: 'Pro',
      proverbs: 'Pro',
      pred: 'Ecc',
      predikaren: 'Ecc',
      ecc: 'Ecc',
      ecclesiastes: 'Ecc',
      'höga v': 'Sng',
      hög: 'Sng',
      'höga visan': 'Sng',
      sng: 'Sng',
      jes: 'Isa',
      jesaja: 'Isa',
      isa: 'Isa',
      isaiah: 'Isa',
      jer: 'Jer',
      jeremia: 'Jer',
      jeremiah: 'Jer',
      klag: 'Lam',
      klagovisorna: 'Lam',
      lam: 'Lam',
      hes: 'Eze',
      hesekiel: 'Eze',
      eze: 'Eze',
      ezk: 'Eze',
      dan: 'Dan',
      daniel: 'Dan',
      hos: 'Hos',
      hosea: 'Hos',
      joel: 'Joe',
      jol: 'Joe',
      amos: 'Amo',
      amo: 'Amo',
      obad: 'Oba',
      obadja: 'Oba',
      oba: 'Oba',
      jona: 'Jon',
      jon: 'Jon',
      jonah: 'Jon',
      mika: 'Mic',
      mik: 'Mic',
      micah: 'Mic',
      nah: 'Nah',
      nahum: 'Nah',
      nam: 'Nah',
      hab: 'Hab',
      habackuk: 'Hab',
      sef: 'Zep',
      sefanja: 'Zep',
      zep: 'Zep',
      hag: 'Hag',
      haggai: 'Hag',
      sak: 'Zec',
      sakarja: 'Zec',
      zec: 'Zec',
      mal: 'Mal',
      malaki: 'Mal',
      // Apokryfer
      vish: 'Wis',
      visheten: 'Wis',
      wis: 'Wis',
      syr: 'Sir',
      syrak: 'Sir',
      sir: 'Sir',
      tob: 'Tob',
      tobit: 'Tob',
      man: 'Man',
      'manasses bön': 'Man',
      // Nya testamentet
      matt: 'matthew',
      matteus: 'matthew',
      matthew: 'matthew',
      mark: 'mark',
      markusevangeliet: 'mark',
      markus: 'mark',
      mrk: 'mark',
      luk: 'luke',
      lukasevangeliet: 'luke',
      lukas: 'luke',
      luke: 'luke',
      joh: 'john',
      johannesevangeliet: 'john',
      johannes: 'john',
      john: 'john',
      jhn: 'john',
      apg: 'acts',
      apostlagärningarna: 'acts',
      acts: 'acts',
      rom: 'romans',
      romarbrevet: 'romans',
      romans: 'romans',
      '1 kor': '1corinthians',
      '1kor': '1corinthians',
      '1co': '1corinthians',
      '1corinthians': '1corinthians',
      '2 kor': '2corinthians',
      '2kor': '2corinthians',
      '2co': '2corinthians',
      '2corinthians': '2corinthians',
      gal: 'galatians',
      galaterbrevet: 'galatians',
      galatians: 'galatians',
      ef: 'ephesians',
      efesierbrevet: 'ephesians',
      eph: 'ephesians',
      ephesians: 'ephesians',
      fil: 'philippians',
      filipperbrevet: 'philippians',
      php: 'philippians',
      philippians: 'philippians',
      kol: 'colossians',
      kolosserbrevet: 'colossians',
      col: 'colossians',
      colossians: 'colossians',
      '1 tess': '1thessalonians',
      '1tess': '1thessalonians',
      '1th': '1thessalonians',
      '1thessalonians': '1thessalonians',
      '1 thess': '1thessalonians',
      '2 tess': '2thessalonians',
      '2tess': '2thessalonians',
      '2th': '2thessalonians',
      '2thessalonians': '2thessalonians',
      '2 thess': '2thessalonians',
      '1 tim': '1timothy',
      '1tim': '1timothy',
      '1ti': '1timothy',
      '1timothy': '1timothy',
      '2 tim': '2timothy',
      '2tim': '2timothy',
      '2ti': '2timothy',
      '2timothy': '2timothy',
      tit: 'titus',
      titusbrevet: 'titus',
      titus: 'titus',
      filem: 'philemon',
      philemon: 'philemon',
      phm: 'philemon',
      heb: 'hebrews',
      hebreerbrevet: 'hebrews',
      hebrews: 'hebrews',
      hebr: 'hebrews',
      jak: 'james',
      'jakobs brev': 'james',
      jakob: 'james',
      james: 'james',
      '1 pet': '1peter',
      '1pet': '1peter',
      '1pe': '1peter',
      '1peter': '1peter',
      '2 pet': '2peter',
      '2pet': '2peter',
      '2pe': '2peter',
      '2peter': '2peter',
      '1 joh': '1john',
      '1joh': '1john',
      '1jn': '1john',
      '1john': '1john',
      '2 joh': '2john',
      '2joh': '2john',
      '2jn': '2john',
      '2john': '2john',
      '3 joh': '3john',
      '3joh': '3john',
      '3jn': '3john',
      '3john': '3john',
      jud: 'jude',
      'judas brev': 'jude',
      jude: 'jude',
      upp: 'revelation',
      uppenbarelseboken: 'revelation',
      rev: 'revelation',
      revelation: 'revelation',
    };

    return {
      book: bibleBookMap[bookName] || 'Gen',
      chapter: chapterNum,
      verse: verseNum,
    };
  }

  return { book: 'Gen', chapter: 1, verse: 1 };
}

function PredikoideerInnehall() {
  const searchParams = useSearchParams();

  const [kyrkoar, setKyrkoar] = useState(null);
  const [extraHelgdagar, setExtraHelgdagar] = useState([]);
  const allaHelgdagar = [...HELGDAGAR, ...extraHelgdagar];

  const [valdHelgdagNamn, setValdHelgdagNamn] = useState(HELGDAGAR[0]?.namn || '');
  const [valdArgang, setValdArgang] = useState('argang1');
  const [valdTextTyp, setValdTextTyp] = useState('evangelium');

  const [aiPrompt, setAiPrompt] = useState('');
  const [aiHistorik, setAiHistorik] = useState([]);
  const [laddarAi, setLaddarAi] = useState(false);
  const [aiFelMeddelande, setAiFelMeddelande] = useState('');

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

  const harForvaltFranKyrkoar = useRef(false);
  const harForvaltArgang = useRef(false);

  // --- HÄMTA KYRKOÅRSDATA, FÖRVÄLJ NÄSTKOMMANDE HELGDAG & INNEVARANDE ÅRGÅNG (ENDAST EN GÅNG) ---
  useEffect(() => {
    let active = true;

    const normaliseraNamn = (str) =>
      String(str || '')
        .toLowerCase()
        .replace(/\be\.\s*/g, 'efter ')
        .replace(/\s+/g, ' ')
        .trim();

    const delaAlternativ = (str) =>
      normaliseraNamn(str)
        .split(/\s*(?:\/|\beller\b)\s*/i)
        .map((del) => del.trim())
        .filter(Boolean);

const tolkaArgangFranKyrkoar = (holiday) => {
      if (!holiday) return null;

      const targetNum = Number(holiday.targetSeriesNumber ?? holiday.seriesNumber);
      if (targetNum === 1 || targetNum === 2 || targetNum === 3) {
        return `argang${targetNum}`;
      }

      const rawSeries = String(holiday.series || holiday.argang || '').trim();
      const sifferMatch = rawSeries.match(/\b([1-3])\b/);
      if (sifferMatch) {
        return `argang${sifferMatch[1]}`;
      }

      const upper = rawSeries.toUpperCase();
      if (/\bIII\b/.test(upper)) return 'argang3';
      if (/\bII\b/.test(upper)) return 'argang2';
      if (/\bI\b/.test(upper)) return 'argang1';

      return null;
    };

    fetch('/api/kyrkoaret')
      .then((res) => res.json())
      .then((data) => {
        if (!active || !data?.holiday) return;
        setKyrkoar(data.holiday);

        const urlHelgdag = searchParams.get('helgdag');
        const urlArgang = searchParams.get('argang');
        const giltigaArgangar = ['argang1', 'argang2', 'argang3'];

        if (!harForvaltFranKyrkoar.current) {
          harForvaltFranKyrkoar.current = true;

          if (!urlHelgdag && data.holiday.name) {
            const apiAlternativ = delaAlternativ(data.holiday.name);

            const matchandeHelgdag = allaHelgdagar.find((h) => {
              const listaAlternativ = delaAlternativ(h.namn);
              return listaAlternativ.some((l) => apiAlternativ.includes(l));
            });

            if (matchandeHelgdag) {
              setValdHelgdagNamn(matchandeHelgdag.namn);
            }
          }
        }

        const harGiltigUrlArgang = Boolean(urlArgang && giltigaArgangar.includes(urlArgang));
        if (!harGiltigUrlArgang && !harForvaltArgang.current) {
          const beraknadArgang = tolkaArgangFranKyrkoar(data.holiday);
          if (beraknadArgang) {
            harForvaltArgang.current = true;
            setValdArgang(beraknadArgang);
          }
        }
      })
      .catch(() => {});

    return () => {
      active = false;
    };
  }, [searchParams]);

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

  // Läs av URL-parametrar om man kommer från /populart eller annat verktyg
  useEffect(() => {
    const urlHelgdag = searchParams.get('helgdag');
    const urlText = searchParams.get('text');
    const urlTextTyp = searchParams.get('textTyp');
    const urlArgang = searchParams.get('argang');

    if (urlArgang && ['argang1', 'argang2', 'argang3'].includes(urlArgang)) {
      harForvaltArgang.current = true;
      setValdArgang(urlArgang);
    }

    if (urlTextTyp && ['gt', 'epistel', 'evangelium'].includes(urlTextTyp.toLowerCase())) {
      setValdTextTyp(urlTextTyp.toLowerCase());
    }

    if (urlHelgdag) {
      const hittad = HELGDAGAR.find((h) => h.namn.toLowerCase() === urlHelgdag.toLowerCase());

      if (hittad) {
        setValdHelgdagNamn(hittad.namn);
      } else {
        const renRaktText = urlText
          ? urlText.replace(/^(Gammaltestamentlig text|Epistel|Evangelium):\s*/i, '')
          : '-';

        const nyHelgdag = {
          namn: urlHelgdag,
          tema: searchParams.get('tema') || 'Valt tema',
          argang1: { gt: renRaktText, epistel: renRaktText, evangelium: renRaktText },
          argang2: { gt: renRaktText, epistel: renRaktText, evangelium: renRaktText },
          argang3: { gt: renRaktText, epistel: renRaktText, evangelium: renRaktText },
        };

        setExtraHelgdagar((prev) =>
          prev.some((item) => item.namn.toLowerCase() === urlHelgdag.toLowerCase())
            ? prev
            : [...prev, nyHelgdag]
        );
        setValdHelgdagNamn(urlHelgdag);
      }

      if (!urlTextTyp && urlText) {
        if (urlText.toLowerCase().includes('gammaltestamentlig') || urlText.toLowerCase().includes('gt:')) {
          setValdTextTyp('gt');
        } else if (urlText.toLowerCase().includes('epistel')) {
          setValdTextTyp('epistel');
        } else if (urlText.toLowerCase().includes('evangelium')) {
          setValdTextTyp('evangelium');
        }
      }
    }
  }, [searchParams]);

  useEffect(() => {
    try {
      const sparadHistorik = localStorage.getItem('prediko_ai_historik');
      if (sparadHistorik) {
        setAiHistorik(JSON.parse(sparadHistorik));
      }
    } catch (e) {
      console.error('Kunde inte läsa in historik:', e);
    }
  }, []);

  const valdHelgdag = allaHelgdagar.find((h) => h.namn === valdHelgdagNamn);
  const valdaTexter = valdHelgdag ? valdHelgdag[valdArgang] : null;
  const valdPredikotext = valdaTexter ? valdaTexter[valdTextTyp] : '';

  const textTypNamn = {
    gt: 'Gammaltestamentlig text',
    epistel: 'Epistel',
    evangelium: 'Evangelium',
  }[valdTextTyp];

  const arKrediterSlut = hasNoCredits(credits, isTester);
  const aiKnapparInaktiverade = laddarAi || (Boolean(user) && arKrediterSlut);

  const hanteraAiAnrop = async (
    instruktion,
    etikett,
    { inkluderaFraga = true, populartSoktyp = 'Egna tankar' } = {}
  ) => {
    const arFritextSokning = !instruktion;
    const renBibelstalle = valdPredikotext
      ? String(valdPredikotext).replace(/^(Gammaltestamentlig text|Epistel|Evangelium):\s*/i, '').trim()
      : '';

    const egenFragaInstruktion = aiPrompt.trim()
      ? `
Du är en teologisk pedagog och erfaren predikant i Svenska kyrkan.
Användaren har skrivit följande egna tankar, anknytningar eller fråga:
"${aiPrompt.trim()}"

Kontext från kyrkoåret:
- Helgdag: ${valdHelgdag?.namn || 'Ej angiven'}
- Tema: ${valdHelgdag?.tema || 'Ej angivet'}
- Årgång: ${valdArgang || 'argang1'}
- Vald predikotext (${textTypNamn}): ${valdPredikotext || 'Ej angiven'}

UPPDRAG:
- Om texten ovan uttrycker egna tankar, associationer eller sådant som predikanten vill knyta an till i sin predikan: ge 3 alternativa utkast till en predikan (UTKAST 1, UTKAST 2, UTKAST 3) som tydligt väver samman dessa tankar och anknytningar med den valda bibeltexten och helgdagens tema. Varje utkast ska ha en kort rubrik, en tydlig bärande tråd, en varm själavårdande ton och en konkret rörelse från text och verklighet till ett bärande budskap.
- Om användaren i stället ställer en specifik fråga om något annat (t.ex. en sakfråga, ett begrepp eller ett konkret råd utanför ett predikoutkast): svara tydligt, hjälpsamt och teologiskt grundat på just den frågan, med koppling till den valda predikotexten där det är relevant.
      `.trim()
      : '';

    const textAttSkicka = instruktion || egenFragaInstruktion;
    const rubrik = etikett || (aiPrompt.trim() ? 'Egna tankar & utkast' : 'Egen fråga');

    if (!textAttSkicka.trim() || laddarAi) return;

    setAiFelMeddelande('');

    if (!user) {
      setModalMessage('Du måste vara inloggad för att använda AI-assistenten.');
      setShowAuthModal(true);
      return;
    }

    if (hasNoCredits(credits, isTester)) {
      setCredits(0);
      setAiFelMeddelande('Du har 0 krediter kvar. Fyll på krediter för att göra fler AI-anrop.');
      return;
    }

    setLaddarAi(true);

    try {
      const {
        data: { session },
      } = await supabase.auth.getSession();
      const accessToken = session?.access_token;

      if (!accessToken) {
        setModalMessage('Din session har löpt ut. Logga in på nytt för att använda AI-assistenten.');
        setShowAuthModal(true);
        return;
      }

      const kategoriVal = arFritextSokning
        ? 'Egna tankar'
        : populartSoktyp === 'Disposition'
        ? 'Predikodisposition'
        : populartSoktyp;

      const payload = {
        prompt: textAttSkicka,
        helgdag: valdHelgdag?.namn,
        tema: valdHelgdag?.tema,
        argang: valdArgang,
        texter: valdaTexter,
        valdPredikotext: `${textTypNamn}: ${valdPredikotext}`,
        inkluderaFraga,
        sida: 'predikoideer',
        verktyg: kategoriVal,
        populart: {
          bibelstalle: renBibelstalle || null,
          soktyp: kategoriVal,
          helgdag: valdHelgdag?.namn || null,
          argang: valdArgang || null,
          innehallerFritext: false,
        },
      };

      const res = await fetch('/api/generate', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${accessToken}`,
        },
        body: JSON.stringify(payload),
      });

      const data = await res.json().catch(() => ({}));
      syncCreditsFromResult(data, { setCredits, setIsTester });

      if (!res.ok) {
        setAiFelMeddelande(
          data.error || 'Det uppstod ett fel vid anropet till AI-assistenten. Ingen kredit har dragits.'
        );
        return;
      }

      const nyttSvar = data.text || 'Inga förslag kunde genereras.';

      const nyPost = {
        id: Date.now(),
        titel: rubrik,
        svar: nyttSvar,
        helgdag: valdHelgdag?.namn || 'Allmänt',
        tid:
          new Date().toLocaleDateString('sv-SE', {
            day: 'numeric',
            month: 'short',
            hour: '2-digit',
            minute: '2-digit',
          }) + ' min',
      };

      const uppdateradHistorik = [nyPost, ...aiHistorik];
      setAiHistorik(uppdateradHistorik);
      localStorage.setItem('prediko_ai_historik', JSON.stringify(uppdateradHistorik));

      if (!instruktion) {
        setAiPrompt('');
      }
    } catch (err) {
      syncCreditsFromResult(err, { setCredits, setIsTester });
      console.error(err);
      setAiFelMeddelande('Nätverksfel vid kontakt med AI-assistenten. Försök igen.');
    } finally {
      setLaddarAi(false);
    }
  };

  const rensaHistorik = () => {
    if (confirm('Är du säker på att du vill rensa hela AI-historiken?')) {
      setAiHistorik([]);
      localStorage.removeItem('prediko_ai_historik');
    }
  };

  const parsed = parseBibleRef(valdPredikotext);
  const interlinearParams = `book=${parsed.book}&chapter=${parsed.chapter}&verse=${parsed.verse}`;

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
                              <div className="text-xs font-bold text-[#1a1d1b] group-hover:text-[#2d3732] transition-colors flex items-center gap-1.5">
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
                    className="w-full py-2.5 bg-[#f0ece6] rounded-xl text-xs font-semibold"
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
          {/* INTRO-RUTA */}
          <div className="bg-white p-5 sm:p-8 rounded-2xl border border-[#e8e4df] shadow-[0_4px_20px_rgba(0,0,0,0.02)] mb-8">
            <div className="flex items-start sm:items-center justify-between gap-3 mb-3">
              <div className="flex items-center gap-3 min-w-0">
                <div className="w-10 h-10 rounded-xl bg-[#faf8f5] border border-[#e8e4df] flex items-center justify-center text-[#2d3732] shrink-0">
                  <Lightbulb className="w-5 h-5 text-[#2d3732]" />
                </div>
                <h1 className="text-xl sm:text-2xl font-bold text-[#1a1d1b] tracking-tight leading-snug">
                  Prediko&shy;idéer
                </h1>
              </div>
              <span className="shrink-0 mt-1 sm:mt-0 inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider bg-emerald-50 text-emerald-800 border border-emerald-200/80">
                AI
              </span>
            </div>

            <div className="text-xs sm:text-sm text-[#575c58] leading-relaxed space-y-3">
              <p>
                Få nya ingångar, fördjupande perspektiv och konkreta uppslag till söndagens predikan utifrån kyrkoårets texter eller andra bibelställen.
              </p>
              <div className="space-y-2">
                <p>
                  <span className="font-semibold text-[#2d3732]">Generera disposition:</span> Ger förslag på dispositioner och pedagogiska upplägg för
                  predikans struktur – från inledning till trygg landning. Varierande anknytningspunkter till vardagen.
                </p>
                <p>
                  <span className="font-semibold text-[#2d3732]">Predikobilder &amp; liknelser:</span> Genererar nyskapande metaforer, vardagsnära liknelser
                  och illustrationer från natur, kultur och tradition som hjälper till att göra teologin levande.
                </p>
                <p>
                  <span className="font-semibold text-[#2d3732]">Psalmförslag:</span> Ger tematiskt passande psalmer ur Den svenska psalmboken för 
                  gudstjänstens olika delar. (Tänk på att psalmval ska ske i samråd med tjänstgörande kyrkomusiker.)
                </p>
                <p>
                  <span className="font-semibold text-[#2d3732]">Skapa utkast / fråga AI-assistenten:</span> Skriv in dina egna tankar som du vill väva in i en predikan,
                  en inledning till ett tal el dyl.
                  T ex "Ge mig några förslag till en andakt där temat i Joel Halldorfs senaste bok knyts samman med veckans tema", eller "Hur kan jag få dagens
                  budskap att på något sätt verka befriande för en tonårsförälder som oroar sig för sitt barn". Tankarna vävs samman med den valda texten/temat
                  om du inte anger något annat.
                </p>
              </div>
            </div>

                {/* TUNN SIDFOT FÖR KYRKOÅRET */}
              {kyrkoar && (
                <div className="mt-5 pt-4 border-t border-[#e8e4df]/80 flex flex-wrap items-center justify-between gap-x-4 gap-y-1.5 text-xs text-[#575c58]">
                  <div className="flex items-center gap-2 min-w-0">
                    <span className="text-[#8c918d] shrink-0">
                      {kyrkoar.isToday ? 'Idag:' : 'Nästa helgdag:'}
                    </span>
                    <span className="font-semibold text-[#1a1d1b] truncate">
                      {kyrkoar.name}
                    </span>
                    <span
                      className={`w-2.5 h-2.5 rounded-full shrink-0 ${(kyrkoar.targetColor || kyrkoar.color).dot}`}
                      title={
                        kyrkoar.isToday
                          ? `Liturgisk färg: ${kyrkoar.color.label}`
                          : `Liturgisk färg för ${kyrkoar.name}: ${(kyrkoar.targetColor || kyrkoar.color).label}`
                      }
                    />
                    <span className="text-[#8c918d] shrink-0">
                      ({new Date(kyrkoar.date).toLocaleDateString('sv-SE', {
                        day: 'numeric',
                        month: 'short',
                      })})
                    </span>
                  </div>

                  <div className="flex items-center gap-2 text-[11px] text-[#575c58] shrink-0">
                    <span>
                      {kyrkoar.isToday ? 'Färg:' : 'Innevarande veckas färg:'}{' '}
                      <strong className="font-medium text-[#1a1d1b]">{kyrkoar.color.label}</strong>
                    </span>
                    {kyrkoar.series && (
                      <>
                        <span className="text-[#d6d1ca]">•</span>
                        <span>{kyrkoar.series}</span>
                      </>
                    )}
                  </div>
                </div>
              )}
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-8 items-start">
            {/* KOLUMN 1: VÄLJ HELGDAG & TEXT */}
            <section className="bg-white p-6 rounded-2xl border border-[#e8e4df] shadow-[0_4px_20px_rgba(0,0,0,0.02)]">
              <h2 className="text-xs font-bold uppercase tracking-wider text-[#8c918d] mb-5 border-b border-[#e8e4df] pb-3">
                1. Välj helgdag, årgång &amp; predikotext
              </h2>

              <div className="mb-5">
                <label
                  htmlFor="helgdag-select"
                  className="block text-xs font-bold text-[#1a1d1b] mb-1.5 uppercase tracking-wider"
                >
                  Helgdag:
                </label>
                <select
                  id="helgdag-select"
                  value={valdHelgdagNamn}
                  onChange={(e) => setValdHelgdagNamn(e.target.value)}
                  className="w-full p-3 text-xs sm:text-sm rounded-xl border border-[#e8e4df] bg-[#faf8f5] text-[#1a1d1b] focus:outline-none focus:border-[#2d3732]"
                >
                  {allaHelgdagar.map((h) => (
                    <option key={h.namn} value={h.namn}>
                      {h.namn}
                    </option>
                  ))}
                </select>
              </div>

              <div className="mb-6">
                <label className="block text-xs font-bold text-[#1a1d1b] mb-1.5 uppercase tracking-wider">
                  Årgång:
                </label>
                <div className="flex gap-2">
                  {[
                    { id: 'argang1', label: 'Årgång 1' },
                    { id: 'argang2', label: 'Årgång 2' },
                    { id: 'argang3', label: 'Årgång 3' },
                  ].map((arg) => (
                    <button
                      key={arg.id}
                      type="button"
                      onClick={() => setValdArgang(arg.id)}
                      className={`flex-1 py-2.5 px-3 rounded-xl text-xs font-semibold transition-all ${
                        valdArgang === arg.id
                          ? 'bg-[#2d3732] text-white shadow-sm'
                          : 'bg-[#faf8f5] text-[#575c58] border border-[#e8e4df]'
                      }`}
                    >
                      {arg.label}
                    </button>
                  ))}
                </div>
              </div>

              {valdHelgdag && valdaTexter && (
                <div className="bg-[#faf8f5] p-5 rounded-2xl border border-[#e8e4df]">
                  <h3 className="text-sm font-bold text-[#1a1d1b] mb-1">{valdHelgdag.namn}</h3>
                  <p className="text-xs text-[#575c58] mb-4">
                    <strong className="text-[#1a1d1b]">Tema:</strong> {valdHelgdag.tema}
                  </p>
                  <hr className="border-t border-[#e8e4df] my-3" />

                  <p className="text-[11px] font-bold uppercase tracking-wider text-[#8c918d] mb-3">
                    Klicka på den text du vill utgå från i din predikan:
                  </p>

                  <div className="space-y-3">
                    {[
                      { key: 'gt', label: 'Gammaltestamentlig text', text: valdaTexter.gt },
                      { key: 'epistel', label: 'Epistel', text: valdaTexter.epistel },
                      { key: 'evangelium', label: 'Evangelium', text: valdaTexter.evangelium },
                    ].map((t) => (
                      <div
                        key={t.key}
                        onClick={() => setValdTextTyp(t.key)}
                        className={`p-3.5 rounded-xl border transition-all cursor-pointer ${
                          valdTextTyp === t.key
                            ? 'border-[#2d3732] bg-white shadow-sm ring-1 ring-[#2d3732]'
                            : 'border-[#e8e4df] bg-white hover:border-[#d6d0c7]'
                        }`}
                      >
                        <div className="flex justify-between items-center mb-1">
                          <span className="text-[11px] font-bold uppercase text-[#8c918d] tracking-wider">
                            {t.label}
                          </span>
                          {valdTextTyp === t.key && (
                            <span className="text-[10px] font-bold bg-[#2d3732] text-white px-2 py-0.5 rounded-md">
                              Vald predikotext
                            </span>
                          )}
                        </div>
                        <div className="text-xs sm:text-sm font-semibold text-[#1a1d1b]">{t.text}</div>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </section>

            {/* KOLUMN 2: FÖRDJUPNING & AI-ASSISTENT */}
            <section className="space-y-6">
              {/* RUTA 2: FÖRDJUPNING & GRUNDTEXT */}
              <div className="bg-white p-6 rounded-2xl border border-[#e8e4df] shadow-[0_4px_20px_rgba(0,0,0,0.02)]">
                <div className="flex justify-between items-center mb-4 border-b border-[#e8e4df] pb-3">
                  <h2 className="text-xs font-bold uppercase tracking-wider text-[#8c918d]">
                    2. Fördjupning &amp; grundtext
                  </h2>
                  <span className="text-[10px] font-semibold text-[#575c58] bg-[#faf8f5] px-2.5 py-0.5 rounded-full border border-[#e8e4df]">
                    Öppnas i nytt fönster
                  </span>
                </div>

                <p className="text-xs text-[#575c58] mb-4 leading-relaxed">
                  Öppna <strong className="text-[#1a1d1b]">{valdPredikotext}</strong> i ett fördjupningsverktyg.
                </p>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <a
                    href={`/historik?text=${encodeURIComponent(valdPredikotext)}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="p-3.5 rounded-xl border border-[#e8e4df] bg-[#faf8f5] hover:bg-white hover:border-[#2d3732] transition-all group flex flex-col justify-between"
                  >
                    <div>
                      <div className="flex items-center justify-between mb-2.5">
                        <div className="w-8 h-8 rounded-lg bg-white border border-[#e8e4df] flex items-center justify-center text-[#2d3732] group-hover:bg-[#2d3732] group-hover:text-white transition-colors">
                          <BookOpen className="w-4 h-4" />
                        </div>
                        <ArrowUpRight className="w-3.5 h-3.5 text-[#c2beb6] group-hover:text-[#1a1d1b] transition-colors" />
                      </div>
                      <div className="text-xs font-bold text-[#1a1d1b] mb-0.5">Historiska kommentarer</div>
                      <div className="text-[11px] text-[#8c918d] leading-snug">Kontext &amp; bakgrund</div>
                    </div>
                  </a>

                  <a
                    href={`/grekiska?${interlinearParams}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className={`p-3.5 rounded-xl border transition-all group flex flex-col justify-between ${
                      valdTextTyp !== 'gt'
                        ? 'border-[#e8e4df] bg-[#faf8f5] hover:bg-white hover:border-[#2d3732]'
                        : 'border-[#e8e4df]/60 bg-[#faf8f5]/50 opacity-65 hover:opacity-100 hover:bg-white'
                    }`}
                  >
                    <div>
                      <div className="flex items-center justify-between mb-2.5">
                        <div className="w-8 h-8 rounded-lg bg-white border border-[#e8e4df] flex items-center justify-center text-[#2d3732] group-hover:bg-[#2d3732] group-hover:text-white transition-colors">
                          <Languages className="w-4 h-4" />
                        </div>
                        <ArrowUpRight className="w-3.5 h-3.5 text-[#c2beb6] group-hover:text-[#1a1d1b] transition-colors" />
                      </div>
                      <div className="text-xs font-bold text-[#1a1d1b] mb-0.5">Grekisk läsare</div>
                      <div className="text-[11px] text-[#8c918d] leading-snug">NT grundtext</div>
                    </div>
                  </a>

                  <a
                    href={`/hebreiska?${interlinearParams}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className={`p-3.5 rounded-xl border transition-all group flex flex-col justify-between ${
                      valdTextTyp === 'gt'
                        ? 'border-[#e8e4df] bg-[#faf8f5] hover:bg-white hover:border-[#2d3732]'
                        : 'border-[#e8e4df]/60 bg-[#faf8f5]/50 opacity-65 hover:opacity-100 hover:bg-white'
                    }`}
                  >
                    <div>
                      <div className="flex items-center justify-between mb-2.5">
                        <div className="w-8 h-8 rounded-lg bg-white border border-[#e8e4df] flex items-center justify-center text-[#2d3732] group-hover:bg-[#2d3732] group-hover:text-white transition-colors">
                          <Languages className="w-4 h-4" />
                        </div>
                        <ArrowUpRight className="w-3.5 h-3.5 text-[#c2beb6] group-hover:text-[#1a1d1b] transition-colors" />
                      </div>
                      <div className="text-xs font-bold text-[#1a1d1b] mb-0.5">Hebreisk läsare</div>
                      <div className="text-[11px] text-[#8c918d] leading-snug">GT grundtext</div>
                    </div>
                  </a>
                </div>
              </div>

              {/* RUTA 3: AI-ASSISTENT */}
              <div className="bg-white p-6 rounded-2xl border border-[#e8e4df] shadow-[0_4px_20px_rgba(0,0,0,0.02)]">
                <h2 className="text-xs font-bold uppercase tracking-wider text-[#8c918d] mb-2">
                  3. AI-assistent
                </h2>

                <p className="text-xs text-[#575c58] mb-4 bg-[#faf8f5] p-3 rounded-xl border border-[#e8e4df]">
                  Aktiv predikotext:{' '}
                  <strong className="text-[#1a1d1b]">
                    {textTypNamn} ({valdPredikotext})
                  </strong>
                </p>

                {!authLoading && user && !isTester && credits !== null && arKrediterSlut && (
                  <div className="mb-4 p-3 rounded-xl bg-amber-50 border border-amber-200 text-xs text-amber-900">
                    Du har 0 krediter kvar. Fyll på krediter för att ta fram fler förslag.
                  </div>
                )}

                {aiFelMeddelande && (
                  <div className="mb-4 p-3 rounded-xl bg-red-50 border border-red-200 text-xs text-red-800">
                    {aiFelMeddelande}
                  </div>
                )}
<div className="space-y-3 mb-5">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    <button
                      type="button"
                      onClick={() =>
                        hanteraAiAnrop(
                          `
                      Du är en mycket god retoriker och teologisk pedagog som vet hur man bygger upp ett tal för att både fånga åhörarna och få fram
                      kärnan i budskapet.

                      Ge 4 olika förslag på disposition för predikan. Håll genomgående en varm och själavårdande ton i alla förslag, med insikten om att
                      det i kyrkbänken sitter människor som kämpar med ångest, ensamhet, sorg eller svårigheter i relationer och vardag, medan andra bär på
                      tacksamhet och är nöjda med livet. Åtminstone ett förslag ska ge ett tydligt svar på frågan "Vad spelar dagens budskap för roll i mitt liv?",
                      men utan att ställa frågan rakt ut. Väva gärna in allmänna paralleller till samtiden, nyheter eller omvärlden där det passar.

                      FÖRDELNING AV UPPLÄGG:
1. Modell 1 & 2 (Text- och versförankrade): Två förslag som är förankrade i bibeltexten, dess teologiska kärna eller kretsar kring en särskild nyckelmening i texten.
2. Modell 3 (Helgdagens tema): Ett förslag som utgår helt från dagens tema snarare än textens enskilda verser. Detta förslag ska innehålla konkreta exempel ur verkligheten, visa hur man kan leva som kristen idag och vara djupt inkännande för människors liv i vår samtid.
3. Modell 4 (Från vardag till evangelium, berättande): Ett förslag med en tydlig berättande linje som utgår från människans vardag och tar församlingen med på en upptäcktsresa från anslag till landning.

                      STRUKTUR PER DISPOSITION:
- MODELLENS NAMN OCH KARAKTÄR
- INLEDNING / ANSLAG (Hur predikan öppnas)
- HUVUDDEL / RÖRELSE (2–3 tydliga steg med köranvisningar för vad predikanten gör)
- AVSLUTNING / LANDNING (Hur predikan knyts ihop)
                      `.trim(),
                          'Disposition',
                          { populartSoktyp: 'Disposition' }
                        )
                      }
                      disabled={aiKnapparInaktiverade}
                      className="p-3 bg-[#2d3732] hover:bg-[#1f2723] text-white rounded-xl text-xs font-semibold transition-colors disabled:opacity-50 disabled:cursor-not-allowed shadow-sm text-center cursor-pointer"
                    >
                      Generera predikodisposition
                    </button>

                    <button
                      type="button"
                      onClick={() =>
                        hanteraAiAnrop(
                          `
                      Ge 4 varierade och tankeväckande predikobilder, metaforer eller liknelser baserade på dagens text och tema.
                      Håll genomgående en varm och själavårdande ton i alla förslag, med insikten om att det i kyrkbänken sitter människor
                      som kämpar med ångest, ensamhet, sorg eller svårigheter i relationer och vardag, medan andra bär på tacksamhet och är nöjda med livet.
                      Bilderna ska hjälpa församlingen att förstå vad dagens budskap spelar för roll i deras faktiska liv. Väv gärna in konkreta paralleller
                      till samtiden, kulturen, nyheter eller vår tids omvärld där det passar.

                      FÖRDELNING AV BILDER OCH MÖJLIGA MÖNSTERSKAPANDE INGÅNGAR:
1. Bild 1 & 2 (Text- och teologinära): Två förslag som fördjupar bibeltextens verser, teologiska nyckelord eller historia med hjälp av överraskande paralleller (t.ex. från natur, vetenskap, konst eller kyrklig tradition).
2. Bild 3 (Tematisk, nutidsnära & vardaglig): Ett förslag som utgår helt från dagens tema och hämtas direkt ur 2020-talets vardagsrealism, arbetsliv, digitala samtid eller moderna relationer. Bilden ska innehålla konkreta exempel på hur det är att vara kristen idag och vara djupt inkännande för människors livssmärta.
3. Bild 4 (Själavårdande & trösterik): En bild som särskilt möter den som bär på spruckna drömmar, oro, sorg eller en känsla av otillräcklighet.

                      STRUKTUR PER FÖRSLAG:
- TITEL OCH KATEGORI (T.ex. "Vardagsbild: Skärmtid och tystnad")
- BESKRIVNING AV BILDEN (Det konkreta motivet, miljöbilden eller händelsen)
- TEOLOGISK OCH SJÄLAVÅRDANDE BÄRIGHET (Vad bilden förklarar i temat/texten och hur den möter människors liv)
- PREDIKOTIPS (Hur bilden kan introduceras och vävas in i predikan)
                      `.trim(),
                          'Predikobilder & liknelser',
                          { populartSoktyp: 'Liknelser' }
                        )
                      }
                      disabled={aiKnapparInaktiverade}
                      className="p-3 bg-[#2d3732] hover:bg-[#1f2723] text-white rounded-xl text-xs font-semibold transition-colors disabled:opacity-50 disabled:cursor-not-allowed shadow-sm text-center cursor-pointer"
                    >
                      Predikobilder &amp; liknelser
                    </button>
                  </div>

                  <button
                    type="button"
                    onClick={() =>
                      hanteraAiAnrop(
                        `
                    Ge 5 välvalda psalmförslag för gudstjänsten utifrån:
                    Helgdag: ${valdHelgdag?.namn || 'Ej angiven'}
                    Tema: ${valdHelgdag?.tema || 'Ej angivet'}
                    Predikotext (${textTypNamn}): ${valdPredikotext}

                    Lyft gärna fram om någon specifik vers är extra bärande och ge en varierad fördelning över gudstjänstens olika led.
                    `.trim(),
                        'Psalmförslag',
                        { populartSoktyp: 'Psalmförslag' }
                      )
                    }
                    disabled={aiKnapparInaktiverade}
                    className="w-full p-3 bg-[#2d3732] hover:bg-[#1f2723] text-white rounded-xl text-xs font-semibold transition-colors disabled:opacity-50 disabled:cursor-not-allowed shadow-sm cursor-pointer"
                  >
                    Ge psalmförslag för dagen
                  </button>
                </div>

                <div>
                  <textarea
                    rows={3}
                    value={aiPrompt}
                    onChange={(e) => setAiPrompt(e.target.value)}
                    placeholder="Eller skriv in dina egna tankar, sådant du vill knyta an till i din predikan. (Detta kombineras med vald bibeltext)."
                    className="w-full px-4 py-3 rounded-xl border border-[#e8e4df] bg-[#faf8f5] text-xs text-[#1a1d1b] placeholder:text-[#a09a90] focus:outline-none focus:border-[#2d3732] mb-3 leading-relaxed resize-y"
                  />
                  <button
                    type="button"
                    onClick={() =>
                      hanteraAiAnrop(null, null, {
                        inkluderaFraga: false,
                        populartSoktyp: 'Egna tankar',
                      })
                    }
                    disabled={aiKnapparInaktiverade}
                    className="w-full py-3 bg-[#2d3732] hover:bg-[#1f2723] text-white rounded-xl text-xs font-semibold transition-colors disabled:opacity-50 disabled:cursor-not-allowed shadow-sm cursor-pointer"
                  >
                    {laddarAi ? 'Genererar förslag...' : 'Skapa utkast / fråga AI-assistenten'}
                  </button>
                </div>
              </div>
            </section>
          </div>

          {/* HISTORIKSEKTION */}
          <section className="mt-8 bg-white p-6 rounded-2xl border border-[#e8e4df] shadow-[0_4px_20px_rgba(0,0,0,0.02)]">
            <div className="flex justify-between items-center mb-6 border-b border-[#e8e4df] pb-4">
              <h2 className="text-xs font-bold uppercase tracking-wider text-[#8c918d]">
                AI-assistentens förslag ({aiHistorik.length})
              </h2>
              {aiHistorik.length > 0 && (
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

            {aiHistorik.length === 0 ? (
              <p className="text-xs text-[#8c918d] italic py-2">
                Ingen historik än. När du klickar på knapparna för AI-assistenten kommer svaren att sparas och visas i denna ruta.
              </p>
            ) : (
              <div className="space-y-4">
                {aiHistorik.map((item) => (
                  <div key={item.id} className="bg-[#faf8f5] p-6 rounded-2xl border border-[#e8e4df]">
                    <div className="flex justify-between items-center mb-3 border-b border-[#e8e4df] pb-3">
                      <span className="text-xs sm:text-sm font-bold text-[#1a1d1b]">
                        {item.titel} ({item.helgdag})
                      </span>
                      <div className="flex items-center gap-3">
                        <span className="text-[11px] text-[#8c918d] font-semibold">Kl. {item.tid}</span>
                        <KopieraKnapp text={item.svar} />
                      </div>
                    </div>
                    <div className="text-xs sm:text-sm leading-relaxed text-[#2d312e] whitespace-pre-wrap font-sans">
                      {item.svar}
                    </div>
                    <div className="mt-4 pt-2.5 border-t border-[#e8e4df]/70">
                      <p className="text-[11px] leading-relaxed text-[#8c918d]">
                        AI-genererat arbetsstöd – dubbelkolla alltid bibelreferenser, psalmnummer och årtal.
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
                .filter((v) => v.href !== '/predikoideer')
                .map((v) => {
                  const Icon = v.icon;
                  return (
                    <Link
                      key={v.href}
                      href={`${v.href}${
                        valdHelgdag?.namn
                          ? `?helgdag=${encodeURIComponent(valdHelgdag.namn)}&argang=${encodeURIComponent(
                              valdArgang || 'argang1'
                            )}`
                          : ''
                      }`}
                      className="group block"
                    >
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
            <p className="text-[11px] text-[#8c918d] leading-normal">
              Kyrkoårets bibeltexter är hämtade från Den svenska evangelieboken (2002) och psalmförslagen från Den svenska psalmboken (2002).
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

      {/* Inloggningsmodal */}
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

export default function PredikoideerPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen bg-[#faf8f5] flex items-center justify-center text-xs text-[#575c58]">
          Laddar predikoidéer...
        </div>
      }
    >
      <PredikoideerInnehall />
    </Suspense>
  );
}