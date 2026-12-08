// Off by default. The test-campaign script (backend/scripts/test-campaign.js) turns it on to
// show, in its report, exactly what each AI call was sent and what came back.
export const recorder = { on: false, calls: [] };

export function record(entry) {
  if (recorder.on) recorder.calls.push({ at: new Date().toISOString(), ...entry });
}
