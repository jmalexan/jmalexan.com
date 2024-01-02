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
        <h1>Blog</h1>
        <ul>
            {fms.map(fm => {
                return (<li key={fm.title}>
                    <a href={`/blog/${fm.slug}`}>{fm.title}</a>
                </li>)
            })}
        </ul>
    </>)
}