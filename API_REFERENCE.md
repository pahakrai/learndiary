# LearnDiary API Reference

Quick reference for all API endpoints. All endpoints require Clerk authentication.

## Reading Tracking

### Start Reading Session
```http
POST /api/reading/start
Content-Type: application/json

{
  "articleId": "uuid",
  "deviceType": "desktop" | "mobile" | "tablet"
}
```

**Response:**
```json
{
  "sessionId": "uuid",
  "startedAt": "2026-02-04T10:00:00.000Z"
}
```

---

### Update Reading Progress
```http
POST /api/reading/update
Content-Type: application/json

{
  "sessionId": "uuid",
  "scrollPercentage": 45.5
}
```

**Response:**
```json
{
  "success": true
}
```

**Note:** Call every 10 seconds while user is reading.

---

### End Reading Session
```http
POST /api/reading/end
Content-Type: application/json

{
  "sessionId": "uuid",
  "scrollPercentage": 95,
  "durationSeconds": 180
}
```

**Response:**
```json
{
  "sessionId": "uuid",
  "endedAt": "2026-02-04T10:03:00.000Z",
  "completed": true
}
```

**Note:** `completed` is true if scrollPercentage >= 90%. Automatically triggers level check.

---

## Articles

### List Personalized Articles
```http
GET /api/articles?limit=10
```

**Response:**
```json
{
  "articles": [
    {
      "id": "uuid",
      "title": "Understanding JavaScript Functions",
      "summary": "Deep dive into functions...",
      "level": 1,
      "estimatedReadingMinutes": 10,
      "publishedAt": "2026-02-04T10:00:00.000Z",
      "author": {
        "id": "uuid",
        "name": "Dr. Sarah Chen",
        "imageUrl": "https://..."
      }
    }
  ],
  "userLevel": 1
}
```

**Logic:** Returns unread articles at user level ±2.

---

### Get Single Article
```http
GET /api/articles/{id}
```

**Response:**
```json
{
  "article": {
    "id": "uuid",
    "title": "...",
    "content": "Full markdown content...",
    "summary": "...",
    "level": 1,
    "estimatedReadingMinutes": 10,
    "isPublished": true,
    "publishedAt": "2026-02-04T10:00:00.000Z",
    "createdAt": "...",
    "updatedAt": "..."
  },
  "author": {
    "id": "uuid",
    "name": "Dr. Sarah Chen",
    "bio": "...",
    "email": "...",
    "imageUrl": "..."
  },
  "progress": {
    "id": "uuid",
    "status": "in_progress",
    "totalReadingSeconds": 120,
    "maxScrollPercentage": 45,
    "lastReadAt": "2026-02-04T10:00:00.000Z"
  } | null,
  "tags": [
    { "id": "uuid", "name": "JavaScript", "slug": "javascript" }
  ]
}
```

---

### Create Article (Admin)
```http
POST /api/articles
Content-Type: application/json

{
  "authorId": "uuid",
  "title": "New Article Title",
  "content": "Full markdown content...",
  "summary": "Short summary...",
  "level": 2,
  "estimatedReadingMinutes": 12,
  "isPublished": true
}
```

**Response:**
```json
{
  "id": "uuid",
  "authorId": "uuid",
  "title": "...",
  "content": "...",
  "summary": "...",
  "level": 2,
  "estimatedReadingMinutes": 12,
  "isPublished": true,
  "publishedAt": "2026-02-04T10:00:00.000Z",
  "createdAt": "...",
  "updatedAt": "..."
}
```

**Note:** Automatically syncs to Elasticsearch if published.

---

### Update Article (Admin)
```http
PATCH /api/articles/{id}
Content-Type: application/json

{
  "title": "Updated Title",
  "isPublished": false
}
```

**Response:** Same as article object.

**Note:** Only include fields you want to update. Syncs to Elasticsearch if published.

---

### Delete Article (Admin)
```http
DELETE /api/articles/{id}
```

**Response:**
```json
{
  "success": true
}
```

**Note:** Cascade deletes all related data. Removes from Elasticsearch.

---

## Recommendations

### Get Recommendations
```http
GET /api/recommendations?limit=10
```

**Response:**
```json
{
  "recommendations": [
    {
      "id": "uuid",
      "score": 0.95,
      "strategy": "level_based",
      "reason": "Article at level 2 (your level: 1)",
      "article": {
        "id": "uuid",
        "title": "...",
        "summary": "...",
        "level": 2,
        "estimatedReadingMinutes": 10
      },
      "author": {
        "id": "uuid",
        "name": "Dr. Sarah Chen"
      }
    }
  ],
  "count": 10
}
```

---

### Generate Recommendations
```http
POST /api/recommendations
```

**Response:**
```json
{
  "recommendations": [...],
  "count": 20
}
```

**Note:** Deletes old level_based recommendations and generates new ones. Run periodically or when user levels up.

---

## Search

### Search Articles
```http
GET /api/search?q=javascript&limit=10
```

**Response:**
```json
{
  "results": [
    {
      "id": "uuid",
      "title": "Understanding JavaScript Functions",
      "summary": "...",
      "level": 1,
      "author_name": "Dr. Sarah Chen",
      "author_id": "uuid",
      "tags": ["JavaScript"],
      "estimated_reading_minutes": 10,
      "score": 12.34
    }
  ],
  "source": "elasticsearch",
  "count": 10
}
```

**Search Strategy:**
- **Elasticsearch** (if configured): Multi-match on title^3, summary^2, content, tags^2
  - Personalized with Gaussian decay on level difference (origin: userLevel, scale: 2, decay: 0.5)
- **PostgreSQL** (fallback): Simple ILIKE on title, content, summary

**Source Values:**
- `"elasticsearch"` - Using Elasticsearch
- `"postgresql"` - Fallback to PostgreSQL

---

## Error Responses

All endpoints follow consistent error format:

```json
{
  "error": "Error message"
}
```

**HTTP Status Codes:**
- `400` - Bad Request (missing/invalid parameters)
- `401` - Unauthorized (not authenticated)
- `404` - Not Found (article/session not found)
- `500` - Internal Server Error

---

## Authentication

All endpoints require a valid Clerk session. The user is automatically created in the database on first authenticated request (Just-in-Time sync).

**Frontend Example (with Clerk):**
```typescript
import { useAuth } from '@clerk/nextjs';

function MyComponent() {
  const { getToken } = useAuth();

  const fetchArticles = async () => {
    const token = await getToken();
    const response = await fetch('/api/articles', {
      headers: {
        'Authorization': `Bearer ${token}`,
      },
    });
    return response.json();
  };
}
```

**Note:** In Next.js App Router, authentication is handled automatically by middleware.

---

## Rate Limiting

Currently no rate limiting implemented. Consider adding in production:
- Reading updates: Max 1 request per 10 seconds per session
- Search: Max 10 requests per minute per user
- Recommendations generation: Max 1 request per minute per user

---

## Future Endpoints (Not Yet Implemented)

### User Dashboard
```http
GET /api/user/dashboard
```

### Comprehension Assessment
```http
POST /api/assessments
{
  "articleId": "uuid",
  "answers": [...],
  "score": 85
}
```

### Batch Elasticsearch Sync
```http
POST /api/admin/sync/elasticsearch
```

### Level History
```http
GET /api/user/level-history
```

---

## Development Notes

- All UUIDs are generated server-side using `crypto.randomUUID()`
- Timestamps use ISO 8601 format
- Scroll percentage is 0-100 (not 0-1)
- Duration is in seconds
- All POST/PATCH requests require `Content-Type: application/json`
- Elasticsearch sync is automatic and asynchronous (failures are logged)

---

## Testing with cURL

```bash
# Get personalized articles (requires valid Clerk session)
curl http://localhost:3000/api/articles \
  -H "Cookie: __session=your-clerk-session"

# Search articles
curl "http://localhost:3000/api/search?q=javascript" \
  -H "Cookie: __session=your-clerk-session"

# Start reading session
curl -X POST http://localhost:3000/api/reading/start \
  -H "Content-Type: application/json" \
  -H "Cookie: __session=your-clerk-session" \
  -d '{"articleId":"uuid","deviceType":"desktop"}'
```

---

For detailed implementation, see:
- `app/api/` - API route handlers
- `lib/db-queries.ts` - Database query functions
- `lib/elasticsearch.ts` - Elasticsearch integration
- `DATABASE_SETUP.md` - Full setup guide
