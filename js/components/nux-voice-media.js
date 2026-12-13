(function () {
    'use strict';

    var CAPTURE_WORKLET = [
        'class PCMCaptureProcessor extends AudioWorkletProcessor {',
        '  constructor(options) {',
        '    super();',
        '    const o = (options && options.processorOptions) || {};',
        '    this._ratio = (o.srcRate || 16000) / (o.dstRate || 16000);',
        '    this._dstBlock = 1600;',
        '    this._out = new Int16Array(this._dstBlock);',
        '    this._n = 0;',
        '    this._frac = 0;',
        '    this._prev = 0;',
        '    this._cur = 0;',
        '    this._hasCur = false;',
        '    this._sum = 0;',
        '  }',
        '  _pushSample(s) {',
        '    this._sum += s * s;',
        '    if (this._n < this._dstBlock) this._out[this._n++] = s < -1 ? -32768 : (s > 1 ? 32767 : Math.round(s * 32767));',
        '    if (this._n === this._dstBlock) {',
        '      this.port.postMessage({ pcm: this._out.slice(0), rms: Math.sqrt(this._sum / this._dstBlock) });',
        '      this._n = 0;',
        '      this._sum = 0;',
        '    }',
        '  }',
        '  process(inputs) {',
        '    const ch = inputs[0] && inputs[0][0];',
        '    if (!ch) return true;',
        '    if (this._ratio <= 1.001) {',
        '      for (let i = 0; i < ch.length; i++) {',
        '        this._pushSample(Math.max(-1, Math.min(1, ch[i])));',
        '      }',
        '      return true;',
        '    }',
        '    for (let i = 0; i < ch.length; i++) {',
        '      this._prev = this._hasCur ? this._cur : ch[i];',
        '      this._cur = ch[i];',
        '      this._hasCur = true;',
        '      this._frac += 1 / this._ratio;',
        '      while (this._frac >= 1) {',
        '        this._frac -= 1;',
        '        const t = this._frac;',
        '        this._pushSample(this._prev + (this._cur - this._prev) * t);',
        '      }',
        '    }',
        '    return true;',
        '  }',
        '}',
        'registerProcessor("pcm-capture", PCMCaptureProcessor);'
    ].join('\n');

    function NuxVoiceMedia(hooks) {
        this.hooks = hooks || {};
        this.micCtx = null;
        this.playCtx = null;
        this.stream = null;
        this.playHead = 0;
        this.activeSources = [];
        this._workletNode = null;
        this._visHandler = null;
    }

    NuxVoiceMedia.prototype.startMic = function (onBlock) {
        var self = this;
        if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
            return Promise.reject(new Error('当前浏览器不支持麦克风'));
        }
        return navigator.mediaDevices.getUserMedia({
            audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true, channelCount: 1 }
        }).then(function (stream) {
            self.stream = stream;
            return self._setupCapture(onBlock);
        });
    };

    NuxVoiceMedia.prototype._setupCapture = function (onBlock) {
        var self = this;
        var Ctx = window.AudioContext || window.webkitAudioContext;
        this.micCtx = new Ctx({ sampleRate: 16000 });
        var workletBlob = new Blob([CAPTURE_WORKLET], { type: 'application/javascript' });
        var workletUrl = URL.createObjectURL(workletBlob);
        return this.micCtx.audioWorklet.addModule(workletUrl).then(function () {
            var src = self.micCtx.createMediaStreamSource(self.stream);
            var node = new AudioWorkletNode(self.micCtx, 'pcm-capture', {
                processorOptions: { srcRate: self.micCtx.sampleRate, dstRate: 16000 }
            });
            node.port.onmessage = function (ev) { if (onBlock) onBlock(ev.data); };
            src.connect(node);
            self.micCtx.resume();
            self._workletNode = node;
            self._unlockPlayback();
            if (!self._visHandler) {
                self._visHandler = function () {
                    if (document.visibilityState !== 'visible') return;
                    if (self.playCtx && self.playCtx.state === 'suspended') self.playCtx.resume();
                    if (self.micCtx && self.micCtx.state === 'suspended') self.micCtx.resume();
                };
                document.addEventListener('visibilitychange', self._visHandler);
            }
        });
    };

    NuxVoiceMedia.prototype._unlockPlayback = function () {
        if (!this.playCtx) {
            var Ctx = window.AudioContext || window.webkitAudioContext;
            this.playCtx = new Ctx();
        }
        if (this.playCtx.state === 'suspended') this.playCtx.resume();
    };

    NuxVoiceMedia.prototype.playChunk = function (b64) {
        var self = this;
        if (!b64) return;
        if (!this.playCtx) {
            var Ctx = window.AudioContext || window.webkitAudioContext;
            this.playCtx = new Ctx();
        }
        var binary = atob(b64);
        var len = binary.length;
        var samples = len >> 1;
        if (!samples) return;
        var pcm = new Int16Array(samples);
        for (var i = 0; i < samples; i++) {
            pcm[i] = (binary.charCodeAt(i * 2) | (binary.charCodeAt(i * 2 + 1) << 8));
        }
        var floats = new Float32Array(samples);
        for (var j = 0; j < samples; j++) floats[j] = pcm[j] / 32768;
        var buffer = this.playCtx.createBuffer(1, samples, 16000);
        buffer.copyToChannel(floats, 0);
        var src = this.playCtx.createBufferSource();
        src.buffer = buffer;
        src.connect(this.playCtx.destination);
        var at = Math.max(this.playHead, this.playCtx.currentTime + 0.03);
        src.start(at);
        this.playHead = at + buffer.duration;
        this.activeSources.push(src);
        src.onended = function () {
            var idx = self.activeSources.indexOf(src);
            if (idx >= 0) self.activeSources.splice(idx, 1);
            if (!self.activeSources.length && typeof self.hooks.onPlaybackIdle === 'function') {
                self.hooks.onPlaybackIdle();
            }
        };
        this.playCtx.resume();
    };

    NuxVoiceMedia.prototype.stopPlayback = function () {
        this.activeSources.forEach(function (s) { try { s.stop(); } catch (e) {} });
        this.activeSources = [];
        this.playHead = 0;
    };

    NuxVoiceMedia.prototype.teardown = function () {
        if (this._visHandler) {
            document.removeEventListener('visibilitychange', this._visHandler);
            this._visHandler = null;
        }
        if (this._workletNode) { try { this._workletNode.disconnect(); } catch (e) {} this._workletNode = null; }
        if (this.micCtx) { try { this.micCtx.close(); } catch (e) {} this.micCtx = null; }
        if (this.stream) { this.stream.getTracks().forEach(function (t) { t.stop(); }); this.stream = null; }
        this.stopPlayback();
        if (this.playCtx) { try { this.playCtx.close(); } catch (e) {} this.playCtx = null; }
    };

    window.NuxVoiceMedia = NuxVoiceMedia;
})();
