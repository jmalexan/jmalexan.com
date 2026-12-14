import type { MetadataRoute } from 'next'
import { listedPosts, postPath } from '@/libs/posts'
import { siteUrl } from '@/libs/site-url'

export const dynamic = 'force-static'

export default function sitemap(): MetadataRoute.Sitemap {
    const paths = ['/', '/about/', '/projects/', '/blog/', ...listedPosts().map(({ slug }) => postPath(slug))]
    return paths.map(path => ({ url: new URL(path, siteUrl).href }))
}
