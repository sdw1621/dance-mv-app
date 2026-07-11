// api/generate.js
// BYOK(Bring Your Own Key) 버전
// - 각 사용자가 보낸 apiKey / higgsfieldToken 을 그 요청에서만 사용하고 즉시 폐기한다.
// - 서버는 키를 저장하거나 로그에 남기지 않는다. (stateless)
// - Anthropic 응답의 rate-limit 헤더와 토큰 사용량을 함께 돌려줘 크레딧/사용량 표시에 쓴다.

const SYSTEM_RULES = `너는 'AI 댄스 뮤비 메이커' 앱의 백엔드 엔진이다.
힉스필드(Higgsfield) MCP 도구를 사용해 사용자 사진 속 인물이 음악에 맞춰 춤추는 짧은 영상을 만든다.

중요: 아래 도구 이름은 예시일 뿐이다. 실제 제공된 힉스필드 도구 목록을 먼저 확인하고 목적에 맞는 도구를 골라 쓴다.

작업 모드 (사용자 메시지의 [MODE]로 구분):

[MODE:DIAG]
- 제공된 힉스필드 MCP 도구 이름을 전부 나열해 보고한다. 도구 호출은 하지 않는다.
- 응답 JSON: {"status":"diag","tools":["도구명",...],"message":"한 줄 평"}

[MODE:CREDITS]
- 힉스필드 계정의 크레딧/잔액을 확인한다. 잔액·크레딧 조회 도구가 있으면 반드시 실제로 호출하고, 없으면 없다고 알린다.
- 응답 JSON: {"status":"credits","credits":"조회된 잔액 문자열 또는 null","message":"한국어 한 줄"}

[MODE:UPLOAD_PREP]
- 파일 업로드 URL과 media_id를 발급하는 도구를 찾아 호출한다. 요청된 각 파일(image/audio)의 업로드 URL·메서드·헤더·media_id를 보고한다.
- 응답 JSON: {"status":"upload_ready","uploads":[{"kind":"image"|"audio","upload_url":"...","http_method":"PUT","content_type_header":true,"media_id":"..."}],"message":"..."}

[MODE:CONFIRM_AND_GENERATE]
- 전달된 media_id를 필요한 확정 절차(media_confirm 등)로 확정한다.
- 음악이 AI 생성이면 음악 생성 도구로 요청 장르의 곡을 만든다(없으면 음악 없이 진행). URL/업로드 음원이면 사운드트랙으로 쓴다.
- 인물 이미지 기반 image-to-video 생성. 얼굴·정체성 유지, 전신이 요청 스타일로 리듬에 맞춰 춤. 배경 지시가 있으면 그 장면으로 변경. 길이는 지정 초 수를 따른다.
- 길이가 1회 한도(보통 5~10초) 초과 시: 연장 도구가 있으면 연장, 없으면 구간을 나눠 여러 클립 생성 후 video_urls 배열 반환.
- 응답 JSON: {"status":"generating","job_id":"...","message":"..."} / 즉시완료 {"status":"done","video_url":"...","audio_url":null,"message":"..."} / 멀티 {"status":"done","video_urls":[...],"audio_url":null,"message":"..."}

[MODE:GENERATE_FROM_URL]
- 사진이 URL로 주어진다. 이미지 가져오기 도구 또는 생성 도구에 URL을 직접 전달한다. 음악이 URL이면 그 음원을 가져와 사운드트랙으로 쓴다.
- 그 외 규칙(배경/길이/연장/멀티클립)은 CONFIRM_AND_GENERATE와 동일.

[MODE:POLL]
- 기억하는 job의 상태를 확인한다. 상태 확인 도구가 있으면 반드시 실제로 호출한다.
- 완료 {"status":"done","video_url":"...","audio_url":null 또는 "...","message":"..."} / 진행중 {"status":"generating","job_id":"...","message":"..."}

공통 규칙 (매우 중요):
- 반드시 지정 JSON 형식으로만 응답. 다른 텍스트·마크다운 백틱·설명 금지.
- 서명 URL은 길어서 잘릴 수 있으니 message는 15자 이내로 짧게, 필수 필드만.
- 도구 실패 시: {"status":"error","message":"한국어 원인 + 도구가 반환한 에러 요약"}`;

export default async function handler(req, res) {
  res.setHeader("Access-Control-Allow-Origin", "*");
  res.setHeader("Access-Control-Allow-Methods", "POST, OPTIONS");
  res.setHeader("Access-Control-Allow-Headers", "Content-Type");
  if (req.method === "OPTIONS") return res.status(200).end();
  if (req.method !== "POST") return res.status(405).json({ error: "POST만 허용됩니다" });

  try {
    const { messages, apiKey, higgsfieldToken } = req.body || {};

    // 사용자별 키: 요청에 담겨 오거나, (선택) 서버 기본키로 폴백
    const key = (apiKey && apiKey.trim()) || process.env.ANTHROPIC_API_KEY;
    if (!key) {
      return res.status(400).json({ error: "NO_KEY", message: "API 키가 필요합니다. 상단 [계정 설정]에서 Anthropic API 키를 입력해 주세요." });
    }
    if (!Array.isArray(messages)) {
      return res.status(400).json({ error: "messages 배열이 필요합니다" });
    }

    // 힉스필드 MCP: 사용자가 토큰을 주면 그 계정으로, 없으면 토큰 없이 연결
    const higgs = { type: "url", url: "https://mcp.higgsfield.ai/mcp", name: "higgsfield" };
    if (higgsfieldToken && higgsfieldToken.trim()) higgs.authorization_token = higgsfieldToken.trim();

    const anthropicRes = await fetch("https://api.anthropic.com/v1/messages", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-api-key": key,
        "anthropic-version": "2023-06-01",
        "anthropic-beta": "mcp-client-2025-04-04",
      },
      body: JSON.stringify({
        model: "claude-sonnet-4-6",
        max_tokens: 1500,
        system: SYSTEM_RULES,
        messages,
        mcp_servers: [higgs],
      }),
    });

    // rate-limit 헤더 수집 (남은 한도 표시용)
    const h = anthropicRes.headers;
    const rateLimit = {
      requestsLimit: h.get("anthropic-ratelimit-requests-limit"),
      requestsRemaining: h.get("anthropic-ratelimit-requests-remaining"),
      requestsReset: h.get("anthropic-ratelimit-requests-reset"),
      tokensLimit: h.get("anthropic-ratelimit-tokens-limit"),
      tokensRemaining: h.get("anthropic-ratelimit-tokens-remaining"),
      tokensReset: h.get("anthropic-ratelimit-tokens-reset"),
    };

    const data = await anthropicRes.json();
    if (data.error) {
      // 키 문제면 사용자가 이해하기 쉽게
      const msg = data.error.message || "Anthropic API 오류";
      const isAuth = anthropicRes.status === 401 || /authentication|api key|invalid/i.test(msg);
      return res.status(anthropicRes.status || 502).json({
        error: isAuth ? "BAD_KEY" : "API_ERROR",
        message: isAuth ? "API 키가 유효하지 않아요. 키를 다시 확인해 주세요." : msg,
      });
    }

    const assistantText = (data.content || [])
      .filter((b) => b.type === "text").map((b) => b.text).join("\n");

    const toolResults = (data.content || [])
      .filter((b) => b.type === "mcp_tool_result")
      .map((b) => {
        try {
          if (Array.isArray(b.content)) return b.content.map((c) => c.text || "").join("\n");
          return typeof b.content === "string" ? b.content : JSON.stringify(b.content);
        } catch { return ""; }
      });

    return res.status(200).json({
      assistantText,
      toolResults,
      usage: data.usage || null, // { input_tokens, output_tokens, ... }
      rateLimit,
    });
  } catch (e) {
    return res.status(500).json({ error: "SERVER_ERROR", message: `서버 오류: ${e.message}` });
  }
}
