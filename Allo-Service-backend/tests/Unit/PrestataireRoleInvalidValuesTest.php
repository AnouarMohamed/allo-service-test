<?php

namespace Tests\Unit;

use App\Models\User;
use PHPUnit\Framework\Attributes\Group;
use PHPUnit\Framework\TestCase;

class PrestataireRoleInvalidValuesTest extends TestCase
{
    #[Group('spreadsheet-unit')]
    public function test_unsupported_role_values_match_no_role_predicate(): void
    {
        foreach ([null, '', 'unknown', 'Prestataire'] as $role) {
            $user = new User(['role' => $role]);
            $this->assertFalse($user->isClient());
            $this->assertFalse($user->isPrestataire());
            $this->assertFalse($user->isAdmin());
        }
    }
}
