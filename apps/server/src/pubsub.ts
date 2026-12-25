import { EventEmitter } from "node:events";

export interface EventBus {
  publish(channel: string, payload: string): Promise<void>;
  subscribe(channel: string, handler: (payload: string) => void): () => void;
  readonly mode: "redis" | "in-memory";
}

/**
 * In-memory EventBus used by default for single-instance local development.
 * Set REDIS_URL in production multi-instance deployments to back this with Redis Pub/Sub.
 */
class InMemoryEventBus implements EventBus {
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
}

let activeBus: EventBus = new InMemoryEventBus();

export function getEventBus(): EventBus {
  return activeBus;
}

export function setEventBus(bus: EventBus): void {
  activeBus = bus;
}
