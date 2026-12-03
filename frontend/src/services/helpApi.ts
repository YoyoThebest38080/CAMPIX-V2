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

import http from '@/lib/api';
import type { HelpPageLinks } from '@/types/help';

export async function getHelpPageLinks(
  page?: string,
  signal?: AbortSignal,
): Promise<HelpPageLinks> {
  const response = await http.get<HelpPageLinks>('/help/page-links', {
    params: { page },
    signal,
  });
  return response.data;
}

// Le formulaire « Aidez-nous à nous améliorer » poste vers le CMS
// (/help/feedback), qui envoie un email à la boîte DSNU.
export async function submitFeedback(formData: FormData, files: File[]): Promise<void> {
  files.forEach((file) => formData.append('files[]', file));

  try {
    await http.post('/help/feedback', formData);
  } catch (err: unknown) {
    // L'intercepteur axios renvoie le message d'erreur du CMS dans err.message.
    throw err instanceof Error && err.message ? err : new Error('request');
  }
}
