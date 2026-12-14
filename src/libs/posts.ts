import { readFileSync, readdirSync } from 'node:fs'
import { join } from 'node:path'
import matter from 'gray-matter'

const postsDirectory = 'md/posts'
const markdownExtension = /\.mdx?$/

export function findPosts() {
    const posts = new Map<string, { slug: string; path: string; directory?: string }>()
    const entries = readdirSync(postsDirectory, { withFileTypes: true })

    for (const entry of entries) {
        const path = join(postsDirectory, entry.name)
        if (entry.isFile() && markdownExtension.test(entry.name)) {
            const slug = entry.name.replace(markdownExtension, '')
            if (!posts.has(slug) || entry.name.endsWith('.md')) {
                posts.set(slug, { slug, path })
            }
        }
    }

    for (const entry of entries) {
        if (!entry.isDirectory()) continue
        const directory = join(postsDirectory, entry.name)
        const index = readdirSync(directory, { withFileTypes: true })
            .find(file => file.name === 'index.md' && file.isFile())
        if (!index) continue
        if (posts.has(entry.name)) throw new Error(`Duplicate blog slug: ${entry.name}`)
        posts.set(entry.name, { slug: entry.name, path: join(directory, index.name), directory })
    }

    return posts
}

export function readPost(path: string) {
    return matter(readFileSync(path, 'utf8'))
}

const imageTypes: Record<string, string> = {
    avif: 'image/avif',
    gif: 'image/gif',
    jpeg: 'image/jpeg',
    jpg: 'image/jpeg',
    png: 'image/png',
    webp: 'image/webp',
}

export function postImages(directory: string) {
    return readdirSync(directory, { withFileTypes: true }).flatMap(entry => {
        const extension = /\.([a-z]+)$/i.exec(entry.name)?.[1].toLowerCase()
        const type = extension && Object.hasOwn(imageTypes, extension) && imageTypes[extension]
        return entry.isFile() && type ? [{ name: entry.name, type }] : []
    })
}
