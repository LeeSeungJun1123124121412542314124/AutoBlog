# Comment System Design Document

## Overview

File-based comment system for wp-auto-blog. Supports anonymous commenting with nickname + 4-digit password, single-level replies, and admin management. No external DB required.

## Architecture

### Data Flow

```
Browser (Client Component)
  |
  v
Next.js API Routes (/api/comments/[slug], /api/admin/comments)
  |
  v
Comment Utility Library (src/lib/comments.ts)
  |
  v
File System (content/comments/{slug}.json)
```

### Data Model

```json
// content/comments/{slug}.json
{
  "comments": [
    {
      "id": "uuid-v4",
      "nickname": "string (1-20 chars, XSS-escaped)",
      "passwordHash": "sha256(password)",
      "content": "string (1-500 chars, XSS-escaped)",
      "parentId": "uuid | null",
      "createdAt": "ISO-8601",
      "ipHash": "sha256(ip)"
    }
  ]
}
```

### Security

| Concern | Solution |
|---------|----------|
| XSS | Escape `<>&"'` in nickname and content before storage |
| Password | SHA-256 hash, never store raw |
| IP Privacy | SHA-256 hash of IP for spam check only |
| Spam | 10-second cooldown per IP hash |
| Path Traversal | Validate slug has no `/`, `\`, or `..` |
| Admin Auth | `X-Admin-Secret` header with shared secret |

### API Design

| Method | Route | Auth | Body/Params |
|--------|-------|------|-------------|
| GET | `/api/comments/[slug]` | None | - |
| POST | `/api/comments/[slug]` | None | `{nickname, password, content, parentId?}` |
| DELETE | `/api/comments/[slug]/[commentId]` | Password or Admin | `{password?}`, Header: `X-Admin-Secret` |
| GET | `/api/admin/comments` | Admin | Header: `X-Admin-Secret` |
| DELETE | `/api/admin/comments/[slug]/[commentId]` | Admin | Header: `X-Admin-Secret` |

### Admin Secret

Stored as environment variable `ADMIN_COMMENT_SECRET`. Fallback to `"admin-secret-key"` for development. Checked via `X-Admin-Secret` request header.

### Component Tree

```
PostPage (Server Component)
  |-- CommentSection (Client Component)
       |-- CommentForm (inline, writes new comment)
       |-- CommentList
            |-- CommentItem (top-level)
            |    |-- ReplyButton -> ReplyForm (inline)
            |    |-- DeleteButton -> PasswordModal
            |    |-- CommentItem (reply, no further nesting)
```

### File Locking

Use atomic write pattern: write to `{slug}.json.tmp`, then rename. This prevents partial reads. For concurrent writes, read-modify-write with retry on rename failure (up to 3 retries).

### Implementation Order

1. `src/lib/comments.ts` - Core utility (file I/O, hashing, validation, XSS escape)
2. `src/app/api/comments/[slug]/route.ts` - GET + POST
3. `src/app/api/comments/[slug]/[commentId]/route.ts` - DELETE
4. `src/app/api/admin/comments/route.ts` - GET all comments
5. `src/app/api/admin/comments/[slug]/[commentId]/route.ts` - Admin DELETE
6. `src/components/blog/CommentSection.tsx` - Full client component
7. `src/app/posts/[slug]/page.tsx` - Insert CommentSection
8. `src/app/admin/comments/page.tsx` - Admin management page
9. `src/components/admin/Sidebar.tsx` - Add comments menu item

### Extensibility Notes

- JSON file structure maps directly to a DB table schema for future migration
- Comment utility functions abstract file I/O behind a clean interface
- Admin secret header pattern can be replaced with JWT/session auth later
- IP hashing approach is GDPR-friendly
