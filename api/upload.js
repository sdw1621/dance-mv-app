// api/upload.js
// 브라우저 → (이 서버) → 힉스필드 서명 URL 로 파일을 중계 업로드한다.
// 브라우저에서 힉스필드로 직접 PUT하면 CORS에 막히므로, 서버가 대신 올린다.

export const config = {
  api: {
    bodyParser: {
      sizeLimit: "25mb", // 음원까지 커버
    },
  },
};

export default async function handler(req, res) {
  res.setHeader("Access-Control-Allow-Origin", "*");
  res.setHeader("Access-Control-Allow-Methods", "POST, OPTIONS");
  res.setHeader("Access-Control-Allow-Headers", "Content-Type");
  if (req.method === "OPTIONS") return res.status(200).end();
  if (req.method !== "POST") return res.status(405).json({ error: "POST만 허용됩니다" });

  try {
    const { upload_url, http_method, content_type, data_base64 } = req.body || {};
    if (!upload_url || !data_base64) {
      return res.status(400).json({ error: "upload_url과 data_base64가 필요합니다" });
    }

    const buffer = Buffer.from(data_base64, "base64");

    const putRes = await fetch(upload_url, {
      method: http_method || "PUT",
      headers: content_type ? { "Content-Type": content_type } : {},
      body: buffer,
    });

    if (!putRes.ok) {
      const text = await putRes.text().catch(() => "");
      return res.status(502).json({
        error: `힉스필드 업로드 실패 (HTTP ${putRes.status}) ${text.slice(0, 200)}`,
      });
    }

    return res.status(200).json({ ok: true });
  } catch (e) {
    return res.status(500).json({ error: `업로드 프록시 오류: ${e.message}` });
  }
}
