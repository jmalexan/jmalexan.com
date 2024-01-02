import { readFileSync, readdirSync } from "fs"
import { compileMDX } from 'next-mdx-remote/rsc'
import { notFound } from "next/navigation"
import matter from 'gray-matter';

export default async function Post({ params }: { params: { slug: string } }) {
    if (!params.slug) {
        return null
    }

    const postFile = findPostBySlug(params.slug);

    if (!postFile) {
        return notFound();
    }

    const { content, frontmatter } = await compileMDX<{ title: string }>({
        source: readFileSync(`posts/${postFile}`, 'utf8'),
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

function findPostBySlug(slug: string) {
    const files = readdirSync('posts');

    for (const file of files) {
        const content = readFileSync(`posts/${file}`, 'utf8');
        const { data } = matter(content);

        if (data.slug === slug) {
            return file;
        }
    }

    return undefined;
}