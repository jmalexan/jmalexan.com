import { execFileSync } from 'node:child_process'

const ref = 'refs/heads/social-share-state'
const file = 'shares.json'

function git(args, input) {
    return execFileSync('git', args, {
        input,
        encoding: 'utf8',
        stdio: ['pipe', 'pipe', 'pipe'],
    }).trim()
}

export function openShareState() {
    let head = git(['ls-remote', '--heads', 'origin', ref]).split(/\s+/, 1)[0]
    if (head) {
        git(['fetch', '--no-tags', 'origin', ref])
        head = git(['rev-parse', 'FETCH_HEAD'])
    }
    let entries = new Map(head ? Object.entries(JSON.parse(git(['show', `${head}:${file}`]))) : [])

    return {
        get: key => entries.get(key),
        save(key, value) {
            const updated = new Map(entries)
            if (value) updated.set(key, value)
            else updated.delete(key)

            const blob = git(['hash-object', '-w', '--stdin'], JSON.stringify(Object.fromEntries(updated), null, 2) + '\n')
            const tree = git(['mktree'], `100644 blob ${blob}\t${file}\n`)
            const parent = head ? ['-p', head] : []
            const commit = git([
                '-c', 'user.name=github-actions[bot]',
                '-c', 'user.email=41898282+github-actions[bot]@users.noreply.github.com',
                'commit-tree', tree, ...parent, '-m', 'Record blog sharing progress',
            ])
            git(['push', `--force-with-lease=${ref}:${head}`, 'origin', `${commit}:${ref}`])
            head = commit
            entries = updated
        },
    }
}
