# 🧪 Testing Knowledge Graph - Step by Step

## ✅ Step 1: Verify Backend is Running

```bash
# In terminal 1
cd mcp-backend
npm run dev

# Should see:
# 🚀 MCP Server running on http://localhost:3000
```

## ✅ Step 2: Verify Frontend is Running

```bash
# In terminal 2 (root directory)
npm start

# Should open Expo Dev Tools
# Press 'i' for iOS or 'a' for Android
```

## ✅ Step 3: Check Database Tables

Open Supabase Dashboard → SQL Editor and run:

```sql
-- Check if facts table exists and has data
SELECT COUNT(*) as fact_count FROM user_facts;

-- Check if entities table exists and has data
SELECT COUNT(*) as entity_count FROM user_entities;

-- See sample facts
SELECT * FROM user_facts ORDER BY last_updated_at DESC LIMIT 5;

-- See sample entities
SELECT * FROM user_entities ORDER BY last_mentioned_at DESC LIMIT 5;
```

If counts are 0, the tables are empty and need to be populated.

## ✅ Step 4: Populate Knowledge Graph

### Option A: Quick Test (Copy-paste these one by one)

Open the **Chat tab** in the app and send these messages:

**Message 1:**
```
I love Italian food, especially pasta carbonara. My favorite restaurant is Osteria Mozza in LA.
```

**Message 2:**
```
I'm working on an AI startup called Nexus AI with my co-founder Sarah Chen. We're based in San Francisco.
```

**Message 3:**
```
My goal for 2025 is to run the LA Marathon. I'm training 4 days a week.
```

After each message:
1. Wait for AI response (10-15 seconds)
2. Check backend logs for:
   ```
   ✅ Fact stored: loves Italian food
   ✅ Entity extracted: Osteria Mozza (place)
   ```

### Option B: Full Test (Use SAMPLE_CONVERSATIONS.md)

See `SAMPLE_CONVERSATIONS.md` for 10 detailed conversations that create 50+ facts and 30+ entities.

## ✅ Step 5: Verify Data in Knowledge Graph Tab

1. **Open Knowledge tab** (network icon)
2. **Pull down to refresh**
3. **Check console logs** for:
   ```
   📊 Knowledge Graph Data Loaded:
     Facts: 5
     Entities: 3
     Timeline: 8
   ```

### Troubleshooting if Data Not Showing

#### Issue: "Facts: 0, Entities: 0"

**Solution 1: Check API Response**
```bash
# Get your access token from app console logs
# Look for: "Using token: eyJhbGc..."

TOKEN="paste-your-token-here"

# Test facts endpoint
curl -H "Authorization: Bearer $TOKEN" \
  http://localhost:3000/api/knowledge-graph/facts | jq

# Should return:
# {
#   "success": true,
#   "data": {
#     "facts": [...],
#     "count": 5
#   }
# }
```

**Solution 2: Check Backend Logs**
```bash
# In backend terminal, look for:
📊 Fetching knowledge graph facts for user@example.com
🔗 Fetching knowledge graph entities for user@example.com

# If you see errors like:
❌ Error fetching facts: ...
# Then check the error message
```

**Solution 3: Check User ID**
```bash
# In Supabase SQL Editor
SELECT user_id, COUNT(*)
FROM user_facts
GROUP BY user_id;

# This shows which user IDs have facts
# Make sure your logged-in user ID matches
```

**Solution 4: Manually Insert Test Data**
```sql
-- Get your user ID
SELECT id, email FROM auth.users WHERE email = 'your-email@example.com';

-- Insert test fact
INSERT INTO user_facts (user_id, category, key, value)
VALUES ('your-user-id-here', 'preference', 'favorite_food', 'Italian pasta');

-- Insert test entity
INSERT INTO user_entities (user_id, entity_type, entity_name, mention_count)
VALUES ('your-user-id-here', 'place', 'San Francisco', 1);

-- Refresh Knowledge tab in app
```

## ✅ Step 6: Test All View Modes

### Graph View
- Should see colored circles (nodes)
- Lines connecting related entities
- Legend at top: Person (blue), Place (green), Thing (orange), Concept (purple)
- Stats cards showing counts

### Facts View
- List of facts with category badges
- Categories: preference, work, goal, personal, habit
- Timestamps for each fact

### Entities View
- Grid of entity cards (2 columns)
- Colored circles with first letter
- Entity type below name
- Mention count if available

### Timeline View
- Chronological list with dates
- Blue cards for facts
- Green cards for entities
- Date grouping

## ✅ Step 7: Test Search

1. Type "Italian" in search bar
2. Press search icon
3. Should filter facts/entities containing "Italian"
4. Check console for:
   ```
   Search results: {
     count: { facts: 2, entities: 1, total: 3 }
   }
   ```

## 🐛 Common Issues & Fixes

### Issue: "Unable to resolve @/services/knowledgeGraphService"

**Fix:**
```bash
# Clear Metro bundler cache
npm start -- --reset-cache
```

### Issue: Network request failed

**Fix:**
```bash
# Check .env file has correct URL
cat .env | grep EXPO_PUBLIC_MCP_BASE_URL

# Should show:
EXPO_PUBLIC_MCP_BASE_URL=http://localhost:3000/api

# If using physical device instead of simulator:
EXPO_PUBLIC_MCP_BASE_URL=http://YOUR_COMPUTER_IP:3000/api
```

### Issue: Facts stored but not showing in graph

**Fix:**
```typescript
// Check if facts are being filtered incorrectly
// In app/(tabs)/knowledge.tsx, add this log:

console.log('Raw facts data:', factsData);
console.log('Filtered facts:', facts);

// Common issue: Wrong user_id in database
// Make sure user_id in facts table matches your auth.users id
```

### Issue: Graph shows "No data"

**Fix:**
```typescript
// The graph needs both facts AND entities with matching names
// Example:
// Fact: "loves cooking Italian food"
// Entity: "Italian" (thing)
//
// The graph connects entities mentioned in the same fact
// Need at least 2 entities mentioned in same fact to create connection
```

## ✅ Expected Results After Full Test

### After 3 Messages:
- **Facts:** 6-10 facts
- **Entities:** 4-6 entities
- **Graph:** 2-4 nodes with 1-2 connections
- **Timeline:** 10+ items

### After 10 Messages (SAMPLE_CONVERSATIONS.md):
- **Facts:** 50+ facts
- **Entities:** 30+ entities
- **Graph:** 15 nodes with 8-10 connections
- **Timeline:** 80+ items

### Graph Should Show:
```
      Sarah Chen
         / \
        /   \
   Nexus AI  San Francisco
       |        |
       |        |
   Sequoia   Palo Alto
      \       /
       \     /
    LA Marathon
```

## 🎉 Success Criteria

✅ Facts tab shows list of facts with categories
✅ Entities tab shows grid of colored entity cards
✅ Timeline tab shows chronological history
✅ Graph tab shows network visualization with nodes and connections
✅ Search filters facts/entities correctly
✅ Pull-to-refresh updates all data
✅ Console logs show correct counts

If all checks pass, your Knowledge Graph is fully functional! 🎊
