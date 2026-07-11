// public/app.js — BYOK 멀티유저 버전

// ---------- 데이터 ----------
const DANCE_STYLES = [
  { id: "kpop", label: "K-POP", desc: "칼군무 아이돌 안무" },
  { id: "hiphop", label: "힙합", desc: "파워풀한 스트릿 댄스" },
  { id: "disco", label: "디스코", desc: "복고풍 그루브" },
  { id: "trot", label: "트로트", desc: "신나는 관광버스 춤" },
  { id: "ballet", label: "발레", desc: "우아한 클래식 동작" },
  { id: "freestyle", label: "프리스타일", desc: "자유로운 리듬 댄스" },
];
const MUSIC_GENRES = [
  { id: "dancepop", label: "댄스팝", desc: "밝고 신나는 K-POP풍" },
  { id: "hiphopbeat", label: "힙합 비트", desc: "묵직한 붐뱁/트랩" },
  { id: "edm", label: "EDM", desc: "드롭이 있는 클럽 사운드" },
  { id: "trotmusic", label: "트로트", desc: "쿵짝쿵짝 세미트로트" },
  { id: "funk", label: "펑크/디스코", desc: "그루비한 복고 리듬" },
  { id: "random", label: "🎲 완전 랜덤", desc: "AI에게 전부 맡기기" },
];
const DURATIONS = [
  { sec: 5, label: "5초", desc: "숏폼 티저" },
  { sec: 8, label: "8초", desc: "기본 추천" },
  { sec: 10, label: "10초", desc: "한 소절 안무" },
  { sec: 15, label: "15초", desc: "연장 · 크레딧↑" },
  { sec: 20, label: "20초", desc: "연장 · 크레딧↑↑" },
  { sec: 30, label: "30초", desc: "풀 뮤비 · ↑↑↑" },
];
const BG_SUGGESTIONS = [
  "화려한 콘서트 무대, 스포트라이트",
  "밤거리 네온사인 (사이버펑크)",
  "벚꽃 흩날리는 봄 공원",
  "노을 지는 해변",
  "고급스러운 대리석 홀",
  "우주 정거장, 별이 가득한 배경",
  "빈티지 디스코 클럽",
  "비 내리는 도시 골목",
];

const LS = { key: "danceMV_apiKey", token: "danceMV_higgsToken", remember: "danceMV_remember" };

// ---------- 상태 ----------
const state = {
  apiKey: "", higgsToken: "", remember: false,
  photoMode: "file", photoFile: null, photoUrl: "",
  musicMode: "ai", genre: "dancepop", audioFile: null, musicUrl: "",
  background: "", style: "kpop", duration: 8,
  history: [], jobId: null, polling: false, pollCount: 0,
  videoUrls: [], audioUrl: null, clipIdx: 0,
  startTime: null, elapsedTimer: null, pollTimer: null, log: [],
  sessionInputTokens: 0, sessionOutputTokens: 0, lastRateLimit: null,
};

// ---------- 렌더 ----------
function renderChips() {
  document.getElementById("musicAiBox").innerHTML = MUSIC_GENRES.map(g =>
    `<div class="chip ${g.id === state.genre ? "on" : ""}" onclick="pickGenre('${g.id}')"><b>${g.label}</b><span>${g.desc}</span></div>`).join("");
  document.getElementById("styleBox").innerHTML = DANCE_STYLES.map(s =>
    `<div class="chip ${s.id === state.style ? "on" : ""}" onclick="pickStyle('${s.id}')"><b>${s.label}</b><span>${s.desc}</span></div>`).join("");
  document.getElementById("durBox").innerHTML = DURATIONS.map(d =>
    `<div class="durbtn ${d.sec === state.duration ? "on" : ""}" onclick="pickDur(${d.sec})"><b>${d.label}</b><span>${d.desc}</span></div>`).join("");
  document.getElementById("bgSuggest").innerHTML = BG_SUGGESTIONS.map(b =>
    `<span class="sug" onclick="pickBg('${b.replace(/'/g, "\\'")}')">${b}</span>`).join("");
}
function pickGenre(id) { state.genre = id; renderChips(); }
function pickStyle(id) { state.style = id; renderChips(); }
function pickDur(sec) { state.duration = sec; renderChips(); }
function pickBg(text) { state.background = text; document.getElementById("background").value = text; }

// ---------- 계정 설정 / 키 ----------
function toggleSettings() {
  const body = document.getElementById("settingsBody");
  const open = body.classList.toggle("hidden") === false;
  document.getElementById("settingsToggle").textContent = open ? "접기 ▴" : "펼치기 ▾";
}
function toggleReveal(id, btn) {
  const el = document.getElementById(id);
  el.type = el.type === "password" ? "text" : "password";
  btn.textContent = el.type === "password" ? "보기" : "숨김";
}
function onKeyInput() {
  state.apiKey = document.getElementById("apiKey").value.trim();
  state.higgsToken = document.getElementById("higgsToken").value.trim();
  updateKeyStatus();
  if (state.remember) saveKeys();
}
function onRememberToggle() {
  state.remember = document.getElementById("rememberKey").checked;
  try { localStorage.setItem(LS.remember, state.remember ? "1" : "0"); } catch {}
  if (state.remember) saveKeys(); else clearStoredKeys();
}
function saveKeys() {
  try {
    if (state.apiKey) localStorage.setItem(LS.key, state.apiKey);
    if (state.higgsToken) localStorage.setItem(LS.token, state.higgsToken);
  } catch {}
}
function clearStoredKeys() {
  try { localStorage.removeItem(LS.key); localStorage.removeItem(LS.token); } catch {}
}
function clearKeys() {
  clearStoredKeys();
  state.apiKey = ""; state.higgsToken = "";
  document.getElementById("apiKey").value = "";
  document.getElementById("higgsToken").value = "";
  document.getElementById("rememberKey").checked = false;
  state.remember = false;
  try { localStorage.setItem(LS.remember, "0"); } catch {}
  updateKeyStatus();
  alert("저장된 키를 삭제했습니다.");
}
function loadKeys() {
  try {
    state.remember = localStorage.getItem(LS.remember) === "1";
    document.getElementById("rememberKey").checked = state.remember;
    if (state.remember) {
      state.apiKey = localStorage.getItem(LS.key) || "";
      state.higgsToken = localStorage.getItem(LS.token) || "";
      document.getElementById("apiKey").value = state.apiKey;
      document.getElementById("higgsToken").value = state.higgsToken;
    }
  } catch {}
  updateKeyStatus();
}
function updateKeyStatus() {
  const badge = document.getElementById("keyStatusBadge");
  if (state.apiKey) { badge.className = "badge ok"; badge.textContent = "키 입력됨"; }
  else { badge.className = "badge no"; badge.textContent = "키 미입력"; }
}
function requireKey() {
  if (!state.apiKey) {
    if (document.getElementById("settingsBody").classList.contains("hidden")) toggleSettings();
    setError("먼저 [계정 설정]에서 Anthropic API 키를 입력해 주세요.");
    return false;
  }
  return true;
}

// ---------- 입력 핸들러 ----------
function setPhotoMode(m) {
  state.photoMode = m;
  document.querySelectorAll("[data-photomode]").forEach(b => b.classList.toggle("on", b.dataset.photomode === m));
  document.getElementById("photoFileBox").classList.toggle("hidden", m !== "file");
  document.getElementById("photoUrlBox").classList.toggle("hidden", m !== "url");
  updatePhotoPreview();
}
function onPhotoPick(e) {
  const f = e.target.files[0]; if (!f) return;
  if (f.size > 10 * 1024 * 1024) { alert("사진은 10MB 이하로 올려주세요."); return; }
  state.photoFile = f;
  document.getElementById("photoFileName").textContent = f.name;
  updatePhotoPreview();
}
function onPhotoUrl() { state.photoUrl = document.getElementById("photoUrl").value; updatePhotoPreview(); }
function updatePhotoPreview() {
  const wrap = document.getElementById("photoPreviewWrap");
  const img = document.getElementById("photoPreview");
  if (state.photoMode === "file" && state.photoFile) {
    const r = new FileReader();
    r.onload = () => { img.src = r.result; wrap.classList.remove("hidden"); };
    r.readAsDataURL(state.photoFile);
  } else if (state.photoMode === "url" && state.photoUrl.startsWith("http")) {
    img.src = state.photoUrl; wrap.classList.remove("hidden");
  } else { wrap.classList.add("hidden"); }
}
function setMusicMode(m) {
  state.musicMode = m;
  document.querySelectorAll("[data-musicmode]").forEach(b => b.classList.toggle("on", b.dataset.musicmode === m));
  document.getElementById("musicAiBox").classList.toggle("hidden", m !== "ai");
  document.getElementById("musicUploadBox").classList.toggle("hidden", m !== "upload");
  document.getElementById("musicUrlBox").classList.toggle("hidden", m !== "url");
}
function onAudioPick(e) {
  const f = e.target.files[0]; if (!f) return;
  if (f.size > 20 * 1024 * 1024) { alert("음원은 20MB 이하로 올려주세요."); return; }
  state.audioFile = f;
  document.getElementById("audioFileName").textContent = f.name;
}
function onMusicUrl() {
  state.musicUrl = document.getElementById("musicUrl").value;
  const p = document.getElementById("musicUrlPreview");
  if (state.musicUrl.startsWith("http")) { p.src = state.musicUrl; p.classList.remove("hidden"); }
  else { p.classList.add("hidden"); }
}

// ---------- 화면 전환 ----------
function show(box) {
  ["idleBox", "workBox", "doneBox", "errorBox"].forEach(id =>
    document.getElementById(id).classList.toggle("hidden", id !== box));
}
function setWorkMsg(t) { document.getElementById("workMsg").textContent = t; }
function setError(t) { document.getElementById("errorMsg").textContent = "⚠️ " + t; show("errorBox"); stopElapsed(); }

// ---------- 경과/완료 시간 ----------
function startElapsed() {
  state.startTime = Date.now();
  clearInterval(state.elapsedTimer);
  state.elapsedTimer = setInterval(() => {
    const s = Math.floor((Date.now() - state.startTime) / 1000);
    document.getElementById("elapsed").textContent =
      `경과 시간 ${String(Math.floor(s / 60)).padStart(2, "0")}:${String(s % 60).padStart(2, "0")}`;
  }, 1000);
}
function stopElapsed() { clearInterval(state.elapsedTimer); }
function totalTimeText() {
  if (!state.startTime) return "";
  const s = Math.floor((Date.now() - state.startTime) / 1000);
  return `⏱️ 총 생성 시간 ${Math.floor(s / 60)}분 ${s % 60}초`;
}

// ---------- 로그 ----------
function addLog(mode, text, tools) {
  state.log.push({ t: new Date().toLocaleTimeString(), mode, text: (text || "").slice(0, 300), tools: (tools || []).map(x => (x || "").slice(0, 200)) });
  document.getElementById("logWrap").classList.remove("hidden");
  document.getElementById("logBody").innerHTML = state.log.slice(-10).map(l =>
    `<div style="margin-bottom:10px;border-bottom:1px dashed var(--border);padding-bottom:8px">
      <div style="color:var(--gold)">[${l.t}] ${l.mode}</div>
      <div>💬 ${escapeHtml(l.text)}</div>
      ${l.tools.length ? l.tools.map((tr, j) => `<div style="color:var(--cyan)">🔧 도구결과${j + 1}: ${escapeHtml(tr)}</div>`).join("") : '<div style="color:var(--error)">🔧 도구 호출 없음</div>'}
    </div>`).join("");
}
function escapeHtml(s) { return (s || "").replace(/[&<>]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;" }[c])); }

// ---------- 엔진 호출 (사용자 키 동봉) ----------
async function callEngine(messages) {
  const res = await fetch("/api/generate", {
    method: "POST", headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ messages, apiKey: state.apiKey, higgsfieldToken: state.higgsToken }),
  });
  const data = await res.json();
  if (data.error) {
    // 키 관련 오류는 설정을 펼쳐서 유도
    if (data.error === "NO_KEY" || data.error === "BAD_KEY") {
      if (document.getElementById("settingsBody").classList.contains("hidden")) toggleSettings();
    }
    throw new Error(data.message || data.error);
  }
  // 사용량 누적
  if (data.usage) {
    state.sessionInputTokens += data.usage.input_tokens || 0;
    state.sessionOutputTokens += data.usage.output_tokens || 0;
  }
  if (data.rateLimit) state.lastRateLimit = data.rateLimit;
  updateAnthropicCredit();
  const { parsed, clean } = tryExtractJson(data.assistantText);
  return { parsed, clean, assistantText: data.assistantText, toolResults: data.toolResults || [] };
}
async function pushTurn(content) {
  const msg = { role: "user", content };
  const turn = await callEngine([...state.history, msg]);
  state.history.push(msg, { role: "assistant", content: turn.assistantText || "(응답 없음)" });
  addLog((content.match(/\[MODE:(\w+)\]/) || [])[1] || "?", turn.assistantText, turn.toolResults);
  return turn;
}
function stripFences(t) { return (t || "").replace(/```json|```/g, "").trim(); }
function tryExtractJson(text) {
  const clean = stripFences(text);
  const a = clean.indexOf("{"), b = clean.lastIndexOf("}");
  if (a === -1 || b === -1) return { parsed: null, clean };
  try { return { parsed: JSON.parse(clean.slice(a, b + 1)), clean }; } catch { return { parsed: null, clean }; }
}
function harvestUrls(toolResults, text) {
  const all = [...(toolResults || []), text || ""].join("\n");
  const urls = (all.match(/https:\/\/[^\s"'\\<>)\]}]+/g) || []).map(u => u.replace(/[",.]+$/, ""));
  return [...new Set(urls)];
}
function pickVideoUrl(urls) {
  return urls.find(u => /\.mp4(\?|$)/i.test(u)) || urls.find(u => /video|result|output/i.test(u)) || null;
}

// ---------- 크레딧 / 사용량 ----------
function updateAnthropicCredit() {
  const el = document.getElementById("anthropicCredit");
  if (!el) return;
  const rl = state.lastRateLimit || {};
  const used = `이번 세션 사용: 입력 <b>${state.sessionInputTokens.toLocaleString()}</b> · 출력 <b>${state.sessionOutputTokens.toLocaleString()}</b> 토큰`;
  let limits = "";
  if (rl.tokensRemaining || rl.requestsRemaining) {
    limits = `<br>남은 한도(현재 창): 토큰 <b>${rl.tokensRemaining ?? "?"}</b> / 요청 <b>${rl.requestsRemaining ?? "?"}</b>`;
    if (rl.tokensReset) limits += `<br><span style="color:var(--muted)">초기화: ${new Date(rl.tokensReset).toLocaleTimeString()}</span>`;
  }
  el.innerHTML = used + limits + `<br><span style="color:var(--muted)">💰 정확한 잔액·청구액은 console.anthropic.com에서 확인</span>`;
}
async function refreshCredits() {
  if (!requireKey()) return;
  const btn = document.getElementById("creditBtn");
  document.getElementById("creditsPanel").classList.remove("hidden");
  document.getElementById("higgsfieldCredit").textContent = "확인 중...";
  btn.disabled = true; btn.textContent = "확인 중...";
  try {
    // Anthropic: 가벼운 호출로 rate-limit 헤더 갱신
    await callEngine([{ role: "user", content: "[MODE:CREDITS] 힉스필드 크레딧을 확인해줘. JSON으로만." }])
      .then(turn => {
        const p = turn.parsed;
        const el = document.getElementById("higgsfieldCredit");
        if (p && p.status === "credits" && p.credits) {
          el.innerHTML = `잔액: <b>${escapeHtml(String(p.credits))}</b><br><span style="color:var(--muted)">${escapeHtml(p.message || "")}</span>`;
        } else {
          // 도구 결과에서 숫자/크레딧 흔적 탐색
          const hint = (turn.toolResults.join(" ").match(/credit[s]?[^\d]{0,10}[\d,\.]+|[\d,\.]+\s*credit/i) || [])[0];
          el.innerHTML = hint
            ? `추정 잔액: <b>${escapeHtml(hint)}</b>`
            : `<span style="color:var(--muted)">${escapeHtml((p && p.message) || "힉스필드 크레딧 조회 도구를 찾지 못했어요. 힉스필드 대시보드에서 확인하세요.")}</span>`;
        }
      });
  } catch (e) {
    document.getElementById("higgsfieldCredit").innerHTML = `<span style="color:var(--error)">${escapeHtml(e.message)}</span>`;
  } finally {
    btn.disabled = false; btn.textContent = "💳 크레딧 / 사용량 확인";
  }
}

// ---------- 파일 업로드 (서버 프록시) ----------
function fileToBase64(file) {
  return new Promise((resolve, reject) => {
    const r = new FileReader();
    r.onload = () => resolve(r.result.split(",")[1]);
    r.onerror = () => reject(new Error("파일 읽기 실패"));
    r.readAsDataURL(file);
  });
}
async function uploadViaProxy(spec, file) {
  const data_base64 = await fileToBase64(file);
  const res = await fetch("/api/upload", {
    method: "POST", headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      upload_url: spec.upload_url,
      http_method: spec.http_method || "PUT",
      content_type: spec.content_type_header !== false ? (file.type || "application/octet-stream") : null,
      data_base64,
    }),
  });
  const data = await res.json();
  if (!data.ok) throw new Error(data.error || data.message || "업로드 실패");
}
function pickUploadSpecs(urls, needImage, needAudio) {
  const uploadish = urls.filter(u => /upload|presign|signature|x-amz|blob/i.test(u));
  const pool = uploadish.length ? uploadish : urls;
  const specs = []; let i = 0;
  if (needImage && pool[i]) specs.push({ kind: "image", upload_url: pool[i++], http_method: "PUT", content_type_header: true });
  if (needAudio && pool[i]) specs.push({ kind: "audio", upload_url: pool[i++], http_method: "PUT", content_type_header: true });
  return specs;
}

// ---------- 메인 생성 ----------
async function startGeneration() {
  if (!requireKey()) return;
  const useUrlPhoto = state.photoMode === "url" && state.photoUrl.trim().startsWith("http");
  const useFilePhoto = state.photoMode === "file" && state.photoFile;
  if (!useUrlPhoto && !useFilePhoto) { setError("먼저 인물 사진을 올리거나 사진 주소(URL)를 입력해 주세요."); return; }
  if (state.musicMode === "upload" && !state.audioFile) { setError("음원 파일을 선택하거나 다른 음악 방식을 골라주세요."); return; }
  if (state.musicMode === "url" && !state.musicUrl.trim().startsWith("http")) { setError("음원 파일의 웹 주소를 입력하거나 다른 음악 방식을 골라주세요."); return; }

  state.history = []; state.jobId = null; state.pollCount = 0;
  state.videoUrls = []; state.audioUrl = null; state.clipIdx = 0;
  state.background = document.getElementById("background").value.trim();

  show("workBox"); startElapsed();

  try {
    const wantAudioUpload = state.musicMode === "upload";
    const needUpload = useFilePhoto || wantAudioUpload;
    let mediaIds = [];

    if (needUpload) {
      setWorkMsg("업로드 준비 중...");
      const wants = [];
      if (useFilePhoto) wants.push(`image (${state.photoFile.type || "image/jpeg"})`);
      if (wantAudioUpload) wants.push(`audio (${state.audioFile.type || "audio/mpeg"})`);
      const prep = await pushTurn(`[MODE:UPLOAD_PREP]\n필요한 업로드: ${wants.join(", ")}\n각 파일의 업로드 URL과 media_id를 발급해줘. JSON으로만.`);

      let uploads = prep.parsed?.uploads?.length ? prep.parsed.uploads : null;
      if (!uploads) {
        const urls = harvestUrls(prep.toolResults, prep.assistantText);
        const specs = pickUploadSpecs(urls, useFilePhoto, wantAudioUpload);
        if (specs.length) uploads = specs;
      }
      if (prep.parsed?.status === "error") throw new Error(prep.parsed.message);
      if (!uploads?.length) throw new Error(`업로드 URL을 받지 못했습니다: "${(prep.clean || "").slice(0, 120)}"`);

      const idMatches = (prep.toolResults.join("\n").match(/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/gi) || []);
      mediaIds = [...new Set(idMatches)];

      setWorkMsg("파일을 올리는 중...");
      if (useFilePhoto) {
        const spec = uploads.find(u => u.kind === "image") || uploads[0];
        await uploadViaProxy(spec, state.photoFile);
      }
      if (wantAudioUpload) {
        const spec = uploads.find(u => u.kind === "audio") || uploads.filter(u => u.kind !== "image")[0] || uploads[1];
        if (spec) await uploadViaProxy(spec, state.audioFile);
      }
    }

    setWorkMsg("무대 준비 완료! 영상 생성을 시작합니다");
    const bgDesc = state.background ? `배경: "${state.background}" 분위기로 변경` : "배경: 원본 사진 그대로 유지";
    const styleObj = DANCE_STYLES.find(s => s.id === state.style);
    const genreObj = MUSIC_GENRES.find(g => g.id === state.genre);
    const musicDesc = state.musicMode === "ai"
      ? (state.genre === "random" ? "음악: AI가 완전 랜덤으로 신나는 곡 생성" : `음악: AI 생성 — ${genreObj.label} (${genreObj.desc})`)
      : state.musicMode === "url"
        ? `음악: 아래 URL 음원을 사운드트랙으로 사용 → ${state.musicUrl.trim()}`
        : "음악: 방금 업로드한 음원 파일 사용";

    let genMsg;
    if (useUrlPhoto) {
      genMsg = `[MODE:GENERATE_FROM_URL]\n- 사진: 이 URL을 가져와서 사용 → ${state.photoUrl.trim()}\n- ${bgDesc}\n- 춤 스타일: ${styleObj.label} (${styleObj.desc})\n- ${musicDesc}\n- 영상 길이: ${state.duration}초\nJSON으로만.`;
    } else {
      genMsg = `[MODE:CONFIRM_AND_GENERATE]\n- 업로드된 media_id: ${mediaIds.join(", ") || "(도구 결과 참조)"}\n- ${bgDesc}\n- 춤 스타일: ${styleObj.label} (${styleObj.desc})\n- ${musicDesc}\n- 영상 길이: ${state.duration}초\nJSON으로만.`;
    }
    const gen = await pushTurn(genMsg);
    handleEngineTurn(gen);
  } catch (e) {
    clearInterval(state.pollTimer);
    setError(e.message);
  }
}

function handleEngineTurn(turn) {
  if (turn.parsed) { handleResult(turn.parsed); return; }
  const urls = harvestUrls(turn.toolResults, turn.assistantText);
  const v = pickVideoUrl(urls);
  if (v) { handleResult({ status: "done", video_url: v, message: "영상 완성!" }); return; }
  handleResult({ status: "generating", message: "작업 진행 중 (응답 일부 잘림)" });
}

function handleResult(r) {
  if (r.message) setWorkMsg(r.message);
  if (r.job_id) state.jobId = r.job_id;
  const multi = Array.isArray(r.video_urls) && r.video_urls.length > 0;
  if (r.status === "done" && (r.video_url || multi)) {
    state.videoUrls = multi ? r.video_urls : [r.video_url];
    state.audioUrl = r.audio_url || null;
    state.clipIdx = 0;
    stopElapsed(); clearInterval(state.pollTimer);
    renderDone();
  } else if (r.status === "error") {
    clearInterval(state.pollTimer); setError(r.message || "생성 실패");
  } else {
    clearInterval(state.pollTimer);
    state.pollTimer = setInterval(checkStatus, 60000);
    document.getElementById("pollInfo").textContent = `60초마다 자동 확인합니다 (확인 ${state.pollCount}회) · 급하면 아래 버튼으로 즉시 확인`;
  }
}

async function checkStatus() {
  if (state.history.length === 0) { setError("아직 생성된 작업이 없어요. 영상 생성부터 시작해 주세요."); clearInterval(state.pollTimer); return; }
  if (state.polling) return;
  state.polling = true; state.pollCount++;
  if (state.pollCount > 20) { clearInterval(state.pollTimer); setWorkMsg("생성이 오래 걸려요. 잠시 후 [지금 상태 확인]을 눌러주세요."); state.polling = false; return; }
  try {
    const r = await pushTurn(`[MODE:POLL] 작업 상태를 확인해줘.${state.jobId ? ` job_id: ${state.jobId}` : ""} 상태 확인 도구가 있으면 반드시 실제로 호출해. JSON으로만.`);
    handleEngineTurn(r);
  } catch (e) {
    setWorkMsg(`상태 확인 오류: ${e.message} (자동 재시도)`);
  } finally { state.polling = false; }
}

// ---------- 완료 화면 ----------
function renderDone() {
  show("doneBox");
  const multi = state.videoUrls.length > 1;
  document.getElementById("doneTitle").textContent = multi ? `🎉 완성! (클립 ${state.clipIdx + 1}/${state.videoUrls.length})` : "🎉 완성! 무대에 올랐습니다";
  document.getElementById("doneTime").textContent = totalTimeText();
  const video = document.getElementById("resultVideo");
  video.src = state.videoUrls[state.clipIdx];
  video.onended = () => { if (state.clipIdx < state.videoUrls.length - 1) { state.clipIdx++; renderDone(); video.play(); } };
  const audio = document.getElementById("resultAudio");
  if (state.audioUrl) {
    audio.src = state.audioUrl; audio.classList.remove("hidden");
    video.onplay = () => { audio.currentTime = video.currentTime; audio.play(); };
    video.onpause = () => audio.pause();
  } else { audio.classList.add("hidden"); }
  document.getElementById("clipTabs").innerHTML = multi
    ? state.videoUrls.map((_, i) => `<button class="ghost" style="${i === state.clipIdx ? 'border-color:var(--magenta)' : ''}" onclick="gotoClip(${i})">클립 ${i + 1}</button>`).join("")
    : "";
  document.getElementById("dlRow").innerHTML = state.videoUrls.map((u, i) =>
    `<a class="dl" href="${u}" download="dance-mv-${state.style}-${state.duration}s${multi ? `-clip${i + 1}` : ""}.mp4" target="_blank" rel="noreferrer">⬇️ ${multi ? `클립 ${i + 1}` : "영상"} 다운로드</a>`).join("");
}
function gotoClip(i) { state.clipIdx = i; renderDone(); }

// ---------- 진단 ----------
async function runDiag() {
  if (!requireKey()) return;
  const btn = document.getElementById("diagBtn");
  btn.textContent = "🔧 연결 확인 중..."; btn.disabled = true;
  const box = document.getElementById("diagResult");
  try {
    const turn = await callEngine([{ role: "user", content: "[MODE:DIAG] 힉스필드 도구 목록을 확인해서 JSON으로만 보고해." }]);
    const r = turn.parsed || { tools: [], message: `해석 실패: ${(turn.clean || "").slice(0, 120)}` };
    const ok = r.tools && r.tools.length;
    box.innerHTML = `<div class="card" style="border-color:${ok ? 'var(--success)' : 'var(--error)'};margin-top:12px;font-size:13px">
      <div style="color:${ok ? 'var(--success)' : 'var(--error)'};font-weight:700">${ok ? `✅ 힉스필드 도구 ${r.tools.length}개 연결됨` : "❌ 힉스필드 도구가 안 보여요"}</div>
      <div style="color:var(--muted);margin-top:4px">${escapeHtml(r.message || "")}</div>
      ${ok ? `<div style="color:var(--muted);margin-top:6px;word-break:break-all">도구: ${r.tools.join(", ")}</div>` : '<div style="color:var(--muted);margin-top:6px">힉스필드 토큰이 필요할 수 있어요. [계정 설정]에서 토큰을 입력해 보세요.</div>'}
    </div>`;
  } catch (e) {
    box.innerHTML = `<div class="card" style="border-color:var(--error);margin-top:12px;font-size:13px;color:var(--error)">${escapeHtml(e.message)}</div>`;
  } finally {
    btn.textContent = "🔧 힉스필드 연결 진단"; btn.disabled = false;
  }
}

// ---------- 리셋 ----------
function resetAll() {
  clearInterval(state.pollTimer); clearInterval(state.elapsedTimer);
  Object.assign(state, {
    history: [], jobId: null, polling: false, pollCount: 0,
    videoUrls: [], audioUrl: null, clipIdx: 0, startTime: null, log: [],
  });
  document.getElementById("logBody").innerHTML = "";
  document.getElementById("logWrap").classList.add("hidden");
  show("idleBox");
}

// ---------- 시작 ----------
renderChips();
loadKeys();
