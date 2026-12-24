export type ConsoleArea = 'management' | 'partners' | 'wholesalers' | 'subaccount';

const AREA_BY_PATH_PREFIX: [prefix: string, area: ConsoleArea][] = [
  ['/management', 'management'],
  ['/partners', 'partners'],
  ['/wholesalers', 'wholesalers'],
  ['/subaccount', 'subaccount'],
  ['/share', 'subaccount'],
];

const AREA_BY_HOSTNAME: Record<string, ConsoleArea> = {
  'os.management.internxt.com': 'management',
  'os.partners.internxt.com': 'partners',
  'os.wholesalers.internxt.com': 'wholesalers',
};

const LOCAL_HOSTNAMES = new Set(['localhost', '127.0.0.1']);
const PREVIEW_HOSTNAME_SUFFIX = '.storageinternxt.workers.dev';

const HOME_PATH: Record<ConsoleArea, string> = {
  management: '/management/accounts',
  partners: '/partners/sub-accounts',
  wholesalers: '/wholesalers/partners',
  subaccount: '/subaccount/buckets',
};

const LOGIN_PATH: Record<ConsoleArea, string> = {
  management: '/management/login',
  partners: '/partners/login',
  wholesalers: '/wholesalers/login',
  subaccount: '/subaccount/login',
};

const matchesPrefix = (pathname: string, prefix: string) => pathname === prefix || pathname.startsWith(`${prefix}/`);

export function isManagementHostname(hostname: string): boolean {
  const normalizedHostname = hostname.trim().toLowerCase();

  return (
    AREA_BY_HOSTNAME[normalizedHostname] === 'management' ||
    LOCAL_HOSTNAMES.has(normalizedHostname) ||
    normalizedHostname.endsWith(PREVIEW_HOSTNAME_SUFFIX)
  );
}

export function resolveConsoleArea(pathname: string, hostname: string): ConsoleArea {
  const normalizedPath = pathname.toLowerCase();
  const byPath = AREA_BY_PATH_PREFIX.find(([prefix]) => matchesPrefix(normalizedPath, prefix))?.[1];
  const isHiddenArea = byPath === 'management' && !isManagementHostname(hostname);
  const areaByHostname = AREA_BY_HOSTNAME[hostname.trim().toLowerCase()] ?? 'subaccount';

  return byPath && !isHiddenArea ? byPath : areaByHostname;
}

export function getConsoleLoginPath(area: ConsoleArea): string {
  return LOGIN_PATH[area];
}

export function getNotFoundDestination(area: ConsoleArea, isAuthenticated: boolean): string {
  return isAuthenticated ? HOME_PATH[area] : getConsoleLoginPath(area);
}
