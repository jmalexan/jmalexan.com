import CurrentAge from '@/components/current-age'
import { ageOn } from '@/libs/age'
import { createMarkdownDirectives, type DirectiveRegistry } from '@/libs/markdown-directives'

function CurrentAgeDirective() {
    return <CurrentAge initialAge={ageOn(new Date())} />
}

const registry: DirectiveRegistry = new Map([
    ['current-age', { form: 'inline', component: CurrentAgeDirective }],
])

export const markdownPageComponents = createMarkdownDirectives(registry)
