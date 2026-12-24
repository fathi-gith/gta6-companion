import { appendFileSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  applyRadarFindings,
  buildPrMarkdown,
  buildRadarPrompt,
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

async function run() {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    console.error('Missing GEMINI_API_KEY environment variable.');
    process.exit(1);
  }

  const model = (process.env.GEMINI_MODEL || 'gemini-3.5-flash-lite').trim();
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

  const prompt = buildRadarPrompt(db, targetChapters, todayIso);
  const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent?key=${encodeURIComponent(apiKey)}`;

  console.log(`Running GTA 6 Radar with model=${model}, scope=${scope}, chapters=${targetChapters.map((c) => c.id).join(',')}`);

  const response = await fetch(endpoint, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      contents: [{ parts: [{ text: prompt }] }],
      tools: [{ google_search: {} }],
      generationConfig: {
        temperature: 0.2
      }
    })
  });

  if (!response.ok) {
    const errBody = await response.text();
    console.error(`Gemini API error (${response.status}):`, errBody.slice(0, 800));
    process.exit(1);
  }

  const payload = await response.json();
  const candidate = payload?.candidates?.[0];
  const text = (candidate?.content?.parts || []).map((p) => p.text || '').join('\n');
  const groundingChunks = candidate?.groundingMetadata?.groundingChunks || [];
  const groundingUrls = groundingChunks.map((c) => c?.web?.uri).filter(Boolean);

  const findings = extractJsonFromModelText(text);
  const result = applyRadarFindings(db, enPack, findings, todayIso);

  console.log(
    `Radar completed: changed=${result.changed}, added=${result.addedItems.length}, rejected=${result.rejectedItems.length}`
  );

  if (!result.changed) {
    setGithubOutput('changed', 'false');
    return;
  }

  writeFileSync(dbPath, `${JSON.stringify(result.db, null, 2)}\n`, 'utf8');
  writeFileSync(enPath, `${JSON.stringify(result.enPack, null, 2)}\n`, 'utf8');

  const prMarkdown = buildPrMarkdown(result, findings, groundingUrls, model);
  writeFileSync(prBodyPath, `${prMarkdown}\n`, 'utf8');

  setGithubOutput('changed', 'true');
  setGithubOutput('next_version', String(result.nextVersion));
  setGithubOutput('added_count', String(result.addedItems.length));
}

run().catch((err) => {
  console.error('Radar failed:', err);
  process.exit(1);
});
