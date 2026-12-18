import { createApp } from '/vendor/vue.js';
import {
  number,
  comparisonRate,
  date,
  period,
  shift,
  format,
  metrics,
} from './format.js';
import TrendChart from './TrendChart.js';
import ServiceTable from './ServiceTable.js';

const root = document.querySelector('#dashboard');
const { first, latest } = root.dataset;
const dialog = document.querySelector('#notes-dialog');
function openNotes(filters) {
  const selected = Boolean(filters?.from);
  dialog.querySelector('#note-scope').textContent = selected
    ? period(filters.from, filters.to) +
      ' · ' +
      (filters.service || 'All services')
    : 'Full snapshot · all services';
  for (const note of dialog.querySelectorAll('#issues p')) {
    const { date, service } = note.dataset;
    note.hidden =
      selected &&
      (date < filters.from ||
        date > filters.to ||
        (filters.service && service !== filters.service));
  }
  dialog.showModal();
}
document.querySelector('#notes').onclick = () => openNotes();
document.querySelector('#close').onclick = () => dialog.close();

let activeRequest;

async function api(path, params, signal) {
  const res = await fetch('/api/' + path + '?' + new URLSearchParams(params), {
    signal,
  });
  const data = await res.json();
  if (!res.ok) throw Error(data.error);
  return data;
}

function calendar(daily, to) {
  const readings = new Map(daily.map((row) => [row.date, row]));
  const days = [];
  for (let day = to; day >= first && days.length < 30; day = shift(day, -1)) {
    days.unshift(readings.get(day) || { date: day });
  }
  return days;
}

createApp({
  components: { TrendChart, ServiceTable },
  data() {
    return {
      metrics,
      first,
      latest,
      service: '',
      range: '1',
      from: shift(latest, -6),
      to: latest,
      metric: 'error_rate_pct',
      loading: true,
      error: '',
      showSkeleton: true,
      report: null,
      history: [],
      watch: null,
    };
  },
  computed: {
    finding() {
      return this.watch?.findings[0];
    },
    bars() {
      const { before, after } = this.finding;
      return [
        [this.watch.previous, before],
        [this.watch.current, after],
      ].map(([range, stats]) => ({
        range,
        label: comparisonRate(
          stats.error_rate_pct,
          stats === before ? after.error_rate_pct : before.error_rate_pct,
        ),
        width: (100 * stats.error_rate_pct) / after.error_rate_pct + '%',
      }));
    },
  },
  mounted() {
    this.refresh();
  },
  methods: {
    date,
    number,
    comparisonRate,
    format,
    period,
    openNotes,
    select(name) {
      this.service = name;
      this.refresh();
      window.scrollTo(0, 0);
    },
    comparison(key) {
      if (this.report.filters.from !== this.report.filters.to)
        return 'Selected period';
      const prev = this.history.at(-2)?.[key],
        current = this.report.totals[key];
      const rate = key === 'error_rate_pct';
      if (prev == null || current == null || (!prev && !rate))
        return 'No prior value';
      const delta = rate ? current - prev : (100 * (current - prev)) / prev;
      return (
        (delta > 0 ? '↑ ' : delta < 0 ? '↓ ' : '') +
        (delta && Math.abs(delta) < 0.005
          ? '<0.01'
          : Math.abs(delta).toFixed(2)) +
        (rate ? ' pp' : '%') +
        ' vs previous day'
      );
    },
    async refresh() {
      activeRequest?.abort();
      activeRequest = new AbortController();
      const { signal } = activeRequest;
      // Avoid flashing placeholders when the local API responds immediately.
      const timer = setTimeout(() => {
        if (!signal.aborted) this.showSkeleton = true;
      }, 150);
      this.loading = true;
      this.error = '';
      const custom = this.range === 'custom';
      const to = custom ? this.to : latest;
      const from = custom ? this.from : shift(to, 1 - Number(this.range));
      const params = { to };
      if (this.service) params.service = this.service;
      try {
        if (
          custom &&
          (!from || !to || from > to || from < first || to > latest)
        ) {
          throw Error(
            'Choose a valid date range within the snapshot. The start must be on or before the end.',
          );
        }
        const [report, history, watch] = await Promise.all([
          api('usage', { ...params, from }, signal),
          api('usage', params, signal),
          api('insights', params, signal),
        ]);
        if (signal.aborted) return;
        this.report = report;
        this.history = calendar(history.daily, to);
        this.watch = watch;
      } catch (error) {
        if (!signal.aborted) this.error = error.message;
      } finally {
        clearTimeout(timer);
        if (!signal.aborted) {
          this.loading = false;
          this.showSkeleton = false;
        }
      }
    },
  },
}).mount(root);
