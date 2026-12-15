import assert from 'node:assert/strict'
import test from 'node:test'
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import Markdown from 'react-markdown'
import { createMarkdownDirectives } from '../src/libs/markdown-directives.ts'

const options = createMarkdownDirectives(new Map([
    ['number', { form: 'inline', component: () => 42 }],
    ['fixture', {
        form: 'block',
        attributes: { variant: value => value === 'test' },
        allowLabel: true,
        component: ({ attributes, children }) => createElement('div', { 'data-variant': attributes.variant }, children),
    }],
]))

function render(source) {
    return renderToStaticMarkup(createElement(Markdown, options, source))
}

test('renders an inline directive without breaking the paragraph', () => {
    assert.equal(render('Value: :number[] units.'), '<p>Value: 42 units.</p>')
})

test('renders a standalone directive with validated attributes and a Markdown label', () => {
    assert.equal(render('::fixture[**Label**]{variant="test"}'), '<div data-variant="test"><strong>Label</strong></div>')
})

test('rejects unknown directives, unsupported placement, labels, and attributes', () => {
    assert.throws(() => render(':missing[]'), /not registered/)
    assert.throws(() => render('::number[]'), /expected inline syntax/)
    assert.throws(() => render(':::fixture\nText\n:::'), /expected block syntax/)
    assert.throws(() => render('# Value: :number[]'), /not supported in headings/)
    assert.throws(() => render(':number[label]'), /labels are not supported/)
    assert.throws(() => render('::fixture[]{variant="invalid"}'), /invalid value for variant/)
    assert.throws(() => render('::fixture[]{toString="test"}'), /unexpected attribute/)
})

test('does not instantiate components from code, HTML, or comments', () => {
    assert.equal(render('`:number[]`'), '<p><code>:number[]</code></p>')
    assert.equal(render('```\n:number[]\n```'), '<pre><code>:number[]\n</code></pre>')
    assert.equal(render('<md-directive-number></md-directive-number>'), '<p>&lt;md-directive-number&gt;&lt;/md-directive-number&gt;</p>')
    assert.doesNotMatch(render('<!-- :missing[] -->'), /42/)
})
