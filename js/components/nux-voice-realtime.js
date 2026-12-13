(function () {
    'use strict';

    var RECONNECT_DELAYS = [0, 1000, 2000, 4000, 8000];
    var RECONNECT_MAX = 5;

    function VoiceRealtimeClient(options) {
        this.opts = Object.assign({
            wsUrl: '',
            token: '',
            vadSpeechRms: 0.02,
            vadSilenceRms: 0.012,
            vadSilenceMs: 500,
            onEvent: null
        }, options || {});
        this.state = 'idle';
        this.ws = null;
        this.sawSpeech = false;
        this.silentBlocks = 0;
        this._blockMs = 100;
        this._closedByUser = false;
        this._sessionId = null;
        this._reconnectAttempts = 0;
        this._reconnectTimer = null;
        this._serverCloseReason = null;
        this._micWanted = false;
        var self = this;
        this._media = typeof window.NuxVoiceMedia === 'function'
            ? new window.NuxVoiceMedia({ onPlaybackIdle: function () {
                if (!self.activeSources.length && self.state === 'speaking') {
                    self.sawSpeech = false;
                    self.silentBlocks = 0;
                    self._setState('listening');
                }
            } })
            : null;
        this.activeSources = this._media ? this._media.activeSources : [];
    }

    VoiceRealtimeClient.prototype.emit = function (type, payload) {
        if (typeof this.opts.onEvent === 'function') this.opts.onEvent(type, payload || {});
    };

    VoiceRealtimeClient.prototype._setState = function (s) {
        if (this.state === s) return;
        this.state = s;
        this.emit('state', s);
    };

    VoiceRealtimeClient.prototype._applySessionId = function (url) {
        var sid = this._sessionId;
        if (!sid) return url;
        var enc = encodeURIComponent(sid);
        if (/([?&])session_id=[^&]*/.test(url)) return url.replace(/([?&])session_id=[^&]*/, '$1session_id=' + enc);
        return url + (url.indexOf('?') >= 0 ? '&' : '?') + 'session_id=' + enc;
    };

    VoiceRealtimeClient.prototype._openSocket = function () {
        var self = this;
        var proto = location.protocol === 'https:' ? 'wss://' : 'ws://';
        var base = this.opts.wsUrl.indexOf('ws') === 0 ? this.opts.wsUrl : proto + location.host + this.opts.wsUrl;
        var ws = new WebSocket(this._applySessionId(base));
        this.ws = ws;
        ws.onopen = function () {
            self.ws.send(JSON.stringify({ type: 'auth', token: self.opts.token || '' }));
        };
        ws.onmessage = function (ev) {
            var msg;
            try { msg = JSON.parse(ev.data); } catch (e) { return; }
            self._onServerMessage(msg);
        };
        ws.onclose = function (ev) { self._onWsClose(ev); };
        ws.onerror = function () { self.emit('error', { message: '连接服务器失败' }); };
        return new Promise(function (resolve, reject) {
            var timer = setTimeout(function () {
                self._onOpenResolve = null;
                self._onOpenReject = null;
                reject(new Error('连接超时'));
            }, 10000);
            self._onOpenResolve = function () { clearTimeout(timer); resolve(); };
            self._onOpenReject = function (err) { clearTimeout(timer); reject(err); };
        });
    };

    VoiceRealtimeClient.prototype._onWsClose = function (ev) {
        this.ws = null;
        if (this._onOpenReject) {
            var rej = this._onOpenReject;
            this._onOpenResolve = null;
            this._onOpenReject = null;
            rej(new Error('连接被关闭'));
        }
        this._teardownMedia();
        if (this._closedByUser) {
            this._setState('idle');
            this.emit('closed', { reason: 'user' });
            return;
        }
        if (!this._serverCloseReason && ev && (ev.code === 4401 || ev.code === 4429)) {
            this._serverCloseReason = 'rejected:' + ev.code;
        }
        if (this._serverCloseReason === 'superseded') {
            this._setState('idle');
            this.emit('closed', { reason: 'superseded' });
            return;
        }
        if (this._serverCloseReason === 'session timeout') {
            this._setState('idle');
            this.emit('closed', { reason: 'session timeout' });
            return;
        }
        if (this._serverCloseReason) {
            this._setState('closed');
            this.emit('closed', { reason: this._serverCloseReason });
            return;
        }
        this._scheduleReconnect();
    };

    VoiceRealtimeClient.prototype._scheduleReconnect = function () {
        var self = this;
        if (this._reconnectTimer) return;
        if (this._reconnectAttempts >= RECONNECT_MAX) {
            this._setState('closed');
            this.emit('reconnect_failed', { attempts: this._reconnectAttempts });
            this.emit('closed', { reason: 'reconnect failed' });
            return;
        }
        var delay = RECONNECT_DELAYS[Math.min(this._reconnectAttempts, RECONNECT_DELAYS.length - 1)];
        this._setState('reconnecting');
        this.emit('reconnecting', { attempt: this._reconnectAttempts + 1, delay: delay });
        this._reconnectTimer = setTimeout(function () {
            self._reconnectTimer = null;
            self._reconnectAttempts += 1;
            self._reconnect();
        }, delay);
    };

    VoiceRealtimeClient.prototype._reconnect = function () {
        var self = this;
        this._setState('connecting');
        this._openSocket().then(function () {
            if (self._micWanted) {
                self.startMic().catch(function (e) {
                    self.emit('error', { message: '重连成功，但麦克风重新打开失败（' + (e && e.message || '未知错误') + '），可用下方输入框打字' });
                });
            }
        }).catch(function () {
            self._teardownMedia();
            self._scheduleReconnect();
        });
    };

    VoiceRealtimeClient.prototype.reconnectNow = function () {
        if (this._closedByUser || this._serverCloseReason) return false;
        if (this.state === 'ready' || this.state === 'listening' || this.state === 'speaking' || this.state === 'thinking') return false;
        if (this._reconnectTimer) { clearTimeout(this._reconnectTimer); this._reconnectTimer = null; }
        this._reconnectAttempts = 0;
        this._reconnect();
        return true;
    };

    VoiceRealtimeClient.prototype.start = function () {
        if (this.state !== 'idle') return Promise.reject(new Error('already started'));
        this._closedByUser = false;
        this._serverCloseReason = null;
        this._setState('connecting');
        return this._openSocket();
    };

    VoiceRealtimeClient.prototype._onOpenReady = function () {
        if (typeof this._onOpenResolve === 'function') { this._onOpenResolve(); this._onOpenResolve = null; }
    };

    VoiceRealtimeClient.prototype._onServerMessage = function (msg) {
        var type = msg.type;
        if (type === 'ready') {
            if (msg.session_id) this._sessionId = String(msg.session_id);
            this._reconnectAttempts = 0;
            this._onOpenReady();
            this.emit('ready', msg);
            return;
        }
        if (type === 'ping') { return; }
        if (type === 'closed') {
            var reason = String(msg.reason || 'server closed');
            this._serverCloseReason = reason;
            if (reason === 'session timeout') this.emit('session_timeout', msg);
            if (this.ws) { try { this.ws.close(); } catch (e) {} }
            return;
        }
        if (type === 'asr_partial') { this.emit('asr_partial', msg); return; }
        if (type === 'asr_final') { this.emit('asr_final', msg); return; }
        if (type === 'thinking') { this.emit('thinking', msg); return; }
        if (type === 'assistant_delta') {
            if (this.state !== 'speaking') this._setState('thinking');
            this.emit('assistant_delta', msg);
            return;
        }
        if (type === 'tts_audio') { this._setState('speaking'); this._playChunk(msg.data); return; }
        if (type === 'turn_end') { this._setState('listening'); this.emit('turn_end', msg); return; }
        if (type === 'interrupted') { this._setState('listening'); this.emit('interrupted', msg); return; }
        if (type === 'error') { this.emit('error', msg); return; }
    };

    VoiceRealtimeClient.prototype.startMic = function () {
        if (!this._media) return Promise.reject(new Error('媒体组件未加载（nux-voice-media.js）'));
        var self = this;
        return this._media.startMic(function (data) { self._handleBlock(data); }).then(function () {
            self._micWanted = true;
            self._setState('listening');
        });
    };

    VoiceRealtimeClient.prototype._handleBlock = function (data) {
        if (!this.ws || this.ws.readyState !== 1) return;
        var rms = data.rms || 0;
        this.emit('volume', { rms: rms });
        var chunk = new Int16Array(data.pcm);
        this.ws.send(JSON.stringify({ type: 'audio', data: this._b64(new Uint8Array(chunk.buffer)) }));
        if (this.state === 'speaking') {
            if (rms > this.opts.vadSpeechRms) {
                this.speakingBars = (this.speakingBars || 0) + 1;
                if (this.speakingBars >= 3) { this.interrupt(); this.speakingBars = 0; }
            } else {
                this.speakingBars = 0;
            }
            return;
        }
        if (rms > this.opts.vadSpeechRms) {
            this.sawSpeech = true;
            this.silentBlocks = 0;
        } else if (this.sawSpeech && rms < this.opts.vadSilenceRms) {
            this.silentBlocks += 1;
            if (this.silentBlocks * this._blockMs >= this.opts.vadSilenceMs) {
                this.sawSpeech = false;
                this.silentBlocks = 0;
                this.ws.send(JSON.stringify({ type: 'turn_end' }));
            }
        }
    };

    VoiceRealtimeClient.prototype.sendText = function (text) {
        if (this.ws && this.ws.readyState === 1 && text) {
            this.ws.send(JSON.stringify({ type: 'text', text: text }));
            return true;
        }
        return false;
    };

    VoiceRealtimeClient.prototype.interrupt = function () {
        if (this.ws && this.ws.readyState === 1) this.ws.send(JSON.stringify({ type: 'interrupt' }));
        this._stopPlayback();
    };

    VoiceRealtimeClient.prototype._b64 = function (bytes) {
        var binary = '';
        var step = 0x8000;
        for (var i = 0; i < bytes.length; i += step) {
            binary += String.fromCharCode.apply(null, bytes.subarray(i, i + step));
        }
        return btoa(binary);
    };

    VoiceRealtimeClient.prototype._playChunk = function (b64) {
        if (this._media) this._media.playChunk(b64);
    };

    VoiceRealtimeClient.prototype._stopPlayback = function () {
        if (this._media) this._media.stopPlayback();
    };

    VoiceRealtimeClient.prototype._teardownMedia = function () {
        if (this._media) this._media.teardown();
    };

    VoiceRealtimeClient.prototype.stop = function () {
        this._closedByUser = true;
        this._micWanted = false;
        if (this._reconnectTimer) { clearTimeout(this._reconnectTimer); this._reconnectTimer = null; }
        if (this.ws) { try { this.ws.send(JSON.stringify({ type: 'stop' })); } catch (e) {} try { this.ws.close(); } catch (e) {} this.ws = null; }
        this._teardownMedia();
        this._setState('idle');
    };

    window.NuxVoiceRealtime = VoiceRealtimeClient;
})();
