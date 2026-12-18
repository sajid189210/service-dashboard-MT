import { format, metrics } from './format.js';

export default {
  template: '#table-template',
  props: { rows: Array, service: String },
  watch: {
    service() {
      this.search = '';
    },
  },
  emits: ['select'],
  data() {
    return {
      search: '',
      sort: 'errors',
      direction: -1,
      columns: {
        service: 'Service',
        ...metrics,
        p95_ms: 'P95 latency',
        cost_usd: 'Cost',
      },
    };
  },
  computed: {
    visible() {
      const key = this.sort;
      return this.rows
        .filter((row) => row.service.includes(this.search.toLowerCase()))
        .sort(
          (a, b) =>
            this.direction *
            (key === 'service'
              ? a.service.localeCompare(b.service)
              : a[key] - b[key]),
        );
    },
  },
  methods: {
    format,
    order(key) {
      return key !== this.sort
        ? null
        : this.direction === 1
          ? 'ascending'
          : 'descending';
    },
    sortBy(key) {
      this.direction =
        key === this.sort ? -this.direction : key === 'service' ? 1 : -1;
      this.sort = key;
    },
  },
};
