import "server-only";
import type { Collection } from "mongodb";
import { computeNow } from "@/lib/clock";
import { parseOps, seedOps, type OpsState } from "@/lib/ops-state";
import { INITIAL_PIN_GATE_STATE, type PinGateState } from "@/lib/pin-gate";
import type { StaffRole } from "@/lib/registry";
import { getSubstation } from "@/lib/seed";
import type { StaffUser } from "@/lib/staff-auth";
import { parseStateJson, seedStateJson, type SubstationSnapshot } from "@/store/substationStore";
import { hashPin } from "./crypto";
import { getDb } from "./db";

/** One substation: the farmer-visible state and the staff data, with a version for safe concurrent writes. */
interface SubstationDoc {
  _id: string;
  /** Stored substation state (same JSON the browser keeps). */
  state: string;
  /** Staff data without people (people live in the `staff` collection). */
  ops: Omit<OpsState, "users">;
  version: number;
  updatedAt: Date;
}

interface StaffDoc {
  _id: string;
  substationId: string;
  name: string;
  role: StaffRole;
  feederIds: string[];
  salt: string;
  hash: string;
  gate: PinGateState;
}

export interface Bundle {
  version: number;
  state: string;
  ops: OpsState;
}

export function isKnownSubstation(id: unknown): id is string {
  return typeof id === "string" && getSubstation(id) !== undefined;
}

async function substations(): Promise<Collection<SubstationDoc>> {
  return (await getDb()).collection<SubstationDoc>("substations");
}

async function staff(): Promise<Collection<StaffDoc>> {
  return (await getDb()).collection<StaffDoc>("staff");
}

function withoutUsers(ops: OpsState): Omit<OpsState, "users"> {
  const { users: _users, ...rest } = ops;
  void _users;
  return rest;
}

/** Seeds the staff of a substation with hashed demo PINs, keeping anyone who already exists. */
async function ensureStaff(substationId: string): Promise<void> {
  const col = await staff();
  for (const u of seedOps(substationId).users) {
    const { salt, hash } = hashPin(u.pin);
    await col.updateOne(
      { _id: u.id },
      { $setOnInsert: { substationId, name: u.name, role: u.role, feederIds: u.feederIds, salt, hash, gate: INITIAL_PIN_GATE_STATE } },
      { upsert: true },
    );
  }
}

async function ensureDoc(substationId: string): Promise<SubstationDoc> {
  const col = await substations();
  const found = await col.findOne({ _id: substationId });
  if (found !== null) return found;
  await ensureStaff(substationId);
  const doc: SubstationDoc = {
    _id: substationId,
    state: seedStateJson(substationId),
    ops: withoutUsers(seedOps(substationId)),
    version: 1,
    updatedAt: new Date(),
  };
  try {
    await col.insertOne(doc);
    return doc;
  } catch {
    // Another request created it first.
    const again = await col.findOne({ _id: substationId });
    if (again === null) throw new Error("Could not create the substation");
    return again;
  }
}

/** People as the browser may see them: no PIN or hash. */
export async function publicUsers(substationId: string): Promise<StaffUser[]> {
  const col = await staff();
  const docs = await col.find({ substationId }).sort({ role: -1, _id: 1 }).toArray();
  const order = seedOps(substationId).users.map((u) => u.id);
  docs.sort((a, b) => order.indexOf(a._id) - order.indexOf(b._id));
  return docs.map((d) => ({ id: d._id, name: d.name, role: d.role, pin: "", feederIds: d.feederIds, gate: d.gate }));
}

export async function loadBundle(substationId: string): Promise<Bundle> {
  const doc = await ensureDoc(substationId);
  const users = await publicUsers(substationId);
  const ops = parseOps(JSON.stringify({ ...doc.ops, users }), substationId);
  return { version: doc.version, state: doc.state, ops: { ...ops, users } };
}

export function snapshotOf(bundle: Bundle): SubstationSnapshot {
  const snap = parseStateJson(bundle.state);
  if (snap === null) throw new Error("Stored substation state is invalid");
  return snap;
}

/** Simulated now for the substation (the demo clock applied to the server time). */
export function nowFor(bundle: Bundle): number {
  return computeNow(snapshotOf(bundle).state.demoClock, Date.now());
}

/** Writes a new version if nobody else wrote since `baseVersion`. Returns false on a conflict. */
export async function saveBundle(substationId: string, baseVersion: number, next: { state?: string; ops?: OpsState }): Promise<boolean> {
  const col = await substations();
  const set: Partial<SubstationDoc> = { updatedAt: new Date() };
  if (next.state !== undefined) set.state = next.state;
  if (next.ops !== undefined) set.ops = withoutUsers(next.ops);
  const r = await col.updateOne({ _id: substationId, version: baseVersion }, { $set: set, $inc: { version: 1 } });
  return r.modifiedCount === 1;
}

export async function findStaff(userId: string): Promise<StaffDoc | null> {
  return (await staff()).findOne({ _id: userId });
}

export async function setGate(userId: string, gate: PinGateState): Promise<void> {
  await (await staff()).updateOne({ _id: userId }, { $set: { gate } });
}

export async function setPin(userId: string, pin: string): Promise<void> {
  const { salt, hash } = hashPin(pin);
  await (await staff()).updateOne({ _id: userId }, { $set: { salt, hash, gate: INITIAL_PIN_GATE_STATE } });
}

/** Demo reset of the staff side: seed staff data and demo PINs again. The farmer-visible state is kept. */
export async function resetStaff(substationId: string): Promise<void> {
  await (await staff()).deleteMany({ substationId });
  await ensureStaff(substationId);
  const col = await substations();
  await col.updateOne({ _id: substationId }, { $set: { ops: withoutUsers(seedOps(substationId)), updatedAt: new Date() }, $inc: { version: 1 } });
}

export function toStaffUser(d: StaffDoc): StaffUser {
  return { id: d._id, name: d.name, role: d.role, pin: "", feederIds: d.feederIds, gate: d.gate };
}
