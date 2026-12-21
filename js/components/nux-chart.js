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

  function baseOptionFrom(pal) {
    const axis = {
      axisLine: { lineStyle: { color: pal.border } },
      axisLabel: { color: pal.muted },
      splitLine: { lineStyle: { color: pal.border } }
    }
    return {
      color: [pal.primary, pal.success, pal.warning, pal.danger, pal.info],
      textStyle: { color: pal.text, fontFamily: 'inherit' },
      backgroundColor: 'transparent',
      tooltip: { backgroundColor: pal.surface, borderColor: pal.border, textStyle: { color: pal.text } },
      legend: { textStyle: { color: pal.text } },
      grid: { left: 12, right: 16, top: 36, bottom: 12, containLabel: true },
      xAxis: axis,
      yAxis: axis
    }
  }

  function baseOption() {
    return baseOptionFrom(palette())
  }

  const themeRegistry = {}
  const watched = new Set()
  let themeObserver = null

  function themeParts(name) {
    const def = name && themeRegistry[name]
    if (def && typeof def.base === 'function') return { base: def.base() }
    return { base: baseOptionFrom(def && typeof def.palette === 'function' ? def.palette() : palette()) }
  }

  function buildFor(dom) {
    const st = dom.__nxState
    if (!st) return null
    return deepMerge(themeParts(st.theme).base, st.extra || {})
  }

  function applyTo(dom) {
    const chart = window.echarts && window.echarts.getInstanceByDom(dom)
    if (!chart || !dom.__nxState) return null
    chart.setOption(buildFor(dom), true)
    return chart
  }

  function ensureThemeObserver() {
    if (themeObserver || !window.MutationObserver) return
    themeObserver = new MutationObserver(() => { watched.forEach(d => { try { applyTo(d) } catch (e) {} }) })
    themeObserver.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme', 'class'] })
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
        return deepMerge(baseOption(), this.option)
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
    buildOption(extra, theme) {
      return deepMerge(themeParts(theme).base, extra || {})
    },
    registerTheme(name, def) {
      themeRegistry[name] = def || {}
      watched.forEach(d => { if (d.__nxState && d.__nxState.theme === name) applyTo(d) })
    },
    theme(name) { return themeRegistry[name] || null },
    instance(dom) {
      return window.echarts && dom ? window.echarts.getInstanceByDom(dom) : null
    },
    render(dom, extra, opts) {
      if (!window.echarts || !dom) return null
      const o = opts || {}
      const theme = o.theme || null
      let chart = window.echarts.getInstanceByDom(dom)
      if (!chart) chart = window.echarts.init(dom, null, { renderer: o.renderer || 'canvas' })
      dom.__nxState = { extra: extra || {}, theme: theme }
      chart.setOption(buildFor(dom), true)
      if (o.loading) {
        chart.showLoading('default', { text: '', color: palette().primary, maskColor: 'transparent' })
      } else {
        chart.hideLoading()
      }
      if (o.autoresize && window.ResizeObserver) {
        if (dom.__nxChartRO) dom.__nxChartRO.disconnect()
        dom.__nxChartRO = new ResizeObserver(() => { const c = window.echarts.getInstanceByDom(dom); if (c) c.resize() })
        dom.__nxChartRO.observe(dom)
      }
      if (o.watchTheme !== false) {
        watched.add(dom)
        ensureThemeObserver()
      }
      if (o.autoDispose && window.MutationObserver && !dom.__nxDisposeMO) {
        const mo = new MutationObserver(() => {
          if (!document.contains(dom)) { NexusChart.dispose(dom); mo.disconnect() }
        })
        mo.observe(document.body, { childList: true, subtree: true })
        dom.__nxDisposeMO = mo
      }
      return chart
    },
    refresh(dom, extra) {
      if (dom && dom.__nxState) dom.__nxState.extra = extra || {}
      return applyTo(dom)
    },
    resize(dom) {
      const chart = this.instance(dom)
      if (chart) chart.resize()
    },
    dispose(dom) {
      if (!dom) return
      if (dom.__nxChartRO) { dom.__nxChartRO.disconnect(); dom.__nxChartRO = null }
      if (dom.__nxDisposeMO) { dom.__nxDisposeMO.disconnect(); dom.__nxDisposeMO = null }
      watched.delete(dom)
      const chart = window.echarts && window.echarts.getInstanceByDom(dom)
      if (chart) chart.dispose()
      dom.__nxState = null
    }
  }

  window.NuxChart = NuxChart
  window.NexusChart = NexusChart
})()
