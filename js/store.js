/* 오늘핏 저장소
   - config.js에 Supabase 주소/키가 있으면: 진짜 로그인 + 서버 저장 + 모두가 보는 게시판
   - 없으면: 체험(데모) 모드 — 이 기기 브라우저에만 저장 */
(function () {
  const cfg = window.ONULFIT_CONFIG || {};
  const useSB = !!(cfg.SUPABASE_URL && cfg.SUPABASE_ANON_KEY && window.supabase && window.supabase.createClient);
  const sb = useSB ? window.supabase.createClient(cfg.SUPABASE_URL, cfg.SUPABASE_ANON_KEY) : null;
  const EMAIL_DOMAIN = '@users.onulfit.app';

  const LS = {
    get(k, d) { try { const v = localStorage.getItem(k); return v ? JSON.parse(v) : d; } catch (e) { return d; } },
    set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { } },
    del(k) { try { localStorage.removeItem(k); } catch (e) { } }
  };
  const uid = () => (crypto.randomUUID ? crypto.randomUUID() : Date.now().toString(36) + Math.random().toString(36).slice(2));
  const byDate = (a, b) => (a.measured_at === b.measured_at ? (a.created_at < b.created_at ? -1 : 1) : a.measured_at < b.measured_at ? -1 : 1);
  const REC_FIELDS = ['measured_at', 'gender', 'age', 'height', 'weight', 'smm', 'fat', 'pbf', 'visceral', 'bmr', 'seg', 'memo'];
  const PROF_FIELDS = ['nickname', 'gender', 'birth', 'age', 'height', 'activity', 'level', 'place', 'pain'];
  const pick = (o, keys) => { const r = {}; keys.forEach((k) => { if (o[k] !== undefined) r[k] = o[k] === '' ? null : o[k]; }); return r; };

  function krError(e) {
    const m = (e && (e.message || e.error_description || e.error)) || String(e);
    if (/Invalid login/i.test(m)) return '아이디 또는 비밀번호가 맞지 않아요.';
    if (/already registered|already exists/i.test(m)) return '이미 사용 중인 아이디예요.';
    if (/Email not confirmed/i.test(m)) return '관리자 설정에서 이메일 인증(Confirm email)을 꺼야 해요. README를 확인하세요.';
    if (/at least 6/i.test(m)) return '비밀번호는 6자 이상이어야 해요.';
    if (/rate limit/i.test(m)) return '잠시 후 다시 시도해 주세요. (요청이 너무 많아요)';
    if (/Failed to fetch|NetworkError/i.test(m)) return '인터넷 연결을 확인해 주세요.';
    return m;
  }

  // ---------- 개인 데이터: 브라우저 저장 ----------
  function localPersonal(owner) {
    const k = 'of_data_' + owner;
    const d = () => LS.get(k, { profile: {}, records: [], goal: null, checks: {} });
    const s = (v) => LS.set(k, v);
    return {
      async getProfile() { return d().profile || {}; },
      async saveProfile(p) { const v = d(); v.profile = { ...v.profile, ...pick(p, PROF_FIELDS) }; s(v); return v.profile; },
      async listRecords() { return d().records.slice().sort(byDate); },
      async addRecord(r) { const v = d(); const rec = { ...pick(r, REC_FIELDS), id: uid(), created_at: new Date().toISOString() }; v.records.push(rec); s(v); return rec; },
      async deleteRecord(id) { const v = d(); v.records = v.records.filter((x) => x.id !== id); s(v); },
      async updateRecord(id, r) { const v = d(); const i = v.records.findIndex((x) => x.id === id); if (i < 0) throw new Error('기록을 찾을 수 없어요'); const keep = { id, created_at: v.records[i].created_at }; v.records[i] = { ...pick(r, REC_FIELDS), ...keep }; s(v); return v.records[i]; },
      async getGoal() { return d().goal; },
      async saveGoal(g) { const v = d(); v.goal = g; s(v); return g; },
      async getCheck(date) { return d().checks[date] || {}; },
      async saveCheck(date, items) { const v = d(); v.checks[date] = items; s(v); },
      async listChecks() { return d().checks; },
      _raw: d, _clear() { LS.del(k); }
    };
  }

  // ---------- 개인 데이터: Supabase ----------
  function sbPersonal(user) {
    const ck = (r) => { if (r.error) throw r.error; return r.data; };
    return {
      async getProfile() { return ck(await sb.from('profiles').select('*').eq('id', user.id).maybeSingle()) || {}; },
      async saveProfile(p) { return ck(await sb.from('profiles').upsert({ id: user.id, ...pick(p, PROF_FIELDS) }).select().single()); },
      async listRecords() { return (ck(await sb.from('inbody_records').select('*').order('measured_at', { ascending: true }).order('created_at', { ascending: true })) || []); },
      async addRecord(r) { return ck(await sb.from('inbody_records').insert({ ...pick(r, REC_FIELDS), user_id: user.id }).select().single()); },
      async deleteRecord(id) { ck(await sb.from('inbody_records').delete().eq('id', id)); },
      async updateRecord(id, r) { const row = { seg: null, visceral: null, bmr: null, ...pick(r, REC_FIELDS) }; return ck(await sb.from('inbody_records').update(row).eq('id', id).select().single()); },
      async getGoal() { const r = ck(await sb.from('goals').select('data').eq('user_id', user.id).maybeSingle()); return r ? r.data : null; },
      async saveGoal(g) {
        if (!g) { ck(await sb.from('goals').delete().eq('user_id', user.id)); return null; }
        ck(await sb.from('goals').upsert({ user_id: user.id, data: g, updated_at: new Date().toISOString() })); return g;
      },
      async getCheck(date) { const r = ck(await sb.from('daily_checks').select('items').eq('user_id', user.id).eq('date', date).maybeSingle()); return r ? r.items : {}; },
      async saveCheck(date, items) { ck(await sb.from('daily_checks').upsert({ user_id: user.id, date, items })); },
      async listChecks() {
        const from = new Date(Date.now() - 60 * 864e5).toISOString().slice(0, 10);
        const rows = ck(await sb.from('daily_checks').select('date,items').eq('user_id', user.id).gte('date', from)) || [];
        const o = {}; rows.forEach((r) => (o[r.date] = r.items)); return o;
      }
    };
  }

  // ---------- 게시판 ----------
  const localBoard = {
    async list(cat) {
      const posts = LS.get('of_posts', []), cm = LS.get('of_comments', []), lk = LS.get('of_likes', []);
      return posts.filter((p) => !cat || cat === '전체' || p.category === cat)
        .map((p) => ({ ...p, comment_count: cm.filter((c) => c.post_id === p.id).length, like_count: lk.filter((l) => l.post_id === p.id).length }))
        .sort((a, b) => (a.created_at < b.created_at ? 1 : -1));
    },
    async get(id) { return (await this.list()).find((p) => p.id === id) || null; },
    async add(user, p) { const all = LS.get('of_posts', []); const row = { ...p, id: uid(), user_id: user.id, nickname: user.nickname, created_at: new Date().toISOString() }; all.push(row); LS.set('of_posts', all); return row; },
    async remove(id) { LS.set('of_posts', LS.get('of_posts', []).filter((p) => p.id !== id)); },
    async myLikes(user) { return new Set(LS.get('of_likes', []).filter((l) => l.user_id === user.id).map((l) => l.post_id)); },
    async toggleLike(user, postId, liked) {
      let lk = LS.get('of_likes', []);
      if (liked) lk = lk.filter((l) => !(l.post_id === postId && l.user_id === user.id)); else lk.push({ post_id: postId, user_id: user.id });
      LS.set('of_likes', lk);
    },
    async comments(postId) { return LS.get('of_comments', []).filter((c) => c.post_id === postId).sort((a, b) => (a.created_at < b.created_at ? -1 : 1)); },
    async addComment(user, postId, content) { const all = LS.get('of_comments', []); all.push({ id: uid(), post_id: postId, user_id: user.id, nickname: user.nickname, content, created_at: new Date().toISOString() }); LS.set('of_comments', all); },
    async removeComment(id) { LS.set('of_comments', LS.get('of_comments', []).filter((c) => c.id !== id)); }
  };

  const sbBoard = {
    async list(cat) {
      let q = sb.from('posts').select('*, comments(count), likes(count)').order('created_at', { ascending: false }).limit(100);
      if (cat && cat !== '전체') q = q.eq('category', cat);
      const { data, error } = await q; if (error) throw error;
      return data.map((p) => ({ ...p, comment_count: (p.comments && p.comments[0] && p.comments[0].count) || 0, like_count: (p.likes && p.likes[0] && p.likes[0].count) || 0 }));
    },
    async get(id) {
      const { data, error } = await sb.from('posts').select('*, comments(count), likes(count)').eq('id', id).maybeSingle(); if (error) throw error;
      if (!data) return null;
      return { ...data, comment_count: data.comments[0] ? data.comments[0].count : 0, like_count: data.likes[0] ? data.likes[0].count : 0 };
    },
    async add(user, p) { const { data, error } = await sb.from('posts').insert({ ...p, user_id: user.id, nickname: user.nickname }).select().single(); if (error) throw error; return data; },
    async remove(id) { const { error } = await sb.from('posts').delete().eq('id', id); if (error) throw error; },
    async myLikes(user) { const { data } = await sb.from('likes').select('post_id').eq('user_id', user.id); return new Set((data || []).map((l) => l.post_id)); },
    async toggleLike(user, postId, liked) {
      const r = liked ? await sb.from('likes').delete().eq('post_id', postId).eq('user_id', user.id) : await sb.from('likes').insert({ post_id: postId, user_id: user.id });
      if (r.error && !/duplicate/i.test(r.error.message)) throw r.error;
    },
    async comments(postId) { const { data, error } = await sb.from('comments').select('*').eq('post_id', postId).order('created_at'); if (error) throw error; return data; },
    async addComment(user, postId, content) { const { error } = await sb.from('comments').insert({ post_id: postId, user_id: user.id, nickname: user.nickname, content }); if (error) throw error; },
    async removeComment(id) { const { error } = await sb.from('comments').delete().eq('id', id); if (error) throw error; }
  };

  // ---------- 로그인 ----------
  const simpleHash = (s) => { let h = 0; for (let i = 0; i < s.length; i++) h = (Math.imul(31, h) + s.charCodeAt(i)) | 0; return 'h' + (h >>> 0).toString(36); };
  let current = null; // {id, username, nickname}

  const Store = {
    mode: useSB ? 'server' : 'demo',
    get user() { return current; },
    krError,
    async init() {
      if (useSB) {
        const { data } = await sb.auth.getSession();
        if (data.session) current = await this._fromSession(data.session.user);
      } else {
        const s = LS.get('of_session', null);
        if (s) current = LS.get('of_users', []).find((u) => u.id === s) || null;
      }
    },
    async _fromSession(u) {
      const p = await sbPersonal(u).getProfile().catch(() => ({}));
      return { id: u.id, username: (u.email || '').replace(EMAIL_DOMAIN, ''), nickname: p.nickname || (u.user_metadata && u.user_metadata.nickname) || '회원' };
    },
    async signUp(username, pw, nickname) {
      if (useSB) {
        const { data, error } = await sb.auth.signUp({ email: username.toLowerCase() + EMAIL_DOMAIN, password: pw, options: { data: { nickname } } });
        if (error) throw new Error(krError(error));
        if (!data.session) throw new Error(krError({ message: 'Email not confirmed' }));
        current = { id: data.user.id, username, nickname };
        await sbPersonal(data.user).saveProfile({ nickname }).catch(() => { });
      } else {
        const users = LS.get('of_users', []);
        if (users.some((u) => u.username === username.toLowerCase())) throw new Error('이미 사용 중인 아이디예요.');
        const u = { id: uid(), username: username.toLowerCase(), nickname, pw: simpleHash(pw) };
        users.push(u); LS.set('of_users', users); LS.set('of_session', u.id); current = u;
        await this.personal().saveProfile({ nickname });
      }
      return this.migrateGuest();
    },
    async signIn(username, pw) {
      if (useSB) {
        const { data, error } = await sb.auth.signInWithPassword({ email: username.toLowerCase() + EMAIL_DOMAIN, password: pw });
        if (error) throw new Error(krError(error));
        current = await this._fromSession(data.user);
      } else {
        const u = LS.get('of_users', []).find((x) => x.username === username.toLowerCase() && x.pw === simpleHash(pw));
        if (!u) throw new Error('아이디 또는 비밀번호가 맞지 않아요.');
        LS.set('of_session', u.id); current = u;
      }
      return this.migrateGuest();
    },
    async signOut() { if (useSB) await sb.auth.signOut(); else LS.del('of_session'); current = null; },
    async setNickname(n) {
      if (!current) return;
      current.nickname = n;
      if (!useSB) { const users = LS.get('of_users', []); const u = users.find((x) => x.id === current.id); if (u) { u.nickname = n; LS.set('of_users', users); } }
    },
    personal() {
      if (!current) return localPersonal('guest');
      return useSB ? sbPersonal({ id: current.id }) : localPersonal(current.id);
    },
    board: useSB ? sbBoard : localBoard,
    // 로그인 전에 입력한 기록을 내 계정으로 옮기기
    async migrateGuest() {
      const g = localPersonal('guest'); const raw = g._raw();
      if (!raw.records.length && !raw.goal) return 0;
      const me = this.personal();
      const mine = await me.listRecords();
      let n = 0;
      if (!mine.length) { for (const r of raw.records) { await me.addRecord(r); n++; } }
      if (raw.goal && !(await me.getGoal())) await me.saveGoal(raw.goal);
      if (raw.profile && Object.keys(raw.profile).length) await me.saveProfile({ ...raw.profile, nickname: current.nickname });
      g._clear();
      return n;
    }
  };
  window.Store = Store;
})();
