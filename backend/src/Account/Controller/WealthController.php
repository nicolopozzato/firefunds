<?php

namespace App\Account\Controller;

use App\Account\Service\WealthGroups;
use App\Core\Controller\ResolvesCurrentUser;
use App\Core\Period\CalendarRange;
use Symfony\Bundle\FrameworkBundle\Controller\AbstractController;
use Symfony\Component\HttpFoundation\JsonResponse;
use Symfony\Component\HttpFoundation\Request;
use Symfony\Component\Routing\Attribute\Route;

#[Route('/api/wealth')]
class WealthController extends AbstractController
{
    use ResolvesCurrentUser;

    public function __construct(
        private readonly WealthGroups $wealthGroups,
    ) {
    }

    /** The net worth split into to spend, set aside and invested: today, or `?on=Y-m-d` (never later than today). */
    #[Route('', name: 'api_wealth', methods: ['GET'])]
    public function show(Request $request): JsonResponse
    {
        $user = $this->getCurrentUser();
        $on = $request->query->get('on');
        $day = $on !== null ? CalendarRange::balanceDay(CalendarRange::day((string) $on), $user) : CalendarRange::today($user);

        return $this->json($this->wealthGroups->forUser($user, $day));
    }
}
