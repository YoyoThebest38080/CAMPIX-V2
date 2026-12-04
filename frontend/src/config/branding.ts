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

/*
 * Liens et contacts de marque Campix, centralisés ici plutôt que disséminés
 * dans les composants. Surchargeables au moment du build via les variables
 * Vite VITE_* (sans VITE_ préfixe, une variable n'est pas exposée au bundle) ;
 * à défaut, les valeurs par défaut du fork s'appliquent.
 */

/** Guides et tutoriels Campix — SharePoint DSNU. */
export const TRAINING_URL =
  import.meta.env.VITE_TRAINING_URL ||
  'https://sncf.sharepoint.com/sites/Offrecrand%27information/SitePages/Comment-%C3%A7a-marche-Campix--.aspx';

/** Boîte fonctionnelle recevant le feedback « Aide et assistance ». */
export const FEEDBACK_EMAIL = import.meta.env.VITE_FEEDBACK_EMAIL || 'Ecran.information@sncf.fr';

export const FEEDBACK_MAILTO = `mailto:${FEEDBACK_EMAIL}`;
