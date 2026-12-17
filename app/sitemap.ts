import type { MetadataRoute } from "next";
import { fetchPublicComics } from "@/app/actions/comic";
import { fetchPublicBlogsOrThrow } from "@/app/actions/public";
import { absoluteUrl, laterDate } from "@/lib/seo";
import { comicHref } from "@/lib/comicUrl";
import { getErrorMessage } from "@/lib/utils";

/**
 * The list of pages handed to Google at /sitemap.xml.
 *
 * Built live from the API rather than maintained by hand, so publishing a comic
 * or a blog post puts it in the sitemap on its own - there is nothing for the
 * admin to remember to do.
 *
 * Both fetches use the PUBLIC endpoints, which already filter to published
 * comics and active blogs. Drafts therefore cannot leak into the sitemap.
 */

// Regenerate at most every 5 minutes. A refresh starts with the first request after that time, and that request is
// still served the older copy while the new one is built, so a new or removed comic or blog shows up on the request
// after. The route does not hit the API on every crawler request.
export const revalidate = 300;

const STATIC_ROUTES: {
  path: string;
  changeFrequency: MetadataRoute.Sitemap[number]["changeFrequency"];
  priority: number;
}[] = [
  { path: "/", changeFrequency: "weekly", priority: 1 },
  { path: "/comic", changeFrequency: "weekly", priority: 0.9 },
  { path: "/blog", changeFrequency: "weekly", priority: 0.7 },
  { path: "/how_it_work", changeFrequency: "monthly", priority: 0.6 },
  { path: "/about", changeFrequency: "monthly", priority: 0.5 },
  { path: "/reviews", changeFrequency: "weekly", priority: 0.5 },
];

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  // No lastModified on the fixed pages: there is no real date to give, and Google only trusts a date that is
  // accurate, so a "now" that changes every hour would teach it to ignore all of them.
  const staticEntries: MetadataRoute.Sitemap = STATIC_ROUTES.map((route) => ({
    url: absoluteUrl(route.path),
    changeFrequency: route.changeFrequency,
    priority: route.priority,
  }));

  // allSettled, not all: during the build one failing endpoint must not produce an empty
  // sitemap. Whatever succeeds is included, the rest is simply absent until the
  // next revalidation.
  const [comicsResult, blogsResult] = await Promise.allSettled([
    fetchPublicComics(),
    fetchPublicBlogsOrThrow(),
  ]);

  // If a source failed while the live site is refreshing the sitemap, throw: per the Next.js caching docs a failed
  // refresh keeps the last good copy and is retried on the next request, instead of caching a list that is missing all
  // comics or blogs. The build itself has no earlier copy to fall back on, so it keeps going with what it got.
  if (process.env.NEXT_PHASE !== "phase-production-build") {
    for (const result of [comicsResult, blogsResult]) {
      if (result.status === "rejected") {
        throw new Error(`Sitemap source failed: ${getErrorMessage(result.reason, "unknown error")}`);
      }
    }
  }

  const comicEntries: MetadataRoute.Sitemap =
    comicsResult.status === "fulfilled"
      ? comicsResult.value.map((comic) => ({
          url: absoluteUrl(comicHref(comic)),
          lastModified: comic.updatedAt ? new Date(comic.updatedAt) : undefined,
          changeFrequency: "weekly" as const,
          priority: 0.8,
        }))
      : [];

  const blogEntries: MetadataRoute.Sitemap =
    blogsResult.status === "fulfilled"
      ? blogsResult.value.map((blog) => ({
          // Blog URLs are keyed by slug, not id - the slug is frozen at create
          // precisely so these links stay stable.
          url: absoluteUrl(`/blog/${blog.slug}`),
          // The date of the last real content change; updatedAt also moves on the publish switch.
          lastModified: new Date(laterDate(blog.contentUpdatedAt, blog.publishedAt ?? blog.createdAt)),
          changeFrequency: "monthly" as const,
          priority: 0.6,
        }))
      : [];

  return [...staticEntries, ...comicEntries, ...blogEntries];
}
