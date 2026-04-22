import Markdown from 'react-markdown'
import { readFileSync } from "fs"

export default function pageFromMD(path: string) {
    return () => {
        const source = readFileSync(path, 'utf8')
        return (<div className="markdown"><Markdown>{source}</Markdown></div>)
    }
}