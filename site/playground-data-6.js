(function() {
  window.PG_CATS = window.PG_CATS || [];

  window.PG_CATS.push({
    id: 'ai-agui',
    name: 'AG-UI 对齐原语 · v2.99.0',
    demos: [
      {
        id: 'subagent-track',
        tag: 'NexusSubagent',
        title: '子代理进度卡组（四态+ACTIVITY 进度行）',
        desc: 'AG-UI SUBAGENT_*/ACTIVITY_* 对应物：running/done/suspended/error 四态卡组，内容事件带 subagentRunId 归因分流，activity_snapshot/delta 进度行实时上 summary 位',
        tpl: `
<div class="demo-col">
  <div class="demo-row" style="align-items:center">
    <button type="button" class="nux-btn" style="min-height:38px;padding:0 16px" @click="run" :disabled="streaming">{{ streaming ? '序列播放中…' : '播放模拟 SSE 序列' }}</button>
    <button type="button" class="nux-btn" style="min-height:38px;padding:0 16px" @click="reset">重置</button>
  </div>
  <nux-subagent-track :items="subagents" :activities="activities" style="max-width:36em"></nux-subagent-track>
  <p class="demo-note">检索席 done（带思考+工具+进度行摘要）· 写作席 suspended（挂起等输入，非失败）· 评审席 error。详见 llms.txt「AI 事件面 ↔ AG-UI 1.0 对照表」。</p>
</div>`,
        code: `const msg = {};
NexusChat.routeRichEvent(msg, 'subagent_started', { subagentRunId: 'sa-1', label: '检索席' });
NexusChat.routeRichEvent(msg, 'activity_snapshot', { messageId: 'act1', activityType: 'search_step',
  content: { q: '时间线', hit: 3 }, subagentRunId: 'sa-1' });   // 进度行上 summary 位
NexusChat.routeRichEvent(msg, 'subagent_finished', { subagentRunId: 'sa-1', outcome: 'success' });
// suspended：outcome:'suspended' + interrupt_ids；error：subagent_failed{message}`,
        data() {
          return { streaming: false, subagents: [], activities: [], timer: null, i: 0 };
        },
        methods: {
          run() {
            this.reset();
            this.streaming = true;
            const seq = [
              ['subagent_started', { subagentRunId: 'sa-research', label: '检索席' }],
              ['thinking', { subagentRunId: 'sa-research', content: '先查时间线，再交叉验证两路来源。' }],
              ['tool', { subagentRunId: 'sa-research', id: 't1', name: 'web_search', args: { q: '时间线' } }],
              ['activity_snapshot', { messageId: 'act1', activityType: 'search_step', content: { q: '时间线', hit: 12 }, subagentRunId: 'sa-research' }],
              ['activity_delta', { messageId: 'act1', activityType: 'search_step', patch: [{ op: 'replace', path: '/hit', value: 30 }] }],
              ['tool_result', { subagentRunId: 'sa-research', id: 't1', result: '30 条命中', duration_ms: 820 }],
              ['subagent_finished', { subagentRunId: 'sa-research', outcome: 'success', result: '时间线 30 条', duration_ms: 1500 }],
              ['subagent_started', { subagentRunId: 'sa-writer', label: '写作席' }],
              ['subagent_finished', { subagentRunId: 'sa-writer', outcome: 'suspended', interrupt_ids: ['it-9'] }],
              ['subagent_started', { subagentRunId: 'sa-critic', label: '评审席' }],
              ['subagent_failed', { subagentRunId: 'sa-critic', message: '上游 429 限流，建议稍后重试' }]
            ];
            const msg = { subagents: this.subagents, activities: this.activities };
            this.timer = setInterval(() => {
              if (this.i >= seq.length) { clearInterval(this.timer); this.streaming = false; return; }
              const ev = seq[this.i++];
              NexusChat.routeRichEvent(msg, ev[0], JSON.parse(JSON.stringify(ev[1])));
            }, 550);
          },
          reset() {
            clearInterval(this.timer);
            this.streaming = false; this.i = 0;
            this.subagents = []; this.activities = [];
          }
        },
        teardown() { clearInterval(this.timer); }
      }
    ]
  });
})();

(function() {
  window.PG_CATS = window.PG_CATS || [];

  window.PG_CATS.push({
    id: 'responsive',
    name: '多端适配',
    demos: [
      {
        id: 'bp-live',
        tag: '--nx-bp-* 断点令牌',
        title: '断点档位实况',
        desc: '六正式档实时命中显示（拖动窗口宽度看档位切换）；档位值单源 nexus-tokens.css --nx-bp-* 族，媒体查询写 range syntax',
        tpl: `
<div class="demo-col" style="max-width:none">
  <div class="d-bp-grid">
    <div class="d-bp-cell" v-for="b in bps" :key="b.n" :class="{ hit: cur === b.n }">
      <span class="d-bp-name">{{ b.n }}</span><span class="d-bp-px">{{ b.px }}px</span>
    </div>
    <div class="d-bp-cell is-legacy" v-for="l in legacy" :key="l.n" :class="{ hit: cur === l.n }">
      <span class="d-bp-name">{{ l.n }}</span><span class="d-bp-px">{{ l.px }}px 过渡档</span>
    </div>
  </div>
  <p class="demo-note">当前命中：<strong>{{ cur }}</strong> —— JS 单一移动分界 768（NexusMobile.isMobile）</p>
</div>`,
        code: `/* 档位单源 nexus-tokens.css；@media 直接写值（条件不支持 var()） */
:root { --nx-bp-sm: 480px; --nx-bp-md: 768px; --nx-bp-tablet: 820px;
        --nx-bp-lg: 1024px; --nx-bp-xl: 1440px; --nx-bp-2xl: 1600px; }

@media (width >= 1024px) { .dashboard { grid-template-columns: 260px 1fr; } }
/* 过渡档 1100/1280/1400 仅存量仓沿用，新增页面/新仓禁用 */`,
        data() {
          return {
            bps: [{n:'sm',px:480},{n:'md',px:768},{n:'tablet',px:820},{n:'lg',px:1024},{n:'xl',px:1440},{n:'2xl',px:1600}],
            legacy: [{n:'legacy-a',px:1100},{n:'legacy-b',px:1280},{n:'legacy-c',px:1400}],
            cur: 'xs (<480)'
          };
        },
        mounted() {
          const all = this.bps.concat(this.legacy);
          this._mq = all.map(b => [b.n, window.matchMedia('(min-width: ' + b.px + 'px)')]);
          this._apply = () => {
            let hit = 'xs (<480)';
            this._mq.forEach(([n, m]) => { if (m.matches) hit = n; });
            this.cur = hit;
          };
          this._mq.forEach(([, m]) => m.addEventListener('change', this._apply));
          this._apply();
        },
        beforeUnmount() { this._mq.forEach(([, m]) => m.removeEventListener('change', this._apply)); }
      },
      {
        id: 'cq-live',
        tag: '.nx-container 容器查询',
        title: '容器级响应式',
        desc: '同一段卡片代码放在窄容器与宽容器里各自取档（@container 响应容器宽而非视口）；老内核自动回退，宿主按同档位补视口媒体查询双写兜底',
        tpl: `
<div class="d-cq">
  <div class="d-cq-box d-cq-narrow nx-container">
    <p class="demo-note">窄容器 300px</p>
    <div class="d-cq-list"><div class="d-cq-card" v-for="i in 3" :key="i">卡 {{ i }}</div></div>
  </div>
  <div class="d-cq-box d-cq-wide nx-container">
    <p class="demo-note">宽容器（随页面伸缩）</p>
    <div class="d-cq-list"><div class="d-cq-card" v-for="i in 3" :key="'w'+i">卡 {{ i }}</div></div>
  </div>
</div>`,
        code: `<!-- 容器挂 .nx-container（container-type:inline-size） -->
<div class="panel nx-container">
  <div class="card-list">…</div>
</div>

<style>
/* 容器 ≥420px 时卡片双列；同一组件在侧栏/弹窗里自动单列 */
@container nx-container (width >= 420px) { .card-list { grid-template-columns: 1fr 1fr; } }
/* 老内核双写兜底：视口同档位补一条 */
@media (width >= 480px) { .card-list { grid-template-columns: 1fr 1fr; } }
</style>`,
        data() { return {}; }
      }
    ]
  });
})();
