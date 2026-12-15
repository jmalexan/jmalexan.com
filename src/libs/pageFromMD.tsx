import MarkdownRenderer from "@/components/markdown-renderer"
import type { Metadata } from "next"
import type { ReactNode } from "react"
import { readFileSync } from "fs"

function firstHeading(source: string): string | undefined {
    const match = /^#\s+(.+?)\s*#*\s*$/m.exec(source)
    return match?.[1].trim()
}

export default function pageFromMD(path: string, canonical: string, renderIntro?: (children: ReactNode) => ReactNode) {
    const source = readFileSync(path, 'utf8')
    const title = firstHeading(source)
    const metadata: Metadata = { title, alternates: { canonical } }
    const Page = () => (
        <div className="markdown"><MarkdownRenderer renderIntro={renderIntro}>{source}</MarkdownRenderer></div>
    )
    return { Page, metadata }
}
