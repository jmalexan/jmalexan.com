import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { randomBytes } from 'node:crypto'
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import test from 'node:test'
import sharp from 'sharp'
import { blueskyPublisher, mastodonPublisher, PlatformResponseError } from './social-publishers.mjs'
import { openShareState } from './social-state.mjs'
import { publishShares } from './publish-social.mjs'
import { shareText } from './social-share.mjs'

const plan = {
    slug: 'fixture',
    text: 'Fixture ✨',
    url: 'https://jmalexan.com/blog/fixture/',
    includeLink: false,
    images: [],
    destinations: ['bluesky', 'mastodon'],
}

test('Bluesky includes the link only when requested and uses UTF-8 facet offsets', async () => {
    const records = []
    const prepare = blueskyPublisher({ BLUESKY_IDENTIFIER: 'example.test', BLUESKY_APP_PASSWORD: 'fixture' },
        async (url, options) => {
            if (url.endsWith('createSession')) return Response.json({ did: 'did:plc:fixture', accessJwt: 'fixture' })
            assert.ok(url.endsWith('createRecord'))
            records.push(JSON.parse(options.body).record)
            return Response.json({ uri: 'at://did:plc:fixture/app.bsky.feed.post/fixture' })
        })

    await (await prepare(plan))()
    await (await prepare({ ...plan, includeLink: true }))()

    assert.equal(records[0].text, plan.text)
    assert.equal(records[0].facets, undefined)
    assert.equal(records[1].text, shareText({ ...plan, includeLink: true }))
    const { byteStart, byteEnd } = records[1].facets[0].index
    assert.equal(Buffer.from(records[1].text).subarray(byteStart, byteEnd).toString(), plan.url)
})

test('Bluesky compresses oversized uploads and preserves small uploads and alt text', async t => {
    const directory = mkdtempSync(join(tmpdir(), 'bluesky-share-test-'))
    t.after(() => rmSync(directory, { recursive: true, force: true }))
    const large = join(directory, 'large.png')
    const small = join(directory, 'small.png')
    await sharp(randomBytes(900 * 900 * 3), { raw: { width: 900, height: 900, channels: 3 } })
        .png().toFile(large)
    await sharp({ create: { width: 1, height: 1, channels: 3, background: '#fff' } })
        .png().toFile(small)
    const original = readFileSync(large)
    assert.ok(original.length > 2_000_000)

    const uploads = []
    const prepare = blueskyPublisher({ BLUESKY_IDENTIFIER: 'example.test', BLUESKY_APP_PASSWORD: 'fixture' },
        async (url, options) => {
            if (url.endsWith('createSession')) return Response.json({ did: 'did:plc:fixture', accessJwt: 'fixture' })
            if (url.endsWith('uploadBlob')) {
                uploads.push([options.headers['Content-Type'], options.body])
                return Response.json({ blob: { ref: uploads.length } })
            }
            const { images } = JSON.parse(options.body).record.embed
            assert.deepEqual(images.map(image => image.alt), ['Large fixture', 'Small fixture'])
            return Response.json({ uri: 'at://did:plc:fixture/app.bsky.feed.post/fixture' })
        })

    await (await prepare({ ...plan, images: [
        { file: large, path: 'large.png', type: 'image/png', alt: 'Large fixture' },
        { file: small, path: 'small.png', type: 'image/png', alt: 'Small fixture' },
    ] }))()
    assert.equal(uploads[0][0], 'image/webp')
    assert.ok(uploads[0][1].length <= 2_000_000)
    const { width, height, format } = await sharp(uploads[0][1]).metadata()
    assert.deepEqual({ width, height, format }, { width: 900, height: 900, format: 'webp' })
    assert.deepEqual(uploads[1], ['image/png', readFileSync(small)])
    assert.deepEqual(readFileSync(large), original)
})

test('Mastodon waits for media and posts with alt text and an idempotency key', async () => {
    const file = join(mkdtempSync(join(tmpdir(), 'mastodon-share-test-')), 'fixture.jpg')
    writeFileSync(file, 'fixture bytes')
    const steps = []
    const prepare = mastodonPublisher({ MASTODON_ORIGIN: 'https://example.test', MASTODON_ACCESS_TOKEN: 'fixture' },
        async (url, options) => {
            const { pathname } = new URL(url)
            steps.push(pathname)
            if (pathname === '/api/v2/instance') {
                return Response.json({ configuration: {
                    statuses: { max_characters: 500, max_media_attachments: 4, characters_reserved_per_url: 23 },
                    media_attachments: { image_size_limit: 1000, supported_mime_types: ['image/jpeg'] },
                } })
            }
            if (pathname === '/api/v2/media') {
                assert.equal(options.body.get('description'), 'Fixture alt')
                assert.equal(await options.body.get('file').text(), 'fixture bytes')
                return Response.json({ id: 'image', url: null }, { status: 202 })
            }
            if (pathname === '/api/v1/media/image') return Response.json({ id: 'image', url: 'https://example.test/m' })
            assert.equal(pathname, '/api/v1/statuses')
            assert.match(options.headers['Idempotency-Key'], /^[a-f0-9]{64}$/)
            assert.deepEqual(JSON.parse(options.body), { status: plan.text, media_ids: ['image'] })
            return Response.json({ id: 'status' })
        }, async () => {})

    const send = await prepare({ ...plan, images: [{ file, alt: 'Fixture alt', type: 'image/jpeg' }] })
    assert.equal(await send(), 'status')
    assert.deepEqual(steps, ['/api/v2/instance', '/api/v2/media', '/api/v1/media/image', '/api/v1/statuses'])
})

test('a definitive failure retries only the failed destination', async () => {
    const records = new Map()
    const attempts = []
    const state = {
        get: key => records.get(key),
        save: (key, value) => value ? records.set(key, value) : records.delete(key),
    }
    const run = () => publishShares({
        plans: [plan], state, checkLive: async () => {}, log: { log() {}, error() {} },
        publishers: {
            bluesky: async () => async () => {
                attempts.push('bluesky')
                assert.equal(records.get('bluesky:fixture').status, 'pending')
                return 'at://posted'
            },
            mastodon: async () => async () => {
                attempts.push('mastodon')
                if (attempts.length === 2) throw new PlatformResponseError('Mastodon', 'post', 429)
                return 'posted'
            },
        },
    })

    assert.equal(await run(), 1)
    assert.equal(records.has('mastodon:fixture'), false)
    assert.equal(await run(), 0)
    assert.deepEqual(attempts, ['bluesky', 'mastodon', 'mastodon'])
})

test('an ambiguous result remains pending and cannot send again', async () => {
    const records = new Map()
    let sent = 0
    const options = {
        plans: [{ ...plan, destinations: ['mastodon'] }],
        state: { get: key => records.get(key), save: (key, value) => records.set(key, value) },
        checkLive: async () => {},
        log: { log() {}, error() {} },
        publishers: { mastodon: async () => async () => {
            sent++
            throw new Error('No response')
        } },
    }
    assert.equal(await publishShares(options), 1)
    assert.equal(await publishShares(options), 1)
    assert.equal(records.get('mastodon:fixture').status, 'pending')
    assert.equal(sent, 1)
})

test('a stale Pages deployment never sends a share', async () => {
    const fail = () => assert.fail('A stale deployment must not upload, post, or save state')
    const result = await publishShares({
        plans: [plan],
        state: { get: () => undefined, save: fail },
        checkLive: async () => { throw new Error('Old deployment') },
        publishers: { bluesky: fail, mastodon: fail },
        log: { log() {}, error() {} },
    })
    assert.equal(result, 2)
})

test('the Git ledger persists attempts and rejects a state race', () => {
    const originalDirectory = process.cwd()
    const directory = mkdtempSync(join(tmpdir(), 'social-ledger-test-'))
    const repository = join(directory, 'client')
    const remote = join(directory, 'remote.git')
    const git = (...args) => execFileSync('git', args, { stdio: 'pipe' })
    git('init', '-q', '--bare', remote)
    git('init', '-q', repository)
    git('-C', repository, 'remote', 'add', 'origin', remote)

    try {
        process.chdir(repository)
        const writer = openShareState()
        const stale = openShareState()
        writer.save('mastodon:fixture', { status: 'pending' })
        assert.throws(() => stale.save('bluesky:fixture', { status: 'pending' }))
        const reader = openShareState()
        assert.deepEqual(reader.get('mastodon:fixture'), { status: 'pending' })
        reader.save('mastodon:fixture', { status: 'posted', id: 'fixture' })
        assert.deepEqual(openShareState().get('mastodon:fixture'), { status: 'posted', id: 'fixture' })
    } finally {
        process.chdir(originalDirectory)
    }
})
