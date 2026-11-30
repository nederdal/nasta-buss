export const stockholmClock = new Intl.DateTimeFormat('sv-SE', {
  timeZone: 'Europe/Stockholm', hour: '2-digit', minute: '2-digit',
});

const stockholmWallTime = new Intl.DateTimeFormat('sv-SE', {
  timeZone: 'Europe/Stockholm', year: 'numeric', month: '2-digit', day: '2-digit',
  hour: '2-digit', minute: '2-digit', second: '2-digit',
});
const unavailableDepartures = new Set([
  'NOTEXPECTED', 'NOTCALLED', 'CANCELLED', 'INHIBITED', 'BOARDINGCLOSED',
  'DEPARTED', 'PASSED', 'MISSED', 'REPLACED', 'ASSUMEDDEPARTED',
]);
const unavailableJourneys = new Set(['NOTEXPECTED', 'NOTRUN', 'CANCELLED', 'ABORTED']);

function stockholmTimestamp(value, reference) {
  if (typeof value !== 'string') return NaN;
  if (/(?:Z|[+-]\d{2}:\d{2})$/i.test(value)) return Date.parse(value);
  if (!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}$/.test(value)) return NaN;

  // SL sends Stockholm wall times. During the repeated autumn hour,
  // choose the occurrence closest to the scheduled time or fetch time.
  const wallTime = Date.parse(value + 'Z');
  const candidates = [1, 2].map(hours => wallTime - hours * 3600000);
  const localTime = value.replace('T', ' ');
  const matches = candidates.filter(time =>
    Number.isFinite(time) && stockholmWallTime.format(time).replace(',', '') === localTime,
  );
  return matches.sort((a, b) => Math.abs(a - reference) - Math.abs(b - reference))[0] ?? NaN;
}

function departuresFrom(payload) {
  if (!Array.isArray(payload?.departures)) throw new Error('Ogiltigt svar från SL');
  return payload.departures;
}

function availableBus(departure) {
  return departure?.line?.transport_mode === 'BUS' && departure.line.designation &&
    !unavailableDepartures.has(departure.state) &&
    !unavailableJourneys.has(departure.journey?.state);
}

function tripKey(departure) {
  return [departure.line.id, departure.direction_code, departure.journey.id].join('/');
}

export function homeTrips(payload) {
  const arrivals = departuresFrom(payload).filter(departure => availableBus(departure) &&
    departure.stop_area?.id === 40111 && departure.journey?.id != null);
  const stopsByTrip = new Map(arrivals.map(departure => [tripKey(departure), departure.scheduled]));

  return departure => {
    if (departure.journey?.id == null) return false;
    const jarlaTime = stopsByTrip.get(tripKey(departure));
    return typeof jarlaTime === 'string' && jarlaTime > departure.scheduled;
  };
}

export function readDepartures(payload, now = Date.now(), matchesRoute = departure =>
  departure.destination?.trim().toLowerCase() === 'slussen',
) {
  return departuresFrom(payload).flatMap(departure => {
    const line = departure?.line;
    if (!availableBus(departure) || !matchesRoute(departure)) return [];

    const scheduled = stockholmTimestamp(departure.scheduled, now);
    const expected = stockholmTimestamp(departure.expected, Number.isFinite(scheduled) ? scheduled : now);
    const time = Number.isFinite(expected) ? expected : scheduled;
    if (!Number.isFinite(time) || time < now) return [];

    return [{
      line: String(line.designation),
      time,
      scheduled: Number.isFinite(scheduled) ? scheduled : null,
      forecastDiffers: Number.isFinite(expected) && Number.isFinite(scheduled) &&
        stockholmClock.format(expected) !== stockholmClock.format(scheduled),
      delay: Number.isFinite(scheduled) ? Math.max(0, Math.round((time - scheduled) / 60000)) : 0,
    }];
  }).sort((a, b) => a.time - b.time);
}
