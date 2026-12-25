export const EVENT_PHOTO_LIBRARY = {
  conference: '/images/events/conference.jpg',
  workshop: '/images/events/workshop.jpg',
  networking: '/images/events/networking.jpg',
  technology: '/images/events/technology.jpg',
  design: '/images/events/design.jpg',
  business: '/images/events/business.jpg',
  education: '/images/events/education.jpg',
  music: '/images/events/music.jpg',
  community: '/images/events/community.jpg',
};

const PHOTO_LIST = Object.values(EVENT_PHOTO_LIBRARY);

const KEYWORD_TO_KEY = [
  { keywords: ['music', 'concert', 'festival', 'live band', 'dj'], key: 'music' },
  { keywords: ['design', 'ux', 'ui', 'creative', 'figma', 'typography'], key: 'design' },
  { keywords: ['workshop', 'hands-on', 'bootcamp', 'lab', 'clinic'], key: 'workshop' },
  { keywords: ['network', 'mixer', 'founder', 'social', 'evening'], key: 'networking' },
  { keywords: ['tech', 'technology', 'api', 'cloud', 'software', 'dev', 'engineering'], key: 'technology' },
  { keywords: ['business', 'leadership', 'startup', 'finance', 'marketing'], key: 'business' },
  { keywords: ['education', 'university', 'lecture', 'academic', 'learning'], key: 'education' },
  { keywords: ['community', 'meetup', 'volunteer', 'local', 'gathering'], key: 'community' },
  { keywords: ['conference', 'summit', 'forum', 'symposium', 'keynote'], key: 'conference' },
];

function hashString(str) {
  let hash = 0;
  for (let i = 0; i < str.length; i += 1) {
    hash = (hash * 31 + str.charCodeAt(i)) >>> 0;
  }
  return hash;
}

/**
 * Resolve a category-specific local photograph for an event when no custom
 * EventImage URL is present or when an external URL fails to load.
 */
export function getCategoryFallbackImage(event) {
  if (!event) {
    return EVENT_PHOTO_LIBRARY.conference;
  }

  const categoryNames = [
    ...(Array.isArray(event.categories)
      ? event.categories.map((c) => (typeof c === 'string' ? c : c?.name || ''))
      : []),
    event.category || '',
  ]
    .join(' ')
    .toLowerCase();

  const searchable = `${categoryNames} ${event.title || ''} ${event.slug || ''}`.toLowerCase();

  for (const entry of KEYWORD_TO_KEY) {
    if (entry.keywords.some((kw) => searchable.includes(kw))) {
      return EVENT_PHOTO_LIBRARY[entry.key];
    }
  }

  const seed = String(event.id || event.slug || event.title || 'gatherly');
  return PHOTO_LIST[hashString(seed) % PHOTO_LIST.length];
}

/**
 * Resolve the primary image URL, fallback local photograph, and accessible alt text
 * for any live API event or sample preview event.
 */
export function resolveEventImage(event) {
  const fallbackSrc = getCategoryFallbackImage(event);
  const firstImage = Array.isArray(event?.images) && event.images.length > 0 ? event.images[0] : null;
  const primarySrc =
    event?.primary_image_url || firstImage?.image_url || event?.imageUrl || fallbackSrc;

  return {
    src: primarySrc,
    fallbackSrc,
    alt: firstImage?.alt_text || event?.imageAlt || event?.title || 'Gatherly event photograph',
  };
}
