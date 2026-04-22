import Markdown, { type Components } from 'react-markdown'

function Figure({ src, alt, title }: { src?: string; alt?: string; title?: string }) {
    return (
        <figure className="md-figure">
            {src && <img src={src} alt={alt ?? ''} />}
            {title && <figcaption>{title}</figcaption>}
        </figure>
    )
}

const components: Components = {
    p({ node, children }) {
        const kids = node?.children ?? []
        const nonWhitespace = kids.filter(
            (c) => !(c.type === 'text' && /^\s*$/.test(c.value))
        )
        const allImages =
            nonWhitespace.length > 0 &&
            nonWhitespace.every((c) => c.type === 'element' && c.tagName === 'img')
        if (!allImages) {
            return <p>{children}</p>
        }
        return (
            <div className="md-gallery">
                {nonWhitespace.map((c, i) => {
                    if (c.type !== 'element') return null
                    const { src, alt, title } = c.properties as {
                        src?: string
                        alt?: string
                        title?: string
                    }
                    return <Figure key={i} src={src} alt={alt} title={title} />
                })}
            </div>
        )
    },
}

export default function MarkdownRenderer({ children }: { children: string }) {
    return <Markdown components={components}>{children}</Markdown>
}
