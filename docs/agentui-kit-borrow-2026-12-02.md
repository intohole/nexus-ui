# AgentUI Kit 借鉴对照纪要（2026-12-02 · AG-UI 对齐续篇）

> 轮次：subagent 三件族校准+优胜劣汰轮（v2.102.0）。续篇同构 11-28 稿四档判定（已采纳/已有/判留/登记触发器）。
> 本轮调研主题：AG-UI 生态「类似的 UI/协议面」还有哪些可融合进 nexus-ui。四新参照逐件挂证据链（来源+版本+引文），无链判定降「待核」。

## 协议基线复核（本轮前置证据）

- AG-UI spec/1.0（2026-09-17 发版）仍是最新稳定 spec：本地克隆 `out/agentui-kit-ref/ag-ui` HEAD `ed94ca4` 与上游 repo 分族清单一致；`spec/1.0/schema.json` EventType 31 个（TEXT 4+TOOL 5+RUN 3+REASONING 7+SUBAGENT 3+STATE 2+STEP 2+ACTIVITY 2+CUSTOM/MESSAGES_SNAPSHOT/RAW 3），`spec/draft/schema.json` 词表同、仅字段级演进（`encryptedValueType` 三处+`ToolCallResultEvent.error`）——draft 未 stable，不落码不落对照表正文。
- DEPRECATIONS.md 实锚：SUBAGENT_* 族系 0.0.57 后新增、1.0 正式成员（`BackwardCompatibility_0_0_57` shim 对旧 peer drop SUBAGENT_* 事件并剥 subagentRunId，2027-09-17 到期）。
- llms.txt 对照表勘误随本轮：分族「TOOL 4」笔误→5（含 TOOL_CALL_CHUNK）；CHUNK/STEP 2/RAW 三件补状态行。

## 四参照逐件判定（证据链齐）

| 参照 | 判定 | 证据链 | 理由与落点 |
|------|------|------|------|
| CopilotKit delegations（subagent 进度走共享 state 槽） | **已有**（事件驱动等价物在役）+ STATE 族判留维持 | https://docs.copilotkit.ai/multi-agent/subagents （「Records the delegation into a `delegations` slot in shared agent state, so the UI can render a live log」）；https://www.copilotkit.ai/blog/ag-ui-1.0 （AG-UI 1.0 adds subagent support；CopilotKit=AG-UI 的 React/Angular/Vue/RN client） | delegations=state 快照驱动的席日志；nexus 侧 SUBAGENT_* 生命周期+ACTIVITY_* 进度+`msg.subagents[]` 已覆盖同动线（v2.98.0 起）。state 通道越呈现层界（11-28 稿判定维持），融合点为零 |
| assistant-ui AG-UI runtime（agents-as-tools+归因形状） | **已有**（归因形状同构实现） | https://www.assistant-ui.com/docs/runtimes/ag-ui/runtime-options （「backend emits SUBAGENT_STARTED / SUBAGENT_FINISHED / SUBAGENT_ERROR events, plus a `subagentRunId` on every event belonging to that subagent run」） | subagentRunId 长在内容事件上的 Attributable 归因=nexus routeAttributed 三分支（thinking/tool/interrupt）同构，v2.98.0 已兑且有 B 系守底。无新增融合点 |
| ant-design-x 2.0（ThoughtChain 翻新：单 agent 多步推理链节点 icon/status/content/extra/time） | **判留**+触发器 | https://github.com/ant-design/x/issues/1357 （2.0 revamp: Sender/ThoughtChain/Bubble）；https://x.ant.design ；2026 选型对照 https://createui.co/blog/best-ai-chat-ui-components-react | ThoughtChain=单 agent 步骤链形态；nexus `nux-subagent-track`=多席并行卡组+ACTIVITY 进度行（多 agent 动线）。舰队当前动线以并行席为主，单链形态无消费场景。**触发器=某仓出现「单 agent 多步推理链」产品动线时评估**（届时 ACTIVITY content 载步骤数组 vs 新组件二选一） |
| Google A2UI 1.0（声明式 generative UI：受控组件集+LLM 组合声明 JSON） | **判留**（FE5 static 档触发器不变） | https://a2ui.org ；https://developers.googleblog.com/introducing-a2ui-an-open-project-for-agent-driven-interfaces （AG-UI fully supports A2UI spec）；https://www.copilotkit.ai/blog/introducing-a2ui-1-0 （compact format，token/延迟优势）；https://docs.ag-ui.com/concepts/generative-ui-specs （AG-UI 官方列 A2UI/MCP-UI/Open-JSON-UI 三 generative UI spec——事件面归 AG-UI、UI 面归 A2UI 族=官方分层共识） | A2UI=generative UI 渲染面协议，与 nexus 本轮对齐的**事件面**正交。接 spec 本体=FE7 负空间（零外部 interop 消费方勿侦察）判留维持。**生态确认**：A2UI 出现佐证「nexus-ui 契约面（widget registry+CUSTOM 约定键）」路线正确——受控组件集思想与 NuxAiWidgetsRegistry 白名单动词同构。FE5「Generative UI static 档 typed 组件契约」触发器不变：nexus.chat 大改窗或第二个聊天栈消费方 |

## 融合检查过项 vs 判留理由（两栏，R6 要求）

| 融合检查过项（回答「哪些可以融合」） | 判留理由 |
|------|------|
| subagent 席日志（CopilotKit delegations / assistant-ui runtime / AG-UI SUBAGENT 族三实现对照） | nexus 事件驱动面已全覆盖：生命周期三事件+Attributable 归因+ACTIVITY 进度行；三参照均无 nexus 缺失的形状。融合动作=零（已有） |
| 流式工具参数增量（TOOL_CALL_CHUNK） | 融合检查未过：nexus tool 通道为完整帧语义，chunk 增量形态无对应别名（本轮对照表已诚实标注「未路由」，正道=后端攒帧发完整 tool 帧）。过项条件=出现超长工具参数流式呈现动线 |
| 步骤边界事件（STEP_STARTED/FINISHED） | 融合检查未过：零消费方（舰队无该帧形），落 handled=false。候选落点已登记（nux-ai-task-progress stages），首个真实动线出现时评估——FE18 纪律「接入只随真实动线首现触发」 |
| generative UI 声明式渲染（A2UI 族） | 融合检查未过：渲染面协议与事件面正交，且 FE7 负空间登记在案（零 interop 消费方）。过项条件=FE5 触发器（nexus.chat 大改窗/第二个聊天栈消费方） |
| draft 字段演进（encryptedValueType/ToolCallResultEvent.error） | 融合检查未过：draft 未 stable（1.0 词表零演进实锚），呈现层无加密推理值解密职责。观察位=上游 draft 转 stable 时复核对照表 |

## 结论

本轮「可融合」净额=零新原语、零新事件分支——四参照的全部形态 nexus 事件面均已有等价物或按判例（FE5/FE7/FE18）判留带触发器。本轮实际交付=协议面诚实化校准（对照表勘误+CHUNK/STEP/RAW 状态行+patch 描述诚实化+resolve 挂账）+代码面优胜劣汰（死码删/公开面 11→7 键/注释互认）+守底增补。11-28 稿「登记触发器」四条维持有效；本轮新增触发器两条（ThoughtChain 单链动线/A2UI 经 FE5）。
