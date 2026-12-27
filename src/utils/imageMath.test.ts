import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildOutputFilename,
  computeResizeDimensions,
  estimateBase64Bytes,
  extensionForMimeType,
  formatDuration,
  formatFileSize,
  getCompressionQuality,
  getTargetMaxDimension,
  validateImageFileMeta,
} from './imageMath';

test('computeResizeDimensions keeps small images unchanged', () => {
  assert.deepEqual(computeResizeDimensions(800, 600, 1440), { width: 800, height: 600 });
});

test('computeResizeDimensions scales landscape image to max dimension preserving aspect ratio', () => {
  assert.deepEqual(computeResizeDimensions(4000, 2000, 2000), { width: 2000, height: 1000 });
});

test('computeResizeDimensions scales portrait image to max dimension preserving aspect ratio', () => {
  assert.deepEqual(computeResizeDimensions(1500, 3000, 1500), { width: 750, height: 1500 });
});

test('quality tiers map to distinct compression targets', () => {
  assert.equal(getTargetMaxDimension('normal'), 1440);
  assert.equal(getTargetMaxDimension('hd'), 2048);
  assert.ok(getCompressionQuality('hd') > getCompressionQuality('normal'));
});

test('formatFileSize formats bytes, KB, and MB cleanly', () => {
  assert.equal(formatFileSize(512), '512 B');
  assert.equal(formatFileSize(2048), '2.0 KB');
  assert.equal(formatFileSize(245 * 1024), '245 KB');
  assert.equal(formatFileSize(2.5 * 1024 * 1024), '2.50 MB');
});

test('formatDuration formats milliseconds in seconds with one decimal', () => {
  assert.equal(formatDuration(0), '0.0s');
  assert.equal(formatDuration(4320), '4.3s');
});

test('validateImageFileMeta accepts JPG/PNG/WebP within limit and rejects invalid types', () => {
  assert.equal(validateImageFileMeta({ type: 'image/jpeg', size: 1024 }).ok, true);
  assert.equal(validateImageFileMeta({ type: 'image/png', size: 2048 }).ok, true);
  assert.equal(validateImageFileMeta({ type: 'image/webp', size: 2048 }).ok, true);
  assert.equal(validateImageFileMeta({ type: 'image/svg+xml', size: 1024 }).ok, false);
  assert.equal(validateImageFileMeta({ type: 'application/pdf', size: 1024 }).ok, false);
  assert.equal(validateImageFileMeta({ type: 'image/jpeg', size: 0 }).ok, false);
  assert.equal(validateImageFileMeta({ type: 'image/jpeg', size: 30 * 1024 * 1024 }).ok, false);
});

test('buildOutputFilename produces deterministic clean filenames', () => {
  const fixedTs = Date.UTC(2026, 11, 26, 10, 20, 30);
  const name = buildOutputFilename('background', 'hd', 'image/jpeg', fixedTs);
  assert.match(name, /^service-assistant-background-hd-\d{8}-\d{6}\.jpg$/);
  assert.equal(extensionForMimeType('image/webp'), 'webp');
  assert.equal(extensionForMimeType('image/png'), 'png');
});

test('estimateBase64Bytes computes accurate byte length', () => {
  const sample = Buffer.from('hello world!!').toString('base64');
  assert.equal(estimateBase64Bytes(sample), 13);
  assert.equal(estimateBase64Bytes(`data:image/png;base64,${sample}`), 13);
});
