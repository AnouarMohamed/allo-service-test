<?php

namespace Tests\Feature;

use App\Models\Avis;
use App\Models\Category;
use App\Models\Demande;
use App\Models\Offre;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Auth;
use PHPUnit\Framework\Attributes\TestDox;
use Tests\TestCase;

class PrestataireSpreadsheetIntegrationTest extends TestCase
{
    use RefreshDatabase;

    #[TestDox("I01: DemandeController | User | index() | isPrestataire()")]
    public function test_i01_DemandeController_User_index_isPrestataire(): void
    {
        $case = $this->scenario();
        $request = $this->request($case);
        $this->assertSame([$request['id']], $this->ids($case['provider']['token'], '/api/demandes', 'data'));
        $this->assertSame([$request['id']], $this->ids($case['client']['token'], '/api/demandes', 'data'));
    }

    #[TestDox("I02: DemandeController | User | index() | prestataireProfile()")]
    public function test_i02_DemandeController_User_index_prestataireProfile(): void
    {
        $case = $this->scenario(false);
        $public = $this->request($case);
        $direct = $this->request($case, $case['category']->id, $case['provider']['user']['id']);
        $this->assertSame([$direct['id']], $this->ids($case['provider']['token'], '/api/demandes', 'data'));
        $this->profile($case['provider'], $case['category']->id);
        $this->assertEqualsCanonicalizing([$public['id'], $direct['id']], $this->ids($case['provider']['token'], '/api/demandes', 'data'));
    }

    #[TestDox("I03: DemandeController | Demande | index() | where()")]
    public function test_i03_DemandeController_Demande_index_where(): void
    {
        $case = $this->scenario();
        $otherCategory = Category::create(['nom' => 'Peinture', 'icone' => 'paint']);
        $public = $this->request($case);
        $direct = $this->request($case, $otherCategory->id, $case['provider']['user']['id']);
        $this->request($case, $otherCategory->id);
        $this->request($case, $case['category']->id, $case['other']['user']['id']);
        $this->assertEqualsCanonicalizing([$public['id'], $direct['id']], $this->ids($case['provider']['token'], '/api/demandes', 'data'));
    }

    #[TestDox("I04: DemandeController | User | recues() | isPrestataire()")]
    public function test_i04_DemandeController_User_recues_isPrestataire(): void
    {
        $case = $this->scenario();
        $this->asToken($case['client']['token'])->getJson('/api/demandes/recues')->assertForbidden();
    }

    #[TestDox("I05: DemandeController | User | recues() | prestataireProfile()")]
    public function test_i05_DemandeController_User_recues_prestataireProfile(): void
    {
        $case = $this->scenario(false);
        $public = $this->request($case);
        $direct = $this->request($case, $case['category']->id, $case['provider']['user']['id']);
        $this->assertSame([$direct['id']], $this->ids($case['provider']['token'], '/api/demandes/recues'));
        $this->profile($case['provider'], $case['category']->id);
        $this->assertEqualsCanonicalizing([$public['id'], $direct['id']], $this->ids($case['provider']['token'], '/api/demandes/recues'));
    }

    #[TestDox("I06: DemandeController | Demande | recues() | where()")]
    public function test_i06_DemandeController_Demande_recues_where(): void
    {
        $case = $this->scenario();
        $otherCategory = Category::create(['nom' => 'Peinture', 'icone' => 'paint']);
        $public = $this->request($case);
        $direct = $this->request($case, $otherCategory->id, $case['provider']['user']['id']);
        $this->request($case, $otherCategory->id);
        $this->request($case, $case['category']->id, $case['other']['user']['id']);
        $this->assertEqualsCanonicalizing([$public['id'], $direct['id']], $this->ids($case['provider']['token'], '/api/demandes/recues'));
    }

    #[TestDox("I07: OffreController | User | store() | isPrestataire()")]
    public function test_i07_OffreController_User_store_isPrestataire(): void
    {
        $case = $this->scenario();
        $request = $this->request($case);
        $this->asToken($case['client']['token'])->postJson('/api/offres', $this->offerPayload($request))->assertForbidden();
        $this->assertDatabaseCount('offres', 0);
    }

    #[TestDox("I08: OffreController | Demande | store() | findOrFail()")]
    public function test_i08_OffreController_Demande_store_findOrFail(): void
    {
        $case = $this->scenario();
        $this->asToken($case['provider']['token'])->postJson('/api/offres', $this->offerPayload(['id' => 999999]))->assertUnprocessable();
        $this->assertDatabaseCount('offres', 0);
    }

    #[TestDox("I09: OffreController | Offre | store() | create()")]
    public function test_i09_OffreController_Offre_store_create(): void
    {
        $case = $this->scenario();
        $request = $this->request($case);
        $offer = $this->offer($case, $request);
        $this->assertDatabaseHas('offres', ['id' => $offer['id'], 'demande_id' => $request['id'], 'prestataire_id' => $case['provider']['user']['id'], 'statut' => 'en_attente']);
    }

    #[TestDox("I10: OffreController | Offre | negocier() | update()")]
    public function test_i10_OffreController_Offre_negocier_update(): void
    {
        $case = $this->scenario();
        $offer = $this->offer($case, $this->request($case));
        $this->asToken($case['client']['token'])->putJson("/api/offres/{$offer['id']}/negocier", ['counter_devis' => 125])->assertOk();
        $this->assertDatabaseHas('offres', ['id' => $offer['id'], 'counter_devis' => 125, 'statut' => 'negociation']);
    }

    #[TestDox("I11: OffreController | Offre | updateStatut() | update()")]
    public function test_i11_OffreController_Offre_updateStatut_update(): void
    {
        $case = $this->scenario();
        $offer = $this->offer($case, $this->request($case));
        $this->asToken($case['client']['token'])->putJson("/api/offres/{$offer['id']}/negocier", ['counter_devis' => 125])->assertOk();
        $this->asToken($case['provider']['token'])->putJson("/api/offres/{$offer['id']}/statut", ['statut' => 'acceptee'])->assertOk();
        $saved = Offre::findOrFail($offer['id']);
        $this->assertSame('acceptee', $saved->statut);
        $this->assertSame(125.0, (float) $saved->devis);
        $this->assertNull($saved->counter_devis);
    }

    #[TestDox("I12: OffreController | Demande | updateStatut() | update()")]
    public function test_i12_OffreController_Demande_updateStatut_update(): void
    {
        $case = $this->scenario();
        $request = $this->request($case);
        $offer = $this->offer($case, $request);
        $this->accept($case, $offer);
        $this->assertSame('en_cours', Demande::findOrFail($request['id'])->statut);
    }

    #[TestDox("I13: OffreController | Offre | terminerDemande() | exists()")]
    public function test_i13_OffreController_Offre_terminerDemande_exists(): void
    {
        $case = $this->scenario();
        $request = $this->request($case);
        $offer = $this->offer($case, $request);
        $this->accept($case, $offer);
        $this->asToken($case['other']['token'])->putJson("/api/demandes/{$request['id']}/terminer")->assertForbidden();
        $this->assertSame('en_cours', Demande::findOrFail($request['id'])->statut);
    }

    #[TestDox("I14: OffreController | Demande | terminerDemande() | update()")]
    public function test_i14_OffreController_Demande_terminerDemande_update(): void
    {
        $case = $this->scenario();
        $request = $this->request($case);
        $this->accept($case, $this->offer($case, $request));
        $this->asToken($case['provider']['token'])->putJson("/api/demandes/{$request['id']}/terminer")->assertOk();
        $this->assertSame('terminee', Demande::findOrFail($request['id'])->statut);
        $this->asToken($case['provider']['token'])->putJson("/api/demandes/{$request['id']}/terminer")->assertUnprocessable();
    }

    #[TestDox("I15: OffreController | Offre | update() | update()")]
    public function test_i15_OffreController_Offre_update_update(): void
    {
        $case = $this->scenario();
        $offer = $this->offer($case, $this->request($case));
        $payload = ['devis' => 175, 'message' => 'Devis revise'];
        $this->asToken($case['other']['token'])->putJson("/api/offres/{$offer['id']}", $payload)->assertForbidden();
        $this->asToken($case['provider']['token'])->putJson("/api/offres/{$offer['id']}", $payload)->assertOk();
        $this->assertDatabaseHas('offres', ['id' => $offer['id'], 'devis' => 175, 'message' => 'Devis revise']);
    }

    #[TestDox("I16: OffreController | Offre | destroy() | delete()")]
    public function test_i16_OffreController_Offre_destroy_delete(): void
    {
        $case = $this->scenario();
        $offer = $this->offer($case, $this->request($case));
        $this->asToken($case['other']['token'])->deleteJson("/api/offres/{$offer['id']}")->assertForbidden();
        $this->asToken($case['provider']['token'])->deleteJson("/api/offres/{$offer['id']}")->assertOk();
        $this->assertDatabaseMissing('offres', ['id' => $offer['id']]);
    }

    #[TestDox("I17: PrestataireController | PrestataireProfile | updateProfile() | updateOrCreate()")]
    public function test_i17_PrestataireController_PrestataireProfile_updateProfile_updateOrCreate(): void
    {
        $case = $this->scenario();
        $first = $this->asToken($case['provider']['token'])->putJson('/api/prestataires/profile', ['category_id' => $case['category']->id, 'bio' => 'Before'])->assertOk()->json();
        $updated = $this->asToken($case['provider']['token'])->putJson('/api/prestataires/profile', ['category_id' => $case['category']->id, 'bio' => 'After'])->assertOk()->json();
        $this->assertSame($first['id'], $updated['id']);
        $this->assertDatabaseHas('prestataire_profiles', ['id' => $first['id'], 'bio' => 'After']);
        $this->assertDatabaseCount('prestataire_profiles', 1);
    }

    #[TestDox("I18: PrestataireController | Offre | stats() | count()")]
    public function test_i18_PrestataireController_Offre_stats_count(): void
    {
        $case = $this->scenario();
        $this->accept($case, $this->offer($case, $this->request($case)));
        $this->offer($case, $this->request($case));
        $stats = $this->stats($case);
        $this->assertSame(2, $stats['offres_total']);
        $this->assertSame(1, $stats['offres_acceptees']);
        $this->assertSame(50, $stats['taux_acceptation']);
    }

    #[TestDox("I19: PrestataireController | Offre | stats() | whereHas()")]
    public function test_i19_PrestataireController_Offre_stats_whereHas(): void
    {
        $case = $this->scenario();
        $completed = $this->request($case);
        $this->accept($case, $this->offer($case, $completed));
        $this->accept($case, $this->offer($case, $this->request($case)));
        $this->asToken($case['provider']['token'])->putJson("/api/demandes/{$completed['id']}/terminer")->assertOk();
        $this->assertSame(1, $this->stats($case)['missions_terminees']);
    }

    #[TestDox("I20: PrestataireController | Avis | stats() | count()")]
    public function test_i20_PrestataireController_Avis_stats_count(): void
    {
        $case = $this->reviewScenario();
        $this->assertSame(2, $this->stats($case)['avis_count']);
    }

    #[TestDox("I21: PrestataireController | Avis | stats() | avg()")]
    public function test_i21_PrestataireController_Avis_stats_avg(): void
    {
        $case = $this->reviewScenario();
        $this->assertSame(4, (int) $this->stats($case)['note']);
    }

    #[TestDox("I22: AvisController | Offre | store() | findOrFail()")]
    public function test_i22_AvisController_Offre_store_findOrFail(): void
    {
        $case = $this->scenario();
        $this->asToken($case['client']['token'])->postJson('/api/avis', ['offre_id' => 999999, 'note' => 5])->assertUnprocessable();
        $this->assertDatabaseCount('avis', 0);
    }

    #[TestDox("I23: AvisController | Avis | store() | create()")]
    public function test_i23_AvisController_Avis_store_create(): void
    {
        $case = $this->scenario();
        $offer = $this->offer($case, $this->request($case));
        $this->accept($case, $offer);
        $review = $this->review($case, $offer, 4);
        $this->assertDatabaseHas('avis', ['id' => $review['id'], 'offre_id' => $offer['id'], 'prestataire_id' => $case['provider']['user']['id'], 'note' => 4]);
        $this->asToken($case['client']['token'])->postJson('/api/avis', ['offre_id' => $offer['id'], 'note' => 5])->assertUnprocessable();
        $this->assertDatabaseCount('avis', 1);
    }

    #[TestDox("I24: AvisController | PrestataireProfile | store() | update()")]
    public function test_i24_AvisController_PrestataireProfile_store_update(): void
    {
        $case = $this->scenario();
        foreach ([5, 3] as $note) {
            $offer = $this->offer($case, $this->request($case));
            $this->accept($case, $offer);
            $this->review($case, $offer, $note);
        }
        $this->assertDatabaseHas('prestataire_profiles', ['user_id' => $case['provider']['user']['id'], 'rating_avg' => 4]);
    }

    #[TestDox("I25: AvisController | Avis | avisByPrestataire() | where()")]
    public function test_i25_AvisController_Avis_avisByPrestataire_where(): void
    {
        $case = $this->reviewScenario();
        $reviews = $this->asToken($case['provider']['token'])->getJson("/api/prestataires/{$case['provider']['user']['id']}/avis")->assertOk()->json();
        $this->assertCount(2, $reviews);
        $this->assertEqualsCanonicalizing([5, 3], array_column($reviews, 'note'));
        $this->assertEqualsCanonicalizing([$case['provider']['user']['id']], array_unique(array_column($reviews, 'prestataire_id')));
    }

    private function scenario(bool $withProfile = true): array
    {
        $case = [
            'client' => $this->register('client', 'client@example.test'),
            'provider' => $this->register('prestataire', 'provider@example.test'),
            'other' => $this->register('prestataire', 'other@example.test'),
            'category' => Category::create(['nom' => 'Plomberie', 'icone' => 'wrench']),
        ];
        if ($withProfile) {
            $this->profile($case['provider'], $case['category']->id);
        }

        return $case;
    }

    private function reviewScenario(): array
    {
        $case = $this->scenario();
        foreach ([5, 3] as $note) {
            $offer = $this->offer($case, $this->request($case));
            $this->accept($case, $offer);
            $this->review($case, $offer, $note);
        }
        $this->profile($case['other'], $case['category']->id);
        $otherOffer = $this->offer($case, $this->request($case), $case['other']);
        $this->accept($case, $otherOffer);
        $this->review($case, $otherOffer, 1);

        return $case;
    }

    private function register(string $role, string $email): array
    {
        return $this->postJson('/api/register', ['name' => $role, 'email' => $email, 'password' => 'password123', 'role' => $role])->assertCreated()->json();
    }

    private function profile(array $provider, int $categoryId): void
    {
        $this->asToken($provider['token'])->putJson('/api/prestataires/profile', ['category_id' => $categoryId])->assertOk();
    }

    private function request(array $case, ?int $categoryId = null, ?int $targetId = null): array
    {
        return $this->asToken($case['client']['token'])->postJson('/api/demandes', [
            'title' => 'Demande de test', 'description' => 'Description de test',
            'category_id' => $categoryId ?? $case['category']->id,
            'prestataire_id' => $targetId,
            'date_souhaitee' => now()->addDays(2)->toDateString(),
        ])->assertCreated()->json();
    }

    private function offerPayload(array $request): array
    {
        return ['demande_id' => $request['id'], 'devis' => 100, 'message' => 'Disponible demain'];
    }

    private function offer(array $case, array $request, ?array $provider = null): array
    {
        return $this->asToken(($provider ?? $case['provider'])['token'])->postJson('/api/offres', $this->offerPayload($request))->assertCreated()->json();
    }

    private function accept(array $case, array $offer): void
    {
        $this->asToken($case['client']['token'])->putJson("/api/offres/{$offer['id']}/statut", ['statut' => 'acceptee'])->assertOk();
    }

    private function review(array $case, array $offer, int $note): array
    {
        return $this->asToken($case['client']['token'])->postJson('/api/avis', ['offre_id' => $offer['id'], 'note' => $note])->assertCreated()->json();
    }

    private function stats(array $case): array
    {
        return $this->asToken($case['provider']['token'])->getJson("/api/prestataires/{$case['provider']['user']['id']}/stats")->assertOk()->json();
    }

    private function ids(string $token, string $url, ?string $key = null): array
    {
        return array_column($this->asToken($token)->getJson($url)->assertOk()->json($key), 'id');
    }

    private function asToken(string $token): static
    {
        Auth::forgetGuards();

        return $this->withToken($token);
    }
}
