(function() {
  const THEMES = [
    { name: 'NexusUI', cls: 'app-nexus-ui', color: '#3b82f6' },
    { name: '思悟笔记', cls: 'app-one-note', color: '#0d9488' },
    { name: 'VerseCraft', cls: 'app-verse-craft', color: '#e11d48' },
    { name: '宠康管家', cls: 'app-ai-pet', color: '#ea580c' },
    { name: '码趣星', cls: 'app-code-block', color: '#059669' },
    { name: '知路', cls: 'app-wisepath', color: '#a16207' },
    { name: 'GoldenStock', cls: 'app-golden', color: '#1d4ed8' },
    { name: 'Chroma', cls: 'app-chroma', color: '#c026d3' }
  ];

  const THEME_GROUPS = [
    { name: 'AI 产品线', items: [
      { name: 'PromptGenius', cls: 'app-prompt', color: '#0f766e' },
      { name: 'Prompt工坊', cls: 'app-prompt-manager', color: '#2563eb' },
      { name: '思悟笔记', cls: 'app-one-note', color: '#0d9488' },
      { name: '宠康管家', cls: 'app-ai-pet', color: '#ea580c' },
      { name: 'VerseCraft', cls: 'app-verse-craft', color: '#e11d48' },
      { name: 'ResumeAI', cls: 'app-resume-ai', color: '#0891b2' },
      { name: 'BeeMemory', cls: 'app-bee-memory', color: '#d97706' },
      { name: 'Chroma', cls: 'app-chroma', color: '#c026d3' }
    ] },
    { name: '金融 / 数据', items: [
      { name: 'GoldenStock', cls: 'app-golden', color: '#1d4ed8' },
      { name: 'FinancialKG', cls: 'app-financial-kg', color: '#0e7490' },
      { name: 'AdSmart', cls: 'app-ad-smart', color: '#db2777' }
    ] },
    { name: '教育', items: [
      { name: '知路', cls: 'app-wisepath', color: '#a16207' },
      { name: '码趣星', cls: 'app-code-block', color: '#059669' },
      { name: '天才学伴', cls: 'app-genius-student', color: '#2F56A7' }
    ] },
    { name: '开发工具', items: [
      { name: 'Lion', cls: 'app-lion', color: '#0369a1' },
      { name: 'MiniDeploy', cls: 'app-mini-deploy', color: '#0284c7' },
      { name: 'Spider', cls: 'app-spider', color: '#047857' },
      { name: 'UserFeedback', cls: 'app-user-feedback', color: '#dc2626' }
    ] },
    { name: '基础设施 / 通用', items: [
      { name: '用户中心', cls: 'app-usercenter', color: '#2f6f8f' },
      { name: 'GoldenFish', cls: 'app-golden-fish', color: '#c2410c' },
      { name: 'NexusUI', cls: 'app-nexus-ui', color: '#3b82f6' },
      { name: 'Admin', cls: 'app-admin', color: '#334155' },
      { name: 'Docs', cls: 'app-docs', color: '#6b7280' }
    ] },
    { name: '新接入应用', items: [
      { name: '照妖镜', cls: 'app-truemirror', color: '#9333ea' },
      { name: 'TravelMate', cls: 'app-travel-mate', color: '#2e6b4f' },
      { name: '妙笔', cls: 'app-miaobi', color: '#1E3A5F' },
      { name: '格致', cls: 'app-gezhi', color: '#1f4e79' }
    ] }
  ];

  const ALL_THEMES = THEME_GROUPS.reduce((list, group) => list.concat(group.items), []);

  const SiteTheme = {
    themes: THEMES,
    groups: THEME_GROUPS,
    all: ALL_THEMES,
    current: 'app-nexus-ui',
    set(cls) {
      document.body.classList.remove(...ALL_THEMES.map(t => t.cls));
      if (cls) document.body.classList.add(cls);
      this.current = cls || 'app-nexus-ui';
      try { localStorage.setItem('nexus-site-theme', this.current); } catch (e) {}
      window.dispatchEvent(new CustomEvent('site-theme-change', { detail: this.current }));
    },
    restore() {
      let saved = '';
      try { saved = localStorage.getItem('nexus-site-theme') || ''; } catch (e) {}
      this.set(saved);
    }
  };
  window.SiteTheme = SiteTheme;

  const fallbackCopy = (txt, done) => {
    const ta = document.createElement('textarea');
    ta.value = txt;
    ta.style.position = 'fixed';
    ta.style.opacity = '0';
    document.body.appendChild(ta);
    ta.select();
    try { document.execCommand('copy'); } catch (e) {}
    ta.remove();
    done();
  };

  const copyText = (txt, btn) => {
    const done = () => {
      if (btn) {
        const t = btn.textContent;
        btn.textContent = '已复制';
        setTimeout(() => { btn.textContent = t; }, 1600);
      }
    };
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(txt).then(done).catch(() => fallbackCopy(txt, done));
    } else {
      fallbackCopy(txt, done);
    }
  };
  window.SiteCopy = copyText;

  const initReveal = () => {
    const els = document.querySelectorAll('.reveal');
    if (!('IntersectionObserver' in window)) {
      els.forEach(e => e.classList.add('in'));
      return;
    }
    const io = new IntersectionObserver(entries => {
      entries.forEach(en => {
        if (en.isIntersecting) {
          en.target.classList.add('in');
          io.unobserve(en.target);
        }
      });
    }, { threshold: 0.12 });
    els.forEach(e => io.observe(e));
  };

  document.addEventListener('DOMContentLoaded', () => {
    SiteTheme.restore();
    initReveal();
  });
})();
