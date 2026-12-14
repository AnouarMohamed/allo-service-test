<?php

namespace Tests\Feature;

use App\Models\Category;
use App\Models\Offre;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Auth;
use Tests\TestCase;

class PrestataireWorkflowTest extends TestCase
{
    use RefreshDatabase;

    public function test_provider_only_sees_requests_addressed_to_them_or_public_in_their_category(): void
    {
        $client = $this->register('client', 'client-visibility@example.test');
        $provider = $this->register('prestataire', 'provider-visibility@example.test');
        $otherProvider = $this->register('prestataire', 'other-provider@example.test');
        $plumbing = Category::create(['nom' => 'Plomberie', 'icone' => 'wrench']);
        $painting = Category::create(['nom' => 'Peinture', 'icone' => 'paint']);

        $this->asToken($provider['token'])
            ->putJson('/api/prestataires/profile', ['category_id' => $plumbing->id])
            ->assertOk();

        $publicInCategory = $this->createRequest($client['token'], $plumbing->id);
        $publicOutsideCategory = $this->createRequest($client['token'], $painting->id);
        $directToProvider = $this->createRequest($client['token'], $painting->id, [
            'prestataire_id' => $provider['user']['id'],
        ]);
        $directToOtherProvider = $this->createRequest($client['token'], $plumbing->id, [
            'prestataire_id' => $otherProvider['user']['id'],
        ]);

        $visible = $this->asToken($provider['token'])
            ->getJson('/api/demandes')
            ->assertOk()
            ->json('data');

        $received = $this->asToken($provider['token'])
            ->getJson('/api/demandes/recues')
            ->assertOk()
            ->json();

        $expectedIds = [
            $publicInCategory['id'],
            $directToProvider['id'],
        ];

        $this->assertEqualsCanonicalizing(
            $expectedIds,
            array_column($visible, 'id')
        );
        $this->assertEqualsCanonicalizing(
            $expectedIds,
            array_column($received, 'id')
        );
        $this->assertNotContains($publicOutsideCategory['id'], array_column($visible, 'id'));
        $this->assertNotContains($directToOtherProvider['id'], array_column($received, 'id'));
    }

    public function test_provider_offer_negotiation_acceptance_and_mission_completion_follow_access_rules(): void
    {
        $client = $this->register('client', 'client-lifecycle@example.test');
        $provider = $this->register('prestataire', 'provider-lifecycle@example.test');
        $otherProvider = $this->register('prestataire', 'other-lifecycle@example.test');
        $category = Category::create(['nom' => 'Électricité', 'icone' => 'bolt']);
        $this->asToken($provider['token'])
            ->putJson('/api/prestataires/profile', ['category_id' => $category->id])
            ->assertOk();
        $demande = $this->createRequest($client['token'], $category->id);

        $this->asToken($client['token'])
            ->postJson('/api/offres', [
                'demande_id' => $demande['id'],
                'devis' => 100,
                'message' => 'Devis client invalide',
            ])
            ->assertForbidden();

        $this->asToken($provider['token'])
            ->postJson('/api/offres', [
                'demande_id' => $demande['id'],
                'devis' => 0,
                'message' => 'Montant invalide',
            ])
            ->assertUnprocessable();

        $offre = $this->asToken($provider['token'])
            ->postJson('/api/offres', [
                'demande_id' => $demande['id'],
                'devis' => 100,
                'message' => 'Disponible demain',
            ])
            ->assertCreated()
            ->json();

        $this->asToken($client['token'])
            ->putJson("/api/offres/{$offre['id']}/negocier", ['counter_devis' => 125])
            ->assertOk()
            ->assertJsonPath('statut', 'negociation');

        $this->asToken($otherProvider['token'])
            ->putJson("/api/offres/{$offre['id']}/statut", ['statut' => 'acceptee'])
            ->assertForbidden();

        $this->asToken($provider['token'])
            ->putJson("/api/offres/{$offre['id']}/statut", ['statut' => 'acceptee'])
            ->assertOk()
            ->assertJsonPath('statut', 'acceptee');

        $this->assertSame(125.0, (float) Offre::findOrFail($offre['id'])->devis);
        $this->assertNull(Offre::findOrFail($offre['id'])->counter_devis);
        $this->assertStringContainsString(
            'L\'offre reçue',
            $this->asToken($client['token'])->getJson('/api/notifications')->assertOk()->json('0.message')
        );

        $this->assertDatabaseHas('demandes', [
            'id' => $demande['id'],
            'statut' => 'en_cours',
        ]);

        $this->asToken($otherProvider['token'])
            ->putJson("/api/demandes/{$demande['id']}/terminer")
            ->assertForbidden();

        $this->asToken($provider['token'])
            ->putJson("/api/demandes/{$demande['id']}/terminer")
            ->assertOk()
            ->assertJsonPath('demande.statut', 'terminee');

        $this->asToken($provider['token'])
            ->putJson("/api/demandes/{$demande['id']}/terminer")
            ->assertUnprocessable();

        $this->asToken($provider['token'])
            ->getJson("/api/prestataires/{$provider['user']['id']}/stats")
            ->assertOk()
            ->assertJsonPath('offres_total', 1)
            ->assertJsonPath('offres_acceptees', 1)
            ->assertJsonPath('missions_terminees', 1)
            ->assertJsonPath('taux_acceptation', 100);
    }

    public function test_provider_can_revise_and_withdraw_only_their_pending_offer(): void
    {
        $client = $this->register('client', 'client-revision@example.test');
        $provider = $this->register('prestataire', 'provider-revision@example.test');
        $otherProvider = $this->register('prestataire', 'other-revision@example.test');
        $category = Category::create(['nom' => 'Jardinage', 'icone' => 'leaf']);
        $this->asToken($provider['token'])
            ->putJson('/api/prestataires/profile', ['category_id' => $category->id])
            ->assertOk();
        $demande = $this->createRequest($client['token'], $category->id);

        $offre = $this->asToken($provider['token'])
            ->postJson('/api/offres', [
                'demande_id' => $demande['id'],
                'devis' => 150,
                'message' => 'Devis initial',
            ])
            ->assertCreated()
            ->json();

        $this->asToken($otherProvider['token'])
            ->putJson("/api/offres/{$offre['id']}", [
                'devis' => 175,
                'message' => 'Tentative non autorisée',
            ])
            ->assertForbidden();

        $revised = $this->asToken($provider['token'])
            ->putJson("/api/offres/{$offre['id']}", [
                'devis' => 175,
                'message' => 'Devis révisé',
            ])
            ->assertOk()
            ->assertJsonPath('statut', 'en_attente')
            ->json();

        $this->assertSame(175.0, (float) $revised['devis']);
        $this->assertSame('Devis révisé', $revised['message']);

        $this->asToken($provider['token'])
            ->deleteJson("/api/offres/{$offre['id']}")
            ->assertOk()
            ->assertJsonPath('message', 'Offre retirée avec succès');

        $this->assertDatabaseMissing('offres', ['id' => $offre['id']]);
    }

    public function test_provider_cannot_offer_outside_their_category_or_twice_on_one_request(): void
    {
        $client = $this->register('client', 'client-category@example.test');
        $provider = $this->register('prestataire', 'provider-category@example.test');
        $plumbing = Category::create(['nom' => 'Plomberie', 'icone' => 'wrench']);
        $painting = Category::create(['nom' => 'Peinture', 'icone' => 'paint']);

        $this->asToken($provider['token'])
            ->putJson('/api/prestataires/profile', ['category_id' => $plumbing->id])
            ->assertOk();

        $outside = $this->createRequest($client['token'], $painting->id);
        $inside = $this->createRequest($client['token'], $plumbing->id);
        $payload = ['devis' => 300, 'message' => 'Disponible demain'];

        $this->asToken($provider['token'])
            ->postJson('/api/offres', $payload + ['demande_id' => $outside['id']])
            ->assertForbidden();
        $this->asToken($provider['token'])
            ->postJson('/api/offres', $payload + ['demande_id' => $inside['id']])
            ->assertCreated();
        $this->asToken($provider['token'])
            ->postJson('/api/offres', $payload + ['demande_id' => $inside['id']])
            ->assertUnprocessable();

        $this->assertDatabaseCount('offres', 1);
    }

    public function test_provider_profile_and_reviews_update_the_profile_rating_and_stats(): void
    {
        $client = $this->register('client', 'client-review@example.test');
        $provider = $this->register('prestataire', 'provider-review@example.test');
        $category = Category::create(['nom' => 'Menuiserie', 'icone' => 'hammer']);

        $this->asToken($provider['token'])
            ->putJson('/api/prestataires/profile', [
                'category_id' => $category->id,
                'bio' => 'Artisan spécialisé',
                'availability' => false,
            ])
            ->assertOk()
            ->assertJsonPath('bio', 'Artisan spécialisé')
            ->assertJsonPath('availability', false);

        $this->asToken($client['token'])
            ->putJson('/api/prestataires/profile', ['category_id' => $category->id])
            ->assertForbidden();

        $demande = $this->createRequest($client['token'], $category->id);
        $offre = $this->asToken($provider['token'])
            ->postJson('/api/offres', [
                'demande_id' => $demande['id'],
                'devis' => 250,
                'message' => 'Travail garanti',
            ])
            ->assertCreated()
            ->json();

        $this->asToken($client['token'])
            ->putJson("/api/offres/{$offre['id']}/statut", ['statut' => 'acceptee'])
            ->assertOk();

        $this->asToken($client['token'])
            ->postJson('/api/avis', [
                'offre_id' => $offre['id'],
                'note' => 4,
                'commentaire' => 'Travail soigné',
            ])
            ->assertCreated();

        $this->asToken($client['token'])
            ->postJson('/api/avis', [
                'offre_id' => $offre['id'],
                'note' => 5,
            ])
            ->assertUnprocessable();

        $this->assertDatabaseHas('prestataire_profiles', [
            'user_id' => $provider['user']['id'],
            'rating_avg' => 4,
        ]);

        $this->asToken($provider['token'])
            ->getJson("/api/prestataires/{$provider['user']['id']}/avis")
            ->assertOk()
            ->assertJsonPath('0.note', 4)
            ->assertJsonPath('0.commentaire', 'Travail soigné');

        $this->asToken($provider['token'])
            ->getJson("/api/prestataires/{$provider['user']['id']}/stats")
            ->assertOk()
            ->assertJsonPath('avis_count', 1)
            ->assertJsonPath('note', 4);
    }

    private function register(string $role, string $email): array
    {
        return $this->postJson('/api/register', [
            'name' => ucfirst($role).' Test',
            'email' => $email,
            'password' => 'password123',
            'role' => $role,
        ])->assertCreated()->json();
    }

    private function createRequest(string $token, int $categoryId, array $overrides = []): array
    {
        return $this->asToken($token)->postJson('/api/demandes', array_merge([
            'title' => 'Demande de test',
            'description' => 'Description pour le test de workflow.',
            'category_id' => $categoryId,
            'date_souhaitee' => now()->addDays(2)->toDateString(),
        ], $overrides))->assertCreated()->json();
    }

    private function asToken(string $token): static
    {
        Auth::forgetGuards();

        return $this->withToken($token);
    }
}
