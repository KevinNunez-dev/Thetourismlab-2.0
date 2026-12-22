export interface WordPressPost {
  id: number;
  slug: string;
  date: string;
  link: string;
  title: { rendered: string };
  excerpt: { rendered: string };
  content: { rendered: string };
  categories: number[];
  _embedded?: {
    author?: { name: string }[];
    'wp:featuredmedia'?: { source_url?: string; alt_text?: string }[];
  };
}

export interface Topic {
  slug: string;
  name: string;
  description: string;
  categories: number[];
  editorialCategories?: number[];
}

export const topics: Topic[] = [
  { slug: 'cruise-lines', name: 'Cruise Lines', description: 'New ships, itineraries, appointments and milestones from across the cruise industry.', categories: [69], editorialCategories: [94] },
  { slug: 'ports-and-destinations', name: 'Ports and Destinations', description: 'The places, ports and people connecting the world of travel.', categories: [99], editorialCategories: [95] },
  { slug: 'travel-and-tourism', name: 'Travel and Tourism', description: 'Ideas, experiences and developments shaping travel around the world.', categories: [71], editorialCategories: [96] },
  { slug: 'sustainability', name: 'Sustainability', description: 'A closer look at responsible tourism and the communities behind it.', categories: [98], editorialCategories: [97] },
  { slug: 'associations', name: 'Associations', description: 'The organizations, partnerships and conversations moving tourism forward.', categories: [100] },
];

export const editorialCategory = 92;
const origin = (import.meta.env.WORDPRESS_URL || 'https://thetourismlab.com').replace(/\/$/, '');
let postsPromise: Promise<WordPressPost[]> | undefined;

function postUrls(page: number): URL[] {
  const primary = new URL(origin);
  const hosts = [primary.host];
  if (!primary.host.startsWith('www.')) hosts.push(`www.${primary.host}`);
  const urls: URL[] = [];
  for (const host of hosts) {
    const pretty = new URL(`${primary.protocol}//${host}/wp-json/wp/v2/posts`);
    pretty.search = new URLSearchParams({ per_page: '100', page: String(page), _embed: '1' }).toString();
    urls.push(pretty);

    const query = new URL(`${primary.protocol}//${host}/`);
    query.search = new URLSearchParams({
      rest_route: '/wp/v2/posts',
      per_page: '100',
      page: String(page),
      _embed: '1',
    }).toString();
    urls.push(query);
  }
  return urls;
}

async function fetchAllPosts(): Promise<WordPressPost[]> {
  const posts: WordPressPost[] = [];
  let page = 1;
  let totalPages = 1;
  do {
    let response: Response | undefined;
    let lastError: Error | undefined;
    let acceptedUrl: URL | undefined;
    for (const url of postUrls(page)) {
      try {
        response = await fetch(url, {
          headers: {
            Accept: 'application/json',
          },
        });
        const contentType = response.headers.get('content-type')?.toLowerCase() || '';
        if (response.ok && contentType.includes('json')) {
          acceptedUrl = url;
          break;
        }
        const detail = contentType.includes('json')
          ? `HTTP ${response.status}`
          : `HTTP ${response.status}, non-JSON ${contentType || 'response'}`;
        lastError = new Error(`WordPress request failed (${detail}): ${url}`);
      } catch (error) {
        lastError = error instanceof Error ? error : new Error(String(error));
      }
    }
    if (!response || !acceptedUrl || !response.ok || !response.headers.get('content-type')?.toLowerCase().includes('json')) {
      throw lastError ?? new Error(`WordPress request returned an invalid response for page ${page}`);
    }
    let data: unknown;
    try {
      data = await response.json();
    } catch (error) {
      throw new Error(`WordPress returned invalid JSON: ${acceptedUrl}`, { cause: error });
    }
    if (!Array.isArray(data)) throw new Error(`Unexpected WordPress response: ${acceptedUrl}`);
    const pages = Number(response.headers.get('x-wp-totalpages'));
    if (!Number.isInteger(pages) || pages < 1) throw new Error(`Missing or invalid WordPress pagination header: ${acceptedUrl}`);
    totalPages = pages;
    posts.push(...data as WordPressPost[]);
    page++;
  } while (page <= totalPages);
  return posts;
}

export function getPosts(): Promise<WordPressPost[]> {
  return postsPromise ??= fetchAllPosts();
}

export function inCategories(posts: WordPressPost[], categories: number[]): WordPressPost[] {
  return posts.filter((post) => post.categories.some((id) => categories.includes(id)));
}

export function topicForPost(post: WordPressPost): Topic | undefined {
  return topics.find((topic) => post.categories.some((id) => topic.categories.includes(id) || topic.editorialCategories?.includes(id)));
}

export function plainText(html: string): string {
  return html.replace(/<[^>]*>/g, ' ').replace(/&#8217;|&rsquo;/g, '’').replace(/&#8216;|&lsquo;/g, '‘').replace(/&#8220;|&ldquo;/g, '“').replace(/&#8221;|&rdquo;/g, '”').replace(/&#8211;|&ndash;/g, '–').replace(/&#8212;|&mdash;/g, '—').replace(/&#038;|&amp;/g, '&').replace(/&nbsp;/g, ' ').replace(/&#(\d+);/g, (_, code: string) => String.fromCodePoint(Number(code))).replace(/\s+/g, ' ').trim();
}

export function imageFor(post: WordPressPost) {
  const featured = post._embedded?.['wp:featuredmedia']?.[0];
  if (featured?.source_url) return featured;
  const match = post.content.rendered.match(/<img\b[^>]*\bsrc=["'](https?:\/\/[^"']+)["']/i);
  return match ? { source_url: match[1].replace(/&amp;/g, '&'), alt_text: '' } : undefined;
}

export function formatDate(date: string): string {
  return new Intl.DateTimeFormat('en-US', { year: 'numeric', month: 'long', day: 'numeric', timeZone: 'UTC' }).format(new Date(`${date.slice(0, 10)}T00:00:00Z`));
}
