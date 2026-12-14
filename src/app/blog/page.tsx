import PostList from "@/components/post-list";
import type { Metadata } from "next";

// @next-codemod-ignore Cache Components adoption: this segment temporarily allows blocking.
// Remove this opt-out after verifying the segment passes validation without it.
// See: https://nextjs.org/docs/app/guides/migrating-to-cache-components
export const instant = false;

export const metadata: Metadata = {
    title: "Blog",
}

export default function BlogIndex() {
    return (<>
        <h1 className="text-4xl mb-6 font-bold">Blog</h1>
        <p className="mb-3">Below are various thoughts on video games, Destiny 2, programming, books and movies, and random self serious thoughts on life.</p>
        <PostList />
    </>)
}