(function() {
    const NuxSearchBox = {
        name: 'NuxSearchBox',
        props: {
            modelValue: { type: String, default: '' },
            placeholder: { type: String, default: '搜索' },
            delay: { type: Number, default: 300 },
            disabled: { type: Boolean, default: false }
        },
        emits: ['update:modelValue', 'search'],
        data() {
            return { inner: this.modelValue };
        },
        created() {
            this._searchGen = 0;
            this._pendingGen = null;
            this._searchFn = null;
            this._searchDelay = null;
        },
        watch: {
            modelValue(v) {
                if (v !== this.inner) this.inner = v;
            }
        },
        methods: {
            scheduleSearch() {
                const delay = this.delay;
                if (!this._searchFn || this._searchDelay !== delay) {
                    this._searchDelay = delay;
                    this._searchFn = NexusUtils.debounce(() => {
                        if (this._pendingGen !== this._searchGen) return;
                        this._pendingGen = null;
                        this.$emit('search', this.inner);
                    }, delay);
                }
                this._pendingGen = this._searchGen;
                this._searchFn();
            },
            cancelSearch() {
                this._searchGen += 1;
                this._pendingGen = null;
            },
            onInput(e) {
                this.inner = e.target.value;
                this.$emit('update:modelValue', this.inner);
                this.scheduleSearch();
            },
            clear() {
                this.inner = '';
                this.$emit('update:modelValue', '');
                this.cancelSearch();
                this.$emit('search', '');
            },
            onEnter() {
                this.cancelSearch();
                this.$emit('search', this.inner);
            }
        },
        beforeUnmount() {
            this.cancelSearch();
        },
        template: `
            <div class="nux-search-box">
                <span class="nux-search-icon" aria-hidden="true">
                    <svg viewBox="0 0 20 20" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="9" cy="9" r="6"/><path d="m17 17-3.5-3.5"/></svg>
                </span>
                <input
                    class="nux-search-input"
                    type="search"
                    :value="inner"
                    :placeholder="placeholder"
                    :aria-label="placeholder"
                    :disabled="disabled"
                    @input="onInput"
                    @keydown.enter.prevent="onEnter"
                />
                <button v-if="inner" type="button" class="nux-field-clear" aria-label="清空" @click="clear">×</button>
            </div>
        `
    };
    window.NuxSearchBox = NuxSearchBox;
})();
