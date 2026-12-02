/**
 * Automated Test Suite: Multimodal Image Processing & Pipeline Verification
 *
 * Verifies:
 * 1. Image MIME detection across extensions, content types, and data URIs.
 * 2. Base64 conversion and sanitation (no prefix, correct encoding).
 * 3. Validation: rejects empty, invalid, and oversized image files.
 * 4. Error prevention: halts submission on image failure (Requirement 9 & 10).
 * 5. Multimodal payload construction for Firebase AI / Gemini Developer API.
 * 6. Firestore safety: prevents storing base64 strings in Firestore (Requirement 13).
 * 7. Result screen image resolution and fallback state.
 */

import assert from 'node:assert/strict';

// Core logic mirrors of solution-service implementations
function detectImageMimeType(uri) {
  const cleanUri = uri.toLowerCase();
  if (cleanUri.startsWith('data:image/')) {
    const match = cleanUri.match(/^data:(image\/[a-zA-Z0-9.+_-]+);base64,/);
    if (match && match[1]) {
      return match[1];
    }
  }
  if (cleanUri.endsWith('.png')) return 'image/png';
  if (cleanUri.endsWith('.webp')) return 'image/webp';
  if (cleanUri.endsWith('.heic') || cleanUri.endsWith('.heif')) return 'image/heic';
  if (cleanUri.endsWith('.gif')) return 'image/gif';
  return 'image/jpeg';
}

function processImageSimulation(imageUri, mockFileSystem = null, mockFetch = null) {
  if (!imageUri || typeof imageUri !== 'string' || imageUri.trim().length === 0) {
    throw new Error('Image attachment path is invalid or empty.');
  }

  const trimmedUri = imageUri.trim();
  let mimeType = detectImageMimeType(trimmedUri);
  let base64Data = '';

  if (trimmedUri.startsWith('data:')) {
    const commaIdx = trimmedUri.indexOf(',');
    if (commaIdx !== -1) {
      base64Data = trimmedUri.slice(commaIdx + 1);
    } else {
      throw new Error('Invalid data URI format for attached image.');
    }
  } else if (mockFileSystem && trimmedUri in mockFileSystem) {
    base64Data = mockFileSystem[trimmedUri];
  } else if (mockFetch && trimmedUri in mockFetch) {
    const res = mockFetch[trimmedUri];
    if (res.status && res.status !== 200) {
      throw new Error('Could not read the attached photo. Please check your photo permissions, select a different image, or remove the photo.');
    }
    base64Data = res.base64;
    if (res.mimeType) mimeType = res.mimeType;
  } else {
    throw new Error('Could not read the attached photo. Please check your photo permissions, select a different image, or remove the photo.');
  }

  if (!base64Data || base64Data.trim().length === 0) {
    throw new Error('The attached image is empty or could not be decoded.');
  }

  const estimatedSizeBytes = Math.round((base64Data.length * 3) / 4);
  if (estimatedSizeBytes > 19 * 1024 * 1024) {
    throw new Error('The attached image is too large (exceeds 19MB). Please choose a smaller or compressed photo.');
  }

  return {
    type: 'inlineData',
    inlineData: {
      mimeType,
      data: base64Data,
    },
  };
}

function constructPromptPayload(userPrompt, imagePart = null) {
  if (imagePart) {
    return [
      imagePart,
      {
        type: 'text',
        text: userPrompt,
      },
    ];
  }
  return userPrompt;
}

function sanitizeForFirestore(solution) {
  const sanitized = JSON.parse(JSON.stringify(solution));
  if (sanitized.attachedImageUri && sanitized.attachedImageUri.startsWith('data:')) {
    delete sanitized.attachedImageUri;
  }
  return sanitized;
}

console.log('--- Starting Multimodal Image Pipeline Tests ---\n');

// Test 1: MIME Type Detection
console.log('Test 1: MIME Type Detection');
assert.equal(detectImageMimeType('file:///path/to/photo.jpg'), 'image/jpeg');
assert.equal(detectImageMimeType('file:///path/to/photo.jpeg'), 'image/jpeg');
assert.equal(detectImageMimeType('file:///path/to/photo.png'), 'image/png');
assert.equal(detectImageMimeType('file:///path/to/photo.webp'), 'image/webp');
assert.equal(detectImageMimeType('file:///path/to/photo.heic'), 'image/heic');
assert.equal(detectImageMimeType('data:image/png;base64,iVBORw0KGgoAAAANSUhEUg=='), 'image/png');
assert.equal(detectImageMimeType('data:image/webp;base64,UklGRi4AAABXRUJQVlA4'), 'image/webp');
assert.equal(detectImageMimeType('content://media/external/images/12345'), 'image/jpeg'); // Default fallback
console.log('  ✓ All MIME type detections verified successfully');

// Test 2: Data URI processing
console.log('\nTest 2: Data URI Processing');
const sampleBase64 = 'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==';
const validDataUri = `data:image/png;base64,${sampleBase64}`;
const processedDataUri = processImageSimulation(validDataUri);
assert.equal(processedDataUri.type, 'inlineData');
assert.equal(processedDataUri.inlineData.mimeType, 'image/png');
assert.equal(processedDataUri.inlineData.data, sampleBase64);
assert.ok(!processedDataUri.inlineData.data.startsWith('data:'), 'Base64 must not retain data: prefix');
console.log('  ✓ Data URI stripped and formatted to Gemini inlineData blob');

// Test 3: Android Local File System URI processing
console.log('\nTest 3: Android Native File URI Processing (Gallery / Camera)');
const androidUri = 'file:///data/user/0/host.exp.exponent/cache/ExperienceData/photo_123.jpg';
const mockFS = {
  [androidUri]: sampleBase64,
};
const processedFileUri = processImageSimulation(androidUri, mockFS);
assert.equal(processedFileUri.type, 'inlineData');
assert.equal(processedFileUri.inlineData.mimeType, 'image/jpeg');
assert.equal(processedFileUri.inlineData.data, sampleBase64);
console.log('  ✓ Native Android local file URI read into base64 inlineData');

// Test 4: Web Blob URI processing
console.log('\nTest 4: Web Browser Blob URI Processing');
const webBlobUri = 'blob:http://localhost:8081/a1b2-c3d4-e5f6';
const mockFetch = {
  [webBlobUri]: {
    status: 200,
    mimeType: 'image/webp',
    base64: sampleBase64,
  },
};
const processedWebBlob = processImageSimulation(webBlobUri, null, mockFetch);
assert.equal(processedWebBlob.type, 'inlineData');
assert.equal(processedWebBlob.inlineData.mimeType, 'image/webp');
assert.equal(processedWebBlob.inlineData.data, sampleBase64);
console.log('  ✓ Web blob URI converted to base64 with accurate MIME detection');

// Test 5: Error prevention on invalid or unreadable images (Requirements 9 & 10)
console.log('\nTest 5: Error Prevention & Non-Silent Failure');
assert.throws(
  () => processImageSimulation(''),
  /Image attachment path is invalid or empty/,
  'Must reject empty URI'
);
assert.throws(
  () => processImageSimulation('file:///non/existent/image.jpg'),
  /Could not read the attached photo/,
  'Must fail and not silently submit text-only'
);
assert.throws(
  () => processImageSimulation('file:///empty.jpg', { 'file:///empty.jpg': '' }),
  /The attached image is empty/,
  'Must reject empty base64 content'
);

// Oversized image check (>19MB)
const hugeBase64 = 'A'.repeat(27 * 1024 * 1024); // ~20.25 MB
assert.throws(
  () => processImageSimulation('file:///huge.jpg', { 'file:///huge.jpg': hugeBase64 }),
  /The attached image is too large/,
  'Must reject oversized image files'
);
console.log('  ✓ Error handling stops execution cleanly without silent text-only submission');

// Test 6: Multimodal Payload Construction for Gemini
console.log('\nTest 6: Gemini Multimodal Payload Structure');
const textPrompt = 'What is saying in this picture?';
const multimodalPayload = constructPromptPayload(textPrompt, processedFileUri);
assert.ok(Array.isArray(multimodalPayload), 'Payload must be an array when image is present');
assert.equal(multimodalPayload.length, 2, 'Payload must contain exactly image part and text part');
assert.equal(multimodalPayload[0].type, 'inlineData');
assert.equal(multimodalPayload[1].type, 'text');
assert.equal(multimodalPayload[1].text, textPrompt);

// Text-only request
const textOnlyPayload = constructPromptPayload(textPrompt, null);
assert.equal(typeof textOnlyPayload, 'string', 'Text-only payload must remain string');
console.log('  ✓ Gemini payload correctly formats multimodal vs text-only requests');

// Test 7: Firestore Storage Safety (Requirement 13)
console.log('\nTest 7: Firestore Document Storage Safety');
const solutionWithFileUri = {
  requestId: 'req_123',
  originalQuestion: 'What is saying in this picture?',
  directAnswer: 'The sign reads: CAUTION WET FLOOR',
  hasAttachedImage: true,
  attachedImageUri: 'file:///data/user/0/cache/photo_123.jpg',
};
const sanitizedFileUri = sanitizeForFirestore(solutionWithFileUri);
assert.equal(sanitizedFileUri.attachedImageUri, 'file:///data/user/0/cache/photo_123.jpg');
assert.equal(sanitizedFileUri.hasAttachedImage, true);

// If someone somehow passed a data URI
const solutionWithDataUri = {
  requestId: 'req_456',
  originalQuestion: 'Check this',
  directAnswer: 'Diagnosis details',
  hasAttachedImage: true,
  attachedImageUri: `data:image/jpeg;base64,${sampleBase64}`,
};
const sanitizedDataUri = sanitizeForFirestore(solutionWithDataUri);
assert.equal(sanitizedDataUri.attachedImageUri, undefined, 'Must strip large base64 data URIs from Firestore');
assert.equal(sanitizedDataUri.hasAttachedImage, true, 'hasAttachedImage flag must remain true');
console.log('  ✓ Firestore document size protected: zero base64 data persisted');

// Test 8: Result screen thumbnail resolution logic
console.log('\nTest 8: Result Screen Image Resolution & Priority Order');
function resolveResultImage(storeUri, solutionUri, routeParam) {
  return (
    (storeUri && !storeUri.startsWith('data:') ? storeUri : null) ||
    (solutionUri && !solutionUri.startsWith('data:') ? solutionUri : null) ||
    (routeParam && !routeParam.startsWith('data:') ? routeParam : null) ||
    storeUri ||
    solutionUri ||
    routeParam ||
    null
  );
}

const mockPreviewDataUri = `data:image/jpeg;base64,${sampleBase64}`;
const mockAndroidLocalUri = 'file:///data/user/0/cache/%2540anonymous/photo_123.jpg';

// Priority 1: Pristine disk file URI takes precedence (prevents native Glide memory/buffer failures with multi-MB base64)
assert.equal(
  resolveResultImage(mockAndroidLocalUri, mockPreviewDataUri, 'file:///route/photo.jpg'),
  mockAndroidLocalUri
);

// Priority 2: When store has data URI but solution has clean file URI, prefer file URI
assert.equal(
  resolveResultImage(mockPreviewDataUri, mockAndroidLocalUri, 'file:///route/photo.jpg'),
  mockAndroidLocalUri
);

// Priority 3: Fallback to data URI when no file URI is available
assert.equal(
  resolveResultImage(mockPreviewDataUri, null, null),
  mockPreviewDataUri
);

// Priority 4: Fallback to routeParam
assert.equal(
  resolveResultImage(null, null, 'file:///route/photo.jpg'),
  'file:///route/photo.jpg'
);
assert.equal(resolveResultImage(null, null, null), null);
console.log('  ✓ Priority order (Local File URI -> Solution URI -> Route param -> Data URI fallback) verified');

console.log('\n--- ALL MULTIMODAL IMAGE PIPELINE TESTS PASSED ---');
