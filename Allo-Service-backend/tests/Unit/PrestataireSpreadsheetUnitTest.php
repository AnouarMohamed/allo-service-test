<?php

namespace Tests\Unit;

use App\Models\Avis;
use App\Models\Conversation;
use App\Models\Demande;
use App\Models\Offre;
use App\Models\PrestataireProfile;
use App\Models\User;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Database\Eloquent\Relations\HasOne;
use PHPUnit\Framework\Attributes\TestDox;
use Tests\TestCase;

class PrestataireSpreadsheetUnitTest extends TestCase
{
    #[TestDox("U01: User | isPrestataire() | PrestataireSpreadsheetUnitTest | test_u01_valid_roles_identify_only_their_own_role()")]
    public function test_u01_valid_roles_identify_only_their_own_role(): void
    {
        foreach (['client', 'prestataire', 'admin'] as $role) {
            $user = new User(['role' => $role]);
            $this->assertSame($role === 'client', $user->isClient());
            $this->assertSame($role === 'prestataire', $user->isPrestataire());
            $this->assertSame($role === 'admin', $user->isAdmin());
        }
    }

    #[TestDox("U02: User | isPrestataire() | PrestataireSpreadsheetUnitTest | test_u02_invalid_roles_do_not_identify_as_prestataire()")]
    public function test_u02_invalid_roles_do_not_identify_as_prestataire(): void
    {
        foreach ([null, '', 'unknown', 'Prestataire'] as $role) {
            $this->assertFalse((new User(['role' => $role]))->isPrestataire());
        }
    }

    #[TestDox("U03: User | prestataireProfile() | PrestataireSpreadsheetUnitTest | test_u03_user_has_one_prestataire_profile()")]
    public function test_u03_user_has_one_prestataire_profile(): void
    {
        $this->assertRelation((new User)->prestataireProfile(), HasOne::class, PrestataireProfile::class, 'user_id');
    }

    #[TestDox("U04: User | offres() | PrestataireSpreadsheetUnitTest | test_u04_user_has_many_offres()")]
    public function test_u04_user_has_many_offres(): void
    {
        $this->assertRelation((new User)->offres(), HasMany::class, Offre::class, 'prestataire_id');
    }

    #[TestDox("U05: User | prestataireConversations() | PrestataireSpreadsheetUnitTest | test_u05_user_has_many_prestataire_conversations()")]
    public function test_u05_user_has_many_prestataire_conversations(): void
    {
        $this->assertRelation((new User)->prestataireConversations(), HasMany::class, Conversation::class, 'prestataire_id');
    }

    #[TestDox("U06: PrestataireProfile | user() | PrestataireSpreadsheetUnitTest | test_u06_profile_belongs_to_user()")]
    public function test_u06_profile_belongs_to_user(): void
    {
        $this->assertRelation((new PrestataireProfile)->user(), BelongsTo::class, User::class, 'user_id');
    }

    #[TestDox("U07: PrestataireProfile | getAttribute('rating_avg') | PrestataireSpreadsheetUnitTest | test_u07_profile_rating_uses_two_decimal_places()")]
    public function test_u07_profile_rating_uses_two_decimal_places(): void
    {
        $profile = new PrestataireProfile;
        $profile->setAttribute('rating_avg', '4.567');
        $this->assertSame('4.57', $profile->getAttribute('rating_avg'));
    }

    #[TestDox("U08: PrestataireProfile | getAttribute('is_verified') | PrestataireSpreadsheetUnitTest | test_u08_profile_verification_is_boolean()")]
    public function test_u08_profile_verification_is_boolean(): void
    {
        $profile = new PrestataireProfile;
        $profile->setAttribute('is_verified', 1);
        $this->assertTrue($profile->getAttribute('is_verified'));
        $profile->setAttribute('is_verified', 0);
        $this->assertFalse($profile->getAttribute('is_verified'));
    }

    #[TestDox("U09: Demande | prestataire() | PrestataireSpreadsheetUnitTest | test_u09_demande_belongs_to_prestataire()")]
    public function test_u09_demande_belongs_to_prestataire(): void
    {
        $this->assertRelation((new Demande)->prestataire(), BelongsTo::class, User::class, 'prestataire_id');
    }

    #[TestDox("U10: Offre | prestataire() | PrestataireSpreadsheetUnitTest | test_u10_offre_belongs_to_prestataire()")]
    public function test_u10_offre_belongs_to_prestataire(): void
    {
        $this->assertRelation((new Offre)->prestataire(), BelongsTo::class, User::class, 'prestataire_id');
    }

    #[TestDox("U11: Avis | prestataire() | PrestataireSpreadsheetUnitTest | test_u11_avis_belongs_to_prestataire()")]
    public function test_u11_avis_belongs_to_prestataire(): void
    {
        $this->assertRelation((new Avis)->prestataire(), BelongsTo::class, User::class, 'prestataire_id');
    }

    #[TestDox("U12: Conversation | prestataire() | PrestataireSpreadsheetUnitTest | test_u12_conversation_belongs_to_prestataire()")]
    public function test_u12_conversation_belongs_to_prestataire(): void
    {
        $this->assertRelation((new Conversation)->prestataire(), BelongsTo::class, User::class, 'prestataire_id');
    }

    private function assertRelation($relation, string $type, string $model, string $foreignKey): void
    {
        $this->assertInstanceOf($type, $relation);
        $this->assertSame($model, get_class($relation->getRelated()));
        $this->assertSame($foreignKey, $relation->getForeignKeyName());
    }
}
