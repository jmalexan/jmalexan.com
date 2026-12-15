import assert from 'node:assert/strict'
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import test from 'node:test'
import matter from 'gray-matter'
import { listedPosts, postHeading, postPath } from '../src/libs/posts.ts'

test('an omitted title falls back to the quoted date and omits the date line', () => {
    const { data } = matter('---\ntimePublished: "1-2-2026"\n---\n')
    const { title, dateLine } = postHeading(data)
    assert.equal(title, '1-2-2026')
    assert.equal(dateLine, undefined)
})

test('a blank title falls back to an unquoted YAML date', () => {
    const { data } = matter('---\ntitle: ""\ntimePublished: 2026-01-02\n---\n')
    assert.equal(postHeading(data).title, '2026-01-02')
})

test('normal headings still display their title and separate date', () => {
    const { title, dateLine } = postHeading({ title: 'Example', timePublished: '2026-01-02' })
    assert.equal(title, 'Example')
    assert.equal(dateLine, new Date('2026-01-02').toDateString())
})

test('published date-only posts are listed by date under their existing slug', () => {
    const original = process.cwd()
    const root = mkdtempSync(join(tmpdir(), 'post-list-'))
    try {
        const posts = join(root, 'md', 'posts')
        mkdirSync(posts, { recursive: true })
        writeFileSync(join(posts, 'example.md'), '---\ntitle: Example\npublished: true\ntimePublished: 2026-01-01\n---\n')
        writeFileSync(join(posts, 'date-entry.md'), '---\npublished: true\ntimePublished: 2026-01-02\n---\n')
        writeFileSync(join(posts, 'draft.md'), '---\npublished: false\ntimePublished: 2026-01-03\n---\n')
        process.chdir(root)
        const postsByDate = listedPosts()
        assert.deepEqual(postsByDate.map(({ slug, title }) => [postPath(slug), title]), [
            ['/blog/date-entry/', '2026-01-02'],
            ['/blog/example/', 'Example'],
        ])
        assert.equal(postsByDate[0].dateLine, undefined)
    } finally {
        process.chdir(original)
        rmSync(root, { recursive: true, force: true })
    }
})
