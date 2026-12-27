import { EventEmitter } from "node:events";
import { Redis } from "ioredis";

export interface EventBus {
  publish(channel: string, payload: string): Promise<void>;
  subscribe(channel: string, handler: (payload: string) => void): () => void;
  close(): Promise<void>;
  readonly mode: "redis" | "in-memory";
}

/**
 * In-memory EventBus used by default for single-instance local development.
 */
export class InMemoryEventBus implements EventBus {
  public readonly mode = "in-memory" as const;
  private readonly emitter = new EventEmitter();

  async publish(channel: string, payload: string): Promise<void> {
    this.emitter.emit(channel, payload);
  }

  subscribe(channel: string, handler: (payload: string) => void): () => void {
    this.emitter.on(channel, handler);
    return () => {
      this.emitter.off(channel, handler);
    };
  }

  async close(): Promise<void> {
    this.emitter.removeAllListeners();
  }
}

/**
 * Redis Pub/Sub EventBus for multi-instance WebSocket scaling.
 * Activated automatically when REDIS_URL is configured.
 */
export class RedisEventBus implements EventBus {
  public readonly mode = "redis" as const;
  private readonly pub: Redis;
  private readonly sub: Redis;
  private readonly handlers = new Map<string, Set<(payload: string) => void>>();

  constructor(redisUrl: string) {
    this.pub = new Redis(redisUrl, { maxRetriesPerRequest: 3, lazyConnect: true });
    this.sub = new Redis(redisUrl, { maxRetriesPerRequest: 3, lazyConnect: true });

    this.sub.on("message", (channel: string, message: string) => {
      const set = this.handlers.get(channel);
      if (!set) return;
      for (const handler of set) {
        handler(message);
      }
    });
  }

  async publish(channel: string, payload: string): Promise<void> {
    await this.pub.publish(channel, payload);
  }

  subscribe(channel: string, handler: (payload: string) => void): () => void {
    let set = this.handlers.get(channel);
    if (!set) {
      set = new Set();
      this.handlers.set(channel, set);
      void this.sub.subscribe(channel).catch((err) => {
        console.warn("Redis subscribe error:", (err as Error).message);
      });
    }
    set.add(handler);

    return () => {
      set?.delete(handler);
      if (set && set.size === 0) {
        this.handlers.delete(channel);
        void this.sub.unsubscribe(channel).catch(() => undefined);
      }
    };
  }

  async close(): Promise<void> {
    this.handlers.clear();
    await Promise.allSettled([this.pub.quit(), this.sub.quit()]);
  }
}

let activeBus: EventBus | null = null;

export function getEventBus(): EventBus {
  if (activeBus) return activeBus;
  const redisUrl = process.env.REDIS_URL;
  if (redisUrl) {
    activeBus = new RedisEventBus(redisUrl);
    console.log("EventBus initialized in Redis Pub/Sub mode");
  } else {
    activeBus = new InMemoryEventBus();
  }
  return activeBus;
}

export function setEventBus(bus: EventBus): void {
  activeBus = bus;
}
