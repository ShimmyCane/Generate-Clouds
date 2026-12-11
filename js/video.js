/* Generate Clouds — the time-lapse video at an exact frame rate.
   Each frame goes to the browser's video encoder with its own timestamp (frame i at i / fps), and the encoded
   frames go into a small WebM file with the frame duration written in its header. Players then show one frame
   per 1/fps, whatever the speed of the device. (The older recorder stamped each frame when it arrived, so a slow
   render made each frame last about a second in a player.) */
(function () {
  'use strict';
  var GC = window.GC = window.GC || {};
  // VP9 first, VP8 as the fallback. mkv is the WebM codec name.
  var CODECS = [{ id: 'vp09.00.10.08', mkv: 'V_VP9' }, { id: 'vp8', mkv: 'V_VP8' }];

  // ---------- EBML bytes ----------
  function cat(parts) {
    var n = 0, i; for (i = 0; i < parts.length; i++) n += parts[i].length;
    var out = new Uint8Array(n), o = 0; for (i = 0; i < parts.length; i++) { out.set(parts[i], o); o += parts[i].length; }
    return out;
  }
  function idBytes(id) {
    var n = id > 0xFFFFFF ? 4 : id > 0xFFFF ? 3 : id > 0xFF ? 2 : 1, b = new Uint8Array(n);
    for (var i = n - 1; i >= 0; i--) { b[i] = id % 256; id = Math.floor(id / 256); }
    return b;
  }
  function sizeBytes(n) {                                   // always 8 bytes: 0x01 then 56 bits
    var b = new Uint8Array(8); b[0] = 1;
    for (var i = 7; i >= 1; i--) { b[i] = n % 256; n = Math.floor(n / 256); }
    return b;
  }
  function el(id, parts) {
    var body = cat(parts), ib = idBytes(id), sb = sizeBytes(body.length);
    return cat([ib, sb, body]);
  }
  function uint(v) { var bytes = []; do { bytes.unshift(v % 256); v = Math.floor(v / 256); } while (v > 0); return new Uint8Array(bytes); }
  function num(id, v) { return el(id, [uint(v)]); }
  function str(id, s) { return el(id, [new TextEncoder().encode(s)]); }
  function flt(id, v) { var b = new Uint8Array(8); new DataView(b.buffer).setFloat64(0, v); return el(id, [b]); }

  // frames: [{ ts (ms), key, data }] in order. Clusters start at each key frame (every 2 s), one seek point each.
  function mux(frames, W, H, fps, codec) {
    var clusters = [], cur = null;
    frames.forEach(function (f) {
      var ms = Math.round(f.ts / 1000);
      if (f.key || !cur) { cur = { t0: ms, blocks: [] }; clusters.push(cur); }
      var rel = ms - cur.t0;
      var head = new Uint8Array([0x81, (rel >> 8) & 0xFF, rel & 0xFF, f.key ? 0x80 : 0x00]);   // track 1, time, flags
      cur.blocks.push(el(0xA3, [head, f.data]));
    });
    var ebml = el(0x1A45DFA3, [num(0x4286, 1), num(0x42F7, 1), num(0x42F2, 4), num(0x42F3, 8), str(0x4282, 'webm'), num(0x4287, 2), num(0x4285, 2)]);
    var info = el(0x1549A966, [num(0x2AD7B1, 1000000), flt(0x4489, Math.round(frames.length * 1000 / fps)), str(0x4D80, 'Generate Clouds'), str(0x5741, 'Generate Clouds')]);
    var track = el(0xAE, [num(0xD7, 1), num(0x73C5, 1), num(0x83, 1), str(0x86, codec.mkv), num(0x23E383, Math.round(1e9 / fps)),
      el(0xE0, [num(0xB0, W), num(0xBA, H)])]);
    var tracks = el(0x1654AE6B, [track]);
    var segParts = [info, tracks];
    clusters.forEach(function (c) { segParts.push(el(0x1F43B675, [num(0xE7, c.t0)].concat(c.blocks))); });
    return cat([ebml, el(0x18538067, segParts)]);
  }

  // ---------- the encoder ----------
  function pickCodec(W, H, fps, bitrate, i) {
    i = i || 0;
    if (i >= CODECS.length) return Promise.reject(new Error('This browser cannot encode video. Try Chrome, Edge or Firefox on a computer.'));
    var c = CODECS[i];
    return VideoEncoder.isConfigSupported({ codec: c.id, width: W, height: H, bitrate: bitrate, framerate: fps }).then(function (r) {
      return r && r.supported ? c : pickCodec(W, H, fps, bitrate, i + 1);
    }, function () { return pickCodec(W, H, fps, bitrate, i + 1); });
  }
  function waitQueue(enc) { return enc.encodeQueueSize > 6 ? new Promise(function (r) { setTimeout(r, 4); }).then(function () { return waitQueue(enc); }) : null; }

  GC.Video = {
    // Can this browser encode? (VideoEncoder and VideoFrame)
    ok: function () { return typeof VideoEncoder === 'function' && typeof VideoFrame === 'function' && typeof TextEncoder === 'function'; },
    // Start a video of W × H at fps. add(canvas, i) feeds frame i (in order); finish() gives the WebM Blob; abort() stops.
    begin: function (o) {
      var W = o.width, H = o.height, fps = o.fps, frames = [], err = null, enc = null, codec = null, closed = false;
      var bitrate = Math.round(W * H * 6);
      var ready = pickCodec(W, H, fps, bitrate).then(function (c) {
        codec = c;
        enc = new VideoEncoder({
          output: function (chunk) { var u = new Uint8Array(chunk.byteLength); chunk.copyTo(u); frames.push({ ts: chunk.timestamp, key: chunk.type === 'key', data: u }); },
          error: function (e) { err = e; }
        });
        enc.configure({ codec: c.id, width: W, height: H, bitrate: bitrate, framerate: fps });
      });
      ready.catch(function () { /* reported by add() and finish() */ });
      return {
        add: function (canvas, i) {
          return ready.then(function () {
            if (err) throw err;
            var vf = new VideoFrame(canvas, { timestamp: Math.round(i * 1e6 / fps), duration: Math.round(1e6 / fps) });
            enc.encode(vf, { keyFrame: i % (2 * fps) === 0 });      // the timestamp, not the arrival time, sets when the frame shows
            vf.close();
            return waitQueue(enc);
          });
        },
        finish: function () {
          return ready.then(function () { return enc.flush(); }).then(function () {
            if (err) throw err;
            enc.close(); closed = true;
            return new Blob([mux(frames, W, H, fps, codec)], { type: 'video/webm' });
          });
        },
        abort: function () { if (enc && !closed) { closed = true; try { enc.close(); } catch (e) { /* already closed */ } } }
      };
    }
  };
})();
