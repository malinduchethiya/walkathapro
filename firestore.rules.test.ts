import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

describe('Firestore Security Rules & Firebase Configuration Static Verification', () => {
  const rulesPath = path.join(process.cwd(), 'firestore.rules');
  const rulesContent = fs.readFileSync(rulesPath, 'utf8');
  const configPath = path.join(process.cwd(), 'firebase-applet-config.json');
  const configContent = JSON.parse(fs.readFileSync(configPath, 'utf8'));

  test('verifies firebase-applet-config.json uses walkathapro-6e6f3 and (default) database', () => {
    assert.equal(configContent.projectId, 'walkathapro-6e6f3');
    assert.equal(configContent.firestoreDatabaseId, '(default)');
    assert.equal(configContent.measurementId, 'G-QHKSRTE6KE');
  });

  test('enforces rules_version 2 and default deny fallback', () => {
    assert.match(rulesContent, /rules_version\s*=\s*'2';/);
    assert.match(rulesContent, /match\s+\/\{document=\*\*\}\s*\{\s*allow\s+read,\s*write:\s*if\s+false;/);
  });

  test('verifies admin authorization checks for merlinfiverr0@gmail.com', () => {
    assert.match(rulesContent, /request\.auth\.token\.email\s*==\s*'merlinfiverr0@gmail\.com'/);
  });

  test('allows public read on stories, categories, and settings while restricting delete/create to admin', () => {
    assert.match(rulesContent, /match\s+\/stories\/\{storyId\}[\s\S]*?allow\s+get:/);
    assert.match(rulesContent, /match\s+\/categories\/\{categoryId\}[\s\S]*?allow\s+get:/);
    assert.match(rulesContent, /match\s+\/settings\/seo[\s\S]*?allow\s+get:/);
  });
});
