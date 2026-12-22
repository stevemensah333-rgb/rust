// The identity of one learner's saved attempt at one official experiment:
// learner/class scope + stable experiment ID. Route origin is deliberately
// not part of it (C02): town, catalogue, hub, teacher preview, assignment and
// Field Scan all reach the same saved attempt. Pure, no storage import.
export function experimentSessionKey(profileId: string, experimentId: string): string {
  return `experimentSession:${profileId}:${experimentId}`
}
