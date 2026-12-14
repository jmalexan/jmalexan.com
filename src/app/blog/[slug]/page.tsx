import { existsSync, readFileSync, readdirSync } from "fs"
import MarkdownRenderer from "@/components/markdown-renderer"
import { notFound } from "next/navigation"
import matter from 'gray-matter';
import type { Metadata } from "next";

// @next-codemod-ignore Cache Components adoption: this segment temporarily allows blocking.
// Remove this opt-out after verifying the segment passes validation without it.
// See: https://nextjs.org/docs/app/guides/migrating-to-cache-components
export const instant = false;

function loadPost(slug: string) {
    const postFile = findPostBySlug(slug);
    if (!postFile) return undefined;
    return matter(readFileSync(`md/posts/${postFile}`, 'utf8'));
}

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
    const { slug } = await params;
    const post = slug ? loadPost(slug) : undefined;
    if (!post?.data.title) return {};
    return { title: post.data.title as string };
}

export default async function Post({ params }: { params: Promise<{ slug: string }> }) {
    const { slug } = await params;
    if (!slug) {
        return null
    }

    const post = loadPost(slug);

    if (!post) {
        return notFound();
    }

    const { data: frontmatter, content } = post;
    return (<>
        {frontmatter.title && <h1 className="text-4xl mb-1 font-bold">{frontmatter.title}</h1>}
        {frontmatter.timePublished && <p className="mb-3"><em>{new Date(frontmatter.timePublished).toDateString()}</em></p>}
        <div className="markdown">
            <MarkdownRenderer>{content}</MarkdownRenderer>
        </div>
    </>
    )

}

export async function generateStaticParams() {
    return readdirSync('md/posts').map((fileName) => ({
        slug: fileName.replace(/\.md$|\.mdx$/, ''),
    }));
}

function findPostBySlug(slug: string) {
    for (const ext of ['md', 'mdx']) {
        const file = `${slug}.${ext}`;
        if (existsSync(`md/posts/${file}`)) {
            return file;
        }
    }
    return undefined;
}
