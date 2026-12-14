import { findPosts, postImages, postPath, readPost } from "@/libs/posts"
import { galleryImageDimensions } from "@/libs/gallery-thumbnails"
import MarkdownRenderer from "@/components/markdown-renderer"
import { notFound } from "next/navigation"
import type { Metadata } from "next";

function loadPost(slug: string) {
    const post = findPosts().get(slug);
    if (!post) return undefined;
    return { ...readPost(post.path), directory: post.directory };
}

export async function generateMetadata({ params }: PageProps<"/blog/[slug]">): Promise<Metadata> {
    const { slug } = await params;
    const post = slug ? loadPost(slug) : undefined;
    if (!post) return {};
    return {
        title: post.data.title as string | undefined,
        alternates: { canonical: postPath(slug) },
    };
}

export default async function Post({ params }: PageProps<"/blog/[slug]">) {
    const { slug } = await params;
    if (!slug) {
        return null
    }

    const post = loadPost(slug);

    if (!post) {
        return notFound();
    }

    const { data: frontmatter, content, directory } = post;
    const localImages = directory ? new Map(await Promise.all(postImages(directory).map(async image => {
        const encoded = encodeURIComponent(image.name);
        const { width, height } = await galleryImageDimensions(directory, image.name);
        return [encoded, {
            src: `${postPath(slug)}media/${encoded}`,
            aspectRatio: width && height ? width / height : undefined,
            thumbnailWidth: image.type === 'image/jpeg' ? width : undefined,
        }] as const;
    }))) : undefined;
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
