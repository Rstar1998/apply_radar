// ─── GEMINI CLASSIFIER ────────────────────────────────────────────────────────
// Calls Gemini 1.5 Flash to classify the email as a job-related type

function classifyWithGemini({ subject, from, body }) {
  const config = getConfig();
  if (!config.geminiKey) {
    return {
      isJobRelated: false,
      type: 'irrelevant',
      company: 'Unknown',
      role: 'Unknown',
      priority: 'irrelevant',
      deadline: null,
      summary: '⚠️ Gemini API key not set. Add GEMINI_API_KEY to Script Properties.',
    };
  }

  const today = new Date().toISOString().split('T')[0];

  const systemPrompt = `You are an expert AI assistant for job seekers. Analyze the email below and return ONLY valid JSON (no markdown, no explanation) with this structure:
{
  "isJobRelated": true/false,
  "type": "assessment|interview|hr_outreach|application_received|rejection|offer|irrelevant",
  "company": "<company name or Unknown>",
  "role": "<job title or Unknown>",
  "priority": "urgent|tracking|irrelevant",
  "deadline": "<ISO 8601 date or null>",
  "summary": "<1-2 sentence plain English action summary>"
}

TYPE RULES:
- assessment: HackerRank/Codility/online test/skills evaluation
- interview: Interview invite, scheduling, Zoom/Meet link
- hr_outreach: Recruiter contact, interest check, HR follow-up
- application_received: Application confirmation
- rejection: Not moving forward, position filled
- offer: Job offer letter or verbal offer
- irrelevant: Not job-related

PRIORITY: urgent = assessment/interview/hr_outreach/offer | tracking = received/rejection

DEADLINE: Convert relative ("within 3 days") to absolute ISO using today: ${today}. Return null if none.`;

  const userMessage = `FROM: ${from}\nSUBJECT: ${subject}\nBODY:\n${body}`;

  const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${config.geminiKey}`;

  const payload = {
    contents: [
      { role: 'user', parts: [{ text: systemPrompt }, { text: userMessage }] },
    ],
    generationConfig: { temperature: 0.1, maxOutputTokens: 512 },
  };

  const response = UrlFetchApp.fetch(endpoint, {
    method: 'post',
    contentType: 'application/json',
    payload: JSON.stringify(payload),
    muteHttpExceptions: true,
  });

  if (response.getResponseCode() !== 200) {
    throw new Error('Gemini API error: ' + response.getContentText());
  }

  const data = JSON.parse(response.getContentText());
  const rawText = data.candidates[0].content.parts[0].text.trim();
  const cleaned = rawText.replace(/^```json\s*/i, '').replace(/```$/, '').trim();

  try {
    return JSON.parse(cleaned);
  } catch (_) {
    return {
      isJobRelated: false,
      type: 'irrelevant',
      company: 'Unknown',
      role: 'Unknown',
      priority: 'irrelevant',
      deadline: null,
      summary: 'Could not parse Gemini response. Try again.',
    };
  }
}
