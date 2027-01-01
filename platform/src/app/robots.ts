import type { MetadataRoute } from "next";
import { siteOrigin } from "@/lib/site-origin";

/**
 * Product and service photos are served from /api/media, so that part of /api stays open: without it Google cannot
 * load the pictures named in the product data. The seller page is matched exactly ("$"), not as a prefix.
 */
export default function robots(): MetadataRoute.Robots {
  return {
    rules: { userAgent: "*", allow: ["/", "/api/media/"], disallow: ["/admin", "/portal", "/staff", "/api/", "/cart", "/services/cart", "/login", "/register", "/shop$", "/shop?", "/tg/"] },
    sitemap: `${siteOrigin()}/sitemap.xml`
  };
}
