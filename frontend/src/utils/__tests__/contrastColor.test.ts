/*
 * Xibo Digital Signage
 * Copyright (C) 2006-2026 Xibo Signage Ltd
 *
 * SPDX-License-Identifier: AGPL-3.0-or-later
 *
 * This program is free software: you can redistribute it and/or modify
 * it under the terms of the GNU Affero General Public License as published
 * by the Free Software Foundation, either version 3 of the License, or
 * (at your option) any later version.
 *
 * This program is distributed in the hope that it will be useful,
 * but WITHOUT ANY WARRANTY; without even the implied warranty of
 * MERCHANTABILITY or FITNESS FOR A PARTICULAR PURPOSE. See the
 * GNU Affero General Public License for more details.
 *
 * You should have received a copy of the GNU Affero General Public License
 * along with Xibo.  If not, see <http://www.gnu.org/licenses/>.
 *
 * This program is also available under a commercial licence from
 * Xibo Signage Ltd. See https://xibosignage.com/terms
 */

import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';

import { getContrastMode, resolveToRgb } from '../contrastColor';

// jsdom has no canvas, and resolveToRgb uses one to read a colour back. This
// stand-in understands the #rrggbb colours the tests use.
const fakeCanvasContext = () => {
  let fill = '#000000';
  return {
    set fillStyle(value: string) {
      fill = value;
    },
    get fillStyle() {
      return fill;
    },
    fillRect: () => {},
    getImageData: () => ({
      data: [
        parseInt(fill.slice(1, 3), 16),
        parseInt(fill.slice(3, 5), 16),
        parseInt(fill.slice(5, 7), 16),
        255,
      ],
    }),
  };
};

describe('contrastColor', () => {
  beforeEach(() => {
    vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockImplementation(
      () => fakeCanvasContext() as unknown as CanvasRenderingContext2D,
    );
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  test.each([
    ['#ffffff', 'light'],
    ['#000000', 'dark'],
    ['#0e70f6', 'light'],
    ['#2e7d32', 'dark'],
  ])('picks %s contrast text for the sidebar colour %s', (brand, expected) => {
    expect(getContrastMode(brand)).toBe(expected);
  });

  test('resolves a CSS colour to sRGB bytes via the canvas', () => {
    expect(resolveToRgb('#0e70f6')).toEqual({ r: 14, g: 112, b: 246 });
  });

  test('gives up, rather than guessing, when the browser cannot read the colour back', () => {
    vi.mocked(HTMLCanvasElement.prototype.getContext).mockReturnValue(null);

    expect(resolveToRgb('#0e70f6')).toBeNull();
    expect(getContrastMode('#0e70f6')).toBe('dark');
  });
});
