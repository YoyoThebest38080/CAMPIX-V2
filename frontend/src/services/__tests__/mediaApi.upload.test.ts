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
 * along with this program. If not, see <https://www.gnu.org/licenses/>.
 *
 * This program is also available under a commercial licence from
 * Xibo Signage Ltd. See https://xibosignage.com/terms
 */

import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';

import { detectMediaDuration, uploadMedia } from '@/services/mediaApi';
import {
  allRequests,
  installHttpStub,
  respondAlwaysWith,
  respondWith,
  restoreHttpStub,
} from '@/testUtils/httpAdapter';

const MB = 1024 * 1024;
const uploadResponse = {
  files: [{ name: 'video.mp4', mediaId: 7, duration: 12, retired: 0, enableStat: 'Inherit' }],
};

describe('uploadMedia', () => {
  beforeEach(() => {
    installHttpStub();
    respondAlwaysWith({ data: uploadResponse });
  });

  afterEach(() => {
    restoreHttpStub();
  });

  test('a small file is sent in one request without Content-Range', async () => {
    const file = new File([new Uint8Array(2 * MB)], 'video.mp4', { type: 'video/mp4' });

    const { data } = await uploadMedia({
      file,
      name: 'video.mp4',
      folderId: 3,
      duration: 12,
    });

    expect(allRequests()).toHaveLength(1);
    const request = allRequests()[0]!;
    expect(request.path).toBe('/json/library');
    expect(request.headers.get('Content-Range')).toBeUndefined();
    expect(request.formData.get('folderId')).toBe('3');
    expect(request.formData.get('duration')).toBe('12');
    expect(data.files[0]!.mediaId).toBe(7);
  });

  test('a big file is sent in Content-Range chunks and returns the final response', async () => {
    const file = new File([new Uint8Array(17 * MB)], 'video.mp4', { type: 'video/mp4' });
    const onProgress = vi.fn();

    const { data } = await uploadMedia({ file, name: 'video.mp4', onProgress });

    const requests = allRequests();
    expect(requests).toHaveLength(3);

    const total = 17 * MB;
    const ranges = requests.map((request) => request.headers.get('Content-Range'));
    expect(ranges[0]).toBe(`bytes 0-${8 * MB - 1}/${total}`);
    expect(ranges[1]).toBe(`bytes ${8 * MB}-${16 * MB - 1}/${total}`);
    expect(ranges[2]).toBe(`bytes ${16 * MB}-${total - 1}/${total}`);

    // Each chunk carries the file's metadata, so the CMS saves it on the final chunk.
    requests.forEach((request) => {
      expect(request.formData.get('name[]')).toBe('video.mp4');
    });

    // Progress never claims 100 before the CMS has stored the file.
    const reported = onProgress.mock.calls.map((call) => call[0] as number);
    expect(reported[reported.length - 2]).toBeLessThanOrEqual(99);
    expect(reported[reported.length - 1]).toBe(100);
    expect(data.files[0]?.mediaId).toBe(7);
  });

  test('a failed chunk is retried with the same Content-Range, without restarting the upload', async () => {
    const file = new File([new Uint8Array(17 * MB)], 'video.mp4', { type: 'video/mp4' });

    // 3 chunks: the second request fails once, every later one succeeds.
    respondWith({ status: 500 }, { data: {} }, { data: {} }, { data: uploadResponse });

    const { data } = await uploadMedia({ file, name: 'video.mp4' });

    const requests = allRequests();
    expect(requests).toHaveLength(4);

    // The first chunk is the one that failed: it is replayed with the exact
    // same Content-Range, then the remaining chunks follow.
    const failed = requests[0]!;
    const retried = requests[1]!;
    expect(failed.headers.get('Content-Range')).toBe(retried.headers.get('Content-Range'));
    expect(requests[2]!.headers.get('Content-Range')).not.toBe(failed.headers.get('Content-Range'));

    expect(data.files[0]?.mediaId).toBe(7);
  });
});

describe('detectMediaDuration', () => {
  test('returns 0 for a non media file', async () => {
    const file = new File([new Uint8Array(10)], 'doc.pdf', { type: 'application/pdf' });
    expect(await detectMediaDuration(file)).toBe(0);
  });
});
