# Methods & Tutorials (MDX)

Place `.mdx` files in this directory to publish tutorials and methods on `/methods` and automatically announce them in `/rss.xml`.

## Frontmatter format

```mdx
---
title: Your tutorial title
date: 2026-12-07
summary: Short one-line summary shown in the list and RSS feed.
tags: [android, workflow]
lang: bn
draft: false
---

Write your tutorial content here.
```

Notes:
- Files with `draft: true` are excluded from both `/methods` and `/rss.xml`.
- When no `.mdx` files exist in this directory, `/methods` shows an honest Bengali "coming soon" state and `/rss.xml` serves a valid feed with zero items.
