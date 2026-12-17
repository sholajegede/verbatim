import type { MetadataRoute } from 'next';
import { SITE } from '@/lib/site';

/** Search engines and AI assistants are welcome on the public pages; court and owner pages and the API are not for crawling. */
export default function robots(): MetadataRoute.Robots {
  return {
    rules: [{ userAgent: '*', allow: '/', disallow: ['/admin', '/owner', '/signin', '/api/'] }],
    sitemap: `${SITE.url}/sitemap.xml`,
    host: SITE.url,
  };
}
