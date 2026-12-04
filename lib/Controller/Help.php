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

    /** Maximum number of attachments accepted per feedback message. */
    private const MAX_ATTACHMENTS = 5;

    /** Maximum size of one attachment, in bytes (10 MB). */
    private const MAX_ATTACHMENT_BYTES = 10485760;

    /** Maximum total size of all attachments of one message, in bytes (20 MB). */
    private const MAX_TOTAL_ATTACHMENT_BYTES = 20971520;

    /** Maximum length of the feedback message body, in characters. */
    private const MAX_MESSAGE_LENGTH = 5000;

    /** Allowed attachment extensions (lowercase, no dot). */
    private const ALLOWED_ATTACHMENT_EXTENSIONS = ['png', 'jpg', 'jpeg', 'gif', 'webp', 'pdf', 'txt', 'csv'];

    /** Feedback messages allowed per user per hour (rate limit). */
    private const FEEDBACK_MAX_PER_HOUR = 10;

    /** @var \Stash\Interfaces\PoolInterface */
    private \Stash\Interfaces\PoolInterface $pool;

    /**
     * @param HelpServiceInterface $helpService
     * @param \Stash\Interfaces\PoolInterface $pool
     */
    public function __construct(HelpServiceInterface $helpService, \Stash\Interfaces\PoolInterface $pool)
    {
        $this->helpService = $helpService;
        $this->pool = $pool;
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

        if (mb_strlen($message) > self::MAX_MESSAGE_LENGTH) {
            throw new \InvalidArgumentException(
                __('Message is too long'),
                'feedback'
            );
        }

        // Rate limit: max messages per user (and IP) per rolling hour, same mechanism as login.
        $this->enforceFeedbackRateLimit($request);

        // Adresse de destination du feedback : réglage CMS `mail_to` (table
        // setting), sinon variable d'environnement CMS_FEEDBACK_TO, sinon la
        // boîte fonctionnelle DSNU par défaut.
        $mailTo = $this->getConfig()->getSetting('mail_to', '');
        if ($mailTo == '') {
            $envMailTo = getenv('CMS_FEEDBACK_TO');
            $mailTo = ($envMailTo === false) ? '' : $envMailTo;
        }
        if ($mailTo == '') {
            $mailTo = 'Ecran.information@sncf.fr';
        }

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
        // Limites : nombre, taille par fichier et totale, extension autorisée.
        $attachmentCount = 0;
        $attachmentTotalBytes = 0;
        foreach ($request->getUploadedFiles() as $files) {
            foreach ((is_array($files) ? $files : [$files]) as $file) {
                if ($file === null || !($file instanceof \Psr\Http\Message\UploadedFileInterface)) {
                    continue;
                }

                if (++$attachmentCount > self::MAX_ATTACHMENTS) {
                    throw new \InvalidArgumentException(
                        __('Too many attachments (maximum %d)', self::MAX_ATTACHMENTS),
                        'feedback'
                    );
                }

                $filename = $file->getClientFilename() ?? 'attachment';
                $extension = strtolower(pathinfo($filename, PATHINFO_EXTENSION));
                if (!in_array($extension, self::ALLOWED_ATTACHMENT_EXTENSIONS, true)) {
                    throw new \InvalidArgumentException(
                        __('Attachment type not allowed: %s', $filename),
                        'feedback'
                    );
                }

                $size = $file->getSize() ?? 0;
                if ($size > self::MAX_ATTACHMENT_BYTES) {
                    throw new \InvalidArgumentException(
                        __('Attachment too large: %s', $filename),
                        'feedback'
                    );
                }

                $attachmentTotalBytes += $size;
                if ($attachmentTotalBytes > self::MAX_TOTAL_ATTACHMENT_BYTES) {
                    throw new \InvalidArgumentException(
                        __('Attachments are too large in total'),
                        'feedback'
                    );
                }

                $mail->addStringAttachment(
                    (string)$file->getStream(),
                    $filename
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

        // Only successful sends count against the rate limit.
        $this->recordFeedbackHit($request);

        return $response->withJson(['success' => true]);
    }

    /**
     * Rate limit for feedback messages: counts successful sends per user (and IP)
     * over a rolling hour, using the same Stash pool as the login throttling.
     *
     * @param Request $request
     * @throws \Xibo\Support\Exception\AccessDeniedException si la limite est atteinte
     */
    private function enforceFeedbackRateLimit(Request $request): void
    {
        $item = $this->pool->getItem($this->feedbackRateLimitKey($request));
        if ((int)($item->get() ?? 0) >= self::FEEDBACK_MAX_PER_HOUR) {
            $this->getLog()->warning('Feedback rate limit hit for user ' . $this->getUser()->userId);
            throw new \Xibo\Support\Exception\AccessDeniedException(
                __('Too many feedback messages. Please wait before trying again.')
            );
        }
    }

    /**
     * Record one sent feedback message against the rolling-hour rate limit.
     *
     * @param Request $request
     */
    private function recordFeedbackHit(Request $request): void
    {
        $item = $this->pool->getItem($this->feedbackRateLimitKey($request));
        $count = (int)($item->get() ?? 0);
        $item->set($count + 1);
        $item->expiresAfter(3600);
        $this->pool->save($item);
    }

    /**
     * Cache key for the feedback rate limit, keyed on user id and client IP.
     *
     * @param Request $request
     */
    private function feedbackRateLimitKey(Request $request): string
    {
        return 'throttle/feedback/' . $this->getUser()->userId
            . '/' . ($request->getAttribute('ip_address') ?? 'unknown');
    }
}
