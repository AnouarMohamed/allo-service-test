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
use PHPUnit\Framework\Attributes\DataProvider;
use PHPUnit\Framework\Attributes\Group;
use Tests\TestCase;

class PrestataireModelContractTest extends TestCase
{
    #[Group('spreadsheet-unit')]
    #[DataProvider('providerRelationRows')]
    public function test_provider_relations_use_the_expected_models_and_foreign_keys(
        string $sourceModel,
        string $method,
        string $relationType,
        string $relatedModel,
        string $foreignKey
    ): void
    {
        $relation = (new $sourceModel)->{$method}();
        $this->assertRelation($relation, $relationType, $relatedModel, $foreignKey);
    }

    public static function providerRelationRows(): array
    {
        return [
            'U03 User::prestataireProfile()' => [User::class, 'prestataireProfile', HasOne::class, PrestataireProfile::class, 'user_id'],
            'U04 User::offres()' => [User::class, 'offres', HasMany::class, Offre::class, 'prestataire_id'],
            'U05 User::prestataireConversations()' => [User::class, 'prestataireConversations', HasMany::class, Conversation::class, 'prestataire_id'],
            'U06 PrestataireProfile::user()' => [PrestataireProfile::class, 'user', BelongsTo::class, User::class, 'user_id'],
            'U09 Demande::prestataire()' => [Demande::class, 'prestataire', BelongsTo::class, User::class, 'prestataire_id'],
            'U10 Offre::prestataire()' => [Offre::class, 'prestataire', BelongsTo::class, User::class, 'prestataire_id'],
            'U11 Avis::prestataire()' => [Avis::class, 'prestataire', BelongsTo::class, User::class, 'prestataire_id'],
            'U12 Conversation::prestataire()' => [Conversation::class, 'prestataire', BelongsTo::class, User::class, 'prestataire_id'],
        ];
    }

    #[Group('spreadsheet-unit')]
    public function test_profile_rating_is_cast_to_two_decimal_places(): void
    {
        $profile = new PrestataireProfile;
        $profile->setAttribute('rating_avg', '4.567');

        $this->assertSame('4.57', $profile->getAttribute('rating_avg'));
    }

    #[Group('spreadsheet-unit')]
    public function test_profile_verification_flag_is_cast_to_boolean(): void
    {
        $profile = new PrestataireProfile;

        $profile->setAttribute('is_verified', 1);
        $this->assertTrue($profile->getAttribute('is_verified'));

        $profile->setAttribute('is_verified', 0);
        $this->assertFalse($profile->getAttribute('is_verified'));
    }

    public function test_profile_availability_is_cast_to_boolean(): void
    {
        $profile = new PrestataireProfile;

        $profile->setAttribute('availability', '0');
        $this->assertFalse($profile->getAttribute('availability'));

        $profile->setAttribute('availability', '1');
        $this->assertTrue($profile->getAttribute('availability'));
    }

    private function assertRelation(
        HasOne|HasMany|BelongsTo $relation,
        string $expectedType,
        string $expectedRelatedModel,
        string $expectedForeignKey
    ): void {
        $this->assertInstanceOf($expectedType, $relation);
        $this->assertSame($expectedRelatedModel, get_class($relation->getRelated()));
        $this->assertSame($expectedForeignKey, $relation->getForeignKeyName());
    }
}
