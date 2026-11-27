import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

const rulesPath = path.resolve(process.cwd(), 'firestore.rules');
const blueprintPath = path.resolve(process.cwd(), 'firebase-blueprint.json');

test('firestore.rules enforces default deny and rules_version 2', () => {
  const rules = fs.readFileSync(rulesPath, 'utf8');
  assert.match(rules, /rules_version\s*=\s*'2';/);
  assert.match(rules, /match\s+\/\{document=\*\*\}\s*\{\s*allow read, write: if false;\s*\}/);
});

test('firestore.rules covers every collection declared in firebase-blueprint.json', () => {
  const rules = fs.readFileSync(rulesPath, 'utf8');
  const blueprint = JSON.parse(fs.readFileSync(blueprintPath, 'utf8'));
  const paths = Object.keys(blueprint.firestore);

  for (const collectionPath of paths) {
    assert.ok(
      rules.includes(`match ${collectionPath}`),
      `Missing match block in firestore.rules for ${collectionPath}`
    );
  }
});

test('firestore.rules blocks email spoofing by requiring email_verified == true', () => {
  const rules = fs.readFileSync(rulesPath, 'utf8');
  assert.match(rules, /request\.auth\.token\.email\s*==\s*'merlinfiverr0@gmail\.com'/);
  assert.match(rules, /request\.auth\.token\.email_verified\s*==\s*true/);
});

test('firestore.rules enforces strict schema keys, size bounds, and immutable createdAt', () => {
  const rules = fs.readFileSync(rulesPath, 'utf8');
  assert.match(rules, /function isValidStory\(data\)/);
  assert.match(rules, /function isValidCategory\(data\)/);
  assert.match(rules, /function isValidSeoSettings\(data\)/);
  assert.match(rules, /function isValidSiteMetadata\(data\)/);
  assert.match(rules, /incoming\(\)\.createdAt\s*==\s*existing\(\)\.createdAt/);
  assert.match(rules, /incoming\(\)\.updatedAt\s*==\s*request\.time/);
  assert.match(rules, /affectedKeys\(\)\.hasOnly\(/);
});

test('firestore.rules blocks admin enumeration and draft scraping', () => {
  const rules = fs.readFileSync(rulesPath, 'utf8');
  assert.match(rules, /match \/admins\/\{adminId\}[\s\S]*allow list: if false;/);
  assert.match(
    rules,
    /match \/stories\/\{storyId\}[\s\S]*allow list: if resource\.data\.publishedAt > 0 \|\| resource\.data\.publishedCategoryId != '' \|\| isAdmin\(\);/
  );
});
