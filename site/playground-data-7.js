(function() {
  window.PG_CATS = window.PG_CATS || [];

  const QUEUE_REPLY = '这是发送队列演示：我正在逐字输出。你现在在输入框里再发一条，它不会打断我，而是进入下方队列，等我这一轮结束后自动发出。\n\n队列条上的每条都能单独移除；如果你在等确认卡，队列会挂起等待，避免上下文串轮。';

  window.PG_CATS.push({
    id: 'ai-flow',
    name: 'AI 对话动线 · v2.125.0',
    demos: [
      {
        id: 'ai-queue',
        tag: 'nux-ai-chat · queue',
        title: '发送队列',
        desc: '流式输出时再发消息进入队列（不打断当前轮），收口后逐条自动发出；队列条可逐条移除。features.queue 开启后，发送钮在流式中不再禁用，与停止钮并存',
        tpl: `
<div style="height: 460px">
  <nux-ai-chat :messages="msgs" :send-handler="handler"
               :features="{ voice: false, queue: true }"
               placeholder="先发一条，再在输出过程中继续发——会进入队列"></nux-ai-chat>
</div>`,
        code: `<nux-ai-chat :messages="msgs" :send-handler="handler"
  :features="{ queue: true }"></nux-ai-chat>

async handler(text, cb) {
  let i = 0;
  const timer = setInterval(() => {
    i += 2;
    cb.onChunk(reply.slice(0, i), reply.slice(0, i));
    if (i >= reply.length) { clearInterval(timer); cb.onDone(reply); }
  }, 30);
  cb.registerStop(() => clearInterval(timer));
}`,
        data() {
          return { msgs: [] };
        },
        methods: {
          handler(text, cb) {
            const reply = QUEUE_REPLY;
            let i = 0;
            const timer = setInterval(() => {
              i += 2;
              cb.onChunk(reply.slice(0, i), reply.slice(0, i));
              if (i >= reply.length) {
                clearInterval(timer);
                cb.onDone(reply);
              }
            }, 55);
            cb.registerStop(() => clearInterval(timer));
          }
        }
      },
      {
        id: 'ai-feedback',
        tag: 'nux-ai-chat · messageFeedback',
        title: '分层反馈（点踩展开分类）',
        desc: 'hover 助手回答出现操作条；点踩展开「不准确/不相关/不完整/有害」分类 chips，二次点击命中原因。features.messageFeedback 开启后由 @feedback 回传 {value, category, message}',
        tpl: `
<div style="height: 400px">
  <nux-ai-chat :messages="msgs" :send-handler="handler"
               :features="{ voice: false, messageFeedback: true }"
               @feedback="onFeedback"
               placeholder="hover 我对回答点踩试试"></nux-ai-chat>
  <p style="margin-top:8px;font-size:13px;color:var(--nux-text-secondary)">最近反馈：{{ lastFeedback || '（未提交）' }}</p>
</div>`,
        code: `<nux-ai-chat :features="{ messageFeedback: true }"
  @feedback="({ value, category, message }) => report(value, category, message)"></nux-ai-chat>`,
        data() {
          return {
            lastFeedback: '',
            msgs: [
              { role: 'user', content: '帮我把这段周报压缩成三条。' },
              { role: 'assistant', content: '1. 本周完成支付链路重构，接口成功率从 97.2% 提升到 99.6%。\n2. 修复 3 个线上问题，平均恢复时间 12 分钟。\n3. 下周接入灰度发布，先覆盖 10% 流量。' }
            ]
          };
        },
        methods: {
          handler() {},
          onFeedback(evt) {
            this.lastFeedback = evt.value + (evt.category ? ' · ' + evt.category : '');
          }
        }
      },
      {
        id: 'ai-attachments',
        tag: 'nux-ai-chat · attachments',
        title: 'composer 附件',
        desc: '点击/拖拽/粘贴三通道加附件，图片自动缩略图；attachmentUpload 返回 {url} 后进入上传态，未完成禁止发送。本页用本地 objectURL，不会真的上传',
        tpl: `
<div style="height: 430px">
  <nux-ai-chat :messages="msgs" :send-handler="handler"
               :features="{ voice: false, attachments: true }"
               :input-config="{ attachmentUpload: upload, attachmentMaxCount: 3, attachmentMaxSizeMb: 5 }"
               placeholder="拖入图片或点左下角回形针"></nux-ai-chat>
</div>`,
        code: `<nux-ai-chat :features="{ attachments: true }"
  :input-config="{
    attachmentMaxCount: 3,
    attachmentMaxSizeMb: 10,
    attachmentUpload: file => api.upload(file).then(r => ({ url: r.url }))
  }"></nux-ai-chat>`,
        data() {
          return { msgs: [] };
        },
        methods: {
          async upload(file) {
            await new Promise((r) => setTimeout(r, 400));
            return { url: URL.createObjectURL(file) };
          },
          handler(text, cb) {
            const reply = '收到附件：' + (text || '（无文字）') + '。\n\n附件会随 @send 第二参透传给业务侧，是否上传由 attachmentUpload 决定。';
            let i = 0;
            const timer = setInterval(() => {
              i += 3;
              cb.onChunk(reply.slice(0, i), reply.slice(0, i));
              if (i >= reply.length) { clearInterval(timer); cb.onDone(reply); }
            }, 25);
            cb.registerStop(() => clearInterval(timer));
          }
        }
      },
      {
        id: 'ai-interrupt',
        tag: 'nux-interrupt-card',
        title: '人工确认卡',
        desc: '对话流内 HITL 确认卡：approve/reject/edit 动作归一化，allow-edit 时先展开输入再确认；高风险动作先出提案、确认后才执行',
        tpl: `
<div style="max-width:620px;display:flex;flex-direction:column;gap:12px">
  <nux-interrupt-card :title="card.title" :body="card.body" :payload="card.payload"
      :actions="card.actions" :allow-edit="true" input-placeholder="补充执行范围，例如：仅同步 2026 年数据"
      :resolved="resolved" @action="onAction"></nux-interrupt-card>
  <div style="display:flex;gap:8px">
    <button type="button" class="nux-btn" @click="reset">重置</button>
    <span style="font-size:13px;color:var(--nux-text-secondary)">上次动作：{{ lastAction || '（未操作）' }}</span>
  </div>
</div>`,
        code: `<nux-interrupt-card :title="t" :body="b" :payload="p"
  :actions="[{action:'approve',label:'批准执行',tone:'primary'},{action:'reject',label:'拒绝',tone:'danger'}]"
  allow-edit @action="({ action, input }) => decide(action, input)"></nux-interrupt-card>`,
        data() {
          return {
            resolved: false,
            lastAction: '',
            card: {
              title: '是否同步 12,480 条客户记录到生产库？',
              body: '该操作会写入生产数据库并触发下游通知，属于不可逆动作。请确认执行范围。',
              payload: { target: 'prod-db', table: 'customers', rows: 12480 },
              actions: [
                { action: 'approve', label: '批准执行', tone: 'primary' },
                { action: 'edit', label: '修改范围', tone: 'default' },
                { action: 'reject', label: '拒绝', tone: 'danger' }
              ]
            }
          };
        },
        methods: {
          onAction(evt) {
            this.lastAction = evt.action + (evt.input ? ' · ' + evt.input : '');
            if (evt.action === 'approve' || evt.action === 'reject') this.resolved = true;
          },
          reset() {
            this.resolved = false;
            this.lastAction = '';
          }
        }
      }
    ]
  });
})();
