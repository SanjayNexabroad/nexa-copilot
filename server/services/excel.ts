import * as XLSX from 'xlsx';

export interface ParsedPartnerUniversity {
  university_name: string;
  country: string;
  course_level: string;
  min_percentage: number;
  max_backlogs: number;
  min_english_score: string;
  max_study_gap: number;
  commission_tier: string;
  intake: string;
}

const TEMPLATE_HEADERS = [
  'University Name',
  'Country',
  'Course Level',
  'Min %',
  'Max Backlogs',
  'Min IELTS/PTE',
  'Max Study Gap',
  'Commission Tier',
  'Intake',
];

const SAMPLE_ROWS = [
  ['University of Hertfordshire', 'UK', 'Masters', 55, 6, '6.0 / 59', 5, 'Tier 1 (18%)', 'Sep 2026 / Jan 2027'],
  ['Coventry University', 'UK', 'Bachelors', 60, 4, '6.0 / 59', 3, 'Tier 1 (16%)', 'Sep 2026'],
  ['University Canada West', 'Canada', 'Masters', 60, 4, '6.5 / 60', 4, 'Tier 1 (15%)', 'Oct 2026 / Jan 2027'],
  ['Torrens University', 'Australia', 'Masters', 58, 5, '6.0 / 54', 3, 'Tier 2 (14%)', 'Sep 2026 / Feb 2027'],
];

export function buildPartnerTemplateWorkbook(): Buffer {
  const wb = XLSX.utils.book_new();
  const wsData = [TEMPLATE_HEADERS, ...SAMPLE_ROWS];
  const ws = XLSX.utils.aoa_to_sheet(wsData);

  ws['!cols'] = [
    { wch: 30 },
    { wch: 14 },
    { wch: 14 },
    { wch: 10 },
    { wch: 14 },
    { wch: 16 },
    { wch: 15 },
    { wch: 18 },
    { wch: 22 },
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
    const minPctRaw = pickField(row, ['Min %', 'Min Percentage', 'Minimum Percentage', 'MinPct']);
    const maxBacklogsRaw = pickField(row, ['Max Backlogs', 'Backlogs', 'Max Backlog']);
    const minEnglish =
      pickField(row, ['Min IELTS/PTE', 'Min IELTS', 'Min English', 'English Score', 'IELTS/PTE']) ||
      '6.0';
    const maxGapRaw = pickField(row, ['Max Study Gap', 'Study Gap', 'Max Gap', 'Gap Years']);
    const commission_tier =
      pickField(row, ['Commission Tier', 'Commission', 'Tier']) || 'Standard';
    const intake = pickField(row, ['Intake', 'Intakes', 'Next Intake']) || 'Upcoming';

    universities.push({
      university_name,
      country,
      course_level,
      min_percentage: Math.max(0, Math.min(100, parseNumber(minPctRaw, 55))),
      max_backlogs: Math.max(0, Math.round(parseNumber(maxBacklogsRaw, 6))),
      min_english_score: minEnglish,
      max_study_gap: Math.max(0, Math.round(parseNumber(maxGapRaw, 5))),
      commission_tier,
      intake,
    });
  }

  return { universities, skippedRows };
}
