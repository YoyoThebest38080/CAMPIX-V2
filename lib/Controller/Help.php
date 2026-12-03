<?php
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

namespace Xibo\Controller;

use OpenApi\Attributes as OA;
use Psr\Http\Message\ResponseInterface;
use Slim\Http\Response as Response;
use Slim\Http\ServerRequest as Request;
use Xibo\Service\HelpServiceInterface;

/**
 * Class Help
 * @package Xibo\Controller
 */
class Help extends Base
{
    /** @var HelpServiceInterface */
    private $helpService;

    /**
     * @param HelpServiceInterface $helpService
     */
    public function __construct(HelpServiceInterface $helpService)
    {
        $this->helpService = $helpService;
    }

    #[OA\Get(
        path: '/help/page-links',
        operationId: 'helpPageLinks',
        description: 'Get the help landing page and any page specific help links',
        summary: 'Help page links',
        tags: ['misc']
    )]
    #[OA\Parameter(
        name: 'page',
        description: 'The page name (route name) to return help links for',
        in: 'query',
        required: false,
        schema: new OA\Schema(type: 'string')
    )]
    #[OA\Response(
        response: 200,
        description: 'successful response'
    )]
    /**
     * Return the help landing page and links for the requested page.
     *
     * @param Request $request
     * @param Response $response
     * @return ResponseInterface|Response
     * @throws \Xibo\Support\Exception\GeneralException
     */
    public function pageLinks(Request $request, Response $response): ResponseInterface|Response
    {
        $page = $this->getSanitizer($request->getQueryParams())->getString('page');

        $landingPage = $this->helpService->getLandingPage();
        $links = empty($page) ? [] : $this->helpService->getLinksForPage($page);

        return $response->withJson([
            'landingPage' => $landingPage,
            'links' => $links,
        ]);
    }

    /**
     * Feedback du centre d'aide : envoi par email à la boîte DSNU.
     *
     * Remplace l'envoi au service Xibo (api.xibosignage.com) : le formulaire
     * « Aidez-nous à nous améliorer » poste ici, en multipart (champs + fichiers).
     *
     * @return ResponseInterface|Response
     * @throws \Xibo\Exception\GeneralException si l'envoi échoue
     */
    public function feedback(Request $request, Response $response): ResponseInterface|Response
    {
        $sanitizer = $this->getSanitizer($request->getParsedBody());
        $userName = $sanitizer->getString('userName');
        $email = $sanitizer->getString('email');
        $message = $sanitizer->getString('message');
        $accountId = $sanitizer->getString('accountId');
        $pageUrl = $sanitizer->getString('pageUrl');

        if ($userName === null || $userName === '' || $message === null || $message === '') {
            throw new \InvalidArgumentException(__('Missing name or message'), 'feedback');
        }

        // Adresse de destination du feedback (boîte fonctionnelle DSNU).
        $mailTo = 'Ecran.information@sncf.fr';

        $mailFrom = $this->getConfig()->getSetting('mail_from');
        if ($mailFrom == '') {
            throw new \InvalidArgumentException(
                __('Sending email address in CMS Settings is not configured'),
                'mail_from'
            );
        }

        $mail = new \PHPMailer\PHPMailer\PHPMailer();
        $mail->CharSet = 'UTF-8';
        $mail->Encoding = 'base64';
        $mail->From = $mailFrom;
        $msgFromName = $this->getConfig()->getSetting('mail_from_name');
        if ($msgFromName != null) {
            $mail->FromName = $msgFromName;
        }

        $mail->Subject = '[CAMPIX] Retour utilisateur — ' . $userName;
        $mail->addAddress($mailTo);
        if ($email != '') {
            $mail->addReplyTo($email, $userName);
        }
        $mail->isHTML(true);
        $mail->Body = $this->renderTemplateToString('email-template', [
            'config' => $this->getConfig(),
            'subject' => $mail->Subject,
            'body' => '<p><strong>' . __('Name') . ' :</strong> ' . htmlspecialchars($userName) . '</p>'
                . '<p><strong>' . __('Email') . ' :</strong> ' . htmlspecialchars((string)$email) . '</p>'
                . '<p><strong>Page :</strong> ' . htmlspecialchars((string)$pageUrl) . '</p>'
                . '<p><strong>Compte :</strong> ' . htmlspecialchars((string)$accountId) . '</p>'
                . '<p><strong>' . __('Message') . ' :</strong></p>'
                . '<p>' . nl2br(htmlspecialchars($message)) . '</p>',
        ]);

        // Pièces jointes (captures d'écran, PDF…) envoyées par le formulaire.
        foreach ($request->getUploadedFiles() as $files) {
            foreach ((is_array($files) ? $files : [$files]) as $file) {
                if ($file === null || !($file instanceof \Psr\Http\Message\UploadedFileInterface)) {
                    continue;
                }
                $mail->addStringAttachment(
                    (string)$file->getStream(),
                    $file->getClientFilename() ?? 'attachment'
                );
            }
        }

        // Dev mode : on journalise au lieu d'envoyer (pas de SMTP en dev).
        if (\Xibo\Helper\Environment::isDevMode()) {
            $this->getLog()->info('DEV MODE — feedback email for ' . $mailTo . ' from ' . $userName
                . ' (' . $email . '): ' . substr($message, 0, 200));
        } else {
            if (!$mail->send()) {
                throw new \Xibo\Exception\GeneralException(
                    __('Unable to send the feedback email'),
                    'feedback'
                );
            }
        }

        $this->getLog()->audit('User', $this->getUser()->userId, 'Feedback sent', [
            'to' => $mailTo,
        ]);

        return $response->withJson(['success' => true]);
    }
}
