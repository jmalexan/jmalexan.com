import Markdown, { defaultUrlTransform, type Components } from 'react-markdown'
import PhotoGallery from './photo-gallery'

type Heading = { level: number; text: string; slug: string }
type LocalImage = { src: string; aspectRatio?: number; thumbnailWidth?: number }

function slugify(text: string): string {
    return text
        .toLowerCase()
        .trim()
        .replace(/[^\w\s-]/g, '')
        .replace(/\s+/g, '-')
}

const NO_TOC_MARKER = /<!--\s*no-toc\s*-->/i
const HTML_COMMENT = /<!--[\s\S]*?(?:-->|$)/g

function extractHeadings(source: string): Heading[] {
    const headings: Heading[] = []
    const seen = new Map<string, number>()
    let inFence = false
    let inComment = false
    for (const rawLine of source.split('\n')) {
        if (inComment) {
            if (rawLine.includes('-->')) inComment = false
            continue
        }
        if (/^```/.test(rawLine)) {
            inFence = !inFence
            continue
        }
        if (inFence) continue
        if (/^ {0,3}<!--/.test(rawLine)) {
            inComment = !rawLine.includes('-->')
            continue
        }
        const match = /^(#{1,6})\s+(.+?)\s*#*\s*$/.exec(rawLine)
        if (!match) continue
        if (NO_TOC_MARKER.test(match[2])) continue
        const level = match[1].length
        const text = match[2].replace(HTML_COMMENT, '').trim()
        const base = slugify(text) || 'section'
        const count = seen.get(base) ?? 0
        seen.set(base, count + 1)
        const slug = count === 0 ? base : `${base}-${count}`
        headings.push({ level, text, slug })
    }
    return headings
}

type MarkdownNode = { type: string; value?: string; children?: MarkdownNode[] }

function remarkHideComments() {
    function hideComments(node: MarkdownNode) {
        if (!node.children) return
        node.children = node.children.filter(child => {
            if (child.type === 'html' && child.value?.trimStart().startsWith('<!--')) {
                child.value = child.value.replace(HTML_COMMENT, '')
                return Boolean(child.value.trim())
            }
            hideComments(child)
            return true
        })
    }
    return hideComments
}

function buildToc(headings: Heading[]): string {
    if (headings.length === 0) return ''
    const minLevel = Math.min(...headings.map((h) => h.level))
    return headings
        .map((h) => `${'  '.repeat(h.level - minLevel)}- [${h.text}](#${h.slug})`)
        .join('\n')
}

const GAP_SENTINEL = '{{MD_GAP}}'

function preprocess(source: string, headings: Heading[]): string {
    const toc = buildToc(headings)
    let out = source.replace(/\{\{TOC\}\}/g, toc)
    out = out.replace(/^(#{1,6}\s+.*?)\s*<!--\s*no-toc\s*-->\s*$/gim, '$1')
    out = out.replace(/\n[ \t]*\n[ \t]*\n+/g, `\n\n${GAP_SENTINEL}\n\n`)
    return out
}

function extractText(node: unknown): string {
    if (!node || typeof node !== 'object') return ''
    const n = node as { type?: string; value?: string; children?: unknown[] }
    if (n.type === 'text') return n.value ?? ''
    if (Array.isArray(n.children)) return n.children.map(extractText).join('')
    return ''
}

type RenderIntro = (children: React.ReactNode) => React.ReactNode

function makeComponents(headings: Heading[], imagesBySrc: ReadonlyMap<string, LocalImage>, renderIntro?: RenderIntro): Components {
    const bySlug = (() => {
        const m = new Map<string, string[]>()
        for (const h of headings) {
            const arr = m.get(h.text) ?? []
            arr.push(h.slug)
            m.set(h.text, arr)
        }
        return m
    })()
    const cursor = new Map<string, number>()
    let introRendered = false

    const heading = (Tag: 'h1' | 'h2' | 'h3' | 'h4' | 'h5' | 'h6') => {
        const Component = ({ node, children }: { node?: unknown; children?: React.ReactNode }) => {
            const text = extractText(node).trim()
            const slugs = bySlug.get(text) ?? []
            const i = cursor.get(text) ?? 0
            cursor.set(text, i + 1)
            const id = slugs[i]
            return <Tag id={id}>{children}</Tag>
        }
        Component.displayName = `Md${Tag.toUpperCase()}`
        return Component
    }

    return {
        h1: heading('h1'),
        h2: heading('h2'),
        h3: heading('h3'),
        h4: heading('h4'),
        h5: heading('h5'),
        h6: heading('h6'),
        p({ node, children }) {
            const kids = node?.children ?? []
            if (
                kids.length === 1 &&
                kids[0].type === 'text' &&
                kids[0].value.trim() === GAP_SENTINEL
            ) {
                return <div className="md-gap" aria-hidden="true" />
            }
            const nonWhitespace = kids.filter(
                (c) => !(c.type === 'text' && /^\s*$/.test(c.value))
            )
            const allImages =
                nonWhitespace.length > 0 &&
                nonWhitespace.every((c) => c.type === 'element' && c.tagName === 'img')
            if (!allImages) {
                if (renderIntro && !introRendered) {
                    introRendered = true
                    return <p>{renderIntro(children)}</p>
                }
                return <p>{children}</p>
            }
            return <PhotoGallery photos={nonWhitespace.flatMap(child => {
                if (child.type !== 'element') return []
                const { src, alt } = child.properties
                return [{
                    src: typeof src === 'string' ? src : undefined,
                    alt: typeof alt === 'string' ? alt : undefined,
                    ...(typeof src === 'string' ? imagesBySrc.get(src) : undefined),
                }]
            })} />
        },
    }
}

export default function MarkdownRenderer({ children, localImages, renderIntro }: {
    children: string
    localImages?: ReadonlyMap<string, LocalImage>
    renderIntro?: RenderIntro
}) {
    const headings = extractHeadings(children)
    const processed = preprocess(children, headings)
    const imagesBySrc = new Map<string, LocalImage>()
    localImages?.forEach(image => imagesBySrc.set(image.src, image))
    const components = makeComponents(headings, imagesBySrc, renderIntro)
    return (
        <Markdown components={components} remarkPlugins={[remarkHideComments]} urlTransform={(url, key, node) => {
            if (node.tagName === 'img' && key === 'src' && url.startsWith('./')) {
                return localImages?.get(url.slice(2))?.src ?? defaultUrlTransform(url)
            }
            return defaultUrlTransform(url)
        }}>
            {processed}
        </Markdown>
    )
}
