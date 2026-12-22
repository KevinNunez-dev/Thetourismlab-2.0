import type { Topic, WordPressPost } from './wordpress';

export const newsImages: Record<string, string> = {
  'cruise-lines': '/images/hero-explora-ii.jpg',
  'ports-and-destinations': '/images/hero-antigua.jpg',
  'travel-and-tourism': '/images/aerial-view-of-a-white-sand.jpg',
  sustainability: '/images/hero-sustainability-ship.jpg',
  associations: '/images/hero-world-traveller.jpg',
};

export const newsIntroductions: Record<string, { heading: string; emphasis: string; description: string; moreHeading: string }> = {
  'cruise-lines': { heading: 'The latest from', emphasis: 'the cruise world', description: 'News from cruise lines, ports and industry associations — launches, expansions, new appointments and onboard experiences, curated by The Tourism Lab.', moreHeading: 'More cruise news' },
  'ports-and-destinations': { heading: 'The latest', emphasis: 'developments', description: 'Cruise port partnerships, first calls, new air links and infrastructure projects shaping destinations around the world, curated by The Tourism Lab.', moreHeading: 'More port and destination news' },
  'travel-and-tourism': { heading: 'The latest industry', emphasis: 'updates', description: 'Events, air connectivity, destination performance and new appointments across the global travel industry, curated by The Tourism Lab.', moreHeading: 'More travel and tourism news' },
  sustainability: { heading: 'Responsible tourism and', emphasis: 'community engagement', description: 'How ports, destinations and industry associations are working together on sustainability, overtourism and long-term innovation, curated by The Tourism Lab.', moreHeading: 'More sustainability news' },
  associations: { heading: 'Updates from across', emphasis: 'the industry', description: 'Assemblies, awards, studies and leadership updates from MedCruise, CLIA, Seatrade Cruise, tourism boards and chambers of commerce, curated by The Tourism Lab.', moreHeading: 'More association news' },
};

export function newsPeriods(topic: Topic, posts: WordPressPost[]) {
  if (topic.slug === 'sustainability') return [];
  const monthFilter = topic.slug === 'cruise-lines';
  const periods = [...new Set(posts.map((post) => post.date.slice(0, monthFilter ? 7 : 4)))].sort().reverse().slice(0, monthFilter ? 3 : 4);
  return periods.map((value) => ({
    value,
    label: monthFilter
      ? new Intl.DateTimeFormat('en-US', { month: 'long', year: 'numeric', timeZone: 'UTC' }).format(new Date(`${value}-01T00:00:00Z`))
      : value,
  }));
}
