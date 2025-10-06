# Docker Setup for Redis

This project uses Docker Compose to run Redis for the RAG caching layer.

## Quick Start

### Start Redis
```bash
docker-compose up -d
```

### Stop Redis
```bash
docker-compose down
```

### Stop Redis and Remove Data
```bash
docker-compose down -v
```

## Verify Redis is Running

### Check container status
```bash
docker ps --filter "name=mcp-redis"
```

### Test Redis connection
```bash
docker exec mcp-redis redis-cli ping
# Should return: PONG
```

### View Redis logs
```bash
docker logs mcp-redis -f
```

## Redis Configuration

- **Port**: 6379 (mapped to localhost:6379)
- **Max Memory**: 256MB
- **Eviction Policy**: allkeys-lru (removes least recently used keys when memory limit reached)
- **Persistence**: AOF (Append-Only File) enabled for data durability
- **Data Volume**: `redis-data` (persists data across container restarts)

## Environment Variables

Add to your `.env` file:
```env
REDIS_URL=redis://localhost:6379
```

## Redis CLI Commands

### Connect to Redis CLI
```bash
docker exec -it mcp-redis redis-cli
```

### Useful Redis commands (inside redis-cli)
```bash
# View all keys
KEYS *

# Get a specific key
GET key_name

# Check memory usage
INFO memory

# Clear all data (use with caution!)
FLUSHALL

# Monitor real-time commands
MONITOR

# Exit
exit
```

## Troubleshooting

### Redis won't start
```bash
# Check if port 6379 is already in use
lsof -i :6379

# View container logs
docker logs mcp-redis
```

### Connection refused
```bash
# Restart Redis
docker-compose restart redis

# Check if container is healthy
docker ps --filter "name=mcp-redis"
```

### Clear all cached data
```bash
docker exec mcp-redis redis-cli FLUSHALL
```

## Production Deployment

For production, consider:
1. Using managed Redis (AWS ElastiCache, Redis Cloud, Upstash)
2. Increasing max memory limit
3. Enabling authentication with `--requirepass`
4. Setting up Redis replication for high availability
