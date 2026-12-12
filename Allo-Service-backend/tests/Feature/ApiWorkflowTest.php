<?php

namespace Tests\Feature;

use App\Models\Category;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Auth;
use Tests\TestCase;

class ApiWorkflowTest extends TestCase
{
    use RefreshDatabase;

    public function test_client_and_provider_can_create_request_and_offer(): void
    {
        $category = Category::create(['nom' => 'Plomberie', 'icone' => 'wrench']);

        $client = $this->postJson('/api/register', [
            'name' => 'Client Test',
            'email' => 'client@example.test',
            'password' => 'password123',
            'role' => 'client',
        ])->assertCreated()->json();

        $provider = $this->postJson('/api/register', [
            'name' => 'Provider Test',
            'email' => 'provider@example.test',
            'password' => 'password123',
            'role' => 'prestataire',
        ])->assertCreated()->json();

        $this->asToken($provider['token'])
            ->putJson('/api/prestataires/profile', ['category_id' => $category->id])
            ->assertOk();

        $demande = $this->asToken($client['token'])
            ->postJson('/api/demandes', [
                'title' => 'Fuite sous évier',
                'description' => 'La cuisine a besoin de réparation.',
                'category_id' => $category->id,
                'date_souhaitee' => now()->addDays(2)->toDateString(),
            ])->assertCreated()->json();

        $this->asToken($provider['token'])
            ->getJson('/api/demandes')
            ->assertOk()
            ->assertJsonPath('data.0.id', $demande['id']);

        $this->asToken($provider['token'])
            ->getJson('/api/demandes/recues')
            ->assertOk()
            ->assertJsonPath('0.id', $demande['id']);

        $offre = $this->asToken($provider['token'])
            ->postJson('/api/offres', [
                'demande_id' => $demande['id'],
                'devis' => 100,
                'message' => 'Disponible demain',
            ])->assertCreated()->json();

        $this->asToken($client['token'])
            ->getJson("/api/demandes/{$demande['id']}/offres")
            ->assertOk()
            ->assertJsonPath('0.id', $offre['id']);
    }

    public function test_api_health_and_categories_are_public(): void
    {
        $this->assertSame('sqlite', config('database.default'));
        Category::create(['nom' => 'Peinture', 'icone' => 'paint-roller']);

        $this->getJson('/api/health')->assertOk()->assertJsonPath('status', 'ok');
        $this->getJson('/api/categories')->assertOk()->assertJsonPath('0.nom', 'Peinture');
        $this->getJson('/api/me')->assertUnauthorized();
    }

    private function asToken(string $token): static
    {
        Auth::forgetGuards();

        return $this->withToken($token);
    }
}
