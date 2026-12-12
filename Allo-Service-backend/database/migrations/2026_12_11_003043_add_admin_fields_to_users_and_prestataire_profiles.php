<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('users', function (Blueprint $table) {
            $table->boolean('is_active')->default(true);
            $table->string('suspended_reason')->nullable();
        });

        Schema::table('prestataire_profiles', function (Blueprint $table) {
            $table->boolean('is_verified')->default(false);
        });
    }

    public function down(): void
    {
        Schema::table('prestataire_profiles', function (Blueprint $table) {
            $table->dropColumn('is_verified');
        });

        Schema::table('users', function (Blueprint $table) {
            $table->dropColumn(['is_active', 'suspended_reason']);
        });
    }
};