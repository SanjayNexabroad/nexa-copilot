import { EventEmitter } from 'node:events';
import type { StudentReportAdminRow } from '../../shared/types.js';

const emitter = new EventEmitter();
emitter.setMaxListeners(200);

export function publishLeadCreated(agencyId: string, lead: StudentReportAdminRow): void {
  emitter.emit(`agency:${agencyId}`, { type: 'lead_created', lead });
}

export function subscribeAgencyEvents(
  agencyId: string,
  handler: (payload: { type: 'lead_created'; lead: StudentReportAdminRow }) => void,
): () => void {
  const channel = `agency:${agencyId}`;
  emitter.on(channel, handler);
  return () => {
    emitter.off(channel, handler);
  };
}
