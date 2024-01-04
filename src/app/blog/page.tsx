import { readFileSync } from "fs";
import { readdir } from "fs/promises";
import matter from 'gray-matter';

export default async function BlogIndex() {
    const posts = await readdir('pages/posts');
    let fms = posts.map(post => {
        const { data } = matter(readFileSync(`pages/posts/${post}`, 'utf8'));
        return data;
    })
    fms = fms.filter(fm => fm.title && fm.published && fm.timePublished)
    fms.sort((a, b) => {
        return new Date(b.timePublished).getTime() - new Date(a.timePublished).getTime();
    })
    return (<>
        <h1 className="text-4xl mb-6 font-bold">Blog</h1>
        <p className="mb-3">Below are various thoughts on video games, Destiny 2, programming, books and movies, and random self serious thoughts on life.</p>
        <ul className="list-disc list-inside">
            {fms.map(fm => {
                return (<li key={fm.title}>
                    <a href={`/blog/${fm.slug}`} className="hover:underline">{fm.title} <em>&#40;{new Date(fm.timePublished).toDateString()}&#41;</em></a>
                </li>)
            })}
        </ul>
    </>)
}