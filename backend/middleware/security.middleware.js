function createRateLimiter({ limit, windowMs, message }) {
  const rateLimitBuckets = new Map();

  return (req, res, next) => {
    const now = Date.now();
    const key = req.ip || req.socket.remoteAddress || 'unknown';
    let bucket = rateLimitBuckets.get(key);

    if (!bucket && rateLimitBuckets.size >= 5000) {
      for (const [address, entry] of rateLimitBuckets) {
        if (now >= entry.resetAt) rateLimitBuckets.delete(address);
      }
      if (rateLimitBuckets.size >= 5000) {
        res.set('Retry-After', '60');
        return res.status(429).json({ message });
      }
    }

    if (!bucket || now >= bucket.resetAt) {
      bucket = { count: 0, resetAt: now + windowMs };
      rateLimitBuckets.set(key, bucket);
    }

    bucket.count += 1;
    if (bucket.count > limit) {
      res.set('Retry-After', String(Math.max(1, Math.ceil((bucket.resetAt - now) / 1000))));
      return res.status(429).json({ message });
    }

    next();
  };
}

function requireTrustedOrigin(allowedOrigins) {
  const stateChangingMethods = new Set(['POST', 'PUT', 'PATCH', 'DELETE']);

  return (req, res, next) => {
    if (!stateChangingMethods.has(req.method)) return next();

    const origin = req.get('Origin');
    if (!origin || !allowedOrigins.has(origin)) {
      return res.status(403).json({ message: 'Request origin is not allowed.' });
    }

    next();
  };
}

module.exports = { createRateLimiter, requireTrustedOrigin };
