(function () {
    'use strict';

    var COMPONENTS = {
        'nux-about-page': 'NuxAboutPage',
        'nux-accordion': 'NuxAccordion',
        'nux-ai-badge': 'NuxAiBadge',
        'nux-ai-chat': 'NuxAiChat',
        'nux-ai-indicator': 'NuxAiIndicator',
        'nux-ai-notice': 'NuxAiNotice',
        'nux-ai-task-progress': 'NuxAiTaskProgress',
        'nux-ai-widgets': 'NuxAiWidgets',
        'nux-app-card': 'NuxAppCard',
        'nux-app-switcher': 'NuxAppSwitcher',
        'nux-automation': 'NuxAutomation',
        'nux-avatar': 'NuxAvatar',
        'nux-backtop': 'NuxBacktop',
        'nux-bottom-nav': 'NuxBottomNav',
        'nux-button': 'NuxButton',
        'nux-camera-recognize': 'NuxCameraRecognize',
        'nux-calendar': 'NuxCalendar',
        'nux-checkbox': 'NuxCheckbox',
        'nux-chart': 'NuxChart',
        'nux-chat-input': 'NuxChatInput',
        'nux-checkin': 'NuxCheckin',
        'nux-chip-group': 'NuxChipGroup',
        'nux-citations': 'NuxCitations',
        'nux-clarify-card': 'NuxClarifyCard',
        'nux-config-center': 'NuxConfigCenter',
        'nux-config-field': 'NuxConfigField',
        'nux-config-group': 'NuxConfigGroup',
        'nux-config-list': 'NuxConfigList',
        'nux-interrupt-card': 'NuxInterruptCard',
        'nux-confidence': 'NuxConfidence',
        'nux-conversation-list': 'NuxConversationList',
        'nux-copy-button': 'NuxCopyButton',
        'nux-descriptions': 'NuxDescriptions',
        'nux-diff-review': 'NuxDiffReview',
                'nux-drawer': 'NuxDrawer',
        'nux-empty-state': 'NuxEmptyState',
        'nux-env-editor': 'NuxEnvEditor',
        'nux-error-state': 'NuxErrorState',
        'nux-file-upload': 'NuxFileUpload',
        'nux-footer': 'NuxFooter',
        'nux-forgot-password': 'NuxForgotPassword',
        'nux-form-group': 'NuxFormGroup',
        'nux-galaxy': 'NuxGalaxy',
        'nux-icon': 'NuxIcon',
        'nux-input': 'NuxInput',
        'nux-layout-sidebar': 'NuxLayoutSidebar',
        'nux-layout-topnav': 'NuxLayoutTopNav',
        'nux-load-more': 'NuxLoadMore',
        'nux-loading': 'NuxLoading',
        'nux-login-page': 'NuxLoginPage',
        'nux-menu-about': 'NuxMenuAbout',
        'nux-menu-user': 'NuxMenuUser',
        'nux-message-actions': 'NuxMessageActions',
        'nux-modal': 'NuxModal',
        'nux-notification-bell': 'NuxNotificationBell',
        'nux-notification-panel': 'NuxNotificationPanel',
        'nux-onboarding': 'NuxOnboarding',
        'nux-onboarding-strip': 'NuxOnboardingStrip',
        'nux-pagination': 'NuxPagination',
        'nux-plan-card': 'NuxPlanCard',
        'nux-poster': 'NuxPoster',
        'nux-progress': 'NuxProgress',
        'nux-prompts': 'NuxPrompts',
        'nux-qr-code': 'NuxQrCode',
        'nux-result-view': 'NuxResultView',
        'nux-reveal-strip': 'NuxRevealStrip',
        'nux-run-telemetry': 'NuxRunTelemetry',
        'nux-search-box': 'NuxSearchBox',
        'nux-section': 'NuxSection',
        'nux-segmented': 'NuxSegmented',
        'nux-input-number': 'NuxInputNumber',
        'nux-select': 'NuxSelect',
        'nux-selection-bar': 'NuxSelectionBar',
        'nux-settings-drawer': 'NuxSettingsDrawer',
        'nux-settings-center': 'NuxSettingsCenter',
        'nux-setting-group': 'NuxSettingGroup',
        'nux-setting-row': 'NuxSettingRow',
        'nux-side-panel': 'NuxSidePanel',
        'nux-subagent-track': 'NuxSubagentTrack',
        'nux-suggestion': 'NuxSuggestion',
        'nux-skeleton': 'NuxSkeleton',
                        'nux-stat-card': 'NuxStatCard',
        'nux-switch': 'NuxSwitch',
        'nux-swipe-actions': 'NuxSwipeActions',
        'nux-tab-group': 'NuxTabGroup',
        'nux-tag': 'NuxTag',
        'nux-table': 'NuxTable',
        'nux-table-column': 'NuxTableColumn',
        'nux-textarea': 'NuxTextarea',
        'nux-theme-picker': 'NuxThemePicker',
        'nux-theme-toggle': 'NuxThemeToggle',
        'nux-tool-call': 'NuxToolCall',
        'nux-timeline': 'NuxTimeline',
        'nux-undo-toast': 'NuxUndoToast',
        'nux-voice-input': 'NuxVoiceInput',
        'nux-voice-media': 'NuxVoiceMedia',
        'nux-voice-realtime': 'NuxVoiceRealtime'
    };

    var HELPERS = {
        'NuxAiChatHelpers': 'AI 对话工具集（features/input/roles、键盘高度、富事件路由）',
        'NuxAiChatTemplate': 'AI 对话组件模板字符串',
        'NuxAiChatCore': 'AI 对话聚合包支撑层（附件纯函数族/TTS 朗读/流式渲染器工厂/编辑重发工厂，helpers 保别名转发）',
        'NuxAiWidgetsRegistry': 'AI 消息内组件渲染器注册表（register(type, def, icon)，供 nux-ai-widgets-rich 等扩展）',
        'nux-ai-widgets-rich.js': 'AI 消息内增强组件（form/chart/confirm），仅向 NuxAiWidgetsRegistry 注册类型并注入样式，无独立全局导出',
        'NuxLoginHelpers': '登录页工具集（验证码/SMS 状态机、协议勾选、忘记密码动态加载）',
        'NuxLoginPageTemplate': '登录页模板字符串',
        'NuxCameraRecognizeTemplate': '拍照识别组件模板字符串',
        'NexusCameraHelpers': '拍照识别纯管线（文件校验/降采样/取帧/结果归一，随聚合包分发）',
        'PosterRender': '海报渲染引擎（px/elementStyle/buildInner/capture/download）'
    };

    var isComponent = function (def) {
        return !!def && typeof def === 'object' && !!(def.template || def.render || def.setup);
    };

    var lastMissing = [];

    var register = function (app, options) {
        var opts = options || {};
        var registered = 0;
        var missing = [];
        if (!app || typeof app.component !== 'function') {
            if (!opts.silent && window.console) window.console.warn('[NexusComponents] 需要传入 Vue app 实例');
            lastMissing = missing;
            return { registered: registered, missing: missing };
        }
        Object.keys(COMPONENTS).forEach(function (tag) {
            if (app.component(tag)) { registered++; return; }
            var def = window[COMPONENTS[tag]];
            if (isComponent(def)) {
                app.component(tag, def);
                registered++;
            } else if (!def) {
                missing.push(tag);
            }
        });
        if (missing.length && opts.warnMissing === true && !opts.silent && window.console) {
            window.console.warn('[nexus-ui] 未加载组件（按需引入下正常，排查引入链时关注）: ' + missing.join(', '));
        }
        lastMissing = missing;
        return { registered: registered, missing: missing };
    };

    window.NexusComponents = {
        register: register,
        missing: function () { return lastMissing; },
        components: COMPONENTS,
        helpers: HELPERS,
        list: function () { return Object.keys(COMPONENTS); }
    };
})();
