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

import { useEffect, useState } from 'react';

import { withPublicPath } from '@/config/publicPath';

interface AboutConfig {
  version: string;
  revision: string;
  appName: string;
  sourceUrl: string;
  aboutText: string;
}

export function AboutModalContent() {
  const [config, setConfig] = useState<AboutConfig | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const currentYear = new Date().getFullYear();

  useEffect(() => {
    fetch(withPublicPath('about/config'))
      .then((r) => r.json())
      .then((data: AboutConfig) => setConfig(data))
      .catch(() => {})
      .finally(() => setIsLoading(false));
  }, []);

  const revision = config?.revision ?? '';
  const sourceUrl = config?.sourceUrl || 'https://github.com/YoyoThebest38080/CAMPIX-V2';
  const aboutText = config?.aboutText ?? '';

  if (isLoading) {
    return (
      <div className="flex justify-center items-center py-12">
        <div className="animate-spin h-8 w-8 rounded-full border-4 border-xibo-blue-200 border-t-xibo-blue-600" />
      </div>
    );
  }

  if (aboutText) {
    return <div dangerouslySetInnerHTML={{ __html: aboutText }} />;
  }

  return (
    <>
      <section>
        <h2 className="text-xl font-semibold text-gray-900 mb-2">E-SNCF / DSNU</h2>
        <p>CAMPIX — plateforme de gestion des écrans et des diffusions.</p>
      </section>

      <section>
        <h2 className="text-lg font-semibold text-gray-900 mb-2">Projet source</h2>
        <p>
          Cette plateforme s&apos;appuie sur Xibo Digital Signage, logiciel libre de signalisation
          numérique.
        </p>
        <p>
          {/* Copyright notice is retained regardless of branding — required by the AGPL. */}
          Copyright &copy; 2006-{currentYear} Xibo Signage Ltd and the{' '}
          <a
            target="_blank"
            rel="noreferrer"
            href="https://github.com/orgs/xibosignage/people"
            className="text-blue-600 hover:underline"
          >
            Xibo Developers
          </a>
          .
        </p>
        {revision && (
          <p className="mt-2 font-medium">
            <span className="inline-block mt-1 px-2 py-0.5 bg-blue-100 text-blue-800 text-xs rounded-md">
              SHA : {revision}
            </span>
          </p>
        )}
      </section>

      <section>
        <h2 className="text-lg font-semibold text-gray-900 mb-2">Licence</h2>
        <div className="space-y-2">
          <p>
            Xibo est un logiciel libre : vous pouvez le redistribuer et/ou le modifier selon les
            termes de la Licence Publique Générale Affero GNU, telle que publiée par la Free
            Software Foundation, dans sa version 3 ou toute version ultérieure.
          </p>
          <p>
            Xibo est distribué dans l&apos;espoir qu&apos;il sera utile, mais SANS AUCUNE GARANTIE,
            sans même la garantie implicite de COMMERCIALISATION ou d&apos;ADÉQUATION À UN USAGE
            PARTICULIER. Consultez la Licence Publique Générale Affero GNU pour plus de détails.
          </p>
          <p>
            Vous devez avoir reçu une copie de la Licence Publique Générale Affero GNU avec Xibo.
            Sinon, consultez{' '}
            <a
              target="_blank"
              rel="noreferrer"
              href="http://opensource.org/licenses/AGPL-3.0"
              className="text-blue-600 hover:underline"
            >
              opensource.org/licenses/AGPL-3.0
            </a>
            .
          </p>
        </div>
      </section>

      <section>
        <h2 className="text-lg font-semibold text-gray-900 mb-2">Code source</h2>
        <p>
          En tant qu&apos;utilisateur du logiciel Xibo, vous êtes en droit de télécharger et de
          consulter son code source. Vous pouvez le faire depuis{' '}
          <a
            target="_blank"
            rel="noreferrer"
            href={sourceUrl}
            className="text-blue-600 hover:underline"
          >
            GitHub
          </a>
          . En tant que fournisseur de service, vous <strong>DEVEZ</strong> informer vos
          utilisateurs finaux et leur donner accès au code source.
        </p>
      </section>

      <section>
        <h2 className="text-lg font-semibold text-gray-900 mb-2">Licences tierces</h2>
        <p className="mb-2">
          Xibo utilise des bibliothèques et des outils tiers, fournis avec le logiciel sous des
          licences compatibles avec l&apos;AGPLv3. Toutes les licences des bibliothèques tierces
          sont incluses avec celles-ci et attribuées dans le code.
        </p>
        <h3 className="text-md font-semibold text-gray-800 mt-4 mb-2">Polices</h3>
        <p className="mb-2">
          Xibo inclut des polices sous licences{' '}
          <a href="http://scripts.sil.org/OFL_web" className="text-blue-600 hover:underline">
            OFL
          </a>{' '}
          et{' '}
          <a
            href="http://creativecommons.org/publicdomain/zero/1.0/"
            className="text-blue-600 hover:underline"
          >
            CC-0
          </a>
          .
        </p>
        <ul className="list-disc pl-5 space-y-1">
          <li>
            <strong>Aileron Regular (CC-0)</strong>:{' '}
            <a
              href="https://fontlibrary.org/en/font/aileron#Aileron-Regular"
              className="text-blue-600 hover:underline"
            >
              https://fontlibrary.org/en/font/aileron#Aileron-Regular
            </a>
          </li>
          <li>
            <strong>Aileron Heavy (CC-0)</strong>:{' '}
            <a
              href="https://fontlibrary.org/en/font/aileron#Aileron-Heavy"
              className="text-blue-600 hover:underline"
            >
              https://fontlibrary.org/en/font/aileron#Aileron-Heavy
            </a>
          </li>
          <li>
            <strong>Dancing Script Regular (OFL)</strong>:{' '}
            <a
              href="https://fontlibrary.org/en/font/dancing"
              className="text-blue-600 hover:underline"
            >
              https://fontlibrary.org/en/font/dancing
            </a>
          </li>
          <li>
            <strong>Linear Regular (OFL)</strong>:{' '}
            <a
              href="https://fontlibrary.org/en/font/linear-regular#Linear-Regular"
              className="text-blue-600 hover:underline"
            >
              https://fontlibrary.org/en/font/linear-regular#Linear-Regular
            </a>
          </li>
          <li>
            <strong>Open Sans (OFL)</strong>:{' '}
            <a
              href="https://fonts.google.com/specimen/Open+Sans"
              className="text-blue-600 hover:underline"
            >
              https://fonts.google.com/specimen/Open+Sans
            </a>
          </li>
          <li>
            <strong>Poppins (OFL)</strong>:{' '}
            <a
              href="https://fonts.google.com/specimen/Poppins"
              className="text-blue-600 hover:underline"
            >
              https://fonts.google.com/specimen/Poppins
            </a>
          </li>
          <li>
            <strong>Railway Regular (OFL)</strong>:{' '}
            <a
              href="https://fontlibrary.org/en/font/railway-sans"
              className="text-blue-600 hover:underline"
            >
              https://fontlibrary.org/en/font/railway-sans
            </a>
          </li>
        </ul>
      </section>

      <section>
        <h2 className="text-lg font-semibold text-gray-900 mb-2">Météo</h2>
        <p>
          Les données météo sont fournies par{' '}
          <a href="https://openweathermap.org/" className="text-blue-600 hover:underline">
            OpenWeather
          </a>{' '}
          sous licences{' '}
          <a
            href="http://creativecommons.org/licenses/by-sa/4.0/"
            className="text-blue-600 hover:underline"
          >
            CC-BY-SA 4.0
          </a>{' '}
          et{' '}
          <a
            href="http://opendatacommons.org/licenses/odbl/"
            className="text-blue-600 hover:underline"
          >
            oDbl
          </a>
          .
        </p>
      </section>
    </>
  );
}
