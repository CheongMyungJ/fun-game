/* 온라인 연결: 방 코드로 여러 기기를 방장에게 직접 잇는다(WebRTC, PeerJS 중개).
   방장이 중심이 되어 선수와 관전자 모두와 연결되고, 소식을 서로에게 전해 준다.
   주소에 ?localnet 을 붙이면 같은 브라우저의 탭끼리 연결하는 시험용 통로를 쓴다. */
(function (root) {
  'use strict';
  const MG = root.MG;
  const PREFIX = 'monggle-tennis-v2-';
  const ALPHABET = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
  const LOCAL = typeof location !== 'undefined' && /[?&]localnet\b/.test(location.search);
  const MAX_PEERS = 11; // 선수 3 + 관전자 8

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
    role: null, code: '', open: false, closed: true,
    peers: {}, nextId: 1, cid: '',
    // 방장: onCode(code), onPeerOpen(id), onPeerMsg(id, m), onPeerClose(id)
    // 참가자: onOpen(), onMessage(m), onClose()
    onCode: null, onPeerOpen: null, onPeerMsg: null, onPeerClose: null,
    onOpen: null, onMessage: null, onClose: null, onError: null,
    rtt: 0, pingTimer: null,

    normalize(code) {
      return String(code || '').toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 5);
    },

    // ───────── 방 만들기 ─────────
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
        peer.on('open', () => { this.code = code; this.open = true; this.startPing(); if (this.onCode) this.onCode(code); });
        peer.on('connection', conn => {
          if (Object.keys(this.peers).length >= MAX_PEERS) { try { conn.close(); } catch (e) { /* noop */ } return; }
          const id = 'p' + (this.nextId++);
          const pr = this.peers[id] = { conn, open: false, rtt: 0 };
          conn.on('open', () => { pr.open = true; if (this.onPeerOpen) this.onPeerOpen(id); });
          conn.on('data', d => this.receiveFrom(id, d));
          const gone = () => this.dropPeer(id);
          conn.on('close', gone);
          conn.on('error', gone);
        });
        peer.on('error', e => {
          if (e.type === 'unavailable-id' && tries++ < 5) { try { peer.destroy(); } catch (x) { /* noop */ } attempt(); return; }
          if (this.open) return; // 방이 열린 뒤의 개별 연결 오류는 그 연결의 close 로 처리된다
          this.fail(e);
        });
        // 중개 서버와 끊겨도 이미 이어진 기기끼리는 계속된다. 새 손님을 위해 다시 붙어 본다.
        peer.on('disconnected', () => { if (!this.closed) { try { peer.reconnect(); } catch (e) { /* noop */ } } });
      };
      attempt();
      setTimeout(() => { if (!this.closed && this.role === 'host' && !this.code) this.fail({ type: 'network' }); }, 12000);
    },

    // ───────── 방 들어가기 ─────────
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
        this.conn = conn;
        conn.on('open', () => { this.open = true; this.startPing(); if (this.onOpen) this.onOpen(); });
        conn.on('data', d => this.receive(d));
        conn.on('close', () => this.lost());
        conn.on('error', () => this.lost());
        setTimeout(() => { if (!this.open && !this.closed && this.conn === conn) this.fail({ type: 'peer-unavailable' }); }, 12000);
      });
      peer.on('error', e => { if (!this.open) this.fail(e); });
      setTimeout(() => { if (!this.closed && this.role === 'guest' && !this.conn) this.fail({ type: 'network' }); }, 12000);
    },

    // ───────── 시험용: 같은 브라우저 탭끼리 ─────────
    hostLocal() {
      const code = makeCode();
      this.code = code;
      this.chan = new BroadcastChannel('mg-room2-' + code);
      this.chan.onmessage = ev => {
        const d = ev.data;
        if (!d) return;
        if (d.sys === 'join') {
          if (this.peers[d.cid] || Object.keys(this.peers).length >= MAX_PEERS) return;
          this.peers[d.cid] = { local: true, open: true, rtt: 0 };
          this.chan.postMessage({ sys: 'welcome', to: d.cid });
          if (this.onPeerOpen) this.onPeerOpen(d.cid);
        } else if (d.sys === 'bye') {
          if (d.from !== 'host') this.dropPeer(d.from);
        } else if (d.to === 'host' && this.peers[d.from]) {
          this.receiveFrom(d.from, d.m);
        }
      };
      this.open = true;
      this.startPing();
      setTimeout(() => { if (!this.closed && this.onCode) this.onCode(code); }, 0);
    },

    joinLocal(code) {
      this.cid = 'c' + Math.random().toString(36).slice(2, 9);
      this.chan = new BroadcastChannel('mg-room2-' + code);
      this.chan.onmessage = ev => {
        const d = ev.data;
        if (!d) return;
        if (d.sys === 'welcome') {
          if (d.to === this.cid && !this.open) { this.open = true; this.startPing(); if (this.onOpen) this.onOpen(); }
        } else if (d.sys === 'bye') {
          // 방장이 방을 닫았거나(받는 이 없음) 나만 내보낸 경우
          if (d.from === 'host' && (!d.to || d.to === this.cid)) this.lost();
        } else if (d.from === 'host' && this.open && (d.to === this.cid || (d.to === '*' && d.ex !== this.cid))) {
          this.receive(d.m);
        }
      };
      this.chan.postMessage({ sys: 'join', cid: this.cid });
      setTimeout(() => { if (!this.open && !this.closed) this.fail({ type: 'peer-unavailable' }); }, 3000);
    },

    // ───────── 보내기 ─────────
    // 참가자: 방장에게. 방장: 모두에게.
    send(m) {
      if (this.role === 'host') return this.broadcast(m);
      if (!this.open) return;
      try {
        if (this.chan) this.chan.postMessage({ from: this.cid, to: 'host', m });
        else if (this.conn && this.conn.open) this.conn.send(m);
      } catch (e) { /* 전송 실패는 끊김 처리에서 다룬다 */ }
    },

    sendTo(id, m) {
      const pr = this.peers[id];
      if (!pr || !pr.open) return;
      try {
        if (this.chan) this.chan.postMessage({ from: 'host', to: id, m });
        else if (pr.conn && pr.conn.open) pr.conn.send(m);
      } catch (e) { /* noop */ }
    },

    broadcast(m, except) {
      if (this.role !== 'host' || !this.open) return;
      if (this.chan) {
        try { this.chan.postMessage({ from: 'host', to: '*', ex: except || null, m }); } catch (e) { /* noop */ }
        return;
      }
      for (const id in this.peers) if (id !== except) this.sendTo(id, m);
    },

    // ───────── 받기 ─────────
    receive(m) {
      if (!m || typeof m !== 'object') return;
      if (m.t === 'ping') { this.send({ t: 'pong', ts: m.ts }); return; }
      if (m.t === 'pong') { this.rtt = Math.max(0, Date.now() - m.ts); return; }
      if (this.onMessage) this.onMessage(m);
    },

    receiveFrom(id, m) {
      if (!m || typeof m !== 'object') return;
      const pr = this.peers[id];
      if (!pr) return;
      if (m.t === 'ping') { this.sendTo(id, { t: 'pong', ts: m.ts }); return; }
      if (m.t === 'pong') { pr.rtt = Math.max(0, Date.now() - m.ts); return; }
      if (this.onPeerMsg) this.onPeerMsg(id, m);
    },

    rttOf(id) {
      const pr = this.peers[id];
      return pr ? pr.rtt : 0;
    },

    peerCount() { return Object.keys(this.peers).length; },

    startPing() {
      clearInterval(this.pingTimer);
      this.pingTimer = setInterval(() => {
        const m = { t: 'ping', ts: Date.now() };
        if (this.role === 'host') { for (const id in this.peers) this.sendTo(id, m); }
        else this.send(m);
      }, 2000);
    },

    // ───────── 끊김 ─────────
    dropPeer(id) {
      const pr = this.peers[id];
      if (!pr) return;
      delete this.peers[id];
      try { if (pr.conn) pr.conn.close(); } catch (e) { /* noop */ }
      if (this.chan) { try { this.chan.postMessage({ sys: 'bye', from: 'host', to: id }); } catch (e) { /* noop */ } }
      if (!this.closed && this.onPeerClose) this.onPeerClose(id);
    },

    lost() {
      if (this.closed) return;
      const wasOpen = this.open;
      this.teardown();
      if (wasOpen) { if (this.onClose) this.onClose(); }
      else if (this.onError) this.onError('방에 들어가지 못했어요. 방이 꽉 찼거나 이미 닫혔어요.');
    },

    fail(e) {
      if (this.closed) return;
      const wasOpen = this.open && this.role !== 'host';
      this.teardown();
      if (wasOpen) { if (this.onClose) this.onClose(); }
      else if (this.onError) this.onError(errText(e));
    },

    teardown() {
      this.closed = true; this.open = false;
      clearInterval(this.pingTimer);
      try {
        if (this.chan) {
          if (this.role === 'host') this.chan.postMessage({ sys: 'bye', from: 'host' });
          else if (this.cid) this.chan.postMessage({ sys: 'bye', from: this.cid });
          this.chan.close();
        }
      } catch (e) { /* noop */ }
      for (const id in this.peers) { try { if (this.peers[id].conn) this.peers[id].conn.close(); } catch (e) { /* noop */ } }
      try { if (this.conn) this.conn.close(); } catch (e) { /* noop */ }
      try { if (this.peer) this.peer.destroy(); } catch (e) { /* noop */ }
      this.chan = null; this.conn = null; this.peer = null; this.peers = {};
    },

    reset() {
      this.teardown();
      this.role = null; this.code = ''; this.rtt = 0; this.nextId = 1; this.cid = '';
    },

    close() {
      if (this.role === 'guest') this.send({ t: 'bye' });
      this.teardown();
    },
  };

  MG.Net = Net;
})(typeof window !== 'undefined' ? window : globalThis);
