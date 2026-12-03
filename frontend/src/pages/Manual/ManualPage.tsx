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

import { useParams } from 'react-router-dom';

// Pages du manuel servies depuis web/manual/ (mêmes fichiers que /manual/).
const MANUAL_PAGES = [
  'index',
  'campagnes',
  'ecrans',
  'layouts',
  'medias',
  'parametres',
  'planification',
  'premiers-pas-image',
  'premiers-pas-playlist',
  'utilisateurs',
] as const;

type ManualPageName = (typeof MANUAL_PAGES)[number];

function isManualPage(value: string | undefined): value is ManualPageName {
  return !!value && (MANUAL_PAGES as readonly string[]).includes(value);
}

/**
 * Affiche une page du manuel utilisateur dans la zone centrale de l'IHM,
 * via une iframe same-origin. Le manuel suit le thème de l'application
 * (manuel-theme.js observe l'attribut data-theme du document parent).
 */
export default function ManualPage() {
  const { page } = useParams<{ page?: string }>();
  const safePage: ManualPageName = isManualPage(page) ? page : 'index';

  return (
    <section className="h-full w-full overflow-hidden bg-slate-50 dark:bg-neutral-900">
      <iframe
        key={safePage}
        title="Manuel utilisateur"
        src={`/manual/${safePage}.html`}
        className="h-full w-full border-0"
      />
    </section>
  );
}
