import { pathToFileURL } from 'node:url'
import { siteUrl } from '../src/libs/site-url.ts'
import { automaticSharePlans } from './social-share.mjs'
import { blueskyPublisher, mastodonPublisher, PlatformResponseError } from './social-publishers.mjs'
import { openShareState } from './social-state.mjs'

// These status codes are explicit rejections. A timeout, server error, or
// malformed success response leaves the saved attempt pending for review.
const rejected = new Set([400, 401, 403, 404, 413, 415, 422, 429])

export async function publishShares({ plans, state, publishers, checkLive, log = console }) {
    let failures = 0
    for (const plan of plans) {
        for (const platform of plan.destinations) {
            const key = `${platform}:${plan.slug}`
            const existing = state.get(key)
            if (existing?.status === 'posted') continue
            if (existing) {
                log.error(`${key}: Previous attempt needs review before retrying.`)
                failures++
                continue
            }
            try {
                await checkLive(plan)
                const send = await publishers[platform](plan)
                await checkLive(plan)
                state.save(key, { status: 'pending', attemptedAt: new Date().toISOString() })
                let id
                try {
                    id = await send()
                } catch (error) {
                    if (error instanceof PlatformResponseError && rejected.has(error.status)) {
                        state.save(key, undefined)
                    }
                    throw error
                }
                state.save(key, { status: 'posted', id })
                log.log(`${key}: Posted.`)
            } catch (error) {
                const uncertain = state.get(key)?.status === 'pending'
                log.error(`${key}: ${error.message}${uncertain ? ' Check the platform before retrying.' : ''}`)
                failures++
            }
        }
    }
    return failures
}

async function currentDeployment(plan, revision) {
    const marker = new URL('/_deployed-revision.txt', siteUrl)
    marker.searchParams.set('revision', revision)
    const options = { cache: 'no-store', redirect: 'error', signal: AbortSignal.timeout(15000) }
    const deployed = await fetch(marker, options)
    if (!deployed.ok || (await deployed.text()).trim() !== revision) {
        throw new Error('This Pages deployment is not live')
    }

    const page = await fetch(plan.url, { ...options, method: 'HEAD' })
    if (!page.ok || !page.headers.get('content-type')?.startsWith('text/html')) {
        throw new Error('The post URL is not live')
    }
}

async function main(env) {
    if (env.GITHUB_ACTIONS !== 'true' || env.GITHUB_REF !== 'refs/heads/main' ||
        env.ENABLE_SOCIAL_SHARING !== 'true' || !/^[0-9a-f]{40}$/.test(env.GITHUB_SHA ?? '')) {
        throw new Error('Live sharing requires an enabled production Pages workflow')
    }
    const plans = automaticSharePlans()
    if (!plans.length) {
        console.log('No posts opted in to automatic sharing.')
        return
    }
    const failures = await publishShares({
        plans,
        state: openShareState(),
        publishers: { bluesky: blueskyPublisher(env), mastodon: mastodonPublisher(env) },
        checkLive: plan => currentDeployment(plan, env.GITHUB_SHA),
    })
    if (failures) process.exitCode = 1
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
    try {
        await main(process.env)
    } catch (error) {
        console.error(error.message)
        process.exitCode = 1
    }
}
