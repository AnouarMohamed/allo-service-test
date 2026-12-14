<?php

namespace Tests\Unit;

use App\Models\User;
use PHPUnit\Framework\Attributes\Group;
use PHPUnit\Framework\TestCase;

class PrestataireUserTest extends TestCase
{
    #[Group('spreadsheet-unit')]
    public function test_role_predicates_match_only_their_own_role(): void
    {
        foreach (['client', 'prestataire', 'admin'] as $role) {
            $user = new User(['role' => $role]);
            $this->assertSame($role === 'client', $user->isClient());
            $this->assertSame($role === 'prestataire', $user->isPrestataire());
            $this->assertSame($role === 'admin', $user->isAdmin());
        }
    }
}
