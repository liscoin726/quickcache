const { EventEmitter } = require('events');

class QuickCache extends EventEmitter {
  constructor(config = {}) {
    super();
    this.config = {
      maxSize: config.maxSize || 1000,
      ttl: config.ttl || 60000,
      ...config
    };

    this.cache = new Map();
    this.timers = new Map();
  }

  set(key, value, ttl) {
    if (this.cache.size >= this.config.maxSize && !this.cache.has(key)) {
      const firstKey = this.cache.keys().next().value;
      this.delete(firstKey);
    }

    this.cache.set(key, {
      value,
      createdAt: Date.now()
    });

    const expiry = ttl || this.config.ttl;
    if (expiry > 0) {
      this._setExpiry(key, expiry);
    }

    this.emit('set', { key, value });
  }

  get(key) {
    const entry = this.cache.get(key);
    if (!entry) {
      this.emit('miss', { key });
      return null;
    }

    this.emit('hit', { key });
    return entry.value;
  }

  has(key) {
    return this.cache.has(key);
  }

  delete(key) {
    const deleted = this.cache.delete(key);
    if (deleted) {
      this._clearExpiry(key);
      this.emit('delete', { key });
    }
    return deleted;
  }

  clear() {
    for (const key of this.cache.keys()) {
      this._clearExpiry(key);
    }
    this.cache.clear();
    this.emit('clear');
  }

  keys() {
    return Array.from(this.cache.keys());
  }

  size() {
    return this.cache.size;
  }

  _setExpiry(key, ttl) {
    this._clearExpiry(key);

    const timer = setTimeout(() => {
      this.delete(key);
      this.emit('expired', { key });
    }, ttl);

    this.timers.set(key, timer);
  }

  _clearExpiry(key) {
    const timer = this.timers.get(key);
    if (timer) {
      clearTimeout(timer);
      this.timers.delete(key);
    }
  }

  getStats() {
    return {
      size: this.cache.size,
      maxSize: this.config.maxSize
    };
  }
}

class LRUCache extends EventEmitter {
  constructor(config = {}) {
    super();
    this.config = {
      maxSize: config.maxSize || 1000,
      ...config
    };

    this.cache = new Map();
  }

  set(key, value) {
    if (this.cache.has(key)) {
      this.cache.delete(key);
    } else if (this.cache.size >= this.config.maxSize) {
      const firstKey = this.cache.keys().next().value;
      this.cache.delete(firstKey);
      this.emit('evicted', { key: firstKey });
    }

    this.cache.set(key, value);
    this.emit('set', { key, value });
  }

  get(key) {
    if (!this.cache.has(key)) {
      this.emit('miss', { key });
      return null;
    }

    const value = this.cache.get(key);
    this.cache.delete(key);
    this.cache.set(key, value);

    this.emit('hit', { key });
    return value;
  }

  has(key) {
    return this.cache.has(key);
  }

  delete(key) {
    const deleted = this.cache.delete(key);
    if (deleted) {
      this.emit('delete', { key });
    }
    return deleted;
  }

  clear() {
    this.cache.clear();
    this.emit('clear');
  }

  size() {
    return this.cache.size;
  }
}

class CacheManager extends EventEmitter {
  constructor(config = {}) {
    super();
    this.caches = new Map();
    this.config = config;
  }

  create(name, config) {
    const cache = new QuickCache({ ...this.config, ...config });
    this.caches.set(name, cache);
    return cache;
  }

  get(name) {
    return this.caches.get(name);
  }

  delete(name) {
    const cache = this.caches.get(name);
    if (cache) {
      cache.clear();
      this.caches.delete(name);
      return true;
    }
    return false;
  }

  clear() {
    for (const cache of this.caches.values()) {
      cache.clear();
    }
    this.caches.clear();
  }

  list() {
    return Array.from(this.caches.keys());
  }
}

module.exports = {
  QuickCache,
  LRUCache,
  CacheManager
};
