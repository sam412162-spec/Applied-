// Builds links out to real job search engines and South African job boards.
// None of these are aggregated or scraped: each button opens that site's own
// results page with the query, location and filters pre-filled where that
// site's URL format supports it. There is no API for any of them that a
// small app can use for free, so this is a "search elsewhere" panel, not a
// results list we control.

export type ExternalFilter = 'remote' | 'permanent' | 'shortTerm' | 'partTime' | 'contract';

export const FILTER_LABELS: Record<ExternalFilter, string> = {
  remote: 'Remote',
  permanent: 'Permanent',
  shortTerm: 'Short term',
  partTime: 'Part time',
  contract: 'Contract',
};

const FILTER_KEYWORDS: Record<ExternalFilter, string> = {
  remote: 'remote',
  permanent: 'permanent',
  shortTerm: 'temporary',
  partTime: 'part time',
  contract: 'contract',
};

// LinkedIn's own job-type filter codes (f_JT) and remote-work code (f_WT=2).
const LINKEDIN_JOB_TYPE: Partial<Record<ExternalFilter, string>> = {
  permanent: 'F',
  shortTerm: 'T',
  partTime: 'P',
  contract: 'C',
};

export interface ExternalSearchInput {
  query: string;
  location: string;
  filters: ExternalFilter[];
}

export interface ExternalSearchSite {
  key: string;
  name: string;
  icon: string;
  buildUrl: (input: ExternalSearchInput) => string;
}

function keywordQuery({ query, filters }: ExternalSearchInput): string {
  const words = [query.trim(), ...filters.map(f => FILTER_KEYWORDS[f])].filter(Boolean);
  return words.join(' ');
}

export const EXTERNAL_SITES: ExternalSearchSite[] = [
  {
    key: 'linkedin',
    name: 'LinkedIn',
    icon: 'logo-linkedin',
    buildUrl: ({ query, location, filters }) => {
      const params = new URLSearchParams();
      if (query.trim()) params.set('keywords', query.trim());
      if (location.trim()) params.set('location', location.trim());
      const jobTypes = filters.map(f => LINKEDIN_JOB_TYPE[f]).filter((v): v is string => !!v);
      if (jobTypes.length) params.set('f_JT', [...new Set(jobTypes)].join(','));
      if (filters.includes('remote')) params.set('f_WT', '2');
      return `https://www.linkedin.com/jobs/search/?${params.toString()}`;
    },
  },
  {
    key: 'indeed',
    name: 'Indeed (SA)',
    icon: 'briefcase-outline',
    buildUrl: (input) => {
      const params = new URLSearchParams({ q: keywordQuery(input) });
      if (input.location.trim()) params.set('l', input.location.trim());
      return `https://za.indeed.com/jobs?${params.toString()}`;
    },
  },
  {
    key: 'careers24',
    name: 'Careers24',
    icon: 'business-outline',
    buildUrl: (input) => {
      const params = new URLSearchParams({ q: keywordQuery(input) });
      if (input.location.trim()) params.set('where', input.location.trim());
      return `https://www.careers24.com/jobs/?${params.toString()}`;
    },
  },
  {
    key: 'pnet',
    name: 'Pnet',
    icon: 'search-outline',
    buildUrl: (input) => {
      const params = new URLSearchParams({ q: keywordQuery(input) });
      return `https://www.pnet.co.za/jobs/?${params.toString()}`;
    },
  },
  {
    key: 'jobmail',
    name: 'JobMail classifieds',
    icon: 'newspaper-outline',
    buildUrl: (input) => {
      // JobMail (part of the Junk Mail classifieds group) doesn't document a
      // keyword-search URL, so this searches its site via Google instead of
      // guessing one — it still lands on JobMail's own listings, including
      // the "looking for work" / "for hire" posts a structured board won't have.
      const q = [keywordQuery(input), input.location.trim(), 'site:jobmail.co.za'].filter(Boolean).join(' ');
      return `https://www.google.com/search?q=${encodeURIComponent(q)}`;
    },
  },
  {
    key: 'gov-vacancies',
    name: 'Government vacancies',
    icon: 'business-outline',
    buildUrl: (input) => {
      // The weekly DPSA Public Service Vacancy Circular (where things like SAPS
      // and other government posts appear) is a new PDF each week with no fixed
      // URL, so this finds whichever one is current instead of linking one that
      // goes stale in days.
      const q = [keywordQuery(input), 'site:gov.za "vacancy circular"'].filter(Boolean).join(' ');
      return `https://www.google.com/search?q=${encodeURIComponent(q)}`;
    },
  },
  {
    key: 'google',
    name: 'Google',
    icon: 'logo-google',
    buildUrl: (input) => {
      const q = [keywordQuery(input), 'jobs', input.location.trim()].filter(Boolean).join(' ');
      return `https://www.google.com/search?q=${encodeURIComponent(q)}`;
    },
  },
  {
    key: 'google-maps',
    name: 'Find on Google Maps',
    icon: 'map-outline',
    buildUrl: (input) => {
      const q = [input.query.trim(), input.location.trim() || 'South Africa'].filter(Boolean).join(' ');
      return `https://www.google.com/maps/search/${encodeURIComponent(q)}`;
    },
  },
];
