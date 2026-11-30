import { homeTrips, readDepartures, stockholmClock } from './departures.js';

const endpoint = 'https://transport.integration.sl.se/v1/sites';
const routes = {
  city: { site: 9429, origin: 'Järla station', destination: 'Slussen' },
  home: { site: 9192, origin: 'Slussen', destination: 'Järla station' },
};
const refreshInterval = 30_000;
const nearbyDepartureWindow = 30 * 60_000;
const byId = id => document.getElementById(id);
const refreshButton = byId('refresh');
let departures = [];
let lastSuccess = null;
let lastAttempt = 0;
let route = routes.city;
let request = null;
let failed = false;

function element(tag, className, value) {
  const node = document.createElement(tag);
  node.className = className;
  node.textContent = value;
  return node;
}

function remaining(time, now) {
  return Math.ceil((time - now) / 60000);
}

function detail(departure, now, showRemaining = false) {
  const row = element('div', 'departure', '');
  const line = element('span', 'line', departure.line);
  line.setAttribute('aria-label', 'Linje ' + departure.line);
  const time = element('time', '', stockholmClock.format(departure.time));
  time.dateTime = new Date(departure.time).toISOString();
  const times = element('div', 'departure-times', '');
  if (departure.forecastDiffers) times.append('Prognos ');
  times.append(time);
  if (departure.forecastDiffers) {
    const scheduled = element('time', 'scheduled', stockholmClock.format(departure.scheduled));
    scheduled.dateTime = new Date(departure.scheduled).toISOString();
    const timetable = element('span', 'timetable', 'Tidtabell ');
    timetable.append(scheduled);
    times.append(timetable);
  }
  row.append(line, times);
  if (departure.delay) row.append(element('span', 'delay', departure.delay + ' min sen'));
  if (showRemaining) {
    const minutes = remaining(departure.time, now);
    row.append(element('span', 'remaining', minutes === 0 ? 'Avgår nu' : 'Avgår om ' + minutes + ' min'));
  }
  return row;
}

function render() {
  const now = Date.now();
  const [next, ...following] = departures.filter(departure => departure.time >= now).slice(0, 4);
  byId('next-data').hidden = !next;
  byId('empty-state').hidden = Boolean(next);
  const showEmptyMessage = failed || lastSuccess !== null;
  byId('journey-planner').hidden = !showEmptyMessage;

  if (next) {
    const minutes = remaining(next.time, now);
    byId('minutes').textContent = minutes <= 1 ? 'Nu' : minutes;
    byId('unit').hidden = minutes <= 1;
    const countdownSource = byId('countdown-source');
    if (countdownSource) countdownSource.hidden = !next.forecastDiffers;
    byId('next-detail').replaceChildren(detail(next, now));
  } else {
    byId('empty').textContent = showEmptyMessage
      ? 'Inga avgångar kunde visas just nu.'
      : 'Hämtar avgångar från SL…';
  }

  byId('departures').replaceChildren(...following.map(departure => {
    const item = document.createElement('li');
    item.append(detail(departure, now, true));
    return item;
  }));
  byId('no-following').hidden = !next || following.length > 0;
  const followingTitle = byId('following-title');
  const nextAfter = following[0];
  const heading = nextAfter && nextAfter.time - now <= nearbyDepartureWindow
    ? 'Stressa inte, det går fler bussar :)'
    : 'Därefter';
  if (followingTitle.textContent !== heading) followingTitle.textContent = heading;
  followingTitle.parentElement.hidden = !next;

  const status = byId('status');
  let label = lastSuccess ? '' : 'Ansluter till SL';
  if (failed) label = next ? 'Kontakt med SL saknas · äldre uppgifter' : 'Kontakt med SL saknas';
  if (status.textContent !== label) status.textContent = label;
  status.dataset.error = String(failed);

  byId('updated').hidden = !lastSuccess;
  if (lastSuccess) byId('updated').textContent = 'Senast hämtat ' + stockholmClock.format(lastSuccess);
}

async function fetchDepartures(site, forecast, signal) {
  const url = endpoint + '/' + site + '/departures?transport=BUS&forecast=' + forecast;
  const response = await fetch(url, { signal, cache: 'no-store' });
  if (!response.ok) throw new Error('SL HTTP ' + response.status);
  return response.json();
}

async function refresh() {
  if (request) return;
  const controller = new AbortController();
  request = controller;
  lastAttempt = Date.now();
  refreshButton.disabled = true;
  const timeout = setTimeout(() => controller.abort(), 10_000);
  try {
    const { signal } = controller;
    const [payload, jarla] = await Promise.all([
      fetchDepartures(route.site, 120, signal),
      route === routes.home ? fetchDepartures(routes.city.site, 150, signal) : undefined,
    ]);
    if (request !== controller) return;
    const now = Date.now();
    departures = readDepartures(payload, now, jarla ? homeTrips(jarla) : undefined);
    lastSuccess = now;
    failed = false;
  } catch {
    controller.abort();
    if (request === controller) failed = true;
  } finally {
    clearTimeout(timeout);
    if (request === controller) {
      request = null;
      refreshButton.disabled = false;
      render();
    }
  }
}

for (const input of document.querySelectorAll('input[name="route"]')) {
  input.addEventListener('change', () => {
    route = routes[input.value];
    request?.abort();
    request = null;
    departures = [];
    lastSuccess = null;
    failed = !navigator.onLine;
    byId('origin').textContent = 'Från ' + route.origin;
    byId('destination').textContent = 'Mot ' + route.destination;
    render();
    refresh();
  });
}

function refreshIfDue() {
  if (!document.hidden && Date.now() - lastAttempt >= refreshInterval) refresh();
}

refreshButton.addEventListener('click', refresh);
document.addEventListener('visibilitychange', () => {
  render();
  refreshIfDue();
});
window.addEventListener('online', refresh);
window.addEventListener('offline', () => {
  failed = true;
  render();
});
setInterval(() => {
  if (document.hidden) return;
  render();
  refreshIfDue();
}, 1000);
document.querySelector('input[value="city"]').checked = true;
refresh();

if ('serviceWorker' in navigator) {
  navigator.serviceWorker.register('./sw.js').catch(error => console.error('PWA', error));
}
