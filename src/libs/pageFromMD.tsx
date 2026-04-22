import MarkdownRenderer from "@/components/markdown-renderer"
import { readFileSync } from "fs"

export default function pageFromMD(path: string) {
    return () => {
        const source = readFileSync(path, 'utf8')
        return (<div className="markdown"><MarkdownRenderer>{source}</MarkdownRenderer></div>)
    }
}
