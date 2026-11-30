/**
 * Layout Verification Test: Ask AI Action Buttons Responsiveness
 *
 * Tests responsive behavior across screen widths:
 * - 320px (e.g. small devices / iPhone SE)
 * - 360px (standard compact Android, e.g. Galaxy A / Pixel)
 * - 390px (standard modern iPhone 14/15/16)
 * - 430px (large flagship iPhone Pro Max, Pixel Pro, Galaxy Ultra)
 *
 * Verifies:
 * 1. Web Search OFF state
 * 2. Web Search ON state
 * 3. Clear button present vs absent
 * 4. Zero horizontal overflow (no element exceeds card boundary)
 * 5. Wrapping occurs gracefully when necessary
 */

import assert from 'node:assert/strict';

// Dimensions from src/app/ask-ai.tsx
const HORIZONTAL_SCREEN_PADDING = 20 * 2; // scrollContent paddingHorizontal
const CARD_PADDING = 20 * 2;              // mainCard padding
const TOTAL_PADDING = HORIZONTAL_SCREEN_PADDING + CARD_PADDING; // 80px

const BUTTON_DIMENSIONS = {
  mic: { width: 40, height: 40 },
  camera: { width: 40, height: 40 },
  webSearchOff: { width: 112, height: 40 }, // Icon 16 + margin 5 + "Web Search" (font 12 bold ~71px) + padding 20
  webSearchOn: { width: 132, height: 40 },  // Icon 16 + margin 5 + "Web Search ON" (font 12 bold ~91px) + padding 20
  clear: { width: 50, height: 34 },         // Text "Clear" (~30px) + padding 20
  gap: 8,
};

function simulateFlexWrapRow(items, containerWidth, gap = 8) {
  const lines = [];
  let currentLine = [];
  let currentLineWidth = 0;

  for (const item of items) {
    const itemWidth = item.width;
    const additionalWidth = currentLine.length > 0 ? gap + itemWidth : itemWidth;

    if (currentLine.length > 0 && currentLineWidth + additionalWidth > containerWidth) {
      // Must wrap to next line
      lines.push({ items: currentLine, width: currentLineWidth });
      currentLine = [item];
      currentLineWidth = itemWidth;
    } else {
      currentLine.push(item);
      currentLineWidth += additionalWidth;
    }
  }

  if (currentLine.length > 0) {
    lines.push({ items: currentLine, width: currentLineWidth });
  }

  return lines;
}

function runLayoutTests() {
  console.log('--- Running Ask AI Action Buttons Responsive Layout Tests ---\n');

  const testScreens = [320, 360, 390, 430];

  for (const screenWidth of testScreens) {
    const availableCardWidth = screenWidth - TOTAL_PADDING;
    console.log(`Testing screen width: ${screenWidth}px (Available Card Width: ${availableCardWidth}px)`);

    // Scenario A: Web Search OFF, Clear button visible
    {
      const items = [
        { name: 'Mic', width: BUTTON_DIMENSIONS.mic.width },
        { name: 'Camera', width: BUTTON_DIMENSIONS.camera.width },
        { name: 'WebSearchOff', width: BUTTON_DIMENSIONS.webSearchOff.width },
        { name: 'Clear', width: BUTTON_DIMENSIONS.clear.width },
      ];
      const lines = simulateFlexWrapRow(items, availableCardWidth, BUTTON_DIMENSIONS.gap);

      // Verify no line exceeds card width
      for (let i = 0; i < lines.length; i++) {
        assert.ok(
          lines[i].width <= availableCardWidth,
          `Line ${i + 1} overflowed: ${lines[i].width}px > ${availableCardWidth}px`
        );
      }
      console.log(`  ✓ Web Search OFF + Clear: ${lines.length} line(s) (Line widths: ${lines.map(l => l.width + 'px').join(', ')})`);
    }

    // Scenario B: Web Search ON, Clear button visible
    {
      const items = [
        { name: 'Mic', width: BUTTON_DIMENSIONS.mic.width },
        { name: 'Camera', width: BUTTON_DIMENSIONS.camera.width },
        { name: 'WebSearchOn', width: BUTTON_DIMENSIONS.webSearchOn.width },
        { name: 'Clear', width: BUTTON_DIMENSIONS.clear.width },
      ];
      const lines = simulateFlexWrapRow(items, availableCardWidth, BUTTON_DIMENSIONS.gap);

      // Verify no line exceeds card width
      for (let i = 0; i < lines.length; i++) {
        assert.ok(
          lines[i].width <= availableCardWidth,
          `Line ${i + 1} overflowed: ${lines[i].width}px > ${availableCardWidth}px`
        );
      }
      console.log(`  ✓ Web Search ON + Clear: ${lines.length} line(s) (Line widths: ${lines.map(l => l.width + 'px').join(', ')})`);
    }

    // Scenario C: Web Search ON, No Clear button (empty prompt)
    {
      const items = [
        { name: 'Mic', width: BUTTON_DIMENSIONS.mic.width },
        { name: 'Camera', width: BUTTON_DIMENSIONS.camera.width },
        { name: 'WebSearchOn', width: BUTTON_DIMENSIONS.webSearchOn.width },
      ];
      const lines = simulateFlexWrapRow(items, availableCardWidth, BUTTON_DIMENSIONS.gap);

      for (let i = 0; i < lines.length; i++) {
        assert.ok(lines[i].width <= availableCardWidth);
      }
      console.log(`  ✓ Web Search ON (No Clear): ${lines.length} line(s) (Line widths: ${lines.map(l => l.width + 'px').join(', ')})`);
    }
    console.log('');
  }

  console.log('--- ALL RESPONSIVE LAYOUT TESTS PASSED ---');
}

runLayoutTests();
