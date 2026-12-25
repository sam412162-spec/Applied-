import type { Job } from '../data/jobs';

// Finds known skills in free text (a CV or a job ad) and scores how well a CV
// covers a job's skills. Everything runs on the device.

/** Canonical name, then the spellings that count as it (lowercase). */
const SKILLS: [string, ...string[]][] = [
  // Software
  ['JavaScript', 'javascript', 'js', 'es6'],
  ['TypeScript', 'typescript', 'ts'],
  ['React', 'react', 'react.js', 'reactjs'],
  ['React Native', 'react native'],
  ['Vue', 'vue', 'vue.js', 'vuejs'],
  ['Angular', 'angular'],
  ['Next.js', 'next.js', 'nextjs'],
  ['Node.js', 'node.js', 'nodejs', 'node'],
  ['Python', 'python'],
  ['Django', 'django'],
  ['Flask', 'flask'],
  ['Java', 'java'],
  ['Spring', 'spring boot', 'spring'],
  ['Kotlin', 'kotlin'],
  ['Swift', 'swift'],
  ['C#', 'c#'],
  ['.NET', '.net', 'dotnet', 'asp.net'],
  ['C++', 'c++'],
  ['Go', 'golang'],
  ['Rust', 'rust'],
  ['PHP', 'php'],
  ['Laravel', 'laravel'],
  ['Ruby', 'ruby', 'ruby on rails', 'rails'],
  ['HTML', 'html', 'html5'],
  ['CSS', 'css', 'css3', 'sass', 'tailwind'],
  ['SQL', 'sql'],
  ['PostgreSQL', 'postgresql', 'postgres'],
  ['MySQL', 'mysql'],
  ['MongoDB', 'mongodb', 'mongo'],
  ['GraphQL', 'graphql'],
  ['REST APIs', 'rest api', 'rest apis', 'restful', 'rest'],
  ['AWS', 'aws', 'amazon web services'],
  ['Azure', 'azure'],
  ['Google Cloud', 'gcp', 'google cloud'],
  ['Docker', 'docker'],
  ['Kubernetes', 'kubernetes', 'k8s'],
  ['Terraform', 'terraform'],
  ['CI/CD', 'ci/cd', 'continuous integration', 'github actions'],
  ['Git', 'git', 'github', 'gitlab'],
  ['Linux', 'linux'],
  ['Supabase', 'supabase'],
  ['Firebase', 'firebase'],
  ['iOS', 'ios'],
  ['Android', 'android'],
  ['QA testing', 'qa', 'quality assurance', 'test automation', 'cypress', 'selenium', 'playwright'],
  ['Cybersecurity', 'cybersecurity', 'security engineering', 'penetration testing', 'infosec'],
  // Data and AI
  ['Machine learning', 'machine learning', 'ml'],
  ['AI', 'ai', 'artificial intelligence', 'llm', 'llms', 'generative ai'],
  ['Data analysis', 'data analysis', 'data analytics', 'data analyst'],
  ['Data engineering', 'data engineering', 'etl', 'data pipelines'],
  ['Power BI', 'power bi', 'powerbi'],
  ['Tableau', 'tableau'],
  ['Excel', 'excel', 'spreadsheets', 'google sheets'],
  ['Statistics', 'statistics', 'statistical'],
  // Design and product
  ['Figma', 'figma'],
  ['UX design', 'ux', 'user experience', 'ux design', 'user research'],
  ['UI design', 'ui design', 'ui/ux', 'visual design', 'interface design'],
  ['Adobe Creative Suite', 'photoshop', 'illustrator', 'indesign', 'adobe creative'],
  ['Product management', 'product management', 'product manager', 'roadmap'],
  ['Project management', 'project management', 'project manager', 'pmp', 'prince2'],
  ['Agile', 'agile', 'scrum', 'kanban'],
  ['Jira', 'jira'],
  // Business
  ['Sales', 'sales', 'business development', 'account executive', 'b2b sales', 'closing deals'],
  ['Customer support', 'customer support', 'customer service', 'help desk', 'helpdesk', 'technical support'],
  ['Customer success', 'customer success', 'account management', 'onboarding'],
  ['CRM', 'crm'],
  ['Salesforce', 'salesforce'],
  ['HubSpot', 'hubspot'],
  ['Zendesk', 'zendesk'],
  ['Marketing', 'marketing', 'digital marketing', 'growth marketing'],
  ['SEO', 'seo', 'search engine optimisation', 'search engine optimization'],
  ['Content writing', 'content writing', 'copywriting', 'copywriter', 'content creation', 'technical writing'],
  ['Social media', 'social media'],
  ['Google Ads', 'google ads', 'ppc', 'paid media', 'sem'],
  ['Accounting', 'accounting', 'bookkeeping', 'accounts payable', 'accounts receivable', 'ifrs'],
  ['Finance', 'finance', 'financial analysis', 'financial modelling', 'financial modeling', 'fp&a'],
  ['Recruiting', 'recruiting', 'recruitment', 'talent acquisition', 'sourcing'],
  ['HR', 'hr', 'human resources', 'people operations'],
  ['Operations', 'operations', 'business operations', 'supply chain', 'logistics'],
  ['Administration', 'administration', 'virtual assistant', 'executive assistant', 'admin'],
  ['Teaching', 'teaching', 'tutoring', 'teacher', 'curriculum'],
  ['Translation', 'translation', 'interpreter', 'interpreting', 'localization', 'localisation'],
  ['Healthcare', 'healthcare', 'nursing', 'clinical', 'medical'],
  ['Legal', 'legal', 'paralegal', 'compliance', 'contracts'],
  // Hospitality, cleaning and retail
  ['Waitering', 'waiter', 'waiters', 'waitress', 'waitressing', 'waitering', 'waitron', 'table service'],
  ['Barista', 'barista', 'latte art', 'espresso'],
  ['Bartending', 'bartender', 'barman', 'barlady', 'bar lady', 'bartending', 'mixology'],
  ['Housekeeping', 'housekeeping', 'housekeeper', 'room attendant', 'chambermaid'],
  ['Cleaning', 'cleaning', 'cleaner', 'janitorial'],
  ['Food and beverage', 'food and beverage', 'f&b'],
  ['Kitchen', 'kitchen', 'commis chef', 'line cook', 'food prep', 'kitchen prep'],
  ['Front of house', 'front of house', 'hostess', 'receptionist', 'front desk', 'reception'],
  ['Point of sale', 'point of sale', 'pos'],
  ['Cash handling', 'cash handling', 'cashier', 'cashing up'],
  ['Retail', 'retail', 'shop floor', 'merchandising'],
  ['Xero', 'xero'],
  ['Sage Pastel', 'pastel', 'sage pastel', 'sage one', 'sage accounting'],
  ['Payroll', 'payroll'],
  // Ways of working
  ['Communication', 'communication skills', 'excellent communication', 'written communication'],
  ['Leadership', 'leadership', 'team lead', 'people management', 'managed a team'],
];

const escapeRe = (s: string) => s.replace(/[.*+?^${}()|[\]\\/]/g, '\\$&');

// One regex per skill. Word edges: not next to a letter, digit, +, # or dot, so ".js" in
// "node.js" is not JavaScript, "c++" matches, and "rest" does not match "restaurant".
const MATCHERS = SKILLS.map(([name, ...aliases]) => ({
  name,
  re: new RegExp(`(^|[^a-z0-9+#.])(${aliases.map(escapeRe).join('|')})(?=$|[^a-z0-9+#]|\\.(?![a-z]))`, 'i'),
}));

/** Skills mentioned in the text, in the order of the skills list. */
export function findSkills(text: string): string[] {
  if (!text) return [];
  const t = text.toLowerCase();
  return MATCHERS.filter(m => m.re.test(t)).map(m => m.name);
}

export interface JobMatch {
  /** 0 to 100. */
  score: number;
  /** Job skills the CV has. */
  matched: string[];
  /** Job skills the CV doesn't mention (up to 5). */
  missing: string[];
}

/**
 * How well the CV's skills cover the job's. Returns null when the job ad names
 * none of the skills we know, since there is nothing to compare.
 */
export function matchJob(cvSkills: string[], job: Pick<Job, 'title' | 'tags' | 'description' | 'fullText'>): JobMatch | null {
  const jobSkills = findSkills([job.title, job.tags.join(', '), job.fullText || job.description].join('\n'));
  if (jobSkills.length === 0 || cvSkills.length === 0) return null;
  const have = new Set(cvSkills);
  const matched = jobSkills.filter(s => have.has(s));
  const missing = jobSkills.filter(s => !have.has(s));
  // Ads list many nice-to-haves; covering 10 of them counts as a full match.
  let score = matched.length / Math.min(jobSkills.length, 10);
  const titleSkills = findSkills(job.title);
  if (titleSkills.some(s => have.has(s))) score += 0.15;
  return {
    score: Math.round(Math.min(score, 1) * 100),
    matched,
    missing: missing.slice(0, 5),
  };
}

/** Suggested searches from a CV: its most specific skills first. */
export function suggestedSearches(cvSkills: string[], max = 6, cvText = ''): string[] {
  const generic = new Set(['Communication', 'Leadership', 'Agile', 'Git', 'Excel', 'Jira', 'CRM']);
  const roles = cvRoles(cvText);
  const skills = [...cvSkills.filter(s => !generic.has(s)), ...cvSkills.filter(s => generic.has(s))]
    .filter(s => !roles.some(r => r.toLowerCase() === s.toLowerCase()));
  return [...roles, ...skills].slice(0, max);
}

// Job titles we look for in a CV, so search can find more of the same work.
const ROLES = [
  'Accountant', 'Bookkeeper', 'Accounts Clerk', 'Payroll', 'Auditor', 'Cashier', 'Waiter', 'Waitress', 'Barista',
  'Chef', 'Cook', 'Kitchen', 'Bartender', 'Host', 'Hostess', 'Receptionist', 'Front of House', 'Housekeeping',
  'Cleaner', 'Driver', 'Delivery', 'Security', 'Sales', 'Retail', 'Store Manager', 'Supervisor', 'Merchandiser',
  'Call Centre', 'Customer Service', 'Administrator', 'Admin', 'Secretary', 'Personal Assistant', 'Data Capturer',
  'Marketing', 'Social Media', 'Graphic Designer', 'Developer', 'Software', 'Teacher', 'Tutor', 'Nurse', 'Caregiver',
  'Electrician', 'Plumber', 'Mechanic', 'Warehouse', 'Packer', 'Forklift', 'Personal Trainer', 'Gym', 'HR', 'Recruiter',
];
const roleRe = (r: string) => new RegExp(`(^|[^a-z])${r.toLowerCase().replace(/ /g, '\\s+')}s?(?=$|[^a-z])`, 'i');

/** The kinds of work a CV shows, most mentioned first, e.g. ["Waiter", "Barista"]. */
export function cvRoles(cvText: string, max = 4): string[] {
  if (!cvText) return [];
  const t = cvText.toLowerCase();
  return ROLES
    .map(r => ({ r, n: (t.match(new RegExp(roleRe(r).source, 'gi')) ?? []).length }))
    .filter(x => x.n > 0)
    .sort((a, b) => b.n - a.n)
    .slice(0, max)
    .map(x => x.r);
}

const GENERIC_TITLE_WORDS = new Set(['assistant', 'senior', 'junior', 'staff', 'remote', 'full', 'time', 'part', 'contract',
  'temporary', 'monthly', 'general', 'officer', 'specialist', 'associate', 'team', 'member', 'lead', 'head']);

/**
 * How well a job fits a CV, for ordering a list: its skill match plus a lift
 * when the job's title names work the CV already shows. Null when there is
 * nothing to compare.
 */
export function fitScore(cv: { skills: string[]; text?: string }, job: Pick<Job, 'title' | 'tags' | 'description' | 'fullText'>): number | null {
  const skill = matchJob(cv.skills, job)?.score ?? null;
  const text = (cv.text ?? '').toLowerCase();
  const words = job.title.toLowerCase().split(/[^a-z]+/).filter(w => w.length >= 4 && !GENERIC_TITLE_WORDS.has(w));
  const titleHit = !!text && words.some(w => new RegExp(`(^|[^a-z])${w}`, 'i').test(text));
  const roleHit = !!text && cvRoles(text, 8).some(r => roleRe(r).test(job.title));
  if (skill === null && !titleHit && !roleHit) return null;
  return (skill ?? 0) + (roleHit ? 40 : titleHit ? 25 : 0);
}
