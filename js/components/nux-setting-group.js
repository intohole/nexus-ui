(function () {
    'use strict';

    const NuxSettingGroup = {
        name: 'NuxSettingGroup',
        props: {
            title: { type: String, default: '' },
            description: { type: String, default: '' },
            plain: { type: Boolean, default: false }
        },
        template: `
            <section class="nx-set-group" :class="{ 'is-plain': plain }">
                <header v-if="title || description" class="nx-set-group-head">
                    <h3 v-if="title" class="nx-set-group-title">{{ title }}</h3>
                    <p v-if="description" class="nx-set-group-desc">{{ description }}</p>
                </header>
                <div class="nx-set-group-card">
                    <slot></slot>
                </div>
                <p v-if="$slots.footer" class="nx-set-group-foot">
                    <slot name="footer"></slot>
                </p>
            </section>
        `
    };

    window.NuxSettingGroup = NuxSettingGroup;
})();
