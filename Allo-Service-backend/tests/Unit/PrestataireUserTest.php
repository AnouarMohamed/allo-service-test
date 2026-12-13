<?php

namespace Tests\Unit;

use App\Models\User;
use PHPUnit\Framework\Attributes\DataProvider;
use PHPUnit\Framework\TestCase;

class PrestataireUserTest extends TestCase
{
    #[DataProvider('roleCases')]
    public function test_role_predicates_match_only_their_own_role(
        string $role,
        bool $isClient,
        bool $isPrestataire,
        bool $isAdmin
    ): void {
        $user = new User(['role' => $role]);

        $this->assertSame($isClient, $user->isClient());
        $this->assertSame($isPrestataire, $user->isPrestataire());
        $this->assertSame($isAdmin, $user->isAdmin());
    }

    public static function roleCases(): array
    {
        return [
            'client' => ['client', true, false, false],
            'prestataire' => ['prestataire', false, true, false],
            'admin' => ['admin', false, false, true],
        ];
    }
}
