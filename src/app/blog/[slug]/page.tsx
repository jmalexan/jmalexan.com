import { findPosts, postImages, readPost } from "@/libs/posts"
import MarkdownRenderer from "@/components/markdown-renderer"
import { notFound } from "next/navigation"
import type { Metadata } from "next";

function loadPost(slug: string) {
    const post = findPosts().get(slug);
    if (!post) return undefined;
    return { ...readPost(post.path), directory: post.directory };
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

    const { data: frontmatter, content, directory } = post;
    const localImages = directory ? new Map(postImages(directory).map(({ name }) => {
        const encoded = encodeURIComponent(name);
        return [encoded, `/blog/${encodeURIComponent(slug)}/media/${encoded}`];
    })) : undefined;
    return (<>
        {frontmatter.title && <h1 className="text-4xl mb-1 font-bold">{frontmatter.title}</h1>}
        {frontmatter.timePublished && <p className="mb-3"><em>{new Date(frontmatter.timePublished).toDateString()}</em></p>}
        <div className="markdown">
            <MarkdownRenderer localImages={localImages}>{content}</MarkdownRenderer>
        </div>
    </>
    )

}

export async function generateStaticParams() {
    return Array.from(findPosts().keys()).map(slug => ({ slug }));
}
