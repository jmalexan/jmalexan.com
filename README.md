This is a [Next.js](https://nextjs.org/) project bootstrapped with [`create-next-app`](https://github.com/vercel/next.js/tree/canary/packages/create-next-app).

## Getting Started

Use the Node.js development shell from `flake.nix` and install dependencies with `npm ci`.

- Run `npm run dev` for local development.
- Run `npm run lint` and `npm run typecheck` to check changes.
- Run `npm run build` to produce the static site in `out/`. Run `npm start` to preview that export locally.

## Learn More

To learn more about Next.js, take a look at the following resources:

- [Next.js Documentation](https://nextjs.org/docs) - learn about Next.js features and API.
- [Learn Next.js](https://nextjs.org/learn) - an interactive Next.js tutorial.

You can check out [the Next.js GitHub repository](https://github.com/vercel/next.js/) - your feedback and contributions are welcome!

## Deployment

GitHub Pages publishes `out/` from successful builds on `main`.

## Components in Markdown pages

Pages loaded through `pageFromMD` (such as About and Projects) can use
registered components without JSX. Use `:current-age[]` in body text to render
Jonathan’s current age. The brackets are part of the syntax. The current age is
prerendered and then kept up to date in the browser without a rebuild.

Register more components in `src/components/markdown-page-components.tsx`.
Inline components use `:name[]`; standalone components use `::name[]` on their
own line. Registry entries can opt into labels and validate named attributes
such as `{variant="compact"}`. Unknown directives, unsupported forms, and invalid
attributes report errors rather than silently dropping content. Keep directives
out of headings so that heading IDs and tables of contents remain stable.
Blog posts do not opt into this registry.

## Date-only post titles

Omit `title` or leave it blank in a post’s front matter to use `timePublished`
as the heading, page title, and link text in post lists. Quote the date to
display it exactly as written, for example:

```yaml
timePublished: "2026-01-02"
```

The date isn’t repeated below the heading or beside the link. The slug and
publication settings work as before.

## Social sharing

Use the `share` fields in [the post template](templates/blog-post.md) to opt in
to automatic sharing on Bluesky or Mastodon. Both `published: true` and the
destination's share flag must be set. Supply social copy in `share.text` and
list any images, in order, in `share.images`. Each selected image must appear in the post so the share can
reuse its alt text. Use `./filename.jpg` for an image in the post folder or an
existing `/images/…` path. Set `share.includeLink: false` to omit the blog URL
from the automatic posts and Discord text. The default is `true`. Instagram's
caption is always the authored `share.text`.

```bash
npm run share -- validate
npm run share -- preview SLUG
npm run share -- manual SLUG OUTPUT_DIRECTORY
```

The interactive preview shows the outgoing text and the selected photos in
posting order. Ghostty and Kitty show inline images, including over SSH when
the terminal type is passed through. Other terminals show the image paths and
alt text. Piped output is JSON.

The validation command checks all posts that opt in to automatic sharing.
Running the manual command for a published post reuses the share text and images, regardless of the automatic
flags. It creates a new directory with ordered image copies, their alt text,
Discord text with the post URL, and the Instagram caption.
These commands make no network requests and do not publish social posts.

### Automatic publishing

The share job runs after Pages deploys `main`. It verifies the deployed revision
and each post URL before posting. Keep `ENABLE_SOCIAL_SHARING` unset until setup
is complete. Set these Actions variables and secrets for the destinations you use:

| Destination | Repository variables | Repository secret |
| --- | --- | --- |
| Bluesky | `BLUESKY_IDENTIFIER` and optionally `BLUESKY_SERVICE` (defaults to `https://bsky.social`) | `BLUESKY_APP_PASSWORD` |
| Mastodon | `MASTODON_ORIGIN`, the instance URL | `MASTODON_ACCESS_TOKEN` with `write:media` and `write:statuses` |

Set `ENABLE_SOCIAL_SHARING` to `true` only when ready for the next production
deploy to share every currently published post you opted in. Image uploads use
the selected files and pass their existing alt text. For Bluesky, oversized
attachments are compressed in memory before upload. Mastodon attachments must
fit the instance's upload limit.

The job records results in `shares.json` on the `social-share-state` branch,
keyed by destination and post slug. A failed destination can retry independently.
An attempt marked `pending` needs review before retrying because the platform
may have accepted it. Check the account first. Update that entry to
`{"status":"posted","id":"PLATFORM_POST_ID"}` if it exists, or remove that
entry if you confirm it was never posted. Then rerun the share job for the
current deployment. Keep the state branch across deploys to avoid repeats.
