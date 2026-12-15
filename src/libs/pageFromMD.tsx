import MarkdownRenderer from "@/components/markdown-renderer"
import { markdownPageComponents } from "@/components/markdown-page-components"
import type { Metadata } from "next"
import { readFileSync } from "fs"

function firstHeading(source: string): string | undefined {
    const match = /^#\s+(.+?)\s*#*\s*$/m.exec(source)
    return match?.[1].trim()
}

export default function pageFromMD(path: string, canonical: string) {
    const source = readFileSync(path, 'utf8')
    const title = firstHeading(source)
    const metadata: Metadata = { title, alternates: { canonical } }
    const Page = () => (
        <div className="markdown">
            <MarkdownRenderer directives={markdownPageComponents}>{source}</MarkdownRenderer>
        </div>
    )
    return { Page, metadata }
}
