// Live GitHub repository fetching for the admin student view.
//
// Public repos: GitHub REST API, unauthenticated (60 req/hr per IP).
// Private repos: ONLY possible with the student's own GitHub OAuth token
// (scope `repo`), captured when the student explicitly connects GitHub from
// their Profile page and stored in profiles/{uid}/private/github.
// There is no way to list another user's private repos without that token —
// the UI must say so instead of faking data.

export interface GithubRepo {
  id: number;
  name: string;
  fullName: string;
  description: string | null;
  language: string | null;
  stars: number;
  forks: number;
  isPrivate: boolean;
  isFork: boolean;
  archived: boolean;
  topics: string[];
  homepage: string | null;
  htmlUrl: string;
  updatedAt: string;
  pushedAt: string;
}

export interface GithubProfileInfo {
  username: string;
  avatarUrl: string;
  bio: string | null;
  company: string | null;
  location: string | null;
  blog: string | null;
  followers: number;
  following: number;
  publicRepos: number;
  htmlUrl: string;
  createdAt: string;
}

export class GithubFetchError extends Error {
  kind: 'not_found' | 'rate_limited' | 'unauthorized' | 'network' | 'unknown';
  constructor(kind: GithubFetchError['kind'], message: string) {
    super(message);
    this.kind = kind;
  }
}

/** Extract a GitHub username from a username, @handle, or profile URL. Never guess from email. */
export function extractGithubUsername(raw?: string | null): string | undefined {
  if (!raw) return undefined;
  const s = String(raw).trim();
  if (!s) return undefined;
  const urlMatch = s.match(/github\.com\/([A-Za-z0-9](?:[A-Za-z0-9-]{0,37}[A-Za-z0-9])?)/i);
  if (urlMatch) return urlMatch[1];
  const bare = s.replace(/^@/, '');
  if (/^[A-Za-z0-9](?:[A-Za-z0-9-]{0,37}[A-Za-z0-9])?$/.test(bare)) return bare;
  return undefined;
}

function mapRepo(r: any): GithubRepo {
  return {
    id: r.id,
    name: r.name,
    fullName: r.full_name,
    description: r.description ?? null,
    language: r.language ?? null,
    stars: r.stargazers_count ?? 0,
    forks: r.forks_count ?? 0,
    isPrivate: Boolean(r.private),
    isFork: Boolean(r.fork),
    archived: Boolean(r.archived),
    topics: Array.isArray(r.topics) ? r.topics : [],
    homepage: r.homepage || null,
    htmlUrl: r.html_url,
    updatedAt: r.updated_at,
    pushedAt: r.pushed_at,
  };
}

async function ghFetch(url: string, token?: string): Promise<any> {
  let res: Response;
  try {
    res = await fetch(url, {
      headers: {
        Accept: 'application/vnd.github+json',
        'X-GitHub-Api-Version': '2022-11-28',
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
    });
  } catch {
    throw new GithubFetchError('network', 'Could not reach GitHub. Check the connection and retry.');
  }
  if (res.status === 404) throw new GithubFetchError('not_found', 'GitHub user not found. Check the username.');
  if (res.status === 401) throw new GithubFetchError('unauthorized', 'Stored GitHub token is invalid or revoked. Ask the student to reconnect GitHub from their Profile.');
  if (res.status === 403 || res.status === 429) {
    const reset = res.headers.get('x-ratelimit-reset');
    const when = reset ? ` Resets around ${new Date(Number(reset) * 1000).toLocaleTimeString()}.` : '';
    throw new GithubFetchError('rate_limited', `GitHub API rate limit reached (unauthenticated limit is 60/hour).${when}`);
  }
  if (!res.ok) throw new GithubFetchError('unknown', `GitHub API error (${res.status}).`);
  return res.json();
}

export async function fetchGithubProfile(username: string): Promise<GithubProfileInfo> {
  const u = await ghFetch(`https://api.github.com/users/${encodeURIComponent(username)}`);
  return {
    username: u.login,
    avatarUrl: u.avatar_url,
    bio: u.bio ?? null,
    company: u.company ?? null,
    location: u.location ?? null,
    blog: u.blog || null,
    followers: u.followers ?? 0,
    following: u.following ?? 0,
    publicRepos: u.public_repos ?? 0,
    htmlUrl: u.html_url,
    createdAt: u.created_at,
  };
}

/** Public repos for a username (unauthenticated). Up to 100, most recently pushed first. */
export async function fetchPublicRepos(username: string): Promise<GithubRepo[]> {
  const data = await ghFetch(
    `https://api.github.com/users/${encodeURIComponent(username)}/repos?per_page=100&sort=pushed&type=owner`
  );
  return (Array.isArray(data) ? data : []).map(mapRepo);
}

/**
 * All repos (public + private) owned by the token's user.
 * Requires the student's OAuth token with `repo` scope.
 */
export async function fetchReposWithToken(token: string): Promise<GithubRepo[]> {
  const data = await ghFetch(
    'https://api.github.com/user/repos?per_page=100&sort=pushed&affiliation=owner',
    token
  );
  return (Array.isArray(data) ? data : []).map(mapRepo);
}

/** "Projects" = the student's own showcase work: non-fork, not archived, has description/homepage/topics. */
export function isProjectRepo(r: GithubRepo): boolean {
  return !r.isFork && !r.archived && Boolean(r.description || r.homepage || r.topics.length > 0);
}
