<?php

namespace Tests\Unit;

use App\Models\User;
use PHPUnit\Framework\Attributes\DataProvider;
use PHPUnit\Framework\TestCase;

class PrestataireRoleInvalidValuesTest extends TestCase
{
    #[DataProvider('unsupportedRoles')]
    public function test_unsupported_role_values_match_no_role_predicate(?string $role): void
    {
        $user = new User(['role' => $role]);

        $this->assertFalse($user->isClient());
        $this->assertFalse($user->isPrestataire());
        $this->assertFalse($user->isAdmin());
    }

    public static function unsupportedRoles(): array
    {
        return [
            'missing role' => [null],
            'empty role' => [''],
            'unknown role' => ['unknown'],
            'wrong case' => ['Prestataire'],
        ];
    }
}
