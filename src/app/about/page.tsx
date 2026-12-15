import { Children, type ReactNode } from 'react'
import CurrentAge from '@/components/current-age'
import { ageOn } from '@/libs/age'
import pageFromMD from "@/libs/pageFromMD"

function renderIntro(children: ReactNode) {
    // Replace only the age in the intro, without editing the Markdown source.
    return Children.map(children, child => {
        if (typeof child !== 'string') return child
        const match = /\b\d+(?= year old\b)/.exec(child)
        if (!match) return child
        return <>{child.slice(0, match.index)}<CurrentAge initialAge={ageOn(new Date())} />{child.slice(match.index + match[0].length)}</>
    })
}

const { Page, metadata } = pageFromMD("md/about.md", "/about/", renderIntro)
export { metadata }
export default Page
