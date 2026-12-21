(function () {
  const FALLBACK = {
    primary: '#0f766e', success: '#10b981', warning: '#f59e0b',
    danger: '#ef4444', info: '#3b82f6',
    text: '#475569', muted: '#64748b', border: 'rgba(0,0,0,0.08)',
    surface: '#ffffff'
  }

  function readToken(name) {
    return (getComputedStyle(document.body).getPropertyValue(name) || '').trim()
  }

  function palette() {
    const pick = (n, f) => readToken(n) || f
    return {
      primary: pick('--nx-primary', FALLBACK.primary),
      success: pick('--nx-success', FALLBACK.success),
      warning: pick('--nx-warning', FALLBACK.warning),
      danger: pick('--nx-danger', FALLBACK.danger),
      info: pick('--nx-info', FALLBACK.info),
      text: pick('--nx-text-secondary', FALLBACK.text),
      muted: pick('--nx-text-muted', FALLBACK.muted),
      border: pick('--nx-border', FALLBACK.border),
      surface: pick('--nx-bg-surface', FALLBACK.surface)
    }
  }

  function deepMerge(base, extra) {
    const out = Object.assign({}, base)
    Object.keys(extra || {}).forEach(k => {
      const v = extra[k]
      const bothObject = v && typeof v === 'object' && !Array.isArray(v) &&
        base[k] && typeof base[k] === 'object' && !Array.isArray(base[k])
      out[k] = bothObject ? deepMerge(base[k], v) : v
    })
    return out
  }

  function baseOption() {
    const p = palette()
    const axis = {
      axisLine: { lineStyle: { color: p.border } },
      axisLabel: { color: p.muted },
      splitLine: { lineStyle: { color: p.border } }
    }
    return {
      color: [p.primary, p.success, p.warning, p.danger, p.info],
      textStyle: { color: p.text, fontFamily: 'inherit' },
      backgroundColor: 'transparent',
      tooltip: { backgroundColor: p.surface, borderColor: p.border, textStyle: { color: p.text } },
      legend: { textStyle: { color: p.text } },
      grid: { left: 12, right: 16, top: 36, bottom: 12, containLabel: true },
      xAxis: axis,
      yAxis: axis
    }
  }

  function buildOption(extra) {
    return deepMerge(baseOption(), extra || {})
  }

  const NuxChart = {
    name: 'NuxChart',
    props: {
      option: { type: Object, default: () => ({}) },
      height: { type: [Number, String], default: 320 },
      loading: { type: Boolean, default: false },
      autoresize: { type: Boolean, default: true },
      empty: { type: Boolean, default: false }
    },
    data() {
      return { engine: null, ro: null, mo: null, noEngine: false }
    },
    computed: {
      cssHeight() {
        return typeof this.height === 'number' ? this.height + 'px' : this.height
      }
    },
    methods: {
      palette: palette,
      baseOption: baseOption,
      deepMerge: deepMerge,
      mergedOption() {
        return buildOption(this.option)
      },
      render() {
        if (!this.engine) return
        this.engine.setOption(this.mergedOption(), true)
        if (this.loading) {
          this.engine.showLoading('default', { text: '', color: palette().primary, maskColor: 'transparent' })
        } else {
          this.engine.hideLoading()
        }
      },
      resize() {
        if (this.engine) this.engine.resize()
      }
    },
    mounted() {
      if (!window.echarts) {
        this.noEngine = true
        return
      }
      this.engine = window.echarts.init(this.$refs.el, null, { renderer: 'canvas' })
      this.render()
      if (this.autoresize && window.ResizeObserver) {
        this.ro = new ResizeObserver(() => this.resize())
        this.ro.observe(this.$refs.el)
      }
      if (window.MutationObserver) {
        this.mo = new MutationObserver(() => this.render())
        this.mo.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme', 'class'] })
      }
    },
    watch: {
      option: { deep: true, handler() { this.render() } },
      loading() { this.render() }
    },
    beforeUnmount() {
      if (this.ro) this.ro.disconnect()
      if (this.mo) this.mo.disconnect()
      if (this.engine) {
        this.engine.dispose()
        this.engine = null
      }
    },
    template: `
      <div class="nux-chart">
        <div ref="el" class="nux-chart-canvas" :style="{ height: cssHeight }"></div>
        <div v-if="noEngine" class="nux-chart-empty">图表引擎未加载（请先引入 echarts.min.js）</div>
        <div v-else-if="empty" class="nux-chart-empty"><slot name="empty">暂无数据</slot></div>
      </div>
    `
  }

  const NexusChart = {
    palette: palette,
    baseOption: baseOption,
    buildOption: buildOption,
    instance(dom) {
      return window.echarts && dom ? window.echarts.getInstanceByDom(dom) : null
    },
    render(dom, extra, opts) {
      if (!window.echarts || !dom) return null
      const o = opts || {}
      let chart = window.echarts.getInstanceByDom(dom)
      if (!chart) chart = window.echarts.init(dom, o.theme || null, { renderer: o.renderer || 'canvas' })
      chart.setOption(buildOption(extra), true)
      if (o.loading) {
        chart.showLoading('default', { text: '', color: palette().primary, maskColor: 'transparent' })
      } else {
        chart.hideLoading()
      }
      if (o.autoresize && window.ResizeObserver && !dom.__nxChartRO) {
        const ro = new ResizeObserver(() => { chart.resize() })
        ro.observe(dom)
        dom.__nxChartRO = ro
      }
      return chart
    },
    refresh(dom, extra) {
      const chart = this.instance(dom)
      if (chart) chart.setOption(buildOption(extra), true)
      return chart
    },
    resize(dom) {
      const chart = this.instance(dom)
      if (chart) chart.resize()
    },
    dispose(dom) {
      if (dom && dom.__nxChartRO) { dom.__nxChartRO.disconnect(); dom.__nxChartRO = null }
      const chart = this.instance(dom)
      if (chart) chart.dispose()
    }
  }

  window.NuxChart = NuxChart
  window.NexusChart = NexusChart
})()
