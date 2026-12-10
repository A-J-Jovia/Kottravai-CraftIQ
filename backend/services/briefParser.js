const VALID_CATEGORIES = ['Drinkware', 'Desk', 'Food', 'Textile', 'Decor'];
const VALID_BRANDING = ['engraving', 'sleeve_print', 'none'];

const INDIAN_STATES = [
  'Andhra Pradesh',
  'Arunachal Pradesh',
  'Assam',
  'Bihar',
  'Chhattisgarh',
  'Delhi',
  'Goa',
  'Gujarat',
  'Haryana',
  'Himachal Pradesh',
  'Jharkhand',
  'Karnataka',
  'Kerala',
  'Madhya Pradesh',
  'Maharashtra',
  'Manipur',
  'Meghalaya',
  'Mizoram',
  'Nagaland',
  'Odisha',
  'Punjab',
  'Rajasthan',
  'Sikkim',
  'Tamil Nadu',
  'Telangana',
  'Tripura',
  'Uttar Pradesh',
  'Uttarakhand',
  'West Bengal',
  'Chandigarh',
  'Puducherry',
];

const CITY_TO_STATE = {
  chennai: 'Tamil Nadu',
  coimbatore: 'Tamil Nadu',
  madurai: 'Tamil Nadu',
  trichy: 'Tamil Nadu',
  salem: 'Tamil Nadu',
  bengaluru: 'Karnataka',
  bangalore: 'Karnataka',
  mysuru: 'Karnataka',
  mumbai: 'Maharashtra',
  pune: 'Maharashtra',
  nagpur: 'Maharashtra',
  hyderabad: 'Telangana',
  kochi: 'Kerala',
  thiruvananthapuram: 'Kerala',
  ahmedabad: 'Gujarat',
  surat: 'Gujarat',
  jaipur: 'Rajasthan',
  kolkata: 'West Bengal',
  noida: 'Uttar Pradesh',
  lucknow: 'Uttar Pradesh',
  gurgaon: 'Haryana',
  gurugram: 'Haryana',
  chandigarh: 'Chandigarh',
  'new delhi': 'Delhi',
  delhi: 'Delhi',
};

function normalizeState(rawState) {
  if (!rawState || typeof rawState !== 'string') return null;
  const cleaned = rawState.trim().toLowerCase();
  if (!cleaned) return null;

  const exact = INDIAN_STATES.find((s) => s.toLowerCase() === cleaned);
  if (exact) return exact;

  if (CITY_TO_STATE[cleaned]) return CITY_TO_STATE[cleaned];

  const partial = INDIAN_STATES.find((s) => cleaned.includes(s.toLowerCase()));
  return partial || null;
}

function normalizeCategories(rawCategories) {
  if (!Array.isArray(rawCategories)) return [];
  const out = new Set();
  for (const cat of rawCategories) {
    if (typeof cat !== 'string') continue;
    const match = VALID_CATEGORIES.find((v) => v.toLowerCase() === cat.trim().toLowerCase());
    if (match) out.add(match);
  }
  return [...out];
}

function countWorkingDaysBetween(startDate, targetDate) {
  const start = new Date(startDate.getFullYear(), startDate.getMonth(), startDate.getDate());
  const end = new Date(targetDate.getFullYear(), targetDate.getMonth(), targetDate.getDate());
  if (end <= start) return 1;
  let workingDays = 0;
  const cursor = new Date(start);
  while (cursor < end) {
    cursor.setDate(cursor.getDate() + 1);
    if (cursor.getDay() !== 0) {
      workingDays += 1;
    }
  }
  return Math.max(1, workingDays);
}

function buildClarifyingQuestion(missingFields) {
  if (!missingFields || missingFields.length === 0) return null;
  const labels = {
    quantity: 'total hamper quantity',
    max_budget_rupees: 'maximum per-unit budget in ₹',
    destination_state: 'delivery state (for CGST+SGST vs IGST calculation)',
  };
  const parts = missingFields.map((f) => labels[f] || f);
  if (parts.length === 1) {
    return `Could you share the ${parts[0]} so we can generate accurate hamper options?`;
  }
  const last = parts.pop();
  return `To calculate exact pricing and GST, could you please share the ${parts.join(', ')} and ${last}?`;
}

function validateAndNormalizeParsed(raw, originalBrief = '') {
  const safe = raw && typeof raw === 'object' ? raw : {};

  const quantity =
    Number.isInteger(Number(safe.quantity)) && Number(safe.quantity) > 0
      ? Number(safe.quantity)
      : null;

  const budgetNum = Number(safe.max_budget_rupees);
  const max_budget_rupees =
    safe.max_budget_rupees != null && !Number.isNaN(budgetNum) && budgetNum > 0
      ? Math.round(budgetNum)
      : null;

  const budget_includes_gst =
    typeof safe.budget_includes_gst === 'boolean' ? safe.budget_includes_gst : true;

  const deadlineNum = Number(safe.deadline_days);
  const deadline_days =
    safe.deadline_days != null && Number.isInteger(deadlineNum) && deadlineNum > 0
      ? deadlineNum
      : null;

  const categories = normalizeCategories(safe.categories);

  const brandingRaw = String(safe.branding_method || 'none').trim().toLowerCase();
  const branding_method = VALID_BRANDING.includes(brandingRaw) ? brandingRaw : 'none';

  const destination_state = normalizeState(safe.destination_state);

  const recipientRaw = String(safe.recipient_type || '').trim().toLowerCase();
  const recipient_type =
    recipientRaw === 'client' || /\b(client|clients|customer|vip|partner|vendor|dealer)\b/i.test(originalBrief)
      ? 'client'
      : 'employee';

  const client_name =
    typeof safe.client_name === 'string' && safe.client_name.trim()
      ? safe.client_name.trim()
      : null;

  const occasion =
    typeof safe.occasion === 'string' && safe.occasion.trim() ? safe.occasion.trim() : null;

  const missing_fields = [];
  if (quantity == null) missing_fields.push('quantity');
  if (max_budget_rupees == null) missing_fields.push('max_budget_rupees');
  if (!destination_state) missing_fields.push('destination_state');

  const clarifying_question =
    missing_fields.length > 0
      ? (typeof safe.clarifying_question === 'string' && safe.clarifying_question.trim()) ||
        buildClarifyingQuestion(missing_fields)
      : null;

  return {
    client_name,
    occasion,
    quantity,
    max_budget_rupees,
    budget_includes_gst,
    deadline_days,
    categories,
    branding_method,
    destination_state,
    recipient_type,
    missing_fields,
    clarifying_question,
  };
}

function fallbackParseBrief(brief) {
  const text = String(brief || '').trim();

  // Budget extraction (₹1,450 / Rs 1450 / max 1450 / under 1600)
  let max_budget_rupees = null;
  const budgetMatch =
    text.match(/(?:₹|\brs\.?|\binr)\s*(\d[\d,]*(?:\.\d+)?)/i) ||
    text.match(/(?:max|under|budget|within|upto|up to)\s*(?:of\s*)?(?:₹|\brs\.?|\binr)?\s*(\d[\d,]*(?:\.\d+)?)/i);
  if (budgetMatch) {
    const val = Number(budgetMatch[1].replace(/,/g, ''));
    if (!Number.isNaN(val) && val > 0) max_budget_rupees = val;
  }

  // Quantity extraction (avoid matching budget or days)
  let quantity = null;
  const qtyMatch =
    text.match(/\b(\d{1,5})\s+(?:[a-z'-]+\s+){0,3}(?:hampers?|kits?|boxes?|gifts?|units?|packs?)\b/i) ||
    text.match(/\b(?:qty|quantity|for)\s*[:=]?\s*(\d{1,5})\b/i);
  if (qtyMatch) {
    const q = Number(qtyMatch[1]);
    if (Number.isInteger(q) && q > 0) quantity = q;
  }

  // GST inclusive flag
  const budget_includes_gst = !/\b(excluding\s*gst|excl\.?\s*gst|plus\s*gst|\+\s*gst|before\s*gst|pre-?tax)\b/i.test(
    text
  );

  // Deadline extraction (working days, days, weeks, or explicit date)
  let deadline_days = null;
  const daysMatch = text.match(/\b(\d{1,3})\s*(?:working\s*)?days?\b/i);
  const weeksMatch = text.match(/\b(\d{1,2})\s*weeks?\b/i);
  if (daysMatch) {
    deadline_days = Number(daysMatch[1]);
  } else if (weeksMatch) {
    deadline_days = Number(weeksMatch[1]) * 5;
  } else {
    const dateMatch = text.match(/\b(\d{1,2}\s+(?:jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*(?:\s+\d{4})?)\b/i);
    if (dateMatch) {
      const parsed = new Date(dateMatch[1]);
      if (!Number.isNaN(parsed.getTime())) {
        deadline_days = countWorkingDaysBetween(new Date(), parsed);
      }
    }
  }

  // Occasion extraction
  let occasion = null;
  const occasions = [
    'New Year',
    'Diwali',
    'Pongal',
    'Christmas',
    'Onboarding',
    'Anniversary',
    'Client Appreciation',
    'Appreciation',
    'Conference',
    'Women\'s Day',
    'Earth Day',
  ];
  for (const occ of occasions) {
    if (new RegExp(`\\b${occ.replace("'", "\\'?")}\\b`, 'i').test(text)) {
      occasion = occ;
      break;
    }
  }

  // Categories
  const categoryKeywords = {
    Drinkware: /\b(drinkware|flask|bottle|mug|tumbler|cup|davara)\b/i,
    Desk: /\b(desk|stationery|journal|notebook|organizer|pen|planner|coaster|cable)\b/i,
    Food: /\b(food|tea|coffee|honey|millet|granola|cookies?|snack|edible)\b/i,
    Textile: /\b(textile|tote|bag|stole|sleeve|handloom|ikat|runner|cotton)\b/i,
    Decor: /\b(decor|planter|candle|urli|basket|bowl|comb|soap)\b/i,
  };
  const categories = Object.entries(categoryKeywords)
    .filter(([, regex]) => regex.test(text))
    .map(([cat]) => cat);

  // Branding method
  let branding_method = 'none';
  if (/\b(engrav(?:e|ed|ing)|laser)\b/i.test(text)) {
    branding_method = 'engraving';
  } else if (/\b(sleeve\s*print|sleeve|print(?:ed|ing)?|logo\s*print|custom\s*sleeve)\b/i.test(text)) {
    branding_method = 'sleeve_print';
  }

  // Destination state (check state names then major cities)
  let destination_state = null;
  for (const st of INDIAN_STATES) {
    if (new RegExp(`\\b${st}\\b`, 'i').test(text)) {
      destination_state = st;
      break;
    }
  }
  if (!destination_state) {
    for (const [city, st] of Object.entries(CITY_TO_STATE)) {
      if (new RegExp(`\\b${city}\\b`, 'i').test(text)) {
        destination_state = st;
        break;
      }
    }
  }

  // Recipient type
  const recipient_type = /\b(client|clients|customer|vip|partner|vendor|dealer)\b/i.test(text)
    ? 'client'
    : 'employee';

  // Client name if explicitly introduced ("for Acme Corp" / "client: ...")
  let client_name = null;
  const clientMatch = text.match(/\b(?:company|client|from)\s*[:\-]\s*([A-Z][A-Za-z0-9 &.,'-]{2,40})/);
  if (clientMatch) {
    client_name = clientMatch[1].trim();
  }

  return validateAndNormalizeParsed(
    {
      client_name,
      occasion,
      quantity,
      max_budget_rupees,
      budget_includes_gst,
      deadline_days,
      categories,
      branding_method,
      destination_state,
      recipient_type,
    },
    text
  );
}

function sanitizeAndParseGeminiJson(rawText) {
  if (typeof rawText !== 'string') {
    throw new Error('Gemini response text was not a string');
  }
  let cleaned = rawText
    .trim()
    .replace(/^```(?:json)?\s*/i, '')
    .replace(/\s*```$/i, '')
    .trim();

  const firstBrace = cleaned.indexOf('{');
  const lastBrace = cleaned.lastIndexOf('}');
  if (firstBrace === -1 || lastBrace === -1 || lastBrace < firstBrace) {
    throw new Error('No JSON object braces found in Gemini response');
  }

  cleaned = cleaned.slice(firstBrace, lastBrace + 1);
  const parsed = JSON.parse(cleaned);
  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
    throw new Error('Gemini JSON response was not a plain object');
  }
  return parsed;
}

async function callGeminiJson(prompt) {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey || !apiKey.trim()) {
    return null;
  }

  const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${encodeURIComponent(
    apiKey.trim()
  )}`;

  const maxAttempts = 2;
  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 15000);

    try {
      const response = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        signal: controller.signal,
        body: JSON.stringify({
          contents: [{ role: 'user', parts: [{ text: prompt }] }],
          generationConfig: {
            responseMimeType: 'application/json',
            temperature: 0.1,
          },
        }),
      });

      const bodyText = await response.text();
      if (!response.ok) {
        if ((response.status === 503 || response.status === 429) && attempt < maxAttempts) {
          await new Promise((r) => setTimeout(r, 600));
          continue;
        }
        throw new Error(`Gemini API HTTP ${response.status}`);
      }

      if (!bodyText || !bodyText.trim()) {
        throw new Error('Empty HTTP body from Gemini API');
      }

      const data = JSON.parse(bodyText);
      const rawText = data?.candidates?.[0]?.content?.parts?.[0]?.text;
      if (!rawText || !rawText.trim()) {
        throw new Error('Empty Gemini candidate text');
      }

      return sanitizeAndParseGeminiJson(rawText);
    } catch (err) {
      if (attempt >= maxAttempts) {
        throw err;
      }
      await new Promise((r) => setTimeout(r, 400));
    } finally {
      clearTimeout(timeout);
    }
  }
  return null;
}

async function parseBriefWithAI(brief) {
  const cleanBrief = String(brief || '').trim();
  if (!cleanBrief) {
    throw new Error('Brief text is required');
  }

  const todayIso = new Date().toISOString().slice(0, 10);
  const prompt = `You are a structured requirement extractor for Kottravai, a B2B corporate gifting platform in India.
Extract ONLY the buyer's explicit requirements from the brief below into valid JSON.
RULES:
- NEVER invent, estimate, or compute any prices, GST amounts, stock numbers, or totals.
- Leave any unmentioned field as null (do NOT guess missing numbers or states).
- Today's date is ${todayIso}. If a calendar deadline date is given, convert it to approximate working days (Mon-Sat) from today as an integer; otherwise extract explicit day counts as an integer.
- categories must only use values from: ["Drinkware", "Desk", "Food", "Textile", "Decor"]. Use [] if none specified.
- branding_method must be one of: "engraving", "sleeve_print", or "none" (default "none").
- recipient_type must be "employee" or "client" (default "employee").
- Return JSON with exact keys:
  client_name (string|null),
  occasion (string|null),
  quantity (integer|null),
  max_budget_rupees (number|null),
  budget_includes_gst (boolean),
  deadline_days (integer|null),
  categories (string[]),
  branding_method (string),
  destination_state (string|null),
  recipient_type (string),
  missing_fields (string[] from ["quantity","max_budget_rupees","destination_state"]),
  clarifying_question (string|null)

Buyer brief:
"""${cleanBrief}"""`;

  try {
    const geminiJson = await callGeminiJson(prompt);
    if (geminiJson) {
      const normalized = validateAndNormalizeParsed(geminiJson, cleanBrief);
      return {
        ...normalized,
        parser_source: 'gemini',
      };
    }
  } catch (err) {
    console.warn('Gemini brief parse failed, using deterministic fallback:', err.message);
  }

  return {
    ...fallbackParseBrief(cleanBrief),
    parser_source: 'fallback',
  };
}

function fallbackParseSwapInstruction(instruction) {
  const text = String(instruction || '').trim();
  const priceMatch = text.match(/(?:under|below|less\s*than|max|within|₹|\brs\.?)\s*₹?\s*(\d[\d,]*)/i);
  const max_price_rupees = priceMatch ? Number(priceMatch[1].replace(/,/g, '')) : null;

  const targetMatch = text.match(
    /\b(?:swap|replace|change|remove)\s+(?:the\s+)?([a-z0-9 &/-]{2,35}?)(?:\s+(?:for|with|to)\b|$)/i
  );
  const target_hint = targetMatch ? targetMatch[1].trim() : null;

  const replacementMatch = text.match(/\b(?:for|with|to)\s+(?:a|an|something)?\s*([a-z0-9 ₹,.-]{2,40})/i);
  const replacement_hint = replacementMatch ? replacementMatch[1].trim() : null;

  const prefer_lower_gst = /\b(5%|lower\s*gst|gst|tax|cheaper\s*tax)\b/i.test(text);

  let preferred_category = null;
  for (const cat of VALID_CATEGORIES) {
    if (new RegExp(`\\b${cat}\\b`, 'i').test(text)) {
      preferred_category = cat;
      break;
    }
  }

  return {
    action: /\bremove\b/i.test(text) && !/\b(for|with)\b/i.test(text) ? 'remove' : 'replace',
    target_hint,
    replacement_hint,
    max_price_rupees: Number.isFinite(max_price_rupees) ? max_price_rupees : null,
    preferred_category,
    prefer_lower_gst,
  };
}

async function parseSwapInstructionWithAI(instruction, currentItems) {
  const clean = String(instruction || '').trim();
  if (!clean) {
    throw new Error('Instruction is required');
  }

  const itemSummary = currentItems
    .map((i) => `${i.name} (${i.category}, ₹${i.price_paise / 100}, GST ${i.gst_rate}%)`)
    .join('; ');

  const prompt = `Extract a hamper item edit intent as JSON.
Current hamper items: ${itemSummary}
User edit request: "${clean}"
Return JSON with keys:
- action: "replace" | "add" | "remove"
- target_hint: string|null (name/keyword of the existing item to replace or remove)
- replacement_hint: string|null (keyword for the new desired product)
- max_price_rupees: number|null (budget cap for the new item in rupees)
- preferred_category: "Drinkware"|"Desk"|"Food"|"Textile"|"Decor"|null
- prefer_lower_gst: boolean`;

  try {
    const geminiJson = await callGeminiJson(prompt);
    if (geminiJson && typeof geminiJson === 'object') {
      const cat = VALID_CATEGORIES.find(
        (c) => c.toLowerCase() === String(geminiJson.preferred_category || '').toLowerCase()
      );
      return {
        action: ['replace', 'add', 'remove'].includes(geminiJson.action)
          ? geminiJson.action
          : 'replace',
        target_hint: typeof geminiJson.target_hint === 'string' ? geminiJson.target_hint : null,
        replacement_hint:
          typeof geminiJson.replacement_hint === 'string' ? geminiJson.replacement_hint : null,
        max_price_rupees:
          geminiJson.max_price_rupees != null && Number(geminiJson.max_price_rupees) > 0
            ? Number(geminiJson.max_price_rupees)
            : null,
        preferred_category: cat || null,
        prefer_lower_gst: Boolean(geminiJson.prefer_lower_gst),
        parser_source: 'gemini',
      };
    }
  } catch (err) {
    console.warn('Gemini NL edit parse failed, using fallback:', err.message);
  }

  return {
    ...fallbackParseSwapInstruction(clean),
    parser_source: 'fallback',
  };
}

module.exports = {
  VALID_CATEGORIES,
  VALID_BRANDING,
  INDIAN_STATES,
  parseBriefWithAI,
  fallbackParseBrief,
  validateAndNormalizeParsed,
  parseSwapInstructionWithAI,
  sanitizeAndParseGeminiJson,
};
