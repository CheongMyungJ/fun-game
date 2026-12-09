/* 온라인 대전 연결: 방 코드로 두 기기를 직접 잇는다(WebRTC, PeerJS 중개).
   주소에 ?localnet 을 붙이면 같은 브라우저의 두 탭끼리 연결하는 시험용 통로를 쓴다. */
(function (root) {
  'use strict';
  const MG = root.MG;
  const PREFIX = 'monggle-tennis-v1-';
  const ALPHABET = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
  const LOCAL = typeof location !== 'undefined' && /[?&]localnet\b/.test(location.search);

  function makeCode() {
    let s = '';
    for (let i = 0; i < 5; i++) s += ALPHABET[Math.floor(Math.random() * ALPHABET.length)];
    return s;
  }

  function errText(e) {
    const t = e && e.type;
    if (t === 'peer-unavailable') return '방을 찾지 못했어요. 코드를 다시 확인해 주세요.';
    if (t === 'browser-incompatible') return '이 브라우저에서는 온라인 대전을 쓸 수 없어요.';
    if (t === 'network' || t === 'server-error' || t === 'socket-error' || t === 'socket-closed') return '연결 서버에 닿지 못했어요. 인터넷 연결을 확인해 주세요. 미리보기 화면에서는 온라인 대전이 막혀 있으니, 게임을 웹에 올린 주소에서 열어 주세요.';
    if (t === 'unsupported') return '여기서는 온라인 대전을 쓸 수 없어요. 게임을 웹에 올린 주소에서 열어 주세요.';
    return '연결하지 못했어요. 잠시 뒤 다시 시도해 주세요.';
  }

  const Net = {
    peer: null, conn: null, chan: null,
    role: null, code: '', open: false,
    onOpen: null, onMessage: null, onClose: null, onError: null, onCode: null,
    rtt: 0, pingTimer: null, closed: true,

    normalize(code) {
      return String(code || '').toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 5);
    },

    host() {
      this.reset();
      this.role = 'host'; this.closed = false;
      if (LOCAL) return this.hostLocal();
      if (!root.Peer || !root.RTCPeerConnection) return this.fail({ type: 'unsupported' });
      let tries = 0;
      const attempt = () => {
        const code = makeCode();
        let peer;
        try { peer = new root.Peer(PREFIX + code, { debug: 0 }); }
        catch (e) { return this.fail({ type: 'unsupported' }); }
        this.peer = peer;
        peer.on('open', () => { this.code = code; if (this.onCode) this.onCode(code); });
        peer.on('connection', conn => {
          if (this.conn) { try { conn.close(); } catch (e) { /* noop */ } return; }
          this.bind(conn);
        });
        peer.on('error', e => {
          if (e.type === 'unavailable-id' && tries++ < 5) { try { peer.destroy(); } catch (x) { /* noop */ } attempt(); return; }
          this.fail(e);
        });
        peer.on('disconnected', () => { if (!this.closed && !this.open && this.code) { try { peer.reconnect(); } catch (e) { /* noop */ } } });
      };
      attempt();
      setTimeout(() => { if (!this.closed && this.role === 'host' && !this.code) this.fail({ type: 'network' }); }, 12000);
    },

    join(code) {
      this.reset();
      this.role = 'guest'; this.closed = false;
      code = this.normalize(code);
      this.code = code;
      if (LOCAL) return this.joinLocal(code);
      if (!root.Peer || !root.RTCPeerConnection) return this.fail({ type: 'unsupported' });
      let peer;
      try { peer = new root.Peer({ debug: 0 }); }
      catch (e) { return this.fail({ type: 'unsupported' }); }
      this.peer = peer;
      peer.on('open', () => {
        const conn = peer.connect(PREFIX + code, { reliable: true, serialization: 'json' });
        this.bind(conn);
        setTimeout(() => { if (!this.open && !this.closed && this.conn === conn) this.fail({ type: 'peer-unavailable' }); }, 12000);
      });
      peer.on('error', e => this.fail(e));
      setTimeout(() => { if (!this.closed && this.role === 'guest' && !this.conn) this.fail({ type: 'network' }); }, 12000);
    },

    bind(conn) {
      this.conn = conn;
      conn.on('open', () => { this.open = true; this.startPing(); if (this.onOpen) this.onOpen(); });
      conn.on('data', d => this.receive(d));
      conn.on('close', () => this.lost());
      conn.on('error', () => this.lost());
    },

    // ── 시험용: 같은 브라우저 탭끼리 ──
    hostLocal() {
      const code = makeCode();
      this.code = code;
      this.chan = new BroadcastChannel('mg-room-' + code);
      this.chan.onmessage = ev => {
        const d = ev.data;
        if (d && d.sys === 'join' && !this.open) { this.chan.postMessage({ sys: 'welcome' }); this.open = true; this.startPing(); if (this.onOpen) this.onOpen(); }
        else if (d && d.sys === 'bye') this.lost();
        else if (d && d.from === 'guest') this.receive(d.m);
      };
      setTimeout(() => { if (this.onCode) this.onCode(code); }, 0);
    },

    joinLocal(code) {
      this.chan = new BroadcastChannel('mg-room-' + code);
      this.chan.onmessage = ev => {
        const d = ev.data;
        if (d && d.sys === 'welcome' && !this.open) { this.open = true; this.startPing(); if (this.onOpen) this.onOpen(); }
        else if (d && d.sys === 'bye') this.lost();
        else if (d && d.from === 'host') this.receive(d.m);
      };
      this.chan.postMessage({ sys: 'join' });
      setTimeout(() => { if (!this.open && !this.closed) this.fail({ type: 'peer-unavailable' }); }, 3000);
    },

    send(m) {
      if (!this.open) return;
      try {
        if (this.chan) this.chan.postMessage({ from: this.role, m });
        else if (this.conn && this.conn.open) this.conn.send(m);
      } catch (e) { /* 전송 실패는 끊김 처리에서 다룬다 */ }
    },

    receive(m) {
      if (!m || typeof m !== 'object') return;
      if (m.t === 'ping') { this.send({ t: 'pong', ts: m.ts }); return; }
      if (m.t === 'pong') { this.rtt = Math.max(0, Date.now() - m.ts); return; }
      if (this.onMessage) this.onMessage(m);
    },

    startPing() {
      clearInterval(this.pingTimer);
      this.pingTimer = setInterval(() => this.send({ t: 'ping', ts: Date.now() }), 2000);
    },

    lost() {
      if (this.closed) return;
      const wasOpen = this.open;
      this.teardown();
      if (wasOpen && this.onClose) this.onClose();
    },

    fail(e) {
      if (this.closed) return;
      const wasOpen = this.open;
      this.teardown();
      if (wasOpen) { if (this.onClose) this.onClose(); }
      else if (this.onError) this.onError(errText(e));
    },

    teardown() {
      this.closed = true; this.open = false;
      clearInterval(this.pingTimer);
      try { if (this.chan) { this.chan.postMessage({ sys: 'bye' }); this.chan.close(); } } catch (e) { /* noop */ }
      try { if (this.conn) this.conn.close(); } catch (e) { /* noop */ }
      try { if (this.peer) this.peer.destroy(); } catch (e) { /* noop */ }
      this.chan = null; this.conn = null; this.peer = null;
    },

    reset() {
      this.teardown();
      this.role = null; this.code = ''; this.rtt = 0;
    },

    close() {
      this.send({ t: 'bye' });
      this.teardown();
    },
  };

  MG.Net = Net;
})(typeof window !== 'undefined' ? window : globalThis);
