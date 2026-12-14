(function() {
  window.PG_CATS = window.PG_CATS || [];

  window.PG_CATS.push({
    id: 'ai2',
    name: 'AI 能力进阶',
    demos: [
      {
        id: 'ai-brand',
        tag: 'nux-ai-badge / nux-ai-indicator / nux-ai-notice',
        title: 'AI 标识三件套',
        desc: '徽标标注身份，指示器呈现 AI 工作状态，标识条满足生成内容合规要求',
        tpl: `
<div class="demo-col">
  <div class="demo-row">
    <nux-ai-badge></nux-ai-badge>
    <nux-ai-badge text="AI 摘要"></nux-ai-badge>
    <nux-ai-badge tone="slate" size="sm"></nux-ai-badge>
  </div>
  <div class="demo-cells" style="grid-template-columns: repeat(auto-fit, minmax(230px, 1fr))">
    <div class="demo-cell"><nux-ai-indicator state="awaiting"></nux-ai-indicator></div>
    <div class="demo-cell"><nux-ai-indicator state="routing"></nux-ai-indicator></div>
    <div class="demo-cell"><nux-ai-indicator state="tool"></nux-ai-indicator></div>
    <div class="demo-cell"><nux-ai-indicator state="streaming"></nux-ai-indicator></div>
  </div>
  <nux-ai-notice>
    <a href="#" @click.prevent="note">如何核实</a>
  </nux-ai-notice>
</div>`,
        code: `<nux-ai-badge text="AI 摘要"></nux-ai-badge>
<nux-ai-indicator state="tool"></nux-ai-indicator>
<nux-ai-notice>如何核实</nux-ai-notice>`,
        methods: { note() { window.showToast('演示链接，指向核实指南', 'info'); } }
      },
      {
        id: 'ai-progress',
        tag: 'nux-ai-task-progress',
        title: 'AI 任务过程态',
        desc: '阶段步骤条 + 进度条 + 取消按钮，长任务不再像卡死',
        tpl: `
<div class="demo-col">
  <nux-ai-task-progress title="正在生成周报" :stages="stages" :current="stages[idx].key"
    :message="msgs[idx]" :findings="findings" :cancellable="true" @cancel="onCancel"></nux-ai-task-progress>
  <nux-ai-task-progress compact title="正在生成封面" :stages="stages" current="render"></nux-ai-task-progress>
</div>`,
        code: `<nux-ai-task-progress title="正在生成周报"
  :stages="[{key:'outline',label:'梳理大纲'},{key:'data',label:'汇总数据'},{key:'render',label:'成文渲染'}]"
  current="data" message="正在汇总近 30 天数据"
  :findings="[{text:'大纲已定：4 章',done:true},{text:'「本月收支」已写好',done:true},{text:'「下周计划」撰写中'}]"
  :cancellable="true" @cancel="stopTask"></nux-ai-task-progress>`,
        data() {
          return {
            idx: 0,
            stages: [
              { key: 'outline', label: '梳理大纲' },
              { key: 'data', label: '汇总数据' },
              { key: 'render', label: '成文渲染' }
            ],
            msgs: ['正在梳理本周要点…', '正在汇总近 30 天数据…', '正在排版输出…'],
            findings: [
              { text: '大纲已定：4 章', done: true },
              { text: '「本月收支」已写好', done: true },
              { text: '「下周计划」撰写中', done: false }
            ]
          };
        },
        mounted() {
          this.timer = setInterval(() => { this.idx = (this.idx + 1) % 3; }, 2000);
        },
        beforeUnmount() { clearInterval(this.timer); },
        methods: { onCancel() { window.showToast('已请求取消（演示不中断轮播）', 'info'); } }
      },
      {
        id: 'clarify',
        tag: 'nux-clarify-card',
        title: '生成前澄清',
        desc: '生成前先问关键问题，单选/多选/自定义补充，减少无效生成',
        tpl: `
<div>
  <nux-clarify-card :questions="qs" message="先确认两件事，总结会写得更贴合你的场景"
    @submit="onSubmit" @skip="onSkip"></nux-clarify-card>
  <p class="demo-note" v-if="last">最近提交：{{ last }}</p>
</div>`,
        code: `<nux-clarify-card :questions="questions"
  @submit="onSubmit" @skip="onSkip"></nux-clarify-card>
// questions 元素: { key, question, type: 'single'|'multiple', options, allow_custom, max_select }`,
        data() {
          return {
            last: '',
            qs: [
              {
                key: 'audience', question: '这份周报给谁看？', type: 'single',
                options: [
                  { value: 'me', label: '自己复盘' },
                  { value: 'boss', label: '汇报给上级', recommended: true },
                  { value: 'team', label: '团队同步' }
                ]
              },
              {
                key: 'focus', question: '重点保留哪些内容？', type: 'multiple', max_select: 2,
                options: [
                  { value: 'num', label: '关键数字' },
                  { value: 'todo', label: '待办事项' },
                  { value: 'risk', label: '风险提示' }
                ]
              }
            ]
          };
        },
        methods: {
          onSubmit(answers) {
            this.last = JSON.stringify(answers);
            window.showToast('已收到澄清答案', 'success');
          },
          onSkip() { window.showToast('已跳过，直接生成', 'info'); }
        }
      },
      {
        id: 'result-view',
        tag: 'nux-result-view',
        title: '结构化结果',
        desc: 'AI 输出的表格 / 键值两种结构化展示，无需自己拼 HTML',
        tpl: `
<div class="demo-col">
  <div class="demo-row">
    <nux-button size="sm" :variant="mode === 'table' ? 'primary' : 'ghost'" @click="mode = 'table'">表格型</nux-button>
    <nux-button size="sm" :variant="mode === 'kv' ? 'primary' : 'ghost'" @click="mode = 'kv'">键值型</nux-button>
  </div>
  <nux-result-view :struct="mode === 'table' ? table : kv"></nux-result-view>
</div>`,
        code: `<nux-result-view :struct="struct"></nux-result-view>
struct = { kind: 'table', summary: {...}, columns: [...], rows: [{类别:'餐饮', 金额:'¥486'}] }
struct = { kind: 'kv', pairs: [{ k: '作品状态', v: '连载中' }] }
// rows 按列名取值（对象数组），pairs 是 {k,v} 数组；与 nexus-structured.js 产出同构`,
        data() {
          return {
            mode: 'table',
            table: {
              kind: 'table',
              summary: { '合计支出': '¥1,286', '较上月': '-8.4%' },
              columns: ['类别', '金额', '占比'],
              rows: [
                { '类别': '餐饮', '金额': '¥486', '占比': '37.8%' },
                { '类别': '交通', '金额': '¥215', '占比': '16.7%' },
                { '类别': '订阅', '金额': '¥185', '占比': '14.4%' },
                { '类别': '购物', '金额': '¥400', '占比': '31.1%' }
              ]
            },
            kv: {
              kind: 'kv',
              pairs: [
                { k: '作品状态', v: '连载中' },
                { k: '今日更新', v: '第 42 章' },
                { k: '累计字数', v: '18.6 万' },
                { k: '最近更新', v: '2 小时前' }
              ]
            }
          };
        }
      },
      {
        id: 'voice',
        tag: 'nux-voice-input',
        title: '语音输入',
        desc: '录音 → 转写 → 填入一气呵成；演示用本地 handler 模拟转写，不发送任何数据',
        tpl: `
<div class="demo-col">
  <div class="demo-row" style="align-items: center">
    <nux-voice-input :handler="fake" @result="onResult" @error="onErr"></nux-voice-input>
    <span class="demo-note">点击开始录音，松手结束并转写</span>
  </div>
  <p class="demo-note" v-if="last">识别结果：{{ last }}</p>
</div>`,
        code: `<nux-voice-input :handler="transcribe" @result="onResult"></nux-voice-input>
// handler: async (blob) => '转写文本'，不传则 POST transcribeUrl（multipart file）
// 事件: result({ text, duration }) / error / state-change`,
        data() { return { last: '' }; },
        methods: {
          async fake() {
            await new Promise(r => setTimeout(r, 900));
            return '今天完成了三公里晨跑，状态不错，明天继续。';
          },
          onResult(e) {
            this.last = e.text;
            window.showToast('转写完成，耗时 ' + Math.round(e.duration) + 's', 'success');
          },
          onErr(msg) { window.showToast(msg || '转写失败', 'error'); }
        }
      }
    ]
  });

  window.PG_CATS.push({
    id: 'data2',
    name: '数据展示进阶',
    demos: [
      {
        id: 'swipe-actions',
        tag: 'nux-swipe-actions',
        title: '滑动单元格',
        desc: '列表项的滑动操作：右滑露出左侧操作、左滑露出右侧操作；触摸与鼠标拖拽一致，同页自动互斥收起',
        tpl: `
<div class="demo-col" style="max-width: 420px; border: 1px solid var(--nx-border); border-radius: 12px; overflow: hidden">
  <nux-swipe-actions v-for="t in tasks" :key="t.id"
    :left-actions="leftActions" :right-actions="rightActions" @action="onAction">
    <div style="padding: 14px 16px; background: var(--nx-bg-card); border-bottom: 1px solid var(--nx-border)">
      <div style="font-size: 14px; font-weight: 600">{{ t.title }}</div>
      <div class="demo-note" style="margin: 2px 0 0">右滑置顶 · 左滑归档/删除</div>
    </div>
  </nux-swipe-actions>
</div>
<p class="demo-note">按住单元格向左或向右拖动即可露出操作。</p>`,
        code: `<nux-swipe-actions :left-actions="[{ key: 'pin', label: '置顶', tone: 'accent' }]"
  :right-actions="[{ key: 'archive', label: '归档', tone: 'warning' },
                   { key: 'delete', label: '删除', tone: 'danger' }]"
  @action="onAction">
  <div class="cell">内容</div>
</nux-swipe-actions>
// @action 回调参数为 (key, action)；tone: accent/danger/success/warning/neutral`,
        data() {
          return {
            tasks: [
              { id: 1, title: '周报草稿' },
              { id: 2, title: '访谈纪要' },
              { id: 3, title: '产品路标' }
            ],
            leftActions: [{ key: 'pin', label: '置顶', tone: 'accent' }],
            rightActions: [{ key: 'archive', label: '归档', tone: 'warning' }, { key: 'delete', label: '删除', tone: 'danger' }]
          };
        },
        methods: { onAction(key) { window.showToast('执行操作：' + key, 'info'); } }
      },
      {
        id: 'swipe-undo',
        tag: 'nux-swipe-actions',
        title: '滑删 + 撤销兜底',
        desc: '破坏性动作的安全节奏：左滑删除立即生效不打断流，撤销条 6 秒内可一键找回（iOS 邮件 / Gmail 同款）；滑删本身可恢复时无需确认弹窗',
        tpl: `
<div class="demo-col" style="max-width: 420px; border: 1px solid var(--nx-border); border-radius: 12px; overflow: hidden">
  <nux-swipe-actions v-for="t in tasks" :key="t.id"
    :right-actions="[{ key: 'delete', label: '删除', tone: 'danger' }]" @action="onSwipe(t)">
    <div style="padding: 14px 16px; background: var(--nx-bg-card); border-bottom: 1px solid var(--nx-border)">
      <div style="font-size: 14px; font-weight: 600">{{ t.title }}</div>
      <div class="demo-note" style="margin: 2px 0 0">左滑删除 · 底部撤销条 6 秒内可找回</div>
    </div>
  </nux-swipe-actions>
  <div v-if="!tasks.length" style="padding: 20px; text-align: center; color: var(--nx-text-muted); font-size: 13px">都删光了——点撤销条找回，或刷新页面重来</div>
</div>
<nux-undo-toast :text="undoText" @undo="undoDelete" @dismiss="undoText = ''"></nux-undo-toast>`,
        code: `<nux-swipe-actions :right-actions="[{ key: 'delete', label: '删除', tone: 'danger' }]"
  @action="onSwipe(item)">
  <div class="cell">{{ item.title }}</div>
</nux-swipe-actions>

<nux-undo-toast :text="undoText" @undo="undoDelete" @dismiss="undoText = ''"></nux-undo-toast>

// 删除：立即生效 + 记住被删项与位置 + 弹撤销条（后端可恢复时无需确认弹窗）
onSwipe(item) {
  this.lastDeleted = { item, index: this.tasks.indexOf(item) };
  this.tasks = this.tasks.filter(t => t.id !== item.id);
  this.undoText = '已删除「' + item.title + '」';
},
// 撤销：插回原位
undoDelete() {
  const d = this.lastDeleted;
  if (d) this.tasks.splice(Math.min(d.index, this.tasks.length), 0, d.item);
  this.undoText = '';
}`,
        data() {
          return {
            tasks: [
              { id: 1, title: '周报草稿' },
              { id: 2, title: '访谈纪要' },
              { id: 3, title: '产品路标' }
            ],
            undoText: '',
            lastDeleted: null
          };
        },
        methods: {
          onSwipe(item) {
            this.lastDeleted = { item, index: this.tasks.indexOf(item) };
            this.tasks = this.tasks.filter(t => t.id !== item.id);
            this.undoText = '已删除「' + item.title + '」';
          },
          undoDelete() {
            const d = this.lastDeleted;
            if (d) this.tasks.splice(Math.min(d.index, this.tasks.length), 0, d.item);
            this.undoText = '';
          }
        }
      },
      {
        id: 'tag',
        tag: 'nux-tag',
        title: '状态标签',
        desc: '六种语义色 + plain 描边款，比徽标更适合成组的状态列',
        tpl: `
<div class="demo-col">
  <div class="demo-row">
    <nux-tag>待处理</nux-tag>
    <nux-tag type="primary">进行中</nux-tag>
    <nux-tag type="success">已完成</nux-tag>
    <nux-tag type="warning">有风险</nux-tag>
    <nux-tag type="danger">已失败</nux-tag>
    <nux-tag type="info">已归档</nux-tag>
  </div>
  <div class="demo-row">
    <nux-tag type="success" :plain="true">上架中</nux-tag>
    <nux-tag type="warning" :plain="true">审核中</nux-tag>
    <nux-tag size="sm" type="info" :plain="true">小号描边</nux-tag>
  </div>
</div>`,
        code: `<nux-tag type="success">已完成</nux-tag>
<nux-tag type="warning" :plain="true">审核中</nux-tag>
<nux-tag size="sm" type="info">已归档</nux-tag>`
      },
      {
        id: 'icon',
        tag: 'nux-icon',
        title: '线性图标',
        desc: '46 个 24px 网格描边图标，替代 emoji 当图标；未知名称自动回退',
        tpl: `
<div class="demo-cells" style="grid-template-columns: repeat(auto-fill, minmax(96px, 1fr))">
  <div class="demo-cell" v-for="n in names" :key="n"
       style="display: flex; flex-direction: column; align-items: center; gap: 6px; padding: 12px 4px">
    <nux-icon :name="n" :size="20"></nux-icon>
    <span class="demo-note">{{ n }}</span>
  </div>
</div>`,
        code: `<nux-icon name="download" :size="18" label="下载"></nux-icon>
<nux-icon name="deck" :size="20" color="var(--nx-primary)"></nux-icon>`,
        data() {
          return { names: ['deck', 'doc', 'chart', 'poster', 'mindmap', 'sparkle', 'download', 'edit', 'search', 'qrcode', 'star', 'empty-box'] };
        }
      },
      {
        id: 'poster',
        tag: 'nux-poster',
        title: '海报渲染',
        desc: 'blueprint 声明式海报：渐变背景 + 纹理 + 光斑，文字/徽标/列表/按钮元素按画布等比缩放',
        tpl: `
<div style="display:flex; justify-content:center">
  <nux-poster :blueprint="bp" :max-width="300"></nux-poster>
</div>`,
        code: `<nux-poster :blueprint="blueprint" :max-width="420"
  :downloadable="true"></nux-poster>
// blueprint: { canvas: {width,height}, background: {from,to,pattern,glow}, elements: [...] }
// element_type: text / badge / cta / divider / info-card / image / price / decoration`,
        data() {
          return {
            bp: {
              canvas: { width: 1080, height: 1440 },
              background: {
                from: '#101c3a', to: '#2b4c8c', direction: '165deg', pattern: 'dots',
                glow: [
                  { color: '#6366f1', x: 28, y: 22, size: 52, opacity: 0.5 },
                  { color: '#0ea5e9', x: 78, y: 72, size: 58, opacity: 0.4 }
                ]
              },
              elements: [
                { element_type: 'badge', content: '创作马拉松 · 报名中', position: { x: 8, y: 7, w: 42, h: 5 }, style: { background: 'rgba(99,102,241,0.9)', color: '#ffffff', fontSize: 30, fontWeight: 600 } },
                { element_type: 'text', content: '把想法', position: { x: 8, y: 20, w: 84, h: 13 }, style: { fontSize: 104, fontWeight: 800, color: '#ffffff' } },
                { element_type: 'text', content: '变成作品', position: { x: 8, y: 33, w: 84, h: 13 }, style: { fontSize: 104, fontWeight: 800, textGradient: { from: '#7dd3fc', to: '#c4b5fd', direction: '120deg' } } },
                { element_type: 'text', content: '七天时间，和同路人一起把搁置已久的点子做完并发布。', position: { x: 8, y: 50, w: 66, h: 10 }, style: { fontSize: 38, color: 'rgba(255,255,255,0.85)', lineHeight: '1.7' } },
                { element_type: 'divider', content: '', position: { x: 8, y: 64, w: 28, h: 1 }, style: { borderWidth: 2, color: 'rgba(255,255,255,0.4)' } },
                { element_type: 'info-card', content: '每日打卡督促\n导师直播答疑\n优秀作品展示位', position: { x: 8, y: 69, w: 50, h: 15 }, style: { fontSize: 30, padding: 22 } },
                { element_type: 'cta', content: '立即报名', position: { x: 64, y: 86, w: 28, h: 6 }, style: { background: '#ffffff', color: '#16233f', fontSize: 36, fontWeight: 800 } }
              ]
            }
          };
        }
      }
    ]
  });

  window.PG_CATS.push({
    id: 'auto',
    name: '自动化',
    demos: [
      {
        id: 'automation',
        tag: 'nux-automation',
        title: '自动化规则',
        desc: '规则列表 + 模板化新建/编辑弹窗，支持启停、立即执行、删除；演示数据全部在本地闭环',
        tpl: `
<div>
  <nux-automation :rules="rules" :templates="templates" :trigger-presets="presets"
    @create="onCreate" @update="onUpdate" @toggle="onToggle" @run="onRun" @remove="onRemove"></nux-automation>
</div>`,
        code: `<nux-automation :rules="rules" :templates="templates" :trigger-presets="presets"
  @create="createRule" @update="updateRule" @toggle="toggleRule"
  @run="runRule" @remove="removeRule"></nux-automation>
// rules 元素: { id, name, icon, enabled, action_type, action_config, trigger_type, trigger_config, last_run_at, last_status, last_message }`,
        data() {
          return {
            seq: 3,
            templates: [
              {
                type: 'digest', label: '定时摘要', icon: '📬', description: '到点汇总一条通知',
                fields: [{ key: 'title', label: '摘要标题', placeholder: '如：今日待办' }],
                default_config: { title: '今日待办' },
                default_trigger: { value: 1, every: 'days', at: '09:00' }
              },
              {
                type: 'reminder', label: '定时提醒', icon: '⏰', description: '到点推送一条提醒',
                fields: [{ key: 'message', label: '提醒内容', placeholder: '写点提醒的话' }],
                default_config: { message: '该起来走走了' }
              }
            ],
            presets: [
              { label: '每天 09:00', config: { value: 1, every: 'days', at: '09:00' } },
              { label: '每小时', config: { value: 1, every: 'hours' } },
              { label: '每周一 08:30', config: { cron: { day_of_week: 'mon', hour: 8, minute: 30 } } },
              { label: '每月 1 日 09:00', config: { cron: { day: 1, hour: 9, minute: 0 } } }
            ],
            rules: [
              {
                id: 1, name: '早间摘要', icon: '📬', enabled: true,
                action_type: 'digest', action_config: { title: '今日待办' },
                trigger_type: 'schedule', trigger_config: { value: 1, every: 'days', at: '09:00' },
                last_run_at: '今天 09:00', last_status: 'done', last_message: '已生成 5 条待办'
              },
              {
                id: 2, name: '下午起身提醒', icon: '⏰', enabled: false,
                action_type: 'reminder', action_config: { message: '该起来走走了' },
                trigger_type: 'schedule', trigger_config: { cron: { day_of_week: 'mon', hour: 15, minute: 0 } }
              }
            ]
          };
        },
        methods: {
          now() {
            const d = new Date();
            return '今天 ' + String(d.getHours()).padStart(2, '0') + ':' + String(d.getMinutes()).padStart(2, '0');
          },
          onCreate(p) {
            this.rules.push(Object.assign({ id: this.seq++, enabled: true }, p));
            window.showToast('规则已创建（演示存于内存）', 'success');
          },
          onUpdate(id, p) {
            const r = this.rules.find(x => x.id === id);
            if (r) Object.assign(r, p);
            window.showToast('规则已保存', 'success');
          },
          onToggle(rule, enabled) {
            rule.enabled = enabled;
            window.showToast(rule.name + (enabled ? ' 已启用' : ' 已停用'), enabled ? 'success' : 'info');
          },
          onRun(rule) {
            rule.last_run_at = this.now();
            rule.last_status = 'done';
            rule.last_message = '演示执行完成';
            window.showToast('「' + rule.name + '」已立即执行', 'success');
          },
          onRemove(rule) {
            this.rules = this.rules.filter(x => x.id !== rule.id);
            window.showToast('「' + rule.name + '」已删除', 'info');
          }
        }
      }
    ]
  });
})();
