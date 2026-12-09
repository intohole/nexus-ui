(function () {
    'use strict';

    /* NexusAIRegistry —— AI 对话插件注册中枢（v2.118.0）
     * 单源收编 NuxAiWidgetsRegistry 各处 bootstrap（widgets/rich/消费端各自为政三份），
     * 并新增 tool 生成式 UI 注册面：按 tool 名 → 渲染组件，未命中走 nux-tool-call
     * 通用行降级（对标 assistant-ui defineToolkit / AI Elements Tool 范式：
     * 注册表 + 匹配键 + unknown fallback）。
     * 兼容：window.NuxAiWidgetsRegistry 与本对象同一引用（wp-chat-widgets 等消费端
     * 直写 types/icons + register(type,def,icon) 旧签名零改动，P2-7 同址别名裁决）。
     * 分发：随 nexus-all.js 聚合包内置（build_all.py FILES 登记，dialect 邻位）；
     * 散引未载 nexus-all 的场景由 nux-ai-widgets.js 内 fallback 自举兜底。
     * 用法：NexusAIRegistry.registerWidget('my_type', MyComp, '📋') 消息内卡片；
     *       NexusAIRegistry.registerTool('tool_name', { component: MyToolCard })
     *       工具调用行整行换渲染（nux-tool-call @action 透传业务）。
     */
    var types = {};
    var icons = {};
    var tools = {};
    // 反序装载兜底：散引场景 widgets/rich 先于本文件载入时已自举旧形 registry，
    // 此处原对象承接其 types/icons（同一对象引用，组件闭包捕获面不孤儿化）。
    var legacy = window.NuxAiWidgetsRegistry;
    if (legacy && legacy.types) types = legacy.types;
    if (legacy && legacy.icons) icons = legacy.icons;

    window.NexusAIRegistry = {
        types: types,
        icons: icons,
        tools: tools,
        registerWidget: function (type, def, icon) {
            if (!type || !def) return;
            types[type] = def;
            if (icon) icons[type] = icon;
        },
        registerTool: function (name, def) {
            if (!name || !def) return;
            tools[name] = def;
        },
        toolOf: function (name) {
            return (name && tools[name]) || null;
        },
        register: function (type, def, icon) {
            if (!type || !def) return;
            types[type] = def;
            if (icon) icons[type] = icon;
        }
    };
    window.NuxAiWidgetsRegistry = window.NexusAIRegistry;
})();
