<?php

declare(strict_types=1);

namespace App\Export\Controller;

use App\Core\Controller\ResolvesCurrentUser;
use App\Export\Service\DataExport;
use Symfony\Bundle\FrameworkBundle\Controller\AbstractController;
use Symfony\Component\Clock\ClockInterface;
use Symfony\Component\HttpFoundation\Response;
use Symfony\Component\HttpFoundation\ResponseHeaderBag;
use Symfony\Component\Routing\Attribute\Route;

/** The user's own data as files to download (Settings → Account). */
#[Route('/api/export')]
final class ExportController extends AbstractController
{
    use ResolvesCurrentUser;

    public function __construct(
        private readonly DataExport $export,
        private readonly ClockInterface $clock,
    ) {
    }

    #[Route('/json', name: 'api_export_json', methods: ['GET'])]
    public function everything(): Response
    {
        $now = $this->clock->now();
        $body = json_encode($this->export->json($this->getCurrentUser(), $now), \JSON_PRETTY_PRINT | \JSON_UNESCAPED_UNICODE | \JSON_UNESCAPED_SLASHES | \JSON_THROW_ON_ERROR);

        return $this->download($body, 'application/json', 'firefunds_'.$now->format('Y-m-d').'.json');
    }


    private function download(string $body, string $type, string $name): Response
    {
        $response = new Response($body, Response::HTTP_OK, ['Content-Type' => $type]);
        $response->headers->set('Content-Disposition', $response->headers->makeDisposition(ResponseHeaderBag::DISPOSITION_ATTACHMENT, $name));

        return $response;
    }
}
