import { existsSync, readdirSync } from "fs"
import { readFile } from "fs/promises";
import { compileMDX } from 'next-mdx-remote/rsc'
import { notFound } from "next/navigation"

export default async function Post({ params }: { params: { slug: string } }) {
    if (!params.slug) {
        return null
    }

    let fileContents: string | undefined = undefined;
    if (existsSync(`posts/${params.slug}.md`)) {
        fileContents = await readFile(`posts/${params.slug}.md`, 'utf8')
    } else if (existsSync(`posts/${params.slug}.mdx`)) {
        fileContents = await readFile(`posts/${params.slug}.mdx`, 'utf8')
    } else {
        notFound();
    }

    const { content, frontmatter } = await compileMDX<{ title: string }>({
        source: fileContents,
        options: { parseFrontmatter: true },
    })
    return (<>
        <h1>Post: {params.slug}</h1>
        {frontmatter.title && <h2>{frontmatter.title}</h2>}
        {content}
    </>
    )

}

export async function generateStaticParams() {
    const posts = readdirSync('posts').map((fileName) => {
        return {
            slug: fileName.replace(/\.md$|\.mdx$/, ''),
        }
    })

    return posts.map((post) => ({
        slug: post.slug,
    }))
}