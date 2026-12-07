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

import { t } from '../i18n';
import type { SignInProvider } from '../types';

import './SignInProviders.css';

interface Props {
  providers?: SignInProvider[];
  // Set when a sign-in provider offers a sign-out link.
  logoutUrl?: string | null;
}

/** Identity-card glyph shown on SSO sign-in buttons (badge with a person). */
function IdCardIcon() {
  return (
    <svg
      width="18"
      height="18"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <rect x="2" y="5" width="20" height="14" rx="2" />
      <circle cx="9" cy="11" r="2" />
      <path d="M6.17 15a3 3 0 0 1 5.66 0" />
      <path d="M16 10h2" />
      <path d="M16 14h2" />
    </svg>
  );
}

/** "Sign in with ..." buttons above the login form, for the providers the CMS put in the login config. */
export function SignInProviders({ providers = [], logoutUrl }: Props) {
  if (providers.length === 0 && !logoutUrl) return null;

  return (
    <div className="login-providers">
      {providers.map((provider) => (
        <a
          key={`${provider.type}-${provider.id}`}
          href={provider.url}
          className="login-provider-button"
        >
          <IdCardIcon />
          {provider.label}
        </a>
      ))}

      {providers.length > 0 && (
        <div className="login-providers-divider">
          <span>{t('signInProvidersDivider')}</span>
        </div>
      )}

      {logoutUrl && (
        <p className="login-forgot">
          <a href={logoutUrl} className="login-link">
            {t('signInProviderLogout')}
          </a>
        </p>
      )}
    </div>
  );
}
