import {
    copyFileSync, mkdirSync, mkdtempSync, realpathSync, renameSync, rmdirSync, rmSync, writeFileSync,
} from 'node:fs'
import { basename, dirname, join, relative } from 'node:path'
import { pathToFileURL } from 'node:url'
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import Markdown, { defaultUrlTransform } from 'react-markdown'
import { findPosts, postImages, postPath, readPost } from '../src/libs/posts.ts'
import { siteUrl } from '../src/libs/site-url.ts'

const destinations = ['bluesky', 'mastodon']

function normalizeImage(url) {
    try {
        return decodeURIComponent(url)
    } catch {
        return undefined
    }
}

function captionsByImage(content) {
    const captions = new Map()
    renderToStaticMarkup(createElement(Markdown, {
        urlTransform(url, key, node) {
            const safeUrl = defaultUrlTransform(url)
            if (key === 'src' && node.tagName === 'img' && safeUrl) {
                const path = normalizeImage(safeUrl)
                const values = captions.get(path) ?? new Set()
                values.add(node.properties.alt ?? '')
                captions.set(path, values)
            }
            return safeUrl
        },
    }, content))
    return captions
}

function resolveImage(post, selection, captions) {
    if (typeof selection !== 'string') throw new Error('share.images must contain image paths')
    const normalized = normalizeImage(selection)
    const publicImage = normalized?.startsWith('/images/')
    const directory = publicImage ? 'public/images' : post.directory
    const name = publicImage ? normalized.slice('/images/'.length) :
        normalized?.startsWith('./') ? normalized.slice(2) : undefined
    const parts = name?.split('/')
    if (!directory || !parts?.length || (!publicImage && parts.length !== 1) ||
        parts.some(part => !part || part === '.' || part === '..' || /[\\\x00-\x1f]/.test(part))) {
        throw new Error('Each share image must be beside index.md or under /images/')
    }

    const alt = captions.get(normalized)
    if (alt?.size !== 1) {
        throw new Error(`Use the selected image in the post with one consistent alt text value: ${selection}`)
    }
    const file = join(directory, ...parts)
    const root = realpathSync(directory)
    const image = postImages(dirname(file)).find(candidate => candidate.name === basename(file))
    if (!image || relative(root, realpathSync(file)).split('/')[0] === '..') {
        throw new Error(`Selected share image is outside the post or is unsupported: ${selection}`)
    }
    return { path: selection, file, alt: [...alt][0], type: image.type }
}

function sharingPlan(post, { manual = false } = {}) {
    const { data, content } = readPost(post.path)
    if (data.published !== true) return undefined

    const enabled = destinations.filter(destination => data.share?.[destination] === true)
    if (!manual && !enabled.length) return undefined

    const { text, images = [], includeLink = true } = data.share ?? {}
    if (typeof text !== 'string' || !text.trim()) throw new Error('Set share.text to prepare a share')
    if (!Array.isArray(images)) throw new Error('share.images must be a list')
    if (typeof includeLink !== 'boolean') throw new Error('share.includeLink must be true or false')
    const url = new URL(postPath(post.slug), siteUrl).href
    const captions = images.length ? captionsByImage(content) : new Map()
    const selected = images.map(image => resolveImage(post, image, captions))
    return { slug: post.slug, url, text, includeLink, destinations: enabled, images: selected }
}

function planFor(post, options) {
    try {
        return sharingPlan(post, options)
    } catch (error) {
        throw new Error(`${post.slug}: ${error.message}`)
    }
}

export function automaticSharePlans(posts = findPosts()) {
    return [...posts.values()].map(post => planFor(post)).filter(Boolean)
}

export function shareText(plan) {
    return plan.includeLink ? `${plan.text}\n\n${plan.url}` : plan.text
}

function exportManual(plan, directory) {
    const temporary = mkdtempSync(join(dirname(directory), '.share-'))
    try {
        writeFileSync(join(temporary, 'discord.txt'), `${shareText(plan)}\n`)
        writeFileSync(join(temporary, 'instagram.txt'), `${plan.text}\n`)

        const captions = plan.images.map(({ file, alt }, index) => {
            const name = `${String(index + 1).padStart(2, '0')}-${basename(file)}`
            copyFileSync(file, join(temporary, name))
            return `${name}\n${alt}`
        })
        if (captions.length) writeFileSync(join(temporary, 'image-alt-text.txt'), captions.join('\n\n') + '\n')

        mkdirSync(directory)
        try {
            renameSync(temporary, directory)
        } catch (error) {
            rmdirSync(directory)
            throw error
        }
    } finally {
        rmSync(temporary, { recursive: true, force: true })
    }
}

function terminalText(text) {
    return text.replace(/\p{Cc}/gu, character => character === '\n' || character === '\t' ? character : '')
}

async function terminalPreview(plan) {
    const platformNames = { bluesky: 'Bluesky', mastodon: 'Mastodon' }
    console.log(plan.destinations.map(destination => platformNames[destination]).join(' / '))
    console.log('\n' + terminalText(shareText(plan)))

    const graphics = ['ghostty', 'kitty', 'rex'].includes(process.env.TERM_PROGRAM) ||
        ['xterm-ghostty', 'xterm-kitty'].includes(process.env.TERM)
    if (!plan.images.length) return

    const sharp = graphics ? (await import('sharp')).default : undefined
    const width = Math.min(480, 8 * Math.max(1, (process.stdout.columns || 80) - 2))
    for (const [index, image] of plan.images.entries()) {
        console.log(`\n${index + 1}. ${terminalText(image.path)}`)
        if (image.alt) console.log(`Alt text: ${terminalText(image.alt)}`)
        if (!sharp) continue

        let payload
        try {
            payload = (await sharp(image.file).autoOrient()
                .resize({ width, height: 300, fit: 'inside', withoutEnlargement: true })
                .png().toBuffer()).toString('base64')
        } catch {
            console.log('Image preview unavailable.')
            continue
        }

        // Direct transmission sends the pixels to the terminal, including over SSH.
        for (let offset = 0; offset < payload.length; offset += 4096) {
            const more = Number(offset + 4096 < payload.length)
            const command = offset === 0 ? 'a=T,t=d,f=100,q=2,' : ''
            process.stdout.write(`\x1b_G${command}m=${more};${payload.slice(offset, offset + 4096)}\x1b\\`)
        }
        process.stdout.write('\n')
    }
}

async function main([command, slug, directory, ...extra]) {
    const posts = findPosts()
    if (command === 'validate' && !slug) {
        const count = automaticSharePlans(posts).length
        console.log(`Validated ${count} opted-in posts for social sharing.`)
        return
    }
    if (extra.length || !slug || !['preview', 'manual'].includes(command) ||
        (command === 'manual') !== Boolean(directory)) {
        throw new Error('Use: share -- validate | preview SLUG | manual SLUG OUTPUT_DIRECTORY')
    }
    const post = posts.get(slug)
    if (!post) throw new Error(`Unknown post: ${slug}`)
    const manual = command === 'manual'
    const plan = planFor(post, { manual })
    if (!plan) throw new Error(manual
        ? 'Manual export requires published: true'
        : 'Automatic sharing requires published: true and an enabled destination')
    if (command === 'preview') {
        if (process.stdout.isTTY) await terminalPreview(plan)
        else console.log(JSON.stringify({
            ...plan,
            postText: shareText(plan),
            images: plan.images.map(({ path, alt, type }) => ({ path, alt, type })),
        }, null, 2))
    } else {
        exportManual(plan, directory)
        console.log(`Prepared manual shares in ${directory}.`)
    }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
    try {
        await main(process.argv.slice(2))
    } catch (error) {
        console.error(error.message)
        process.exitCode = 1
    }
}
