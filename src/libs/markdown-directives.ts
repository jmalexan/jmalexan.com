import type { Heading, Root, RootContent } from 'mdast'
import { createElement, type ComponentType, type ReactNode } from 'react'
import type { Components, ExtraProps, Options } from 'react-markdown'
import remarkDirective from 'remark-directive'

type DirectiveProps = {
    attributes: Readonly<Record<string, string>>
    children?: ReactNode
}

type Directive = {
    form: 'inline' | 'block'
    component: ComponentType<DirectiveProps>
    attributes?: Readonly<Record<string, (value: string) => boolean>>
    allowLabel?: boolean
}

export type DirectiveRegistry = ReadonlyMap<string, Directive>

const tagName = (name: string) => `md-directive-${name}`
// Keep validated props separate from HTML attributes interpreted by react-markdown.
const attributeName = (name: string) => `data-md-prop-${name}`

export function createMarkdownDirectives(registry: DirectiveRegistry) {
    function remarkRegisteredDirectives() {
        function visit(node: Root | RootContent, heading?: Heading) {
            if (node.type === 'textDirective' || node.type === 'leafDirective' || node.type === 'containerDirective') {
                const { name } = node
                const fail: (message: string) => never = message => {
                    throw new Error(`Markdown directive ${name} (line ${node.position?.start.line ?? '?'}): ${message}`)
                }
                const entry = registry.get(name)
                if (!entry) fail('not registered')
                if (heading) fail('not supported in headings')
                const expected = entry.form === 'inline' ? 'textDirective' : 'leafDirective'
                if (node.type !== expected) fail(`expected ${entry.form} syntax`)
                if (!entry.allowLabel && node.children.length > 0) fail('labels are not supported')

                const validators = entry.attributes
                const attributes = Object.entries(node.attributes ?? {}).map(([key, value]) => {
                    if (!validators || !Object.hasOwn(validators, key)) fail(`unexpected attribute ${key}`)
                    if (typeof value !== 'string' || !validators[key](value)) fail(`invalid value for ${key}`)
                    return [attributeName(key), value]
                })
                node.data = { ...node.data, hName: tagName(name), hProperties: Object.fromEntries(attributes) }
            }
            if ('children' in node) {
                for (const child of node.children) visit(child, node.type === 'heading' ? node : heading)
            }
        }
        return (tree: Root) => visit(tree)
    }

    const components = Object.fromEntries(Array.from(registry, ([name, entry]) => {
        const attributeKeys = Object.keys(entry.attributes ?? {})
        const render = ({ node, children }: ExtraProps & { children?: ReactNode }) => {
            const attributes = Object.fromEntries(attributeKeys.flatMap(key => {
                const value = node?.properties[attributeName(key)]
                return typeof value === 'string' ? [[key, value]] : []
            }))
            return createElement(entry.component, { attributes }, children)
        }
        return [tagName(name), render]
    })) as Components

    const remarkPlugins: NonNullable<Options['remarkPlugins']> = [remarkDirective, remarkRegisteredDirectives]
    return { components, remarkPlugins }
}
