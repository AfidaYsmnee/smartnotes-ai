import fs from 'fs';
import path from 'path';
import assert from 'assert';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const BASE = process.env.API_URL || 'http://localhost:3001/api';

async function req(urlPath, { method = 'GET', token = '', body = null, isForm = false } = {}) {
  const headers = {};
  if (token) headers.Authorization = `Bearer ${token}`;
  if (body && !isForm) headers['Content-Type'] = 'application/json';
  const res = await fetch(`${BASE}${urlPath}`, {
    method,
    headers,
    body: isForm ? body : body ? JSON.stringify(body) : undefined,
  });
  return res;
}

async function run() {
  console.log('🧪 Running SmartNotes AI End-to-End Tests against', BASE);

  // 1. Health check
  const hRes = await req('/health');
  assert.strictEqual(hRes.status, 200, 'Health endpoint should return 200');
  const health = await hRes.json();
  console.log('✅ Health check OK:', health.ai, '| storage:', health.storage);

  // 2. Demo login
  const loginRes = await req('/auth/demo-login', { method: 'POST' });
  assert.strictEqual(loginRes.status, 200, 'Demo login should succeed');
  const { token, user } = await loginRes.json();
  assert.ok(token && user.email, 'Token and user should be returned');
  console.log('✅ Demo login OK:', user.email);

  // 3. Upload real PPTX file
  const samplePath = path.resolve(__dirname, '../samples/Pengantar_Machine_Learning.pptx');
  const fileBuf = fs.readFileSync(samplePath);
  const form = new FormData();
  form.append(
    'file',
    new Blob([fileBuf], {
      type: 'application/vnd.openxmlformats-officedocument.presentationml.presentation',
    }),
    'Pengantar_Machine_Learning.pptx'
  );
  form.append('title', 'Pengantar Machine Learning (E2E)');

  const upRes = await req('/materials/upload', { method: 'POST', token, body: form, isForm: true });
  assert.strictEqual(upRes.status, 201, 'PPTX upload should return 201');
  const { material } = await upRes.json();
  assert.strictEqual(material.slide_count, 7, 'Should extract all 7 slides');
  assert.ok(material.slides[3].tables.length === 1, 'Slide 4 table should be extracted');
  assert.ok(material.slides[4].formulas.length >= 1, 'Slide 5 formulas should be detected');
  assert.ok(material.slides[0].speakerNotes.length > 0, 'Speaker notes should be extracted');
  console.log('✅ PPTX upload & XML extraction OK (7 slides, table, formulas, speaker notes)');

  // 4. Security check: second user cannot access first user's material
  const email2 = `e2e-${Date.now()}@test.local`;
  const reg2Res = await req('/auth/register', {
    method: 'POST',
    body: { email: email2, password: 'password123', full_name: 'Tester Isolasi' },
  });
  assert.strictEqual(reg2Res.status, 201, 'User 2 register should succeed');
  const { token: token2 } = await reg2Res.json();
  const forbidRes = await req(`/materials/${material.id}`, { token: token2 });
  assert.strictEqual(forbidRes.status, 404, 'User 2 must not access User 1 material');
  console.log('✅ User data isolation check OK');

  // 5. Generate Smart Notes (quick, structured, detailed)
  const noteRes = await req('/notes/generate', {
    method: 'POST',
    token,
    body: { materialId: material.id, style: 'structured' },
  });
  assert.strictEqual(noteRes.status, 201, 'Structured note generation should return 201');
  const { note } = await noteRes.json();
  assert.ok(note.content_markdown.includes('Overfitting'), 'Note should contain actual PPT content');
  assert.strictEqual(note.is_simulated, true, 'Demo mode must clearly flag is_simulated=true');
  console.log(`✅ Smart Notes (structured) OK (${note.word_count} words, is_simulated=${note.is_simulated})`);

  const quickRes = await req('/notes/generate', {
    method: 'POST',
    token,
    body: { materialId: material.id, style: 'quick' },
  });
  assert.strictEqual(quickRes.status, 201);
  const { note: quickNote } = await quickRes.json();
  console.log(`✅ Smart Notes (quick) OK (${quickNote.word_count} words)`);

  // Edit & save note
  const editRes = await req(`/notes/${note.id}`, {
    method: 'PUT',
    token,
    body: { content_markdown: `${note.content_markdown}\n\n## Catatan Tambahan Mahasiswa\nSiap untuk UTS.` },
  });
  assert.strictEqual(editRes.status, 200);
  const { note: editedNote } = await editRes.json();
  assert.ok(editedNote.content_markdown.includes('Siap untuk UTS'));
  console.log('✅ Smart Notes edit & save OK');

  // 6. Export DOCX & PDF
  const docxRes = await req(`/notes/${note.id}/export/docx`, { token });
  assert.strictEqual(docxRes.status, 200);
  const docxBytes = new Uint8Array(await docxRes.arrayBuffer());
  assert.ok(docxBytes[0] === 0x50 && docxBytes[1] === 0x4b, 'DOCX must be a valid ZIP (PK)');
  console.log(`✅ Export DOCX OK (${docxBytes.byteLength} bytes)`);

  const pdfRes = await req(`/notes/${note.id}/export/pdf`, { token });
  assert.strictEqual(pdfRes.status, 200);
  const pdfHead = new TextDecoder().decode(new Uint8Array(await pdfRes.arrayBuffer()).slice(0, 5));
  assert.strictEqual(pdfHead, '%PDF-', 'PDF must start with %PDF-');
  console.log('✅ Export PDF OK');

  // 7. Generate Material Enrichment & Add to Notes
  const enrRes = await req('/enrichments/generate', {
    method: 'POST',
    token,
    body: { materialId: material.id },
  });
  assert.strictEqual(enrRes.status, 201);
  const { enrichment } = await enrRes.json();
  assert.ok(enrichment.items.length >= 1, 'Should produce enrichment items');
  assert.ok(enrichment.evaluation.completenessScore > 0, 'Should compute completeness score');
  console.log(`✅ Material Enrichment OK (score ${enrichment.evaluation.completenessScore}%, ${enrichment.items.length} items)`);

  const firstItem = enrichment.items[0];
  const addRes = await req(`/enrichments/${enrichment.id}/items/${firstItem.id}/add-to-notes`, {
    method: 'POST',
    token,
    body: { noteId: note.id },
  });
  assert.strictEqual(addRes.status, 200);
  const addJson = await addRes.json();
  assert.ok(addJson.note.content_markdown.includes('[AI ENRICHMENT'), 'Added enrichment must stay clearly tagged');
  console.log('✅ Add Enrichment to Notes OK (clearly tagged)');

  // 8. Generate Mind Maps (Original PPT & Complete Notes)
  const mm1Res = await req('/mindmaps/generate', {
    method: 'POST',
    token,
    body: { materialId: material.id, sourceMode: 'original' },
  });
  assert.strictEqual(mm1Res.status, 201);
  const { mindMap: mm1 } = await mm1Res.json();
  assert.strictEqual(mm1.tree_data.children.length, 7, 'Mind map should cover 7 slide branches');
  console.log('✅ Mind Map (Original PPT) OK');

  const mm2Res = await req('/mindmaps/generate', {
    method: 'POST',
    token,
    body: { materialId: material.id, sourceMode: 'complete' },
  });
  assert.strictEqual(mm2Res.status, 201);
  const { mindMap: mm2 } = await mm2Res.json();
  const hasEnrChild = mm2.tree_data.children.some((b) =>
    (b.children || []).some((c) => c.source === 'enrichment')
  );
  assert.ok(hasEnrChild, 'Complete Notes mind map should include enrichment nodes');
  console.log('✅ Mind Map (Complete Notes) OK');

  // 9. Dashboard stats check
  const dashRes = await req('/dashboard', { token });
  assert.strictEqual(dashRes.status, 200);
  const dash = await dashRes.json();
  assert.ok(dash.stats.totalMaterials >= 1 && dash.stats.totalNotes >= 2 && dash.stats.totalMindMaps >= 2);
  console.log('✅ Dashboard stats OK:', dash.stats);

  // 10. Clean up E2E material (cascades to notes, enrichments, mindmaps)
  const delRes = await req(`/materials/${material.id}`, { method: 'DELETE', token });
  assert.strictEqual(delRes.status, 200);
  console.log('✅ Cascading delete OK');

  console.log('\n🎉 ALL END-TO-END TESTS PASSED SUCCESSFULLY!');
}

run().catch((err) => {
  console.error('❌ E2E Test failed:', err);
  process.exit(1);
});
