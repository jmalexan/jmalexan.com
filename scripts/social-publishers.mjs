import { createHash } from 'node:crypto'
import { readFileSync, statSync } from 'node:fs'
import { basename } from 'node:path'
import { setTimeout as delay } from 'node:timers/promises'
import { shareText } from './social-share.mjs'

const segmenter = new Intl.Segmenter(undefined, { granularity: 'grapheme' })
const length = text => Array.from(segmenter.segment(text)).length
const blueskyImageLimit = 2_000_000

export class PlatformResponseError extends Error {
    constructor(platform, operation, status) {
        super(`${platform} ${operation} returned HTTP ${status}`)
        this.status = status
    }
}

function originFor(value, platform) {
    const url = new URL(value)
    if (url.protocol !== 'https:' || url.username || url.password || url.href !== url.origin + '/') {
        throw new Error(`Set a plain HTTPS origin for ${platform}`)
    }
    return url.origin
}

async function jsonRequest(request, platform, origin, path, operation, options = {}) {
    let response
    try {
        response = await request(origin + path, {
            ...options,
            redirect: 'error',
            signal: AbortSignal.timeout(20000),
        })
    } catch {
        throw new Error(`${platform} ${operation} did not return a response`)
    }
    if (!response.ok) throw new PlatformResponseError(platform, operation, response.status)
    try {
        return await response.json()
    } catch {
        throw new Error(`${platform} ${operation} returned invalid JSON`)
    }
}

function checkImages(plan, { maxCount, maxBytes, types, altLimit }) {
    if (plan.images.length > maxCount) throw new Error(`Select at most ${maxCount} images`)
    for (const image of plan.images) {
        if (!types.includes(image.type)) throw new Error(`Unsupported image type: ${image.path}`)
        if (maxBytes !== undefined && statSync(image.file).size > maxBytes) {
            throw new Error(`Selected image exceeds the ${maxBytes}-byte upload limit: ${image.path}`)
        }
        if (altLimit !== undefined && length(image.alt) > altLimit) {
            throw new Error(`Alt text exceeds the ${altLimit}-character limit: ${image.path}`)
        }
    }
}

async function blueskyAttachment(image) {
    const original = readFileSync(image.file)
    if (original.length <= blueskyImageLimit) return { body: original, type: image.type }

    const { default: sharp } = await import('sharp')
    try {
        const source = sharp(original, { animated: true })
        const { pages = 1 } = await source.metadata()
        if (pages === 1) source.autoOrient()
        for (const size of [2048, 1536, 1024, 768, 512]) {
            const body = await source.clone()
                .resize({ width: size, height: size, fit: 'inside', withoutEnlargement: true })
                .webp({ quality: 85 })
                .toBuffer()
            if (body.length <= blueskyImageLimit) return { body, type: 'image/webp' }
        }
    } catch (cause) {
        throw new Error(`Could not compress Bluesky attachment: ${image.path}`, { cause })
    }
    throw new Error(`Could not fit Bluesky attachment within ${blueskyImageLimit} bytes: ${image.path}`)
}

export function blueskyPublisher(env, request = fetch) {
    const rpc = (origin, method, operation, options) =>
        jsonRequest(request, 'Bluesky', origin, '/xrpc/' + method, operation, options)
    let login

    return async plan => {
        const text = shareText(plan)
        if (length(text) > 300 || Buffer.byteLength(text) > 3000) {
            throw new Error('Share text including any blog link exceeds the Bluesky post limit')
        }
        checkImages(plan, {
            maxCount: 4,
            types: ['image/jpeg', 'image/png', 'image/gif', 'image/webp', 'image/avif'],
            altLimit: 1000,
        })
        if (!env.BLUESKY_IDENTIFIER || !env.BLUESKY_APP_PASSWORD) {
            throw new Error('Set the Bluesky identifier and app password')
        }
        const attachments = []
        for (const image of plan.images) {
            attachments.push({ ...await blueskyAttachment(image), alt: image.alt })
        }
        const origin = originFor(env.BLUESKY_SERVICE || 'https://bsky.social', 'Bluesky')
        login ??= rpc(origin, 'com.atproto.server.createSession', 'sign-in', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ identifier: env.BLUESKY_IDENTIFIER, password: env.BLUESKY_APP_PASSWORD }),
        })
        const { did, accessJwt } = await login
        if (!did || !accessJwt) throw new Error('Bluesky sign-in did not return an account session')

        const headers = { Authorization: 'Bearer ' + accessJwt }
        const images = []
        for (const image of attachments) {
            const { blob } = await rpc(origin, 'com.atproto.repo.uploadBlob', 'image upload', {
                method: 'POST',
                headers: { ...headers, 'Content-Type': image.type },
                body: image.body,
            })
            if (!blob) throw new Error('Bluesky did not return an uploaded image')
            images.push({ image: blob, alt: image.alt })
        }

        const record = { $type: 'app.bsky.feed.post', text, createdAt: new Date().toISOString() }
        if (plan.includeLink) {
            record.facets = [{
                index: { byteStart: Buffer.byteLength(plan.text + '\n\n'), byteEnd: Buffer.byteLength(text) },
                features: [{ $type: 'app.bsky.richtext.facet#link', uri: plan.url }],
            }]
        }
        if (images.length) record.embed = { $type: 'app.bsky.embed.images', images }

        return async () => {
            const { uri } = await rpc(origin, 'com.atproto.repo.createRecord', 'post creation', {
                method: 'POST',
                headers: { ...headers, 'Content-Type': 'application/json' },
                body: JSON.stringify({ repo: did, collection: 'app.bsky.feed.post', record }),
            })
            if (typeof uri !== 'string' || !uri.startsWith('at://')) {
                throw new Error('Bluesky did not return a post URI')
            }
            return uri
        }
    }
}

export function mastodonPublisher(env, request = fetch, pause = delay) {
    let instance

    return async plan => {
        if (!env.MASTODON_ORIGIN || !env.MASTODON_ACCESS_TOKEN) {
            throw new Error('Set the Mastodon origin and access token')
        }
        const origin = originFor(env.MASTODON_ORIGIN, 'Mastodon')
        const headers = { Authorization: 'Bearer ' + env.MASTODON_ACCESS_TOKEN }
        const api = (path, operation, options = {}) => jsonRequest(request, 'Mastodon', origin, path, operation, {
            ...options, headers: { ...headers, ...options.headers },
        })

        instance ??= api('/api/v2/instance', 'instance configuration')
        const { configuration } = await instance
        const { statuses, media_attachments: media } = configuration ?? {}
        if (!statuses || (plan.images.length && !media)) {
            throw new Error('Mastodon did not return the required instance limits')
        }
        const text = shareText(plan)
        const textLength = length(plan.text) + (plan.includeLink ? 2 + statuses.characters_reserved_per_url : 0)
        if (textLength > statuses.max_characters) throw new Error('Share text exceeds this Mastodon instance’s limit')
        if (plan.images.length) {
            checkImages(plan, {
                maxCount: statuses.max_media_attachments,
                maxBytes: media.image_size_limit,
                types: media.supported_mime_types,
                altLimit: media.description_limit,
            })
        }

        const mediaIds = []
        for (const image of plan.images) {
            const form = new FormData()
            form.set('file', new Blob([readFileSync(image.file)], { type: image.type }), basename(image.file))
            form.set('description', image.alt)
            let attachment = await api('/api/v2/media', 'image upload', { method: 'POST', body: form })
            if (typeof attachment.id !== 'string' || !attachment.id) {
                throw new Error('Mastodon did not return an attachment ID')
            }
            const id = attachment.id
            for (let attempt = 0; !attachment.url && attempt < 15; attempt++) {
                await pause(1000)
                attachment = await api('/api/v1/media/' + encodeURIComponent(id), 'image processing')
            }
            if (!attachment.url) throw new Error('Mastodon did not finish processing an image')
            mediaIds.push(id)
        }

        return async () => {
            const key = createHash('sha256').update(plan.url).digest('hex')
            const { id } = await api('/api/v1/statuses', 'status creation', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json', 'Idempotency-Key': key },
                body: JSON.stringify({ status: text, media_ids: mediaIds }),
            })
            if (typeof id !== 'string' || !id) throw new Error('Mastodon did not return a status ID')
            return id
        }
    }
}
