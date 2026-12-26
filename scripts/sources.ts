import type { CityInfo, LanguageCode, SourceInfo, StateInfo, StoryKind, TopicId } from '../src/types';

export const DEFAULT_CITY_ID = 'coimbatore';

export const STATES: StateInfo[] = [
  { id: 'tamil-nadu', name: 'Tamil Nadu', aliases: ['tamil nadu', 'tamilnadu'] },
  { id: 'kerala', name: 'Kerala', aliases: ['kerala'] },
  { id: 'karnataka', name: 'Karnataka', aliases: ['karnataka'] },
  { id: 'andhra-pradesh', name: 'Andhra Pradesh', aliases: ['andhra pradesh', 'andhra'] },
  { id: 'telangana', name: 'Telangana', aliases: ['telangana'] },
  { id: 'maharashtra', name: 'Maharashtra', aliases: ['maharashtra'] },
  { id: 'delhi', name: 'Delhi', aliases: ['delhi', 'nct of delhi', 'new delhi'] },
  { id: 'west-bengal', name: 'West Bengal', aliases: ['west bengal'] },
  { id: 'gujarat', name: 'Gujarat', aliases: ['gujarat'] },
  { id: 'rajasthan', name: 'Rajasthan', aliases: ['rajasthan'] },
  { id: 'uttar-pradesh', name: 'Uttar Pradesh', aliases: ['uttar pradesh'] },
];

const STATE_NAME = new Map(STATES.map((s) => [s.id, s.name]));

function city(
  id: string,
  name: string,
  stateId: string,
  aliases: string[],
  lat: number,
  lon: number,
  topCity: boolean,
): CityInfo {
  return { id, name, stateId, stateName: STATE_NAME.get(stateId) ?? stateId, aliases, lat, lon, topCity };
}

/**
 * Every entry is a supported city edition. `topCity` entries feed the national
 * Cities channel; Coimbatore is the default launch edition.
 */
export const CITIES: CityInfo[] = [
  city('coimbatore', 'Coimbatore', 'tamil-nadu', ['kovai', 'koyampuththoor'], 11.0168, 76.9558, false),
  city('chennai', 'Chennai', 'tamil-nadu', ['madras'], 13.0827, 80.2707, true),
  city('madurai', 'Madurai', 'tamil-nadu', ['madura'], 9.9252, 78.1198, false),
  city('tiruchirappalli', 'Tiruchirappalli', 'tamil-nadu', ['tiruchi', 'trichy', 'tiruchchirappalli'], 10.7905, 78.7047, false),
  city('salem', 'Salem', 'tamil-nadu', ['salem'], 11.6643, 78.146, false),
  city('bengaluru', 'Bengaluru', 'karnataka', ['bangalore', 'banglore'], 12.9716, 77.5946, true),
  city('mumbai', 'Mumbai', 'maharashtra', ['bombay', 'brihanmumbai', 'greater mumbai'], 19.076, 72.8777, true),
  city(
    'delhi',
    'Delhi',
    'delhi',
    ['new delhi', 'newdelhi', 'nct of delhi', 'central delhi', 'south delhi', 'north delhi', 'east delhi', 'west delhi', 'new delhi district'],
    28.6139,
    77.209,
    true,
  ),
  city('hyderabad', 'Hyderabad', 'telangana', ['secunderabad'], 17.385, 78.4867, true),
  city('kolkata', 'Kolkata', 'west-bengal', ['calcutta'], 22.5726, 88.3639, true),
  city('pune', 'Pune', 'maharashtra', ['poona'], 18.5204, 73.8567, true),
  city('ahmedabad', 'Ahmedabad', 'gujarat', ['amdavad'], 23.0225, 72.5714, true),
  city('jaipur', 'Jaipur', 'rajasthan', ['jaipur city'], 26.9124, 75.7873, true),
  city('lucknow', 'Lucknow', 'uttar-pradesh', ['lucknow city'], 26.8467, 80.9462, true),
  city('kochi', 'Kochi', 'kerala', ['cochin', 'ernakulam'], 9.9312, 76.2673, false),
  city('thiruvananthapuram', 'Thiruvananthapuram', 'kerala', ['trivandrum'], 8.5241, 76.9366, false),
  city('visakhapatnam', 'Visakhapatnam', 'andhra-pradesh', ['vizag', 'visakha', 'vishakhapatnam'], 17.6868, 83.2185, false),
];

export const SOURCES: SourceInfo[] = [
  {
    id: 'the-hindu',
    name: 'The Hindu',
    homepage: 'https://www.thehindu.com/',
    description: 'National daily with a dedicated Coimbatore bureau and district, state and national desks.',
    ownership: 'The Hindu Group (Kasturi & Sons)',
    sourceClass: 'national',
    color: '#b8893b',
  },
  {
    id: 'indian-express',
    name: 'The Indian Express',
    homepage: 'https://indianexpress.com/',
    description: 'National daily with strong politics, policy, world and explainer desks.',
    ownership: 'Indian Express Group',
    sourceClass: 'national',
    color: '#d94f34',
  },
  {
    id: 'times-of-india',
    name: 'The Times of India',
    homepage: 'https://timesofindia.indiatimes.com/',
    description: 'National daily whose city editions include Coimbatore, Chennai, Bengaluru and other metros.',
    ownership: 'Bennett, Coleman & Co. (Times Group)',
    sourceClass: 'national',
    color: '#b3261e',
  },
  {
    id: 'hindustan-times',
    name: 'Hindustan Times',
    homepage: 'https://www.hindustantimes.com/',
    description: 'National English daily covering India, world affairs, entertainment and cricket.',
    ownership: 'HT Media',
    sourceClass: 'national',
    color: '#2563a6',
  },
  {
    id: 'news18',
    name: 'News18',
    homepage: 'https://www.news18.com/',
    description: 'English news network with national, politics, world and entertainment desks.',
    ownership: 'Network18 Media & Investments (Reliance Industries)',
    sourceClass: 'national',
    color: '#c2185b',
  },
  {
    id: 'ndtv',
    name: 'NDTV',
    homepage: 'https://www.ndtv.com/',
    description: 'English news broadcaster and digital newsroom; NDTV Profit covers business.',
    ownership: 'NDTV Ltd (Adani Group)',
    sourceClass: 'national',
    color: '#a51d1d',
  },
  {
    id: 'the-federal',
    name: 'The Federal',
    homepage: 'https://thefederal.com/',
    description: 'Digital news publication covering Indian politics, policy, society and the south.',
    ownership: 'The Federal (independent)',
    sourceClass: 'national',
    color: '#4c5fb8',
  },
  {
    id: 'the-south-first',
    name: 'The South First',
    homepage: 'https://thesouthfirst.com/',
    description: 'Digital newsroom covering south India, politics, current affairs and culture.',
    ownership: 'The South First (independent)',
    sourceClass: 'regional',
    color: '#c95b16',
  },
  {
    id: 'bbc',
    name: 'BBC News',
    homepage: 'https://www.bbc.com/news',
    description: 'UK public broadcaster covering world affairs, India, business, sport and science.',
    ownership: 'British Broadcasting Corporation (public broadcaster)',
    sourceClass: 'public',
    color: '#9e1b1b',
  },
  {
    id: 'npr',
    name: 'NPR',
    homepage: 'https://www.npr.org/',
    description: 'US non-profit public broadcaster; world desk feed.',
    ownership: 'National Public Radio (non-profit)',
    sourceClass: 'public',
    color: '#2f7d4a',
  },
  {
    id: 'aljazeera',
    name: 'Al Jazeera',
    homepage: 'https://www.aljazeera.com/',
    description: 'Qatar-based international news network with a global breaking-news desk.',
    ownership: 'Al Jazeera Media Network',
    sourceClass: 'public',
    color: '#a67c0a',
  },
  {
    id: 'livemint',
    name: 'Mint',
    homepage: 'https://www.livemint.com/',
    description: 'Business and markets daily covering companies, policy and the economy.',
    ownership: 'HT Media',
    sourceClass: 'specialist',
    color: '#0d7a6b',
  },
  {
    id: 'business-standard',
    name: 'Business Standard',
    homepage: 'https://www.business-standard.com/',
    description: 'Business daily covering markets, the economy and public policy.',
    ownership: 'Business Standard',
    sourceClass: 'specialist',
    color: '#1f5fa8',
  },
  {
    id: 'economic-times',
    name: 'The Economic Times',
    homepage: 'https://economictimes.indiatimes.com/',
    description: 'Business daily covering markets, macroeconomy and companies.',
    ownership: 'Bennett, Coleman & Co. (Times Group)',
    sourceClass: 'specialist',
    color: '#a83264',
  },
  {
    id: 'sportstar',
    name: 'Sportstar',
    homepage: 'https://sportstar.thehindu.com/',
    description: 'Sports magazine and website from The Hindu Group.',
    ownership: 'The Hindu Group',
    sourceClass: 'specialist',
    color: '#087f73',
  },
  {
    id: 'espncricinfo',
    name: 'ESPNcricinfo',
    homepage: 'https://www.espncricinfo.com/',
    description: 'Cricket news, scores and analysis from ESPN.',
    ownership: 'ESPN',
    sourceClass: 'specialist',
    color: '#1a67c9',
  },
  {
    id: 'vikatan',
    name: 'Vikatan',
    homepage: 'https://www.vikatan.com/',
    description: 'Tamil current affairs and entertainment publisher; cinema feed translated to English.',
    ownership: 'Ananda Vikatan Group',
    sourceClass: 'regional',
    color: '#7134a8',
  },
  {
    id: 'abp-tamil',
    name: 'ABP Tamil',
    homepage: 'https://tamil.abplive.com/',
    description: 'Tamil digital newsroom with Coimbatore, Chennai, Madurai, Salem and Trichy district feeds.',
    ownership: 'ABP Network',
    sourceClass: 'regional',
    color: '#b3243b',
  },
  {
    id: 'samayam-tamil',
    name: 'Samayam Tamil',
    homepage: 'https://tamil.samayam.com/',
    description: 'Tamil edition of Samayam with a Coimbatore district feed; translated to English.',
    ownership: 'Times Internet',
    sourceClass: 'regional',
    color: '#c0501a',
  },
  {
    id: 'news18-tamil',
    name: 'News18 Tamil',
    homepage: 'https://tamil.news18.com/',
    description: 'Tamil newsroom with Coimbatore, Tamil Nadu and cinema feeds; translated to English.',
    ownership: 'Network18 Media & Investments (Reliance Industries)',
    sourceClass: 'regional',
    color: '#a31750',
  },
  {
    id: 'oneindia-tamil',
    name: 'Oneindia Tamil',
    homepage: 'https://tamil.oneindia.com/',
    description: 'Tamil entertainment feed; translated to English.',
    ownership: 'Oneindia',
    sourceClass: 'regional',
    color: '#9c2360',
  },
  {
    id: 'dt-next',
    name: 'DT Next',
    homepage: 'https://www.dtnext.in/',
    description: 'English daily from Tamil Nadu covering the state, civic issues and national news.',
    ownership: 'Daily Thanthi Group',
    sourceClass: 'regional',
    color: '#0b6b67',
  },
  {
    id: 'deccan-herald',
    name: 'Deccan Herald',
    homepage: 'https://www.deccanherald.com/',
    description: 'Karnataka-based English daily covering the state, India and the world.',
    ownership: 'The Printers (Mysore)',
    sourceClass: 'regional',
    color: '#2560a8',
  },
  {
    id: 'covai-mail',
    name: 'Covai Mail',
    homepage: 'https://covaimail.com/',
    description: 'Coimbatore-based local news portal covering the city and district.',
    ownership: 'Covai Mail',
    sourceClass: 'local',
    color: '#6d4b37',
  },
];

export type FeedGeo =
  | { scope: 'city'; cityId: string }
  | { scope: 'state'; stateId: string }
  | { scope: 'national' }
  | { scope: 'world' };

export interface FeedDef {
  id: string;
  sourceId: string;
  url: string;
  /** Short human label for the source-health list. */
  label: string;
  language: LanguageCode;
  geo: FeedGeo;
  /** Topics this feed is editorially dedicated to. Empty for general desks. */
  topics: TopicId[];
  kind: StoryKind;
  /** General desks feed their city/state/country channel as well as topic channels. */
  general: boolean;
  maxItems: number;
  maxAgeHours: number;
}

const cityGeo = (cityId: string): FeedGeo => ({ scope: 'city', cityId });
const stateGeo = (stateId: string): FeedGeo => ({ scope: 'state', stateId });
const NATIONAL: FeedGeo = { scope: 'national' };
const WORLD: FeedGeo = { scope: 'world' };

type FeedInput = Omit<FeedDef, 'topics' | 'kind' | 'general' | 'language'> &
  Partial<Pick<FeedDef, 'topics' | 'kind' | 'general' | 'language'>>;

function f(input: FeedInput): FeedDef {
  return {
    topics: [],
    kind: 'report',
    general: true,
    language: 'en',
    ...input,
  };
}

const hindu = 'the-hindu';
const ie = 'indian-express';
const toi = 'times-of-india';

const LOCAL_FEEDS: FeedDef[] = [
  f({ id: 'hindu-coimbatore', sourceId: hindu, url: 'https://www.thehindu.com/news/cities/Coimbatore/feeder/default.rss', label: 'Coimbatore bureau', geo: cityGeo('coimbatore'), maxItems: 36, maxAgeHours: 72 }),
  f({ id: 'toi-coimbatore', sourceId: toi, url: 'https://timesofindia.indiatimes.com/rssfeeds/7503091.cms', label: 'Coimbatore city', geo: cityGeo('coimbatore'), maxItems: 20, maxAgeHours: 72 }),
  f({ id: 'abp-ta-coimbatore', sourceId: 'abp-tamil', url: 'https://tamil.abplive.com/news/coimbatore/feed', label: 'Coimbatore', geo: cityGeo('coimbatore'), language: 'ta', maxItems: 10, maxAgeHours: 72 }),
  f({ id: 'samayam-coimbatore', sourceId: 'samayam-tamil', url: 'https://tamil.samayam.com/langapi/sitemap/gstandrssfeed/56624383.xml', label: 'Coimbatore district', geo: cityGeo('coimbatore'), language: 'ta', maxItems: 24, maxAgeHours: 72 }),
  f({ id: 'n18-ta-coimbatore', sourceId: 'news18-tamil', url: 'https://tamil.news18.com/commonfeeds/v1/tam/rss/coimbatore.xml', label: 'Coimbatore', geo: cityGeo('coimbatore'), language: 'ta', maxItems: 20, maxAgeHours: 96 }),
  f({ id: 'covaimail-coimbatore', sourceId: 'covai-mail', url: 'https://www.covaimail.com/feed/', label: 'Coimbatore local', geo: cityGeo('coimbatore'), maxItems: 10, maxAgeHours: 72 }),

  f({ id: 'hindu-chennai', sourceId: hindu, url: 'https://www.thehindu.com/news/cities/chennai/feeder/default.rss', label: 'Chennai bureau', geo: cityGeo('chennai'), maxItems: 32, maxAgeHours: 72 }),
  f({ id: 'toi-chennai', sourceId: toi, url: 'https://timesofindia.indiatimes.com/rssfeeds/2950623.cms', label: 'Chennai city', geo: cityGeo('chennai'), maxItems: 20, maxAgeHours: 72 }),
  f({ id: 'abp-ta-chennai', sourceId: 'abp-tamil', url: 'https://tamil.abplive.com/news/chennai/feed', label: 'Chennai', geo: cityGeo('chennai'), language: 'ta', maxItems: 10, maxAgeHours: 72 }),
  f({ id: 'ie-chennai', sourceId: ie, url: 'https://indianexpress.com/section/cities/chennai/feed/', label: 'Chennai', geo: cityGeo('chennai'), maxItems: 28, maxAgeHours: 72 }),

  f({ id: 'hindu-madurai', sourceId: hindu, url: 'https://www.thehindu.com/news/cities/Madurai/feeder/default.rss', label: 'Madurai bureau', geo: cityGeo('madurai'), maxItems: 30, maxAgeHours: 72 }),
  f({ id: 'abp-ta-madurai', sourceId: 'abp-tamil', url: 'https://tamil.abplive.com/news/madurai/feed', label: 'Madurai', geo: cityGeo('madurai'), language: 'ta', maxItems: 10, maxAgeHours: 72 }),

  f({ id: 'hindu-tiruchirappalli', sourceId: hindu, url: 'https://www.thehindu.com/news/cities/Tiruchirapalli/feeder/default.rss', label: 'Tiruchirapalli bureau', geo: cityGeo('tiruchirappalli'), maxItems: 30, maxAgeHours: 72 }),
  f({ id: 'abp-ta-tiruchirappalli', sourceId: 'abp-tamil', url: 'https://tamil.abplive.com/news/trichy/feed', label: 'Trichy', geo: cityGeo('tiruchirappalli'), language: 'ta', maxItems: 10, maxAgeHours: 72 }),

  f({ id: 'abp-ta-salem', sourceId: 'abp-tamil', url: 'https://tamil.abplive.com/news/salem/feed', label: 'Salem', geo: cityGeo('salem'), language: 'ta', maxItems: 10, maxAgeHours: 72 }),

  f({ id: 'toi-bengaluru', sourceId: toi, url: 'https://timesofindia.indiatimes.com/rssfeeds/-2128833038.cms', label: 'Bengaluru city', geo: cityGeo('bengaluru'), maxItems: 20, maxAgeHours: 72 }),

  f({ id: 'hindu-mumbai', sourceId: hindu, url: 'https://www.thehindu.com/news/cities/mumbai/feeder/default.rss', label: 'Mumbai bureau', geo: cityGeo('mumbai'), maxItems: 32, maxAgeHours: 72 }),
  f({ id: 'toi-mumbai', sourceId: toi, url: 'https://timesofindia.indiatimes.com/rssfeeds/-2128838597.cms', label: 'Mumbai city', geo: cityGeo('mumbai'), maxItems: 20, maxAgeHours: 72 }),

  f({ id: 'hindu-delhi', sourceId: hindu, url: 'https://www.thehindu.com/news/cities/Delhi/feeder/default.rss', label: 'Delhi bureau', geo: cityGeo('delhi'), maxItems: 32, maxAgeHours: 72 }),
  f({ id: 'toi-delhi', sourceId: toi, url: 'https://timesofindia.indiatimes.com/rssfeeds/-2128839596.cms', label: 'Delhi city', geo: cityGeo('delhi'), maxItems: 20, maxAgeHours: 72 }),

  f({ id: 'hindu-hyderabad', sourceId: hindu, url: 'https://www.thehindu.com/news/cities/Hyderabad/feeder/default.rss', label: 'Hyderabad bureau', geo: cityGeo('hyderabad'), maxItems: 32, maxAgeHours: 72 }),
  f({ id: 'toi-hyderabad', sourceId: toi, url: 'https://timesofindia.indiatimes.com/rssfeeds/-2128816011.cms', label: 'Hyderabad city', geo: cityGeo('hyderabad'), maxItems: 20, maxAgeHours: 72 }),

  f({ id: 'hindu-kolkata', sourceId: hindu, url: 'https://www.thehindu.com/news/cities/kolkata/feeder/default.rss', label: 'Kolkata bureau', geo: cityGeo('kolkata'), maxItems: 32, maxAgeHours: 72 }),
  f({ id: 'toi-kolkata', sourceId: toi, url: 'https://timesofindia.indiatimes.com/rssfeeds/-2128830821.cms', label: 'Kolkata city', geo: cityGeo('kolkata'), maxItems: 20, maxAgeHours: 72 }),

  f({ id: 'toi-pune', sourceId: toi, url: 'https://timesofindia.indiatimes.com/rssfeeds/-2128821991.cms', label: 'Pune city', geo: cityGeo('pune'), maxItems: 20, maxAgeHours: 72 }),
  f({ id: 'toi-ahmedabad', sourceId: toi, url: 'https://timesofindia.indiatimes.com/rssfeeds/-2128821153.cms', label: 'Ahmedabad city', geo: cityGeo('ahmedabad'), maxItems: 20, maxAgeHours: 72 }),
  f({ id: 'toi-jaipur', sourceId: toi, url: 'https://timesofindia.indiatimes.com/rssfeeds/3012544.cms', label: 'Jaipur city', geo: cityGeo('jaipur'), maxItems: 20, maxAgeHours: 72 }),
  f({ id: 'toi-lucknow', sourceId: toi, url: 'https://timesofindia.indiatimes.com/rssfeeds/-2128819658.cms', label: 'Lucknow city', geo: cityGeo('lucknow'), maxItems: 20, maxAgeHours: 72 }),

  f({ id: 'hindu-kochi', sourceId: hindu, url: 'https://www.thehindu.com/news/cities/Kochi/feeder/default.rss', label: 'Kochi bureau', geo: cityGeo('kochi'), maxItems: 28, maxAgeHours: 72 }),
  f({ id: 'hindu-thiruvananthapuram', sourceId: hindu, url: 'https://www.thehindu.com/news/cities/Thiruvananthapuram/feeder/default.rss', label: 'Thiruvananthapuram bureau', geo: cityGeo('thiruvananthapuram'), maxItems: 28, maxAgeHours: 72 }),
  f({ id: 'hindu-visakhapatnam', sourceId: hindu, url: 'https://www.thehindu.com/news/cities/Visakhapatnam/feeder/default.rss', label: 'Visakhapatnam bureau', geo: cityGeo('visakhapatnam'), maxItems: 28, maxAgeHours: 72 }),
];

const STATE_FEEDS: FeedDef[] = [
  f({ id: 'hindu-tamil-nadu', sourceId: hindu, url: 'https://www.thehindu.com/news/national/tamil-nadu/feeder/default.rss', label: 'Tamil Nadu desk', geo: stateGeo('tamil-nadu'), maxItems: 38, maxAgeHours: 60 }),
  f({ id: 'abp-ta-tamil-nadu', sourceId: 'abp-tamil', url: 'https://tamil.abplive.com/news/tamil-nadu/feed', label: 'Tamil Nadu', geo: stateGeo('tamil-nadu'), language: 'ta', maxItems: 10, maxAgeHours: 60 }),
  f({ id: 'n18-ta-tamil-nadu', sourceId: 'news18-tamil', url: 'https://tamil.news18.com/commonfeeds/v1/tam/rss/tamil-nadu.xml', label: 'Tamil Nadu', geo: stateGeo('tamil-nadu'), language: 'ta', maxItems: 32, maxAgeHours: 60 }),
  f({ id: 'dtnext-tamil-nadu', sourceId: 'dt-next', url: 'https://www.dtnext.in/feed', label: 'Tamil Nadu', geo: stateGeo('tamil-nadu'), maxItems: 26, maxAgeHours: 60 }),

  f({ id: 'hindu-kerala', sourceId: hindu, url: 'https://www.thehindu.com/news/national/kerala/feeder/default.rss', label: 'Kerala desk', geo: stateGeo('kerala'), maxItems: 24, maxAgeHours: 60 }),
  f({ id: 'hindu-karnataka', sourceId: hindu, url: 'https://www.thehindu.com/news/national/karnataka/feeder/default.rss', label: 'Karnataka desk', geo: stateGeo('karnataka'), maxItems: 30, maxAgeHours: 60 }),
  f({ id: 'deccan-herald-karnataka', sourceId: 'deccan-herald', url: 'https://www.deccanherald.com/feed', label: 'Karnataka & India', geo: stateGeo('karnataka'), maxItems: 30, maxAgeHours: 60 }),
  f({ id: 'hindu-andhra-pradesh', sourceId: hindu, url: 'https://www.thehindu.com/news/national/andhra-pradesh/feeder/default.rss', label: 'Andhra Pradesh desk', geo: stateGeo('andhra-pradesh'), maxItems: 24, maxAgeHours: 60 }),
  f({ id: 'hindu-telangana', sourceId: hindu, url: 'https://www.thehindu.com/news/national/telangana/feeder/default.rss', label: 'Telangana desk', geo: stateGeo('telangana'), maxItems: 24, maxAgeHours: 60 }),
  f({ id: 'hindu-maharashtra', sourceId: hindu, url: 'https://www.thehindu.com/news/national/maharashtra/feeder/default.rss', label: 'Maharashtra desk', geo: stateGeo('maharashtra'), maxItems: 28, maxAgeHours: 60 }),
  f({ id: 'hindu-west-bengal', sourceId: hindu, url: 'https://www.thehindu.com/news/national/west-bengal/feeder/default.rss', label: 'West Bengal desk', geo: stateGeo('west-bengal'), maxItems: 24, maxAgeHours: 60 }),
  f({ id: 'hindu-gujarat', sourceId: hindu, url: 'https://www.thehindu.com/news/national/gujarat/feeder/default.rss', label: 'Gujarat desk', geo: stateGeo('gujarat'), maxItems: 24, maxAgeHours: 60 }),
  f({ id: 'hindu-rajasthan', sourceId: hindu, url: 'https://www.thehindu.com/news/national/rajasthan/feeder/default.rss', label: 'Rajasthan desk', geo: stateGeo('rajasthan'), maxItems: 24, maxAgeHours: 60 }),
  f({ id: 'hindu-uttar-pradesh', sourceId: hindu, url: 'https://www.thehindu.com/news/national/uttar-pradesh/feeder/default.rss', label: 'Uttar Pradesh desk', geo: stateGeo('uttar-pradesh'), maxItems: 24, maxAgeHours: 60 }),
];

const NATIONAL_FEEDS: FeedDef[] = [
  f({ id: 'hindu-india', sourceId: hindu, url: 'https://www.thehindu.com/news/national/feeder/default.rss', label: 'India desk', geo: NATIONAL, maxItems: 38, maxAgeHours: 48 }),
  f({ id: 'ie-india', sourceId: ie, url: 'https://indianexpress.com/section/india/feed/', label: 'India desk', geo: NATIONAL, maxItems: 38, maxAgeHours: 48 }),
  f({ id: 'toi-india', sourceId: toi, url: 'https://timesofindia.indiatimes.com/rssfeeds/-2128936835.cms', label: 'India desk', geo: NATIONAL, maxItems: 20, maxAgeHours: 48 }),
  f({ id: 'news18-india', sourceId: 'news18', url: 'https://www.news18.com/rss/india.xml', label: 'India desk', geo: NATIONAL, maxItems: 32, maxAgeHours: 48 }),
  f({ id: 'ht-india', sourceId: 'hindustan-times', url: 'https://www.hindustantimes.com/feeds/rss/india-news/rssfeed.xml', label: 'India desk', geo: NATIONAL, maxItems: 28, maxAgeHours: 48 }),
  f({ id: 'ndtv-india', sourceId: 'ndtv', url: 'https://feeds.feedburner.com/ndtvnews-india-news', label: 'India desk', geo: NATIONAL, maxItems: 20, maxAgeHours: 48 }),
  f({ id: 'bbc-india', sourceId: 'bbc', url: 'https://feeds.bbci.co.uk/news/world/asia/india/rss.xml', label: 'India desk', geo: NATIONAL, maxItems: 23, maxAgeHours: 48 }),
  f({ id: 'federal-india', sourceId: 'the-federal', url: 'https://thefederal.com/feed/', label: 'General desk', geo: NATIONAL, maxItems: 30, maxAgeHours: 48 }),
  f({ id: 'south-first-india', sourceId: 'the-south-first', url: 'https://thesouthfirst.com/feed/', label: 'General desk', geo: NATIONAL, maxItems: 10, maxAgeHours: 48 }),
  f({ id: 'hindu-opinion', sourceId: hindu, url: 'https://www.thehindu.com/opinion/feeder/default.rss', label: 'Opinion & editorials', geo: NATIONAL, kind: 'opinion', maxItems: 20, maxAgeHours: 48 }),
  f({ id: 'ie-opinion', sourceId: ie, url: 'https://indianexpress.com/section/opinion/feed/', label: 'Opinion', geo: NATIONAL, kind: 'opinion', maxItems: 20, maxAgeHours: 48 }),
  f({ id: 'news18-politics', sourceId: 'news18', url: 'https://www.news18.com/rss/politics.xml', label: 'Politics desk', geo: NATIONAL, topics: ['politics'], maxItems: 26, maxAgeHours: 48 }),
  f({ id: 'abp-ta-india', sourceId: 'abp-tamil', url: 'https://tamil.abplive.com/news/india/feed', label: 'India desk', geo: NATIONAL, language: 'ta', maxItems: 10, maxAgeHours: 48 }),
];

const WORLD_FEEDS: FeedDef[] = [
  f({ id: 'hindu-world', sourceId: hindu, url: 'https://www.thehindu.com/news/international/feeder/default.rss', label: 'International desk', geo: WORLD, maxItems: 32, maxAgeHours: 36 }),
  f({ id: 'ie-world', sourceId: ie, url: 'https://indianexpress.com/section/world/feed/', label: 'World desk', geo: WORLD, maxItems: 36, maxAgeHours: 36 }),
  f({ id: 'toi-world', sourceId: toi, url: 'https://timesofindia.indiatimes.com/rssfeeds/296589292.cms', label: 'World desk', geo: WORLD, maxItems: 20, maxAgeHours: 36 }),
  f({ id: 'news18-world', sourceId: 'news18', url: 'https://www.news18.com/rss/world.xml', label: 'World desk', geo: WORLD, maxItems: 28, maxAgeHours: 36 }),
  f({ id: 'ht-world', sourceId: 'hindustan-times', url: 'https://www.hindustantimes.com/feeds/rss/world-news/rssfeed.xml', label: 'World desk', geo: WORLD, maxItems: 28, maxAgeHours: 36 }),
  f({ id: 'ndtv-world', sourceId: 'ndtv', url: 'https://feeds.feedburner.com/ndtvnews-world-news', label: 'World desk', geo: WORLD, maxItems: 20, maxAgeHours: 36 }),
  f({ id: 'bbc-world', sourceId: 'bbc', url: 'https://feeds.bbci.co.uk/news/world/rss.xml', label: 'World desk', geo: WORLD, maxItems: 27, maxAgeHours: 36 }),
  f({ id: 'bbc-asia', sourceId: 'bbc', url: 'https://feeds.bbci.co.uk/news/world/asia/rss.xml', label: 'Asia desk', geo: WORLD, maxItems: 19, maxAgeHours: 36 }),
  f({ id: 'aljazeera-world', sourceId: 'aljazeera', url: 'https://www.aljazeera.com/xml/rss/all.xml', label: 'Global desk', geo: WORLD, maxItems: 25, maxAgeHours: 36 }),
  f({ id: 'npr-world', sourceId: 'npr', url: 'https://feeds.npr.org/1004/rss.xml', label: 'World desk', geo: WORLD, maxItems: 10, maxAgeHours: 36 }),
  f({ id: 'abp-ta-world', sourceId: 'abp-tamil', url: 'https://tamil.abplive.com/news/world/feed', label: 'World desk', geo: WORLD, language: 'ta', maxItems: 10, maxAgeHours: 36 }),
];

const MARKET_FEEDS: FeedDef[] = [
  f({ id: 'hindu-markets', sourceId: hindu, url: 'https://www.thehindu.com/business/markets/feeder/default.rss', label: 'Markets desk', geo: NATIONAL, topics: ['markets'], general: false, maxItems: 28, maxAgeHours: 30 }),
  f({ id: 'hindu-business', sourceId: hindu, url: 'https://www.thehindu.com/business/feeder/default.rss', label: 'Business desk', geo: NATIONAL, topics: ['markets'], general: false, maxItems: 24, maxAgeHours: 30 }),
  f({ id: 'ie-market', sourceId: ie, url: 'https://indianexpress.com/section/business/market/feed/', label: 'Market desk', geo: NATIONAL, topics: ['markets'], general: false, maxItems: 26, maxAgeHours: 30 }),
  f({ id: 'ie-business', sourceId: ie, url: 'https://indianexpress.com/section/business/feed/', label: 'Business desk', geo: NATIONAL, topics: ['markets'], general: false, maxItems: 26, maxAgeHours: 30 }),
  f({ id: 'mint-markets', sourceId: 'livemint', url: 'https://www.livemint.com/rss/markets', label: 'Markets desk', geo: NATIONAL, topics: ['markets'], general: false, maxItems: 30, maxAgeHours: 30 }),
  f({ id: 'mint-companies', sourceId: 'livemint', url: 'https://www.livemint.com/rss/companies', label: 'Companies desk', geo: NATIONAL, topics: ['markets'], general: false, maxItems: 28, maxAgeHours: 30 }),
  f({ id: 'bs-markets', sourceId: 'business-standard', url: 'https://www.business-standard.com/rss/markets-106.rss', label: 'Markets desk', geo: NATIONAL, topics: ['markets'], general: false, maxItems: 28, maxAgeHours: 30 }),
  f({ id: 'bs-economy', sourceId: 'business-standard', url: 'https://www.business-standard.com/rss/economy-102.rss', label: 'Economy desk', geo: NATIONAL, topics: ['markets'], general: false, maxItems: 28, maxAgeHours: 30 }),
  f({ id: 'et-markets', sourceId: 'economic-times', url: 'https://economictimes.indiatimes.com/markets/rssfeeds/1977021501.cms', label: 'Markets desk', geo: NATIONAL, topics: ['markets'], general: false, maxItems: 32, maxAgeHours: 30 }),
  f({ id: 'et-economy', sourceId: 'economic-times', url: 'https://economictimes.indiatimes.com/economy/rssfeeds/1373380680.cms', label: 'Economy desk', geo: NATIONAL, topics: ['markets'], general: false, maxItems: 30, maxAgeHours: 30 }),
  f({ id: 'bbc-business', sourceId: 'bbc', url: 'https://feeds.bbci.co.uk/news/business/rss.xml', label: 'Business desk', geo: WORLD, topics: ['markets'], general: false, maxItems: 24, maxAgeHours: 30 }),
  f({ id: 'toi-business', sourceId: toi, url: 'https://timesofindia.indiatimes.com/rssfeeds/1898055.cms', label: 'Business desk', geo: NATIONAL, topics: ['markets'], general: false, maxItems: 20, maxAgeHours: 30 }),
];

const SPORT_FEEDS: FeedDef[] = [
  f({ id: 'hindu-sport', sourceId: hindu, url: 'https://www.thehindu.com/sport/feeder/default.rss', label: 'Sport desk', geo: NATIONAL, topics: ['sports'], general: false, maxItems: 28, maxAgeHours: 72 }),
  f({ id: 'hindu-cricket', sourceId: hindu, url: 'https://www.thehindu.com/sport/cricket/feeder/default.rss', label: 'Cricket desk', geo: NATIONAL, topics: ['sports'], general: false, maxItems: 24, maxAgeHours: 72 }),
  f({ id: 'ie-sports', sourceId: ie, url: 'https://indianexpress.com/section/sports/feed/', label: 'Sports desk', geo: NATIONAL, topics: ['sports'], general: false, maxItems: 32, maxAgeHours: 72 }),
  f({ id: 'toi-sports', sourceId: toi, url: 'https://timesofindia.indiatimes.com/rssfeeds/4719148.cms', label: 'Sports desk', geo: NATIONAL, topics: ['sports'], general: false, maxItems: 20, maxAgeHours: 72 }),
  f({ id: 'ht-cricket', sourceId: 'hindustan-times', url: 'https://www.hindustantimes.com/feeds/rss/cricket/rssfeed.xml', label: 'Cricket desk', geo: NATIONAL, topics: ['sports'], general: false, maxItems: 24, maxAgeHours: 72 }),
  f({ id: 'bbc-sport', sourceId: 'bbc', url: 'https://feeds.bbci.co.uk/sport/rss.xml', label: 'Sport desk', geo: WORLD, topics: ['sports'], general: false, maxItems: 28, maxAgeHours: 72 }),
  f({ id: 'sportstar', sourceId: 'sportstar', url: 'https://sportstar.thehindu.com/feeder/default.rss', label: 'Sportstar', geo: NATIONAL, topics: ['sports'], general: false, maxItems: 28, maxAgeHours: 72 }),
  f({ id: 'espncricinfo', sourceId: 'espncricinfo', url: 'https://www.espncricinfo.com/rss/content/story/feeds/0.xml', label: 'Cricket desk', geo: WORLD, topics: ['sports'], general: false, maxItems: 32, maxAgeHours: 72 }),
];

const CINEMA_FEEDS: FeedDef[] = [
  f({ id: 'hindu-entertainment', sourceId: hindu, url: 'https://www.thehindu.com/entertainment/feeder/default.rss', label: 'Entertainment desk', geo: NATIONAL, topics: ['cinema'], general: false, maxItems: 24, maxAgeHours: 72 }),
  f({ id: 'hindu-movies', sourceId: hindu, url: 'https://www.thehindu.com/entertainment/movies/feeder/default.rss', label: 'Movies desk', geo: NATIONAL, topics: ['cinema'], general: false, maxItems: 24, maxAgeHours: 72 }),
  f({ id: 'ie-entertainment', sourceId: ie, url: 'https://indianexpress.com/section/entertainment/feed/', label: 'Entertainment desk', geo: NATIONAL, topics: ['cinema'], general: false, maxItems: 32, maxAgeHours: 72 }),
  f({ id: 'toi-entertainment', sourceId: toi, url: 'https://timesofindia.indiatimes.com/rssfeeds/1081479906.cms', label: 'Entertainment desk', geo: NATIONAL, topics: ['cinema'], general: false, maxItems: 20, maxAgeHours: 72 }),
  f({ id: 'ht-entertainment', sourceId: 'hindustan-times', url: 'https://www.hindustantimes.com/feeds/rss/entertainment/rssfeed.xml', label: 'Entertainment desk', geo: NATIONAL, topics: ['cinema'], general: false, maxItems: 24, maxAgeHours: 72 }),
  f({ id: 'news18-entertainment', sourceId: 'news18', url: 'https://www.news18.com/rss/entertainment.xml', label: 'Entertainment desk', geo: NATIONAL, topics: ['cinema'], general: false, maxItems: 20, maxAgeHours: 72 }),
  f({ id: 'bbc-entertainment', sourceId: 'bbc', url: 'https://feeds.bbci.co.uk/news/entertainment_and_arts/rss.xml', label: 'Entertainment desk', geo: WORLD, topics: ['cinema'], general: false, maxItems: 20, maxAgeHours: 72 }),
  f({ id: 'abp-ta-cinema', sourceId: 'abp-tamil', url: 'https://tamil.abplive.com/entertainment/feed', label: 'Cinema desk', geo: stateGeo('tamil-nadu'), topics: ['cinema'], general: false, language: 'ta', maxItems: 10, maxAgeHours: 72 }),
  f({ id: 'vikatan-cinema', sourceId: 'vikatan', url: 'https://www.vikatan.com/api/v1/collections/kollywood-entertainment.rss?&time-period=last-24-hours', label: 'Kollywood desk', geo: stateGeo('tamil-nadu'), topics: ['cinema'], general: false, language: 'ta', maxItems: 26, maxAgeHours: 72 }),
  f({ id: 'n18-ta-cinema', sourceId: 'news18-tamil', url: 'https://tamil.news18.com/commonfeeds/v1/tam/rss/cinema.xml', label: 'Cinema desk', geo: stateGeo('tamil-nadu'), topics: ['cinema'], general: false, language: 'ta', maxItems: 24, maxAgeHours: 72 }),
  f({ id: 'oneindia-ta-cinema', sourceId: 'oneindia-tamil', url: 'https://tamil.oneindia.com/rss/feeds/tamil-cinema-fb.xml', label: 'Cinema desk', geo: stateGeo('tamil-nadu'), topics: ['cinema'], general: false, language: 'ta', maxItems: 14, maxAgeHours: 72 }),
];

const TECH_FEEDS: FeedDef[] = [
  f({ id: 'hindu-tech', sourceId: hindu, url: 'https://www.thehindu.com/sci-tech/technology/feeder/default.rss', label: 'Technology desk', geo: NATIONAL, topics: ['tech'], general: false, maxItems: 26, maxAgeHours: 48 }),
  f({ id: 'hindu-scitech', sourceId: hindu, url: 'https://www.thehindu.com/sci-tech/feeder/default.rss', label: 'Science desk', geo: NATIONAL, topics: ['tech'], general: false, maxItems: 26, maxAgeHours: 48 }),
  f({ id: 'ie-tech', sourceId: ie, url: 'https://indianexpress.com/section/technology/feed/', label: 'Technology desk', geo: NATIONAL, topics: ['tech'], general: false, maxItems: 30, maxAgeHours: 48 }),
  f({ id: 'toi-tech', sourceId: toi, url: 'https://timesofindia.indiatimes.com/rssfeeds/66949542.cms', label: 'Tech desk', geo: NATIONAL, topics: ['tech'], general: false, maxItems: 20, maxAgeHours: 48 }),
  f({ id: 'bbc-tech', sourceId: 'bbc', url: 'https://feeds.bbci.co.uk/news/technology/rss.xml', label: 'Technology desk', geo: WORLD, topics: ['tech'], general: false, maxItems: 21, maxAgeHours: 48 }),
  f({ id: 'bbc-science', sourceId: 'bbc', url: 'https://feeds.bbci.co.uk/news/science_and_environment/rss.xml', label: 'Science desk', geo: WORLD, topics: ['tech'], general: false, maxItems: 24, maxAgeHours: 48 }),
];

export const FEEDS: FeedDef[] = [
  ...LOCAL_FEEDS,
  ...STATE_FEEDS,
  ...NATIONAL_FEEDS,
  ...WORLD_FEEDS,
  ...MARKET_FEEDS,
  ...SPORT_FEEDS,
  ...CINEMA_FEEDS,
  ...TECH_FEEDS,
];

export const CITY_BY_ID = new Map(CITIES.map((c) => [c.id, c]));
export const STATE_BY_ID = new Map(STATES.map((s) => [s.id, s]));
export const SOURCE_BY_ID = new Map(SOURCES.map((s) => [s.id, s]));

if (CITIES.some((c) => !STATE_BY_ID.has(c.stateId))) {
  throw new Error('A city references an unknown state');
}
if (FEEDS.some((feed) => !SOURCE_BY_ID.has(feed.sourceId))) {
  throw new Error('A feed references an unknown source');
}
if (new Set(FEEDS.map((feed) => feed.id)).size !== FEEDS.length) {
  throw new Error('Feed ids must be unique');
}
for (const feed of FEEDS) {
  if (feed.geo.scope === 'city' && !CITY_BY_ID.has(feed.geo.cityId)) {
    throw new Error(`Feed ${feed.id} references unknown city ${feed.geo.cityId}`);
  }
  if (feed.geo.scope === 'state' && !STATE_BY_ID.has(feed.geo.stateId)) {
    throw new Error(`Feed ${feed.id} references unknown state ${feed.geo.stateId}`);
  }
}
