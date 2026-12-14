import { readFile } from 'node:fs/promises'
import { join } from 'node:path'
import { findPosts, postImages } from '@/libs/posts'

export const dynamic = 'force-static'

export function generateStaticParams() {
    return Array.from(findPosts().values()).flatMap(({ slug, directory }) =>
        directory ? postImages(directory).map(({ name }) => ({ slug, asset: name })) : []
    )
}

export async function GET(_request: Request, context: RouteContext<'/blog/[slug]/media/[asset]'>) {
    const { slug, asset } = await context.params
    const directory = findPosts().get(slug)?.directory
    const image = directory && postImages(directory).find(({ name }) => name === asset)
    if (!directory || !image) return new Response(null, { status: 404 })

    return new Response(new Uint8Array(await readFile(join(directory, image.name))), {
        headers: { 'Content-Type': image.type },
    })
}
