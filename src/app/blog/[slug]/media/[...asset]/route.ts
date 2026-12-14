import { readFile } from 'node:fs/promises'
import { join } from 'node:path'
import sharp from 'sharp'
import { thumbnailWidth } from '@/libs/gallery-thumbnails'
import widths from '@/libs/image-widths.json'
import { findPosts, postImages } from '@/libs/posts'

export const dynamic = 'force-static'

export async function generateStaticParams() {
    const posts = await Promise.all(Array.from(findPosts().values(), async ({ slug, directory }) => {
        if (!directory) return []
        const images = await Promise.all(postImages(directory).map(async image => {
            const originalWidth = await thumbnailWidth(directory, image)
            const thumbnails = widths.filter(width => width <= (originalWidth ?? 0))
                .map(width => ({ slug, asset: ['thumbnails', image.name, `${width}.webp`] }))
            return [{ slug, asset: [image.name] }, ...thumbnails]
        }))
        return images.flat()
    }))
    return posts.flat()
}

export async function GET(
    _request: Request,
    { params }: RouteContext<'/blog/[slug]/media/[...asset]'>,
) {
    const { slug, asset } = await params
    const isThumbnail = asset.length === 3 && asset[0] === 'thumbnails'
    if (asset.length !== 1 && !isThumbnail) return new Response(null, { status: 404 })

    const name = isThumbnail ? asset[1] : asset[0]
    const directory = findPosts().get(slug)?.directory
    const image = directory && postImages(directory).find(image => image.name === name)
    if (!directory || !image) return new Response(null, { status: 404 })

    const path = join(directory, image.name)
    if (!isThumbnail) {
        return new Response(new Uint8Array(await readFile(path)), {
            headers: { 'Content-Type': image.type },
        })
    }

    const width = widths.find(candidate => asset[2] === `${candidate}.webp`)
    if (width === undefined || image.type !== 'image/jpeg') {
        return new Response(null, { status: 404 })
    }

    const bytes = await sharp(path).autoOrient().resize({ width }).webp().toBuffer()
    return new Response(new Uint8Array(bytes), {
        headers: { 'Content-Type': 'image/webp' },
    })
}
