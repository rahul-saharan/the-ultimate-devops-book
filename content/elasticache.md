# ElastiCache: A Fast Memory Layer

A database reads from disk. A **cache** keeps answers in memory, so it is much faster. **ElastiCache** is the AWS service that runs a cache for you.

Think of a shopkeeper. The first customer asks, "What is the price of rice?" The shopkeeper walks to the store room to check. For the next 50 customers, they simply remember.

## Which engine?

| Engine | In one line |
|---|---|
| **Valkey** | Open source, made from Redis. **Cheapest. Use this one for new work.** |
| **Redis OSS** | The older name. Same commands. |
| **Memcached** | Very simple. No lists, no copies. |

> [!cost]
> A `cache.t4g.micro` with Valkey costs $0.0128 per hour (about **$9.34 a month**). The same size with Redis costs $0.016 per hour (about $11.68). Your app needs little or no change to use Valkey.

There is also **ElastiCache Serverless**. It has no size to choose. You pay for stored data and for work done, with a small monthly minimum.

## The most common pattern

```mermaid
flowchart TD
    A[App needs a product] --> B{In the cache?}
    B -- Yes --> C[Return it: very fast]:::ok
    B -- No --> D[Ask the database]
    D --> E[Save the answer in the cache for 5 minutes]:::hl
    E --> C2[Return it]
```

This is called **cache-aside**. In Python:

```python file=products.py
import json
import valkey   # pip install valkey

cache = valkey.Valkey(host="my-cache.abc123.use1.cache.amazonaws.com",
                      port=6379, ssl=True, decode_responses=True)

def get_product(product_id, db):
    key = f"product:{product_id}"

    saved = cache.get(key)
    if saved:
        return json.loads(saved)          # found in memory

    product = db.load_product(product_id)  # slow: ask the database
    cache.set(key, json.dumps(product), ex=300)  # remember for 5 minutes
    return product
```

> [!jargon] TTL
> **Time to live:** how long the cache remembers. `ex=300` means 300 seconds.

## Good and bad things to cache

| Good | Bad |
|---|---|
| Product details, menus, settings | Bank balance |
| Results of slow reports | Data that changes every second |
| Login sessions | The **only** copy of anything important |
| Top 10 lists | Something you read once a day |

> [!key] A cache can lose everything
> Memory can be cleared at any time. Your app must still work with an empty cache, only slower. The real data stays in the database.

## Two hard problems

**Old data.** The price changed, but the cache remembers the old one. Fix: use a short TTL, and delete the cache key when you change the data.

**Everyone at once.** A popular key expires, and 1,000 users ask the database in the same second. Fix: add a little random time to each TTL, so keys do not expire together.

## A cache can save money

Suppose your database is busy with the same questions. You plan to move from `db.m7g.large` ($122.64 a month) to the next size, which costs about double. A small cache for $9 to $25 a month may remove most of those reads, and you can stay on the smaller database.

> [!mistake] Adding a cache too early
> A cache is one more thing to pay for and to debug. First check for a missing index. If the database is not busy, you do not need a cache.

## Keep it safe

- Put it in a **private subnet**.
- The security group allows port 6379 **only from your app**.
- Turn on encryption and a password or IAM login.

A cache that is open to the internet is found and used by attackers within hours.

## Clean up

```bash
aws elasticache delete-replication-group --replication-group-id my-cache
```

You cannot stop a cache. You can only delete it. Delete test caches at the end of the day.

> [!exercise] Cache, or not?
> 1. A product page needs 80 ms, and the query has no index. Do you add a cache?
> 2. The price of a product changes. For five minutes, some users see the old price. Name two ways to repair this.
> 3. You save the shopping carts only in the cache. The node is replaced at night. What happens?
> 4. After a restart, the cache is empty. All 2,000 users ask the database at the same moment. What is this called, and what helps?
>
> **Answers:** 1. Not yet. Add the index first. Maybe it then needs 1 ms, for no money. 2. Delete the key when the price changes, or use a shorter TTL. 3. All carts are gone. A cache is never the only copy, or it needs replicas and backups. 4. A *stampede*. Let only one request rebuild the value, give the keys slightly different TTLs, or fill the most important keys at the start.

## Summary

- A cache keeps answers in memory for speed.
- Use Valkey for new projects. It is the cheapest.
- Always set a TTL, and never keep the only copy in a cache.
- Try an index first. Add a cache when reading is really the problem.

```quiz
Q: What should your app do when the cache is empty?
A: Work normally by reading from the database, only slower.
Q: Users see an old price for 5 minutes. Name two fixes.
A: Use a shorter TTL, or delete the cache key when the price changes.
Q: Can you stop a cache at night to save money, like EC2?
A: No. You can only delete it and create it again.
```
