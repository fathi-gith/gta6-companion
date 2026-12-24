import { appendFileSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  applyRadarFindings,
  buildPrMarkdown,
  buildRadarPrompt,
  buildTavilyQueries,
  extractJsonFromModelText,
  selectTargetChapters
} from './radar-core.mjs';

const __dirname = dirname(fileURLToPath(import.meta.url));
const rootDir = resolve(__dirname, '..');
const dbPath = resolve(rootDir, 'data/chapters.json');
const enPath = resolve(rootDir, 'data/chapters-en.json');
const prBodyPath = resolve(rootDir, 'radar-pr-body.md');

function setGithubOutput(key, value) {
  const outFile = process.env.GITHUB_OUTPUT;
  if (outFile) {
    appendFileSync(outFile, `${key}=${value}\n`);
  }
}

async function fetchTavilyEvidence(tavilyApiKey, queries) {
  const seenUrls = new Set();
  const evidence = [];

  for (const query of queries) {
    console.log(`Tavily search: ${query}`);
    const res = await fetch('https://api.tavily.com/search', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        api_key: tavilyApiKey,
        query,
        search_depth: 'basic',
        max_results: 6,
        include_answer: false
      })
    });

    if (!res.ok) {
      const errText = await res.text();
      console.error(`Tavily API error (${res.status}):`, errText.slice(0, 500));
      process.exit(1);
    }

    const data = await res.json();
    for (const item of data.results || []) {
      if (!item?.url || seenUrls.has(item.url)) continue;
      seenUrls.add(item.url);
      evidence.push({
        title: String(item.title || '').slice(0, 160),
        url: item.url,
        snippet: String(item.content || '').slice(0, 700)
      });
    }
  }

  return evidence.slice(0, 18);
}

async function callGeminiWithFallback({ apiKey, preferredModel, prompt, useGoogleSearchTool }) {
  const candidates = Array.from(
    new Set([
      preferredModel,
      'gemini-2.5-flash',
      'gemini-2.5-flash-lite',
      'gemini-3.5-flash-lite',
      'gemini-2.0-flash'
    ].filter(Boolean))
  );

  let lastError = '';
  for (const model of candidates) {
    const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent?key=${encodeURIComponent(apiKey)}`;
    const body = {
      contents: [{ parts: [{ text: prompt }] }],
      generationConfig: {
        temperature: 0.2
      }
    };
    if (useGoogleSearchTool) {
      body.tools = [{ google_search: {} }];
    } else {
      body.generationConfig.responseMimeType = 'application/json';
    }

    console.log(`Calling Gemini model=${model} (google_search=${useGoogleSearchTool})`);
    const response = await fetch(endpoint, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body)
    });

    if (response.ok) {
      const payload = await response.json();
      return { model, payload };
    }

    const errText = await response.text();
    lastError = `model=${model} status=${response.status}: ${errText.slice(0, 400)}`;
    console.warn(`Gemini attempt failed (${lastError})`);

    // Retry next fallback model on quota (429), not found (404), or unavailable (503)
    if (![404, 429, 503].includes(response.status)) {
      break;
    }
  }

  throw new Error(`All Gemini model attempts failed. Last error: ${lastError}`);
}

async function run() {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    console.error('Missing GEMINI_API_KEY environment variable.');
    process.exit(1);
  }

  const tavilyApiKey = (process.env.TAVILY_API_KEY || '').trim();
  const preferredModel = (process.env.GEMINI_MODEL || 'gemini-2.5-flash').trim();
  const scope = (process.env.RADAR_SCOPE || 'unlocked_only').trim();
  const todayIso = new Date().toISOString().slice(0, 10);

  const db = JSON.parse(readFileSync(dbPath, 'utf8'));
  const enPack = JSON.parse(readFileSync(enPath, 'utf8'));
  const targetChapters = selectTargetChapters(db, scope);

  if (targetChapters.length === 0) {
    console.log('No eligible chapters to scan.');
    setGithubOutput('changed', 'false');
    return;
  }

  let searchEvidence = [];
  let searchProvider = 'Gemini Google Search Grounding';
  let useGoogleSearchTool = true;

  if (tavilyApiKey) {
    searchProvider = 'Tavily Search + Gemini';
    useGoogleSearchTool = false;
    const queries = buildTavilyQueries(db, targetChapters);
    searchEvidence = await fetchTavilyEvidence(tavilyApiKey, queries);
    console.log(`Collected ${searchEvidence.length} unique Tavily search results.`);
  }

  const prompt = buildRadarPrompt(db, targetChapters, todayIso, searchEvidence);
  const { model: usedModel, payload } = await callGeminiWithFallback({
    apiKey,
    preferredModel,
    prompt,
    useGoogleSearchTool
  });

  const candidate = payload?.candidates?.[0];
  const text = (candidate?.content?.parts || []).map((p) => p.text || '').join('\n');
  const groundingChunks = candidate?.groundingMetadata?.groundingChunks || [];
  const sourceUrls = [
    ...searchEvidence.map((e) => e.url),
    ...groundingChunks.map((c) => c?.web?.uri).filter(Boolean)
  ];

  const findings = extractJsonFromModelText(text);
  const result = applyRadarFindings(db, enPack, findings, todayIso);

  console.log(
    `Radar completed (${usedModel}): changed=${result.changed}, added=${result.addedItems.length}, rejected=${result.rejectedItems.length}`
  );

  if (!result.changed) {
    setGithubOutput('changed', 'false');
    return;
  }

  writeFileSync(dbPath, `${JSON.stringify(result.db, null, 2)}\n`, 'utf8');
  writeFileSync(enPath, `${JSON.stringify(result.enPack, null, 2)}\n`, 'utf8');

  const prMarkdown = buildPrMarkdown(result, findings, sourceUrls, usedModel, searchProvider);
  writeFileSync(prBodyPath, `${prMarkdown}\n`, 'utf8');

  setGithubOutput('changed', 'true');
  setGithubOutput('next_version', String(result.nextVersion));
  setGithubOutput('added_count', String(result.addedItems.length));
}

run().catch((err) => {
  console.error('Radar failed:', err.message || err);
  process.exit(1);
});
