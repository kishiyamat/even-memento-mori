import { LEISURE_KINDS, type LeisureKind } from './loved-ones';
import type { LovedOneProjection } from './projection';
import type { Language } from './settings';

export const leisureLabels: Record<Language, Record<LeisureKind, string>> = {
  ja: {
    movies: '映画',
    concerts: 'コンサート',
    outings: 'お出かけ',
    sports: 'スポーツ',
  },
  en: {
    movies: 'Movies',
    concerts: 'Concerts',
    outings: 'Outings',
    sports: 'Sports',
  },
};

export function activityEstimates(
  person: LovedOneProjection | undefined,
  language: Language,
): { label: string; count: number | null }[] {
  const estimates = [
    {
      label: language === 'ja' ? '旅行' : 'Trips',
      count: person?.trips ?? null,
    },
    {
      label: language === 'ja' ? '食事' : 'Meals',
      count: person?.meals ?? null,
    },
  ];
  for (const kind of LEISURE_KINDS) {
    const count = person?.leisure[kind];
    if (count !== undefined)
      estimates.push({ label: leisureLabels[language][kind], count });
  }
  return estimates;
}

export function formatProjectDuration(
  months: number,
  language: Language,
  compact = false,
): string {
  const wholeYears = months % 12 === 0;
  const value = wholeYears ? months / 12 : months;
  if (language === 'ja') return `${value}${wholeYears ? '年' : 'か月'}`;
  const unit = wholeYears ? 'year' : 'month';
  if (compact) return `${value} ${wholeYears ? 'yr' : 'mo'}`;
  return `${value} ${unit}${value === 1 ? '' : 's'}`;
}
