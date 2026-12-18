import { colors, metrics, pct, date, format } from './format.js';
const compact = new Intl.NumberFormat('en', {
  notation: 'compact',
  maximumFractionDigits: 1,
});

export default {
  template: '#chart-template',
  props: { mini: Boolean, metric: String, rows: Array },
  data() {
    return { metrics, width: this.mini ? 120 : 600, active: null };
  },
  watch: {
    rows() {
      this.active = null;
    },
  },
  mounted() {
    if (this.mini) return;
    this.observer = new ResizeObserver(() => {
      this.width = this.$el.clientWidth;
    });
    this.observer.observe(this.$el);
  },
  beforeUnmount() {
    this.observer?.disconnect();
  },
  computed: {
    height() {
      return this.mini ? 52 : 210;
    },
    left() {
      return this.mini ? 2 : 48;
    },
    base() {
      return this.height - (this.mini ? 2 : 29);
    },
    span() {
      return this.width - this.left - (this.mini ? 2 : 22);
    },
    gradient() {
      return this.mini ? this.metric : 'main';
    },
    color() {
      return this.mini
        ? colors[Object.keys(metrics).indexOf(this.metric)]
        : '#078369';
    },
    values() {
      return this.rows.map((row) => row[this.metric]);
    },
    max() {
      return Math.max(0, ...this.values.filter((v) => v != null)) * 1.12 || 1;
    },
    levels() {
      return Array.from({ length: 5 }, (_, i) => {
        const v = (this.max * i) / 4;
        return {
          y: this.y(v),
          label: this.metric === 'error_rate_pct' ? pct(v) : compact.format(v),
        };
      });
    },
    ticks() {
      const count = Math.min(this.rows.length, this.width < 450 ? 4 : 7);
      return Array.from({ length: count }, (_, i) =>
        Math.round((i * (this.rows.length - 1)) / Math.max(count - 1, 1)),
      );
    },
    lines() {
      // A missing observation ends the current line rather than connecting across the gap.
      const lines = [];
      let points = [];
      this.values.forEach((v, i) => {
        if (v == null) return;
        points.push(this.x(i) + ' ' + this.y(v));
        if (this.values[i + 1] != null) return;
        const start = this.x(i + 1 - points.length),
          path = 'M' + points.join(' L');
        lines.push({
          start,
          path,
          end: this.x(i),
          y: this.y(v),
          single: points.length === 1,
          area: path + ' V' + this.base + ' H' + start + ' Z',
        });
        points = [];
      });
      return lines;
    },
    tipLeft() {
      return (
        Math.max(0, Math.min(this.width - 145, this.x(this.active) - 60)) + 'px'
      );
    },
  },
  methods: {
    date,
    format,
    x(i) {
      return this.left + (this.span * i) / Math.max(this.rows.length - 1, 1);
    },
    y(v) {
      return this.base - ((this.base - (this.mini ? 4 : 14)) * v) / this.max;
    },
    move(delta) {
      this.active = Math.max(
        0,
        Math.min(this.rows.length - 1, (this.active ?? 0) + delta),
      );
    },
    inspect(event) {
      if (this.mini) return;
      const offset =
        event.clientX - this.$el.getBoundingClientRect().left - this.left;
      this.active = Math.round(
        Math.max(0, Math.min(1, offset / this.span)) * (this.rows.length - 1),
      );
    },
  },
};
