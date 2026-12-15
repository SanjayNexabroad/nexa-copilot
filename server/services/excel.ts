import * as XLSX from 'xlsx';

export interface ParsedPartnerUniversity {
  university_name: string;
  country: string;
  course_level: string;
  key_streams: string;
  non_relevant_bg_ok: string;
  min_percentage: number;
  max_backlogs: number;
  min_ielts: number;
  min_pte: number;
  moi_accepted: string;
  min_english_score: string;
  max_study_gap: number;
  annual_tuition_fee: string;
  initial_deposit: string;
  commission_tier: string;
  intake: string;
  special_notes: string;
}

const TEMPLATE_HEADERS = [
  'University Name',
  'Country',
  'Course Level',
  'Key Streams',
  'Non-Relevant Background OK',
  'Min %',
  'Max Backlogs',
  'Min IELTS',
  'Min PTE',
  'MOI Accepted',
  'Max Study Gap (Yrs)',
  'Annual Tuition Fee',
  'Initial Deposit',
  'Commission Tier',
  'Upcoming Intakes',
  'Special Conditions / Notes',
];

const SAMPLE_ROWS = [
  [
    'University of Hertfordshire',
    'UK',
    'Masters',
    'Business / IT / Eng',
    'Yes (Business only)',
    55,
    6,
    6.0,
    59,
    'Yes (70%+ in 12th Eng)',
    5,
    '£16500',
    '£5000',
    'Tier 1 (18%)',
    'Sep 2026 / Jan 2027',
    'Gap >2 yrs needs work/internship proof',
  ],
  [
    'Coventry University',
    'UK',
    'Bachelors',
    'All Streams',
    'Yes',
    60,
    4,
    6.0,
    59,
    'Yes',
    3,
    '£18300',
    '£4000',
    'Tier 1 (16%)',
    'Sep 2026',
    'Strict credibility interview for high-gap profiles',
  ],
  [
    'University Canada West',
    'Canada',
    'Masters',
    'MBA / Business',
    'Yes (with Foundation)',
    60,
    4,
    6.5,
    60,
    'No',
    4,
    'CAD 21000',
    'CAD 7900',
    'Tier 1 (15%)',
    'Oct 2026 / Jan 2027',
    'MBA Foundation required if non-business background',
  ],
  [
    'Torrens University',
    'Australia',
    'Masters',
    'Business / IT / Health',
    'Yes',
    58,
    5,
    6.0,
    54,
    'No',
    3,
    'AUD 32000',
    'AUD 12000',
    'Tier 2 (14%)',
    'Sep 2026 / Feb 2027',
    'High financial scrutiny for Level 2/3 regions; GS strict',
  ],
];

export function buildPartnerTemplateWorkbook(): Buffer {
  const wb = XLSX.utils.book_new();
  const wsData = [TEMPLATE_HEADERS, ...SAMPLE_ROWS];
  const ws = XLSX.utils.aoa_to_sheet(wsData);

  ws['!cols'] = [
    { wch: 28 },
    { wch: 12 },
    { wch: 13 },
    { wch: 22 },
    { wch: 24 },
    { wch: 9 },
    { wch: 13 },
    { wch: 11 },
    { wch: 10 },
    { wch: 22 },
    { wch: 18 },
    { wch: 18 },
    { wch: 15 },
    { wch: 16 },
    { wch: 20 },
    { wch: 42 },
  ];

  XLSX.utils.book_append_sheet(wb, ws, 'Partner Universities');
  return XLSX.write(wb, { type: 'buffer', bookType: 'xlsx' }) as Buffer;
}

function normalizeHeader(h: string): string {
  return h.toLowerCase().replace(/[^a-z0-9]/g, '');
}

function pickField(row: Record<string, unknown>, candidates: string[]): string {
  const entries = Object.entries(row);
  for (const cand of candidates) {
    const target = normalizeHeader(cand);
    for (const [key, val] of entries) {
      if (normalizeHeader(key) === target && val !== undefined && val !== null) {
        return String(val).trim();
      }
    }
  }
  return '';
}

function parseNumber(raw: string, fallback: number): number {
  const match = raw.match(/-?\d+(\.\d+)?/);
  if (!match) return fallback;
  const num = Number(match[0]);
  return Number.isFinite(num) ? num : fallback;
}

export function parsePartnerUniversitiesBuffer(buffer: Buffer): {
  universities: ParsedPartnerUniversity[];
  skippedRows: number;
} {
  const wb = XLSX.read(buffer, { type: 'buffer' });
  const firstSheetName = wb.SheetNames[0];
  if (!firstSheetName) {
    throw new Error('Uploaded file contains no worksheets.');
  }

  const sheet = wb.Sheets[firstSheetName];
  const rows = XLSX.utils.sheet_to_json<Record<string, unknown>>(sheet, { defval: '' });

  const universities: ParsedPartnerUniversity[] = [];
  let skippedRows = 0;

  for (const row of rows) {
    const university_name = pickField(row, ['University Name', 'University', 'Institution', 'Name']);
    const country = pickField(row, ['Country', 'Destination', 'Target Country']);

    if (!university_name || !country) {
      skippedRows += 1;
      continue;
    }

    const course_level =
      pickField(row, ['Course Level', 'Level', 'Program Level', 'Degree']) || 'Masters';
    const key_streams =
      pickField(row, ['Key Streams', 'Streams', 'Courses', 'Programs']) || 'All Streams';
    const non_relevant_bg_ok =
      pickField(row, [
        'Non-Relevant Background OK',
        'Non Relevant Background OK',
        'Non-Relevant OK',
        'Stream Switch OK',
      ]) || 'Conditional';
    const minPctRaw = pickField(row, ['Min %', 'Min Percentage', 'Minimum Percentage', 'MinPct']);
    const maxBacklogsRaw = pickField(row, ['Max Backlogs', 'Backlogs', 'Max Backlog']);

    // Support both separate numeric columns (Min IELTS / Min PTE) and legacy combined "Min IELTS/PTE"
    const minIeltsRaw = pickField(row, ['Min IELTS', 'IELTS']);
    const minPteRaw = pickField(row, ['Min PTE', 'PTE']);
    const legacyEnglishRaw = pickField(row, [
      'Min IELTS/PTE',
      'Min English',
      'English Score',
      'IELTS/PTE',
    ]);

    let min_ielts = 6.0;
    let min_pte = 59;
    if (minIeltsRaw || minPteRaw) {
      min_ielts = Math.max(4.5, Math.min(9.0, parseNumber(minIeltsRaw, 6.0)));
      min_pte = Math.max(30, Math.min(90, Math.round(parseNumber(minPteRaw, 59))));
    } else if (legacyEnglishRaw) {
      const parts = legacyEnglishRaw.split('/');
      min_ielts = Math.max(4.5, Math.min(9.0, parseNumber(parts[0] || '', 6.0)));
      min_pte = Math.max(30, Math.min(90, Math.round(parseNumber(parts[1] || '', 59))));
    }

    const moi_accepted =
      pickField(row, ['MOI Accepted', 'MOI', 'MOI Waiver']) || 'No';
    const maxGapRaw = pickField(row, [
      'Max Study Gap (Yrs)',
      'Max Study Gap',
      'Study Gap',
      'Max Gap',
      'Gap Years',
    ]);
    const annual_tuition_fee = pickField(row, [
      'Annual Tuition Fee',
      'Tuition Fee',
      'Annual Tuition',
      'Tuition',
    ]);
    const initial_deposit = pickField(row, ['Initial Deposit', 'Deposit', 'CAS Deposit']);
    const commission_tier =
      pickField(row, ['Commission Tier', 'Commission', 'Tier']) || 'Standard';
    const intake =
      pickField(row, ['Upcoming Intakes', 'Intake', 'Intakes', 'Next Intake']) || 'Upcoming';
    const special_notes = pickField(row, [
      'Special Conditions / Notes',
      'Notes / Restrictions',
      'Special Conditions',
      'Restrictions',
      'Notes',
    ]);

    universities.push({
      university_name,
      country,
      course_level,
      key_streams,
      non_relevant_bg_ok,
      min_percentage: Math.max(0, Math.min(100, parseNumber(minPctRaw, 55))),
      max_backlogs: Math.max(0, Math.round(parseNumber(maxBacklogsRaw, 6))),
      min_ielts,
      min_pte,
      moi_accepted,
      min_english_score: `${min_ielts} / ${min_pte}`,
      max_study_gap: Math.max(0, Math.round(parseNumber(maxGapRaw, 5))),
      annual_tuition_fee,
      initial_deposit,
      commission_tier,
      intake,
      special_notes,
    });
  }

  return { universities, skippedRows };
}
