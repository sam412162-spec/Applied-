export type Platform = 'Indeed' | 'LinkedIn' | 'Google Jobs' | 'Glassdoor' | 'Twitter/X' | 'Reddit' | 'Website' | 'Public Board' | 'Jobicy' | 'Gumtree' | 'Careers24' | 'Facebook' | 'Instagram';
export type JobType = 'Full-time' | 'Part-time' | 'Contract' | 'Freelance' | 'Internship' | 'Remote' | 'Shifts' | 'Not stated';
export type ExperienceLevel = 'Entry' | 'Mid' | 'Senior' | 'Lead' | 'Executive';

export interface JobContact {
  /** Named contact person, only when the ad names one. */
  person?: string;
  email?: string;
  /** Phone number as written in the ad. */
  phone?: string;
  /** Employer or recruiter website named in the ad. */
  website?: string;
  /** How the ad says to apply, in a sentence. */
  howToApply?: string;
}

export interface Job {
  id: string;
  platform: Platform;
  title: string;
  company: string;
  location: string;
  remote: boolean;
  jobType: JobType;
  experienceLevel: ExperienceLevel;
  salary?: string;
  description: string;
  requirements: string[];
  tags: string[];
  url: string;
  postedAt: string;
  logo: string;
  /** Company logo image, when the source provides one. */
  logoUrl?: string;
  /** Where a live listing came from, credited on the card. */
  source?: { name: string; url: string };
  /** Plain text of the full description, used for CV matching. */
  fullText?: string;
  /** How to reach the employer, copied from the ad itself. Only what the ad publishes. */
  contact?: JobContact;
  /** Date the ad went up (YYYY-MM-DD). */
  postedOn?: string;
  /** Closing date shown on the ad (YYYY-MM-DD). */
  closesOn?: string;
  /** The ad's own reference number. */
  ref?: string;
  /** How to name the employer in a cover letter, when `company` reads oddly there. */
  employer?: string;
  /** Anything odd about the ad that the user should know before applying. */
  note?: string;
  saved?: boolean;
  applied?: boolean;
}

export const PLATFORM_COLORS: Record<Platform, string> = {
  'Indeed': '#2164f3',
  'LinkedIn': '#0077b5',
  'Google Jobs': '#4285f4',
  'Glassdoor': '#0caa41',
  'Twitter/X': '#000000',
  'Reddit': '#ff4500',
  'Website': '#7c3aed',
  'Public Board': '#f59e0b',
  'Jobicy': '#0B6B57',
  'Gumtree': '#3C8A2E',
  'Careers24': '#E4002B',
  'Facebook': '#1877F2',
  'Instagram': '#C13584',
};

export const PLATFORM_ICONS: Record<Platform, string> = {
  'Indeed': 'briefcase',
  'LinkedIn': 'logo-linkedin',
  'Google Jobs': 'search',
  'Glassdoor': 'star',
  'Twitter/X': 'logo-twitter',
  'Reddit': 'logo-reddit',
  'Website': 'globe-outline',
  'Public Board': 'clipboard-outline',
  'Jobicy': 'globe-outline',
  'Gumtree': 'pricetags-outline',
  'Careers24': 'briefcase-outline',
  'Facebook': 'logo-facebook',
  'Instagram': 'logo-instagram',
};

export const JOB_TYPE_COLORS: Record<JobType, string> = {
  'Full-time': '#059669',
  'Part-time': '#0284c7',
  'Contract': '#7c3aed',
  'Freelance': '#f59e0b',
  'Internship': '#db2777',
  'Remote': '#16a34a',
  'Shifts': '#0891b2',
  'Not stated': '#667085',
};

export const ALL_PLATFORMS: Platform[] = [
  'Indeed', 'LinkedIn', 'Google Jobs', 'Glassdoor', 'Twitter/X', 'Reddit', 'Website', 'Public Board'
];

export const ALL_JOB_TYPES: JobType[] = [
  'Full-time', 'Part-time', 'Contract', 'Shifts', 'Freelance', 'Internship', 'Remote'
];

/**
 * Real Cape Town job ads, checked by hand on 17 December 2026.
 *
 * Every `url` is the ad's own page, so tapping it opens the exact post, not a
 * site's home page. `contact` holds only what the ad itself publishes: if an ad
 * shows no email or phone in its text, none is listed here. Ads close and get
 * taken down, so this list goes stale; it is a stand-in until a live feed
 * (see PROGRESS.md) replaces it.
 */
export const LISTINGS_CHECKED_ON = '2026-12-17';

export const CAPE_TOWN_JOBS: Job[] = [
  {
    id: 'gt-jp-housekeeping-houtbay',
    platform: 'Gumtree',
    title: 'Housekeeping Attendant / Cleaner',
    employer: 'Job Placements',
    company: 'Job Placements, for a luxury hotel',
    location: 'Hout Bay, Cape Town',
    remote: false,
    jobType: 'Full-time',
    experienceLevel: 'Entry',
    description: 'Room servicing, bed-making, linen and bathrooms at a luxury hotel. Live-out: you need your own place in or near Hout Bay and must work shifts, weekends and public holidays.',
    requirements: ['Hotel, lodge or guesthouse housekeeping experience', 'Grade 10 or 12 an advantage', 'Live in or near Hout Bay'],
    tags: ['Housekeeping', 'Cleaning', 'Hotel'],
    url: 'https://www.gumtree.co.za/jobs/cape-town/housekeeping-attendant-or-cleaner-live-out-lr26sbw9dts40dq49rg',
    postedAt: '',
    postedOn: '2026-12-17',
    logo: '🛏️',
    contact: { howToApply: 'Apply through the ad. It gives no phone or email in its text.' },
  },
  {
    id: 'gt-jp-hotel-waiter',
    platform: 'Gumtree',
    title: 'Hotel Waiter / Waitress',
    employer: 'Hospitality Hire',
    company: 'Job Placements, for Hospitality Hire',
    location: 'Cape Town',
    remote: false,
    jobType: 'Full-time',
    experienceLevel: 'Mid',
    description: 'Table service in a busy 4-star hotel: menus, wine pairing, point-of-sale orders and bills. Needs 2+ years in an upmarket restaurant or hotel, matric, SA citizenship and transport for late shifts.',
    requirements: ['2+ years upmarket waitering', 'Matric', 'SA citizen', 'POS experience', 'Own transport'],
    tags: ['Waiter', 'Hotel', 'Hospitality'],
    url: 'https://www.gumtree.co.za/jobs/cape-town/hotel-waiter-or-waitress-4-star-hotel-lr26gs795sphrrfmbgz',
    postedAt: '',
    postedOn: '2026-12-15',
    logo: '🍽️',
    contact: { howToApply: 'Apply online through the ad with an up-to-date CV. No phone or email in the ad text.' },
  },
  {
    id: 'gt-newnational-conference-waiter',
    platform: 'Gumtree',
    title: 'Conference Venue Waiter',
    employer: 'The New National',
    company: 'Y&V SA (The New National)',
    location: 'Bellville / Parow, Cape Town',
    remote: false,
    jobType: 'Shifts',
    experienceLevel: 'Entry',
    description: 'Waiter for a conference venue in the Bellville and Parow area. Shift work, English or Afrikaans preferred, and police clearance is required.',
    requirements: ['Waitering experience', 'Shift work', 'English or Afrikaans', 'Police clearance'],
    tags: ['Waiter', 'Conference', 'Shifts'],
    url: 'https://www.gumtree.co.za/jobs/goodwood/waiter-for-conference-venue-wanted-ls26wrrjb59cn5smnw6',
    postedAt: '',
    postedOn: '2026-12-14',
    logo: '🍽️',
    contact: {
      person: 'HR Manager',
      email: 'hr@thenewnational.co.za',
      howToApply: 'Email a CV of 2 to 3 pages to the HR manager.',
    },
  },
  {
    id: 'gt-royal-cleaning-bantry-bay',
    platform: 'Gumtree',
    title: 'Cleaner',
    company: 'Royal Cleaning',
    location: 'Bantry Bay, Cape Town',
    remote: false,
    jobType: 'Full-time',
    experienceLevel: 'Entry',
    description: 'Experienced cleaner who can work without supervision.',
    requirements: ['Cleaning experience', 'Works without supervision'],
    tags: ['Cleaning', 'Full-time'],
    url: 'https://www.gumtree.co.za/jobs/bantry-bay/were-looking-for-a-cleaner-ls26dl3pdpps1ttns0d',
    postedAt: '',
    postedOn: '2026-12-14',
    closesOn: '2027-01-31',
    logo: '🧹',
    contact: { phone: '0752958162', howToApply: 'The ad gives this number to contact.' },
  },
  {
    id: 'c24-status-accounts-clerk-durbanville',
    platform: 'Careers24',
    title: 'Accounts Clerk',
    employer: 'Status Staffing',
    company: 'Status Staffing (client not named)',
    location: 'Durbanville, Cape Town',
    remote: false,
    jobType: 'Full-time',
    experienceLevel: 'Mid',
    salary: 'R15 000 – R25 000 / month',
    description: '3 to 5 years as an accounts clerk in a fast, high-volume team. Xero and strong Excel are essential; Meat Matrix experience is a plus.',
    requirements: ['Matric', '3–5 years accounts clerk', 'Xero', 'Excel'],
    tags: ['Accounting', 'Xero', 'Excel'],
    url: 'https://www.careers24.com/jobs/adverts/2403323-accounts-clerk-durbanville/',
    postedAt: '',
    postedOn: '2026-12-15',
    closesOn: '2027-01-14',
    ref: 'PC002129/AC',
    logo: '📊',
    contact: {
      website: 'https://www.statusstaffing.com',
      howToApply: 'Apply on Careers24 or on Status Staffing\'s website. No phone or email in the ad.',
    },
  },
  {
    id: 'c24-status-retail-supervisor',
    platform: 'Careers24',
    title: 'Retail Supervisor',
    employer: 'Status Staffing',
    company: 'Status Staffing (client not named)',
    location: 'Cape Town',
    remote: false,
    jobType: 'Full-time',
    experienceLevel: 'Mid',
    salary: 'Market related',
    description: '3+ years supervising on a leather retail shop floor, with a good grasp of retail sales systems. Matric essential; licence and own car preferred.',
    requirements: ['Matric', '3+ years leather retail supervision', 'Driver\'s licence preferred'],
    tags: ['Retail', 'Sales', 'Supervisor'],
    url: 'https://www.careers24.com/jobs/adverts/2376721-retail-supervisor-cape-town/',
    postedAt: '',
    postedOn: '2026-12-15',
    closesOn: '2027-01-14',
    ref: 'PC002134/MB',
    logo: '🛍️',
    contact: {
      website: 'https://www.statusstaffing.com',
      howToApply: 'Apply on Careers24 or on Status Staffing\'s website. No phone or email in the ad.',
    },
  },
  {
    id: 'c24-buildingco-ap-manager',
    platform: 'Careers24',
    title: 'Accounts Payable Manager',
    company: 'The Building Company',
    location: 'Cape Town',
    remote: false,
    jobType: 'Full-time',
    experienceLevel: 'Senior',
    salary: 'Market related',
    description: '5 to 10 years in accounts payable, 3 of them managing a team, ideally in shared services. Degree in accounting or finance and strong Excel.',
    requirements: ['Accounting or finance degree', '5–10 years AP', '3 years managing', 'Excel'],
    tags: ['Accounting', 'Management', 'Finance'],
    url: 'https://www.careers24.com/jobs/adverts/2403816-accounts-payable-manger-cape-town/',
    postedAt: '',
    postedOn: '2026-12-11',
    closesOn: '2027-02-09',
    ref: '215062',
    logo: '📊',
    contact: { howToApply: 'Apply through the Careers24 ad. No phone or email in the ad.' },
  },
  {
    id: 'c24-wcp-bookkeeper',
    platform: 'Careers24',
    title: 'Bookkeeper / Accounts Clerk',
    employer: 'West Coast Personnel',
    company: 'West Coast Personnel (client not named)',
    location: 'Cape Town',
    remote: false,
    jobType: 'Full-time',
    experienceLevel: 'Mid',
    salary: 'R20 000 – R24 000 / month',
    description: '3+ years of bookkeeping including cashbook capturing. Needs matric, a diploma or certificate in accounting or bookkeeping, and strong Excel and Outlook.',
    requirements: ['Matric', 'Accounting diploma or certificate', '3+ years bookkeeping', 'Excel'],
    tags: ['Bookkeeping', 'Accounting', 'Excel'],
    url: 'https://www.careers24.com/jobs/adverts/2400952-bookkeeper-accounts-clerk-cape-town/',
    postedAt: '',
    postedOn: '2026-12-10',
    closesOn: '2026-12-23',
    ref: 'CPT001490/JA',
    logo: '📒',
    contact: { howToApply: 'Apply through the Careers24 ad. No phone or email in the ad.' },
  },
  {
    id: 'gt-darios-barista-houtbay',
    platform: 'Gumtree',
    title: 'Barista',
    company: 'Dario\'s Cafe',
    location: 'Hout Bay, Cape Town',
    remote: false,
    jobType: 'Full-time',
    experienceLevel: 'Mid',
    description: 'Busy Italian coffee shop. 2+ years as a barista, good latte art and grinder calibration, and transport for early shifts. Immediate start preferred; pay based on experience.',
    requirements: ['2+ years barista', 'Latte art', 'Early shifts', 'Own transport'],
    tags: ['Barista', 'Coffee', 'Hospitality'],
    url: 'https://www.gumtree.co.za/jobs/cape-town/barista-job-ls26m69h0jwdrzvsq8p',
    postedAt: '',
    postedOn: '2026-12-07',
    logo: '☕',
    contact: { howToApply: 'Send your CV, references and photos of your latte art by private message on the Gumtree ad.' },
  },
  {
    id: 'gt-ctlodge-assistant-restaurant-manager',
    platform: 'Gumtree',
    title: 'Assistant Restaurant Manager',
    employer: 'Cape Town Lodge Hotel',
    company: 'Cape Town Lodge Hotel (The Famous Butchers Grill)',
    location: 'Cape Town CBD',
    remote: false,
    jobType: 'Full-time',
    experienceLevel: 'Mid',
    description: 'Run the floor at the hotel\'s steakhouse: staff and food control, reservations, stock takes and shift reports. Needs restaurant management experience, Excel and Word, English and Afrikaans, and own transport.',
    requirements: ['Restaurant management experience', 'Matric', 'Excel and Word', 'English and Afrikaans', 'Own transport'],
    tags: ['Restaurant', 'Management', 'Front of house'],
    url: 'https://www.gumtree.co.za/jobs/cape-town/assistant-restaurant-manager-ls26cj3kdy6vvcl3m35',
    postedAt: '',
    postedOn: '2026-12-05',
    logo: '🥩',
    contact: {
      person: 'Cindi Onia',
      email: 'gm@capetownlodge.co.za',
      howToApply: 'Email your CV, contactable references and ID. Quote "ASSISTANT RESTAURANT MANAGER".',
    },
  },
  {
    id: 'gt-nowbl-waiter-barista',
    platform: 'Gumtree',
    title: 'Waiter / Barista',
    company: 'Nowbl Cafe',
    location: 'Newlands, Cape Town',
    remote: false,
    jobType: 'Not stated',
    experienceLevel: 'Entry',
    description: 'Barista and waiter making coffee, smoothies and milkshakes. Latte art is a must, plus friendly, efficient order-taking.',
    requirements: ['Latte art', 'Customer service', 'Team player'],
    tags: ['Barista', 'Waiter', 'Cafe'],
    url: 'https://www.gumtree.co.za/jobs/newlands/waiter-barista-ls261v82k4xy4rlf8d9',
    postedAt: '',
    postedOn: '2026-12-05',
    logo: '☕',
    contact: { howToApply: 'Reply through the Gumtree ad. No phone or email in the ad text.' },
  },
  {
    id: 'gt-durbanville-coffee-allrounder',
    platform: 'Gumtree',
    title: 'Coffee Shop All-Rounder',
    employer: 'your coffee shop',
    company: 'Coffee shop in Durbanville (name not given)',
    location: 'Durbanville, Cape Town',
    remote: false,
    jobType: 'Full-time',
    experienceLevel: 'Entry',
    salary: 'Market related',
    description: 'Espresso coffees, serving and kitchen prep. Paid barista experience needed and one shift opens at 5:30 am. You must live within about an hour of Durbanville.',
    requirements: ['Paid barista experience', '5:30 am opening shift', 'Live near Durbanville'],
    tags: ['Barista', 'Kitchen', 'Cafe'],
    url: 'https://www.gumtree.co.za/jobs/durbanville/coffee-shop-all-rounder-barista-and-kitchen-durbanville-ls26dc256h7yfp69480',
    postedAt: '',
    postedOn: '2026-12-02',
    logo: '☕',
    contact: { howToApply: 'Reply to the ad with your CV. No phone or email in the ad text.' },
  },
  {
    id: 'gt-lkz-commercial-cleaner',
    platform: 'Gumtree',
    title: 'Commercial Cleaner',
    employer: 'your store',
    company: '24-hour petrol station shop',
    location: 'Somerset West',
    remote: false,
    jobType: 'Shifts',
    experienceLevel: 'Entry',
    description: 'Cleaner for a 24-hour shop at a petrol station. Weekends and public holidays included, own transport, English and Afrikaans. Helderberg locals and people with references preferred.',
    requirements: ['Own transport', 'English and Afrikaans', 'Weekends and public holidays'],
    tags: ['Cleaning', 'Retail', 'Shifts'],
    url: 'https://www.gumtree.co.za/jobs/somerset-west/commercial-cleaner-wanted-ls26zftp6b7fy885f5l',
    postedAt: '',
    postedOn: '2026-11-27',
    logo: '🧹',
    contact: { howToApply: 'Reply through the Gumtree ad. No phone or email in the ad text.' },
  },
  {
    id: 'gt-tomo-waiter',
    platform: 'Gumtree',
    title: 'Waiter / Waitress',
    company: 'Tomo Japanese Restaurant',
    location: 'Cape Town CBD',
    remote: false,
    jobType: 'Full-time',
    experienceLevel: 'Entry',
    description: 'At least 1 year of restaurant experience, good English, and contactable references. Evenings, weekends and public holidays. Hourly rate plus tips and service charge.',
    requirements: ['1+ year restaurant experience', 'Good English', 'References'],
    tags: ['Waiter', 'Restaurant', 'Tips'],
    url: 'https://www.gumtree.co.za/jobs/cape-town-city-centre/experienced-waiter-or-waitress-wanted-ls26j71pjhrp552yjjg',
    postedAt: '',
    postedOn: '2026-11-26',
    logo: '🍣',
    contact: { howToApply: 'Use Show phone number, WhatsApp or Message on the Gumtree ad. The ad text gives no contact.' },
  },
  {
    id: 'gt-hf-athlone-cafe-staff',
    platform: 'Gumtree',
    title: 'Barista, Cleaner or Kitchen Staff',
    company: 'H&F',
    location: 'Athlone, Cape Town',
    remote: false,
    jobType: 'Contract',
    experienceLevel: 'Entry',
    description: 'Baristas, cleaners and kitchen staff who live within 10 minutes of Athlone.',
    requirements: ['Live within 10 minutes of Athlone'],
    tags: ['Barista', 'Cleaning', 'Kitchen'],
    url: 'https://www.gumtree.co.za/jobs/athlone/barista-cleaner-kitchen-staff-required-ls261md8ywh0yyj576p',
    postedAt: '',
    postedOn: '2026-11-24',
    logo: '🧑‍🍳',
    note: 'The ad shows a closing date earlier than its post date, so check it is still open.',
    contact: { phone: '072 2777 004', howToApply: 'Send your CV and a photo of yourself to this number.' },
  },
];

/**
 * Live category searches, not single verified ads.
 *
 * These cover trades and essential-service categories (electrician, nurse,
 * teacher, security, driving, short-stay/Airbnb-style property work) that
 * `CAPE_TOWN_JOBS` above doesn't yet have a hand-checked ad for, so testers
 * searching those terms weren't finding anything. Each `url` is a real,
 * working PNet or Gumtree search for that job type in the Cape Town area —
 * tapping it shows whatever is currently posted there, so it won't go stale
 * the way a single ad does, but it also means there's no one fixed employer,
 * contact or closing date to show. Replace with hand-checked ads (like the
 * list above) as they're found.
 */
export const MORE_JOB_SEARCHES: Job[] = [
  {
    id: 'search-electrician-cpt',
    platform: 'Public Board',
    title: 'Electrician',
    company: 'Various employers — live PNet search',
    location: 'Cape Town, SA',
    remote: false,
    jobType: 'Not stated',
    experienceLevel: 'Mid',
    description: 'Residential, commercial and maintenance electrician roles around Cape Town: trade test and wireman\'s licence are the most commonly asked-for requirements.',
    requirements: [],
    tags: ['Electrician', 'Trade', 'Artisan'],
    url: 'https://www.pnet.co.za/jobs/electrician/in-cape-town',
    postedAt: '',
    logo: '🔌',
    note: 'Opens a live PNet search for this job type, not one fixed ad — results change as new ones are posted.',
  },
  {
    id: 'search-nurse-cpt',
    platform: 'Public Board',
    title: 'Nurse (Registered / Enrolled)',
    company: 'Various employers — live PNet search',
    location: 'Cape Town, SA',
    remote: false,
    jobType: 'Not stated',
    experienceLevel: 'Mid',
    description: 'Hospital, frail-care and home-based nursing roles around Cape Town, including registered, enrolled and locum positions.',
    requirements: [],
    tags: ['Nursing', 'Healthcare'],
    url: 'https://www.pnet.co.za/results/nurse/in-cape-town',
    postedAt: '',
    logo: '🩺',
    note: 'Opens a live PNet search for this job type, not one fixed ad — results change as new ones are posted.',
  },
  {
    id: 'search-teacher-wc',
    platform: 'Public Board',
    title: 'Teacher',
    company: 'Various schools — live PNet search',
    location: 'Western Cape, SA',
    remote: false,
    jobType: 'Not stated',
    experienceLevel: 'Entry',
    description: 'Foundation, intermediate and senior phase teaching posts at public and private schools across the Western Cape.',
    requirements: [],
    tags: ['Teaching', 'Education'],
    url: 'https://www.pnet.co.za/jobs/teacher/in-western-cape',
    postedAt: '',
    logo: '🍎',
    note: 'Opens a live PNet search for this job type, not one fixed ad — results change as new ones are posted.',
  },
  {
    id: 'search-domestic-worker-cpt',
    platform: 'Public Board',
    title: 'Domestic Worker / Housekeeper',
    company: 'Various households — live PNet search',
    location: 'Claremont, Cape Town',
    remote: false,
    jobType: 'Not stated',
    experienceLevel: 'Entry',
    description: 'Live-in and live-out housekeeping, cleaning and household-assistant roles for private homes in the southern suburbs.',
    requirements: [],
    tags: ['Domestic Work', 'Housekeeping'],
    url: 'https://www.pnet.co.za/results/full-time/domestic-worker/in-claremont',
    postedAt: '',
    logo: '🧹',
    note: 'Opens a live PNet search for this job type, not one fixed ad — results change as new ones are posted.',
  },
  {
    id: 'search-shortstay-host-cpt',
    platform: 'Public Board',
    title: 'Short-Stay / Airbnb-Style Property Host',
    company: 'Various agencies — live PNet search',
    location: 'Cape Town, SA',
    remote: false,
    jobType: 'Not stated',
    experienceLevel: 'Mid',
    description: 'Guest liaison, turnover cleaning and portfolio-management roles for short-stay and Airbnb-style rental units. A recent example: a junior short-term rental manager in Mowbray needing 2+ years\' Airbnb or hospitality experience.',
    requirements: [],
    tags: ['Airbnb', 'Short-Stay', 'Property Management'],
    url: 'https://www.pnet.co.za/results/landlord/in-cape-town',
    postedAt: '',
    logo: '🏠',
    note: 'There\'s no dedicated "Airbnb host" search category on job boards, so this opens the closest live match (short-term rental / property roles). Try "Airbnb" or "short-term rental" in Search elsewhere for more.',
  },
  {
    id: 'search-security-officer-cpt',
    platform: 'Public Board',
    title: 'Security Officer',
    company: 'Various employers — live PNet search',
    location: 'Cape Town, SA',
    remote: false,
    jobType: 'Not stated',
    experienceLevel: 'Entry',
    description: 'PSIRA-registered security officer roles at retail, residential and corporate sites around Cape Town.',
    requirements: [],
    tags: ['Security', 'PSIRA'],
    url: 'https://www.pnet.co.za/results/security-officer/in-cape-town',
    postedAt: '',
    logo: '🛡️',
    note: 'Opens a live PNet search for this job type, not one fixed ad — results change as new ones are posted.',
  },
  {
    id: 'search-police-saps',
    platform: 'Public Board',
    title: 'Police (SAPS Trainee Intake)',
    company: 'South African Police Service — eRecruitment',
    location: 'Nationwide, SA',
    remote: false,
    jobType: 'Not stated',
    experienceLevel: 'Entry',
    description: 'SAPS trainee intakes (the police academy programme) and other SAPS posts are advertised and applied for through SAPS\'s own eRecruitment portal, not a job board. Applications are free — never pay anyone for a place.',
    requirements: ['No criminal record or pending case', 'Under the SAPS age limit for trainees', 'Matric for most posts'],
    tags: ['Police', 'SAPS', 'Government'],
    url: 'https://www.saps.gov.za/careers',
    postedAt: '',
    logo: '👮',
    note: 'Opens the official SAPS careers page. Trainee intakes only open periodically — this page says when the next one is.',
  },
  {
    id: 'search-driver-cpt',
    platform: 'Public Board',
    title: 'Driver / Delivery Driver',
    company: 'Various employers — live PNet search',
    location: 'Cape Town, SA',
    remote: false,
    jobType: 'Not stated',
    experienceLevel: 'Entry',
    description: 'Code 8, 10 and 14 driving roles, from last-mile delivery to truck and courier driving, around Cape Town.',
    requirements: [],
    tags: ['Driving', 'Logistics', 'Delivery'],
    url: 'https://www.pnet.co.za/jobs/driver/in-cape-town',
    postedAt: '',
    logo: '🚚',
    note: 'Opens a live PNet search for this job type, not one fixed ad — results change as new ones are posted.',
  },
];
