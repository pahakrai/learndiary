# LearnDiary Database Implementation

## Overview

The database has been successfully implemented with a comprehensive schema for a personalized learning article platform. The system tracks user progression from level 0, monitors reading behavior, and provides personalized recommendations.

## What's Been Implemented

### ✅ Completed Steps

1. **Database Schema** (`db/schema.ts`)
   - 12 normalized tables with proper relationships
   - Enums for status fields
   - Composite indexes for performance
   - Foreign keys with cascade deletion

2. **Migrations**
   - Initial migration generated and applied
   - All tables created in Neon PostgreSQL database

3. **User Sync (Just-in-Time)**
   - `getOrCreateUser()` function in `lib/db-queries.ts`
   - Automatically creates database user on first login
   - No webhook configuration required

4. **Database Query Utilities** (`lib/db-queries.ts`)
   - `getPersonalizedArticles()` - Level-based article recommendations
   - `startReadingSession()` - Begin tracking reading
   - `updateReadingProgress()` - Update scroll percentage
   - `endReadingSession()` - Complete session and check level progression
   - `checkAndUpdateUserLevel()` - Automatic level advancement
   - `getUserDashboard()` - User stats and activity
   - `getArticleWithProgress()` - Article with user progress
   - `generateRecommendations()` / `getRecommendations()` - Personalization

5. **API Routes**
   - **Reading tracking:**
     - `POST /api/reading/start` - Start session
     - `POST /api/reading/update` - Update progress
     - `POST /api/reading/end` - End session
   - **Article management:**
     - `GET /api/articles` - List personalized articles
     - `POST /api/articles` - Create article (admin)
     - `GET /api/articles/[id]` - Get article with progress
     - `PATCH /api/articles/[id]` - Update article
     - `DELETE /api/articles/[id]` - Delete article
   - **Recommendations:**
     - `GET /api/recommendations` - Get user recommendations
     - `POST /api/recommendations` - Generate recommendations
   - **Search:**
     - `GET /api/search?q=query` - Search articles

6. **Elasticsearch Integration** (`lib/elasticsearch.ts`)
   - Client initialization with graceful fallback
   - `createArticleIndex()` - Setup index with mapping
   - `indexArticle()` / `updateArticleIndex()` / `deleteArticleIndex()` - CRUD sync
   - `searchArticles()` - Personalized full-text search with level-based scoring
   - `batchIndexArticles()` - Bulk reindexing
   - `retryFailedSyncs()` - Error recovery
   - Automatic sync on article create/update/delete
   - PostgreSQL fallback if Elasticsearch unavailable

7. **Sample Data**
   - Seeding script with 3 authors, 7 tags, 10 articles (levels 0-4)
   - Already populated in your database

## Database Schema

### Core Tables

**users**
- Synced from Clerk authentication
- Tracks current learning level (starts at 0)
- One-to-many: reading sessions, article progress, assessments

**authors**
- Article authors with bio and contact info

**articles**
- Content with difficulty level (0-100+)
- Estimated reading time
- Publish status and timestamp

### Interaction Tables

**readingSessions**
- Individual reading sessions with duration, scroll %, device type
- Tracks granular reading behavior

**userArticleProgress**
- Aggregated progress per user-article pair
- Status: not_started, in_progress, completed, abandoned
- Comprehension level from assessments

**comprehensionAssessments**
- Quiz results with scores (0-100)
- Comprehension level: poor, fair, good, excellent

### Progression Tables

**userLevelHistory**
- Audit trail of all level changes
- Reasons: reading_completion, assessment_performance, manual_adjustment, inactivity_decay
- Context metadata (articles completed, avg comprehension)

**userBehaviorPatterns**
- Aggregated analytics per user
- Reading speed, preferred times, completion rate

### Personalization

**userArticleRecommendations**
- Pre-computed recommendations with scores (0-1)
- Strategies: level_based, collaborative_filtering, content_similarity, trending
- Human-readable reasons

### Categorization

**tags** + **articleTags**
- Many-to-many relationship for article topics

### Infrastructure

**elasticsearchSyncLog**
- Track sync operations for debugging
- Retry logic support

## Level Progression Algorithm

Users automatically level up when:
1. Complete 5+ articles at current level in last 30 days
2. Average comprehension score ≥ 70%
3. Level increments by 1 (no skipping)

Triggered:
- After article completion (90%+ scroll)
- Daily batch job (to be implemented)

## Personalization Strategy

**Current (MVP):**
- Level-based filtering: Show articles at user level ±2
- Elasticsearch full-text search with Gaussian decay on level difference
- Pre-computed recommendations refreshed on-demand

**Future enhancements:**
- Vector embeddings for semantic search (schema ready, commented out)
- Collaborative filtering (users with similar behavior)
- Content-based filtering using article tags
- Spaced repetition for review articles

## Usage Examples

### Frontend: Start Reading Session

```typescript
// When user opens an article
const response = await fetch('/api/reading/start', {
  method: 'POST',
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify({
    articleId: 'article-uuid',
    deviceType: 'desktop', // or 'mobile', 'tablet'
  }),
});

const { sessionId } = await response.json();

// Store sessionId for progress updates
```

### Frontend: Update Progress (Every 10 seconds)

```typescript
// In useEffect with interval
setInterval(async () => {
  const scrollPercentage = (window.scrollY / document.body.scrollHeight) * 100;

  await fetch('/api/reading/update', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      sessionId,
      scrollPercentage,
    }),
  });
}, 10000);
```

### Frontend: End Session

```typescript
// When user navigates away or closes article
const durationSeconds = Math.floor((Date.now() - startTime) / 1000);
const scrollPercentage = (window.scrollY / document.body.scrollHeight) * 100;

const response = await fetch('/api/reading/end', {
  method: 'POST',
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify({
    sessionId,
    scrollPercentage,
    durationSeconds,
  }),
});

const { completed } = await response.json();
// Show "Article completed!" message if completed === true
```

### Frontend: Get Personalized Articles

```typescript
const response = await fetch('/api/articles?limit=10');
const { articles, userLevel } = await response.json();

// articles array contains articles at userLevel ±2 that are unread
```

### Frontend: Search Articles

```typescript
const response = await fetch(`/api/search?q=${encodeURIComponent(query)}&limit=10`);
const { results, source } = await response.json();

// source will be 'elasticsearch' or 'postgresql' (fallback)
```

## Elasticsearch Setup (Optional)

The app works without Elasticsearch (uses PostgreSQL fallback). To enable:

1. **Choose a provider:**
   - [Elastic Cloud](https://cloud.elastic.co) - Free tier available
   - [AWS OpenSearch](https://aws.amazon.com/opensearch-service/)
   - [Bonsai](https://bonsai.io/) - Heroku add-on

2. **Get credentials and add to `.env.local`:**
   ```env
   ELASTICSEARCH_NODE=https://your-deployment.es.cloud
   ELASTICSEARCH_API_KEY=your-api-key
   ```

3. **Create index and bulk import:**
   ```typescript
   import { createArticleIndex, batchIndexArticles } from '@/lib/elasticsearch';

   // Run once
   await createArticleIndex();
   const result = await batchIndexArticles();
   console.log(result); // { total: 10, success: 10, failed: 0 }
   ```

4. **Test search:**
   ```bash
   curl "http://localhost:3000/api/search?q=javascript"
   ```

## Database Commands

```bash
# Generate new migration after schema changes
npx drizzle-kit generate

# Apply migrations
npx drizzle-kit migrate

# Open Drizzle Studio (database GUI)
npx drizzle-kit studio

# Re-seed database (WARNING: doesn't clear existing data)
npx tsx db/seed.ts
```

## Verification Checklist

- [x] Schema created with 12 tables
- [x] Migration applied to Neon
- [x] Sample data seeded (3 authors, 10 articles, 7 tags)
- [x] Just-in-time user sync implemented
- [x] Reading tracking API routes created
- [x] Article management API routes created
- [x] Recommendations API created
- [x] Elasticsearch integration with fallback
- [x] Search API with PostgreSQL fallback
- [ ] Elasticsearch configured and tested (optional)
- [ ] Frontend integration (next phase)

## Next Steps

1. **Configure Elasticsearch (Optional)**
   - Sign up for Elastic Cloud or another provider
   - Add credentials to `.env.local`
   - Run `createArticleIndex()` and `batchIndexArticles()`

2. **Build Frontend Pages**
   - Article listing page with personalized recommendations
   - Article reader with progress tracking
   - User dashboard showing level and stats
   - Search interface

3. **Add Authentication UI**
   - Sign-in/sign-up pages using Clerk components
   - Protected routes for authenticated features
   - User profile page

4. **Phase 2 Features (Future)**
   - Enable pgvector extension on Neon
   - Uncomment `articleEmbeddings` table in schema
   - Implement semantic search with vector embeddings
   - Collaborative filtering recommendations
   - Quiz/assessment builder
   - Social features (follow users, share progress)

## Troubleshooting

**Migration fails:**
```bash
# Check DATABASE_URL in .env.local
# Verify Neon database is accessible
# Try regenerating migration: npx drizzle-kit generate
```

**Seed script fails:**
```bash
# Ensure migration was applied first
# Check for duplicate data (seed doesn't clear existing data)
```

**API routes return 500 errors:**
```bash
# Check server logs for detailed error messages
# Verify DATABASE_URL is correctly set
# Ensure user is authenticated (Clerk session exists)
```

**Elasticsearch not working:**
```bash
# Check ELASTICSEARCH_NODE and ELASTICSEARCH_API_KEY
# App will gracefully fall back to PostgreSQL search
# Check lib/elasticsearch.ts logs for connection errors
```

## Database Schema Diagram (Text)

```
users (1) ----< (M) readingSessions
users (1) ----< (M) userArticleProgress
users (1) ----< (M) comprehensionAssessments
users (1) ----< (M) userLevelHistory
users (1) ----> (1) userBehaviorPatterns
users (1) ----< (M) userArticleRecommendations

authors (1) ----< (M) articles

articles (1) ----< (M) readingSessions
articles (1) ----< (M) userArticleProgress
articles (1) ----< (M) comprehensionAssessments
articles (1) ----< (M) userArticleRecommendations
articles (1) ----< (M) articleTags ----> (M) tags
articles (1) ----< (M) elasticsearchSyncLog
```

## API Reference

See individual route files in `app/api/` for detailed request/response formats:
- `reading/start/route.ts`
- `reading/update/route.ts`
- `reading/end/route.ts`
- `articles/route.ts`
- `articles/[id]/route.ts`
- `recommendations/route.ts`
- `search/route.ts`

All routes require Clerk authentication. User is automatically created in database on first request.
