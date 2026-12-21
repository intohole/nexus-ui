/* nexus-platform-defaults —— 平台层真值（舰队私有，禁止进入 core 构建）。
 * 这里集中所有业务常量：SSO 域、门户门户址、Vitals 端点、联系邮箱、业务应用路由表与显示名。
 * core 模块经 NexusPlatformConfig 读取这些值；本文件缺席时 core 走中性默认。 */
(function () {
    'use strict';
    var cfg = window.NexusPlatformConfig;
    if (!cfg) return;

    cfg.define({
        ssoCookieDomain: '.songguokr.com',
        businessHosts: 'biz.songguokr.com',
        portalUrl: 'https://biz.songguokr.com/',
        portalAction: '回到商业工具库',
        portalTagline: '让商业决策，有据可依',
        portalSearchPlaceholder: '搜索商业工具',
        vitalsEndpoint: 'https://songguokr.com/api/portal/vitals',
        contactEmail: 'songguokr@126.com',
        aboutPageUrl: 'https://songguokr.com/nexus-ui/about.html',
        appPaths: {
            'resumeai': '/resumeai/', 'challengeplanet': '/challengeplanet/',
            'nexus-agent': '/nexus-agent', 'travelmate': '/travelmate/',
            'onenote': '/onenote/', 'wisepath': '/wisepath/', 'gezhi': '/gezhi/',
            'goldenfish': '/goldenfish/', 'versecraft': '/versecraft/',
            'miaobi': '/miaobi/', 'geniusstudent': '/geniusstudent/',
            'aipet': '/aipet/', 'lifecompass': '/lifecompass/', 'truemirror': '/truemirror/',
            'suki': '/suki/', 'lyra': '/lyra/', 'codeblock': '/codeblock/',
            'promptgenius': '/promptgenius/', 'financialkg': '/financialkg/',
            'goldenstock': '/golden/', 'beememory': '/beememory/', 'drawio': '/drawio/',
            'moutain': '/mountain',
            'adsmart': 'https://biz.songguokr.com/adsmart'
        },
        appLabels: {
            'resumeai': '跃职', 'challengeplanet': '星轨挑战', 'onenote': '拾光',
            'wisepath': '智途志愿', 'gezhi': '格致', 'travelmate': '拾途旅行', 'miaobi': '秒笔',
            'aipet': '宠康管家', 'lifecompass': '司南', 'truemirror': '照妖镜',
            'geniusstudent': '天才学伴', 'codeblock': '编程学伴', 'suki': '璇玑',
            'lyra': '灵弦', 'nexus-agent': '灵犀', 'promptgenius': '镕裁',
            'financialkg': '知识图谱', 'goldenfish': '金鱼助手',
            'goldenstock': '金股智投', 'golden': '金股智投', 'versecraft': '墨韵创作',
            'beememory': '蜜蜂记忆', 'minideploy': '部署平台', 'moutain': '采薇',
            'userfeedback': '意见反馈', 'usercenter': '钱包',
            'adsmart': '青鸟',
            'notifycenter': '通知中心', 'system': '系统'
        }
    });
})();
