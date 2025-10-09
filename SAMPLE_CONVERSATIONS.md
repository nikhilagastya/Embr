# 🎯 Sample Conversations to Populate Knowledge Graph

## 📝 Copy-Paste These into Chat Tab

### 1. Personal Preferences (Food & Lifestyle)
```
I love cooking Italian food, especially pasta carbonara. My favorite restaurant is Osteria Mozza in Los Angeles. I'm allergic to shellfish though. I try to meal prep on Sundays for the whole week.
```

### 2. Work & Projects
```
I'm currently working on an AI startup called Nexus AI. We're building a personal AI assistant. My co-founder is Sarah Chen, and we're based in San Francisco. We raised $2M seed funding from Sequoia Capital last month.
```

### 3. Personal Goals & Habits
```
My main goal for 2025 is to run a marathon - specifically the LA Marathon in March. I've been training 4 days a week. I also want to read 24 books this year. I'm currently reading "Atomic Habits" by James Clear.
```

### 4. Family & Relationships
```
My wife Emily works as a product manager at Google. We have two kids - Max (age 7) and Lily (age 5). We live in Palo Alto, California. My parents live in Seattle and we visit them every Thanksgiving.
```

### 5. Hobbies & Interests
```
I'm learning to play guitar - I've been taking lessons from Tom Martinez at SF Guitar School. I love playing blues and rock music. My favorite bands are The Beatles and Pink Floyd. I practice for about 30 minutes every evening.
```

### 6. Travel & Places
```
Last summer we went to Tokyo, Japan for vacation. We stayed in the Shibuya district and visited the Tsukiji Fish Market. I want to visit Italy next year, especially Rome and Florence. I've been to Paris three times for work conferences.
```

### 7. Health & Wellness
```
I meditate every morning for 10 minutes using the Calm app. I work out at Equinox gym in downtown SF. My trainer Mike has me doing strength training on Mondays and Wednesdays. I'm trying to drink more water - aiming for 8 glasses a day.
```

### 8. Tech Stack & Skills
```
I'm proficient in TypeScript, React, and Node.js. Currently learning Rust and Go. I use VS Code as my editor and prefer dark mode. I'm interested in LLMs and vector databases - we use Pinecone at my startup.
```

### 9. Professional Network
```
I met with John Smith from Andreessen Horowitz last week to discuss our Series A. My mentor is David Park, who founded CloudCorp. I regularly attend AI meetups at Stanford. I'm connected with over 500 people on LinkedIn.
```

### 10. Daily Routine
```
I wake up at 6 AM every day and do a morning workout. I have coffee from Blue Bottle - always an oat milk latte. I work from 8 AM to 6 PM with a lunch break at noon. I try to be home by 7 PM for dinner with my family.
```

---

## 🎨 What These Create in Knowledge Graph

### Entities Created:
**People:**
- Sarah Chen (co-founder)
- Emily (wife)
- Max (son)
- Lily (daughter)
- Tom Martinez (guitar teacher)
- Mike (trainer)
- John Smith (investor)
- David Park (mentor)
- James Clear (author)

**Places:**
- Osteria Mozza (restaurant)
- Los Angeles
- San Francisco
- Palo Alto
- Seattle
- Tokyo
- Shibuya
- Rome
- Florence
- Paris
- Tsukiji Fish Market
- Equinox gym
- SF Guitar School
- Stanford
- Blue Bottle

**Things:**
- Nexus AI (startup)
- Sequoia Capital (investor firm)
- Google (company)
- LA Marathon
- Atomic Habits (book)
- Guitar
- Calm app
- VS Code
- Pinecone
- LinkedIn

**Concepts:**
- Italian food
- Pasta carbonara
- AI
- Marathon running
- Reading
- Meditation
- TypeScript
- React
- LLMs
- Blues music
- Rock music

### Facts Created (Examples):
```
Category: preference
- "Loves cooking Italian food"
- "Favorite dish is pasta carbonara"
- "Allergic to shellfish"

Category: work
- "Working on AI startup called Nexus AI"
- "Co-founder is Sarah Chen"
- "Raised $2M from Sequoia Capital"

Category: goal
- "Goal: Run LA Marathon in March 2025"
- "Training 4 days a week"
- "Want to read 24 books in 2025"

Category: personal
- "Wife Emily works at Google as PM"
- "Two kids: Max (7) and Lily (5)"
- "Lives in Palo Alto, California"

Category: habit
- "Meditates every morning for 10 minutes"
- "Works out at Equinox gym"
- "Practices guitar 30 minutes daily"
```

---

## 🔧 If Data Still Not Showing

### Check Backend Logs
```bash
cd mcp-backend
npm run dev

# Look for:
# ✅ Fact stored: [fact text]
# ✅ Entity extracted: [entity name]
```

### Check Database
```sql
-- In Supabase SQL editor
SELECT * FROM facts WHERE user_id = 'your-user-id' ORDER BY created_at DESC LIMIT 10;
SELECT * FROM entities WHERE user_id = 'your-user-id' ORDER BY created_at DESC LIMIT 10;
```

### Test Knowledge Graph API Directly
```bash
# Get your access token from the app (check console logs)
TOKEN="your-access-token"

# Test facts endpoint
curl -H "Authorization: Bearer $TOKEN" \
  http://localhost:3000/api/knowledge-graph/facts

# Test entities endpoint
curl -H "Authorization: Bearer $TOKEN" \
  http://localhost:3000/api/knowledge-graph/entities
```

---

## 📱 How to Use in App

1. **Open Chat Tab**
2. **Paste one of the conversations above**
3. **Wait for AI response** (it extracts facts/entities automatically)
4. **Go to Knowledge Tab**
5. **Pull to refresh**
6. **See your graph populate!**

### Expected Timeline
- After conversation #1: 5-8 facts, 3-5 entities
- After conversation #5: 20-30 facts, 15-20 entities
- After all 10: 50+ facts, 30+ entities

The graph view will show connections between related entities!
