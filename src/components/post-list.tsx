import Link from "next/link";
import { listedPosts, postPath } from "@/libs/posts";

export default function PostList({ maxItems, andMore = false, prefetch }: {
    maxItems?: number;
    andMore?: boolean;
    prefetch?: boolean;
}) {
    const all = listedPosts();
    const visible = all.slice(0, maxItems ?? all.length);
    return (<>
        <ul className="list-disc list-inside">
            {visible.map(fm => {
                return (<li key={fm.slug}>
                    <Link href={postPath(fm.slug)} prefetch={prefetch} className="hover:underline">{fm.title} <em>&#40;{new Date(fm.timePublished).toDateString()}&#41;</em></Link>
                </li>)
            })}
            {andMore && all.length > 5 && <li><Link href="/blog" className="hover:underline">and more...</Link></li>}
        </ul>
    </>)
}