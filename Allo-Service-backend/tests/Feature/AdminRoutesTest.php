<?php

namespace Tests\Feature;

use App\Models\Category;
use App\Models\Demande;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\Hash;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

class AdminRoutesTest extends TestCase
{
    use RefreshDatabase;

    public function test_admin_can_list_and_remove_a_request(): void
    {
        $admin = User::create([
            'name' => 'Admin', 'email' => 'admin@example.test',
            'password' => 'password123', 'role' => 'admin',
        ]);
        $client = User::create([
            'name' => 'Client', 'email' => 'client@example.test',
            'password' => 'password123', 'role' => 'client',
        ]);
        $category = Category::create(['nom' => 'Peinture', 'icone' => 'paint-roller']);
        $demande = Demande::create([
            'client_id' => $client->id,
            'category_id' => $category->id,
            'title' => 'Peinture salon',
            'description' => 'Peindre le salon',
            'date_souhaitee' => now()->addDays(2)->toDateString(),
            'statut' => 'ouverte',
        ]);

        Sanctum::actingAs($admin->refresh());

        $this->getJson('/api/admin/demandes')->assertOk();
        $this->deleteJson('/api/admin/demandes/'.$demande->id)->assertOk();
        $this->assertDatabaseMissing('demandes', ['id' => $demande->id]);
    }

    public function test_suspending_an_account_revokes_access(): void
    {
        $admin = User::create([
            'name' => 'Admin', 'email' => 'admin@example.test',
            'password' => Hash::make('password123'), 'role' => 'admin',
        ]);
        $client = User::create([
            'name' => 'Client', 'email' => 'client@example.test',
            'password' => Hash::make('password123'), 'role' => 'client',
        ]);
        $token = $client->createToken('test')->plainTextToken;

        Sanctum::actingAs($admin->refresh());
        $this->putJson('/api/admin/users/'.$client->id.'/suspend', ['reason' => 'Test'])
            ->assertOk();

        Auth::forgetGuards();
        $this->withToken($token)->getJson('/api/me')->assertUnauthorized();
        $this->postJson('/api/login', [
            'email' => $client->email,
            'password' => 'password123',
        ])->assertForbidden();
    }

    public function test_admin_account_can_be_created_from_the_cli(): void
    {
        $this->artisan('app:create-admin')
            ->expectsQuestion('Name', 'Local Admin')
            ->expectsQuestion('Email address', 'local-admin@example.test')
            ->expectsQuestion('Password (at least 8 characters)', 'password123')
            ->assertExitCode(0);

        $this->assertDatabaseHas('users', [
            'email' => 'local-admin@example.test',
            'role' => 'admin',
        ]);
    }
}
