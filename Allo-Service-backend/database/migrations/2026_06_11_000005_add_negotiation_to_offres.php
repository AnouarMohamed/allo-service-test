<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('offres', function (Blueprint $table) {
            // price the client counter-proposes during negotiation
            $table->decimal('counter_devis', 10, 2)->nullable()->after('devis');
        });

        Schema::table('offres', function (Blueprint $table) {
            $table->enum('statut', ['en_attente', 'acceptee', 'refusee', 'negociation'])
                ->default('en_attente')->change();
        });
    }

    public function down(): void
    {
        DB::table('offres')->where('statut', 'negociation')->update(['statut' => 'en_attente']);
        Schema::table('offres', function (Blueprint $table) {
            $table->enum('statut', ['en_attente', 'acceptee', 'refusee'])
                ->default('en_attente')->change();
        });

        Schema::table('offres', function (Blueprint $table) {
            $table->dropColumn('counter_devis');
        });
    }
};
