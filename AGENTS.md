# Agent instructions for jmalexan.com

This is Jonathan's personal site. Its writing, photography, artwork, and visual
design are his creative work. Agents may maintain the software that serves the
site. Creative decisions and changes belong to Jonathan.

## Creative work is read-only

- Treat all of `md/` and `public/images/` as read-only. This includes drafts,
  published posts, the about and projects pages, photos, and illustrations.
  Apply the same protection to creative material wherever it lives, including
  prose and assets embedded in source files and any future content directories.
- Do not write, revise, proofread, translate, summarize, or suggest replacements
  for site content. This covers titles, captions, alt text, descriptions,
  excerpts, and other editorial metadata. Do not generate or edit photography,
  artwork, or other media, even as placeholders.

## Jonathan owns the design

- Jonathan makes all design decisions, including for new pages and features.
  This covers layout, spacing, typography, colors, branding, navigation,
  interaction, motion, responsive behavior, and image presentation.
- Do not propose designs, generate mockups, choose design defaults, or fill in
  unspecified design details. Framework defaults and stock components also
  require direction when they would determine how the site looks or behaves.
- When asked, implement the design Jonathan supplies in components, templates,
  stylesheets, and configuration. If an implementation choice would require a
  design decision he has not made, describe what needs his direction and
  continue any technical work that can proceed independently.
- Do not rename, move, delete, reformat, batch-convert, or otherwise change
  creative files, even as incidental cleanup. Do not change publication status
  or publish creative material on Jonathan's behalf.

## Technical maintenance

- Work on infrastructure, dependencies, build and test tooling, security,
  performance, and site functionality within the requested scope. A file may
  contain both code and creative work. Keep edits to its technical portions and
  preserve the creative material and its intended presentation.
- Inspect creative material only as needed to diagnose technical behavior. Use
  minimal synthetic fixtures for tests that need content. Keep those fixtures
  outside the site's published content and assets.
- If the boundary is unclear or a technical fix requires a creative change,
  identify the affected file or behavior and leave that change to Jonathan.
  Continue any independent technical work.
- Before handing off, review your changes for incidental edits to creative
  material, including changes caused by formatters, scripts, or generators.
  Preserve Jonathan's existing work in the working tree and staging area.

<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

<!-- BEGIN:nextjs-agent-upgrade -->

## Next.js upgrade reminders

Upgrade reminders emitted by this project's installed Next.js CLI during `next dev` or `next build` are part of the `experimental.agentUpgrade` workflow. Follow these reminders' instructions while respecting user instructions declining upgrades.

<!-- END:nextjs-agent-upgrade -->
