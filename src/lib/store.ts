// localStorage yang tak pernah meletup (mod incognito, iframe).
export function load<T>(key: string, fallback: T): T { try { const v = localStorage.getItem(key); return v ? (JSON.parse(v) as T) : fallback; } catch { return fallback; } }
export function save(key: string, value: unknown) { try { localStorage.setItem(key, JSON.stringify(value)); } catch { /* penuh atau disekat */ } }

export interface MyOrder { token: string; number: number; at: number }
export const myOrders = () => load<MyOrder[]>('gerai-my-orders', []).filter((o) => Date.now() - o.at < 18 * 3600e3);
export const rememberOrder = (o: MyOrder) => save('gerai-my-orders', [o, ...myOrders().filter((x) => x.token !== o.token)].slice(0, 5));
