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
use Tests\TestCase;

class PrestataireModelContractTest extends TestCase
{
    public function test_provider_relations_use_the_expected_models_and_foreign_keys(): void
    {
        $user = new User;

        $this->assertRelation($user->prestataireProfile(), HasOne::class, PrestataireProfile::class, 'user_id');
        $this->assertRelation($user->offres(), HasMany::class, Offre::class, 'prestataire_id');
        $this->assertRelation($user->prestataireConversations(), HasMany::class, Conversation::class, 'prestataire_id');
        $this->assertRelation((new PrestataireProfile)->user(), BelongsTo::class, User::class, 'user_id');
        $this->assertRelation((new Demande)->prestataire(), BelongsTo::class, User::class, 'prestataire_id');
        $this->assertRelation((new Offre)->prestataire(), BelongsTo::class, User::class, 'prestataire_id');
        $this->assertRelation((new Avis)->prestataire(), BelongsTo::class, User::class, 'prestataire_id');
        $this->assertRelation((new Conversation)->prestataire(), BelongsTo::class, User::class, 'prestataire_id');
    }

    public function test_profile_rating_is_cast_to_two_decimal_places(): void
    {
        $profile = new PrestataireProfile;
        $profile->setAttribute('rating_avg', '4.567');

        $this->assertSame('4.57', $profile->getAttribute('rating_avg'));
    }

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
