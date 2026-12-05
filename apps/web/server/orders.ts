/** Order state changes that also move stock. Each returns statements to run in one D1 batch. */
import type { D1Database, D1PreparedStatement } from "./types";
import { nowIso, stmt, uuid } from "./util";

interface OrderRef {
  id: string;
  status: string;
  stock_state: string;
}

async function itemTotals(db: D1Database, orderId: string) {
  return (
    await stmt(db, "SELECT variant_id, SUM(quantity) AS qty FROM order_items WHERE order_id = ? GROUP BY variant_id", orderId).all<{
      variant_id: string;
      qty: number;
    }>()
  ).results;
}

/**
 * Marks a payment paid, moves a Pending order to Paid, deducts its reserved stock and counts
 * flash-sale units. Idempotent with respect to stock (stock_state guards double deduction).
 */
export async function confirmPaymentStatements(
  db: D1Database,
  order: OrderRef,
  paymentId: string,
  note: string,
  actorId: string | null
): Promise<D1PreparedStatement[]> {
  const now = nowIso();
  const out = [stmt(db, "UPDATE payments SET status = 'Paid', paid_at = ? WHERE id = ? AND status <> 'Paid'", now, paymentId)];
  if (order.status === "Pending") {
    out.push(
      stmt(db, "UPDATE orders SET status = 'Paid', updated_at = ? WHERE id = ?", now, order.id),
      stmt(db, "INSERT INTO order_history (id, order_id, from_status, to_status, note, actor_id, created_at) VALUES (?,?,?,?,?,?,?)",
        uuid(), order.id, order.status, "Paid", note, actorId, now)
    );
  }
  if (order.stock_state === "reserved") {
    for (const line of await itemTotals(db, order.id)) {
      out.push(
        stmt(db, "UPDATE variants SET on_hand = MAX(0, on_hand - ?), reserved = MAX(0, reserved - ?) WHERE id = ?", line.qty, line.qty, line.variant_id),
        stmt(db, "UPDATE flash_items SET sold = sold + ? WHERE variant_id = ? AND starts_at <= ? AND ends_at >= ?", line.qty, line.variant_id, now, now)
      );
    }
    out.push(stmt(db, "UPDATE orders SET stock_state = 'committed' WHERE id = ?", order.id));
  }
  return out;
}

/** Returns an order's still-reserved stock (on cancellation). */
export async function releaseStatements(db: D1Database, order: OrderRef): Promise<D1PreparedStatement[]> {
  if (order.stock_state !== "reserved") return [];
  const out = (await itemTotals(db, order.id)).map((line) =>
    stmt(db, "UPDATE variants SET reserved = MAX(0, reserved - ?) WHERE id = ?", line.qty, line.variant_id)
  );
  out.push(stmt(db, "UPDATE orders SET stock_state = 'released' WHERE id = ?", order.id));
  return out;
}

/** Hard-to-guess order number, e.g. RG-20261205-K7M2Q9XA (Manila date). */
export function newOrderNumber(): string {
  const alphabet = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  const bytes = crypto.getRandomValues(new Uint8Array(8));
  const suffix = [...bytes].map((b) => alphabet[b % alphabet.length]).join("");
  const manila = new Date(Date.now() + 8 * 3_600_000).toISOString().slice(0, 10).replace(/-/g, "");
  return `RG-${manila}-${suffix}`;
}
