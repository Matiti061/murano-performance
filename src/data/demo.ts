// «Acceso de prueba»: un club ficticio para conocer la app sin cuenta.
// Nada sale del dispositivo ni toca los datos reales. Se guarda en la pestaña (para que una
// recarga no lo pierda) y se borra al salir o al cerrarla.

import type { Account, PublicSurvey, Unsub } from './backend';
import { demoContent, DEMO_UID } from './demoData';
import { markDemo } from './demoFlag';
import type { KV } from './idb';
import { LocalBackend } from './local';
import type { ID, Member, PlanDoc, PlanStatus, WellnessResponse } from './types';
import { todayISO } from '../lib/util';

const PREFIX = 'mv.demo:';
const DAY = 'mv.demo.day';

const keys = () => Array.from({ length: sessionStorage.length }, (_, i) => sessionStorage.key(i) ?? '').filter((k) => k.startsWith(PREFIX));

class TabKV implements KV {
  async getAll() {
    const out = new Map<string, unknown>();
    try {
      for (const k of keys()) out.set(k.slice(PREFIX.length), JSON.parse(sessionStorage.getItem(k) || 'null'));
    } catch {
      out.clear();
    }
    return out;
  }
  async set(key: string, value: unknown) {
    try {
      sessionStorage.setItem(PREFIX + key, JSON.stringify(value));
    } catch {
      // No cabe: la prueba sigue en memoria y se arma de nuevo si se recarga la página
    }
  }
  async del(key: string) {
    sessionStorage.removeItem(PREFIX + key);
  }
}

type Row<T> = T & { id: ID };

/** Se comporta como la nube (entrenadores, revisión y encuestas), pero solo en esta pestaña. */
export class DemoBackend extends LocalBackend {
  readonly kind = 'cloud' as const;

  watchMembers(_teamId: ID, cb: (members: Member[]) => void): Unsub {
    return this.listen('members', cb as (docs: unknown[]) => void);
  }
  async updateMember(_teamId: ID, uid: string, patch: Partial<Member>) {
    const m = this.bucket('members').get(uid);
    if (m) this.write('members', { ...m, ...patch } as Row<Member>);
  }
  async removeMember(_teamId: ID, uid: string) {
    if (this.bucket('members').delete(uid)) this.changed('members');
  }

  watchStatus(teamId: ID, status: PlanStatus[], cb: (docs: PlanDoc[]) => void): Unsub {
    return this.watch(teamId, 'docs', (docs) => cb(docs.filter((d) => status.includes(d.status))));
  }

  async publishSurvey(token: string, data: PublicSurvey) {
    this.write('public', { ...data, id: token });
  }
  async maskSurvey() {}
  async setSurveyOpen(token: string, open: boolean, roster: Record<ID, string>, late = false) {
    const s = this.bucket('public').get(token);
    if (s) this.write('public', { ...s, open, late, roster: open ? roster : {} } as Row<PublicSurvey>);
  }
  async deleteSurvey(token: string) {
    this.bucket('public').delete(token);
    this.changed('public');
    this.bucket(`r:${token}`).clear();
    this.changed(`r:${token}`);
  }
  watchResponses(token: string, cb: (list: WellnessResponse[]) => void): Unsub {
    return this.listen(`r:${token}`, cb as (docs: unknown[]) => void);
  }

  survey(token: string): PublicSurvey | null {
    return (this.bucket('public').get(token) as Row<PublicSurvey> | undefined) ?? null;
  }
  respond(token: string, r: WellnessResponse) {
    this.write(`r:${token}`, r);
  }
  answered(token: string, playerId: string) {
    return this.bucket(`r:${token}`).has(playerId);
  }

  private write(key: string, doc: { id: ID }) {
    this.bucket(key).set(doc.id, doc);
    this.changed(key);
  }

  /** Carga el club ficticio, con fechas alrededor de hoy. */
  async fill() {
    const c = demoContent();
    this.write('teams', c.team);
    for (const m of c.members) this.write('members', { ...m, id: m.uid } as Row<Member>);
    await this.putMany(c.team.id, 'players', c.players);
    await this.putMany(c.team.id, 'docs', c.docs);
    await this.putMany(c.team.id, 'attendance', c.attendance);
    await this.putMany(c.team.id, 'exercises', c.exercises);
    await this.putMany(c.team.id, 'events', c.events);
    await this.putMany(c.team.id, 'surveys', c.surveys.map((s) => s.survey));
    await this.putMany(c.team.id, 'matches', c.matches);
    for (const s of c.surveys) {
      this.write('public', { ...s.open, id: s.survey.id });
      for (const r of s.responses) this.respond(s.survey.id, r);
    }
    await this.flush();
  }
}

let current: Promise<DemoBackend> | null = null;

function wipe() {
  try {
    keys().forEach((k) => sessionStorage.removeItem(k));
    sessionStorage.removeItem(DAY);
    sessionStorage.removeItem('mv.fresh');
    localStorage.removeItem('mv.train');
    for (const k of Object.keys(localStorage)) if (k === `mv.me.${DEMO_UID}` || k === 'mv.cat.demo') localStorage.removeItem(k);
  } catch {
    // Sin almacenamiento no hay nada que borrar
  }
}

async function start(): Promise<DemoBackend> {
  // Los datos van alrededor de hoy: si la pestaña quedó abierta de otro día, se arman de nuevo
  if (sessionStorage.getItem(DAY) !== todayISO()) wipe();
  const b = await DemoBackend.load(new TabKV());
  if (!b.teams().length) await b.fill();
  sessionStorage.setItem(DAY, todayISO());
  return b;
}

export const demoAccount: Account = { uid: DEMO_UID, name: 'Entrenador de prueba' };

export function openDemo(): Promise<DemoBackend> {
  current ??= start();
  return current;
}

/** Salir: el club ficticio y todo lo que se escribió en él se borran. */
export async function closeDemo() {
  const b = await current;
  current = null;
  markDemo(false);
  b?.discard();
  wipe();
}

// ---------------- La encuesta, como la ve la jugadora ----------------

export async function getPublicSurvey(token: string): Promise<PublicSurvey | null> {
  return (await openDemo()).survey(token);
}

export async function submitWellness(token: string, r: Omit<WellnessResponse, 'id' | 'at'>): Promise<'ok' | 'repetida' | 'cerrada'> {
  const b = await openDemo();
  if (!b.survey(token)?.open) return 'cerrada';
  if (b.answered(token, r.playerId)) return 'repetida';
  b.respond(token, { ...r, id: r.playerId, at: Date.now() });
  return 'ok';
}
